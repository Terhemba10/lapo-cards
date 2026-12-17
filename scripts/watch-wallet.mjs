// Prints every new devnet transaction that touches a player's Phantom address, game wallet, player account or table,
// on the base layer and on the MagicBlock rollup, with its result and an explorer link. Read only.
// Usage: node watch-wallet.mjs <phantom address> <game wallet address> [seconds]
import * as c from "./common.mjs";
const [phantom, game, secs = "3600"] = process.argv.slice(2);
const owner = new c.PublicKey(game);
const targets = [
  ["phantom", c.base, new c.PublicKey(phantom)],
  ["game wallet", c.base, owner],
  ["player (base)", c.base, c.pda.player(owner)],
  ["player (rollup)", c.er, c.pda.player(owner)],
  ["table (rollup)", c.er, c.pda.table(owner)],
];
const seen = new Set();
const link = (sig, er) => er
  ? `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent("https://devnet-as.magicblock.app")}`
  : `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
let first = true;
const end = Date.now() + Number(secs) * 1000;
while (Date.now() < end) {
  const batch = [];
  for (const [label, conn, key] of targets) {
    const sigs = await conn.getSignaturesForAddress(key, { limit: 15 }).catch(() => []);
    for (const s of sigs) if (!seen.has(s.signature)) { seen.add(s.signature); if (!first) batch.push({ label, conn, s }); }
  }
  first = false;
  const uniq = new Map(batch.map((b) => [b.s.signature, b]));
  for (const { label, conn, s } of [...uniq.values()].sort((a, b) => (a.s.blockTime ?? 0) - (b.s.blockTime ?? 0))) {
    const t = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }).catch(() => null);
    const logs = t?.meta?.logMessages ?? [];
    const what = [...new Set(logs.filter((l) => /Instruction:/.test(l)).map((l) => l.replace(/^.*Instruction: /, "")))].join(", ") || (logs.some((l) => /11111111111111111111111111111111 invoke/.test(l)) ? "transfer" : "?");
    console.log(`${new Date().toISOString().slice(11, 19)} ${s.err ? "FAIL" : "ok  "} [${label}] ${what} ${link(s.signature, conn === c.er)}${s.err ? " " + JSON.stringify(s.err) : ""}`);
  }
  await c.sleep(3000);
}
