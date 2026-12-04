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
const has = k => info(k).exists;
const P = chain.pdas, ix = chain.ix, A = admin.publicKey, O = owner.publicKey, D = device.publicKey;
const pl = (k = O) => chain.decode.player(data(P.player(k)));
const cr = (id, k = O) => chain.decode.creature(data(P.creature(k, id)));
const config = () => chain.decode.config(data(P.config()));
const now = () => Number(svm.getClock().unixTimestamp);
const warp = secs => { const c = svm.getClock(); svm.setClock(new Clock(c.slot + BigInt(Math.ceil(secs / 0.4)), c.epochStartTimestamp, c.epoch, c.leaderScheduleEpoch, c.unixTimestamp + BigInt(secs))); };
{ const c = svm.getClock(); svm.setClock(new Clock(c.slot, c.epochStartTimestamp, c.epoch, c.leaderScheduleEpoch, 1_800_000_000n)); } // a realistic date
const waiting = (ids, k = O) => chain.pendingNow(config(), pl(k), ids.map(i => cr(i, k)), now());
const lots = (id, k = O) => cr(id, k).lots.map(l => l.amount);
const near = (a, b, tol = 2) => Math.abs(a - b) <= tol; // rounding is at most 1 lamport per stake
// The money must always add up: vault = every creature's power = every stake; a player's account = rent + Pocket.
const everyone = [];
function invariants(label) {
  const c = config(); let sum = 0, good = true;
  for (const [k, ids] of everyone) {
    for (const id of ids) { if (!has(P.creature(k, id))) continue; const x = cr(id, k); sum += x.value; if (x.value !== x.lots.reduce((s, l) => s + l.amount, 0)) good = false; }
    if (has(P.player(k))) { const rent = Number(svm.minimumBalanceForRentExemption(BigInt(data(P.player(k)).length))); if (lamports(P.player(k)) - rent !== pl(k).balance) good = false; }
  }
  const vault = lamports(P.vault()) - c.rentMin;
  ok('money adds up ' + label, good && vault === c.totalPrincipal && sum === c.totalPrincipal, JSON.stringify({ vault, total: c.totalPrincipal, sum, good }));
}
const RULES = { tiersBps: [50, 100, 150, 250], holdSecs: 30 * DAY, sellFeeBps: 500, moveFeeBps: 500 };

// ---- setup, as scripts/setup.mjs does it
ok('initialize', send([ix.initialize(A, RULES)], [admin]) === null);
ok('a second initialize is refused', send([ix.initialize(stranger.publicKey, RULES)], [stranger]) !== null);
ok('add creatures 0, 1, 2, 3 (0.1 SOL), 6 (1 SOL) and 13 (3 SOL) to the shop', send([0, 1, 2, 3].map(i => ix.addSpecies(A, i, 0.1 * SOL)).concat([ix.addSpecies(A, 6, SOL), ix.addSpecies(A, 13, 3 * SOL)]), [admin]) === null);
ok('a stranger cannot add a creature', send([ix.addSpecies(stranger.publicKey, 2, 5)], [stranger]) !== null);
ok('a stranger cannot change the rates', send([ix.setParams(stranger.publicKey, RULES)], [stranger]) !== null);
ok('rates above 2.5% a day are refused (6012)', send([ix.setParams(A, { ...RULES, tiersBps: [50, 100, 150, 251] })], [admin]) === 6012);
ok('admin funds the rewards pool with 40 SOL', send([ix.fundRewards(A, 40 * SOL)], [admin]) === null);

// ---- stake: buy, straight from the wallet
everyone.push([O, [0, 1, 2, 3, 6, 13]]);
ok('register', send([ix.register(O)], [owner]) === null && pl().balance === 0 && config().players === 1);
let w = lamports(O);
ok('buy a 1 SOL creature from the wallet', send([ix.buy(O, 6)], [owner]) === null && cr(6).value === SOL && pl().balance === 0);
ok('  the wallet paid the price (plus the small account rent and network fee)', w - lamports(O) > SOL && w - lamports(O) < 1.01 * SOL, String(w - lamports(O)));
ok('  it is one stake, it counts, and it started now', lots(6).join() === String(SOL) && cr(6).active && pl().activeCount === 1 && cr(6).lots[0].readyAt === now() + 30 * DAY);
ok('buying the same creature twice is refused', send([ix.buy(O, 6)], [owner]) !== null);
ok('nobody else can buy for you', (() => { const i = ix.buy(O, 0); i.keys[0].isSigner = false; return send([i], [stranger]) !== null; })());
const t0 = now();

// ---- every power-up is its own stake with its own timer
warp(2 * DAY);
ok('after 2 days at 0.5% a day, 0.01 SOL is waiting', waiting([6]) === 0.01 * SOL, String(waiting([6])));
ok('power up with 0.5 SOL on day 2', send([ix.addValue(O, 6, 0.5 * SOL)], [owner]) === null && cr(6).value === 1.5 * SOL);
ok('  it is a second stake; the first one kept its start', lots(6).join() === [SOL, 0.5 * SOL].join() && cr(6).lots[0].readyAt === t0 + 30 * DAY && cr(6).lots[1].readyAt === t0 + 32 * DAY);
ok('  what the first stake had earned is still waiting', cr(6).lots[0].pending + cr(6).lots[1].pending <= 0.01 * SOL && waiting([6]) === 0.01 * SOL);
invariants('after buying and powering up');

// ---- collect goes to the Pocket, never the wallet
w = lamports(O);
ok('anyone can trigger collect, and it lands in the player\'s Pocket', send([ix.collect(O, [6])], [stranger]) === null && pl().balance === 0.01 * SOL && lamports(O) === w, JSON.stringify([pl().balance, lamports(O) - w]));
ok('  the running payout total went up', config().totalPaid === 0.01 * SOL && pl().totalEarned === 0.01 * SOL);
ok('collecting with nothing waiting is refused (6007)', send([ix.collect(O, [6])], [stranger]) === 6007);
ok('collect cannot be pointed at someone else\'s creature (6023)', (() => { const i = ix.collect(stranger.publicKey, []); i.keys.push({ pubkey: P.creature(O, 6), isSigner: false, isWritable: true }); return send([ix.register(stranger.publicKey), i], [stranger]) === 6023; })());
ok('a creature listed twice is refused (6023)', send([ix.collect(O, [6, 6])], [stranger]) === 6023);

// ---- the rate follows how many creatures count
ok('buy three 0.1 SOL creatures: four count now', send([ix.buy(O, 0), ix.buy(O, 1), ix.buy(O, 2)], [owner]) === null && pl().activeCount === 4 && pl().activeValue === 1.8 * SOL);
warp(DAY);
const ALL = [0, 1, 2, 6];
ok('one day at 2.5% on 1.8 SOL = 0.045 SOL', near(waiting(ALL), 0.045 * SOL), String(waiting(ALL)));
ok('a fifth creature earns too, at the same top rate', send([ix.buy(O, 3)], [owner]) === null && pl().activeCount === 5);
warp(DAY);
ALL.push(3);
ok('  next day: 2.5% on 1.9 SOL more', near(waiting(ALL), 0.045 * SOL + 0.0475 * SOL), String(waiting(ALL)));

// ---- reinvest: each stake gets back what it earned, dates unchanged
{
  const before = cr(6), rw = lamports(P.rewards()), vt = lamports(P.vault()), wait6 = [chain.lotPending(before.lots[0], chain.accNow(config(), pl(), now())), chain.lotPending(before.lots[1], chain.accNow(config(), pl(), now()))], total = waiting(ALL);
  ok('reinvest', send([ix.reinvest(O, ALL)], [owner]) === null);
  const after = cr(6);
  ok('  each stake grew by exactly what it had earned', after.lots[0].amount === SOL + wait6[0] && after.lots[1].amount === 0.5 * SOL + wait6[1] && wait6[0] > 1.9 * wait6[1], JSON.stringify(wait6));
  ok('  no stake\'s timer moved', after.lots[0].readyAt === before.lots[0].readyAt && after.lots[1].readyAt === before.lots[1].readyAt);
  ok('  the SOL moved from the rewards pool into the vault', rw - lamports(P.rewards()) === total && lamports(P.vault()) - vt === total && waiting(ALL) === 0, JSON.stringify([rw - lamports(P.rewards()), total]));
  ok('reinvesting with nothing waiting is refused (6007)', send([ix.reinvest(O, ALL)], [owner]) === 6007);
}
invariants('after reinvesting');

// ---- the device key: reinvest and unlock without a popup, nothing else
ok('owner lets a device key play for a day, and gives it a little SOL for fees', send([ix.startSession(O, D, DAY), ix.fund(O, D, 0.005 * SOL)], [owner]) === null && pl().sessionKey.equals(D));
warp(DAY / 2);
ok('the device key can reinvest', send([ix.reinvest(O, ALL, D)], [device]) === null);
ok('the device key cannot buy, power up or withdraw', [ix.buy(O, 13), ix.addValue(O, 6, 1000), ix.withdraw(O, 1000)].every(i => { i.keys[0] = { pubkey: D, isSigner: true, isWritable: true }; return send([i], [device]) !== null; }));
ok('a stranger cannot reinvest or unlock for you (6017)', send([ix.reinvest(O, ALL, stranger.publicKey)], [stranger]) === 6017 && send([ix.unlock(O, 6, stranger.publicKey)], [stranger]) === 6017);
warp(DAY);
ok('after its day the device key is refused (6017)', send([ix.reinvest(O, ALL, D)], [device]) === 6017);
ok('a permission longer than 7 days is refused (6019)', send([ix.startSession(O, D, 8 * DAY)], [owner]) === 6019);

// ---- unlock: only stakes whose own 30 days are up, into the Pocket, no fee
ok('unlocking before any stake is ready is refused (6025)', send([ix.unlock(O, 6)], [owner]) === 6025);
warp(t0 + 30 * DAY - now() - 1);
ok('one second before day 30 it is still locked (6025)', send([ix.unlock(O, 6)], [owner]) === 6025);
warp(1);
{
  const c0 = cr(6), pocket = pl().balance, vt = lamports(P.vault()), first = c0.lots[0].amount, w0 = lamports(O);
  ok('on day 30 the first stake unlocks, with everything reinvested into it', send([ix.unlock(O, 6)], [owner]) === null && pl().balance - pocket === first && first > SOL, String(pl().balance - pocket));
  ok('  no fee: the whole stake left the vault for the Pocket, and the wallet was not paid', vt - lamports(P.vault()) === first && w0 - lamports(O) === 5000);
  ok('  the day-2 power-up is still locked in the creature', cr(6).lots.length === 1 && cr(6).lots[0].readyAt === t0 + 32 * DAY && cr(6).value === cr(6).lots[0].amount);
  ok('  its power is now below its price, so it stopped counting (5 -> 4)', !cr(6).active && pl().activeCount === 4);
  ok('  what that stake had waiting can still be collected', cr(6).carry > 0 && send([ix.collect(O, ALL)], [stranger]) === null && cr(6).carry === 0);
  ok('unlocking again finds nothing ready (6025)', send([ix.unlock(O, 6)], [owner]) === 6025);
}
invariants('after unlocking');
ok('unlock the four small creatures too', [0, 1, 2].every(i => send([ix.unlock(O, i)], [owner]) === 6025) && (warp(4 * DAY), [0, 1, 2, 3].every(i => send([ix.unlock(O, i)], [owner]) === null)) && pl().activeCount === 0);
ok('  an emptied creature is kept, with no power', has(P.creature(O, 0)) && cr(0).value === 0 && cr(0).lots.length === 0 && !cr(0).active);
ok('  the 0.5 SOL power-up is all that is left, and it still earns at the base rate', pl().activeValue === cr(6).value && (() => { send([ix.collect(O, ALL)], [stranger]); warp(DAY); return near(waiting(ALL), Math.floor(cr(6).value * 0.005), 2); })(), String(waiting(ALL)));

// ---- the Pocket can be spent on stakes for free
{
  const pocket = pl().balance; w = lamports(O);
  ok('power an empty creature back up from the Pocket: no wallet SOL used', send([ix.addValue(O, 0, 0.1 * SOL, 0.1 * SOL)], [owner]) === null && pocket - pl().balance === 0.1 * SOL && w - lamports(O) < 0.001 * SOL && cr(0).active && pl().activeCount === 1);
  ok('a power-up below the price does not make a creature count', send([ix.addValue(O, 1, 0.05 * SOL, 0.05 * SOL)], [owner]) === null && !cr(1).active && pl().activeCount === 1 && cr(1).value === 0.05 * SOL);
  ok('  topping it up to its price does', send([ix.addValue(O, 1, 0.05 * SOL, 0.05 * SOL)], [owner]) === null && cr(1).active && pl().activeCount === 2 && cr(1).lots.length === 2);
  w = lamports(O); const p2 = pl().balance;
  ok('buy a 3 SOL creature with 1 SOL from the Pocket and 2 from the wallet', send([ix.buy(O, 13, SOL)], [owner]) === null && p2 - pl().balance === SOL && w - lamports(O) > 2 * SOL && w - lamports(O) < 2.01 * SOL && cr(13).value === 3 * SOL);
  ok('you cannot spend more Pocket than you have (6018)', send([ix.addValue(O, 13, 50 * SOL, 50 * SOL)], [owner]) === 6018);
  ok('you cannot take more from the Pocket than the price (6018)', send([ix.addValue(O, 13, 1000, 2000)], [owner]) === 6018);
}
ALL.push(13);
invariants('after spending the Pocket');

// ---- withdraw: the only way to the wallet, and the only fee
{
  const pocket = pl().balance, tr = lamports(P.treasury()); w = lamports(O);
  ok('there is something in the Pocket to withdraw', pocket > 0.2 * SOL, String(pocket));
  ok('withdraw 0.2 SOL: 0.19 arrives in the wallet, 5% goes to the treasury', send([ix.withdraw(O, 0.2 * SOL, null)], [owner]) === null && lamports(O) - w === 0.19 * SOL - 5000 && lamports(P.treasury()) - tr === 0.01 * SOL && pocket - pl().balance === 0.2 * SOL);
  ok('withdrawing more than the Pocket holds is refused (6018)', send([ix.withdraw(O, pocket, null)], [owner]) === 6018);
  ok('a stranger cannot withdraw your Pocket', (() => { const i = ix.withdraw(O, 1000, null); i.keys[0] = { pubkey: stranger.publicKey, isSigner: true, isWritable: true }; return send([i], [stranger]) !== null; })());
}
invariants('after withdrawing');

// ---- a creature holds at most 32 stakes
{
  let good = true; const have = cr(13).lots.length;
  for (let i = have; i < 32; i++) good = good && send([ix.addValue(O, 13, 1000 + i)], [owner]) === null;
  ok('a creature can hold 32 separate stakes', good && cr(13).lots.length === 32);
  ok('a 33rd is refused until one is unlocked (6024)', send([ix.addValue(O, 13, 1000)], [owner]) === 6024);
}

// ---- pause
ok('admin pauses', send([ix.setPaused(A, true)], [admin]) === null);
ok('  buying and powering up are refused while paused (6001)', send([ix.addValue(O, 6, 1000)], [owner]) === 6001 && send([ix.buy(O, 2)], [owner]) !== null);
warp(DAY);
ok('  collecting, reinvesting, unlocking and withdrawing still work while paused', send([ix.collect(O, [6])], [stranger]) === null && send([ix.reinvest(O, [13])], [owner]) === null && send([ix.unlock(O, 6)], [owner]) === null && send([ix.withdraw(O, 1000, null)], [owner]) === null);
ok('admin unpauses', send([ix.setPaused(A, false)], [admin]) === null);
invariants('after the pause');

// ---- an empty rewards pool never blocks a player's own money
{
  const saver = web3.Keypair.generate(), S = saver.publicKey; svm.airdrop(S.toBase58(), BigInt(100 * SOL)); everyone.push([S, [6]]);
  ok('a second player buys a 1 SOL creature', send([ix.register(S), ix.buy(S, 6)], [saver]) === null);
  // drain the pool: the first player collects everything it holds
  warp(40 * DAY); let guard = 0; while (lamports(P.rewards()) - config().rentMin > 0 && guard++ < 5) { send([ix.collect(O, ALL)], [stranger]); send([ix.collect(S, [6])], [stranger]); if (lamports(P.rewards()) - config().rentMin > 0) send([ix.withdrawFees(A, 1)], [admin]); warp(400 * DAY); }
  const left = lamports(P.rewards()) - config().rentMin;
  ok('the pool can be emptied by collecting', left === 0, String(left));
  ok('with the pool empty, collect is refused but nothing is lost (6007)', send([ix.collect(S, [6])], [stranger]) === 6007 && waiting([6], S) > 0);
  const pocket = pl(S).balance;
  ok('the player can still unlock their stake and withdraw it', send([ix.unlock(S, 6)], [saver]) === null && pl(S).balance - pocket === SOL && send([ix.withdraw(S, SOL, null)], [saver]) === null);
  ok('once the pool is funded again, what was waiting is paid', send([ix.fundRewards(A, 30 * SOL)], [admin]) === null && cr(6, S).carry > 0 && send([ix.collect(S, [6])], [stranger]) === null && cr(6, S).carry === 0 && pl(S).balance > 0);
}
invariants('after the pool ran dry');

// ---- a stake keeps the lock it was made with, even if the admin changes the hold time later
{
  const k = web3.Keypair.generate(), S = k.publicKey; svm.airdrop(S.toBase58(), BigInt(100 * SOL)); everyone.push([S, [6]]);
  ok('a player buys a 1 SOL creature under the 30-day hold', send([ix.register(S), ix.buy(S, 6)], [k]) === null);
  const ready = cr(6, S).lots[0].readyAt;
  ok('admin lengthens the hold to 90 days', send([ix.setParams(A, { ...RULES, holdSecs: 90 * DAY })], [admin]) === null && config().holdSecs === 90 * DAY);
  ok('  the existing stake still unlocks on its original day', cr(6, S).lots[0].readyAt === ready && (warp(30 * DAY), send([ix.unlock(S, 6)], [k]) === null));
  ok('  a stake made now gets the new 90 days', send([ix.addValue(S, 6, SOL)], [k]) === null && cr(6, S).lots[0].readyAt === now() + 90 * DAY);
  ok('admin shortens the hold to 1 day', send([ix.setParams(A, { ...RULES, holdSecs: DAY })], [admin]) === null);
  ok('  the 90-day stake is not released early (6025)', (warp(2 * DAY), send([ix.unlock(S, 6)], [k]) === 6025));
  ok('admin puts the hold back to 30 days', send([ix.setParams(A, RULES)], [admin]) === null && config().holdSecs === 30 * DAY);
}

// ---- a rate change only affects the time after it
{
  const k = web3.Keypair.generate(), S = k.publicKey; svm.airdrop(S.toBase58(), BigInt(100 * SOL)); everyone.push([S, [6]]);
  ok('a new player buys a 1 SOL creature and adds 9 SOL (1 counts: 0.5% a day)', send([ix.register(S), ix.buy(S, 6), ix.addValue(S, 6, 9 * SOL)], [k]) === null && pl(S).activeValue === 10 * SOL);
  warp(10 * DAY);
  ok('admin doubles the rate for one creature after 10 days', send([ix.setParams(A, { ...RULES, tiersBps: [100, 100, 150, 250] })], [admin]) === null);
  ok('  the estimate is 10 days at the OLD rate', waiting([6], S) === 0.5 * SOL, String(waiting([6], S)));
  warp(10 * DAY);
  let b = pl(S).balance;
  ok('10 more days: 10 days at 0.5% + 10 days at 1% = 1.5 SOL', send([ix.collect(S, [6])], [stranger]) === null && pl(S).balance - b === 1.5 * SOL, String(pl(S).balance - b));
  warp(10 * DAY);
  ok('admin cuts the rate back', send([ix.setParams(A, RULES)], [admin]) === null);
  warp(10 * DAY); b = pl(S).balance;
  ok('a rate cut does not take away what was already earned (1 + 0.5 = 1.5 SOL)', send([ix.collect(S, [6])], [stranger]) === null && pl(S).balance - b === 1.5 * SOL, String(pl(S).balance - b));
}

// ---- referrals: the inviter's share comes out of the friend's stake and lands in the inviter's Pocket
{
  const inviter = web3.Keypair.generate(), friend = web3.Keypair.generate(), I = inviter.publicKey, F = friend.publicKey;
  for (const k of [inviter, friend]) svm.airdrop(k.publicKey.toBase58(), BigInt(100 * SOL));
  everyone.push([I, []], [F, [6]]);
  const refOf = k => chain.decode.refInfo(data(P.ref(k)));
  const RATES = { minStake: 0.1 * SOL, bounds: [2 * SOL, 4 * SOL, 6 * SOL, 8 * SOL], bps: [500, 700, 800, 1000, 1500] };
  ok('a stranger cannot set the referral rates', send([ix.setReferral(stranger.publicKey, RATES)], [stranger]) !== null);
  ok('a share above 15% is refused (6020)', send([ix.setReferral(A, { ...RATES, bps: [500, 700, 800, 1000, 1501] })], [admin]) === 6020);
  ok('admin sets the rates', send([ix.setReferral(A, RATES)], [admin]) === null);
  ok('inviter opens a referral record; friend joins naming them', send([ix.register(I), ix.openReferrals(I)], [inviter]) === null && send([ix.register(F), ix.openReferrals(F, I)], [friend]) === null && refOf(F).referrer.equals(I) && refOf(I).friends === 1);
  ok('you cannot name yourself, or change your inviter later', send([ix.openReferrals(stranger.publicKey, stranger.publicKey)], [stranger]) !== null && send([ix.openReferrals(F, stranger.publicKey)], [friend]) !== null);
  ok('the friend cannot leave the inviter out (6021)', send([ix.buy(F, 6)], [friend]) === 6021);
  const T = P.treasury(), vault0 = lamports(P.vault());
  ok('friend buys a 1 SOL creature: they get the full 1 SOL of power, and the inviter is owed 0.05', send([ix.buy(F, 6, 0, I)], [friend]) === null && cr(6, F).value === SOL && cr(6, F).basePrice === SOL && cr(6, F).active && refOf(I).pending === 0.05 * SOL);
  ok('  the whole price went into the vault; nothing was taken from the stake', lamports(P.vault()) - vault0 === SOL);
  ok('a 3 SOL power-up: full 3 SOL of power, and 7% more owed to the inviter', send([ix.addValue(F, 6, 3 * SOL, 0, I)], [friend]) === null && refOf(I).pending === 0.26 * SOL && cr(6, F).value === 4 * SOL);
  // the share is paid from the treasury, and only from the treasury
  const have = lamports(T) - config().rentMin, wI = lamports(I), vault1 = lamports(P.vault()), rewards1 = lamports(P.rewards());
  ok('the treasury holds less than is owed right now', have > 0 && have < 0.26 * SOL, String(have));
  ok('anyone can trigger the claim; it pays what the treasury has into the inviter\'s Pocket', send([ix.claimReferral(I)], [stranger]) === null && pl(I).balance === have && refOf(I).pending === 0.26 * SOL - have && lamports(I) === wI);
  ok('  the vault and the rewards pool did not move', lamports(P.vault()) === vault1 && lamports(P.rewards()) === rewards1);
  ok('with the treasury empty the claim waits (6007); nothing is lost', send([ix.claimReferral(I)], [stranger]) === 6007 && refOf(I).pending === 0.26 * SOL - have);
  ok('admin tops up the treasury and the rest is paid', send([web3.SystemProgram.transfer({ fromPubkey: A, toPubkey: T, lamports: SOL })], [admin]) === null && send([ix.claimReferral(I)], [stranger]) === null && pl(I).balance === 0.26 * SOL && refOf(I).pending === 0 && refOf(I).total === 0.26 * SOL);
  ok('claiming with nothing owed is refused (6007)', send([ix.claimReferral(I)], [stranger]) === 6007);
  ok('the inviter withdraws it with the usual 5% fee', send([ix.withdraw(I, 0.26 * SOL, null)], [inviter]) === null && lamports(I) - wI === 0.247 * SOL - 5000);
}
invariants('after referrals');

// ---- fee wallet: the withdrawal fee can go straight to a wallet
{
  const FW = web3.Keypair.generate().publicKey, other = web3.Keypair.generate().publicKey, T = P.treasury();
  ok('a stranger cannot set the fee wallet', send([ix.setFeeWallet(stranger.publicKey, stranger.publicKey)], [stranger]) !== null);
  ok('admin sets the fee wallet', send([ix.setFeeWallet(A, FW)], [admin]) === null && chain.decode.feeConfig(data(P.feeConfig())).wallet.equals(FW));
  ok('a player cannot leave the fee wallet out or send the fee elsewhere (6022)', send([ix.withdraw(O, 0.1 * SOL, null)], [owner]) === 6022 && send([ix.withdraw(O, 0.1 * SOL, other)], [owner]) === 6022);
  const tr = lamports(T);
  ok('the fee now goes to the fee wallet', send([ix.withdraw(O, 0.1 * SOL, FW)], [owner]) === null && lamports(FW) === 0.005 * SOL && lamports(T) === tr);
  const tiny = web3.Keypair.generate().publicKey;
  ok('a fee too small to open an empty wallet goes to the treasury, and the withdrawal still works', send([ix.setFeeWallet(A, tiny)], [admin]) === null && send([ix.withdraw(O, 10000, tiny)], [owner]) === null && lamports(tiny) === 0 && lamports(T) - tr === 500);
  ok('admin switches back to the treasury', send([ix.setFeeWallet(A, null)], [admin]) === null && send([ix.withdraw(O, 10000, null)], [owner]) === null && lamports(T) - tr === 1000);
}

// ---- admin money: fees and promoter payments, from the treasury only
{
  const promoter = web3.Keypair.generate().publicKey, T = P.treasury();
  const avail = lamports(T) - config().rentMin, vault = lamports(P.vault()), rewards = lamports(P.rewards());
  ok('a stranger cannot take the fees or pay a promoter', send([ix.withdrawFees(stranger.publicKey, 1)], [stranger]) !== null && send([ix.payPromoter(stranger.publicKey, stranger.publicKey, 1)], [stranger]) !== null);
  ok('admin cannot pay a promoter more than the treasury holds (6016)', send([ix.payPromoter(A, promoter, avail + 1)], [admin]) === 6016);
  ok('admin tops up the treasury and pays a 3 SOL promoter fee', send([web3.SystemProgram.transfer({ fromPubkey: A, toPubkey: T, lamports: 3 * SOL }), ix.payPromoter(A, promoter, 3 * SOL)], [admin]) === null && lamports(promoter) === 3 * SOL);
  ok('admin withdraws the fees, and cannot take more (6016)', send([ix.withdrawFees(A, avail)], [admin]) === null && send([ix.withdrawFees(A, 1)], [admin]) === 6016);
  ok('  the vault and the rewards pool did not move', lamports(P.vault()) === vault && lamports(P.rewards()) === rewards);
}
invariants('at the end');

console.log(fails ? fails + ' of ' + n + ' FAILED' : 'ALL ' + n + ' PASSED');
process.exit(fails ? 1 : 0);
