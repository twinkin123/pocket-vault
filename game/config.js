// Pocket Vault settings.
//
// programId: leave empty to run the game as a demo with pretend SOL.
//            Paste the deployed program's address here to make the game real:
//            buying, collecting, unlocking and withdrawing then become Solana transactions.
// rpcUrl:    the Solana network address the game talks to.
// network:   shown to players next to their wallet balance.
export const CONFIG = Object.assign({
  programId: 'C2m2umhiThexo3BM6caKfG98Uo4YbTePzDsjb8zN7UCb',
  rpcUrl: 'https://devnet.helius-rpc.com/?api-key=b094b152-503e-4f4c-bf57-ba69794b8776',
  network: 'devnet',
  // launchDate: the day the game opened, shown on the stats bar, like 'December 3 2026'. Leave empty before launch.
  launchDate: '',
  // version: shown on the stats bar.
  version: 'v0.5.0',
}, globalThis.__PV_CONFIG || {});
