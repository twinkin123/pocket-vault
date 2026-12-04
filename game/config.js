// LIVE ON DEVNET: programId below is the program deployed on Solana devnet (test network, free test SOL).
// For the demo with pretend SOL, set programId to ''.
// Pocket Vault settings.
//
// programId: leave empty to run the game as a demo with pretend SOL.
//            Paste the deployed program's address here to make the game real:
//            buying, collecting and selling then become Solana transactions.
// rpcUrl:    the Solana network address the game talks to.
// network:   shown to players next to their wallet balance.
export const CONFIG = Object.assign({
  programId: '8yH8U72EchrJ9fEfjbLCttBP5HXEgC14e6mHG7QWciJ6',
  rpcUrl: 'https://api.devnet.solana.com',
  network: 'devnet',
}, globalThis.__PV_CONFIG || {});
