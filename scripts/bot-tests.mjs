// Tests of the key-less Bot on devnet: normal battles, accounting, the jackpot exclusion, per-player limits, and timing tricks.
// Usage: node --experimental-strip-types bot-tests.mjs
import assert from "node:assert/strict";
import { c, splitPot, USDT, SOL, BRONZE, onBase, onEr, player, table, house, admin, wallets, fund, setup, packFor, openTable, scheduleSettle, wrapUp, log } from "./arena.mjs";
const SILVER = 1, GOLD = 2, STAKE = [50, 200, 1000];
const botPlayer = () => onEr(admin).account.player.fetch(c.pda.botPlayer());
const errText = (e) => { let j = ""; try { j = JSON.stringify(e, (k, v) => (typeof v === "bigint" ? String(v) : v)); } catch {} return [String(e?.message ?? ""), String(e?.msg ?? ""), String(e), e?.error?.errorMessage, e?.error?.errorCode?.code, (e?.logs ?? []).join(" "), (e?.transactionLogs ?? []).join(" "), j].join(" "); };
const mustFail = async (what, p, expect) => {
  try { await p; } catch (e) { const t = errText(e); assert.match(t, expect, `${what}: failed for another reason: ${t.slice(0, 200)}`); log(`  ok: ${what} refused (${expect})`); return; }
  assert.fail(`${what}: was accepted but must be refused`);
};

async function botlog(k) {
  await onBase(k).methods.initBotlog().accountsPartial({ owner: k.publicKey }).rpc();
  await onBase(k).methods.delegateBotlog().accountsPartial({ owner: k.publicKey }).rpc();
  const b = c.pda.botlog(k.publicKey);
  await c.until("botlog on the rollup", async () => !!(await c.er.getAccountInfo(b)) && !(await c.base.getAccountInfo(b)).owner.equals(c.PROGRAM_ID), 90_000);
}
const askBot = (k) => onEr(k).methods.botChallenge(Math.floor(Math.random() * 250)).accountsPartial({
  payer: k.publicKey, table: c.pda.table(k.publicKey), botlog: c.pda.botlog(k.publicKey),
  botPlayer: c.pda.botPlayer(), bot: c.pda.bot(), oracleQueue: c.VRF_QUEUE }).rpc();
const status = (t) => Object.keys(t.status)[0];

const stats = { battles: [], up: 0, down: 0 };
/** one battle against the Bot, checked against the rules */
async function fight(k, tier, card = 0, up = true, tag = "") {
  const h0 = await house(), p0 = await player(k), b0 = await botPlayer();
  await openTable(k, SOL, tier, card, up);
  const sig = await askBot(k);
  const pendingSeen = status(await table(k));
  const t = await c.until("Bot took the seat", async () => { const t = await table(k); return status(t) === "live" && t; }, 90_000);
  assert.equal(t.challenger.toBase58(), c.pda.bot().toBase58(), "challenger is the Bot");
  stats[t.upB ? "up" : "down"]++;
  try { await scheduleSettle(k, k); } catch (e) { log("  schedule failed", e.message.slice(0, 60)); }
  const t0 = Date.now();
  await c.until("settled", async () => status(await table(k)) === "empty", 150_000);
  const h1 = await house(), p1 = await player(k), b1 = await botPlayer();
  const dHuman = p1.chips[SOL].toNumber() - p0.chips[SOL].toNumber();
  const stake = STAKE[tier], { payout } = splitPot(stake);
  const outcome = dHuman === payout - stake ? "win" : dHuman === -stake ? "loss" : dHuman === 0 ? "refund" : "??";
  assert.notEqual(outcome, "??", "chip change matches a win, loss or refund");
  assert.deepEqual(h1.jackpot.map(String), h0.jackpot.map(String), "jackpot untouched by a Bot battle");
  assert.equal(p1.streak, p0.streak, "streak unchanged"); assert.equal(p1.wins, p0.wins, "wins unchanged"); assert.equal(p1.losses, p0.losses, "losses unchanged");
  const dBot = b1.chips[SOL].toNumber() - b0.chips[SOL].toNumber(), dFees = h1.fees[SOL].toNumber() - h0.fees[SOL].toNumber();
  if (stats.concurrent === 0) assert.equal(dHuman + dBot + dFees, 0, "chips are conserved (player + Bot + fees)");
  log(`  ${tag} battle: pending seen=${pendingSeen}, Bot called ${t.upB ? "UP" : "DOWN"} with token ${t.cardB.token} rarity ${t.cardB.rarity}, you called ${up ? "UP" : "DOWN"}: ${outcome} (${Math.round((Date.now() - t0) / 1000)} s)`);
  stats.battles.push({ outcome, botUp: t.upB, token: t.cardB.token, rarity: t.cardB.rarity, jackpotKept: true });
  return outcome;
}
stats.concurrent = 0;
const ready = async (k, chips, packs) => {
  await fund([k], 0.02 + chips / 10000 + 0.006 * (packs + 8));
  await setup(k, { chips });
  for (let i = 0; i < packs; i++) await packFor(k, SOL);
  await botlog(k);
};

try {
  const [A, B, C, D] = wallets(4);
  const bot0 = await botPlayer();
  log(`Bot before: ${bot0.chips[SOL]} chips, ${bot0.cardCount} cards`);

  // 1. Refusals (cheap, run first)
  log("1. refusals");
  await ready(C, 1700, 4);
  await openTable(C, SOL, GOLD, 0, true);
  await mustFail("Gold table", askBot(C), /BotStake|only plays Bronze and Silver/);
  await onEr(C).methods.closeTable().accountsPartial({ owner: C.publicKey, player: c.pda.player(C.publicKey), table: c.pda.table(C.publicKey) }).rpc();
  await mustFail("asking with no table open", askBot(C), /TableBusy|busy/);
  await mustFail("cancel with nothing pending", onEr(C).methods.botCancel().accountsPartial({ owner: C.publicKey }).rpc(), /NotPending|no Bot request/);
  await mustFail("calling the VRF callback directly",
    onEr(C).methods.botCallback(Array(32).fill(1)).accountsPartial({ table: c.pda.table(C.publicKey), botPlayer: c.pda.botPlayer(),
      feed0: c.feed(0), feed1: c.feed(1), feed2: c.feed(2), feed3: c.feed(3), feed4: c.feed(4), feed5: c.feed(5), feed6: c.feed(6), feed7: c.feed(7) }).rpc(), /./);

  // 2. Timing tricks around a real request, plus battles run in parallel with the limit tests below
  log("2. timing tricks");
  await openTable(C, SOL, BRONZE, 0, true);
  await askBot(C);
  await mustFail("closing the table after asking", onEr(C).methods.closeTable().accountsPartial({ owner: C.publicKey, player: c.pda.player(C.publicKey), table: c.pda.table(C.publicKey) }).rpc(), /TableBusy|busy/);
  await mustFail("asking twice", askBot(C), /TableBusy|busy/);
  await mustFail("leaving the floor mid-battle", onEr(C).methods.leaveFloor().accountsPartial({ owner: C.publicKey, player: c.pda.player(C.publicKey), table: c.pda.table(C.publicKey) }).rpc(), /./);
  await ready(D, 400, 0);
  await mustFail("another player challenging a Bot table", onEr(D).methods.challenge(0, true).accountsPartial({
    owner: D.publicKey, player: c.pda.player(D.publicKey), table: c.pda.table(C.publicKey), feedA: c.feed(2), feedB: c.feed(2) }).rpc(), /TableBusy|busy/);
  const t = await c.until("Bot took the seat", async () => { const t = await table(C); return status(t) === "live" && t; }, 90_000);
  await mustFail("cancelling a started battle", onEr(C).methods.botCancel().accountsPartial({ owner: C.publicKey }).rpc(), /NotPending|no Bot request/);
  await scheduleSettle(C, C).catch(() => {});
  await c.until("settled", async () => status(await table(C)) === "empty", 150_000);
  log("  battle with timing attempts finished");

  // 3. Limits: A fights Bronze until refused; B fights Silver until the 600-chip stake limit refuses (run in parallel)
  log("3. per-player limits");
  stats.concurrent = 2;
  await Promise.all([ready(A, 1000, 6), ready(B, 1100, 3)]);
  await Promise.all([
    (async () => {
      for (let i = 1; i <= 6; i++) await fight(A, BRONZE, 0, i % 2 === 0, `A${i}/6`);
      await openTable(A, SOL, BRONZE, 0, true);
      await mustFail("7th battle in 24 h", askBot(A), /BotLimit|limit for battles/);
      await onEr(A).methods.closeTable().accountsPartial({ owner: A.publicKey, player: c.pda.player(A.publicKey), table: c.pda.table(A.publicKey) }).rpc();
    })(),
    (async () => {
      for (let i = 1; i <= 3; i++) await fight(B, SILVER, 0, true, `B${i}/3`);
      await openTable(B, SOL, SILVER, 0, true);
      await mustFail("4th Silver battle (600-chip stake limit)", askBot(B), /BotLimit|limit for battles/);
      await onEr(B).methods.closeTable().accountsPartial({ owner: B.publicKey, player: c.pda.player(B.publicKey), table: c.pda.table(B.publicKey) }).rpc();
    })(),
  ]);

  const bot1 = await botPlayer(), h = await house();
  const n = stats.battles, up = n.filter((b) => b.botUp).length;
  log(`Bot after: ${bot1.chips[SOL]} chips, ${bot1.cardCount} cards`);
  log(`SUMMARY: ${n.length} Bot battles: player won ${n.filter((b) => b.outcome === "win").length}, lost ${n.filter((b) => b.outcome === "loss").length}, refunded ${n.filter((b) => b.outcome === "refund").length}; Bot called UP ${up}, DOWN ${n.length - up}; jackpot untouched in every battle; limits and timing tricks refused as expected`);
  log("BOT TESTS: PASS");
} catch (e) { console.error("FAILED:", e); process.exitCode = 1; }
