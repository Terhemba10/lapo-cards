// End-to-end test on devnet with two throwaway wallets. Needs about 0.3 SOL from
// the admin wallet; most of it is sent back at the end.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import * as c from "./common.mjs";

const admin = c.admin();
const [alice, bob] = [c.Keypair.generate(), c.Keypair.generate()];
// Kept outside the repo so SOL can be recovered if a run stops half way.
const keyDir = `${homedir()}/.config/solana/e2e`;
mkdirSync(keyDir, { recursive: true, mode: 0o700 });
for (const k of [alice, bob])
  writeFileSync(`${keyDir}/${k.publicKey}.json`, JSON.stringify([...k.secretKey]), { mode: 0o600 });
const onBase = (k) => c.program(c.base, k);
const onEr = (k) => c.program(c.er, k);
const SOL = 0, USDT = 1, BRONZE = 0, SOL_TOKEN = 2;

let passed = 0;
async function step(name, fn) {
  const sig = await fn();
  passed++;
  console.log(`ok  ${name}${typeof sig === "string" ? `  ${sig}` : ""}`);
}
const fails = (name, code, fn) =>
  step(name, async () => {
    await assert.rejects(fn, new RegExp(code));
  });
const send = (_label, builder) => builder.rpc();

const player = (k) => onEr(k).account.player.fetch(c.pda.player(k.publicKey));
const table = (k) => onEr(k).account.table.fetch(c.pda.table(k.publicKey));
const house = () => onEr(admin).account.house.fetch(c.pda.house());

const openTable = (k, card, up, currency = SOL) =>
  send("open_table", onEr(k).methods.openTable(currency, BRONZE, card, up)
    .accountsPartial({ owner: k.publicKey, player: c.pda.player(k.publicKey), table: c.pda.table(k.publicKey) }), c.er);

const challengeBuilder = (k, creator, card, up, feedA, feedB) =>
  onEr(k).methods.challenge(card, up).accountsPartial({
    owner: k.publicKey, player: c.pda.player(k.publicKey),
    table: c.pda.table(creator.publicKey), feedA, feedB,
  });

const settleBuilder = async (creator, payer) => {
  const t = await table(creator);
  return onEr(payer).methods.settle().accountsPartial({
    table: c.pda.table(creator.publicKey),
    playerA: c.pda.player(t.creator),
    playerB: c.pda.player(t.challenger),
    house: c.pda.house(),
    feedA: c.feed(t.cardA.token),
    feedB: c.feed(t.cardB.token),
  });
};

const waitForEnd = async (creator, extraSeconds = 1) => {
  const t = await table(creator);
  await c.sleep(Math.max(0, (t.endsAt.toNumber() + extraSeconds) * 1000 - Date.now()));
};

await step("fund two wallets", async () => {
  const tx = new c.Transaction();
  for (const k of [alice, bob])
    tx.add(c.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: k.publicKey, lamports: 150_000_000 }));
  return c.sendTx(c.base, tx, [admin]);
});

const config = await onBase(admin).account.config.fetch(c.pda.config());
const usdtAccounts = (k) => ({
  owner: k.publicKey,
  usdtMint: config.usdtMint,
  ownerUsdt: getAssociatedTokenAddressSync(config.usdtMint, k.publicKey),
});

// The base layer holds old copies of the price feeds, so a battle there must fail.
async function stalePriceCheck() {
  const base = (k) => ({ owner: k.publicKey, player: c.pda.player(k.publicKey), table: c.pda.table(k.publicKey) });
  await send("open_table", onBase(alice).methods.openTable(SOL, BRONZE, 0, true).accountsPartial(base(alice)));
  await fails("stale or missing price is rejected", "StalePrice|price is stale|BadFeed|wrong price feed", () =>
    onBase(bob).methods.challenge(0, false).accountsPartial({
      owner: bob.publicKey, player: c.pda.player(bob.publicKey), table: c.pda.table(alice.publicKey),
      feedA: c.feed(SOL_TOKEN), feedB: c.feed(SOL_TOKEN),
    }).rpc());
  await step("close the waiting table", () =>
    send("close_table", onBase(alice).methods.closeTable().accountsPartial(base(alice))));
}

for (const [name, k] of [["alice", alice], ["bob", bob]]) {
  await step(`${name}: join`, () => send("join", onBase(k).methods.joinCasino().accountsPartial({ owner: k.publicKey }), c.base));
  await step(`${name}: buy 500 SOL chips`, () =>
    send("buy", onBase(k).methods.buyChips(new c.BN(500)).accountsPartial({ owner: k.publicKey, player: c.pda.player(k.publicKey) }), c.base));
  await step(`${name}: test USDT faucet`, () =>
    send("faucet", onBase(k).methods.usdtFaucet().accountsPartial(usdtAccounts(k)), c.base));
  await step(`${name}: buy 500 USDT chips`, () =>
    send("buyUsdt", onBase(k).methods.buyChipsUsdt(new c.BN(500)).accountsPartial({ ...usdtAccounts(k), player: c.pda.player(k.publicKey) }), c.base));
}

await stalePriceCheck();

for (const [name, k] of [["alice", alice], ["bob", bob]]) {
  await step(`${name}: delegate player and table`, async () => {
    const p = c.pda.player(k.publicKey), t = c.pda.table(k.publicKey);
    await send("delegatePlayer", onBase(k).methods.delegatePlayer().accountsPartial({ owner: k.publicKey, player: p }), c.base);
    const sig = await send("delegateTable", onBase(k).methods.delegateTable().accountsPartial({ owner: k.publicKey, table: t }), c.base);
    await c.until("accounts on the rollup", async () => (await c.er.getAccountInfo(p)) && (await c.er.getAccountInfo(t)));
    return sig;
  });
}

/** Draws one card through VRF and returns the request signature. */
async function openPack(k, seed) {
  const before = (await player(k)).cardCount;
  const sig = await send("openPack", onEr(k).methods.openPack(SOL, seed).accountsPartial({
    payer: k.publicKey, player: c.pda.player(k.publicKey), house: c.pda.house(), oracleQueue: c.VRF_QUEUE,
  }), c.er);
  const p = await c.until("VRF callback", async () => {
    const p = await player(k);
    return !p.packPending && p;
  });
  assert.equal(p.cardCount, before + 1);
  const card = p.cards[p.cardCount - 1];
  assert.ok(card.token < 8 && card.rarity < 4);
  return sig;
}

await step("open a pack with VRF", () => openPack(alice, 7));

// Both players use their starter card (common SOL), which is always card 0 or 1.
const starter = async (k) => {
  const p = await player(k);
  return p.cards.slice(0, p.cardCount).findIndex((x) => x.token === SOL_TOKEN && x.rarity === 0);
};

await step("open a table", async () => openTable(alice, await starter(alice), true));
await fails("cannot challenge your own table", "OwnTable|you cannot challenge", () =>
  challengeBuilder(alice, alice, 0, false, c.feed(SOL_TOKEN), c.feed(0)).rpc());
await fails("wrong price feed is rejected", "BadFeed|wrong price feed", async () =>
  challengeBuilder(bob, alice, await starter(bob), false, c.feed(0), c.feed(SOL_TOKEN)).rpc());

await step("challenge (same token, same call)", async () =>
  send("challenge", challengeBuilder(bob, alice, await starter(bob), true, c.feed(SOL_TOKEN), c.feed(SOL_TOKEN)), c.er));
await fails("cannot settle early", "TooEarly|still running", async () => (await settleBuilder(alice, bob)).rpc());
await step("settle a draw: stakes and cards returned", async () => {
  const before = [(await player(alice)).chips[SOL], (await player(bob)).chips[SOL]];
  await waitForEnd(alice);
  const sig = await send("settle", await settleBuilder(alice, bob), c.er);
  for (const [i, k] of [alice, bob].entries()) {
    const p = await player(k);
    assert.equal(p.chips[SOL].toNumber(), before[i].toNumber() + 50);
    assert.equal(p.escrowed, 0);
    assert.equal(p.wins + p.losses, 0);
  }
  return sig;
});

await step("battle with a winner (opposite calls)", async () => {
  await openTable(alice, await starter(alice), true, USDT);
  await send("challenge", challengeBuilder(bob, alice, await starter(bob), false, c.feed(SOL_TOKEN), c.feed(SOL_TOKEN)), c.er);
  const count = async () => (await player(alice)).cardCount + (await player(bob)).cardCount;
  const cards = (await count()) + 2;
  const jackpot = (await house()).jackpot[USDT].toNumber();
  await waitForEnd(alice);
  const sig = await send("settle", await settleBuilder(alice, alice), c.er);
  const [a, b] = [await player(alice), await player(bob)];
  assert.equal(await count(), cards, "no card is lost");
  const total = a.chips[USDT].toNumber() + b.chips[USDT].toNumber();
  if (a.wins + b.wins === 1) assert.equal(total, 1000 - 5, "5 chips of rake");
  else assert.equal(total, 1000, "price did not move: draw");
  assert.ok((await house()).jackpot[USDT].toNumber() >= jackpot);
  return sig;
});

// The loser of a battle may have no card left.
for (const [name, k] of [["alice", alice], ["bob", bob]])
  if ((await player(k)).cardCount === 0)
    await step(`${name}: out of cards, opens a pack`, () => openPack(k, 9));

await step("late settlement refunds both (waits 76 s)", async () => {
  const before = [(await player(alice)).chips[SOL].toNumber(), (await player(bob)).chips[SOL].toNumber()];
  await openTable(alice, 0, true);
  await send("challenge", challengeBuilder(bob, alice, 0, false,
    c.feed((await table(alice)).cardA.token), c.feed((await player(bob)).cards[0].token)), c.er);
  await waitForEnd(alice, 17);
  const sig = await send("settle", await settleBuilder(alice, bob), c.er);
  assert.equal((await player(alice)).chips[SOL].toNumber(), before[0]);
  assert.equal((await player(bob)).chips[SOL].toNumber(), before[1]);
  return sig;
});

await fails("only the admin can delegate the house", "NotAdmin|admin only", () =>
  onBase(alice).methods.delegateHouse().accountsPartial({ payer: alice.publicKey }).rpc());

for (const [name, k] of [["alice", alice], ["bob", bob]]) {
  await step(`${name}: leave the floor`, async () => {
    const p = c.pda.player(k.publicKey);
    const sig = await send("leave", onEr(k).methods.leaveFloor().accountsPartial({
      owner: k.publicKey, player: p, table: c.pda.table(k.publicKey),
    }), c.er);
    await c.until("accounts back on devnet", async () =>
      (await c.base.getAccountInfo(p)).owner.equals(c.PROGRAM_ID), 120_000);
    return sig;
  });
  await step(`${name}: cash out SOL and USDT`, async () => {
    const p = await onBase(k).account.player.fetch(c.pda.player(k.publicKey));
    await send("cashOutUsdt", onBase(k).methods.cashOutUsdt(p.chips[USDT]).accountsPartial({ ...usdtAccounts(k), player: c.pda.player(k.publicKey) }), c.base);
    return send("cashOut", onBase(k).methods.cashOut(p.chips[SOL]).accountsPartial({ owner: k.publicKey, player: c.pda.player(k.publicKey) }), c.base);
  });
  await step(`${name}: return leftover SOL`, async () => {
    const lamports = (await c.base.getBalance(k.publicKey)) - 5000;
    return c.sendTx(c.base, new c.Transaction().add(
      c.SystemProgram.transfer({ fromPubkey: k.publicKey, toPubkey: admin.publicKey, lamports })), [k]);
  });
}

console.log(`\n${passed} checks passed`);
