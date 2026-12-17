import { c, onEr, wallets, fund, setup, openTable, admin } from "./arena.mjs";
const [K] = wallets(1); await fund([K], 0.2); await setup(K, { chips: 1200 });
await onEr(K).methods.initBotlog; 
import { onBase } from "./arena.mjs";
await onBase(K).methods.initBotlog().accountsPartial({ owner: K.publicKey }).rpc();
await onBase(K).methods.delegateBotlog().accountsPartial({ owner: K.publicKey }).rpc();
await c.until("d", async () => !(await c.base.getAccountInfo(c.pda.botlog(K.publicKey))).owner.equals(c.PROGRAM_ID), 90000);
await openTable(K, 0, 2, 0, true);
try { await onEr(K).methods.botChallenge(1).accountsPartial({ payer: K.publicKey, table: c.pda.table(K.publicKey), botlog: c.pda.botlog(K.publicKey), botPlayer: c.pda.botPlayer(), bot: c.pda.bot(), oracleQueue: c.VRF_QUEUE }).rpc(); }
catch (e) { console.log("ERR", Object.keys(e), String(e).slice(0,300), JSON.stringify(e.logs ?? e.transactionLogs ?? null)); }
