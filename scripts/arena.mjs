// Shared helpers for the battle tests: throwaway wallets, setup, tables, settling, price reads.
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import * as c from "./common.mjs";
import { score, priceMove, splitPot, RARITY_BONUS } from "../app/src/rules.ts";

export { c, score, priceMove, splitPot, RARITY_BONUS };
export const SOL = 0, USDT = 1, BRONZE = 0;
export const admin = c.admin();
const keyDir = `${homedir()}/.config/solana/e2e`; // outside the repo, so SOL can be recovered after a stop
mkdirSync(keyDir, { recursive: true, mode: 0o700 });

export const onBase = (k) => c.program(c.base, k);
export const onEr = (k) => c.program(c.er, k);
export const player = (k) => onEr(k).account.player.fetch(c.pda.player(k.publicKey));
export const table = (k) => onEr(k).account.table.fetch(c.pda.table(k.publicKey));
export const house = () => onEr(admin).account.house.fetch(c.pda.house());
export const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

export function wallets(n) {
  const ks = Array.from({ length: n }, () => c.Keypair.generate());
  for (const k of ks) writeFileSync(`${keyDir}/${k.publicKey}.json`, JSON.stringify([...k.secretKey]), { mode: 0o600 });
  return ks;
}

export async function fund(ks, sol) {
  for (let i = 0; i < ks.length; i += 8) {
    const tx = new c.Transaction();
    for (const k of ks.slice(i, i + 8))
      tx.add(c.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: k.publicKey, lamports: Math.round(sol * 1e9) }));
    await c.sendTx(c.base, tx, [admin]);
  }
}

/** join, buy chips, move the player and table onto the rollup */
export async function setup(k, { currency = SOL, chips = 300 } = {}) {
  const p = c.pda.player(k.publicKey), t = c.pda.table(k.publicKey);
  await onBase(k).methods.joinCasino().accountsPartial({ owner: k.publicKey }).rpc();
  if (currency === SOL) {
    await onBase(k).methods.buyChips(new c.BN(chips)).accountsPartial({ owner: k.publicKey, player: p }).rpc();
  } else {
    const config = await onBase(admin).account.config.fetch(c.pda.config());
    const accounts = { owner: k.publicKey, usdtMint: config.usdtMint, ownerUsdt: getAssociatedTokenAddressSync(config.usdtMint, k.publicKey) };
    await onBase(k).methods.usdtFaucet().accountsPartial(accounts).rpc();
    await onBase(k).methods.buyChipsUsdt(new c.BN(chips)).accountsPartial({ ...accounts, player: p }).rpc();
  }
  await onBase(k).methods.delegatePlayer().accountsPartial({ owner: k.publicKey, player: p }).rpc();
  await onBase(k).methods.delegateTable().accountsPartial({ owner: k.publicKey, table: t }).rpc();
  await c.until("accounts on the rollup", async () => (await c.er.getAccountInfo(p)) && (await c.er.getAccountInfo(t)), 90_000);
}

export async function packFor(k, currency = SOL, seed = Math.floor(Math.random() * 250), amount = 100) {
  const before = (await player(k)).cardCount;
  const sig = await onEr(k).methods.openPack(currency, seed, new c.BN(amount)).accountsPartial({
    payer: k.publicKey, player: c.pda.player(k.publicKey), house: c.pda.house(), oracleQueue: c.VRF_QUEUE,
  }).rpc();
  const p = await c.until("VRF callback", async () => { const p = await player(k); return !p.packPending && p; }, 90_000);
  return { sig, card: p.cards[p.cardCount - 1], count: p.cardCount, before };
}

export const openTable = (k, currency, tier, card, up) =>
  onEr(k).methods.openTable(currency, tier, card, up)
    .accountsPartial({ owner: k.publicKey, player: c.pda.player(k.publicKey), table: c.pda.table(k.publicKey) }).rpc();

export const challenge = (k, creator, card, up, tokenA, tokenB) =>
  onEr(k).methods.challenge(card, up).accountsPartial({
    owner: k.publicKey, player: c.pda.player(k.publicKey), table: c.pda.table(creator.publicKey),
    feedA: c.feed(tokenA), feedB: c.feed(tokenB),
  }).rpc();

/** Schedules MagicBlock's crank for a live battle. Separate from challenge on purpose, see schedule_settle in the program. */
export async function scheduleSettle(creator, payer) {
  const t = await table(creator);
  const seed = c.crankSeed(t.creator, c.endSlotOf(t.endsAt));
  return onEr(payer).methods.scheduleSettle().accountsPartial({
    payer: payer.publicKey, fuel: c.pda.fuel(), table: c.pda.table(creator.publicKey), playerA: c.pda.player(t.creator),
    playerB: c.pda.player(t.challenger), house: c.pda.house(), feedA: c.feed(t.cardA.token), feedB: c.feed(t.cardB.token),
    crank: c.crankPda(seed), vault: c.HYDRA_VAULT, magicProgram: c.MAGIC, hydraProgram: c.HYDRA,
  }).rpc();
}

export async function settle(creator, payer) {
  const t = await table(creator);
  return onEr(payer).methods.settle().accountsPartial({
    table: c.pda.table(creator.publicKey), playerA: c.pda.player(t.creator), playerB: c.pda.player(t.challenger),
    house: c.pda.house(), feedA: c.feed(t.cardA.token), feedB: c.feed(t.cardB.token),
  }).rpc();
}

/** the oracle price the program would read right now (i64 at byte 73, 1e-8 dollars) */
export async function price(token) {
  const info = await c.er.getAccountInfo(c.feed(token));
  return info.data.readBigInt64LE(73);
}

/** the table as plain numbers and BigInts */
export const view = (t) => ({
  creator: t.creator.toBase58(), challenger: t.challenger.toBase58(), stake: t.stake.toNumber(), currency: t.currency,
  cardA: { token: t.cardA.token, rarity: t.cardA.rarity }, cardB: { token: t.cardB.token, rarity: t.cardB.rarity },
  upA: t.upA, upB: t.upB, startA: BigInt(t.startA.toString()), startB: BigInt(t.startB.toString()), endSlot: c.endSlotOf(t.endsAt), endsAtRaw: t.endsAt.toString(),
});

/** both scores with the app's own maths, given the table view and the current oracle prices */
export async function scoresNow(v) {
  // One request for both feeds, so the two prices come from the same instant.
  const [fa, fb] = await c.er.getMultipleAccountsInfo([c.feed(v.cardA.token), c.feed(v.cardB.token)]);
  const [endA, endB] = [fa.data.readBigInt64LE(73), fb.data.readBigInt64LE(73)];
  return { endA, endB, a: score(v.startA, endA, v.upA, v.cardA.rarity), b: score(v.startB, endB, v.upB, v.cardB.rarity) };
}

export const waitUntil = (unixSeconds) => c.sleep(Math.max(0, unixSeconds * 1000 - Date.now()));

/** leave the floor, cash out both balances, send leftover SOL back to the admin wallet */
export async function wrapUp(k) {
  try {
    const p = c.pda.player(k.publicKey);
    await onEr(k).methods.leaveFloor().accountsPartial({ owner: k.publicKey, player: p, table: c.pda.table(k.publicKey) }).rpc();
    await c.until("back on devnet", async () => (await c.base.getAccountInfo(p)).owner.equals(c.PROGRAM_ID), 120_000);
    const pl = await onBase(k).account.player.fetch(p);
    const config = await onBase(admin).account.config.fetch(c.pda.config());
    if (pl.chips[USDT].toNumber() > 0)
      await onBase(k).methods.cashOutUsdt(pl.chips[USDT]).accountsPartial({
        owner: k.publicKey, usdtMint: config.usdtMint, ownerUsdt: getAssociatedTokenAddressSync(config.usdtMint, k.publicKey), player: p }).rpc();
    if (pl.chips[SOL].toNumber() > 0)
      await onBase(k).methods.cashOut(pl.chips[SOL]).accountsPartial({ owner: k.publicKey, player: p }).rpc();
    const lamports = (await c.base.getBalance(k.publicKey)) - 5000;
    await c.sendTx(c.base, new c.Transaction().add(c.SystemProgram.transfer({ fromPubkey: k.publicKey, toPubkey: admin.publicKey, lamports })), [k]);
    return "returned";
  } catch (e) { return `left as is (${String(e.message).split("\n")[0]})`; }
}
