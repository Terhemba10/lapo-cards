import { er, pda, base } from "./common.mjs";
console.log("fuel on rollup lamports:", await er.getBalance(pda.fuel()));
const sigs = await er.getSignaturesForAddress(pda.player(new (await import("@solana/web3.js")).PublicKey("7g8VvPvLXxeBqMyKBJapEXYC3yaYb4pMpmPFBdKXG6cq")), { limit: 8 });
for (const s of sigs) { const t = await er.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }); console.log(s.slot, s.err ? "ERR" : "ok", (t?.meta?.logMessages ?? []).filter(l => /Instruction:|settle|refund|crank/i.test(l)).slice(0, 4).join(" | ")); }
