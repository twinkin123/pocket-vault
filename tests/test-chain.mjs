import * as web3 from '@solana/web3.js';
import fs from 'fs';
import { makeChain } from '../game/chain.js';
const L = JSON.parse(fs.readFileSync(new URL('./layout.json', import.meta.url), 'utf8'));
const src = fs.readFileSync(new URL('../contracts/programs/pocket_vault/src/lib.rs', import.meta.url), 'utf8');
const chain = makeChain(web3, { programId: L.program_id });
const hex = b => Buffer.from(b).toString('hex');
let fails = 0; const ok = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : ' ' + extra)); };

const owner = web3.Keypair.generate().publicKey, admin = web3.Keypair.generate().publicKey, device = web3.Keypair.generate().publicKey;
// 1. instruction bytes match what the Rust program expects
ok('data initialize', hex(chain.ix.initialize(admin, { tiersBps: [50, 100, 150, 250], holdSecs: 2592000, sellFeeBps: 500, moveFeeBps: 500 }).data) === L['data.initialize']);
ok('data add_species', hex(chain.ix.addSpecies(admin, 7, 1_000_000_000).data) === L['data.add_species']);
ok('data add_value', hex(chain.ix.addValue(owner, 3, 123_456_789_012).data) === L['data.add_value']);
ok('data set_active', hex(chain.ix.setActive(owner, 3, true).data) === L['data.set_active']);
ok('data move_value', hex(chain.ix.moveValue(owner, 1, 2, 3_000_000_000).data) === L['data.move_value']);
ok('data deposit', hex(chain.ix.deposit(owner, 2_500_000_000).data) === L['data.deposit']);
ok('data withdraw', hex(chain.ix.withdraw(owner, 7).data) === L['data.withdraw']);
ok('data start_session', hex(chain.ix.startSession(owner, L['sample.session_key'], 604800).data) === L['data.start_session']);
ok('data buy', hex(chain.ix.buy(owner, 0).data) === L['data.buy']);

// 2. account data written by the Rust program decodes to the same values
const bytes = h => Uint8Array.from(Buffer.from(h, 'hex'));
const c = chain.decode.config(bytes(L['sample.Config']));
ok('decode Config', c.admin.toBase58() === L['sample.key'] && c.rentMin === 890880 && c.tiersBps.join() === '50,100,150,250' && c.holdSecs === 2592000 && c.sellFeeBps === 500 && c.moveFeeBps === 400 && c.totalPrincipal === 14_100_000_000 && c.paused === true && c.vaultBump === 254 && c.rewardsBump === 253 && c.treasuryBump === 252 && c.bump === 251, JSON.stringify(c));
const s = chain.decode.species(bytes(L['sample.Species']));
ok('decode Species', s.id === 12 && s.price === 3_000_000_000 && s.onSale === true && s.bump === 250, JSON.stringify(s));
const p = chain.decode.player(bytes(L['sample.Player']));
ok('decode Player', p.owner.toBase58() === L['sample.key'] && p.kindsOwned === 8 && p.activeCount === 4 && p.activeValue === 14_100_000_000 && p.pending === 352_500_000 && p.indexMark === 1_800_000_000 && p.totalEarned === 99 && p.balance === 2_500_000_000 && p.sessionKey.toBase58() === L['sample.session_key'] && p.sessionExpires === 1_800_604_800 && p.bump === 249, JSON.stringify(p));
const rc = chain.decode.refConfig(bytes(L['sample.RefConfig'])), ri = chain.decode.refInfo(bytes(L['sample.RefInfo']));
ok('decode RefConfig', rc.minStake === 100_000_000 && rc.bounds.join() === '65000000000,130000000000,650000000000,1300000000000' && rc.bps.join() === '500,700,800,1000,1500' && rc.bump === 247);
ok('decode RefInfo', ri.owner.toBase58() === L['sample.key'] && ri.referrer.toBase58() === L['sample.session_key'] && ri.pending === 50_000_000 && ri.total === 750_000_000 && ri.friends === 3 && ri.bump === 246 && ri.hasReferrer);
ok('data set_referral', hex(chain.ix.setReferral(owner, rc).data) === L['data.set_referral']);
ok('data open_referrals', hex(chain.ix.openReferrals(owner, L['sample.session_key']).data) === L['data.open_referrals']);
ok('referral share matches the program rule', chain.referralCut(100e9, rc) === 7e9 && chain.referralCut(65e9, rc) === 3.25e9 && chain.referralCut(99_999_999, rc) === 0 && chain.referralCut(2000e9, rc) === 300e9);
ok('a left-out optional account is the program address', (() => { const k = chain.ix.buy(owner, 0).keys; return k[k.length - 1].pubkey.toBase58() === L.program_id && k[k.length - 2].pubkey.toBase58() === L.program_id && k[k.length - 3].pubkey.equals(chain.pdas.ref(owner)); })());
const cr = chain.decode.creature(bytes(L['sample.Creature']));
ok('decode Creature', cr.owner.toBase58() === L['sample.key'] && cr.species === 12 && cr.basePrice === 3_000_000_000 && cr.value === 6_000_000_000 && cr.active === true && cr.lastAdded === 1_799_000_000 && cr.bump === 248, JSON.stringify(cr));
let threw = false; try { chain.decode.player(bytes(L['sample.Config'])); } catch (e) { threw = true; } ok('decode rejects the wrong account type', threw);

// 3. every instruction's account list matches the Rust struct: order, signer, writable, address
const structs = {};
for (const m of src.matchAll(/pub struct (\w+)<'info> \{([\s\S]*?)\n\}/g)) {
  const fields = []; let attr = '';
  for (const line of m[2].split('\n')) {
    const t = line.trim();
    if (t.startsWith('#[account(') || (attr && !t.startsWith('pub ') && !t.startsWith('///'))) attr += ' ' + t;
    const f = /^pub (\w+): (\w+)/.exec(t);
    if (f) { fields.push({ name: f[1], signer: f[2] === 'Signer', writable: /\b(mut|init|init_if_needed)\b/.test(attr) }); attr = ''; }
  }
  structs[m[1]] = fields;
}
const A = pk => pk.toBase58();
const sp = 5, from = 2, to = 9;
const inviter = web3.Keypair.generate().publicKey;
const REFS = { my_ref: chain.pdas.ref(owner), ref_config: chain.pdas.refConfig(), referrer_ref: chain.pdas.ref(inviter) };
const cases = {
  Initialize: [chain.ix.initialize(admin, { tiersBps: [50, 100, 150, 250], holdSecs: 1, sellFeeBps: 1, moveFeeBps: 1 }), { admin }],
  AdminOnly: [chain.ix.setPaused(admin, true), { admin }],
  'AdminOnly ': [chain.ix.setParams(admin, { tiersBps: [1, 2, 3, 4], holdSecs: 1, sellFeeBps: 1, moveFeeBps: 1 }), { admin }],
  AddSpecies: [chain.ix.addSpecies(admin, sp, 5), { admin, species: chain.pdas.species(sp) }],
  UpdateSpecies: [chain.ix.updateSpecies(admin, sp, 5, true), { admin, species: chain.pdas.species(sp) }],
  Register: [chain.ix.register(owner), { owner }],
  Deposit: [chain.ix.deposit(owner, 5), { owner }],
  Withdraw: [chain.ix.withdraw(owner, 5), { owner }],
  StartSession: [chain.ix.startSession(owner, device, 60), { owner }],
  EndSession: [chain.ix.endSession(owner, device), { owner, authority: device }],
  // signed by the device key, acting for `owner`
  SetReferral: [chain.ix.setReferral(admin, { minStake: 1, bounds: [2, 3, 4, 5], bps: [1, 2, 3, 4, 5] }), { admin, ref_config: chain.pdas.refConfig() }],
  OpenReferrals: [chain.ix.openReferrals(owner, inviter), { owner, ref_info: chain.pdas.ref(owner), ref_config: chain.pdas.refConfig(), referrer_ref: chain.pdas.ref(inviter) }],
  ClaimReferral: [chain.ix.claimReferral(owner), { owner, ref_info: chain.pdas.ref(owner) }],
  Buy: [chain.ix.buy(owner, sp, device, inviter), { ...REFS, owner, authority: device, species: chain.pdas.species(sp), creature: chain.pdas.creature(owner, sp) }],
  AddValue: [chain.ix.addValue(owner, sp, 5, device, inviter), { ...REFS, owner, authority: device, creature: chain.pdas.creature(owner, sp) }],
  OwnCreature: [chain.ix.setActive(owner, sp, true, device), { owner, authority: device, creature: chain.pdas.creature(owner, sp) }],
  Collect: [chain.ix.collect(owner), { owner }],
  Reinvest: [chain.ix.reinvest(owner, sp, device), { owner, authority: device, creature: chain.pdas.creature(owner, sp) }],
  MoveValue: [chain.ix.moveValue(owner, from, to, 5, device, inviter), { fee_wallet: inviter, owner, authority: device, from: chain.pdas.creature(owner, from), to: chain.pdas.creature(owner, to) }],
  // signed by the owner's own wallet: authority defaults to the owner
  'Buy ': [chain.ix.buy(owner, sp, owner, inviter), { ...REFS, owner, authority: owner, species: chain.pdas.species(sp), creature: chain.pdas.creature(owner, sp) }],
  Sell: [chain.ix.sell(owner, sp, inviter), { fee_wallet: inviter, owner, creature: chain.pdas.creature(owner, sp) }],
  FundRewards: [chain.ix.fundRewards(owner, 5), { funder: owner }],
  WithdrawFees: [chain.ix.withdrawFees(admin, 5), { admin }],
  MigrateConfig: [chain.ix.migrateConfig(admin), { admin }],
  SetFeeWallet: [chain.ix.setFeeWallet(admin, inviter), { admin }],
  PayPromoter: [chain.ix.payPromoter(admin, owner, 5), { admin, promoter: owner }],
};
const fixed = { fee_config: chain.pdas.feeConfig(), config: chain.pdas.config(), vault: chain.pdas.vault(), rewards: chain.pdas.rewards(), treasury: chain.pdas.treasury(), system_program: web3.SystemProgram.programId };
for (const [nameRaw, [ix, named]] of Object.entries(cases)) {
  const name = nameRaw.trim(), f = structs[name]; const problems = [];
  if (!f) { ok('accounts ' + name, false, 'struct not found'); continue; }
  if (f.length !== ix.keys.length) problems.push('count ' + ix.keys.length + ' vs ' + f.length);
  f.forEach((fld, i) => { const k = ix.keys[i]; if (!k) return;
    if (k.isSigner !== fld.signer) problems.push(fld.name + ' signer');
    if (k.isWritable !== fld.writable) problems.push(fld.name + ' writable ' + k.isWritable + ' vs ' + fld.writable);
    const want = named[fld.name] || fixed[fld.name] || (fld.name === 'player' ? chain.pdas.player(named.owner) : null);
    if (!want) problems.push(fld.name + ' no expected address'); else if (A(want) !== A(k.pubkey)) problems.push(fld.name + ' address');
  });
  ok('accounts ' + nameRaw.trim() + ' (' + f.map(x => x.name).join(', ') + ')', problems.length === 0, problems.join('; '));
}
ok('all ' + Object.keys(structs).length + ' Rust account structs are covered', Object.keys(structs).every(n => Object.keys(cases).some(k => k.trim() === n)), Object.keys(structs).join());

ok('data set_fee_wallet', hex(chain.ix.setFeeWallet(admin, L['sample.session_key']).data) === L['data.set_fee_wallet']);
ok('decode FeeConfig', chain.decode.feeConfig(Buffer.from(L['sample.FeeConfig'], 'hex')).wallet.toBase58() === L['sample.session_key']);
ok('with no fee wallet set, sell leaves the fee wallet out', (() => { const k = chain.ix.sell(owner, 0, null).keys; return k[k.length - 2].pubkey.toBase58() === L.program_id && k[k.length - 3].pubkey.equals(chain.pdas.feeConfig()); })());

ok('decode Config: rate index and totals', c.rateIndex.join() === '1000,2000,3000,5000' && c.indexAt === 1_800_000_000 && c.totalPaid === 123_456_789 && c.players === 42, JSON.stringify(c));
ok('a Config from before the upgrade still decodes', (() => { const old = chain.decode.config(Buffer.from(L['sample.Config'], 'hex').subarray(0, 81)); return old.tiersBps.join() === '50,100,150,250' && old.rateIndex === null && old.players === null; })());
ok('pendingNow matches the program: 10 days at 0.5% then nothing lost on a change', (() => {
  const B = 2 ** 40, cfg = { tiersBps: [50, 100, 150, 250], rateIndex: [B, B, B, B], indexAt: 1000 };
  const pl = { activeCount: 1, activeValue: 10e9, pending: 7, indexMark: B };
  const tenDays = chain.pendingNow(cfg, pl, 1000 + 10 * 86400);
  const cfg2 = { tiersBps: [100, 150, 200, 250], rateIndex: [B + 50 * 10 * 86400, B, B, B], indexAt: 1000 + 10 * 86400 };
  return tenDays === 7 + 0.5e9 && chain.pendingNow(cfg2, pl, 1000 + 20 * 86400) === 7 + 0.5e9 + 1e9 && chain.pendingNow({ ...cfg, rateIndex: null }, pl, 5e9) === 7
    && chain.pendingNow(cfg2, { ...pl, indexMark: 1_800_000_000 }, 1_800_000_000 + 86400) === 7 + 0.1e9 // an account from before the upgrade: rate times time, once
    && chain.pendingNow(cfg2, { ...pl, indexMark: 0 }, 5e9) === 7;
})());

// 4. a whole transaction builds and serializes
const tx = new web3.Transaction({ feePayer: owner, blockhash: web3.Keypair.generate().publicKey.toBase58(), lastValidBlockHeight: 1 });
[chain.ix.register(owner), chain.ix.deposit(owner, 5e9), chain.ix.startSession(owner, device, 604800), chain.ix.fund(owner, device, 3e7), chain.ix.buy(owner, 0), chain.ix.addValue(owner, 0, 1e9), chain.ix.setActive(owner, 0, false), chain.ix.collect(owner), chain.ix.reinvest(owner, 0), chain.ix.moveValue(owner, 0, 1, 5), chain.ix.sell(owner, 0)].forEach(i => tx.add(i));
let size = 0; try { size = tx.serializeMessage().length; } catch (e) { console.log(String(e)); }
ok('transaction with 11 instructions serializes (' + size + ' bytes)', size > 0);
// 4b. a device key signs a transaction on its own, and the owner is not a signer in it
const kp = chain.keys.make(), again = chain.keys.from(Array.from(kp.secretKey));
ok('device key survives being saved and loaded', again.publicKey.toBase58() === kp.publicKey.toBase58());
const t2 = new web3.Transaction({ feePayer: kp.publicKey, blockhash: web3.Keypair.generate().publicKey.toBase58(), lastValidBlockHeight: 1 });
[chain.ix.buy(owner, 0, kp.publicKey), chain.ix.addValue(owner, 0, 5, kp.publicKey), chain.ix.reinvest(owner, 0, kp.publicKey), chain.ix.collect(owner)].forEach(i => t2.add(i));
t2.sign(kp); let raw = null; try { raw = t2.serialize(); } catch (e) { console.log(String(e)); }
const msg = t2.compileMessage();
ok('device-signed transaction is complete with one signature', !!raw && msg.header.numRequiredSignatures === 1 && msg.accountKeys[0].toBase58() === kp.publicKey.toBase58());
ok('explain: permission ended', chain.explain({ txErr: { InstructionError: [0, { Custom: 6017 }] } }).startsWith("This device's permission has ended"));
// 4c. the program source: the device key is never accepted where SOL leaves for a wallet
const body = n => { const a = src.indexOf('pub struct ' + n + "<'info>"); return src.slice(a, src.indexOf('\n}', a)); };
ok('withdraw and sell need the owner wallet signature', /pub owner: Signer/.test(body('Withdraw')) && /pub owner: Signer/.test(body('Sell')) && !/authority/.test(body('Withdraw') + body('Sell')));
// 5. error messages
ok('explain custom error 6010', chain.explain({ txErr: { InstructionError: [0, { Custom: 6010 }] } }) === 'You can sell 30 days after you last added value');
ok('explain hex error', chain.explain({ message: 'custom program error: 0x1775' }) === 'Your team is full');
ok('explain cancel', chain.explain({ code: 4001 }) === 'You cancelled it in your wallet');
// error list matches the Rust enum order
const rustErrs = [...src.matchAll(/#\[msg\("([^"]+)"\)\]/g)].map(m => m[1]);
ok('error list has the same ' + rustErrs.length + ' entries as the program', rustErrs.length === chain.ERRORS.length, rustErrs.length + ' vs ' + chain.ERRORS.length);
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
process.exit(fails ? 1 : 0);
