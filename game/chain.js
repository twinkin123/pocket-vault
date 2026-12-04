// Pocket Vault: talks to the Solana program. Works in the browser and in Node.
// It builds instructions and reads accounts. It never sees the wallet's private key.
// Signing is done by the wallet, or by the device key the wallet gave limited,
// time-limited permission to (see sendWithKey).
//
// Usage: const chain = makeChain(solanaWeb3, { programId: '...' });

const IX = {"initialize": "afaf6d1f0d989bed", "set_params": "1beab2349302bb8d", "set_paused": "5b3c7dc0b0e1a6da", "add_species": "4ad1e523a49a7065", "update_species": "8484bf65acd6ddc6", "register": "d37c430fd3c2b2f0", "withdraw": "b712469c946da122", "start_session": "17e36f8ed4e603af", "end_session": "0bf43d9ad4f90f42", "buy": "66063d1201daebea", "add_value": "c95b3ccefc5c7c35", "collect": "d02fc29b116252ec", "reinvest": "6b1d5fc8d9349b4c", "unlock": "659b28159ebd38cb", "fund_rewards": "7240a370afa71379", "withdraw_fees": "c6d4ab6d90d7ae59", "pay_promoter": "0824024a5f50e6c9", "set_fee_wallet": "6cf24f4fcb776dd3", "migrate_config": "5c833a69d29ae0c1", "set_referral": "d5179d4ac798b608", "open_referrals": "d232e23a892ee2d2", "claim_referral": "dbf712943ff770c6"};
const ACCT = {"Config": "9b0caae01efacc82", "Species": "95fb58fe841319c7", "Player": "cdde7007a59bceda", "Creature": "bea54659422e88dd", "RefConfig": "f69f9278982dd69d", "RefInfo": "eff548f37d03afbd", "FeeConfig": "8f3492bbdb7b4c9b"};
export const LAMPORTS = 1_000_000_000;
const INDEX_BASE = 2 ** 40; // where the program's rate index starts

const hex = h => Uint8Array.from(h.match(/../g).map(b => parseInt(b, 16)));
const text = s => new TextEncoder().encode(s);
const cat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const u8 = n => Uint8Array.of(n & 255);
const u16 = n => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, n, true); return b; };
const u64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); return b; };
const i64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(n), true); return b; };

// Reads fields one after another from account data.
function reader(data) {
  const d = data instanceof Uint8Array ? data : new Uint8Array(data);
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  let o = 8; // skip the 8-byte account tag
  return {
    tag: () => Array.from(d.slice(0, 8)).map(b => b.toString(16).padStart(2, '0')).join(''),
    key: () => { const k = d.slice(o, o + 32); o += 32; return k; },
    u8: () => v.getUint8(o++),
    bool: () => v.getUint8(o++) !== 0,
    u16: () => { const x = v.getUint16(o, true); o += 2; return x; },
    u64: () => { const x = v.getBigUint64(o, true); o += 8; return Number(x); },
    i64: () => { const x = v.getBigInt64(o, true); o += 8; return Number(x); },
    left: () => d.byteLength - o,
    u32: () => { const x = v.getUint32(o, true); o += 4; return x; },
  };
}

// Errors the program can return, by number, in plain words.
const ERRORS = ['Only the admin can do this', 'Buying and adding value are paused', 'This creature is not on sale', 'Amount must be more than zero', 'Number too large', 'Your team is full', 'This creature is not on your team', 'Nothing to collect yet, or the rewards pool is empty', 'You can only move value above the price the creature was bought at', 'Pick two different creatures', 'You can sell 30 days after you last added value', 'Rest one creature first: selling this one closes a team spot', 'A daily rate is above the 2.5% limit', 'Rates must not go down as the team grows', 'Hold time is out of range', 'A fee is above the 10% limit', 'The treasury does not hold that much in fees', "This device's permission has ended. Approve again in your wallet", 'Not enough SOL in your game balance', 'Permission length must be between one second and 7 days', 'Referral rates must be 15% or less, with tiers in rising order', 'The referral accounts for this player are missing or wrong', 'The fee wallet passed in is not the one the admin set', 'A creature passed in is not this player’s, or is listed twice', 'This creature already holds the most stakes it can. Unlock one first', 'Nothing on this creature has finished its lock yet'];

export function makeChain(web3, cfg) {
  const { PublicKey, TransactionInstruction, Transaction, SystemProgram, Keypair } = web3;
  const programId = new PublicKey(cfg.programId);
  const SYS = SystemProgram.programId;
  const pk = k => (k instanceof PublicKey ? k : new PublicKey(k));
  const find = (...seeds) => PublicKey.findProgramAddressSync(seeds, programId)[0];

  const pdas = {
    config: () => find(text('config')),
    vault: () => find(text('vault')),
    rewards: () => find(text('rewards')),
    treasury: () => find(text('treasury')),
    species: id => find(text('species'), u8(id)),
    player: owner => find(text('player'), pk(owner).toBytes()),
    creature: (owner, id) => find(text('creature'), pk(owner).toBytes(), u8(id)),
    ref: owner => find(text('ref'), pk(owner).toBytes()),
    refConfig: () => find(text('refcfg')),
    feeConfig: () => find(text('feecfg')),
  };

  const W = (pubkey, isSigner = false) => ({ pubkey: pk(pubkey), isSigner, isWritable: true });
  const R = (pubkey, isSigner = false) => ({ pubkey: pk(pubkey), isSigner, isWritable: false });
  // The wallet the admin has set to receive the 5% fees (null: fees stay in the treasury).
  // fetchState keeps it up to date; sell and moveValue must pass it or the program refuses.
  let feeWallet = null;
  const feeAccounts = w => [R(pdas.feeConfig()), w ? W(w) : NONE];
  const NONE = { pubkey: programId, isSigner: false, isWritable: false }; // how an optional account is left out
  const refAccounts = (owner, referrer) => [R(pdas.ref(owner)), referrer ? R(pdas.refConfig()) : NONE, referrer ? W(pdas.ref(referrer)) : NONE];
  const make = (name, keys, ...args) => new TransactionInstruction({ programId, keys, data: cat(hex(IX[name]), ...args) });

  // The order of accounts in each list must match the program exactly.
  const ix = {
    initialize: (admin, { tiersBps, holdSecs, sellFeeBps, moveFeeBps }) => make('initialize',
      [W(admin, true), W(pdas.config()), W(pdas.vault()), W(pdas.rewards()), W(pdas.treasury()), R(SYS)],
      ...tiersBps.map(u16), i64(holdSecs), u16(sellFeeBps), u16(moveFeeBps)),
    setParams: (admin, { tiersBps, holdSecs, sellFeeBps, moveFeeBps }) => make('set_params',
      [R(admin, true), W(pdas.config())], ...tiersBps.map(u16), i64(holdSecs), u16(sellFeeBps), u16(moveFeeBps)),
    setPaused: (admin, paused) => make('set_paused', [R(admin, true), W(pdas.config())], u8(paused ? 1 : 0)),
    addSpecies: (admin, id, priceLamports) => make('add_species',
      [W(admin, true), R(pdas.config()), W(pdas.species(id)), R(SYS)], u8(id), u64(priceLamports)),
    updateSpecies: (admin, id, priceLamports, onSale) => make('update_species',
      [R(admin, true), R(pdas.config()), W(pdas.species(id))], u64(priceLamports), u8(onSale ? 1 : 0)),
    register: owner => make('register', [W(owner, true), W(pdas.config()), W(pdas.player(owner)), R(SYS)]),
    // Admin, once after upgrading an older deployment: makes room for the rate index and totals.
    migrateConfig: admin => make('migrate_config', [W(admin, true), W(pdas.config()), R(SYS)]),
    // Plain SOL transfer. Used to give the device key a little SOL for network fees, and to send it back.
    fund: (from, to, lamports) => SystemProgram.transfer({ fromPubkey: pk(from), toPubkey: pk(to), lamports }),
    // Pocket to wallet. The only way SOL reaches the wallet, and the only fee (5%). Always the owner's wallet.
    withdraw: (owner, lamports, feeTo = feeWallet) => make('withdraw',
      [W(owner, true), R(pdas.config()), W(pdas.player(owner)), W(pdas.treasury()), ...feeAccounts(feeTo)], u64(lamports)),
    // Device permission: lets a key kept on the device reinvest and unlock without a wallet popup.
    startSession: (owner, sessionKey, seconds) => make('start_session', [R(owner, true), W(pdas.player(owner))], pk(sessionKey).toBytes(), i64(seconds)),
    endSession: (owner, auth = owner) => make('end_session', [R(auth, true), R(owner), W(pdas.player(owner))]),
    // Buying and powering up are signed by the owner's wallet. `fromPocket` lamports come from the
    // Pocket and the rest from the wallet. `referrer` is the wallet that invited this player, if any.
    // The program checks it against the player's referral record, so a wrong one makes the transaction fail.
    buy: (owner, id, fromPocket = 0, referrer = null) => make('buy',
      [W(owner, true), W(pdas.config()), R(pdas.species(id)), W(pdas.player(owner)), W(pdas.creature(owner, id)), W(pdas.vault()), R(SYS), ...refAccounts(owner, referrer)], u64(fromPocket)),
    addValue: (owner, id, lamports, fromPocket = 0, referrer = null) => make('add_value',
      [W(owner, true), W(pdas.config()), W(pdas.player(owner)), W(pdas.creature(owner, id)), W(pdas.vault()), R(SYS), ...refAccounts(owner, referrer)], u64(lamports), u64(fromPocket)),
    // Referrals. openReferrals creates a player's referral record; name the inviter here or never.
    setReferral: (admin, p) => make('set_referral', [W(admin, true), R(pdas.config()), W(pdas.refConfig()), R(SYS)],
      u64(p.minStake), ...p.bounds.map(u64), ...p.bps.map(u16)),
    openReferrals: (owner, referrer = null) => make('open_referrals',
      [W(owner, true), W(pdas.ref(owner)), R(pdas.refConfig()), referrer ? W(pdas.ref(referrer)) : NONE, R(SYS)], referrer ? pk(referrer).toBytes() : new Uint8Array(32)),
    // No signature from the player: anyone can send these two, and the SOL can only go to that player's Pocket.
    // Referral earnings are paid from the treasury; if it is short, it pays what it has and the rest stays owed.
    claimReferral: owner => make('claim_referral', [R(owner), W(pdas.ref(owner)), W(pdas.player(owner)), R(pdas.config()), W(pdas.treasury()), R(SYS)]),
    // `ids` are the creatures to collect from (normally all the player owns).
    collect: (owner, ids) => make('collect',
      [R(owner), W(pdas.config()), W(pdas.player(owner)), W(pdas.rewards()), R(SYS), ...ids.map(i => W(pdas.creature(owner, i)))]),
    // In these two, `auth` is whoever signs: the owner's wallet, or the device key.
    // Each stake's earnings go back into that same stake.
    reinvest: (owner, ids, auth = owner) => make('reinvest',
      [R(auth, true), R(owner), W(pdas.config()), W(pdas.player(owner)), W(pdas.rewards()), W(pdas.vault()), R(SYS), ...ids.map(i => W(pdas.creature(owner, i)))]),
    // Moves every stake on the creature whose lock is over into the Pocket. No fee.
    unlock: (owner, id, auth = owner) => make('unlock',
      [R(auth, true), R(owner), W(pdas.config()), W(pdas.player(owner)), W(pdas.creature(owner, id)), W(pdas.vault()), R(SYS)]),
    fundRewards: (funder, lamports) => make('fund_rewards',
      [W(funder, true), R(pdas.config()), W(pdas.rewards()), R(SYS)], u64(lamports)),
    withdrawFees: (admin, lamports) => make('withdraw_fees',
      [W(admin, true), R(pdas.config()), W(pdas.treasury()), R(SYS)], u64(lamports)),
    // Admin: choose the wallet the 5% sell and move fees go to. Pass null to send them to the treasury again.
    setFeeWallet: (admin, wallet) => make('set_fee_wallet',
      [W(admin, true), R(pdas.config()), W(pdas.feeConfig()), R(SYS)], wallet ? pk(wallet).toBytes() : new Uint8Array(32)),
    // Admin: pay a promoter a set fee from the treasury (collected fees) to their wallet.
    payPromoter: (admin, promoter, lamports) => make('pay_promoter',
      [W(admin, true), R(pdas.config()), W(pdas.treasury()), W(promoter), R(SYS)], u64(lamports)),
  };

  const check = (r, name) => { if (r.tag() !== ACCT[name]) throw new Error('Not a ' + name + ' account'); };
  const decode = {
    config: data => { const r = reader(data); check(r, 'Config'); return { admin: new PublicKey(r.key()), rentMin: r.u64(), tiersBps: [r.u16(), r.u16(), r.u16(), r.u16()], holdSecs: r.i64(), sellFeeBps: r.u16(), moveFeeBps: r.u16(), totalPrincipal: r.u64(), paused: r.bool(), vaultBump: r.u8(), rewardsBump: r.u8(), treasuryBump: r.u8(), bump: r.u8(),
      // added with the rate index; missing on a program that has not been migrated yet
      ...(r.left() >= 56 ? { rateIndex: [r.u64(), r.u64(), r.u64(), r.u64()], indexAt: r.i64(), totalPaid: r.u64(), players: r.u64() } : { rateIndex: null, indexAt: 0, totalPaid: null, players: null }) }; },
    species: data => { const r = reader(data); check(r, 'Species'); return { id: r.u8(), price: r.u64(), onSale: r.bool(), bump: r.u8() }; },
    player: data => { const r = reader(data); check(r, 'Player'); return { owner: new PublicKey(r.key()), kindsOwned: r.u8(), activeCount: r.u8(), activeValue: r.u64(), acc: r.u64(), indexMark: r.u64(), totalEarned: r.u64(), balance: r.u64(), sessionKey: new PublicKey(r.key()), sessionExpires: r.i64(), bump: r.u8() }; },
    feeConfig: data => { const r = reader(data); check(r, 'FeeConfig'); const w = new PublicKey(r.key()); return { wallet: w.equals(PublicKey.default) ? null : w, bump: r.u8() }; },
    refConfig: data => { const r = reader(data); check(r, 'RefConfig'); return { minStake: r.u64(), bounds: [r.u64(), r.u64(), r.u64(), r.u64()], bps: [r.u16(), r.u16(), r.u16(), r.u16(), r.u16()], bump: r.u8() }; },
    refInfo: data => { const r = reader(data); check(r, 'RefInfo'); const o = { owner: new PublicKey(r.key()), referrer: new PublicKey(r.key()), pending: r.u64(), total: r.u64(), friends: r.u32(), bump: r.u8() }; o.hasReferrer = !o.referrer.equals(PublicKey.default); return o; },
    creature: data => { const r = reader(data); check(r, 'Creature'); const o = { owner: new PublicKey(r.key()), species: r.u8(), basePrice: r.u64(), value: r.u64(), active: r.bool(), carry: r.u64(), bump: r.u8(), lots: [] }; for (let n = r.u32(); n > 0; n--) o.lots.push({ amount: r.u64(), pending: r.u64(), snap: r.u64(), start: r.i64() }); return o; },
  };

  // Everything the game needs for one player, read in two network calls.
  async function fetchState(connection, owner, speciesCount, deviceKey) {
    const ids = Array.from({ length: speciesCount }, (_, i) => i);
    const keys = [pdas.config(), pdas.rewards(), pdas.player(owner), pk(owner), ...ids.map(i => pdas.creature(owner, i)), ...ids.map(i => pdas.species(i)), pdas.ref(owner), pdas.refConfig(), pdas.feeConfig(), ...(deviceKey ? [pk(deviceKey)] : [])];
    const infos = [];
    for (let i = 0; i < keys.length; i += 100) infos.push(...await connection.getMultipleAccountsInfo(keys.slice(i, i + 100)));
    const [cfgInfo, rewardsInfo, playerInfo, walletInfo] = infos;
    if (!cfgInfo) throw new Error('The program has not been set up on this network yet');
    const config = decode.config(cfgInfo.data);
    const feeInfo = infos[6 + 2 * speciesCount]; feeWallet = feeInfo ? decode.feeConfig(feeInfo.data).wallet : null;
    const creatures = [], species = [];
    ids.forEach(i => { const c = infos[4 + i]; if (c) creatures.push(Object.assign({ id: i }, decode.creature(c.data))); const s = infos[4 + speciesCount + i]; if (s) species.push(decode.species(s.data)); });
    return { config, player: playerInfo ? decode.player(playerInfo.data) : null, creatures, species,
      ref: infos[4 + 2 * speciesCount] ? decode.refInfo(infos[4 + 2 * speciesCount].data) : null,
      refConfig: infos[5 + 2 * speciesCount] ? decode.refConfig(infos[5 + 2 * speciesCount].data) : null,
      feeWallet,
      deviceLamports: deviceKey && infos[7 + 2 * speciesCount] ? infos[7 + 2 * speciesCount].lamports : 0,
      balance: walletInfo ? walletInfo.lamports : 0, // SOL in the wallet itself
      gameBalance: playerInfo ? decode.player(playerInfo.data).balance : 0,
      rewardsSpendable: Math.max(0, (rewardsInfo ? rewardsInfo.lamports : 0) - config.rentMin) };
  }

  // Asks the wallet to sign and send, then waits until the network confirms it.
  async function send(connection, wallet, owner, instructions) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: pk(owner), blockhash, lastValidBlockHeight });
    instructions.forEach(i => tx.add(i));
    const res = await wallet.signAndSendTransaction(tx);
    const signature = typeof res === 'string' ? res : res.signature;
    const done = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');
    if (done.value && done.value.err) throw Object.assign(new Error('Transaction failed'), { txErr: done.value.err, signature });
    return signature;
  }

  // Signs with a key held on this device (the session key) and sends. No wallet popup.
  // The device key pays the tiny network fee from the SOL it was given at approval.
  async function sendWithKey(connection, keypair, instructions) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: keypair.publicKey, blockhash, lastValidBlockHeight });
    instructions.forEach(i => tx.add(i));
    tx.sign(keypair);
    const signature = await connection.sendRawTransaction(tx.serialize());
    const done = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed');
    if (done.value && done.value.err) throw Object.assign(new Error('Transaction failed'), { txErr: done.value.err, signature });
    return signature;
  }

  // The device key on this device. Its secret never leaves the browser.
  const keys = { make: () => Keypair.generate(), from: bytes => Keypair.fromSecretKey(Uint8Array.from(bytes)) };

  // Ends the device permission and sends the unused fee SOL back to the owner. No wallet popup.
  async function endAndSweep(connection, keypair, owner) {
    const FEE = 5000, bal = await connection.getBalance(keypair.publicKey);
    if (bal <= FEE) return null;
    const back = ix.fund(keypair.publicKey, owner, bal - FEE);
    try { return await sendWithKey(connection, keypair, [ix.endSession(owner, keypair.publicKey), back]); }
    catch (e) { return sendWithKey(connection, keypair, [back]); } // permission already replaced: just return the SOL
  }

  // Public totals for the stats bar, read straight from the program's accounts:
  // value locked (the sum of every creature's value), earnings paid so far, and how many players exist.
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const b58 = bytes => { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let out = ''; while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; } for (const b of bytes) { if (b) break; out = '1' + out; } return out; };
  // The player's running rate total (`acc`) as it would be right now, worked out the way the program does.
  function accNow(config, player, nowSecs) {
    const n = player.activeValue > 0 ? Math.min(4, Math.max(1, player.activeCount)) : 0;
    if (!n || !config.rateIndex || player.indexMark < INDEX_BASE) return BigInt(player.acc);
    const index = BigInt(config.rateIndex[n - 1]) + BigInt(config.tiersBps[n - 1]) * BigInt(Math.max(0, Math.floor(nowSecs) - config.indexAt));
    const d = index - BigInt(player.indexMark);
    return BigInt(player.acc) + (d > 0n ? d : 0n);
  }
  // What one stake has waiting right now, in lamports.
  const lotPending = (lot, acc) => { const d = acc - BigInt(lot.snap); return lot.pending + (d > 0n ? Number(BigInt(lot.amount) * d / 864000000n) : 0); };
  // Everything a player has waiting to collect across `creatures`, in lamports. A rate change only affects the time after it.
  function pendingNow(config, player, creatures, nowSecs) {
    const acc = accNow(config, player, nowSecs);
    return creatures.reduce((s, c) => s + c.carry + c.lots.reduce((t, l) => t + lotPending(l, acc), 0), 0);
  }

  // Game-wide totals for the stats bar, read from one account the program keeps up to date.
  async function fetchStats(connection) {
    const cfgInfo = await connection.getAccountInfo(pdas.config());
    if (!cfgInfo) throw new Error('The program has not been set up on this network yet');
    const cfg = decode.config(cfgInfo.data);
    return { locked: cfg.totalPrincipal, paid: cfg.totalPaid, players: cfg.players };
  }

  // The inviter's share of one stake, in lamports. Same rule as the program.
  function referralCut(lamports, rc) {
    if (!rc || lamports < rc.minStake) return 0;
    const bps = rc.bps[rc.bounds.filter(b => lamports > b).length];
    return Number(BigInt(lamports) * BigInt(bps) / 10000n);
  }

  // Turns a failed transaction into a sentence a player can read.
  function explain(e) {
    if (e && (e.code === 4001 || /reject|cancel|denied/i.test(e.message || ''))) return 'You cancelled it in your wallet';
    const s = JSON.stringify(e && (e.txErr || e.logs || e.message) || '') + ' ' + (e && e.message || '');
    const m = /"Custom":\s*(\d+)/.exec(s) || /custom program error: 0x([0-9a-f]+)/i.exec(s);
    if (m) { const code = /0x/i.test(m[0]) ? parseInt(m[1], 16) : +m[1]; if (code >= 6000 && ERRORS[code - 6000]) return ERRORS[code - 6000]; if (code === 1) return 'Not enough SOL to pay for that'; }
    if (/insufficient (funds|lamports)/i.test(s)) return 'Not enough SOL to pay for that';
    return 'That did not go through. Please try again.';
  }

  return { programId, pdas, ix, decode, useFeeWallet: w => { feeWallet = w ? pk(w) : null; }, fetchState, send, sendWithKey, endAndSweep, keys, referralCut, fetchStats, pendingNow, accNow, lotPending, explain, ERRORS };
}
