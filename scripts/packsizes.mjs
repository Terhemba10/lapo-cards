// Read only: the size and result of every pack a game wallet opened on the rollup. Usage: node packsizes.mjs <game wallet>
import bs58 from "bs58";
import * as c from "./common.mjs";
const owner = new c.PublicKey(process.argv[2]);
const sigs = (await c.er.getSignaturesForAddress(c.pda.player(owner), { limit: 300 })).reverse();
for (const s of sigs) {
  const t = await c.er.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
  if (!t || !(t.meta.logMessages ?? []).some((l) => /Instruction: OpenPack/.test(l))) continue;
  const m = t.transaction.message; const keys = (m.staticAccountKeys ?? m.accountKeys).map(String);
  for (const ix of m.compiledInstructions ?? m.instructions) {
    if (keys[ix.programIdIndex] !== c.PROGRAM_ID.toBase58()) continue;
    const data = ix.data instanceof Uint8Array ? Buffer.from(ix.data) : Buffer.from(bs58.decode(ix.data));
    console.log(new Date(s.blockTime * 1000).toISOString().slice(11, 19), data.length === 18 ? `${data.readBigUInt64LE(10)} chips` : "100 chips (old call)", s.err ? "FAIL" : "ok", `https://explorer.solana.com/tx/${s.signature}?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app`);
  }
}
