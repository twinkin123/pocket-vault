//! Pocket Vault: creature vault program for Solana (Anchor).
//!
//! DRAFT. Not audited, not deployed. Devnet testing only until it has had a
//! professional audit and legal review.
//!
//! Everything is paid in SOL. Amounts are in lamports (1 SOL = 1,000,000,000).
//! Money is kept in three separate accounts that only this program can sign for:
//!
//!   vault    : players' principal in SOL. Always equals the sum of all creature
//!              values. No admin instruction can take money out of it.
//!   rewards  : the pool that earnings are paid from. Anyone can fund it.
//!   treasury : the 5% sell and move fees. Only the admin can withdraw it.
//!
//! Earnings build up at the daily rate until the player collects or reinvests;
//! there is no cap. Earnings are only ever paid from `rewards`. If that pool is empty, players
//! keep what they are owed as `pending`, but nothing is paid until it is funded.
//! The program never pays one player's earnings out of another player's
//! principal.
//!
//! Referrals. A player who was invited pays a disclosed share of each stake
//! (5% to 15%, by the size of that stake) to the player who invited them.
//! The share comes out of the invited player's own stake, so their creature
//! starts at the rest. It is held on the inviter's referral record until the
//! inviter claims it. It never comes from the vault or the rewards pool, so
//! every creature stays fully backed. One level only.
//!
//! Game balance and sessions. A player keeps SOL for buying in a game balance
//! (held on their own player account). With one wallet approval they can give
//! a key kept on their device permission to play for a limited time. That key
//! can only buy, add value, rest, move value and reinvest. It can never send
//! SOL to any wallet: withdrawing and selling always need the owner's wallet,
//! and collecting always pays the owner's wallet.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer};

declare_id!("8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6");

/// Hard limits that the admin cannot go past.
pub const MAX_RATE_BPS: u16 = 250; // 2.5% a day
pub const MAX_FEE_BPS: u16 = 1_000; // 10%
pub const MAX_REF_BPS: u16 = 1_500; // a referral share can never be more than 15% of a stake
pub const MAX_HOLD_SECS: i64 = 365 * 86_400;
pub const TEAM_SIZE: usize = 4;
/// The most stakes one creature can hold at once. Unlock some to make room.
pub const MAX_LOTS: usize = 32;
/// Where the rate index starts. It is far above any clock time, so a mark
/// below it can only be a time stamp left by the program version that came
/// before the index (see `Player::accrue`).
pub const INDEX_BASE: u64 = 1 << 40;
/// Clock times before this (September 2020) are not real time stamps.
pub const OLDEST_STAMP: u64 = 1_600_000_000;
/// A device permission can last at most this long before the wallet must approve again.
pub const MAX_SESSION_SECS: i64 = 7 * 86_400;

/// Pure maths, kept apart so it can be unit tested without a validator.
pub mod math {
    pub const BPS: u128 = 10_000;
    pub const DAY: u128 = 86_400;

    /// How many creatures can be active at once. Every player has all four
    /// team spots from the start.
    pub fn max_spots(_kinds_owned: u8) -> u8 {
        super::TEAM_SIZE as u8
    }

    /// Daily rate in basis points for a team of `active` creatures.
    pub fn rate_bps(tiers: &[u16; 4], active: u8, kinds_owned: u8) -> u16 {
        let n = active.min(max_spots(kinds_owned)).min(4);
        if n == 0 {
            0
        } else {
            tiers[(n - 1) as usize]
        }
    }

    /// One day of earnings on `active_value` at `rate` basis points.
    pub fn one_day(active_value: u64, rate: u16) -> u64 {
        (active_value as u128 * rate as u128 / BPS) as u64
    }

    /// New pending amount after `elapsed` seconds. Earnings build up at the
    /// daily rate for as long as the player is away. There is no cap: nothing
    /// is lost by collecting late.
    pub fn accrue(pending: u64, active_value: u64, rate: u16, elapsed: i64) -> u64 {
        if elapsed <= 0 || rate == 0 || active_value == 0 {
            return pending;
        }
        // 100 years is far beyond any real gap and keeps the multiplication
        // inside u128 for any input.
        let secs = (elapsed as u128).min(100 * 365 * DAY);
        let earned = active_value as u128 * rate as u128 * secs / (BPS * DAY);
        (pending as u128 + earned).min(u64::MAX as u128) as u64
    }

    /// The rate index: daily rate (in basis points) added up over time, in
    /// basis-point-seconds. It only ever grows. Earnings between two moments
    /// are `value * (index now - index then)`, so a rate change affects only
    /// the time after it, never the time before.
    pub fn index_now(base: u64, rate: u16, since_secs: i64) -> u64 {
        let secs = since_secs.max(0) as u128;
        (base as u128 + rate as u128 * secs).min(u64::MAX as u128) as u64
    }

    /// New pending amount after the rate index has moved by `index_delta`.
    pub fn earn(pending: u64, active_value: u64, index_delta: u64) -> u64 {
        if index_delta == 0 || active_value == 0 {
            return pending;
        }
        let earned = active_value as u128 * index_delta as u128 / (BPS * DAY);
        (pending as u128 + earned).min(u64::MAX as u128) as u64
    }

    /// The referral share, in basis points, for one stake of `amount`.
    /// Below `min_stake` nothing is paid. `bounds` are the tops of the first
    /// four tiers: a stake above a bound moves to the next rate.
    pub fn ref_bps(amount: u64, min_stake: u64, bounds: &[u64; 4], bps: &[u16; 5]) -> u16 {
        if amount < min_stake {
            return 0;
        }
        let tier = bounds.iter().filter(|b| amount > **b).count();
        bps[tier]
    }

    /// A device permission works only before its end time.
    pub fn session_live(now: i64, expires: i64) -> bool {
        expires > 0 && now < expires
    }

    /// Fee on `amount` at `bps` basis points, rounded down.
    pub fn fee(amount: u64, bps: u16) -> u64 {
        (amount as u128 * bps as u128 / BPS) as u64
    }
}

#[program]
pub mod pocket_vault {
    use super::*;

    /// One-time setup. Opens the three money accounts with their rent minimum.
    pub fn initialize(
        ctx: Context<Initialize>,
        tiers_bps: [u16; 4],
        hold_secs: i64,
        sell_fee_bps: u16,
        move_fee_bps: u16,
    ) -> Result<()> {
        check_params(&tiers_bps, hold_secs, sell_fee_bps, move_fee_bps)?;
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        // Each money account must always keep the rent minimum, so the admin
        // puts that in once and the program never pays it out.
        let rent_min = Rent::get()?.minimum_balance(0);
        for to in [&ctx.accounts.vault, &ctx.accounts.rewards, &ctx.accounts.treasury] {
            send_in(&ctx.accounts.system_program, &ctx.accounts.admin, to, rent_min)?;
        }
        c.rent_min = rent_min;
        c.tiers_bps = tiers_bps;
        c.hold_secs = hold_secs;
        c.sell_fee_bps = sell_fee_bps;
        c.move_fee_bps = move_fee_bps;
        c.total_principal = 0;
        c.rate_index = [INDEX_BASE; 4];
        c.index_at = Clock::get()?.unix_timestamp;
        c.total_paid = 0;
        c.players = 0;
        c.paused = false;
        c.vault_bump = ctx.bumps.vault;
        c.rewards_bump = ctx.bumps.rewards;
        c.treasury_bump = ctx.bumps.treasury;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// Admin, once, after upgrading a program that was set up before the
    /// rate index existed: makes room for the new settings and starts the
    /// index from now. Does nothing if it has already been done.
    pub fn migrate_config(ctx: Context<MigrateConfig>) -> Result<()> {
        let info = ctx.accounts.config.to_account_info();
        let new_len = 8 + Config::INIT_SPACE;
        let old_len = info.data_len();
        {
            let data = info.try_borrow_data()?;
            require!(old_len >= 40 && data[..8] == *Config::DISCRIMINATOR, VaultError::NotAdmin);
            require!(data[8..40] == ctx.accounts.admin.key().to_bytes(), VaultError::NotAdmin);
        }
        if old_len >= new_len {
            return Ok(());
        }
        let need = Rent::get()?.minimum_balance(new_len).saturating_sub(info.lamports());
        if need > 0 {
            system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    Transfer { from: ctx.accounts.admin.to_account_info(), to: info.clone() },
                ),
                need,
            )?;
        }
        info.resize(new_len)?;
        // The new space is all zeros: nothing paid, no players counted. The
        // index starts at its base, from now.
        let now = Clock::get()?.unix_timestamp;
        let mut data = info.try_borrow_mut_data()?;
        for i in 0..4 {
            let at = old_len + i * 8;
            data[at..at + 8].copy_from_slice(&INDEX_BASE.to_le_bytes());
        }
        let at = old_len + 4 * 8;
        data[at..at + 8].copy_from_slice(&now.to_le_bytes());
        Ok(())
    }

    /// Admin: change rates, hold time or fees, within the hard limits.
    pub fn set_params(
        ctx: Context<AdminOnly>,
        tiers_bps: [u16; 4],
        hold_secs: i64,
        sell_fee_bps: u16,
        move_fee_bps: u16,
    ) -> Result<()> {
        check_params(&tiers_bps, hold_secs, sell_fee_bps, move_fee_bps)?;
        let c = &mut ctx.accounts.config;
        // Close the books at the old rates first: everything earned up to now
        // stays earned at the rate that applied when it was earned.
        c.settle_index(Clock::get()?.unix_timestamp);
        c.tiers_bps = tiers_bps;
        c.hold_secs = hold_secs;
        c.sell_fee_bps = sell_fee_bps;
        c.move_fee_bps = move_fee_bps;
        Ok(())
    }

    /// Admin: pause buying and adding value. Collecting and selling always work.
    pub fn set_paused(ctx: Context<AdminOnly>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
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

    /// Send SOL from the Pocket to the owner's wallet. This is the only way
    /// SOL reaches a wallet, and the only place a fee is taken. Only the
    /// owner's wallet can do it, and it is never paused.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let cfg = &ctx.accounts.config;
        let p = &mut ctx.accounts.player;
        require!(amount <= p.balance, VaultError::NotEnoughBalance);
        p.balance -= amount;
        let fee = math::fee(amount, cfg.sell_fee_bps);
        if fee > 0 {
            let fee_to = fee_dest(fee, cfg.rent_min, &ctx.accounts.treasury, &ctx.accounts.fee_config, &ctx.accounts.fee_wallet)?;
            move_lamports(&p.to_account_info(), &fee_to, fee)?;
        }
        move_lamports(&p.to_account_info(), &ctx.accounts.owner.to_account_info(), amount - fee)
    }

    /// Owner: let `session_key` play for `duration_secs`. Replaces any earlier
    /// permission.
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

    /// Admin: set (or change) the referral rates. `bounds` and `min_stake` are
    /// in lamports. Changes apply to stakes made afterwards.
    pub fn set_referral(ctx: Context<SetReferral>, min_stake: u64, bounds: [u64; 4], bps: [u16; 5]) -> Result<()> {
        require!(bps.iter().all(|b| *b <= MAX_REF_BPS), VaultError::BadReferral);
        require!(bounds.windows(2).all(|w| w[0] < w[1]) && min_stake <= bounds[0], VaultError::BadReferral);
        let r = &mut ctx.accounts.ref_config;
        r.min_stake = min_stake;
        r.bounds = bounds;
        r.bps = bps;
        r.bump = ctx.bumps.ref_config;
        Ok(())
    }

    /// Open a player's referral record. Needed to invite others, and it is
    /// where a player records who invited them. The inviter can only be named
    /// here, once, and can never be the player themselves.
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

    /// Pay a player's unclaimed referral earnings into their Pocket, from the
    /// treasury. If the treasury holds less than is owed, it pays what it
    /// has and the rest stays owed. Anyone may send this; the SOL can only go
    /// to that player's own Pocket. It never touches the vault.
    pub fn claim_referral(ctx: Context<ClaimReferral>) -> Result<()> {
        let cfg = &ctx.accounts.config;
        let r = &mut ctx.accounts.ref_info;
        let pay = r.pending.min(spendable(&ctx.accounts.treasury, cfg.rent_min));
        require!(pay > 0, VaultError::NothingToCollect);
        r.pending -= pay;
        let p = &mut ctx.accounts.player;
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.treasury,
            p.to_account_info(),
            pay,
            &[b"treasury", &[cfg.treasury_bump]],
        )?;
        p.balance = add(p.balance, pay)?;
        Ok(())
    }

    /// Buy a creature. `from_pocket` lamports of the price come out of the
    /// Pocket and the rest from the owner's wallet. If the player was
    /// invited, the inviter's share is recorded for them and paid from the
    /// treasury; the whole price goes into the vault as the creature's first
    /// stake, locked for the hold time.
    pub fn buy(ctx: Context<Buy>, from_pocket: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        require!(!cfg.paused, VaultError::Paused);
        let species = &ctx.accounts.species;
        require!(species.on_sale, VaultError::NotOnSale);
        let price = species.price;

        let player = &mut ctx.accounts.player;
        pay_in(&ctx.accounts.system_program, &ctx.accounts.owner, player, price, from_pocket)?;
        referral_credit(price, &player.owner, &ctx.accounts.my_ref, &ctx.accounts.ref_config, &mut ctx.accounts.referrer_ref)?;
        move_lamports(&player.to_account_info(), &ctx.accounts.vault.to_account_info(), price)?;
        player.update(cfg, now);
        player.kinds_owned = player.kinds_owned.checked_add(1).ok_or(VaultError::Overflow)?;

        let c = &mut ctx.accounts.creature;
        c.owner = player.owner;
        c.species = species.id;
        c.base_price = price;
        c.value = price;
        c.active = true; // it counts toward the rate: its power is its price
        c.carry = 0;
        c.bump = ctx.bumps.creature;
        c.lots = vec![Lot { amount: price, pending: 0, snap: player.acc, start: now }];
        player.active_count = player.active_count.checked_add(1).ok_or(VaultError::Overflow)?;
        player.active_value = add(player.active_value, price)?;
        player.remark(cfg, now);
        cfg.total_principal = add(cfg.total_principal, price)?;
        Ok(())
    }

    /// Power up a creature you own. The amount is a new stake with its own
    /// lock, counted from now. It never changes the dates of earlier stakes.
    pub fn add_value(ctx: Context<AddValue>, amount: u64, from_pocket: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        require!(!cfg.paused, VaultError::Paused);

        let player = &mut ctx.accounts.player;
        pay_in(&ctx.accounts.system_program, &ctx.accounts.owner, player, amount, from_pocket)?;
        referral_credit(amount, &player.owner, &ctx.accounts.my_ref, &ctx.accounts.ref_config, &mut ctx.accounts.referrer_ref)?;
        move_lamports(&player.to_account_info(), &ctx.accounts.vault.to_account_info(), amount)?;
        player.update(cfg, now);
        let c = &mut ctx.accounts.creature;
        require!(c.lots.len() < MAX_LOTS, VaultError::TooManyStakes);
        c.lots.push(Lot { amount, pending: 0, snap: player.acc, start: now });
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

    /// Move what the creatures passed in have earned into the player's
    /// Pocket. Paid from the rewards pool only; anything the pool cannot cover
    /// stays waiting. The player does not have to sign: whoever sends the
    /// transaction, the SOL goes to the player's own Pocket and nowhere else.
    /// The creatures are passed as extra accounts.
    pub fn collect<'info>(ctx: Context<'info, Collect<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let player = &mut ctx.accounts.player;
        player.update(cfg, now);
        let mut budget = spendable(&ctx.accounts.rewards, cfg.rent_min);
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
            &ctx.accounts.rewards,
            player.to_account_info(),
            pay,
            &[b"rewards", &[cfg.rewards_bump]],
        )?;
        player.balance = add(player.balance, pay)?;
        player.total_earned = add(player.total_earned, pay)?;
        cfg.total_paid = cfg.total_paid.saturating_add(pay);
        Ok(())
    }

    /// Feed earnings back in: each stake's earnings are added to that same
    /// stake. The money moves from the rewards pool into the vault. No stake's
    /// lock changes. The creatures are passed as extra accounts.
    pub fn reinvest<'info>(ctx: Context<'info, Reinvest<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let player = &mut ctx.accounts.player;
        player.check_authority(&ctx.accounts.authority.key(), now)?;
        player.update(cfg, now);
        let mut budget = spendable(&ctx.accounts.rewards, cfg.rent_min);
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
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.rewards,
            ctx.accounts.vault.to_account_info(),
            total,
            &[b"rewards", &[cfg.rewards_bump]],
        )?;
        player.total_earned = add(player.total_earned, total)?;
        player.active_value = add(player.active_value, total)?;
        player.active_count = player.active_count.checked_add(gained).ok_or(VaultError::Overflow)?;
        player.remark(cfg, now);
        cfg.total_paid = cfg.total_paid.saturating_add(total);
        cfg.total_principal = add(cfg.total_principal, total)?;
        Ok(())
    }

    /// Move every stake on this creature whose lock is over into the player's
    /// Pocket. No fee. Stakes still locked stay where they are. Earnings those
    /// stakes had waiting stay collectable.
    pub fn unlock(ctx: Context<Unlock>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let cfg = &mut ctx.accounts.config;
        let player = &mut ctx.accounts.player;
        player.check_authority(&ctx.accounts.authority.key(), now)?;
        player.update(cfg, now);
        let c = &mut ctx.accounts.creature;
        c.settle(player.acc);
        let hold = cfg.hold_secs;
        let (mut out, mut waiting) = (0u64, 0u64);
        c.lots.retain(|l| {
            if now >= l.start.saturating_add(hold) {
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
            c.active = false; // below its price it no longer counts toward the rate
            player.active_count = player.active_count.saturating_sub(1);
        }
        player.remark(cfg, now);
        cfg.total_principal = sub(cfg.total_principal, out)?;
        Ok(())
    }

    /// Anyone can add money to the rewards pool that earnings are paid from.
    pub fn fund_rewards(ctx: Context<FundRewards>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        send_in(&ctx.accounts.system_program, &ctx.accounts.funder, &ctx.accounts.rewards, amount)?;
        Ok(())
    }

    /// Admin: withdraw collected fees from the treasury. This is the only
    /// account the admin can take money from.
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
                ctx.accounts.admin.to_account_info(),
                amount,
                &[b"treasury", &[cfg.treasury_bump]],
            )?;
        Ok(())
    }

    /// Admin: choose the wallet the 5% sell and move fees are sent to. Until
    /// one is set (or if it is set back to the all-zero address) fees collect
    /// in the treasury.
    pub fn set_fee_wallet(ctx: Context<SetFeeWallet>, wallet: Pubkey) -> Result<()> {
        let f = &mut ctx.accounts.fee_config;
        f.wallet = wallet;
        f.bump = ctx.bumps.fee_config;
        Ok(())
    }

    /// Admin: pay a promoter a set fee, straight from the treasury to the
    /// promoter's wallet. The money can only come from collected fees (plus
    /// anything the admin has sent to the treasury), never from the vault,
    /// the rewards pool or a player's balance.
    pub fn pay_promoter(ctx: Context<PayPromoter>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);
        let cfg = &ctx.accounts.config;
        require!(
            amount <= spendable(&ctx.accounts.treasury, cfg.rent_min),
            VaultError::NotEnoughFees
        );
        send_out(
            &ctx.accounts.system_program,
            &ctx.accounts.treasury,
            ctx.accounts.promoter.to_account_info(),
            amount,
            &[b"treasury", &[cfg.treasury_bump]],
        )?;
        emit!(PromoterPaid { promoter: ctx.accounts.promoter.key(), amount });
        Ok(())
    }
}

/// Written to the transaction log each time a promoter is paid.
#[event]
pub struct PromoterPaid {
    pub promoter: Pubkey,
    pub amount: u64,
}

fn check_params(tiers: &[u16; 4], hold_secs: i64, sell_fee: u16, move_fee: u16) -> Result<()> {
    require!(tiers.iter().all(|r| *r <= MAX_RATE_BPS), VaultError::RateTooHigh);
    require!(tiers.windows(2).all(|w| w[0] <= w[1]), VaultError::TiersNotRising);
    require!((0..=MAX_HOLD_SECS).contains(&hold_secs), VaultError::BadHold);
    require!(sell_fee <= MAX_FEE_BPS && move_fee <= MAX_FEE_BPS, VaultError::FeeTooHigh);
    Ok(())
}

/// SOL from a signer into one of the program's accounts.
fn send_in<'info>(
    sys: &Program<'info, System>,
    from: &Signer<'info>,
    to: &SystemAccount<'info>,
    lamports: u64,
) -> Result<()> {
    system_program::transfer(
        CpiContext::new(
            sys.key(),
            Transfer { from: from.to_account_info(), to: to.to_account_info() },
        ),
        lamports,
    )
}

/// SOL out of one of the program's accounts. `seeds` are that account's seeds.
fn send_out<'info>(
    sys: &Program<'info, System>,
    from: &SystemAccount<'info>,
    to: AccountInfo<'info>,
    lamports: u64,
    seeds: &[&[u8]],
) -> Result<()> {
    system_program::transfer(
        CpiContext::new_with_signer(
            sys.key(),
            Transfer { from: from.to_account_info(), to },
            &[seeds],
        ),
        lamports,
    )
}

/// Pays `amount` into the player's account: `from_pocket` of it is taken from
/// the Pocket and the rest comes from the owner's wallet.
fn pay_in<'info>(
    sys: &Program<'info, System>,
    owner: &Signer<'info>,
    player: &mut Account<'info, Player>,
    amount: u64,
    from_pocket: u64,
) -> Result<()> {
    require!(from_pocket <= amount, VaultError::NotEnoughBalance);
    player.spend(from_pocket)?;
    let from_wallet = amount - from_pocket;
    if from_wallet > 0 {
        system_program::transfer(
            CpiContext::new(sys.key(), Transfer { from: owner.to_account_info(), to: player.to_account_info() }),
            from_wallet,
        )?;
    }
    Ok(())
}

/// Loads creatures passed as extra accounts. Each must be a creature of
/// `owner` at its proper address, writable, and listed once.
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

/// Decides where a fee goes: the fee wallet the admin has set, or the treasury
/// when none is set. A fee too small to open an empty wallet (below the
/// network's minimum balance) also goes to the treasury, so a sale or a move
/// can never fail because of the fee wallet.
fn fee_dest<'info>(
    fee: u64,
    rent_min: u64,
    treasury: &SystemAccount<'info>,
    fee_config: &UncheckedAccount<'info>,
    fee_wallet: &Option<UncheckedAccount<'info>>,
) -> Result<AccountInfo<'info>> {
    if fee_config.data_is_empty() || *fee_config.owner != crate::ID {
        return Ok(treasury.to_account_info());
    }
    let set = FeeConfig::try_deserialize(&mut &fee_config.try_borrow_data()?[..])?;
    if set.wallet == Pubkey::default() {
        return Ok(treasury.to_account_info());
    }
    let w = fee_wallet.as_ref().ok_or(VaultError::BadFeeWallet)?;
    require!(w.key() == set.wallet, VaultError::BadFeeWallet);
    if *w.owner != anchor_lang::system_program::ID || w.lamports().saturating_add(fee) < rent_min {
        return Ok(treasury.to_account_info());
    }
    Ok(w.to_account_info())
}

/// If the player was invited, records the inviter's share of this stake as
/// owed to the inviter. Nothing is taken from the stake: the player gets the
/// full power they paid for. The share is paid from the treasury when the
/// inviter claims it. Does nothing for a player nobody invited.
fn referral_credit<'info>(
    amount: u64,
    player_owner: &Pubkey,
    my_ref: &UncheckedAccount<'info>,
    ref_config: &Option<Account<'info, RefConfig>>,
    referrer_ref: &mut Option<Account<'info, RefInfo>>,
) -> Result<()> {
    // `my_ref` is at a fixed address for this player, so it cannot be left out
    // or swapped. No record there means nobody invited them.
    if my_ref.data_is_empty() || *my_ref.owner != crate::ID {
        return Ok(());
    }
    let me = RefInfo::try_deserialize(&mut &my_ref.try_borrow_data()?[..])?;
    require!(me.owner == *player_owner, VaultError::ReferralMissing);
    if me.referrer == Pubkey::default() {
        return Ok(());
    }
    let cfg = ref_config.as_ref().ok_or(VaultError::ReferralMissing)?;
    let theirs = referrer_ref.as_mut().ok_or(VaultError::ReferralMissing)?;
    require!(theirs.owner == me.referrer, VaultError::ReferralMissing);
    let share = math::fee(amount, math::ref_bps(amount, cfg.min_stake, &cfg.bounds, &cfg.bps));
    theirs.pending = add(theirs.pending, share)?;
    theirs.total = add(theirs.total, share)?;
    Ok(())
}

/// Lamports straight from an account this program owns to any other account.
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
    /// Lamports each money account must always keep. Never paid out.
    pub rent_min: u64,
    /// Daily rate in basis points for 1, 2, 3 and 4 active creatures.
    pub tiers_bps: [u16; 4],
    pub hold_secs: i64,
    pub sell_fee_bps: u16,
    pub move_fee_bps: u16,
    /// Sum of every creature's value, in lamports. Should always equal the
    /// vault balance above the rent minimum.
    pub total_principal: u64,
    pub paused: bool,
    pub vault_bump: u8,
    pub rewards_bump: u8,
    pub treasury_bump: u8,
    pub bump: u8,
    /// The rate index for a team of 1, 2, 3 and 4, as of `index_at`. See
    /// `math::index_now`. Brought up to date whenever the rates change.
    pub rate_index: [u64; 4],
    pub index_at: i64,
    /// Everything ever collected or reinvested by all players, in lamports.
    pub total_paid: u64,
    /// How many players have registered.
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

    /// Bring the stored index up to `now` at the current rates. Called before
    /// the rates change.
    pub fn settle_index(&mut self, now: i64) {
        for n in 1..=TEAM_SIZE as u8 {
            self.rate_index[(n - 1) as usize] = self.index_for(n, now);
        }
        self.index_at = now;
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
    /// How many of the player's creatures count toward the rate: those whose
    /// power is at least the price they were bought at.
    pub active_count: u8,
    /// Everything the player has staked, across all their creatures.
    pub active_value: u64,
    /// Running total of the rate this player has earned at, per unit staked.
    /// A stake's earnings are its amount times how far this has moved since
    /// the stake last settled. See `Player::update`.
    pub acc: u64,
    /// The rate index for this player's tier when `acc` was last brought up
    /// to date.
    pub index_mark: u64,
    pub total_earned: u64,
    /// SOL the player has put in to buy with. Held on this account.
    pub balance: u64,
    /// A key on the player's device that may play until `session_expires`.
    pub session_key: Pubkey,
    pub session_expires: i64,
    pub bump: u8,
}

/// The wallet the sell and move fees are sent to, set by the admin.
#[account]
#[derive(InitSpace)]
pub struct FeeConfig {
    pub wallet: Pubkey,
    pub bump: u8,
}

/// The referral rates, set by the admin.
#[account]
#[derive(InitSpace)]
pub struct RefConfig {
    /// Stakes smaller than this pay no referral share.
    pub min_stake: u64,
    /// Tops of the first four tiers, in lamports.
    pub bounds: [u64; 4],
    /// The share for each of the five tiers, in basis points.
    pub bps: [u16; 5],
    pub bump: u8,
}

/// One per player who invites others or was invited.
#[account]
#[derive(InitSpace)]
pub struct RefInfo {
    pub owner: Pubkey,
    /// Who invited this player. All zeros if nobody did.
    pub referrer: Pubkey,
    /// Referral earnings waiting to be claimed. Held on this account.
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

    /// Bring `acc` up to date: add how far the rate index for this player's
    /// tier has moved since the last time. Call before anything that changes
    /// what is staked or how many creatures count.
    pub fn update(&mut self, cfg: &Config, now: i64) {
        let n = self.tier();
        let index = cfg.index_for(n, now);
        if n > 0 && self.index_mark >= INDEX_BASE {
            self.acc = self.acc.saturating_add(index.saturating_sub(self.index_mark));
        }
        self.index_mark = index;
    }

    /// Start counting from now at the current tier. Call after anything that
    /// changes what is staked or how many creatures count.
    pub fn remark(&mut self, cfg: &Config, now: i64) {
        self.index_mark = cfg.index_for(self.tier(), now);
    }
}

/// One stake: a purchase or a power-up. Each has its own lock.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq)]
pub struct Lot {
    /// What was put in, plus anything reinvested into it.
    pub amount: u64,
    /// Earned by this stake and not yet collected or reinvested.
    pub pending: u64,
    /// The player's `acc` when this stake was last brought up to date.
    pub snap: u64,
    /// When the stake was made. It can be unlocked `hold_secs` after this.
    pub start: i64,
}

#[account]
pub struct Creature {
    pub owner: Pubkey,
    pub species: u8,
    /// Its shop price when it was bought. It counts toward the rate while its
    /// power is at least this.
    pub base_price: u64,
    /// Its power: the sum of its stakes.
    pub value: u64,
    /// True while it counts toward the rate.
    pub active: bool,
    /// Earnings left waiting by stakes that have since been unlocked.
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
    #[account(mut, seeds = [b"rewards"], bump)]
    pub rewards: SystemAccount<'info>,
    #[account(mut, seeds = [b"treasury"], bump)]
    pub treasury: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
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
    #[account(mut, seeds = [b"treasury"], bump = config.treasury_bump)]
    pub treasury: SystemAccount<'info>,
    /// Where the fee wallet is recorded. Its address is fixed, so it cannot be
    /// left out or swapped. Empty until the admin sets a fee wallet.
    /// CHECK: the address is checked by the seeds; the contents are read by hand.
    #[account(seeds = [b"feecfg"], bump)]
    pub fee_config: UncheckedAccount<'info>,
    /// The fee wallet itself. Must be the one on record when one is set.
    /// CHECK: compared with the wallet stored in `fee_config`.
    #[account(mut)]
    pub fee_wallet: Option<UncheckedAccount<'info>>,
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
pub struct SetReferral<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(init_if_needed, payer = admin, space = 8 + RefConfig::INIT_SPACE, seeds = [b"refcfg"], bump)]
    pub ref_config: Account<'info, RefConfig>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct MigrateConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    /// CHECK: the address is checked by the seeds; the owner, the account kind
    /// and the admin stored in it are checked by hand, because an account from
    /// before the upgrade is too short to load the normal way.
    #[account(mut, seeds = [b"config"], bump, owner = crate::ID)]
    pub config: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetFeeWallet<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(init_if_needed, payer = admin, space = 8 + FeeConfig::INIT_SPACE, seeds = [b"feecfg"], bump)]
    pub fee_config: Account<'info, FeeConfig>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct OpenReferrals<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(init, payer = owner, space = 8 + RefInfo::INIT_SPACE, seeds = [b"ref", owner.key().as_ref()], bump)]
    pub ref_info: Account<'info, RefInfo>,
    /// Referrals open only once the admin has set the rates.
    #[account(seeds = [b"refcfg"], bump = ref_config.bump)]
    pub ref_config: Account<'info, RefConfig>,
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
    #[account(mut, seeds = [b"treasury"], bump = config.treasury_bump)]
    pub treasury: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

/// Buying and powering up move SOL out of the owner's wallet, so the owner's
/// wallet always signs them.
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
    /// The buyer's referral record. Its address is fixed, so it cannot be
    /// left out. It is empty if nobody invited them.
    /// CHECK: the address is checked by the seeds; the contents are read by hand.
    #[account(seeds = [b"ref", owner.key().as_ref()], bump)]
    pub my_ref: UncheckedAccount<'info>,
    pub ref_config: Option<Account<'info, RefConfig>>,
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
    /// Grows by one stake's worth of space when needed; the owner pays the small rent.
    #[account(mut, realloc = Creature::space(creature.lots.len() + 1), realloc::payer = owner, realloc::zero = false,
        seeds = [b"creature", owner.key().as_ref(), &[creature.species]], bump = creature.bump, has_one = owner)]
    pub creature: Account<'info, Creature>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
    /// The buyer's referral record. Its address is fixed, so it cannot be
    /// left out. It is empty if nobody invited them.
    /// CHECK: the address is checked by the seeds; the contents are read by hand.
    #[account(seeds = [b"ref", owner.key().as_ref()], bump)]
    pub my_ref: UncheckedAccount<'info>,
    pub ref_config: Option<Account<'info, RefConfig>>,
    #[account(mut)]
    pub referrer_ref: Option<Account<'info, RefInfo>>,
}

/// Anyone can send this for a player, so collecting needs no wallet popup. It
/// is safe because the SOL can only go to that player's own Pocket.
#[derive(Accounts)]
pub struct Collect<'info> {
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [b"rewards"], bump = config.rewards_bump)]
    pub rewards: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

/// In the two structs below `authority` is whoever signs: the owner's wallet,
/// or the device key while its permission lasts. `owner` is the player's wallet.
#[derive(Accounts)]
pub struct Reinvest<'info> {
    pub authority: Signer<'info>,
    pub owner: SystemAccount<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"player", owner.key().as_ref()], bump = player.bump, has_one = owner)]
    pub player: Account<'info, Player>,
    #[account(mut, seeds = [b"rewards"], bump = config.rewards_bump)]
    pub rewards: SystemAccount<'info>,
    #[account(mut, seeds = [b"vault"], bump = config.vault_bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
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
pub struct FundRewards<'info> {
    #[account(mut)]
    pub funder: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"rewards"], bump = config.rewards_bump)]
    pub rewards: SystemAccount<'info>,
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
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct PayPromoter<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ VaultError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"treasury"], bump = config.treasury_bump)]
    pub treasury: SystemAccount<'info>,
    /// The wallet being paid. Any system wallet.
    #[account(mut)]
    pub promoter: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

// ---------------------------------------------------------------- errors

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
    #[msg("Nothing to collect, or the rewards pool is empty")]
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

    const TIERS: [u16; 4] = [50, 100, 150, 250];
    const SOL: u64 = 1_000_000_000; // lamports in one SOL

    #[test]
    fn every_player_has_four_spots() {
        assert_eq!(max_spots(0), 4);
        assert_eq!(max_spots(1), 4);
        assert_eq!(max_spots(21), 4);
    }

    #[test]
    fn rate_follows_team_size_and_spots() {
        assert_eq!(rate_bps(&TIERS, 0, 0), 0);
        assert_eq!(rate_bps(&TIERS, 1, 1), 50);
        assert_eq!(rate_bps(&TIERS, 2, 2), 100);
        assert_eq!(rate_bps(&TIERS, 3, 3), 150);
        // the rate depends only on how many are active, not on how many kinds are owned
        assert_eq!(rate_bps(&TIERS, 4, 4), 250);
        assert_eq!(rate_bps(&TIERS, 4, 21), 250);
        // never more than the 4-creature rate
        assert_eq!(rate_bps(&TIERS, 9, 21), 250);
    }

    #[test]
    fn demo_numbers_match() {
        // 2 creatures worth 1.1 SOL earn 1% = 0.011 SOL a day
        assert_eq!(one_day(1_100_000_000, 100), 11_000_000);
        // 3 worth 6 SOL earn 1.5% = 0.09 SOL
        assert_eq!(one_day(6 * SOL, 150), 90_000_000);
        // 4 worth 14.1 SOL earn 2.5% = 0.3525 SOL
        assert_eq!(one_day(14_100_000_000, 250), 352_500_000);
    }

    #[test]
    fn accrual_is_linear_and_never_stops() {
        let v = 1_000 * SOL;
        assert_eq!(accrue(0, v, 100, 0), 0);
        assert_eq!(accrue(0, v, 100, 43_200), 5 * SOL); // half a day
        assert_eq!(accrue(0, v, 100, 86_400), 10 * SOL); // one day
        assert_eq!(accrue(0, v, 100, 10 * 86_400), 100 * SOL); // ten days away: ten days of earnings
        assert_eq!(accrue(4 * SOL, v, 100, 43_200), 9 * SOL);
        assert_eq!(accrue(95 * SOL, v, 100, 86_400), 105 * SOL);
        // 2.5% a day on 14.1 SOL for 30 days
        assert_eq!(accrue(0, 14_100_000_000, 250, 30 * 86_400), 30 * 352_500_000);
    }

    #[test]
    fn accrual_never_reduces_pending() {
        assert_eq!(accrue(10 * SOL, 100 * SOL, 50, 86_400), 10 * SOL + SOL / 2);
        assert_eq!(accrue(7, 0, 250, 86_400), 7);
        assert_eq!(accrue(7, 100, 0, 86_400), 7);
        assert_eq!(accrue(7, 100, 250, -5), 7);
    }

    #[test]
    fn a_rate_change_only_affects_the_time_after_it() {
        // 10 days at 1% then 10 days at 2% on 1,000 SOL: 100 + 200, not 400 and not 200.
        let v = 1_000 * SOL;
        let before = index_now(0, 100, 10 * 86_400);
        let after = index_now(before, 200, 10 * 86_400);
        assert_eq!(earn(0, v, before), 100 * SOL);
        assert_eq!(earn(0, v, after), 300 * SOL);
        // a player who was marked half way through the first stretch
        let mark = index_now(0, 100, 5 * 86_400);
        assert_eq!(earn(0, v, after - mark), 250 * SOL);
        // the index matches the plain rate-times-time maths when nothing changes
        assert_eq!(earn(7, v, index_now(0, 250, 86_400)), accrue(7, v, 250, 86_400));
        assert_eq!(index_now(5, 250, -10), 5);
        assert_eq!(earn(u64::MAX, u64::MAX, u64::MAX), u64::MAX);
    }

    #[test]
    fn accrual_does_not_overflow_on_huge_values() {
        // Absurd inputs must not panic; the result just stops at the largest number.
        assert_eq!(accrue(0, u64::MAX, 250, i64::MAX), u64::MAX);
        assert_eq!(accrue(u64::MAX, u64::MAX / 2, 250, 86_400), u64::MAX);
    }

    #[test]
    fn referral_share_rises_with_the_stake() {
        // tiers: up to 65 SOL 5%, up to 130 7%, up to 650 8%, up to 1300 10%, above 15%
        let b = [65 * SOL, 130 * SOL, 650 * SOL, 1_300 * SOL];
        let r = [500, 700, 800, 1_000, 1_500];
        let min = SOL / 10;
        assert_eq!(ref_bps(min - 1, min, &b, &r), 0); // too small to count
        assert_eq!(ref_bps(min, min, &b, &r), 500);
        assert_eq!(ref_bps(65 * SOL, min, &b, &r), 500); // the top of a tier still pays that tier
        assert_eq!(ref_bps(65 * SOL + 1, min, &b, &r), 700);
        assert_eq!(ref_bps(130 * SOL + 1, min, &b, &r), 800);
        assert_eq!(ref_bps(650 * SOL + 1, min, &b, &r), 1_000);
        assert_eq!(ref_bps(1_300 * SOL + 1, min, &b, &r), 1_500);
        assert_eq!(ref_bps(u64::MAX, min, &b, &r), 1_500);
        assert_eq!(fee(100 * SOL, ref_bps(100 * SOL, min, &b, &r)), 7 * SOL);
    }

    #[test]
    fn device_permission_ends_on_time() {
        assert!(!session_live(100, 0)); // never started
        assert!(session_live(100, 101));
        assert!(!session_live(101, 101)); // ends exactly at the end time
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
