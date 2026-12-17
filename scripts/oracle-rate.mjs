// Measures how often each oracle feed on the rollup changes, and how old its publish time is. Usage: node oracle-rate.mjs [seconds]
import { c, log } from "./arena.mjs";
const secs = Number(process.argv[2] ?? 90);
const names = ["BTC", "ETH", "SOL", "BONK", "DOGE", "WIF", "PEPE", "JUP"];
const keys = names.map((_, i) => c.feed(i));
const last = names.map(() => ({ pub: 0n, price: 0n }));
const stats = names.map(() => ({ updates: 0, gaps: [], ages: [], priceChanges: 0, t: 0 }));
const end = Date.now() + secs * 1000;
let polls = 0, tPoll = [];
while (Date.now() < end) {
  const t0 = Date.now();
  const infos = await c.er.getMultipleAccountsInfo(keys);
  const now = Date.now();
  tPoll.push(now - t0); polls++;
  infos.forEach((a, i) => {
    const price = a.data.readBigInt64LE(73), pub = a.data.readBigInt64LE(93);
    const s = stats[i];
    s.ages.push(now / 1000 - Number(pub) / (pub > 10n ** 14n ? 1e6 : pub > 10n ** 11n ? 1e3 : 1));
    if (last[i].pub !== 0n && pub !== last[i].pub) { s.updates++; if (s.t) s.gaps.push(now - s.t); s.t = now; }
    if (last[i].price !== 0n && price !== last[i].price) s.priceChanges++;
    last[i] = { pub, price };
  });
  await c.sleep(100);
}
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : NaN; };
log(`polls ${polls}, poll latency ms p50 ${q(tPoll, .5)} p90 ${q(tPoll, .9)}; publish-time unit guess from last value ${last[0].pub}`);
names.forEach((n, i) => { const s = stats[i];
  log(`${n.padEnd(5)} publish updates ${s.updates} in ${secs}s, gap ms p50 ${q(s.gaps, .5)} p90 ${q(s.gaps, .9)} max ${Math.max(...s.gaps, 0)}; price changed ${s.priceChanges}x; age s p50 ${q(s.ages, .5).toFixed(2)} p90 ${q(s.ages, .9).toFixed(2)}`); });
