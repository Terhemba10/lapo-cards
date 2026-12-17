// Takes the waiting table of a test player with a fresh throwaway wallet, then schedules the settle crank.
import { c, log, wallets, fund, setup, challenge, scheduleSettle, table, SOL } from "./arena.mjs";
const creator = new c.PublicKey(process.argv[2]);
const [k] = wallets(1);
await fund([k], 0.1);
await setup(k, { chips: 300 });
const t = await c.er.getAccountInfo(c.pda.table(creator)).then(() => onErTable(creator));
async function onErTable(owner) { const p = c.program(c.er, c.Keypair.generate()); return p.account.table.fetch(c.pda.table(owner)); }
log("table", Object.keys(t.status)[0], "token", t.cardA.token);
await challenge(k, { publicKey: creator }, 0, false, t.cardA.token, 2);
log("challenged");
try { await scheduleSettle({ publicKey: creator }, k); log("crank scheduled"); } catch (e) { log("schedule failed", e.message.slice(0, 120)); }
