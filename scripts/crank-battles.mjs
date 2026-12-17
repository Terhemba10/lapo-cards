// Runs real battles on devnet with throwaway wallets and reports how each one was settled.
// Usage: node crank-battles.mjs <pairs> <rounds> [crank|manual|idle]
//   crank   the challenger schedules the crank right after challenging (the normal game)
//   manual  no crank: both players spam settle from the end slot (the fallback)
//   idle    no crank and nobody settles inside the window: the next caller must refund both
import { c, log, wallets, fund, setup, packFor, openTable, challenge, scheduleSettle, settle, player, table, wrapUp, SOL, BRONZE, admin } from "./arena.mjs";
const PAIRS = Number(process.argv[2] ?? 4), ROUNDS = Number(process.argv[3] ?? 6), MODE = process.argv[4] ?? "crank";
const ks = wallets(PAIRS * 2);
const results = [];
const isEmpty = (t) => t.status.empty !== undefined;
const short = (s) => s.slice(0, 12) + "…";

log(`mode ${MODE}: ${PAIRS} pairs, ${ROUNDS} rounds, ${ks.length} wallets`);
try {
  await fund(ks, 0.13);
  await Promise.all(ks.map((k) => setup(k, { chips: 800 })));
  log("wallets set up; opening packs");
  await Promise.all(ks.map(async (k) => { for (let i = 0; i < 3; i++) await packFor(k); }));
  log("packs opened");

  for (let round = 1; round <= ROUNDS; round++) {
    await Promise.all(Array.from({ length: PAIRS }, async (_, i) => {
      const A = ks[2 * i], B = ks[2 * i + 1];
      const [pa, pb] = [await player(A), await player(B)];
      if (pa.cardCount < 1 || pb.cardCount < 1) return log(`round ${round} pair ${i}: skipped, a player has no card left`);
      const ia = Math.floor(Math.random() * pa.cardCount), ib = Math.floor(Math.random() * pb.cardCount);
      const upA = Math.random() < 0.5, upB = Math.random() < 0.5;
      await openTable(A, SOL, BRONZE, ia, upA);
      await challenge(B, A, ib, upB, pa.cards[ia].token, pb.cards[ib].token);
      const tChallenged = Date.now();
      let scheduleNote = "none";
      if (MODE === "crank") {
        try { await scheduleSettle(A, B); scheduleNote = `scheduled ${Date.now() - tChallenged} ms after the challenge`; }
        catch (e) { scheduleNote = "SCHEDULE FAILED: " + String(e.message).split("\n").slice(0, 3).join(" | ").slice(0, 200); }
      }
      let t = await table(A);
      const end = c.endSlotOf(t.endsAt), nowSlot = await c.er.getSlot();
      const before = [await player(A), await player(B)];
      let how = "crank", manualErr = "";
      const deadline = Date.now() + 120_000;
      if (MODE === "manual") {
        how = "manual";
        // wait to about 4 slots before the end, then spam settle until it works
        while ((await c.er.getSlot()) < end - 6) await c.sleep(50);
        while (Date.now() < deadline) {
          try { await settle(A, B); break; } catch (e) { manualErr = String(e.message).split("\n")[0].slice(0, 90); await c.sleep(20); }
          t = await table(A); if (isEmpty(t)) break;
        }
      } else if (MODE === "idle") {
        how = "refund by caller after the window";
        while ((await c.er.getSlot()) < end + 40) await c.sleep(100);
        await settle(A, B);
      } else {
        while (Date.now() < deadline) { t = await table(A); if (isEmpty(t)) break; await c.sleep(50); }
      }
      t = await table(A);
      if (!isEmpty(t)) { results.push({ round, pair: i, note: "NOT SETTLED in 120 s", scheduleNote }); return log(`round ${round} pair ${i}: NOT SETTLED. ${scheduleNote}`); }
      const sigs = await c.er.getSignaturesForAddress(c.pda.table(A.publicKey), { limit: 5 });
      let settleSlot = null, kind = "?", sig = "";
      for (const s of sigs) {
        const tx = await c.er.getTransaction(s.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
        const logs = tx?.meta?.logMessages?.join("\n") ?? "";
        if (tx && !tx.meta.err && /Instruction: (Crank)?Settle/.test(logs)) { settleSlot = tx.slot; kind = /CrankSettle/.test(logs) ? "crank" : "settle call"; sig = s.signature; break; }
      }
      const after = [await player(A), await player(B)];
      const wins = (after[0].wins - before[0].wins) + (after[1].wins - before[1].wins);
      const outcome = wins === 0 ? "refund or draw" : after[0].wins > before[0].wins ? "creator won" : "challenger won";
      const delay = settleSlot == null ? NaN : settleSlot - end;
      results.push({ round, pair: i, kind, delay, outcome, end, settleSlot, sig, scheduleNote, how });
      log(`round ${round} pair ${i}: ${outcome}; settled by ${kind} in slot ${settleSlot} = end slot ${delay >= 0 ? "+" : ""}${delay} (~${(delay * 10).toFixed(0)} ms); ${scheduleNote}${manualErr && MODE === "manual" ? "; last manual error: " + manualErr : ""}  tx ${short(sig)}`);
    }));
  }
} finally {
  const done = results.filter((r) => r.kind);
  const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
  const ds = done.map((r) => r.delay).filter((x) => !Number.isNaN(x));
  log(`SUMMARY mode ${MODE}: ${results.length} battles, ${done.length} settled on chain, ${results.length - done.length} not settled`);
  log(`  by crank ${done.filter((r) => r.kind === "crank").length}, by a settle call ${done.filter((r) => r.kind === "settle call").length}`);
  log(`  outcomes: creator won ${done.filter((r) => r.outcome === "creator won").length}, challenger won ${done.filter((r) => r.outcome === "challenger won").length}, refund or draw ${done.filter((r) => r.outcome === "refund or draw").length}`);
  if (ds.length) log(`  slots after the end slot: min ${Math.min(...ds)} p50 ${q(ds, .5)} p90 ${q(ds, .9)} max ${Math.max(...ds)}  (about ${(Math.min(...ds) * 10)} to ${(Math.max(...ds) * 10)} ms)`);
  log("  signatures: " + done.map((r) => r.sig).join(" "));
  for (const k of ks) log("wrap up", short(k.publicKey.toBase58()), await wrapUp(k));
}
