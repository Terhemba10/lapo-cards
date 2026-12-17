import { c, log } from "./arena.mjs";
const key = c.feed(0);
let last = "";
const t0 = Date.now();
while (Date.now() - t0 < 5000) {
  const a = await c.er.getAccountInfo(key); const d = a.data; const now = Date.now();
  const s = `${d.readBigInt64LE(73)} pub=${d.readBigInt64LE(93)} tail=${d.subarray(117, 134).toString("hex")}`;
  if (s !== last) { log(`wall ${(now / 1000).toFixed(3)}  ${s}`); last = s; }
  await c.sleep(30);
}
