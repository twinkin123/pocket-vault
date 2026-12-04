// One-time setup after the program is deployed.
// It opens the three money accounts, adds the 21 creatures to the shop with
// their prices, and can put SOL into the rewards pool.
//
//   node scripts/setup.mjs --program <PROGRAM_ID> --key ~/.config/solana/id.json
//   node scripts/setup.mjs --program <PROGRAM_ID> --key <file> --fund 1
//   node scripts/setup.mjs --program <PROGRAM_ID> --dry      (print the plan, send nothing)
//
// --key   the admin's key file, as made by `solana-keygen new`. Keep it private.
// --rpc   network address. Default: https://api.devnet.solana.com
// --fund  SOL to add to the rewards pool that earnings are paid from.
import * as web3 from '@solana/web3.js';
import fs from 'fs';
import os from 'os';
import { makeChain, LAMPORTS } from '../game/chain.js';

const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const programId = arg('program'), dry = !!arg('dry'), rpc = arg('rpc') || 'https://api.devnet.solana.com', fund = Number(arg('fund') || 0);
if (!programId || programId === true) { console.error('Missing --program <PROGRAM_ID>'); process.exit(1); }

// Same order as the game's creature list: 6 Common, 7 Rare, 5 Epic, 3 Legendary.
const PRICES_SOL = [...Array(6).fill(0.1), ...Array(7).fill(1), ...Array(5).fill(3), ...Array(3).fill(10)];
// Daily rates for a team of 1, 2, 3 and 4, in hundredths of a percent.
const PARAMS = { tiersBps: [50, 100, 150, 250], holdSecs: 30 * 86400, sellFeeBps: 500, moveFeeBps: 500 };

// Referral share of each stake an invited player opens, by the size of that stake.
// Sizes are in SOL because the program has no dollar price. These stand in for
// $10 / $5,000 / $10,000 / $50,000 / $100,000 at roughly $77 a SOL: change them to suit.
const REFERRAL = { minStakeSol: 0.1, boundsSol: [65, 130, 650, 1300], bps: [500, 700, 800, 1000, 1500] };

const chain = makeChain(web3, { programId });
let admin;
if (dry) admin = web3.Keypair.generate();
else {
  const keyPath = String(arg('key') || '~/.config/solana/id.json').replace(/^~/, os.homedir());
  admin = web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, 'utf8'))));
}
const conn = new web3.Connection(rpc, 'confirmed');
const send = async (label, ...ixs) => {
  if (dry) { console.log('would send:', label); return; }
  const sig = await web3.sendAndConfirmTransaction(conn, new web3.Transaction().add(...ixs), [admin]);
  console.log('done:', label, sig);
};
const exists = async key => (dry ? false : !!(await conn.getAccountInfo(key)));

console.log('Program ', programId);
console.log('Network ', rpc);
console.log('Admin   ', dry ? '(dry run)' : admin.publicKey.toBase58());

if (!(await exists(chain.pdas.config()))) await send('initialize (rates, 30-day hold, 5% fees)', chain.ix.initialize(admin.publicKey, PARAMS));
else {
  console.log('skip: already initialized');
  // A program set up before the rate index existed needs its settings account widened once, after the upgrade.
  const info = dry ? null : await conn.getAccountInfo(chain.pdas.config());
  if (info && chain.decode.config(info.data).rateIndex === null) await send('migrate settings (rate index and running totals)', chain.ix.migrateConfig(admin.publicKey));
}

for (let id = 0; id < PRICES_SOL.length; id++) {
  if (await exists(chain.pdas.species(id))) { console.log('skip: creature', id, 'already in the shop'); continue; }
  await send('add creature ' + id + ' at ' + PRICES_SOL[id] + ' SOL', chain.ix.addSpecies(admin.publicKey, id, Math.round(PRICES_SOL[id] * LAMPORTS)));
}
if (!(await exists(chain.pdas.refConfig()))) await send('set referral rates (5% to 15% of each stake)', chain.ix.setReferral(admin.publicKey,
  { minStake: Math.round(REFERRAL.minStakeSol * LAMPORTS), bounds: REFERRAL.boundsSol.map(x => Math.round(x * LAMPORTS)), bps: REFERRAL.bps }));
else console.log('skip: referral rates already set');
if (fund > 0) await send('fund the rewards pool with ' + fund + ' SOL', chain.ix.fundRewards(admin.publicKey, Math.round(fund * LAMPORTS)));
console.log(dry ? 'Dry run finished. Nothing was sent.' : 'Setup finished. Put the program ID into game/config.js.');
