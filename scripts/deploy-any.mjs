// Same as deploy-program.mjs but for any program: SO=<file.so> PROGKEY=<keypair.json> BUFFERFILE=<buffer key file> node deploy-any.mjs
// (used for the throwaway crank probe, so the real program's buffer file is never touched). Deploys or upgrades the SBPF v3 program through a buffer account. Needed
// because the Solana 3.1.9 CLI cannot read v3 binaries. Devnet only.
// Usage: node deploy-program.mjs [existing buffer address]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  ComputeBudgetProgram, Connection, Keypair, PublicKey, sendAndConfirmTransaction,
  SystemProgram, SYSVAR_CLOCK_PUBKEY, SYSVAR_RENT_PUBKEY, Transaction, TransactionInstruction,
} from "@solana/web3.js";
import { homedir } from "node:os";

const RPC = process.env.DEVNET_RPC ?? "https://rpc.magicblock.app/devnet";
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const HEADER = 37; // buffer account: tag, authority option, authority
const CHUNK = 900;

const key = (path) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path))));
const payer = key(`${homedir()}/.config/solana/id.json`);
const programKey = key(process.env.PROGKEY);
const binary = readFileSync(process.env.SO);
const connection = new Connection(RPC, "confirmed");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if ((await connection.getGenesisHash()) !== DEVNET_GENESIS) throw new Error("not devnet");

// A new buffer's key is saved so that an interrupted run resumes into it.
const bufferFile = process.env.BUFFERFILE;
const bufferKey = !process.argv[2] && existsSync(bufferFile) ? key(bufferFile) : Keypair.generate();
const buffer = process.argv[2] ? new PublicKey(process.argv[2]) : bufferKey.publicKey;
const meta = (pubkey, isWritable, isSigner = false) => ({ pubkey, isWritable, isSigner });
const loader = (keys, data) => new TransactionInstruction({ programId: LOADER, keys, data });
const u32 = (n) => Buffer.from(Uint32Array.of(n).buffer);

if (!(await connection.getAccountInfo(buffer))) {
  if (process.argv[2]) throw new Error("buffer not found");
  writeFileSync(bufferFile, JSON.stringify([...bufferKey.secretKey]), { mode: 0o600 });
  const space = HEADER + binary.length;
  const create = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: buffer,
      lamports: await connection.getMinimumBalanceForRentExemption(space),
      space,
      programId: LOADER,
    }),
    loader([meta(buffer, true), meta(payer.publicKey, false)], u32(0)), // InitializeBuffer
  );
  await sendAndConfirmTransaction(connection, create, [payer, bufferKey]);
}
console.log("buffer", buffer.toBase58());

/** Offsets whose bytes in the buffer do not match the binary yet. */
async function missing() {
  const account = await connection.getAccountInfo(buffer);
  if (!account || !account.owner.equals(LOADER)) throw new Error("buffer not found");
  if (account.data.length !== HEADER + binary.length) throw new Error("buffer size differs from binary");
  const offsets = [];
  for (let o = 0; o < binary.length; o += CHUNK) {
    const want = binary.subarray(o, o + CHUNK);
    if (!account.data.subarray(HEADER + o, HEADER + o + want.length).equals(want)) offsets.push(o);
  }
  return offsets;
}

function write(offset) {
  const bytes = binary.subarray(offset, offset + CHUNK);
  const data = Buffer.alloc(16 + bytes.length);
  data.writeUInt32LE(1, 0); // Write
  data.writeUInt32LE(offset, 4);
  data.writeBigUInt64LE(BigInt(bytes.length), 8);
  bytes.copy(data, 16);
  return new TransactionInstruction({
    programId: LOADER,
    keys: [
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: payer.publicKey, isSigner: true, isWritable: false },
    ],
    data,
  });
}

for (let round = 1; ; round++) {
  const offsets = await missing();
  console.log(`round ${round}: ${offsets.length} chunks to write`);
  if (!offsets.length) break;
  if (round > 15) throw new Error("buffer still incomplete");
  let blockhash;
  for (const [i, offset] of offsets.entries()) {
    if (i % 40 === 0) ({ blockhash } = await connection.getLatestBlockhash());
    const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: blockhash }).add(write(offset));
    tx.sign(payer);
    // Lost or rate-limited writes are picked up by the next round.
    await connection.sendRawTransaction(tx.serialize(), { skipPreflight: true }).catch(() => {});
    await sleep(120);
  }
  await sleep(12_000);
}

const [programData] = PublicKey.findProgramAddressSync([programKey.publicKey.toBuffer()], LOADER);
const sysvars = [meta(SYSVAR_RENT_PUBKEY, false), meta(SYSVAR_CLOCK_PUBKEY, false)];
const authority = meta(payer.publicKey, false, true);
let release;
if (await connection.getAccountInfo(programKey.publicKey)) {
  // Upgrade. The buffer's rent is returned to the payer.
  release = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    loader(
      [meta(programData, true), meta(programKey.publicKey, true), meta(buffer, true),
        meta(payer.publicKey, true), ...sysvars, authority],
      u32(3),
    ),
  );
} else {
  const data = Buffer.alloc(12);
  data.writeUInt32LE(2, 0); // DeployWithMaxDataLen
  data.writeBigUInt64LE(BigInt(binary.length), 4);
  release = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: programKey.publicKey,
      lamports: await connection.getMinimumBalanceForRentExemption(36),
      space: 36,
      programId: LOADER,
    }),
    loader(
      [meta(payer.publicKey, true, true), meta(programData, true), meta(programKey.publicKey, true),
        meta(buffer, true), ...sysvars, meta(SystemProgram.programId, false), authority],
      data,
    ),
  );
}
const signers = release.instructions.length > 2 ? [payer, programKey] : [payer];
const signature = await sendAndConfirmTransaction(connection, release, signers);
if (existsSync(bufferFile)) writeFileSync(bufferFile, JSON.stringify([...Keypair.generate().secretKey]));
console.log("deployed", programKey.publicKey.toBase58(), "signature", signature);
console.log("balance SOL", (await connection.getBalance(payer.publicKey)) / 1e9);
