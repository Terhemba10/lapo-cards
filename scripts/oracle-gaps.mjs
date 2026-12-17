// Records every update of all 8 oracle feeds through websocket subscriptions and prints the gaps in slots. Usage: node oracle-gaps.mjs [seconds]
import { c, log } from "./arena.mjs";
const secs = Number(process.argv[2] ?? 180);
const names = ["BTC", "ETH", "SOL", "BONK", "DOGE", "WIF", "PEPE", "JUP"];
const ups = names.map(() => []);
const subs = names.map((_, i) => c.er.onAccountChange(c.feed(i), (info, ctx) => {
  const d = info.data; ups[i].push({ slot: Number(d.readBigUInt64LE(125)), ctx: ctx.slot, t: Date.now(), pub: Number(d.readBigInt64LE(93)), price: d.readBigInt64LE(73) });
}, "confirmed"));
await c.sleep(secs * 1000);
for (const s of subs) await c.er.removeAccountChangeListener(await s).catch(() => {});
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : NaN; };
const all = [];
names.forEach((n, i) => {
  const u = ups[i], gaps = [], dup = u.filter((x, k) => k && x.slot === u[k - 1].slot).length;
  for (let k = 1; k < u.length; k++) gaps.push(u[k].slot - u[k - 1].slot);
  all.push(...gaps);
  log(`${n.padEnd(5)} updates ${u.length} in ${secs}s (${(u.length / secs).toFixed(2)}/s); gap slots p50 ${q(gaps, .5)} p90 ${q(gaps, .9)} p99 ${q(gaps, .99)} max ${Math.max(...gaps)}; min ${Math.min(...gaps)}; same-slot repeats ${dup}`);
});
log(`ALL gaps (slots): p50 ${q(all, .5)} p90 ${q(all, .9)} p99 ${q(all, .99)} p99.9 ${q(all, .999)} max ${Math.max(...all)} min ${Math.min(...all)}  n=${all.length}`);
const hist = {}; for (const g of all) hist[g] = (hist[g] ?? 0) + 1;
log("histogram slots:count", Object.entries(hist).sort((a, b) => a[0] - b[0]).map(([g, n]) => `${g}:${n}`).join(" "));
// do all feeds update on the same slot? compare BTC update slots with ETH's
const btc = new Set(ups[0].map((x) => x.slot)); let same = 0; for (const x of ups[1]) if (btc.has(x.slot)) same++;
log(`ETH updates sharing a slot with a BTC update: ${same} of ${ups[1].length}`);
// slot field vs the slot the notification carried
const lag = ups[0].map((x) => x.ctx - x.slot); log(`BTC: notification slot minus update slot: p50 ${q(lag, .5)} p90 ${q(lag, .9)} max ${Math.max(...lag)}`);
// How far can the price move inside one window? For each update, compare it with the earlier updates inside the next K slots.
for (const K of [10, 20, 30]) {
  const out = [];
  names.forEach((n, i) => { const u = ups[i]; const m = [];
    for (let a = 0; a < u.length; a++) { let lo = Number(u[a].price), hi = lo;
      for (let b = a; b < u.length && u[b].slot < u[a].slot + K; b++) { const v = Number(u[b].price); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      m.push((hi - lo) / lo * 1e4); }
    out.push(`${n} p50 ${q(m, .5).toFixed(2)} p99 ${q(m, .99).toFixed(2)} max ${Math.max(...m).toFixed(2)}`); });
  log(`price range inside ${K} slots, in basis points:\n   ` + out.join("\n   "));
}
process.exit(0);
