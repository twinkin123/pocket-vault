# Branch devnet-v1

This branch is the build that is live at https://graceful-gaufre-e8c014.netlify.app
and matches the program deployed on Solana devnet at
`8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6`.

- `game/game.js`, `game/chain.js` and `game/config.js` are byte-for-byte the files
  served by that site on 4 December 2026.
- `game/index.html` is that site's page with one difference: the Collect button
  is a gold coin instead of the earlier orb. Nothing else in the page changed.
- `contracts/programs/pocket_vault/src/lib.rs` and `build/pocket_vault.so` are the
  program source and build that were deployed to devnet.

What this build has: one approval per session, game balance, buy, add value,
rest, move value, collect, reinvest, sell after 30 days.

What it does not have (these are on `main`): earnings without the one-day cap,
referrals, the stats bar.

The files under `tests/` and `scripts/` are the same as on `main`. They expect
the newer program, so `npm run test:program` does not pass on this branch.
