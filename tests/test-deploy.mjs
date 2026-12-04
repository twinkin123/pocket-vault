// Checks scripts/deploy-lib.mjs by deploying the built program into the local
// runtime the same way it will be deployed to devnet, then calling it.
import * as web3 from '@solana/web3.js';
import { LiteSVM, FailedTransactionMetadata } from 'litesvm';
import { getTransactionDecoder } from '@solana/kit';
import fs from 'fs';
import { deploy, upgrade } from '../scripts/deploy-lib.mjs';
import { makeChain } from '../game/chain.js';
const svm = new LiteSVM(), dec = getTransactionDecoder();
const payer = web3.Keypair.generate(); svm.airdrop(payer.publicKey.toBase58(), 10_000_000_000n);
const programKeypair = web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(new URL('../build/pocket_vault-keypair.json', import.meta.url)))));
const newBytes = fs.readFileSync(new URL('../build/pocket_vault.so', import.meta.url));
// PV_OLD=<file> deploys an older build first, to rehearse upgrading a live program to the current one.
const bytes = process.env.PV_OLD ? fs.readFileSync(process.env.PV_OLD) : newBytes;
{ const k = svm.getClock(); k.unixTimestamp = 1_800_000_000n; svm.setClock(k); } // a realistic date, like a real network
let sent = 0;
const net = {
  pause: async () => { svm.warpToSlot(svm.getClock().slot + 2n); },
  rent: async n => Number(svm.minimumBalanceForRentExemption(BigInt(n))),
  account: async k => { const a = svm.getAccount(k.toBase58()); return a.exists ? { data: a.data, lamports: Number(a.lamports) } : null; },
  send: async (ixs, signers) => { const tx = new web3.Transaction({ feePayer: signers[0].publicKey, recentBlockhash: svm.latestBlockhash() }); ixs.forEach(i => tx.add(i)); tx.sign(...signers);
    const r = svm.sendTransaction(dec.decode(tx.serialize())); svm.expireBlockhash(); sent++;
    if (r instanceof FailedTransactionMetadata) throw new Error(String(r.err()) + '\n' + r.meta().logs().slice(-5).join('\n')); },
};
const start = svm.getBalance(payer.publicKey.toBase58());
const out = await deploy(net, { payer, programKeypair, bufferKeypair: web3.Keypair.generate(), bytes, log: m => console.log('  ' + m) });
console.log('transactions:', sent, '| cost in SOL:', Number(start - svm.getBalance(payer.publicKey.toBase58())) / 1e9);
// the deployed program must answer: run initialize through it
const c = svm.getClock(); svm.warpToSlot(c.slot + 2n); // a program can be called from the slot after it is deployed
const chain = makeChain(web3, { programId: out.programId.toBase58() });
await net.send([chain.ix.initialize(payer.publicKey, { tiersBps: [50, 100, 150, 250], holdSecs: 2592000, sellFeeBps: 500, moveFeeBps: 500 })], [payer]);
const cfg = chain.decode.config(svm.getAccount(chain.pdas.config().toBase58()).data);
let good = cfg.admin.equals(payer.publicKey) && cfg.tiersBps[3] === 250;
// a player buys a creature, then the program is upgraded underneath them
const P = payer.publicKey, warp = secs => { const k = svm.getClock(); k.unixTimestamp += BigInt(secs); k.slot += BigInt(Math.ceil(secs / 0.4)); svm.setClock(k); };
await net.send([chain.ix.addSpecies(P, 0, 100_000_000), chain.ix.fundRewards(P, 1_000_000_000)], [payer]);
// When rehearsing an upgrade from the build that is live on devnet (PV_OLD), talk to the old program the old way:
// its `register` did not take the settings account.
const legacy = !!process.env.PV_OLD, registerIx = chain.ix.register(P);
if (legacy) registerIx.keys.splice(1, 1);
await net.send([registerIx, chain.ix.deposit(P, 100_000_000), chain.ix.buy(P, 0)], [payer]);
await upgrade(net, { payer, programId: out.programId, bufferKeypair: web3.Keypair.generate(), bytes: newBytes, log: m => console.log('  ' + m) });
// an older deployment needs its settings account widened once; on a current one this does nothing
await net.send([chain.ix.migrateConfig(P)], [payer]);
await net.send([chain.ix.migrateConfig(P)], [payer]); // safe to repeat
const cfg2 = chain.decode.config(svm.getAccount(chain.pdas.config().toBase58()).data);
good = good && cfg2.rateIndex && cfg2.rateIndex.every(x => x >= 2 ** 40) && cfg2.tiersBps[3] === 250 && cfg2.admin.equals(P);
console.log('settings after the upgrade: rate index', cfg2.rateIndex ? 'present' : 'MISSING', '| admin kept:', cfg2.admin.equals(P));
warp(3 * 86400);
const before = svm.getBalance(P.toBase58());
await net.send([chain.ix.collect(P)], [payer]);
const got = Number(svm.getBalance(P.toBase58()) - before) + 5000, cr = chain.decode.creature(svm.getAccount(chain.pdas.creature(P, 0).toBase58()).data);
console.log('after the upgrade: creature still worth', cr.value / 1e9, 'SOL; 3 days away collected', got, 'lamports (3 days at 0.5% on 0.1 SOL = 1500000)');
good = good && cr.value === 100_000_000 && got === 1_500_000;
console.log(good ? 'DEPLOY TEST PASSED' : 'DEPLOY TEST FAILED'); process.exit(good ? 0 : 1);
