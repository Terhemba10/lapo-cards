// Two real-devnet checks:
//  A) four battles between pack cards (mixed tokens and rarities): the app's score maths must pick the same winner as the program.
//  B) the 5-win jackpot payout: one player beats five challengers in a row on the test-USDT table.
// Usage: node --experimental-strip-types battle-proof.mjs [A|B|AB]
import assert from "node:assert/strict";
import { c, score, priceMove, splitPot, SOL, USDT, BRONZE, admin, onEr, player, table, house, wallets, fund, setup, packFor,
  openTable, challenge, settle, view, scoresNow, price, waitUntil, wrapUp, log } from "./arena.mjs";

const phases = process.argv[2] ?? "AB";
const results = [];
const bpOf = (n) => (Number(n) / 1e4).toFixed(3);

async function phaseA() {
  log("A: setting up 8 players (join, 300 SOL chips, rollup, one pack each)");
  const ks = wallets(8);
  await fund(ks, 0.06);
  await Promise.all(ks.map((k) => setup(k, { currency: SOL, chips: 300 })));
  const packs = await Promise.all(ks.map((k) => packFor(k)));
  packs.forEach((p, i) => log(`  player ${i} pack card: token ${p.card.token} rarity ${p.card.rarity}`));
  const pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
  await Promise.all(pairs.map(async ([i, j], n) => {
    const [a, b] = [ks[i], ks[j]];
    // card index: the pack card is the last one
    const ca = packs[i].count - 1, cb = packs[j].count - 1;
    const upA = n % 2 === 0, upB = n < 2;
    await openTable(a, SOL, BRONZE, ca, upA);
    await challenge(b, a, cb, upB, packs[i].card.token, packs[j].card.token);
    const v = view(await table(a));
    const before = [(await player(a)).wins, (await player(b)).wins];
    await waitUntil(v.endsAt + 1);
    const pre = await scoresNow(v);
    const sig = await settle(a, a);
    const post = await scoresNow(v);
    const [pa, pb] = [await player(a), await player(b)];
    const actual = pa.wins > before[0] ? "A" : pb.wins > before[1] ? "B" : "draw";
    const verdict = (s) => (s.a > s.b ? "A" : s.a < s.b ? "B" : "draw");
    const predicted = [verdict(pre), verdict(post)];
    const same = predicted[0] === predicted[1];
    results.push({ n, sig, actual, predicted, agree: same ? predicted[0] === actual : null });
    log(`  battle ${n}: A ${["BTC","ETH","SOL","BONK","DOGE","WIF","PEPE","JUP"][v.cardA.token]} r${v.cardA.rarity} ${v.upA ? "up" : "down"} start ${v.startA} | B ${["BTC","ETH","SOL","BONK","DOGE","WIF","PEPE","JUP"][v.cardB.token]} r${v.cardB.rarity} ${v.upB ? "up" : "down"} start ${v.startB}`);
    log(`    app scores just before settle  A ${bpOf(pre.a)} bp  B ${bpOf(pre.b)} bp   just after A ${bpOf(post.a)} bp B ${bpOf(post.b)} bp`);
    log(`    program result: ${actual}   app prediction: ${predicted.join(" / ")}   ${same ? (predicted[0] === actual ? "AGREE" : "DISAGREE") : "price moved across settle: not decisive"}  settle ${sig}`);
  }));
  const decisive = results.filter((r) => r.agree !== null);
  log(`A: ${decisive.filter((r) => r.agree).length} of ${decisive.length} decisive battles agree (${results.length - decisive.length} not decisive)`);
  assert.ok(decisive.every((r) => r.agree), "the app's score maths disagreed with the program");
  for (const k of ks) log("  wrap up", k.publicKey.toBase58().slice(0, 6), await wrapUp(k));
}

async function attemptB(attempt) {
  log(`B (attempt ${attempt}): jackpot payout test on the test-USDT table`);
  const [w, ...ls] = wallets(6);
  try {
    await fund([w, ...ls], 0.06);
    await Promise.all([w, ...ls].map((k) => setup(k, { currency: USDT, chips: 300 })));
    const starter = async (k) => {
      const p = await player(k);
      return p.cards.slice(0, p.cardCount).findIndex((x) => x.token === 2 && x.rarity === 0);
    };
    log(`  USDT jackpot before: ${(await house()).jackpot[USDT].toNumber()} chips`);
    const wins = [];
    for (let i = 0; i < 5; i++) {
      const l = ls[i];
      const jBefore = (await house()).jackpot[USDT].toNumber();
      const wBefore = await player(w);
      // The challenger chooses when to challenge. The challenger (the winner-to-be) calls UP and the creator calls DOWN;
      // the winner waits until SOL is at least 4 bp above the creator's start price, which gives a cushion for the whole minute.
      await openTable(l, USDT, BRONZE, await starter(l), false);
      const startA = view(await table(l)).startA;
      let waited = 0;
      while (waited < 40_000 && (await price(2)) * 10_000n < startA * 10_004n) { await c.sleep(300); waited += 300; }
      await challenge(w, l, await starter(w), true, 2, 2);
      const v = view(await table(l));
      await waitUntil(v.endsAt);
      // The program reads the price at settle time, within 15 s after the timer. Settle as soon as the app's maths says the winner is ahead.
      let sig = null;
      while (Date.now() / 1000 < v.endsAt + 13.5) {
        const s = await scoresNow(v);
        if (s.b - s.a > 5_000n) { sig = await settle(l, w); break; }
        await c.sleep(200);
      }
      const favourable = !!sig;
      if (!sig) sig = await settle(l, w);
      const wAfter = await player(w), jAfter = (await house()).jackpot[USDT].toNumber();
      log(`  battle ${i + 1}/5 (cushion ${(Number(v.startB - v.startA) * 1e4 / Number(v.startA)).toFixed(1)} bp${favourable ? "" : ", no favourable price in the window"}): streak ${wBefore.streak} -> ${wAfter.streak}, wins ${wAfter.wins}, jackpot ${jBefore} -> ${jAfter}  settle ${sig}`);
      wins.push({ i: i + 1, sig, streak: wAfter.streak, jBefore, jAfter, gain: wAfter.chips[USDT].toNumber() - wBefore.chips[USDT].toNumber() });
      if (wAfter.wins !== wBefore.wins + 1) { log("  streak broken: starting a new attempt"); return false; }
    }
    const last = wins[4], sp = splitPot(50);
    // The gain is measured after the 50-chip stake left the winner's balance at the challenge.
    const expected = sp.payout + last.jBefore + sp.jackpot - 50;
    log(`  5th win: winner chips gained ${last.gain} (pot payout ${sp.payout} + jackpot ${last.jBefore} + this battle's cut ${sp.jackpot} - 50 stake = ${expected}); jackpot after ${last.jAfter}; streak reset to ${last.streak}`);
    assert.equal(last.gain, expected, "jackpot payout amount");
    assert.equal(last.jAfter, 0, "jackpot emptied");
    assert.equal(last.streak, 0, "streak reset");
    assert.ok(wins.slice(0, 4).every((s, n) => s.streak === n + 1), "streak counted 1..4");
    log("B: PASS");
    return true;
  } finally {
    for (const k of [w, ...ls]) log("  wrap up", k.publicKey.toBase58().slice(0, 6), await wrapUp(k));
  }
}
async function phaseB() {
  for (let attempt = 1; attempt <= 8; attempt++) if (await attemptB(attempt)) return;
  throw new Error("jackpot test did not reach 5 wins in 8 attempts");
}

try {
  if (phases.includes("A")) await phaseA();
  if (phases.includes("B")) await phaseB();
  log("DONE");
} catch (e) {
  console.error("FAILED:", e);
  process.exitCode = 1;
}
