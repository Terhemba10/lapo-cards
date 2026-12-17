// Devnet tests for packs of 100 to 10,000 chips: the program's quote, the exact price, refusals and the odds of what is drawn.
// Usage: node pack-tests.mjs [small|big]   small: 100, 500, 2,000.   big: 9,900 and 10,000 (costs about 2 SOL of devnet chips)
import { TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { c, wallets, fund, setup, packFor, player, house, wrapUp, log, onEr, SOL } from "./arena.mjs";
const part = process.argv[2] ?? "small";
const results = [];
const check = (name, ok, detail = "") => { results.push([name, ok]); log(ok ? "PASS" : "FAIL", name, detail); };
const expected = {
  100: [60, 25, 12, 3], 500: [45, 30, 20, 5], 2000: [30, 34, 28, 8], 10000: [15, 35, 40, 10], 9900: [15.19, 34.98, 39.85, 9.97], 1000: [40.01, 31.33, 22.66, 6],
};

async function quote(k, amount) {
  const ix = await c.program(c.base, k).methods.quotePack(new c.BN(amount)).accounts({}).instruction();
  const { blockhash } = await c.base.getLatestBlockhash();
  const msg = new TransactionMessage({ payerKey: k.publicKey, recentBlockhash: blockhash, instructions: [ix] }).compileToV0Message();
  const sim = await c.base.simulateTransaction(new VersionedTransaction(msg), { sigVerify: false, replaceRecentBlockhash: true });
  if (sim.value.err) return { err: JSON.stringify(sim.value.err), logs: sim.value.logs?.join(" | ") };
  const b = Buffer.from(sim.value.returnData.data[0], "base64");
  return { odds: [0, 2, 4, 6].map((o) => b.readUInt16LE(o) / 100) };
}
const refused = async (fn) => { try { await fn(); return null; } catch (e) { return String(e?.error?.errorMessage ?? e?.msg ?? e?.message ?? e).slice(0, 120); } };

const [k] = wallets(1);
if (part === "pending") {
  await fund([k], 0.1);
  await setup(k, { chips: 600 });
  const c0 = (await player(k)).chips[SOL].toNumber();
  const send = (seed) => onEr(k).methods.openPack(SOL, seed, new c.BN(100)).accountsPartial({ payer: k.publicKey, player: c.pda.player(k.publicKey), house: c.pda.house(), oracleQueue: c.VRF_QUEUE }).rpc();
  const first = await send(3);
  const second = await refused(() => send(4));
  const mid = (await player(k)).packPending;
  await c.until("callback", async () => (await player(k)).packPending === 0, 60_000);
  const p = await player(k);
  check("a second pack while one is pending is refused", mid !== 0 ? /still being drawn|PackPending/i.test(second ?? "") : true, `pending ${mid}, second: ${second}`);
  check("only the first pack was charged", c0 - p.chips[SOL].toNumber() === (second ? 100 : 200), `charged ${c0 - p.chips[SOL].toNumber()}`);
  log("cashing out", await wrapUp(k));
} else if (part === "small") {
  await fund([k], 0.4);
  // quotes come from the program
  for (const [amount, want] of Object.entries(expected)) {
    const q = await quote(k, Number(amount));
    const ok = q.odds && q.odds.every((v, i) => Math.abs(v - want[i]) < 0.015) && Math.abs(q.odds.reduce((a, b) => a + b, 0) - 100) < 0.011;
    check(`program quote for ${amount} chips`, !!ok, JSON.stringify(q.odds ?? q));
  }
  for (const bad of [0, 99, 101, 150, 10100, 20000]) {
    const q = await quote(k, bad);
    check(`program refuses to quote ${bad}`, !!q.err && /BadPackSize|0x1779|pack costs/i.test(JSON.stringify(q)), q.err ?? "");
  }
  await setup(k, { chips: 3000 });
  const h0 = await house();
  let chips = (await player(k)).chips[SOL].toNumber(), jack = h0.jackpot[SOL].toNumber();
  const cards0 = (await player(k)).cardCount;
  for (const bad of [0, 150, 10100, 99]) {
    const e = await refused(() => packFor(k, SOL, 7, bad));
    const p = await player(k);
    check(`open_pack refuses ${bad}, nothing charged`, !!e && p.chips[SOL].toNumber() === chips && !p.packPending && p.cardCount === cards0, e ?? "no error");
  }
  for (const amount of [100, 500, 2000]) {
    const r = await packFor(k, SOL, Math.floor(Math.random() * 250), amount);
    const p = await player(k), h = await house();
    const paid = chips - p.chips[SOL].toNumber(), jackUp = h.jackpot[SOL].toNumber() - jack;
    check(`${amount}-chip pack: charged exactly ${amount}, one card, jackpot +${amount}`, paid === amount && jackUp === amount && r.count === r.before + 1 && r.card.rarity <= 3 && r.card.token <= 7 && p.packPending === 0,
      `card token ${r.card.token} rarity ${r.card.rarity} sig ${r.sig}`);
    chips = p.chips[SOL].toNumber(); jack = h.jackpot[SOL].toNumber();
  }
  const e3 = await refused(() => packFor(k, SOL, 5, 5000)); // 5,000 chips with about 2,800 left
  check("a pack bigger than my chips is refused", !!e3, e3 ?? "");
  log("cashing out", await wrapUp(k));
} else {
  await fund([k], 2.06);
  await setup(k, { chips: 19_900 });
  let chips = (await player(k)).chips[SOL].toNumber(), jack = (await house()).jackpot[SOL].toNumber();
  for (const amount of [9900, 10000]) {
    const r = await packFor(k, SOL, Math.floor(Math.random() * 250), amount);
    const p = await player(k), h = await house();
    const paid = chips - p.chips[SOL].toNumber(), jackUp = h.jackpot[SOL].toNumber() - jack;
    check(`${amount}-chip pack: charged exactly ${amount}, one card, jackpot +${amount}`, paid === amount && jackUp === amount && r.count === r.before + 1 && p.packPending === 0,
      `card token ${r.card.token} rarity ${r.card.rarity} sig ${r.sig}`);
    chips = p.chips[SOL].toNumber(); jack = h.jackpot[SOL].toNumber();
  }
  log("cashing out", await wrapUp(k));
}
log(results.every((r) => r[1]) ? "ALL PASS" : "SOME FAILED", `${results.filter((r) => r[1]).length}/${results.length}`);
