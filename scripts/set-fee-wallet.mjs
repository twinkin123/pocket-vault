// Choose the wallet the 5% sell and move fees are sent to.
//
//   node scripts/set-fee-wallet.mjs --program <PROGRAM_ID> --key <admin key file> --wallet <fee wallet address>
//   ... --wallet treasury    go back to collecting fees in the contract's treasury
//   ... --dry                show what would happen, send nothing
//
// Until a fee wallet is set, fees collect in the treasury. Once it is set,
// each fee goes straight to that wallet when a player sells or moves value.
// --key   the admin's key file. Keep it private.
// --rpc   network address. Default: https://api.devnet.solana.com
import * as web3 from '@solana/web3.js';
import fs from 'fs';
import os from 'os';
import { makeChain } from '../game/chain.js';

const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const fail = msg => { console.error(msg); process.exit(1); };
const programId = arg('program'), dry = !!arg('dry'), rpc = arg('rpc') || 'https://api.devnet.solana.com', raw = arg('wallet');
if (!programId || programId === true) fail('Missing --program <PROGRAM_ID>');
if (!raw || raw === true) fail('Missing --wallet <fee wallet address> (or --wallet treasury)');
let wallet = null;
if (raw !== 'treasury') { try { wallet = new web3.PublicKey(raw); } catch { fail('That is not a valid wallet address: ' + raw); } }

const chain = makeChain(web3, { programId });
const conn = new web3.Connection(rpc, 'confirmed');
const cfgInfo = await conn.getAccountInfo(chain.pdas.config());
if (!cfgInfo) fail('The game is not set up on this network yet (run scripts/setup.mjs first).');
const cfg = chain.decode.config(cfgInfo.data);
const nowInfo = await conn.getAccountInfo(chain.pdas.feeConfig());
const current = nowInfo ? chain.decode.feeConfig(nowInfo.data).wallet : null;
console.log('Fees go to now : ' + (current ? current.toBase58() : 'the treasury'));
console.log('Fees will go to: ' + (wallet ? wallet.toBase58() : 'the treasury'));
if (wallet) {
  const info = await conn.getAccountInfo(wallet);
  if (info && !info.owner.equals(web3.SystemProgram.programId)) fail('That address is not an ordinary wallet. Use a normal SOL wallet address.');
  if (!info) console.log('Note: that wallet is empty. Very small fees go to the treasury until it holds a little SOL.');
}
if (dry) { console.log('Dry run: nothing sent.'); process.exit(0); }

const keyPath = String(arg('key') || '~/.config/solana/id.json').replace(/^~/, os.homedir());
const admin = web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, 'utf8'))));
if (!admin.publicKey.equals(cfg.admin)) fail('That key is not the game admin (' + cfg.admin.toBase58() + ').');
const sig = await web3.sendAndConfirmTransaction(conn, new web3.Transaction().add(chain.ix.setFeeWallet(admin.publicKey, wallet)), [admin]);
console.log('Done. Transaction: ' + sig);
