// Deploys a built Solana program without the Solana command-line tools.
// It speaks to the standard upgradeable loader directly. `net` supplies three
// things so the same steps run against a real network or a local test runtime:
//   net.rent(bytes) -> lamports, net.account(pubkey) -> {data, lamports, owner} | null,
//   net.send(instructions, signers) -> resolves when confirmed, throws on failure
import * as web3 from '@solana/web3.js';
export const LOADER = new web3.PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const W = (pubkey, isSigner = false) => ({ pubkey, isSigner, isWritable: true });
const R = (pubkey, isSigner = false) => ({ pubkey, isSigner, isWritable: false });
const BUFFER_META = 37, PROGRAM_SIZE = 36, PROGRAMDATA_META = 45, CHUNK = 900;
export const programDataAddress = programId => web3.PublicKey.findProgramAddressSync([programId.toBuffer()], LOADER)[0];

export async function deploy(net, { payer, programKeypair, bufferKeypair, bytes, log = () => {}, parallel = 1 }) {
  const programId = programKeypair.publicKey, buffer = bufferKeypair.publicKey, auth = payer.publicKey;
  if (await net.account(programId)) throw new Error('A program already exists at ' + programId.toBase58());
  // 1. buffer account: a holding area for the program bytes
  if (!(await net.account(buffer))) {
    const space = BUFFER_META + bytes.length;
    await net.send([
      web3.SystemProgram.createAccount({ fromPubkey: auth, newAccountPubkey: buffer, lamports: await net.rent(space), space, programId: LOADER }),
      new web3.TransactionInstruction({ programId: LOADER, keys: [W(buffer), R(auth)], data: u32(0) }),
    ], [payer, bufferKeypair]);
    log('buffer created');
  }
  // 2. write the bytes in pieces; on a re-run only the pieces that are missing
  const writeIx = (off) => { const part = bytes.subarray(off, off + CHUNK); return new web3.TransactionInstruction({ programId: LOADER, keys: [W(buffer), R(auth, true)], data: Buffer.concat([u32(1), u32(off), u64(part.length), part]) }); };
  for (let round = 0; round < 6; round++) {
    const have = Buffer.from((await net.account(buffer)).data).subarray(BUFFER_META), todo = [];
    for (let off = 0; off < bytes.length; off += CHUNK) if (!have.subarray(off, off + CHUNK).equals(bytes.subarray(off, off + CHUNK))) todo.push(off);
    if (!todo.length) break;
    log('writing ' + todo.length + ' pieces' + (round ? ' (retry ' + round + ')' : ''));
    for (let i = 0; i < todo.length; i += parallel) {
      await Promise.all(todo.slice(i, i + parallel).map(off => net.send([writeIx(off)], [payer]).catch(() => {})));
      if (i && i % (parallel * 10) === 0) log('  ' + Math.min(i + parallel, todo.length) + ' / ' + todo.length);
    }
    if (round === 5) throw new Error('Could not finish writing the program. Run it again to continue.');
  }
  // 3. turn the buffer into the program
  const programData = programDataAddress(programId);
  await net.send([
    web3.SystemProgram.createAccount({ fromPubkey: auth, newAccountPubkey: programId, lamports: await net.rent(PROGRAM_SIZE), space: PROGRAM_SIZE, programId: LOADER }),
    new web3.TransactionInstruction({ programId: LOADER, data: Buffer.concat([u32(2), u64(bytes.length)]), keys: [
      W(auth, true), W(programData), W(programId), W(buffer), R(web3.SYSVAR_RENT_PUBKEY), R(web3.SYSVAR_CLOCK_PUBKEY), R(web3.SystemProgram.programId), R(auth, true)] }),
  ], [payer, programKeypair]);
  log('deployed at ' + programId.toBase58());
  return { programId, programData, need: (await net.rent(PROGRAMDATA_META + bytes.length)) };
}

// Replaces the code of a program that is already deployed. Same address, same
// accounts, so players keep everything. Only the upgrade authority (`payer`) can do it.
export async function upgrade(net, { payer, programId, bufferKeypair, bytes, log = () => {}, parallel = 1 }) {
  const buffer = bufferKeypair.publicKey, auth = payer.publicKey;
  if (!(await net.account(programId))) throw new Error('No program at ' + programId.toBase58());
  if (!(await net.account(buffer))) {
    const space = BUFFER_META + bytes.length;
    await net.send([
      web3.SystemProgram.createAccount({ fromPubkey: auth, newAccountPubkey: buffer, lamports: await net.rent(space), space, programId: LOADER }),
      new web3.TransactionInstruction({ programId: LOADER, keys: [W(buffer), R(auth)], data: u32(0) }),
    ], [payer, bufferKeypair]);
    log('buffer created');
  }
  const writeIx = (off) => { const part = bytes.subarray(off, off + CHUNK); return new web3.TransactionInstruction({ programId: LOADER, keys: [W(buffer), R(auth, true)], data: Buffer.concat([u32(1), u32(off), u64(part.length), part]) }); };
  for (let round = 0; round < 6; round++) {
    const have = Buffer.from((await net.account(buffer)).data).subarray(BUFFER_META), todo = [];
    for (let off = 0; off < bytes.length; off += CHUNK) if (!have.subarray(off, off + CHUNK).equals(bytes.subarray(off, off + CHUNK))) todo.push(off);
    if (!todo.length) break;
    log('writing ' + todo.length + ' pieces' + (round ? ' (retry ' + round + ')' : ''));
    for (let i = 0; i < todo.length; i += parallel) {
      await Promise.all(todo.slice(i, i + parallel).map(off => net.send([writeIx(off)], [payer]).catch(() => {})));
      if (i && i % (parallel * 10) === 0) log('  ' + Math.min(i + parallel, todo.length) + ' / ' + todo.length);
    }
    if (round === 5) throw new Error('Could not finish writing the program. Run it again to continue.');
  }
  // A bigger program needs more room than the first deploy reserved. Add the missing space first.
  const pd = programDataAddress(programId), room = (await net.account(pd)).data.length - PROGRAMDATA_META;
  if (bytes.length > room) {
    const more = bytes.length - room, sys = web3.SystemProgram.programId;
    const tries = [
      new web3.TransactionInstruction({ programId: LOADER, data: Buffer.concat([u32(6), u32(more)]), keys: [W(pd), W(programId), R(sys), W(auth, true)] }),
      // newer networks want the upgrade authority to sign for this
      new web3.TransactionInstruction({ programId: LOADER, data: Buffer.concat([u32(9), u32(more)]), keys: [W(pd), W(programId), R(auth, true), R(sys), W(auth, true)] }),
    ];
    let done = false, last;
    for (const t of tries) { try { await net.send([t], [payer]); done = true; break; } catch (e) { last = e; } }
    if (!done) throw new Error('Could not make room for the bigger program: ' + (last && last.message));
    log('made room for ' + more + ' more bytes');
    if (net.pause) await net.pause();
  }
  // The buffer's deposit comes back to the payer when the upgrade lands.
  // The network refuses an upgrade in the same moment the program was resized, so wait and retry.
  const up = new web3.TransactionInstruction({ programId: LOADER, data: u32(3), keys: [
    W(programDataAddress(programId)), W(programId), W(buffer), W(auth), R(web3.SYSVAR_RENT_PUBKEY), R(web3.SYSVAR_CLOCK_PUBKEY), R(auth, true)] });
  for (let i = 0; ; i++) { try { await net.send([up], [payer]); break; } catch (e) { if (i >= 5) throw e; if (net.pause) await net.pause(); } }
  log('upgraded ' + programId.toBase58());
}
