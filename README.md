# Pocket Vault

A creature-collecting staking game on Solana. Players buy creatures with SOL,
the creatures earn every day, and players collect, reinvest, unlock and
withdraw. This repository holds the game, the Solana program (the "smart
contract"), the code that connects them, and the tests.

**Status: draft.** Not audited. Nothing here is deployed on mainnet and no real
SOL is involved. The economics (where earnings come from) are not decided; see
[Open questions](#open-questions).

## The rules

| Action | What happens | Fee | Who signs |
|---|---|---|---|
| Buy / power up | SOL goes from the Pocket first, then the wallet, into the creature. Each payment is its own stake, locked for 21 days from the moment it is made. A later payment never changes an earlier stake's unlock time. | none | wallet |
| Earn | Every stake earns. The daily rate depends on how many of the player's creatures count: 0.5% / 1% / 1.5% / 2.5% for 1 / 2 / 3 / 4 or more. A creature counts while its power is at least its shop price. Anything staked earns at least the first rate. | | |
| Collect | Earnings go into the player's Pocket. | none | anyone can trigger it |
| Reinvest | Each stake's earnings are added to that same stake. No unlock time changes. | none | wallet or device key |
| Unlock | Every stake on a creature whose lock is over moves to the Pocket. Until then it keeps earning. The creature is kept, even at zero power. | none | wallet or device key |
| Withdraw | Pocket to wallet. The only way SOL reaches a wallet. | 5% | wallet |
| Invites | The inviter is owed a share of every stake their friend makes (each buy and each power-up of 0.1 SOL or more): 5% / 7% / 8% / 10% / 15% by the stake's size, with tiers changing above 65, 130, 650 and 1,300 SOL. Never on reinvested earnings. The friend keeps the full power they paid for; the share is paid from the treasury into the inviter's Pocket when claimed. | none | anyone can trigger the claim |

Other rules:

- There is no deposit step and no team to pick.
- A creature holds at most 32 stakes at once.
- 15 creatures in four rarities, priced 0.1, 1, 3 and 10 SOL. One of each per player.
- 11 of them are Meshtint lines with three models each; four originals (Peeper, Snapper,
  Nocta, Skully) have one model each, so their later forms are the same body with a new
  colour, add-ons and an aura. Every creature evolves at 5x and 20x the price it was bought at.
  Evolving is looks only: earnings depend on power, not form. The form follows the creature's
  current power, so unlocking power can take it back to an earlier form.
- **Invites.** The inviter is owed 5% to 15% of each stake a friend makes, by its size. The friend gets the full power they paid for. The share is paid from the treasury into the inviter's Pocket when they claim it; if the treasury is short it pays what it has and the rest stays owed.
- **Device key.** Inside a player's first wallet approval the game gives a key kept on their device permission to act for 7 days. That key can only reinvest and unlock, so those need no wallet popup (collect needs no signature from the player at all). It can never buy, power up or withdraw.

## Where the money sits

Three accounts that only the program can sign for:

| Account | Holds | What can take money out |
|---|---|---|
| `vault` | Everything staked. Always equals the sum of all stakes. | Only `unlock`, into that player's Pocket. No admin function. |
| `rewards` | The pool earnings are paid from. Anyone can fund it. | Only `collect` and `reinvest`. If it is empty, earnings wait; they are never paid from the vault. |
| `treasury` | Every withdrawal fee, and anything the admin adds. | Referral claims and the admin's fee withdrawals. |

A player's Pocket is held on their own player account.

## What the admin can do

One admin wallet, set at `initialize`:

- `initialize`: once, at launch. Sets the four daily rates (at most 2.5% a day) for good.
- `add_species` / `update_species`: the shop and its prices. Creatures already bought keep their price.
- `withdraw_fees`: take SOL out of the treasury to the admin wallet (to pay a promoter, withdraw it and send it on).

The admin cannot take from the vault, the rewards pool or any player's Pocket.
Fixed for good, with no instruction that can change them: the 21-day lock and
the 5% withdrawal fee (`HOLD_SECS`, `WITHDRAW_FEE_BPS`, the fee always going to
the treasury), the invite shares (`REF_MIN_STAKE`, `REF_BOUNDS`, `REF_BPS`) and the
daily rates once `initialize` has set them. There is no pause.
The admin wallet is, however, also the program's upgrade authority, which can
replace the whole program. Before any real launch that authority should sit
behind a multisig or a timelock, or be given up.

## Layout

```
game/        the game: index.html, game.js (rules and screens), chain.js (talks to the program), config.js
contracts/   the Solana program (Anchor 1.2.2): programs/pocket_vault/src/lib.rs
build/       the built program, pocket_vault.so
scripts/     admin tools: deploy, setup, smoke
tests/       client checks, program tests and a deploy rehearsal
```

`game/config.js` decides the mode. With `programId` empty the game is a demo
with pretend SOL and a fast clock. With a program address it is live: the same
screens, with every action a Solana transaction.

## Running it

```
npm install
npm test                 # everything below, in order
npm run check            # the client builds exactly the bytes and account lists the program expects
npm run test:program     # 118 tests against the built program in a local Solana runtime
npm run test:deploy      # deploys and upgrades the program in that runtime
```

To play the demo, serve the `game/` folder with any static web server (for
example `python3 -m http.server` inside it) and open it in a browser.
`netlify.toml` publishes `game/` as it is.

To rebuild the program after changing `lib.rs`:

```
cd contracts
cargo test -p pocket_vault      # unit tests, and writes the layout the client checks use
cargo-build-sbf                 # then copy target/deploy/pocket_vault.so to build/
```

## Creature art (not in this repository)

The creatures come from Meshtint's *Monsters Ultimate Pack 02* and *Pack 03 (Cute Series)*,
paid Unity Asset Store packs. Their files must not be shared in a public repository, so `game/mon/` and
`game/por/` are left out of git. To rebuild them from your own copy of the pack:

```
cd tools/creatures && npm install
python3 build.py <Pack 02 .unitypackage> <Pack 03 .unitypackage>
python3 portraits.py
```

That writes the models and textures into `game/mon/` and the pictures into `game/por/`.
The four original creatures (Chicken, Crab, Bat, Skull) are free models kept in the repository. Check the packs' licence covers
your use (a web game built outside Unity, and a game involving crypto) before launch.

## Deploying to a test network

1. Make a new program keypair and put its address in `declare_id!` in
   `lib.rs`, then rebuild. (The address in the file belongs to an earlier
   build on devnet with a different account layout; this version cannot be an
   upgrade of it.)
2. `node scripts/deploy.mjs --key <admin key file>` deploys `build/pocket_vault.so`.
3. `node scripts/setup.mjs --program <PROGRAM_ID> --key <admin key file> --fund 1`
   sets the daily rates, adds the 15 creatures and funds the
   rewards pool. Add `--dry` to see the plan without sending anything.
4. Put the program address in `game/config.js`.
5. `node scripts/smoke.mjs` plays one round against the network.


Key files are never committed (see `.gitignore`). Keep the admin key private.

## Open questions

- **Where earnings come from.** The program only pays earnings from the
  rewards pool, which someone has to fund. At 0.5% to 2.5% a day the pool
  pays out far more than the 5% withdrawal fee brings in. This has to be
  settled before any launch.
- **Invite cost.** Invite shares are a cost to the treasury, 5% to 15% of
  every invited stake.
- **Audit and legal review.** Neither has been done.
- **Real-network testing.** Everything here has run in a local runtime and in
  browser tests against a simulated chain, not yet on devnet with a real wallet.
