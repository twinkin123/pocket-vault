// One-time setup after the program is deployed.
// It opens the three money accounts, sets the daily rates (for good), adds the 15 creatures to the shop with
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

// Same order as the game's creature list (SPECIES in game.js): Flower, Bomb (Common), Sunflower Fairy, Hermit Crab (Rare),
// Wolf, Snake (Epic), Fire Dragon (Legendary), then Dog, Mole, Cactus (Common) and Electric Cat (Rare),
// then the four original creatures: Peeper, Snapper (Common), Nocta (Epic), Skully (Legendary).
const PRICES_SOL = [0.1, 0.1, 1, 1, 3, 3, 10, 0.1, 0.1, 0.1, 1, 0.1, 0.1, 3, 10];
// Daily rates for a team of 1, 2, 3 and 4, in hundredths of a percent.
const PARAMS = { tiersBps: [50, 100, 150, 250] }; // daily rates, set once and never changeable. The 21-day lock, the 5% fee and the invite shares are fixed in the program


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

if (!(await exists(chain.pdas.config()))) await send('initialize (daily rates)', chain.ix.initialize(admin.publicKey, PARAMS));
else console.log('skip: already initialized');

for (let id = 0; id < PRICES_SOL.length; id++) {
  if (await exists(chain.pdas.species(id))) { console.log('skip: creature', id, 'already in the shop'); continue; }
  await send('add creature ' + id + ' at ' + PRICES_SOL[id] + ' SOL', chain.ix.addSpecies(admin.publicKey, id, Math.round(PRICES_SOL[id] * LAMPORTS)));
}
if (fund > 0) await send('fund the rewards pool with ' + fund + ' SOL', chain.ix.fundRewards(admin.publicKey, Math.round(fund * LAMPORTS)));
console.log(dry ? 'Dry run finished. Nothing was sent.' : 'Setup finished. Put the program ID into game/config.js.');
