// Runs the BUILT program (build/pocket_vault.so) inside litesvm, a Solana
// runtime that lives in this process, and drives it with the same connection
// code the game uses (game/chain.js). No network, no real SOL.
import * as web3 from '@solana/web3.js';
import { LiteSVM, Clock, FailedTransactionMetadata } from 'litesvm';
import { getTransactionDecoder } from '@solana/kit';
import fs from 'fs';
import { makeChain } from '../game/chain.js';

const L = JSON.parse(fs.readFileSync(new URL('./layout.json', import.meta.url), 'utf8'));
const chain = makeChain(web3, { programId: L.program_id });
const SOL = 1_000_000_000, DAY = 86_400;
const svm = new LiteSVM();
svm.addProgramFromFile(L.program_id, new URL('../build/pocket_vault.so', import.meta.url).pathname);
const dec = getTransactionDecoder();
let fails = 0, n = 0;
const ok = (name, cond, extra = '') => { n++; if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  -> ' + extra)); };

const admin = web3.Keypair.generate(), owner = web3.Keypair.generate(), device = web3.Keypair.generate(), stranger = web3.Keypair.generate();
for (const k of [admin, owner, stranger]) svm.airdrop(k.publicKey.toBase58(), BigInt(100 * SOL));

// Sends a transaction. The first signer pays the fee. Returns null on success or the program's error number.
function send(ixs, signers) {
  const tx = new web3.Transaction({ feePayer: signers[0].publicKey, recentBlockhash: svm.latestBlockhash() });
  ixs.forEach(i => tx.add(i)); tx.sign(...signers);
  const res = svm.sendTransaction(dec.decode(tx.serialize()));
  svm.expireBlockhash();
  if (!(res instanceof FailedTransactionMetadata)) return null;
  const logs = res.meta().logs().join('\n'), m = /Error Number: (\d+)/.exec(logs) || /custom program error: 0x([0-9a-f]+)/.exec(logs);
  return m ? (/0x/.test(m[0]) ? parseInt(m[1], 16) : +m[1]) : 'failed: ' + String(res.err()) + '\n' + logs.slice(-600);
}
const info = k => svm.getAccount(k.toBase58());
const lamports = k => { const a = info(k); return a.exists ? Number(a.lamports) : 0; };
const data = k => info(k).data;
const player = () => chain.decode.player(data(chain.pdas.player(owner.publicKey)));
const creature = id => chain.decode.creature(data(chain.pdas.creature(owner.publicKey, id)));
const config = () => chain.decode.config(data(chain.pdas.config()));
const has = k => info(k).exists;
const warp = secs => { const c = svm.getClock(); svm.setClock(new Clock(c.slot + BigInt(Math.ceil(secs / 0.4)), c.epochStartTimestamp, c.epoch, c.leaderScheduleEpoch, c.unixTimestamp + BigInt(secs))); };
const O = owner.publicKey, D = device.publicKey, ix = chain.ix;
// The money must always add up: vault = all creature values, player account = rent + game balance.
function invariants(label, ids) {
  const c = config(), sum = ids.filter(i => has(chain.pdas.creature(O, i))).reduce((s, i) => s + creature(i).value, 0);
  const vault = lamports(chain.pdas.vault()) - c.rentMin;
  const p = player(), pRent = Number(svm.minimumBalanceForRentExemption(BigInt(data(chain.pdas.player(O)).length)));
  ok('money adds up ' + label, vault === c.totalPrincipal && sum === c.totalPrincipal && lamports(chain.pdas.player(O)) - pRent === p.balance,
    JSON.stringify({ vault, total: c.totalPrincipal, sum, playerExtra: lamports(chain.pdas.player(O)) - pRent, balance: p.balance }));
}

// ---- setup, as scripts/setup.mjs does it
ok('initialize', send([ix.initialize(admin.publicKey, { tiersBps: [50, 100, 150, 250], holdSecs: 30 * DAY, sellFeeBps: 500, moveFeeBps: 500 })], [admin]) === null);
ok('a second initialize is refused', send([ix.initialize(stranger.publicKey, { tiersBps: [50, 100, 150, 250], holdSecs: 0, sellFeeBps: 0, moveFeeBps: 0 })], [stranger]) !== null);
ok('add creatures 0, 1, 2, 3, 6 and 13 to the shop', send([ix.addSpecies(admin.publicKey, 0, 0.1 * SOL), ix.addSpecies(admin.publicKey, 1, 0.1 * SOL), ix.addSpecies(admin.publicKey, 2, 0.1 * SOL), ix.addSpecies(admin.publicKey, 3, 0.1 * SOL), ix.addSpecies(admin.publicKey, 6, SOL), ix.addSpecies(admin.publicKey, 13, 3 * SOL)], [admin]) === null);
ok('a stranger cannot add a creature', send([ix.addSpecies(stranger.publicKey, 2, 5)], [stranger]) !== null);
ok('a stranger cannot change the rates', send([ix.setParams(stranger.publicKey, { tiersBps: [250, 250, 250, 250], holdSecs: 0, sellFeeBps: 0, moveFeeBps: 0 })], [stranger]) !== null);
ok('rates above 2.5% a day are refused (6012)', send([ix.setParams(admin.publicKey, { tiersBps: [50, 100, 150, 251], holdSecs: 0, sellFeeBps: 0, moveFeeBps: 0 })], [admin]) === 6012);
ok('fund the rewards pool with 2 SOL', send([ix.fundRewards(admin.publicKey, 2 * SOL)], [admin]) === null);

// ---- the one approval
ok('a permission longer than 7 days is refused (6019)', send([ix.register(O), ix.startSession(O, D, 8 * DAY)], [owner]) === 6019);
const w0 = lamports(O);
ok('ONE APPROVAL: register + add 5 SOL + 7-day permission + fee SOL', send([ix.register(O), ix.deposit(O, 5 * SOL), ix.startSession(O, D, 7 * DAY), ix.fund(O, D, 0.03 * SOL)], [owner]) === null);
ok('game balance is 5 SOL and the device key is recorded', player().balance === 5 * SOL && player().sessionKey.equals(D));
invariants('after the approval', []);

// ---- playing with the device key only (no wallet signature)
ok('device buys creature 0', send([ix.buy(O, 0, D)], [device]) === null);
ok('  it is active, worth 0.1 SOL, balance now 4.9', creature(0).active && creature(0).value === 0.1 * SOL && player().balance === 4.9 * SOL);
ok('device buys creature 6', send([ix.buy(O, 6, D)], [device]) === null);
ok('device adds 1 SOL of value to creature 6', send([ix.addValue(O, 6, SOL, D)], [device]) === null);
ok('  value 2 SOL, balance 2.9', creature(6).value === 2 * SOL && player().balance === 2.9 * SOL);
ok('buying the same kind twice is refused', send([ix.buy(O, 0, D)], [device]) !== null);
ok('spending more than the game balance is refused (6018)', send([ix.addValue(O, 6, 50 * SOL, D)], [device]) === 6018);
ok('device rests creature 6', send([ix.setActive(O, 6, false, D)], [device]) === null && !creature(6).active && player().activeCount === 1);
ok('device makes it active again', send([ix.setActive(O, 6, true, D)], [device]) === null && player().activeCount === 2 && player().activeValue === 2.1 * SOL);
ok('a creature that costs more than the game balance is refused (6018)', send([ix.buy(O, 13, D)], [device]) === 6018 && !has(chain.pdas.creature(O, 13)));
ok('device buys creature 1: all four spots are open, so it joins the team as the 3rd', send([ix.buy(O, 1, D)], [device]) === null && creature(1).active && player().activeCount === 3 && player().balance === 2.8 * SOL);
ok('a 4th creature joins the team too', send([ix.deposit(O, 0.2 * SOL)], [owner]) === null && send([ix.buy(O, 2, D)], [device]) === null && creature(2).active && player().activeCount === 4);
ok('a 5th creature is bought resting: the team holds 4', send([ix.buy(O, 3, D)], [device]) === null && !creature(3).active && player().activeCount === 4);
ok('a 5th active creature is refused (6005)', send([ix.setActive(O, 3, true, D)], [device]) === 6005);
ok('device rests creatures 1 and 2, leaving 2 active', send([ix.setActive(O, 1, false, D), ix.setActive(O, 2, false, D)], [device]) === null && player().activeCount === 2 && player().activeValue === 2.1 * SOL && player().balance === 2.8 * SOL);
invariants('after buying', [0, 1, 2, 3, 6]);

// ---- earning
warp(DAY / 2);
let before = lamports(O);
ok('collect after half a day, sent by the device', send([ix.collect(O)], [device]) === null);
ok('  exactly 0.0105 SOL (1% of 2.1 SOL, half a day) reached the OWNER wallet', lamports(O) - before === 10_500_000, String(lamports(O) - before));
warp(3 * DAY);
before = lamports(O);
ok('a stranger can send collect too', send([ix.collect(O)], [stranger]) === null);
ok('  and it still pays the owner: 3 days away earned all 3 days (0.063 SOL), no cap', lamports(O) - before === 63_000_000, String(lamports(O) - before));
warp(DAY);
ok('device reinvests into creature 6', send([ix.reinvest(O, 6, D)], [device]) === null);
ok('  creature 6 grew by one day of earnings', creature(6).value === 2 * SOL + 21_000_000, String(creature(6).value));
ok('collect with nothing earned is refused (6007)', send([ix.collect(O)], [device]) === 6007);
const t0 = lamports(chain.pdas.treasury());
ok('device moves 0.5 SOL of value from creature 6 to creature 0', send([ix.moveValue(O, 6, 0, 0.5 * SOL, D)], [device]) === null);
ok('  5% fee went to the treasury, the rest arrived', lamports(chain.pdas.treasury()) - t0 === 0.025 * SOL && creature(0).value === 0.1 * SOL + 0.475 * SOL);
ok('moving below the bought-at price is refused (6008)', send([ix.moveValue(O, 0, 6, 0.5 * SOL, D)], [device]) === 6008);
invariants('after earning and moving', [0, 1, 2, 3, 6]);

// ---- what the device key and strangers must NOT be able to do
ok('a stranger cannot buy for the player (6017)', send([ix.buy(O, 13, stranger.publicKey)], [stranger]) === 6017 && send([ix.addValue(O, 0, 1, stranger.publicKey)], [stranger]) === 6017);
ok('a stranger cannot rest the player\'s creature (6017)', send([ix.setActive(O, 0, false, stranger.publicKey)], [stranger]) === 6017);
// Withdraw and sell list the owner as a signer. Send them with the owner NOT signing, signed by the device instead.
const unsign = (i, by) => { i.keys.forEach(k => { if (k.pubkey.equals(O)) k.isSigner = false; }); i.keys.push({ pubkey: by, isSigner: true, isWritable: false }); return i; };
ok('device cannot withdraw the game balance', send([unsign(ix.withdraw(O, SOL), D)], [device]) !== null && player().balance === 2.8 * SOL, String(player().balance));
ok('device cannot sell', send([unsign(ix.sell(O, 0), D)], [device]) !== null && has(chain.pdas.creature(O, 0)));
ok('device cannot add to or start a permission', send([unsign(ix.startSession(O, stranger.publicKey, DAY), D)], [device]) !== null && player().sessionKey.equals(D));
ok('a stranger cannot withdraw someone else\'s balance', send([unsign(ix.withdraw(O, SOL), stranger.publicKey)], [stranger]) !== null);
ok('a stranger cannot take the fees', send([ix.withdrawFees(stranger.publicKey, 1)], [stranger]) !== null);

// ---- pause
ok('admin pauses', send([ix.setPaused(admin.publicKey, true)], [admin]) === null);
ok('  adding value is refused while paused (6001)', send([ix.addValue(O, 0, 1000, D)], [device]) === 6001);
warp(DAY / 4);
ok('  collecting still works while paused', send([ix.collect(O)], [device]) === null);
ok('  withdrawing still works while paused', send([ix.withdraw(O, 0.4 * SOL)], [owner]) === null && player().balance === 2.4 * SOL, String(player().balance));
ok('admin unpauses', send([ix.setPaused(admin.publicKey, false)], [admin]) === null);

// ---- permission runs out
warp(7 * DAY);
ok('after 7 days the device key is refused (6017)', send([ix.setActive(O, 6, false, D)], [device]) === 6017);
ok('the owner wallet still works directly', send([ix.setActive(O, 6, false)], [owner]) === null && send([ix.setActive(O, 6, true)], [owner]) === null);
ok('a new approval makes the device key work again', send([ix.startSession(O, D, 7 * DAY)], [owner]) === null && send([ix.setActive(O, 6, false, D)], [device]) === null && send([ix.setActive(O, 6, true, D)], [device]) === null);

// ---- selling and withdrawing (owner wallet only)
ok('selling before 30 days is refused (6010)', send([ix.sell(O, 1)], [owner]) === 6010);
warp(31 * DAY);
const v13 = creature(6).value, cRent = lamports(chain.pdas.creature(O, 6)), tr = lamports(chain.pdas.treasury()); before = lamports(O);
ok('owner sells creature 6 after 30 days', send([ix.sell(O, 6)], [owner]) === null && !has(chain.pdas.creature(O, 6)));
ok('  95% to the owner wallet (plus the account rent back), 5% to the treasury', lamports(O) - before === v13 * 0.95 + cRent - 5000 && lamports(chain.pdas.treasury()) - tr === v13 * 0.05, (lamports(O) - before) + ' vs ' + (v13 * 0.95 + cRent - 5000));
invariants('after selling', [0, 1, 2, 3, 6]);
const bal = player().balance; before = lamports(O);
ok('owner withdraws the whole game balance', send([ix.withdraw(O, bal)], [owner]) === null && lamports(O) - before === bal - 5000 && player().balance === 0);
ok('withdrawing more than the balance is refused (6018)', send([ix.withdraw(O, 1)], [owner]) === 6018);

// ---- disconnect: the device ends its own permission and returns the unused fee SOL
const left = lamports(D); before = lamports(O);
ok('device ends its permission and sends its fee SOL back', send([ix.endSession(O, D), ix.fund(D, O, left - 5000)], [device]) === null && lamports(D) === 0 && lamports(O) - before === left - 5000);
ok('  after that the device key is refused (6017)', (svm.airdrop(D.toBase58(), BigInt(SOL)), send([ix.setActive(O, 0, false, D)], [device])) === 6017);

// ---- admin pays a promoter a set fee, from the treasury only
{
  const promoter = web3.Keypair.generate().publicKey, T = chain.pdas.treasury();
  const avail = lamports(T) - config().rentMin, fee = Math.floor(avail / 4);
  const vaultBefore = lamports(chain.pdas.vault()), rewardsBefore = lamports(chain.pdas.rewards());
  ok('there are fees to pay a promoter from', fee > 0, String(avail));
  ok('a stranger cannot pay a promoter', send([ix.payPromoter(stranger.publicKey, stranger.publicKey, 1)], [stranger]) !== null);
  ok('admin cannot pay a promoter nothing (6000-range)', send([ix.payPromoter(admin.publicKey, promoter, 0)], [admin]) !== null);
  ok('admin cannot pay a promoter more than the treasury holds (6016)', send([ix.payPromoter(admin.publicKey, promoter, avail + 1)], [admin]) === 6016);
  ok('admin pays a promoter', send([ix.payPromoter(admin.publicKey, promoter, fee)], [admin]) === null);
  ok('  the promoter\'s wallet received exactly the fee', lamports(promoter) === fee, String(lamports(promoter)));
  ok('  it came out of the treasury', lamports(T) - config().rentMin === avail - fee);
  ok('  the vault and rewards pool did not move', lamports(chain.pdas.vault()) === vaultBefore && lamports(chain.pdas.rewards()) === rewardsBefore);
  // the admin can top the treasury up with their own SOL and pay from that
  ok('admin tops up the treasury and pays a 3 SOL fee', send([web3.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: T, lamports: 3 * SOL }), ix.payPromoter(admin.publicKey, promoter, 3 * SOL)], [admin]) === null && lamports(promoter) === fee + 3 * SOL);
  ok('  the vault and rewards pool still did not move', lamports(chain.pdas.vault()) === vaultBefore && lamports(chain.pdas.rewards()) === rewardsBefore);
}

// ---- admin can take fees, and only fees
const fees = lamports(chain.pdas.treasury()) - config().rentMin;
ok('admin withdraws the fees', send([ix.withdrawFees(admin.publicKey, fees)], [admin]) === null);
ok('admin cannot withdraw more than the fees (6016)', send([ix.withdrawFees(admin.publicKey, 1)], [admin]) === 6016);
invariants('at the end', [0, 1, 2, 3, 6]);


// ---- referrals: the inviter gets a share of each stake their friend opens, taken from that stake
{
  const inviter = web3.Keypair.generate(), friend = web3.Keypair.generate(), dev2 = web3.Keypair.generate();
  for (const k of [inviter, friend]) svm.airdrop(k.publicKey.toBase58(), BigInt(100 * SOL));
  const I = inviter.publicKey, F = friend.publicKey, P = chain.pdas;
  const refOf = k => chain.decode.refInfo(data(P.ref(k))), cr = (k, id) => chain.decode.creature(data(P.creature(k, id))), pl = k => chain.decode.player(data(P.player(k)));
  const RATES = { minStake: 0.1 * SOL, bounds: [2 * SOL, 4 * SOL, 6 * SOL, 8 * SOL], bps: [500, 700, 800, 1000, 1500] };
  ok('referrals cannot open before the admin sets the rates', send([ix.openReferrals(I)], [inviter]) !== null);
  ok('a stranger cannot set the referral rates', send([ix.setReferral(stranger.publicKey, RATES)], [stranger]) !== null);
  ok('a share above 15% is refused (6020)', send([ix.setReferral(admin.publicKey, { ...RATES, bps: [500, 700, 800, 1000, 1501] })], [admin]) === 6020);
  ok('admin sets the rates: 5 / 7 / 8 / 10 / 15%', send([ix.setReferral(admin.publicKey, RATES)], [admin]) === null && chain.decode.refConfig(data(P.refConfig())).bps.join() === '500,700,800,1000,1500');
  ok('admin can change them later', send([ix.setReferral(admin.publicKey, RATES)], [admin]) === null);
  ok('inviter opens their referral record', send([ix.register(I), ix.openReferrals(I)], [inviter]) === null && refOf(I).friends === 0 && !refOf(I).hasReferrer);
  ok('you cannot name yourself as inviter (6020)', send([ix.openReferrals(stranger.publicKey, stranger.publicKey)], [stranger]) !== null);
  ok('you cannot name an inviter who has no record', send([ix.openReferrals(stranger.publicKey, admin.publicKey)], [stranger]) !== null);
  ok('friend joins with the inviter named', send([ix.register(F), ix.deposit(F, 30 * SOL), ix.openReferrals(F, I)], [friend]) === null && refOf(F).referrer.equals(I) && refOf(I).friends === 1);
  ok('the inviter cannot be changed afterwards', send([ix.openReferrals(F, stranger.publicKey)], [friend]) !== null && refOf(F).referrer.equals(I));
  const refRent = lamports(P.ref(I));
  // friend buys a 1 SOL creature: 5% to the inviter, creature starts at 0.95
  ok('friend cannot skip the share by leaving the referral accounts out (6021)', send([ix.buy(F, 6)], [friend]) === 6021);
  ok('friend cannot send the share to someone else (6021)', send([ix.openReferrals(stranger.publicKey)], [stranger]) === null && send([ix.buy(F, 6, F, stranger.publicKey)], [friend]) === 6021);
  ok('friend buys a 1 SOL creature', send([ix.buy(F, 6, F, I)], [friend]) === null);
  ok('  creature starts at 0.95 SOL, inviter is credited 0.05 SOL, friend paid exactly 1 SOL', cr(F, 6).value === 0.95 * SOL && refOf(I).pending === 0.05 * SOL && pl(F).balance === 29 * SOL, JSON.stringify([cr(F, 6).value, refOf(I).pending, pl(F).balance]));
  ok('  the credit is really held on the inviter record', lamports(P.ref(I)) - refRent === 0.05 * SOL);
  ok('a 3 SOL stake pays 7%', send([ix.addValue(F, 6, 3 * SOL, F, I)], [friend]) === null && refOf(I).pending === 0.05 * SOL + 0.21 * SOL && cr(F, 6).value === 0.95 * SOL + 2.79 * SOL);
  ok('a 9 SOL stake pays 15%', send([ix.addValue(F, 6, 9 * SOL, F, I)], [friend]) === null && refOf(I).pending === 0.26 * SOL + 1.35 * SOL);
  ok('a stake under the minimum pays nothing', send([ix.addValue(F, 6, 0.05 * SOL, F, I)], [friend]) === null && refOf(I).pending === 1.61 * SOL);
  ok('it works through the device key too', send([ix.startSession(F, dev2.publicKey, DAY), ix.fund(F, dev2.publicKey, 0.01 * SOL)], [friend]) === null && send([ix.addValue(F, 6, SOL, dev2.publicKey, I)], [dev2]) === null && refOf(I).pending === 1.66 * SOL);
  const c6 = cr(F, 6).value;
  ok('the vault still holds exactly the sum of all creature values', lamports(P.vault()) - config().rentMin === config().totalPrincipal && c6 === 0.95 * SOL + 2.79 * SOL + 7.65 * SOL + 0.05 * SOL + 0.95 * SOL, String(c6));
  ok('a player nobody invited pays no share', send([ix.deposit(I, SOL), ix.buy(I, 0)], [inviter]) === null && cr(I, 0).value === 0.1 * SOL);
  before = lamports(I);
  ok('anyone can trigger the claim, and it pays the inviter wallet', send([ix.claimReferral(I)], [stranger]) === null && lamports(I) - before === 1.66 * SOL && refOf(I).pending === 0 && refOf(I).total === 1.66 * SOL && lamports(P.ref(I)) === refRent);
  ok('claiming with nothing waiting is refused (6007)', send([ix.claimReferral(I)], [stranger]) === 6007);
  ok('a stranger cannot claim it for themselves', (() => { const i = ix.claimReferral(I); i.keys[0].pubkey = stranger.publicKey; return send([ix.addValue(F, 6, SOL, F, I), i], [friend]) !== null; })());
}

// ---- a rate change only affects the time after it
{
  const saver = web3.Keypair.generate(), S = saver.publicKey, P = chain.pdas, A = admin.publicKey;
  svm.airdrop(S.toBase58(), BigInt(100 * SOL));
  const pl = () => chain.decode.player(data(P.player(S)));
  const OLD = { tiersBps: config().tiersBps, holdSecs: config().holdSecs, sellFeeBps: config().sellFeeBps, moveFeeBps: config().moveFeeBps };
  const playersBefore = config().players, paidBefore = config().totalPaid;
  ok('the rewards pool is topped up for this test', send([ix.fundRewards(A, 60 * SOL)], [admin]) === null);
  ok('a new player buys a 1 SOL creature and adds 9 SOL (1 active: 0.5% a day)', send([ix.register(S), ix.deposit(S, 20 * SOL), ix.buy(S, 6), ix.addValue(S, 6, 9 * SOL)], [saver]) === null && pl().activeValue === 10 * SOL);
  ok('  the player count went up by one', config().players === playersBefore + 1);
  warp(10 * DAY);
  ok('admin doubles the rate for 1 active after 10 days', send([ix.setParams(A, { ...OLD, tiersBps: [100, 100, 150, 250] })], [admin]) === null && config().tiersBps[0] === 100);
  ok('  the client estimate is 10 days at the OLD rate, not the new one', chain.pendingNow(config(), pl(), Number(svm.getClock().unixTimestamp)) === 0.5 * SOL, String(chain.pendingNow(config(), pl(), Number(svm.getClock().unixTimestamp))));
  warp(10 * DAY);
  let b = lamports(S);
  ok('collect after 10 more days pays 10 days at 0.5% + 10 days at 1% = 1.5 SOL', send([ix.collect(S)], [stranger]) === null && lamports(S) - b === 1.5 * SOL, String(lamports(S) - b));
  warp(10 * DAY);
  ok('admin cuts the rate back', send([ix.setParams(A, OLD)], [admin]) === null && config().tiersBps[0] === 50);
  warp(10 * DAY);
  b = lamports(S);
  ok('a rate cut does not take away what was already earned: 10 days at 1% + 10 days at 0.5% = 1.5 SOL', send([ix.collect(S)], [stranger]) === null && lamports(S) - b === 1.5 * SOL, String(lamports(S) - b));
  ok('two changes with no action in between are both honoured', (() => {
    warp(5 * DAY); if (send([ix.setParams(A, { ...OLD, tiersBps: [200, 200, 200, 250] })], [admin]) !== null) return false;
    warp(5 * DAY); if (send([ix.setParams(A, OLD)], [admin]) !== null) return false;
    warp(5 * DAY); b = lamports(S);
    return send([ix.collect(S)], [stranger]) === null && lamports(S) - b === (0.25 + 1 + 0.25) * SOL;
  })(), String(lamports(S) - b));
  ok('resting stops earning, and waking up starts from that moment', (() => {
    if (send([ix.setActive(S, 6, false)], [saver]) !== null) return false;
    warp(20 * DAY); if (send([ix.setActive(S, 6, true)], [saver]) !== null) return false;
    warp(2 * DAY); b = lamports(S);
    return send([ix.collect(S)], [stranger]) === null && lamports(S) - b === 0.1 * SOL;
  })(), String(lamports(S) - b));
  ok('the running total of payouts went up by exactly what was collected', config().totalPaid - paidBefore === (1.5 + 1.5 + 1.5 + 0.1) * SOL, String(config().totalPaid - paidBefore));
  ok('reinvesting counts as a payout too', (() => { warp(DAY); const t = config().totalPaid; return send([ix.reinvest(S, 6)], [saver]) === null && config().totalPaid - t === 0.05 * SOL; })());
  ok('the stats read from the settings account match', (() => { const c = config(); return c.players >= 1 && c.totalPaid > 0 && c.totalPrincipal === lamports(P.vault()) - c.rentMin; })());
}

// ---- fee wallet: the admin can have the 5% fees sent straight to a wallet
{
  const seller = web3.Keypair.generate(), S = seller.publicKey, FW = web3.Keypair.generate().publicKey, other = web3.Keypair.generate().publicKey, P = chain.pdas, T = P.treasury();
  svm.airdrop(S.toBase58(), BigInt(100 * SOL));
  const cr = id => chain.decode.creature(data(P.creature(S, id))), feeCfg = () => chain.decode.feeConfig(data(P.feeConfig()));
  const backed = () => lamports(P.vault()) - config().rentMin === config().totalPrincipal;
  ok('seller buys creatures 0, 1 and 6 and adds value', send([ix.register(S), ix.deposit(S, 40 * SOL), ix.buy(S, 0), ix.buy(S, 1), ix.buy(S, 6), ix.addValue(S, 6, 9 * SOL), ix.addValue(S, 0, 1.9 * SOL)], [seller]) === null && cr(6).value === 10 * SOL);
  warp(31 * DAY);
  let tr = lamports(T);
  ok('before a fee wallet is set, the move fee goes to the treasury', send([ix.moveValue(S, 6, 1, 2 * SOL, S, null)], [seller]) === null && lamports(T) - tr === 0.1 * SOL);
  ok('a stranger cannot set the fee wallet', send([ix.setFeeWallet(stranger.publicKey, stranger.publicKey)], [stranger]) !== null);
  ok('admin sets the fee wallet', send([ix.setFeeWallet(admin.publicKey, FW)], [admin]) === null && feeCfg().wallet.equals(FW));
  ok('a player cannot leave the fee wallet out (6022)', send([ix.moveValue(S, 6, 1, 2 * SOL, S, null)], [seller]) === 6022);
  ok('a player cannot send the fee to another wallet (6022)', send([ix.moveValue(S, 6, 1, 2 * SOL, S, other)], [seller]) === 6022 && send([ix.sell(S, 6, other)], [seller]) === 6022);
  tr = lamports(T);
  ok('the move fee now goes to the fee wallet', send([ix.moveValue(S, 6, 1, 2 * SOL, S, FW)], [seller]) === null && lamports(FW) === 0.1 * SOL && lamports(T) === tr && cr(6).value === 6 * SOL);
  warp(31 * DAY);
  let before2 = lamports(S); const rent6 = lamports(P.creature(S, 6));
  ok('the sell fee goes to the fee wallet, the seller gets 95%', send([ix.sell(S, 6, FW)], [seller]) === null && lamports(FW) === 0.1 * SOL + 0.3 * SOL && lamports(T) === tr && lamports(S) - before2 === 5.7 * SOL + rent6 - 5000, String(lamports(S) - before2));
  ok('  the vault still holds exactly the sum of all creature values', backed());
  // a fee too small to open an empty wallet falls back to the treasury instead of failing the sale
  const tiny = web3.Keypair.generate().publicKey;
  ok('admin changes the fee wallet to an empty one', send([ix.setFeeWallet(admin.publicKey, tiny)], [admin]) === null && feeCfg().wallet.equals(tiny));
  ok('a fee below the network minimum for an empty wallet goes to the treasury, and the move still works', send([ix.moveValue(S, 0, 1, 0.01 * SOL, S, tiny)], [seller]) === null && lamports(tiny) === 0 && lamports(T) - tr === 0.0005 * SOL);
  warp(31 * DAY);
  ok('the old fee wallet is refused now (6022)', send([ix.sell(S, 1, FW)], [seller]) === 6022);
  ok('admin switches back to the treasury', send([ix.setFeeWallet(admin.publicKey, null)], [admin]) === null && feeCfg().wallet === null);
  tr = lamports(T); const v1 = cr(1).value;
  ok('fees collect in the treasury again', send([ix.sell(S, 1, null)], [seller]) === null && lamports(T) - tr === v1 * 0.05, String(lamports(T) - tr));
  ok('  the vault still holds exactly the sum of all creature values', backed());
}

console.log(fails ? fails + ' of ' + n + ' FAILED' : 'ALL ' + n + ' PASSED');
process.exit(fails ? 1 : 0);
