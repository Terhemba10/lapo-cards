import * as c from "./common.mjs";
const table = new c.PublicKey(process.argv[2]);
const sigs = (await c.er.getSignaturesForAddress(table, { limit: 40 })).reverse();
for (const s of sigs) {
  const tx = await c.er.getTransaction(s.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
  const logs = tx?.meta?.logMessages ?? [];
  const ins = logs.filter((l) => /Instruction:/.test(l)).map((l) => l.replace("Program log: Instruction: ", "")).join("+") || "(system)";
  const why = s.err ? (logs.find((l) => /AnchorError|Error Message/.test(l)) ?? JSON.stringify(s.err)).slice(0, 110) : "";
  console.log(s.slot, s.err ? "ERR" : "ok ", s.signature.slice(0, 8), ins, why);
}
