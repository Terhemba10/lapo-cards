// Dumps which bytes of an oracle feed account change over a few seconds, to find the real timestamp field.
import { c, log } from "./arena.mjs";
const key = c.feed(Number(process.argv[2] ?? 0));
const snaps = [];
for (let i = 0; i < 40; i++) { const a = await c.er.getAccountInfo(key); snaps.push({ t: Date.now(), d: Buffer.from(a.data) }); await c.sleep(150); }
const len = snaps[0].d.length; log("account length", len);
const changing = [];
for (let o = 0; o < len; o++) if (snaps.some((s) => s.d[o] !== snaps[0].d[o])) changing.push(o);
log("bytes that changed:", changing.join(","));
for (const s of snaps.filter((_, i) => i % 4 === 0)) {
  const d = s.d;
  log(`t=${s.t % 100000}  price@73=${d.readBigInt64LE(73)}  i64@85=${d.readBigInt64LE(85)}  i64@93=${d.readBigInt64LE(93)}  i64@101=${len >= 109 ? d.readBigInt64LE(101) : "-"}  i64@77=${d.readBigInt64LE(77)}`);
}
log("hex 40..", len, snaps[0].d.subarray(40, len).toString("hex"));
log("wall seconds now", Math.floor(Date.now() / 1000));
