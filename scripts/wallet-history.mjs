// Read only: lists a wallet's devnet transactions (base layer, and the rollup for its game accounts) with what each one did.
// Usage: node wallet-history.mjs <address> [limit]
import * as c from "./common.mjs";
const addr = new c.PublicKey(process.argv[2]);
const limit = Number(process.argv[3] ?? 60);
const link = (sig, er) => er ? `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent("https://devnet-as.magicblock.app")}` : `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
const info = await c.base.getAccountInfo(addr);
console.log("ADDRESS", addr.toBase58(), "| base lamports", info?.lamports ?? "no account", "| owner", info?.owner.toBase58() ?? "-");
const player = c.pda.player(addr);
const pb = await c.base.getAccountInfo(player), pe = await c.er.getAccountInfo(player);
console.log("PLAYER PDA", player.toBase58(), "| base:", pb ? pb.owner.toBase58() : "none", "| rollup:", pe ? pe.owner.toBase58() : "none");
for (const [label, conn, key] of [["base", c.base, addr], ["base:player", c.base, player], ["rollup:player", c.er, player], ["rollup:table", c.er, c.pda.table(addr)]]) {
  const sigs = await conn.getSignaturesForAddress(key, { limit }).catch(() => []);
  console.log(`--- ${label} (${sigs.length})`);
  for (const s of sigs.reverse()) {
    const t = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
    const logs = t?.meta?.logMessages ?? [];
    let what = [...new Set(logs.filter((l) => /Instruction:/.test(l)).map((l) => l.replace(/^.*Instruction: /, "")))].join(", ");
    if (!what) what = logs.some((l) => /11111111111111111111111111111111 invoke/.test(l)) ? "transfer" : "?";
    const pre = t?.meta?.preBalances?.[0], post = t?.meta?.postBalances?.[0];
    console.log(new Date((s.blockTime ?? 0) * 1000).toISOString().replace("T", " ").slice(0, 19), s.err ? "FAIL" : "ok  ", what, pre != null ? `(first account ${((post - pre) / 1e9).toFixed(4)} SOL)` : "", link(s.signature, conn === c.er));
  }
}
