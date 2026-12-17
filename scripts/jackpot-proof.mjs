// The 5-win jackpot payout, under the crank settle rule. Prices are random, so the test makes the result certain with card rarity:
// the winner holds an Epic (or better) card, each of five challengers holds a lower card of the SAME token, and both call UP.
// Both sides then read the same end price from the same feed, so the rarity bonus decides unless the price drifted more than the
// bonus between the creator's start and the challenger's start (a second or less apart); if that happens the streak breaks and a new attempt starts.
// Usage: node --experimental-strip-types jackpot-proof.mjs
import assert from "node:assert/strict";
import { c, splitPot, USDT, BRONZE, onEr, player, table, house, wallets, fund, setup, packFor, openTable, challenge, scheduleSettle, wrapUp, log } from "./arena.mjs";

const LOSERS = 8;
const RARITY = ["Common", "Rare", "Epic", "Legendary"];

async function attempt(n) {
  log(`attempt ${n}`);
  const [w, ...ls] = wallets(1 + LOSERS);
  try {
    await fund([w, ...ls], 0.07);
    await Promise.all([w, ...ls].map((k, i) => setup(k, { currency: USDT, chips: i === 0 ? 1800 : 1400 })));
    log("  wallets ready");
    // The winner opens packs until it holds an Epic or better.
    let X = null, bonusRarity = 0;
    for (let i = 0; i < 14 && X === null; i++) {
      const { card } = await packFor(w, USDT);
      if (card.rarity >= 2) { X = card.token; bonusRarity = card.rarity; }
    }
    if (X === null) { log("  winner found no Epic in 14 packs: new attempt"); return false; }
    log(`  winner holds ${RARITY[bonusRarity]} token ${X}`);
    // Challengers open packs until they hold the same token at a lower rarity.
    const ready = [];
    await Promise.all(ls.map(async (l) => {
      for (let i = 0; i < 13; i++) {
        const p = await player(l);
        const idx = p.cards.slice(0, p.cardCount).findIndex((x) => x.token === X && x.rarity < bonusRarity);
        if (idx >= 0) { ready.push({ l, idx }); return; }
        await packFor(l, USDT);
      }
      const p = await player(l);
      const idx = p.cards.slice(0, p.cardCount).findIndex((x) => x.token === X && x.rarity < bonusRarity);
      if (idx >= 0) ready.push({ l, idx });
    }));
    log(`  ${ready.length} of ${LOSERS} challengers hold token ${X}`);
    if (ready.length < 5) { log("  not enough challengers: new attempt"); return false; }
    const wins = [];
    for (let i = 0; i < 5; i++) {
      const { l, idx } = ready[i];
      const jBefore = (await house()).jackpot[USDT].toNumber();
      const wBefore = await player(w);
      await openTable(l, USDT, BRONZE, idx, true);
      const wp = await player(w);
      const wIdx = wp.cards.slice(0, wp.cardCount).findIndex((x) => x.token === X && x.rarity === bonusRarity);
      await challenge(w, l, wIdx, true, X, X);
      let crank = "scheduled";
      try { await scheduleSettle(l, w); } catch (e) { crank = "schedule failed: " + e.message.slice(0, 60); }
      const t0 = Date.now();
      await c.until("battle settled", async () => (await table(l)).status.empty !== undefined, 150_000);
      const wAfter = await player(w), jAfter = (await house()).jackpot[USDT].toNumber();
      log(`  battle ${i + 1}/5 (crank ${crank}, ${Math.round((Date.now() - t0) / 1000)} s): streak ${wBefore.streak} -> ${wAfter.streak}, wins ${wAfter.wins}, jackpot ${jBefore} -> ${jAfter}`);
      wins.push({ streak: wAfter.streak, jBefore, jAfter, gain: wAfter.chips[USDT].toNumber() - wBefore.chips[USDT].toNumber() });
      if (wAfter.wins !== wBefore.wins + 1) { log("  streak broken (price drifted more than the bonus): new attempt"); return false; }
    }
    const last = wins[4], sp = splitPot(50);
    const expected = sp.payout + last.jBefore + sp.jackpot - 50;
    log(`  5th win: winner gained ${last.gain} chips (payout ${sp.payout} + jackpot ${last.jBefore} + this battle's cut ${sp.jackpot} - 50 stake = ${expected}); jackpot after ${last.jAfter}; streak ${last.streak}`);
    assert.equal(last.gain, expected, "jackpot payout amount");
    assert.equal(last.jAfter, 0, "jackpot emptied");
    assert.equal(last.streak, 0, "streak reset");
    assert.ok(wins.slice(0, 4).every((s, k) => s.streak === k + 1), "streak counted 1..4");
    log("JACKPOT: PASS");
    return true;
  } finally {
    for (const k of [w, ...ls]) await wrapUp(k).catch(() => {});
    log("  wrapped up");
  }
}

try {
  for (let n = 1; n <= 4; n++) if (await attempt(n)) process.exit(0);
  throw new Error("no attempt reached five wins");
} catch (e) { console.error("FAILED:", e); process.exitCode = 1; }
