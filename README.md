# Pocket Vault: complete package

This folder holds the game, the Solana program (the "smart contract"), and the
code that connects them. Everything is priced and paid in SOL.

## The rules in this version

This is what the program in `contracts/` and `build/` enforces, and what the
game in `game/` plays (in demo mode and in live mode).

| Action | What happens | Fee | Who signs |
|---|---|---|---|
| Buy / power up | SOL goes from the Pocket first, then the wallet, into the creature. Each payment is its own stake, locked 30 days from the moment it is made. A later payment never changes earlier dates. | none | wallet |
| Earn | Every creature with power earns. Rate by how many creatures count: 0.5% / 1% / 1.5% / 2.5% a day for 1 / 2 / 3 / 4 or more. A creature counts while its power is at least what it was bought with. | | |
| Collect | Earnings go into the Pocket. | none | anyone can trigger it |
| Reinvest | Each stake's earnings are added to that same stake. No date changes. | none | wallet or device key |
| Unlock | Every stake on a creature whose 30 days are up moves to the Pocket. It keeps earning until then. The creature is kept, even at zero. | none | wallet or device key |
| Withdraw | Pocket to wallet. The only way SOL reaches the wallet. | 5% | wallet |

There is no deposit step and no team to pick. A creature holds at most 32
stakes at once. The device key (set up inside the player's first wallet
approval, valid 7 days) can only reinvest and unlock; it can never move SOL to
or from a wallet. Invites: the inviter earns 5% to 15% of each stake a friend makes. The
friend gets the full power they paid for; the inviter's share is paid from
the treasury into the inviter's Pocket when they claim it. If the treasury is
short it pays what it has and the rest stays owed, so keep it funded (fees
collect there unless a fee wallet is set).

**Devnet still runs the first build**, which has different rules and a
different account layout. Its test creatures cannot be carried over: this
version needs a fresh deployment (a new program address) on devnet, then
`scripts/setup.mjs`. Sections further down that mention selling, moving value,
the game balance or an active team describe that first build.

## Status: first build live on devnet

The program is deployed on Solana **devnet** (the test network; its SOL is free
and worth nothing) and set up with the rules, the 21 creatures and a small
rewards pool.

- Program address: `8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6`
- Admin wallet: `EoCgBYwUgRPLY4NumFNdc9pgTet5RSciKKwbvmS3LeJp` (its key file was
  handed over separately as `pocket-vault-admin-devnet.json`; keep it private)
- `game/config.js` in this package already points at it, so the game in
  `game/` is **live on devnet**. Set `programId` to `''` for the demo.

To play it with a real wallet: put the `game/` folder online (Step 5), set
your wallet to devnet, and get a little devnet SOL into it.

**Waiting to go to devnet: no earnings cap.** The code in this package no
longer stops earnings at one day; they build at the daily rate until the
player collects or reinvests. The program on devnet still has the old one-day
cap until it is upgraded:

```
node scripts/deploy.mjs --key pocket-vault-admin-devnet.json --upgrade
node scripts/setup.mjs --program 8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6 --key pocket-vault-admin-devnet.json
```

The second command switches referrals on. The upgrade also carries the
referral system.

That needs about 1.2 devnet SOL in the admin wallet. About 1 SOL of it is a
deposit that comes back when the upgrade finishes; the rest pays for the
extra space the bigger program needs. Players keep everything through an upgrade.

Steps 1 to 4 below are already done for devnet. They are kept for doing it
again, for example on mainnet later.

## What is in here

| Folder       | What it is                                                        |
|--------------|-------------------------------------------------------------------|
| `game/`      | The game. Plain web files. Works as a demo straight away.         |
| `contracts/` | The Solana program, written in Rust with Anchor 1.2.2.            |
| `scripts/`   | A one-time setup script to run after the program is deployed.     |
| `tests/`     | Checks that the game's connection code matches the program.       |
| `build/`     | The program already built for Solana, plus its address key.       |

## How the game decides between demo and real

`game/config.js` has one setting that matters, `programId`.

- Empty (how it ships): the game is a demo. Pretend SOL, nothing is sent.
- Filled in with the deployed program's address: the game is live and every
  action is a real Solana transaction.

## Stats bar

The landing screen and the menu show five figures: launch date, total value
locked, total payouts made, active users and version.

- Live, the three totals are read from the program's own accounts on Solana,
  so they cannot be typed in or inflated: value locked is the sum of every
  creature's value, payouts are the earnings players have received, and users
  is the number of registered players. They are shown in SOL.
- In the demo they are that browser's pretend numbers, labelled as a demo.
- Launch date and version are set in `game/config.js`.

## Referrals

A player can invite others with a link that ends in `?ref=<their wallet>`.

- The invited player names their inviter once, in their first approval. It
  cannot be changed, and nobody can name themselves.
- Each stake the invited player opens (buying a creature or adding value)
  pays the inviter a share, by the size of that stake: 5% up to 65 SOL, 7% up
  to 130, 8% up to 650, 10% up to 1,300 and 15% above that. Stakes under
  0.1 SOL pay nothing. The admin can change these (never above 15%).
- The share comes out of the invited player's own stake. Their creature
  starts at the rest, and the game tells them so before they buy. It never
  comes from the vault or the rewards pool, so every creature stays fully
  backed.
- The share is held until the inviter claims it. Claiming pays their wallet.
- One level only: an inviter earns nothing from the people their friends
  invite.

The tiers are in SOL because the program does not know the dollar price.

## One approval, then no popups

When live, a player approves once in their wallet. That one approval:

- moves the SOL they chose from their wallet into their **game balance**;
- gives a key stored in their browser permission to play for 7 days;
- sends that key 0.03 SOL to pay network fees.

After that, buying, adding value, resting, moving value, collecting and
reinvesting happen on a tap with no wallet popup.

What the device key can and cannot do is enforced by the program, not by the
game:

| Action                               | Who can do it                     |
|--------------------------------------|-----------------------------------|
| Buy, add value, rest, move, reinvest | wallet, or device key while valid |
| Collect                              | anyone; SOL only goes to the owner's wallet |
| Add SOL to the game balance          | wallet only                       |
| Withdraw the game balance            | wallet only                       |
| Sell a creature                      | wallet only                       |

So a stolen device key cannot send SOL to anyone. The worst it can do is spend
the game balance on that player's own creatures or pay move fees, until it
expires. The permission ends after 7 days (the program refuses longer), when
the player approves a new one, or when they disconnect. Disconnecting also
sends the unused fee SOL back to their wallet. The key lives in the browser's
storage, so a new device or cleared browser data means one more approval.

## What has and has not been tested

Tested:

- The program builds for Solana (`build/pocket_vault.so`, built with
  cargo-build-sbf 4.6.0), and 8 tests of its rate, earnings, fee and permission
  timing maths pass.
- The built program was run inside litesvm, a Solana runtime that runs on one
  computer with no network. 88 checks, run with `npm run test:program`. They
  cover the one approval, playing with the device key, exact earnings,
  with no cap after days away, reinvesting, moving value, the 30-day hold, selling, pausing, the permission
  running out, and that a device key or a stranger cannot withdraw, sell or
  take fees, plus the referral rules: the share at each tier, that it cannot
  be skipped or redirected, and claiming. After each stage they confirm the money adds up to the lamport.
- Deployed to devnet and exercised there with `scripts/smoke.mjs`: earnings
  after 63 seconds were 364 lamports, exactly what the rules give.
- The connection code (`game/chain.js`) builds every instruction with the
  exact bytes and account lists the program expects. 53 checks, run with
  `npm run check`.
- The game's live mode was run against a stand-in for the program: connect,
  the one approval, then buy, add value, rest, move value, collect and
  reinvest with no popup, adding and withdrawing SOL, an expired permission
  asking for approval again, and disconnect. Each sent the right instructions
  and updated the screen.

Not tested:

- A real wallet such as Phantom has not been used yet. On devnet the flow
  was run with key files: the one approval, then the device key bought a
  creature, collected earnings to the owner's wallet, rested and re-activated
  it, and ended its own permission (`scripts/smoke.mjs`).
- Mainnet: never deployed there.
- The game has never talked to the real program or a real wallet.
- Nothing has been audited.

So treat the first deployment to devnet as the real test. Expect to find and
fix problems there. Do not use mainnet or real SOL until the program has been
audited and you have had legal advice.

---

# Directions

Steps 1 to 5 need someone comfortable with a command line. Hand this folder to
a Solana developer and they can follow it as written. Step 0 anyone can do.

## Step 0. See the demo (no setup)

The game is a set of static files. Any way of serving a folder works:

```
cd game
python3 -m http.server 8000
```

Then open http://localhost:8000 and choose "demo wallet". Opening `index.html`
by double-clicking will not work; it has to be served.

## Step 1. Install the tools (once per computer)

Follow the official guide: https://www.anchor-lang.com/docs/installation

It installs Rust, the Solana command-line tools, and Anchor. This package was
written for Anchor 1.2.2, so after installing run:

```
avm install 1.2.2
avm use 1.2.2
```

You also need Node.js 18 or newer for the setup script.

## Step 2. Get a devnet wallet with free test SOL

Devnet is Solana's test network. Its SOL is free and worth nothing.

```
solana-keygen new          # creates your admin key file; keep it private
solana config set -ud      # point the tools at devnet
solana airdrop 2           # free test SOL (repeat if you need more)
```

The key file this creates is the program's admin. Whoever holds it can change
rates and fees, pause buying, and withdraw the fees. Back it up and never
share it or commit it anywhere.

## Step 3. Deploy the program

**Quick way: use the build in this package.** The program is already built and
its address is already written into the code:
`8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6`

```
solana program deploy build/pocket_vault.so --program-id build/pocket_vault-keypair.json
```

Use that address as `<PROGRAM_ID>` in Steps 4 and 5, and skip the rest of this
step. `build/pocket_vault-keypair.json` is what lets you deploy to that
address the first time. Fine for devnet. For mainnet, build it yourself the
long way below so the address key has never been in a shared zip.

No Solana tools installed? This does the same thing with only Node.js:

```
node scripts/deploy.mjs --key <admin key file>
```

**Long way: build it yourself.**

```
cd contracts
anchor build
anchor keys list
```

`anchor keys list` prints the program's real address. Put that address in two
places, replacing the address that is there (`8yH8U72E...`):

- `contracts/programs/pocket_vault/src/lib.rs`, in the `declare_id!("...")` line
- `contracts/Anchor.toml`, under `[programs.devnet]`

(`anchor keys sync` does this for you if your Anchor version has it.)

Then build again and deploy:

```
anchor build
anchor program deploy
```

If your Anchor version says that command does not exist, use `anchor deploy`.
Write down the program address. You need it in the next two steps.

## Step 4. Set the program up

From the top folder of this package:

```
npm install
npm run check                                   # should end with ALL PASSED
npm run test:program                            # runs the built program locally, ALL 88 PASSED
node scripts/setup.mjs --program <PROGRAM_ID> --dry     # shows the plan, sends nothing
node scripts/setup.mjs --program <PROGRAM_ID> --key ~/.config/solana/id.json --fund 1
```

### Changing the daily rates

Rates can be changed with `set_params`. A change only affects the time after
it: the program keeps a running rate index, so everything a player earned
before the change stays earned at the old rate, whether or not they have
collected it. Raising rates does not overpay for the past and cutting them
does not take anything away.

### After upgrading an older deployment

A program that was set up before the rate index existed (the first devnet
build) needs one extra step after the upgrade. `scripts/setup.mjs` does it
when it is needed, and it is safe to run again:

```
node scripts/deploy.mjs --key <admin key file> --upgrade
node scripts/setup.mjs --program <PROGRAM_ID> --key <admin key file>
```

The stats bar (value locked, payouts, players) reads running totals the
program keeps in its settings account, so it works on any network address.
On an upgraded deployment the payout and player totals count from the upgrade.

### Fee wallet

By default the 5% sell and move fees collect in the contract's treasury. To
have them sent straight to a wallet of yours instead:

```
node scripts/set-fee-wallet.mjs --program <PROGRAM_ID> --key <admin key file> --wallet <fee wallet address>
node scripts/set-fee-wallet.mjs --program <PROGRAM_ID> --key <admin key file> --wallet treasury   # back to the treasury
```

Only the admin can change it, and players cannot redirect or skip the fee.
Once a fee wallet is set the treasury stops filling up, so `pay-promoter.mjs`
needs `--topup` (or pay promoters directly from the fee wallet).

### Paying a promoter

To pay a promoter a set fee (say 3 SOL for a video) from the contract:

```
node scripts/pay-promoter.mjs --program <PROGRAM_ID> --key <admin key file> --to <promoter wallet> --sol 3 --dry
node scripts/pay-promoter.mjs --program <PROGRAM_ID> --key <admin key file> --to <promoter wallet> --sol 3
```

The fee is paid from the treasury, which holds the game's collected 5% fees.
If the treasury is short, add `--topup` and the shortfall is first moved into
it from the admin wallet, in the same transaction. This function cannot touch
the vault, the rewards pool or any player's balance. Each payment is recorded
on chain (`PromoterPaid`: wallet and amount).

The last command:

- opens the three money accounts and sets the rules (rates of 0.5%, 1%, 1.5%
  and 2.5% a day by team size, a 30-day hold, 5% fees);
- adds the 21 creatures to the shop (6 at 0.1 SOL, 7 at 1 SOL, 5 at 3 SOL,
  3 at 10 SOL);
- puts 1 test SOL into the rewards pool.

It is safe to run again. It skips anything already done.

To change prices or rates, edit the two tables at the top of
`scripts/setup.mjs` before running it. Prices in `game/game.js` (the `PRICE`
line) are only used by the demo; the live game reads prices from the program.

## Step 5. Switch the game to live and put it online

Open `game/config.js` and paste the program address:

```js
programId: '<PROGRAM_ID>',
rpcUrl: 'https://api.devnet.solana.com',
network: 'devnet',
```

Test it locally first (Step 0), with a Solana wallet such as Phantom set to
devnet. Then upload the `game/` folder to any static web host, for example
Netlify, Vercel, Cloudflare Pages or GitHub Pages. It needs its own web
address: wallets often do not work inside an embedded preview.

## Step 6. What to try once it is live on devnet

1. Connect a wallet. The meadow starts empty.
2. Tap a creature in the shop. "Start playing" appears: pick an amount and
   approve once in the wallet.
3. Buy a creature. There should be no wallet popup from here on.
4. Wait a few minutes, then tap the orb to collect. The SOL should arrive in
   the wallet, again with no popup.
5. Add value, rest a creature, move value between two creatures.
6. In the menu, add SOL and withdraw. Both should ask the wallet.
7. Disconnect and reconnect: it should ask for one approval again.
8. Try to sell: it should refuse until 30 days after value was last added.
   For testing, set `holdSecs` in `scripts/setup.mjs` to something short
   before running setup.

---

# Things to know before real money

**Earnings come only from the rewards pool.** The program pays what players
have earned out of the rewards account and nowhere else. If that account is
empty, players are told the pool is empty and their earnings wait. Someone has
to keep it funded (`--fund`, or the `fund_rewards` instruction). The rates are
a ceiling, not a promise.

**The program never uses one player's money to pay another.** Players' SOL sits
in its own account. The admin can withdraw fees only.

**Earnings run in real time when live.** The demo's fast clock (a day in 24
seconds) is demo only.

**Differences between live and demo:**

- Reinvest goes to your highest-value active creature. The demo splits it
  across the team.
- Automatic reinvesting is demo only. A program cannot act by itself, so this
  needs a separate always-on service.
- Each player can own one of each kind of creature.
- Live has a game balance that buying draws from. Collecting and selling pay
  the wallet directly.

**Before mainnet:**

1. A professional security audit of `contracts/`.
2. Legal advice. A product that takes deposits and pays a daily return is
   regulated in most countries.
3. Put the program's upgrade authority and the admin key behind a multisig.
4. A paid Solana network provider for `rpcUrl`. The free public addresses
   often refuse requests from websites.

# Credits

Creature models: "Cute Animated Monsters" by Quaternius. Nature models:
"Stylized Nature MegaKit" by Quaternius. Both are released under CC0
(public domain). 3D engine: three.js (MIT).
