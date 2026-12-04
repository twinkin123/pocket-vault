// Deploys build/pocket_vault.so. No Solana command-line tools needed.
//   node scripts/deploy.mjs --key <admin key file> [--rpc <url>]             first deploy
//   node scripts/deploy.mjs --key <admin key file> --upgrade [--rpc <url>]   replace the code of the deployed program
// Safe to run again if it stops part way: it carries on where it left off.
import * as web3 from '@solana/web3.js';
import fs from 'fs';
import { deploy, upgrade } from './deploy-lib.mjs';
const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const load = f => web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(f, 'utf8'))));
const here = p => new URL(p, import.meta.url).pathname;
if (!arg('key')) { console.log('Usage: node scripts/deploy.mjs --key <admin key file> [--rpc <url>]'); process.exit(1); }
const payer = load(arg('key')), programKeypair = load(here('../build/pocket_vault-keypair.json')), bytes = fs.readFileSync(here('../build/pocket_vault.so'));
const conn = new web3.Connection(arg('rpc') || 'https://api.devnet.solana.com', { commitment: 'confirmed', disableRetryOnRateLimit: true });
const bufFile = arg('key') + '.deploy-buffer.json';
if (!fs.existsSync(bufFile)) fs.writeFileSync(bufFile, JSON.stringify(Array.from(web3.Keypair.generate().secretKey)), { mode: 0o600 });
// Public RPC addresses limit how fast you may call them, so every call waits and retries when told to slow down.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const calm = async fn => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i < 8 && /429|Too many|fetch failed|timed out|ECONNRESET/i.test(String(e && e.message))) await sleep(1500 * (i + 1)); else throw e; } } };
let bh = null, bhAt = 0;
const blockhash = async () => { if (Date.now() - bhAt > 20000) { bh = await calm(() => conn.getLatestBlockhash('confirmed')); bhAt = Date.now(); } return bh; };
const net = {
  pause: () => sleep(3000),
  rent: n => calm(() => conn.getMinimumBalanceForRentExemption(n)),
  account: k => calm(() => conn.getAccountInfo(k)),
  send: async (ixs, signers) => {
    const { blockhash: recent, lastValidBlockHeight } = await blockhash();
    const tx = new web3.Transaction({ feePayer: signers[0].publicKey, blockhash: recent, lastValidBlockHeight }); ixs.forEach(i => tx.add(i)); tx.sign(...signers);
    const raw = tx.serialize(), signature = await calm(() => conn.sendRawTransaction(raw, { maxRetries: 5 }));
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      const st = (await calm(() => conn.getSignatureStatuses([signature]))).value[0];
      if (st && st.err) throw new Error(JSON.stringify(st.err));
      if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return;
      if (i % 5 === 4) await calm(() => conn.sendRawTransaction(raw, { skipPreflight: true })).catch(() => {});
    }
    throw new Error('not confirmed in time');
  },
};
const up = process.argv.includes('--upgrade');
const bal = await conn.getBalance(payer.publicKey), need = up ? await net.rent(37 + bytes.length) + 5_000_000 : await net.rent(45 + bytes.length) + await net.rent(36) + 5_000_000;
console.log('Admin ' + payer.publicKey.toBase58() + ' holds ' + bal / 1e9 + ' SOL. ' + (up ? 'Upgrading needs about ' + (need / 1e9).toFixed(3) + ' SOL as a deposit, which comes back when it finishes.' : 'Deploying needs about ' + (need / 1e9).toFixed(3) + ' SOL.'));
if (bal < need && !(await net.account(load(bufFile).publicKey))) { console.log('Not enough SOL. Add test SOL to the admin address and run this again.'); process.exit(1); }
if (up) await upgrade(net, { payer, programId: programKeypair.publicKey, bufferKeypair: load(bufFile), bytes, log: m => console.log(m), parallel: 4 });
else await deploy(net, { payer, programKeypair, bufferKeypair: load(bufFile), bytes, log: m => console.log(m), parallel: 4 });
fs.unlinkSync(bufFile);
console.log('Done. Program address: ' + programKeypair.publicKey.toBase58());
