import { readdirSync, statSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import * as c from "./common.mjs";
const dir = `${homedir()}/.config/solana/e2e`;
const files = readdirSync(dir).filter((f) => f.length > 40 && f.endsWith(".json")).map((f) => ({ f, t: statSync(`${dir}/${f}`).mtimeMs })).sort((a, b) => a.t - b.t).slice(-1);
for (const { f } of files) {
  const k = c.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(`${dir}/${f}`))));
  const table = c.pda.table(k.publicKey);
  const sigs = await c.er.getSignaturesForAddress(table, { limit: 30 });
  console.log(f.slice(0, 8), "table", table.toBase58(), "signatures:", sigs.length);
  for (const s of sigs) {
    const tx = await c.er.getTransaction(s.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    const names = (tx?.meta?.logMessages ?? []).filter((l) => /Instruction:/.test(l)).map((l) => l.replace("Program log: Instruction: ", "")).join("+");
    console.log("  slot", s.slot, s.err ? "ERR" : "ok", s.signature.slice(0, 10), names.slice(0, 60));
  }
}
