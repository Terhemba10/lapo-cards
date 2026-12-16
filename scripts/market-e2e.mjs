// Card market tests on devnet: a seller and two buyers. Needs about 0.5 SOL from
// the admin wallet; unspent SOL and chips are sent back at the end.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import * as c from "./common.mjs";

const admin = c.admin();
const [ann, ben, cat] = [c.Keypair.generate(), c.Keypair.generate(), c.Keypair.generate()];
const keyDir = `${homedir()}/.config/solana/e2e`;
mkdirSync(keyDir, { recursive: true, mode: 0o700 });
for (const k of [ann, ben, cat])
  writeFileSync(`${keyDir}/${k.publicKey}.json`, JSON.stringify([...k.secretKey]), { mode: 0o600 });

const onBase = (k) => c.program(c.base, k);
const onEr = (k) => c.program(c.er, k);
const SOL = 0, USDT = 1;
const listingKey = (k, slot = 0) => c.PublicKey.findProgramAddressSync(
  [Buffer.from("listing"), k.publicKey.toBuffer(), Buffer.from([slot])], c.PROGRAM_ID)[0];
const own = (k) => ({ owner: k.publicKey, player: c.pda.player(k.publicKey) });
const player = (k) => onEr(k).account.player.fetch(c.pda.player(k.publicKey));
const house = () => onEr(admin).account.house.fetch(c.pda.house());

let passed = 0;
async function step(name, fn) {
  const sig = await fn();
  passed++;
  console.log(`ok  ${name}${typeof sig === "string" ? `  ${sig}` : ""}`);
}
const fails = (name, code, fn) => step(name, () => assert.rejects(fn, new RegExp(code)));

const list = (k, card, currency, price) =>
  onEr(k).methods.listCard(0, card, currency, new c.BN(price))
    .accountsPartial({ ...own(k), listing: listingKey(k) }).rpc();
const cancel = (k) => onEr(k).methods.cancelListing(0).accountsPartial({ ...own(k), listing: listingKey(k) }).rpc();
/** `seen` is what the buyer's screen showed: [price, currency, token, rarity]. */
const buy = (k, seller, [price, currency, token, rarity]) =>
  onEr(k).methods.buyCard(new c.BN(price), currency, token, rarity).accountsPartial({
    ...own(k), listing: listingKey(seller), sellerPlayer: c.pda.player(seller.publicKey), house: c.pda.house(),
  }).rpc();
const openPack = async (k, currency, seed) => {
  await onEr(k).methods.openPack(currency, seed).accountsPartial({
    payer: k.publicKey, player: c.pda.player(k.publicKey), house: c.pda.house(), oracleQueue: c.VRF_QUEUE,
  }).rpc();
  await c.until("VRF callback", async () => !(await player(k)).packPending);
};

await step("fund three wallets", () => {
  const tx = new c.Transaction();
  for (const [k, lamports] of [[ann, 100e6], [ben, 100e6], [cat, 300e6]])
    tx.add(c.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: k.publicKey, lamports }));
  return c.sendTx(c.base, tx, [admin]);
});

// ann sells; ben has 100 chips; cat has plenty.
for (const [name, k, chips] of [["ann", ann, 100], ["ben", ben, 100], ["cat", cat, 2000]]) {
  await step(`${name}: join, buy ${chips} chips, enter the floor`, async () => {
    await onBase(k).methods.joinCasino().accountsPartial({ owner: k.publicKey }).rpc();
    await onBase(k).methods.buyChips(new c.BN(chips)).accountsPartial(own(k)).rpc();
    await onBase(k).methods.createListing(0).accountsPartial({ owner: k.publicKey, listing: listingKey(k) }).rpc();
    await onBase(k).methods.delegateListing(0).accountsPartial({ owner: k.publicKey, listing: listingKey(k) }).rpc();
    await onBase(k).methods.delegatePlayer().accountsPartial(own(k)).rpc();
    await onBase(k).methods.delegateTable().accountsPartial({ owner: k.publicKey, table: c.pda.table(k.publicKey) }).rpc();
    await c.until("accounts on the rollup", async () =>
      (await c.er.getMultipleAccountsInfo([c.pda.player(k.publicKey), c.pda.table(k.publicKey), listingKey(k)])).every(Boolean));
  });
}

// Everyone starts with one common SOL card: token 2, rarity 0.
const SOL_CARD = [2, 0];
await fails("price below the minimum is rejected", "price must be between", () => list(ann, 0, SOL, 19));
await step("list a card", () => list(ann, 0, SOL, 80));
await fails("a listed card cannot be staked", "do not have that card", () =>
  onEr(ann).methods.openTable(SOL, 0, 0, true)
    .accountsPartial({ ...own(ann), table: c.pda.table(ann.publicKey) }).rpc());
// Anchor rejects the repeated player account before the OwnListing check is reached.
await fails("cannot buy your own card", "your own card|ConstraintDuplicateMutableAccount", () => buy(ann, ann, [80, SOL, ...SOL_CARD]));
await fails("cannot leave the floor with a card listed", "cancel your listings", () =>
  onEr(ann).methods.leaveFloor().accountsPartial({ ...own(ann), table: c.pda.table(ann.publicKey) }).rpc());
await step("cancel the listing", async () => {
  const sig = await cancel(ann);
  assert.equal((await player(ann)).cardCount, 1);
  return sig;
});
await fails("a cancelled listing cannot be bought", "not listed", () => buy(cat, ann, [80, SOL, ...SOL_CARD]));

await step("a staked card cannot be listed", async () => {
  await onEr(ann).methods.openTable(SOL, 0, 0, true).accountsPartial({ ...own(ann), table: c.pda.table(ann.publicKey) }).rpc();
  await assert.rejects(() => list(ann, 0, SOL, 80), /do not have that card/);
  await onEr(ann).methods.closeTable().accountsPartial({ ...own(ann), table: c.pda.table(ann.publicKey) }).rpc();
});

await step("relist at a higher price", () => list(ann, 0, SOL, 150));
await fails("buying at the old price pays nothing", "listing changed", () => buy(cat, ann, [80, SOL, ...SOL_CARD]));
await fails("buying with the other currency pays nothing", "listing changed", () => buy(cat, ann, [150, USDT, ...SOL_CARD]));
await fails("not enough chips", "not enough chips", () => buy(ben, ann, [150, SOL, ...SOL_CARD]));
await step("nothing moved after the failed purchases", async () => {
  assert.equal((await player(cat)).chips[SOL].toNumber(), 2000);
  assert.equal((await player(ben)).chips[SOL].toNumber(), 100);
});

await step("two buyers at once: exactly one gets the card", async () => {
  await cancel(ann);
  await list(ann, 0, SOL, 100);
  const jackpot = (await house()).jackpot[SOL].toNumber();
  const results = await Promise.allSettled([buy(ben, ann, [100, SOL, ...SOL_CARD]), buy(cat, ann, [100, SOL, ...SOL_CARD])]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(String(results.find((r) => r.status === "rejected").reason), /not listed/);
  const [a, b, d] = [await player(ann), await player(ben), await player(cat)];
  assert.equal(a.chips[SOL].toNumber(), 195, "seller gets price minus 5%");
  assert.equal(a.chips[USDT].toNumber(), 0, "balances never mix");
  assert.equal(a.cardCount + a.escrowed, 0);
  assert.equal(b.chips[SOL].toNumber() + d.chips[SOL].toNumber(), 2000, "one buyer paid 100");
  assert.equal(b.cardCount + d.cardCount, 3, "one card moved");
  assert.equal((await house()).jackpot[SOL].toNumber() - jackpot, 4, "80% of the fee");
  return results.find((r) => r.status === "fulfilled").value;
});

await step("fill a collection to 16 cards with packs", async () => {
  for (let i = (await player(cat)).cardCount; i < 16; i++) await openPack(cat, SOL, i);
  assert.equal((await player(cat)).cardCount, 16);
});
await step("seller opens a pack and lists the card", async () => {
  await openPack(ann, SOL, 99);
  return list(ann, 0, SOL, 20);
});
await fails("a full collection cannot buy", "collection is full", async () => {
  const l = await onEr(ann).account.listing.fetch(listingKey(ann));
  return buy(cat, ann, [20, SOL, l.card.token, l.card.rarity]);
});
await step("cancel", () => cancel(ann));

for (const [name, k] of [["ann", ann], ["ben", ben], ["cat", cat]]) {
  await step(`${name}: leave, cash out, return SOL`, async () => {
    const accounts = [c.pda.player(k.publicKey), c.pda.table(k.publicKey)];
    await onEr(k).methods.leaveFloor().accountsPartial({ ...own(k), table: accounts[1] }).rpc();
    await c.until("accounts back on devnet", async () =>
      (await c.base.getMultipleAccountsInfo(accounts)).every((a) => a.owner.equals(c.PROGRAM_ID)), 120_000);
    const p = await onBase(k).account.player.fetch(accounts[0]);
    if (p.chips[SOL].toNumber() > 0) await onBase(k).methods.cashOut(p.chips[SOL]).accountsPartial(own(k)).rpc();
    const lamports = (await c.base.getBalance(k.publicKey)) - 5000;
    return c.sendTx(c.base, new c.Transaction().add(
      c.SystemProgram.transfer({ fromPubkey: k.publicKey, toPubkey: admin.publicKey, lamports })), [k]);
  });
}

console.log(`\n${passed} checks passed`);
