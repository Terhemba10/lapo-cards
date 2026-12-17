import * as c from "./common.mjs"; const { er, pda } = c;
import { PublicKey } from "@solana/web3.js";
const A = new PublicKey("7g8VvPvLXxeBqMyKBJapEXYC3yaYb4pMpmPFBdKXG6cq");
const sigs = (await er.getSignaturesForAddress(pda.player(A), { limit: 30 })).reverse();
let first = null;
for (const s of sigs) {
  const t = await er.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
  const logs = (t?.meta?.logMessages ?? []).filter(l => /Instruction:/i.test(l)).map(l => l.replace("Program log: Instruction: ", "")).join(",");
  if (/CrankSettle/.test(logs) && !first) first = s.slot;
  console.log(s.slot, s.err ? "ERR" : "ok", logs, (t?.meta?.logMessages ?? []).filter(l => /Program log: (?!Instruction)/.test(l)).slice(0, 2).join(" | "));
}
console.log("first crank slot", first);
for (const tok of [2, 5]) {
  const feed = c.feed(tok);
  const fs = await er.getSignaturesForAddress(feed, { limit: 40 });
  console.log("feed", tok, "update slots near end:", fs.map(x => x.slot).filter(s => first && Math.abs(s - first) < 80).sort().join(" "));
}
