// A short real-network check: one approval, then the device key buys a creature
// and collects, with no further wallet signatures.
//   node scripts/smoke.mjs --program <PROGRAM_ID> --key <player key file with ~0.13 SOL> [--rpc <url>]
import * as web3 from '@solana/web3.js';
import fs from 'fs';
import { makeChain } from '../game/chain.js';
const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const owner = web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(arg('key'), 'utf8'))));
const conn = new web3.Connection(arg('rpc') || 'https://api.devnet.solana.com', { commitment: 'confirmed', disableRetryOnRateLimit: true });
const chain = makeChain(web3, { programId: arg('program') }), ix = chain.ix, O = owner.publicKey;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const calm = async fn => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i < 8 && /429|Too many|fetch failed|timed out/i.test(String(e && e.message))) await sleep(1500 * (i + 1)); else throw e; } } };
async function send(label, ixs, signers) {
  const { blockhash, lastValidBlockHeight } = await calm(() => conn.getLatestBlockhash('confirmed'));
  const tx = new web3.Transaction({ feePayer: signers[0].publicKey, blockhash, lastValidBlockHeight }); ixs.forEach(i => tx.add(i)); tx.sign(...signers);
  const sig = await calm(() => conn.sendRawTransaction(tx.serialize(), { maxRetries: 5 }));
  for (let i = 0; i < 30; i++) { await sleep(2000); const st = (await calm(() => conn.getSignatureStatuses([sig]))).value[0];
    if (st && st.err) throw new Error(label + ' failed: ' + JSON.stringify(st.err));
    if (st && st.confirmationStatus !== 'processed') { console.log('ok   ' + label + '  ' + sig.slice(0, 16) + '…'); return sig; } }
  throw new Error(label + ' not confirmed');
}
const state = () => calm(() => chain.fetchState(conn, O, 21));
const device = chain.keys.make(), D = device.publicKey;
let s = await state();
console.log('player ' + O.toBase58() + ' wallet ' + s.balance / 1e9 + ' SOL, registered: ' + !!s.player);
const id = [0, 1, 2, 3, 4, 5].find(i => !s.creatures.some(c => c.id === i));
await send('ONE APPROVAL (owner signs): ' + (s.player ? '' : 'register + ') + 'buy creature ' + id + ' from the wallet + 7-day device permission + fee SOL',
  [...(s.player ? [] : [ix.register(O)]), ix.buy(O, id), ix.startSession(O, D, 7 * 86400), ix.fund(O, D, 0.005e9)], [owner]);
s = await state();
const c = s.creatures.find(x => x.id === id), ids = s.creatures.map(x => x.id);
console.log('     creature power ' + c.value / 1e9 + ' SOL in ' + c.lots.length + ' stake, counts ' + c.active);
console.log('     waiting 60 seconds to earn…'); await sleep(60000);
const before = (await state()).gameBalance;
await send('device key collects into the Pocket (no wallet signature)', [ix.collect(O, ids)], [device]);
s = await state();
console.log('     Pocket received ' + (s.gameBalance - before) + ' lamports of earnings; total earned ' + s.player.totalEarned);
console.log('     waiting 30 seconds…'); await sleep(30000);
await send('device key reinvests (no wallet signature)', [ix.reinvest(O, ids, D)], [device]);
const left = await calm(() => conn.getBalance(D));
await send('device ends its permission and returns its fee SOL', [ix.endSession(O, D), ix.fund(D, O, left - 5000)], [device]);
await send('owner withdraws the Pocket to the wallet (5% fee)', [ix.withdraw(O, s.gameBalance, s.feeWallet)], [owner]);
const end = await state();
console.log(s.gameBalance - before > 0 && end.gameBalance === 0 && end.creatures.some(x => x.id === id && x.lots[0].amount > c.value) ? 'SMOKE TEST PASSED' : 'SMOKE TEST FAILED');
