// Read only: one line per distinct on-chain action of a game wallet, with its explorer link. Usage: node wallet-summary.mjs <game wallet>
import * as c from "./common.mjs";
const addr = new c.PublicKey(process.argv[2]);
const link = (sig, er) => er ? `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent("https://devnet-as.magicblock.app")}` : `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
const rows = new Map();
for (const [label, conn, key] of [["devnet", c.base, addr], ["devnet", c.base, c.pda.player(addr)], ["rollup", c.er, c.pda.player(addr)], ["rollup", c.er, c.pda.table(addr)], ["devnet", c.base, c.pda.table(addr)]]) {
  const sigs = await conn.getSignaturesForAddress(key, { limit: 200 }).catch(() => []);
  for (const s of sigs) {
    if (rows.has(s.signature)) continue;
    const t = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
    const logs = t?.meta?.logMessages ?? [];
    let what = [...new Set(logs.filter((l) => /Instruction:/.test(l)).map((l) => l.replace(/^.*Instruction: /, "")))].filter((x) => !/^(Deprecated|CreateMagicAccount)/.test(x)).join("+");
    if (!what) what = logs.some((l) => /11111111111111111111111111111111 invoke/.test(l)) ? "SOL transfer" : "oracle callback";
    rows.set(s.signature, { t: s.blockTime, layer: label, ok: !s.err, what, url: link(s.signature, conn === c.er) });
  }
}
const all = [...rows.values()].sort((a, b) => a.t - b.t);
for (const r of all) console.log(new Date(r.t * 1000).toISOString().slice(11, 19), r.layer, r.ok ? "ok" : "FAIL", r.what, r.url.replace("https://explorer.solana.com/tx/", ""));
