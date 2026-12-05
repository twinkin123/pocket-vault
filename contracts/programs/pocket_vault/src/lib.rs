//! Pocket Vault: creature staking program for Solana (Anchor).
//!
//! DRAFT. Not audited. Test networks only until it has had a professional
//! audit and legal review.
//!
//! Everything is paid in SOL. Amounts are in lamports (1 SOL = 1,000,000,000).
//!
//! One account holds every lamport: `vault`. Everything incoming goes into it
//! and everything outgoing is paid out of it. A player's Pocket is a number on
//! their `Player` account, not lamports of its own; `withdraw` pays it out of
//! the vault.
//!
//! Two accounts that only this program can sign for:
//!   vault    : every lamport. Source of all outgoing.
//!   treasury : withdrawal fees. Only the admin takes from it.
//!
//! Fixed rules. The 21-day lock, the 5% withdrawal fee, the daily rates and the
//! invite shares cannot be changed by anyone. The admin can only add creatures
//! to the shop, reprice or retire them, and take the fees.
//!
//! Device key. With a wallet approval a player can let a key kept on their
//! device act for up to 7 days. That key can only reinvest and unlock.
//!
//! Layout notes. Account fields are stored in the order declared and error
//! numbers follow `VaultError`, which the client mirrors by position. Add new
//! fields and new errors at the end. `Player::active_count` is the number of
//! creatures that count, `Player::active_value` is everything staked,
//! `Creature::active` means "counts".

use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer};

declare_id!("8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6");

/// Fixed rules. Nobody, the admin included, can change these.
pub const HOLD_SECS: i64 = 21 * 86_400;
pub const WITHDRAW_FEE_BPS: u16 = 500;

pub const REF_MIN_STAKE: u64 = 100_000_000;
pub const REF_BOUNDS: [u64; 4] = [65_000_000_000, 130_000_000_000, 650_000_000_000, 1_300_000_000_000];
pub const REF_BPS: [u16; 5] = [500, 700, 800, 1_000, 1_500];

pub const MAX_RATE_BPS: u16 = 250;
pub const TEAM_SIZE: usize = 4;
pub const MAX_LOTS: usize = 32;
pub const INDEX_BASE: u64 = 1 << 40;
pub const MAX_SESSION_SECS: i64 = 7 * 86_400;

/// Pure maths, kept apart so it can be unit tested without a validator.
pub mod math {
    pub const BPS: u128 = 10_000;
    pub const DAY: u128 = 86_400;

    pub fn index_now(base: u64, rate: u16, since_secs: i64) -> u64 {
        let secs = since_secs.max(0) as u128;
        (base as u128 + rate as u128 * secs).min(u64::MAX as u128) as u64
    }

    pub fn earn(pending: u64, active_value: u64, index_delta: u64) -> u64 {
        if index_delta == 0 || active_value == 0 {
            return pending;
        }
        let earned = active_value as u128 * index_delta as u128 / (BPS * DAY);
        (pending as u128 + earned).min(u64::MAX as u128) as u64
    }

    pub fn ref_bps(amount: u64, min_stake: u64, bounds: &[u64; 4], bps: &[u16; 5]) -> u16 {
        if amount < min_stake {
            return 0;
        }
        let tier = bounds.iter().filter(|b| amount > **b).count();
        bps[tier]
    }

    pub fn session_live(now: i64, expires: i64) -> bool {
        expires > 0 && now < expires
    }

    pub fn fee(amount: u64, bps: u16) -> u64 {
        (amount as u128 * bps as u128 / BPS) as u64
    }
}

#[program]
pub mod pocket_vault {
    use super::*;

    /// One-time setup. Opens the vault and treasury with their rent minimums and
    /// sets the daily rates for good.
    pub fn initialize(ctx: Context<Initialize>, tiers_bps: [u16; 4]) -> Result<()> {
        check_rates(&tiers_bps)?;
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        let rent_min = Rent::get()?.minimum_balance(0);
        for to in [&ctx.accounts.vault, &ctx.accounts.treasury] {
            send_in(&ctx.accounts.system_program, &ctx.accounts.admin, to, rent_min)?;
        }
        c.rent_min = rent_min;
        c.tiers_bps = tiers_bps;
        c.total_principal = 0;
        c.rate_index = [INDEX_BASE; 4];
        c.index_at = Clock::get()?.unix_timestamp;
        c.total_paid = 0;
        c.players = 0;
        c.vault_bump = ctx.bumps.vault;
        c.treasury_bump = ctx.bumps.treasury;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// Admin: add a kind of creature to the shop.
    pub fn add_species(ctx: Context<AddSpecies>, id: u8, price: u64) -> Result<()> {
        require!(price > 0, VaultError::ZeroAmount);
        let s = &mut ctx.accounts.species;
        s.id = id;
        s.price = price;
        s.on_sale = true;
        s.bump = ctx.bumps.species;
        Ok(())
    }

    /// Admin: change a kind's price or take it off sale. Existing creatures keep
    /// the price they were bought at.
    pub fn update_species(ctx: Context<UpdateSpecies>, price: u64, on_sale: bool) -> Result<()> {
        require!(price > 0, VaultError::ZeroAmount);
        let s = &mut ctx.accounts.species;
        s.price = price;
        s.on_sale = on_sale;
        Ok(())
    }

    /// Create the player's account. Called once per wallet.
    pub fn register(ctx: Context<Register>) -> Result<()> {
        let p = &mut ctx.accounts.player;
        p.owner = ctx.accounts.owner.key();
        p.kinds_owned = 0;
        p.active_count = 0;
        p.active_value = 0;
        p.acc = 0;
        p.index_mark = 0;
        p.total_earned = 0;
        p.balance = 0;
        p.session_key = Pubkey::default();
        p.session_expires = 0;
        p.bump = ctx.bumps.player;
        let cfg = &mut ctx.accounts.config;
        cfg.players = cfg.players.saturating_add(1);
        Ok(())
    }

    /// Pocket to wallet, paid out of the vault. The only way SOL reaches a
    /// wallet, and the only fee: 5%, into the treasury. Only the owner can do it.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let cfg = &ctx.accounts.config;
        let p = &mut ctx.accounts.player;
        require!(amount <= p.balance, VaultError::NotEnoughBalance);
        p.balance -= amount;
        let fee = math::fee(amount, WITHDRAW_FEE_BPS);
        if fee > 0 {
            send_out(
                &ctx.accounts.system_program,
                &ctx.accounts.vault,
                ctx.accounts.treasury.to_account_info(),
                fee,
                &[b"vault", &[cfg.vault_bump]],
            )?;
        }
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            ctx.accounts.owner.to_account_info(),
            amount - fee,
            &[b"vault", &[cfg.vault_bump]],
        )
    }

    /// Owner: let `session_key` play for `duration_secs`.
    pub fn start_session(ctx: Context<StartSession>, session_key: Pubkey, duration_secs: i64) -> Result<()> {
        require!(
            duration_secs > 0 && duration_secs <= MAX_SESSION_SECS,
            VaultError::BadSession
        );
        require!(session_key != Pubkey::default(), VaultError::BadSession);
        let p = &mut ctx.accounts.player;
        p.session_key = session_key;
        p.session_expires = Clock::get()?.unix_timestamp.saturating_add(duration_secs);
        Ok(())
    }

    /// End the device permission now. The owner or the device key can do it.
    pub fn end_session(ctx: Context<EndSession>) -> Result<()> {
        let p = &mut ctx.accounts.player;
        let who = ctx.accounts.authority.key();
        require!(who == p.owner || who == p.session_key, VaultError::NotAuthorized);
        p.session_key = Pubkey::default();
        p.session_expires = 0;
        Ok(())
    }

    /// Open a player's referral record. The inviter can only be named here, once.
    pub fn open_referrals(ctx: Context<OpenReferrals>, referrer: Pubkey) -> Result<()> {
        let me = &mut ctx.accounts.ref_info;
        me.owner = ctx.accounts.owner.key();
        me.referrer = referrer;
        me.pending = 0;
        me.total = 0;
        me.friends = 0;
        me.bump = ctx.bumps.ref_info;
        if referrer != Pubkey::default() {
            require!(referrer != me.owner, VaultError::BadReferral);
            let theirs = ctx.accounts.referrer_ref.as_mut().ok_or(VaultError::ReferralMissing)?;
            require!(theirs.owner == referrer, VaultError::ReferralMissing);
            theirs.friends = theirs.friends.saturating_add(1);
        }
        Ok(())
    }

    /// Pay a player's unclaimed referral earnings into their Pocket, out of the
    /// vault. If the vault cannot cover it, it pays what it has and the rest
    /// stays owed. Anyone may send this.
    pub fn claim_referral(ctx: Context<ClaimReferral>) -> Result<()> {
        let cfg = &ctx.accounts.config;
        let r = &mut ctx.accounts.ref_info;
        let pay = r.pending.min(spendable(&ctx.accounts.vault, cfg.rent_min));
        require!(pay > 0, VaultError::NothingToCollect);
        r.pending -= pay;
        let p = &mut ctx.accounts.player;
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            p.to_account_info(),
            pay,
            &[b"vault", &[cfg.vault_bump]],
        )?;
        p.balance = add(p.balance, pay)?;
        Ok(())
    }

    /// Buy a creature. `from_pocket` lamports of the price come out of the
    /// Pocket and the rest from the owner's wallet into the vault. The whole
    /// price becomes the creature's first stake, locked for 21 days.
    pub fn buy(ctx: Context<Buy>, from_pocket: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let species = &ctx.accounts.species;
        require!(species.on_sale, VaultError::NotOnSale);
        let price = species.price;

        let player = &mut ctx.accounts.player;
        pay_in(&ctx.accounts.system_program, &ctx.accounts.owner, player, &ctx.accounts.vault, price, from_pocket)?;
        referral_credit(price, &player.owner, &ctx.accounts.my_ref, &mut ctx.accounts.referrer_ref)?;
        player.update(cfg, now);
        player.kinds_owned = player.kinds_owned.checked_add(1).ok_or(VaultError::Overflow)?;

        let c = &mut ctx.accounts.creature;
        c.owner = player.owner;
        c.species = species.id;
        c.base_price = price;
        c.value = price;
        c.active = true;
        c.carry = 0;
        c.bump = ctx.bumps.creature;
        c.lots = vec![Lot { amount: price, pending: 0, snap: player.acc, ready_at: now.saturating_add(HOLD_SECS) }];
        player.active_count = player.active_count.checked_add(1).ok_or(VaultError::Overflow)?;
        player.active_value = add(player.active_value, price)?;
        player.remark(cfg, now);
        cfg.total_principal = add(cfg.total_principal, price)?;
        Ok(())
    }

    /// Power up a creature you own. The amount is a new stake with its own lock.
    pub fn add_value(ctx: Context<AddValue>, amount: u64, from_pocket: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;

        let player = &mut ctx.accounts.player;
        pay_in(&ctx.accounts.system_program, &ctx.accounts.owner, player, &ctx.accounts.vault, amount, from_pocket)?;
        referral_credit(amount, &player.owner, &ctx.accounts.my_ref, &mut ctx.accounts.referrer_ref)?;
        player.update(cfg, now);
        let c = &mut ctx.accounts.creature;
        require!(c.lots.len() < MAX_LOTS, VaultError::TooManyStakes);
        c.lots.push(Lot { amount, pending: 0, snap: player.acc, ready_at: now.saturating_add(HOLD_SECS) });
        c.value = add(c.value, amount)?;
        if !c.active && c.value >= c.base_price {
            c.active = true;
            player.active_count = player.active_count.checked_add(1).ok_or(VaultError::Overflow)?;
        }
        player.active_value = add(player.active_value, amount)?;
        player.remark(cfg, now);
        cfg.total_principal = add(cfg.total_principal, amount)?;
        Ok(())
    }
    /// Move what the creatures passed in have earned into the player's Pocket,
    /// out of the vault. Anything the vault cannot cover stays waiting. Nobody
    /// has to sign: the SOL can only go to that player's Pocket.
    pub fn collect<'info>(ctx: Context<'info, Collect<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let player = &mut ctx.accounts.player;
        player.update(cfg, now);
        let mut budget = spendable(&ctx.accounts.vault, cfg.rent_min);
        let mut pay: u64 = 0;
        for mut c in load_creatures(ctx.remaining_accounts, &player.owner)? {
            c.settle(player.acc);
            let take = c.carry.min(budget);
            c.carry -= take;
            budget -= take;
            pay += take;
            for l in c.lots.iter_mut() {
                let take = l.pending.min(budget);
                l.pending -= take;
                budget -= take;
                pay += take;
            }
            c.exit(&crate::ID)?;
        }
        require!(pay > 0, VaultError::NothingToCollect);
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            player.to_account_info(),
            pay,
            &[b"vault", &[cfg.vault_bump]],
        )?;
        player.balance = add(player.balance, pay)?;
        player.total_earned = add(player.total_earned, pay)?;
        cfg.total_paid = cfg.total_paid.saturating_add(pay);
        Ok(())
    }

    /// Feed earnings back in: each stake's earnings become part of that same
    /// stake. The lamports are already in the vault, so nothing moves.
    pub fn reinvest<'info>(ctx: Context<'info, Reinvest<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let player = &mut ctx.accounts.player;
        player.check_authority(&ctx.accounts.authority.key(), now)?;
        player.update(cfg, now);
        let mut budget = spendable(&ctx.accounts.vault, cfg.rent_min);
        let mut total: u64 = 0;
        let mut gained: u8 = 0;
        for mut c in load_creatures(ctx.remaining_accounts, &player.owner)? {
            c.settle(player.acc);
            let mut grew: u64 = 0;
            for l in c.lots.iter_mut() {
                let amt = l.pending.min(budget);
                l.pending -= amt;
                l.amount = add(l.amount, amt)?;
                budget -= amt;
                grew += amt;
            }
            c.value = add(c.value, grew)?;
            total = add(total, grew)?;
            if !c.active && c.value > 0 && c.value >= c.base_price {
                c.active = true;
                gained += 1;
            }
            c.exit(&crate::ID)?;
        }
        require!(total > 0, VaultError::NothingToCollect);
        player.total_earned = add(player.total_earned, total)?;
        player.active_value = add(player.active_value, total)?;
        player.active_count = player.active_count.checked_add(gained).ok_or(VaultError::Overflow)?;
        player.remark(cfg, now);
        cfg.total_paid = cfg.total_paid.saturating_add(total);
        cfg.total_principal = add(cfg.total_principal, total)?;
        Ok(())
    }

    /// Move every stake on this creature whose lock is over into the player's
    /// Pocket, out of the vault. No fee.
    pub fn unlock(ctx: Context<Unlock>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let player = &mut ctx.accounts.player;
        player.check_authority(&ctx.accounts.authority.key(), now)?;
        player.update(cfg, now);
        let c = &mut ctx.accounts.creature;
        c.settle(player.acc);
        let (mut out, mut waiting) = (0u64, 0u64);
        c.lots.retain(|l| {
            if now >= l.ready_at {
                out = out.saturating_add(l.amount);
                waiting = waiting.saturating_add(l.pending);
                false
            } else {
                true
            }
        });
        require!(out > 0, VaultError::NothingReady);
        c.carry = add(c.carry, waiting)?;
        c.value = sub(c.value, out)?;
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            player.to_account_info(),
            out,
            &[b"vault", &[cfg.vault_bump]],
        )?;
        player.balance = add(player.balance, out)?;
        player.active_value = sub(player.active_value, out)?;
        if c.active && c.value < c.base_price {
            c.active = false;
            player.active_count = player.active_count.saturating_sub(1);
        }
        player.remark(cfg, now);
        cfg.total_principal = sub(cfg.total_principal, out)?;
        Ok(())
    }

    /// Admin: take the collected fees. The treasury records them; the vault pays
    /// them out.
    pub fn withdraw_fees(ctx: Context<WithdrawFees>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let cfg = &ctx.accounts.config;
        require!(
            amount <= spendable(&ctx.accounts.treasury, cfg.rent_min),
            VaultError::NotEnoughFees
        );
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.treasury,
            ctx.accounts.vault.to_account_info(),
            amount,
            &[b"treasury", &[cfg.treasury_bump]],
        )?;
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.vault,
            ctx.accounts.admin.to_account_info(),
            amount,
            &[b"vault", &[cfg.vault_bump]],
        )?;
        Ok(())
    }
}

fn check_rates(tiers: &[u16; 4]) -> Result<()> {
    require!(tiers.iter().all(|r| *r <= MAX_RATE_BPS), VaultError::RateTooHigh);
    require!(tiers.windows(2).all(|w| w[0] <= w[1]), VaultError::TiersNotRising);
    Ok(())
}

fn send_in<'info>(sys: &Program<'info, System>, from: &Signer<'info>, to: &SystemAccount<'info>, lamports: u64) -> Result<()> {
    system_program::transfer(
        CpiContext::new(sys.key(), Transfer { from: from.to_account_info(), to: to.to_account_info() }),
        lamports,
    )
}

fn send_out<'info>(sys: &Program<'info, System>, from: &SystemAccount<'info>, to: AccountInfo<'info>, lamports: u64, seeds: &[&[u8]]) -> Result<()> {
    system_program::transfer(
        CpiContext::new_with_signer(sys.key(), Transfer { from: from.to_account_info(), to }, &[seeds]),
        lamports,
    )
}

/// Takes `amount` from the Pocket and sends the rest from the owner's wallet
/// into the vault.
fn pay_in<'info>(sys: &Program<'info, System>, owner: &Signer<'info>, player: &mut Account<'info, Player>,
                 vault: &SystemAccount<'info>, amount: u64, from_pocket: u64) -> Result<()> {
    require!(from_pocket <= amount, VaultError::NotEnoughBalance);
    player.spend(from_pocket)?;
    let from_wallet = amount - from_pocket;
    if from_wallet > 0 {
        send_in(sys, owner, vault, from_wallet)?;
    }
    Ok(())
}

fn load_creatures<'info>(rem: &'info [AccountInfo<'info>], owner: &Pubkey) -> Result<Vec<Account<'info, Creature>>> {
    let mut out = Vec::with_capacity(rem.len());
    for (i, info) in rem.iter().enumerate() {
        require!(info.is_writable, VaultError::BadCreatureList);
        require!(!rem[..i].iter().any(|o| o.key() == info.key()), VaultError::BadCreatureList);
        let c: Account<Creature> = Account::try_from(info)?;
        require!(c.owner == *owner, VaultError::BadCreatureList);
        let at = Pubkey::create_program_address(&[b"creature", owner.as_ref(), &[c.species], &[c.bump]], &crate::ID)
            .map_err(|_| error!(VaultError::BadCreatureList))?;
        require!(at == info.key(), VaultError::BadCreatureList);
        out.push(c);
    }
    Ok(out)
}

fn referral_credit<'info>(amount: u64, player_owner: &Pubkey, my_ref: &UncheckedAccount<'info>, referrer_ref: &mut Option<Account<'info, RefInfo>>) -> Result<()> {
    if my_ref.data_is_empty() || *my_ref.owner != crate::ID {
        return Ok(());
    }
    let me = RefInfo::try_deserialize(&mut &my_ref.try_borrow_data()?[..])?;
    require!(me.owner == *player_owner, VaultError::ReferralMissing);
    if me.referrer == Pubkey::default() {
        return Ok(());
    }
    let theirs = referrer_ref.as_mut().ok_or(VaultError::ReferralMissing)?;
    require!(theirs.owner == me.referrer, VaultError::ReferralMissing);
    let share = math::fee(amount, math::ref_bps(amount, REF_MIN_STAKE, &REF_BOUNDS, &REF_BPS));
    theirs.pending = add(theirs.pending, share)?;
    theirs.total = add(theirs.total, share)?;
    Ok(())
}

fn move_lamports(from: &AccountInfo, to: &AccountInfo, lamports: u64) -> Result<()> {
    let f = from.lamports().checked_sub(lamports).ok_or_else(|| error!(VaultError::Overflow))?;
    let t = to.lamports().checked_add(lamports).ok_or_else(|| error!(VaultError::Overflow))?;
    **from.try_borrow_mut_lamports()? = f;
    **to.try_borrow_mut_lamports()? = t;
    Ok(())
}

/// What an account can pay out: its balance above the rent minimum.
fn spendable(acct: &SystemAccount, rent_min: u64) -> u64 {
    acct.lamports().saturating_sub(rent_min)
}

fn add(a: u64, b: u64) -> Result<u64> {
    a.checked_add(b).ok_or_else(|| error!(VaultError::Overflow))
}

fn sub(a: u64, b: u64) -> Result<u64> {
    a.checked_sub(b).ok_or_else(|| error!(VaultError::Overflow))
}

// ---------------------------------------------------------------- state

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// Lamports the vault and treasury must always keep. Never paid out.
    pub rent_min: u64,
    pub tiers_bps: [u16; 4],
    /// Sum of every creature's value.
    pub total_principal: u64,
    pub vault_bump: u8,
    pub treasury_bump: u8,
    pub bump: u8,
    /// The rate index for a team of 1, 2, 3 and 4, as of `index_at`.
    pub rate_index: [u64; 4],
    pub index_at: i64,
    pub total_paid: u64,
    pub players: u64,
}

impl Config {
    /// The rate index for a team of `active` right now.
    pub fn index_for(&self, active: u8, now: i64) -> u64 {
        let n = active.min(TEAM_SIZE as u8);
        if n == 0 {
            return 0;
        }
        let i = (n - 1) as usize;
        math::index_now(self.rate_index[i], self.tiers_bps[i], now.saturating_sub(self.index_at))
    }
}

#[account]
#[derive(InitSpace)]
pub struct Species {
    pub id: u8,
    pub price: u64,
    pub on_sale: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Player {
    pub owner: Pubkey,
    pub kinds_owned: u8,
    /// How many of the player's creatures count toward the rate.
    pub active_count: u8,
    /// Everything the player has staked, across all their creatures.
    pub active_value: u64,
    /// Running total of the rate this player has earned at, per unit staked.
    pub acc: u64,
    /// The rate index for this player's tier when `acc` was last brought up to date.
    pub index_mark: u64,
    pub total_earned: u64,
    /// What the player can withdraw. The lamports sit in the vault.
    pub balance: u64,
    /// A key on the player's device that may play until `session_expires`.
    pub session_key: Pubkey,
    pub session_expires: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct RefInfo {
    pub owner: Pubkey,
    /// Who invited this player. All zeros if nobody did.
    pub referrer: Pubkey,
    /// Referral earnings waiting to be claimed.
    pub pending: u64,
    /// Everything ever earned from referrals.
    pub total: u64,
    /// How many players named this one as their inviter.
    pub friends: u32,
    pub bump: u8,
}

impl Player {
    /// The signer must be the owner, or the device key while its permission lasts.
    pub fn check_authority(&self, who: &Pubkey, now: i64) -> Result<()> {
        let ok = *who == self.owner
            || (*who == self.session_key && math::session_live(now, self.session_expires));
        require!(ok, VaultError::NotAuthorized);
        Ok(())
    }

    /// Take `amount` out of the game balance.
    pub fn spend(&mut self, amount: u64) -> Result<()> {
        require!(amount <= self.balance, VaultError::NotEnoughBalance);
        self.balance -= amount;
        Ok(())
    }

    /// The rate tier: how many creatures count, at least 1 while anything is
    /// staked, at most 4. Nothing staked earns nothing.
    pub fn tier(&self) -> u8 {
        if self.active_value == 0 {
            0
        } else {
            self.active_count.max(1).min(TEAM_SIZE as u8)
        }
    }

    /// Bring `acc` up to date.
    pub fn update(&mut self, cfg: &Config, now: i64) {
        let n = self.tier();
        let index = cfg.index_for(n, now);
        if n > 0 && self.index_mark >= INDEX_BASE {
            self.acc = self.acc.saturating_add(index.saturating_sub(self.index_mark));
        }
        self.index_mark = index;
    }

    /// Start counting from now at the current tier.
    pub fn remark(&mut self, cfg: &Config, now: i64) {
        self.index_mark = cfg.index_for(self.tier(), now);
    }
}

/// One stake: a purchase or a power-up. Each has its own lock.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq)]
pub struct Lot {
    pub amount: u64,
    pub pending: u64,
    pub snap: u64,
    pub ready_at: i64,
}

#[account]
pub struct Creature {
    pub owner: Pubkey,
    pub species: u8,
    pub base_price: u64,
    pub value: u64,
    pub active: bool,
    pub carry: u64,
    pub bump: u8,
    pub lots: Vec<Lot>,
}

impl Creature {
    /// Account size for a creature holding `lots` stakes.
    pub fn space(lots: usize) -> usize {
        8 + 32 + 1 + 8 + 8 + 1 + 8 + 1 + 4 + lots * 32
    }

    /// Bring every stake's earnings up to date.
    pub fn settle(&mut self, acc: u64) {
        for l in self.lots.iter_mut() {
            l.pending = math::earn(l.pending, l.amount, acc.saturating_sub(l.snap));
            l.snap = acc;
        }
    }
}

// ---------------------------------------------------------------- accounts

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"vault"], bump)]
    pub vault: SystemAccount<'info>,
    #[account(mut, seeds = [b"treasury"], bump)]
    pub treasury: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id: u8)]
pub struct AddSpecies<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(init, payer = admin, space = 8 + Species::INIT_SPACE, seeds = [b"species".as_ref(), &[id]], bump)]
    pub species: Account<'info, Species>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateSpecies<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"species".as_ref(), &[species.id]], bump = species.bump)]
    pub species: Account<'info, Species>,
}

#[derive(Accounts)]
pub struct Register<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(init, payer = owner, space = 8 + Player::INIT_SPACE, seeds = [b"player", owner.key().as_ref()], bump)]
    pub player: Account<'info, Player>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    #[account(mut, seeds = [b"treasury"], bump = config.treasury_bump)]
    pub treasury: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct StartSession<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
}

#[derive(Accounts)]
pub struct EndSession<'info> {
    pub authority: Signer<'info>,
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
}

#[derive(Accounts)]
pub struct OpenReferrals<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + RefInfo::INIT_SPACE, seeds = [b"ref", owner.key().as_ref()], bump)]
    pub ref_info: Account<'info, RefInfo>,
    /// The inviter's record, when one is named.
    #[account(mut)]
    pub referrer_ref: Option<Account<'info, RefInfo>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClaimReferral<'info> {
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"ref", owner.key().as_ref()], bump = ref_info.bump, has_one = owner)]
    pub ref_info: Account<'info, RefInfo>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Buy<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(seeds = [b"species".as_ref(), &[species.id]], bump = species.bump)]
    pub species: Account<'info, Species>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    /// One creature per kind per player.
    #[account(init, payer = owner, space = Creature::space(1),
        seeds = [b"creature", owner.key().as_ref(), &[species.id]], bump)]
    pub creature: Account<'info, Creature>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
    /// The buyer's referral record. Empty if nobody invited them.
    /// CHECK: the address is checked by the seeds; the contents are read by hand.
    #[account(seeds = [b"ref", owner.key().as_ref()], bump)]
    pub my_ref: UncheckedAccount<'info>,
    #[account(mut)]
    pub referrer_ref: Option<Account<'info, RefInfo>>,
}

#[derive(Accounts)]
pub struct AddValue<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, realloc = Creature::space(creature.lots.len() + 1), realloc::payer = owner, realloc::zero = false,
        seeds = [b"creature", owner.key().as_ref(), &[creature.species]], bump = creature.bump, has_one = owner)]
    pub creature: Account<'info, Creature>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: the address is checked by the seeds; the contents are read by hand.
    #[account(seeds = [b"ref", owner.key().as_ref()], bump)]
    pub my_ref: UncheckedAccount<'info>,
    #[account(mut)]
    pub referrer_ref: Option<Account<'info, RefInfo>>,
}

#[derive(Accounts)]
pub struct Collect<'info> {
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Reinvest<'info> {
    pub authority: Signer<'info>,
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
}

#[derive(Accounts)]
pub struct Unlock<'info> {
    pub authority: Signer<'info>,
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [b"creature", owner.key().as_ref(), &[creature.species]], bump = creature.bump, has_one = owner)]
    pub creature: Account<'info, Creature>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct WithdrawFees<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"treasury"], bump = config.treasury_bump)]
    pub treasury: SystemAccount<'info>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

// ---------------------------------------------------------------- errors

// The client reads these by position (6000 + index), so the order is fixed:
// add new errors at the end and never remove one. TeamFull, NotActive,
// MoveTooLarge, SameCreature, StillHeld, RestOneFirst, BadHold, FeeTooHigh and
// BadFeeWallet belong to rules that no longer exist and are kept only to hold
// their numbers.
#[error_code]
pub enum VaultError {
    #[msg("Only the admin can do this")]
    NotAdmin,
    #[msg("Buying and adding value are paused")]
    Paused,
    #[msg("This creature is not on sale")]
    NotOnSale,
    #[msg("Amount must be more than zero")]
    ZeroAmount,
    #[msg("Number too large")]
    Overflow,
    #[msg("Your team is full")]
    TeamFull,
    #[msg("This creature is not on your team")]
    NotActive,
    #[msg("Nothing to collect, or the vault is empty")]
    NothingToCollect,
    #[msg("You can only move value above the price the creature was bought at")]
    MoveTooLarge,
    #[msg("Pick two different creatures")]
    SameCreature,
    #[msg("You can sell 30 days after you last added value")]
    StillHeld,
    #[msg("Rest one creature first: selling this one closes a team spot")]
    RestOneFirst,
    #[msg("A daily rate is above the 2.5% limit")]
    RateTooHigh,
    #[msg("Rates must not go down as the team grows")]
    TiersNotRising,
    #[msg("Hold time is out of range")]
    BadHold,
    #[msg("A fee is above the 10% limit")]
    FeeTooHigh,
    #[msg("The treasury does not hold that much in fees")]
    NotEnoughFees,
    #[msg("This device's permission has ended. Approve again in your wallet")]
    NotAuthorized,
    #[msg("Not enough SOL in your game balance")]
    NotEnoughBalance,
    #[msg("Permission length must be between one second and 7 days")]
    BadSession,
    #[msg("Referral rates must be 15% or less, with tiers in rising order")]
    BadReferral,
    #[msg("The referral accounts for this player are missing or wrong")]
    ReferralMissing,
    #[msg("The fee wallet passed in is not the one the admin set")]
    BadFeeWallet,
    #[msg("A creature passed in is not this player's, or is listed twice")]
    BadCreatureList,
    #[msg("This creature already holds the most stakes it can. Unlock one first")]
    TooManyStakes,
    #[msg("Nothing on this creature has finished its lock yet")]
    NothingReady,
}

// ---------------------------------------------------------------- tests

#[cfg(test)]
mod tests {
    use super::math::*;

    const SOL: u64 = 1_000_000_000;

    #[test]
    fn a_rate_change_only_affects_the_time_after_it() {
        let v = 1_000 * SOL;
        let before = index_now(0, 100, 10 * 86_400);
        let after = index_now(before, 200, 10 * 86_400);
        assert_eq!(earn(0, v, before), 100 * SOL);
        assert_eq!(earn(0, v, after), 300 * SOL);
        let mark = index_now(0, 100, 5 * 86_400);
        assert_eq!(earn(0, v, after - mark), 250 * SOL);
        assert_eq!(earn(7, v, index_now(0, 250, 86_400)), 7 + 25 * SOL);
        assert_eq!(index_now(5, 250, -10), 5);
        assert_eq!(earn(u64::MAX, u64::MAX, u64::MAX), u64::MAX);
    }

    #[test]
    fn earnings_do_not_overflow_on_huge_values() {
        assert_eq!(index_now(u64::MAX, 250, i64::MAX), u64::MAX);
        assert_eq!(earn(0, u64::MAX, u64::MAX), u64::MAX);
        assert_eq!(earn(u64::MAX, u64::MAX / 2, 250 * 86_400), u64::MAX);
    }

    #[test]
    fn referral_share_rises_with_the_stake() {
        let b = [65 * SOL, 130 * SOL, 650 * SOL, 1_300 * SOL];
        let r = [500, 700, 800, 1_000, 1_500];
        let min = SOL / 10;
        assert_eq!(ref_bps(min - 1, min, &b, &r), 0);
        assert_eq!(ref_bps(min, min, &b, &r), 500);
        assert_eq!(ref_bps(65 * SOL, min, &b, &r), 500);
        assert_eq!(ref_bps(65 * SOL + 1, min, &b, &r), 700);
        assert_eq!(ref_bps(130 * SOL + 1, min, &b, &r), 800);
        assert_eq!(ref_bps(650 * SOL + 1, min, &b, &r), 1_000);
        assert_eq!(ref_bps(1_300 * SOL + 1, min, &b, &r), 1_500);
        assert_eq!(ref_bps(u64::MAX, min, &b, &r), 1_500);
        assert_eq!(fee(100 * SOL, ref_bps(100 * SOL, min, &b, &r)), 7 * SOL);
    }

    #[test]
    fn device_permission_ends_on_time() {
        assert!(!session_live(100, 0));
        assert!(session_live(100, 101));
        assert!(!session_live(101, 101));
        assert!(!session_live(i64::MAX, 101));
    }

    #[test]
    fn fees_round_down() {
        assert_eq!(fee(1_000 * SOL, 500), 50 * SOL);
        assert_eq!(fee(10 * SOL, 500), SOL / 2);
        assert_eq!(fee(19, 500), 0);
        assert_eq!(fee(0, 500), 0);
    }
}