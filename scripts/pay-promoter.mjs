// Pay a promoter a set fee, from the contract's treasury to their wallet.
//
//   node scripts/pay-promoter.mjs --program <PROGRAM_ID> --key <admin key file> --to <promoter wallet> --sol 3
//   ... --topup    if the treasury is short, first move the shortfall into it from the admin wallet
//   ... --dry      show what would happen, send nothing
//
// The treasury holds the game's collected fees. This can never touch the vault
// (players' creature value), the rewards pool or a player's balance.
// --key   the admin's key file. Keep it private.
// --rpc   network address. Default: https://api.devnet.solana.com
import * as web3 from '@solana/web3.js';
import fs from 'fs';
import os from 'os';
import { makeChain, LAMPORTS } from '../game/chain.js';

const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const fail = msg => { console.error(msg); process.exit(1); };
const programId = arg('program'), dry = !!arg('dry'), topup = !!arg('topup'), rpc = arg('rpc') || 'https://api.devnet.solana.com';
if (!programId || programId === true) fail('Missing --program <PROGRAM_ID>');
let to; try { to = new web3.PublicKey(String(arg('to'))); } catch { fail('Missing or invalid --to <promoter wallet address>'); }
const sol = Number(arg('sol')); if (!(sol > 0)) fail('Missing --sol <amount>, like --sol 3');
const amount = Math.round(sol * LAMPORTS), show = n => (n / LAMPORTS).toFixed(4) + ' SOL';

const chain = makeChain(web3, { programId });
const conn = new web3.Connection(rpc, 'confirmed');
const cfgInfo = await conn.getAccountInfo(chain.pdas.config());
if (!cfgInfo) fail('The game is not set up on this network yet (run scripts/setup.mjs first).');
const cfg = chain.decode.config(cfgInfo.data), T = chain.pdas.treasury();
const available = Math.max(0, (await conn.getBalance(T)) - Number(cfg.rentMin)), short = Math.max(0, amount - available);

console.log('Promoter : ' + to.toBase58());
console.log('Fee      : ' + show(amount));
console.log('Treasury : ' + show(available) + ' available');
if (short && !topup) fail('The treasury is short by ' + show(short) + '. Add --topup to move that much into it from the admin wallet first, or pay a smaller amount.');
if (short) console.log('Top-up   : ' + show(short) + ' from the admin wallet into the treasury');
if (dry) { console.log('Dry run: nothing sent.'); process.exit(0); }

const keyPath = String(arg('key') || '~/.config/solana/id.json').replace(/^~/, os.homedir());
const admin = web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, 'utf8'))));
if (!admin.publicKey.equals(cfg.admin)) fail('That key is not the game admin (' + cfg.admin.toBase58() + ').');
const tx = new web3.Transaction();
if (short) tx.add(web3.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: T, lamports: short }));
tx.add(chain.ix.payPromoter(admin.publicKey, to, amount));
const sig = await web3.sendAndConfirmTransaction(conn, tx, [admin]);
console.log('Paid ' + show(amount) + ' to ' + to.toBase58());
console.log('Transaction: ' + sig);
