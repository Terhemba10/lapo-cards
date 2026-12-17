// Lists recent transactions of an address on devnet and on the rollup, with the program instruction names.
// Usage: node list-txs.mjs <address> [hours]
import { c } from "./arena.mjs";
const addr = new c.PublicKey(process.argv[2]);
const since = Date.now() / 1000 - Number(process.argv[3] ?? 4) * 3600;
for (const [label, conn] of [["devnet", c.base], ["rollup", c.er]]) {
  const sigs = await conn.getSignaturesForAddress(addr, { limit: 100 }).catch(() => []);
  for (const s of sigs.reverse()) {
    if (!s.blockTime || s.blockTime < since || s.err) continue;
    const tx = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }).catch(() => null);
    const names = [...new Set((tx?.meta?.logMessages ?? []).map((l) => l.match(/Instruction: (\w+)/)?.[1]).filter((n) => n && !["Transfer", "TransferChecked", "InitializeAccount3", "CreateIdempotent", "MintTo", "Burn"].includes(n)))];
    console.log(label, new Date(s.blockTime * 1000).toISOString().slice(11, 19), names.join("+") || "(transfer)", s.signature);
  }
}
