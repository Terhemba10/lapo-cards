import * as c from "./common.mjs";
const out = new Set();
for (const a of process.argv.slice(2)) {
  const sigs = await c.base.getSignaturesForAddress(new c.PublicKey(a), { limit: 30 });
  for (const s of sigs.reverse()) {
    const t = await c.base.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
    const keys = t.transaction.message.staticAccountKeys?.map(String) ?? t.transaction.message.accountKeys.map(String);
    const d = t.meta.postBalances.map((p, i) => [keys[i], (p - t.meta.preBalances[i]) / 1e9]);
    console.log(a.slice(0, 4), new Date(s.blockTime * 1000).toISOString().slice(11, 19), d.filter(([k, v]) => k !== a && v !== 0 && !/^1111/.test(k)).map(([k, v]) => `${k} ${v}`).join(" ; "), s.signature.slice(0, 12));
    for (const [k, v] of d) if (k !== a && v > 0 && !/^1111/.test(k)) out.add(k);
  }
}
console.log("RECIPIENTS", [...out].join(" "));
