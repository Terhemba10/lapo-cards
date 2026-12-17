// Reading game state from chain and building every action.
import { PublicKey, SystemProgram, Transaction, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import * as anchor from "@anchor-lang/core";
import {
  ata, base, crankFor, DELEGATION, er, FEEDS, HYDRA, HYDRA_VAULT, MAGIC, pda, program, PROGRAM_ID, send, sleep, TOKEN_PROGRAM, VRF_QUEUE,
} from "./chain";
import { gameWallet } from "./wallet";

import { FAIR_WINDOW_SLOTS, SETTLE_WINDOW, SLOT_DEADLINE } from "./rules";
export { STAKES, TIERS, PACK_PRICE, PACK_MIN, PACK_MAX, PACK_STEP, PACK_QUICK, SETTLE_WINDOW, FAIR_WINDOW_SLOTS } from "./rules";
export const TOKENS = ["BTC", "ETH", "SOL", "BONK", "DOGE", "WIF", "PEPE", "JUP"];
export const RARITIES = ["Common", "Rare", "Epic", "Legendary"];
export const LAMPORTS_PER_CHIP = 100_000;

export const me = gameWallet();
const owner = me.publicKey;
const player = pda.player(owner);
const table = pda.table(owner);
const onBase = program(base, owner);
const onEr = program(er, owner);
let usdtMint: PublicKey | null = null;

export interface Card { token: number; rarity: number }
export interface PlayerState {
  chips: [number, number]; cards: Card[]; wins: number; losses: number; streak: number; /** 0 none, otherwise the pack's price divided by 100 */ packPending: number; escrowed: number;
}
export interface TableState {
  address: string; creator: PublicKey; challenger: PublicKey; stake: number; currency: number;
  status: "empty" | "waiting" | "live" | "botpending"; cardA: Card; cardB: Card; upA: boolean; upB: boolean;
  startA: bigint; startB: bigint;
  /** The end slot of a battle with the slot timer, or null for one that started before it. */
  endSlot: number | null;
  /** Unix seconds for a battle that started before the slot timer, else 0. */
  endsAt: number;
}
export interface Snapshot {
  sol: number;
  usdt: number;
  /** none: not joined. base: cashier open. mixed: half way onto the rollup. rollup: playing. */
  where: "none" | "base" | "mixed" | "rollup";
  player: PlayerState | null;
  myTable: TableState | null;
  openTables: TableState[];
  /** Live battles I am part of, on either side. */
  battles: TableState[];
  jackpot: [number, number];
  prices: (bigint | null)[];
  /** The Bot's bankroll, or null if it is not set up. */
  bot: { chips: number; cards: number } | null;
  /** My record of battles against the Bot (it carries the per-player limits). */
  botlog: { state: "none" | "base" | "rollup"; battles: number; staked: number; total: number; windowStart: number };
}

export const isBot = (k: PublicKey) => k.equals(pda.bot());

const decodePlayer = (p: any): PlayerState => ({
  chips: [p.chips[0].toNumber(), p.chips[1].toNumber()],
  cards: p.cards.slice(0, p.cardCount),
  wins: p.wins, losses: p.losses, streak: p.streak, packPending: Number(p.packPending), escrowed: p.escrowed,
});
const decodeTable = (address: PublicKey, t: any): TableState => ({
  address: address.toBase58(),
  creator: t.creator, challenger: t.challenger, stake: t.stake.toNumber(), currency: t.currency,
  status: Object.keys(t.status)[0] as TableState["status"],
  cardA: t.cardA, cardB: t.cardB, upA: t.upA, upB: t.upB,
  startA: BigInt(t.startA.toString()), startB: BigInt(t.startB.toString()), ...deadline(BigInt(t.endsAt.toString())),
});

/** `ends_at` holds the end slot with a flag bit, or unix seconds for a battle that started before the slot timer. */
function deadline(v: bigint): { endSlot: number | null; endsAt: number } {
  return v & SLOT_DEADLINE ? { endSlot: Number(v & (SLOT_DEADLINE - 1n)), endsAt: 0 } : { endSlot: null, endsAt: Number(v) };
}

// The rollup's slot clock, kept from each read. Slots last about 10 ms but drift by roughly 10%.
const clock = { slot: 0, at: 0, msPerSlot: 10 };
function tickClock(slot: number) {
  const now = Date.now();
  if (clock.slot && slot > clock.slot && now - clock.at > 1000) {
    const ms = (now - clock.at) / (slot - clock.slot);
    if (ms > 4 && ms < 40) clock.msPerSlot = clock.msPerSlot * 0.7 + ms * 0.3;
  }
  if (slot >= clock.slot) { clock.slot = slot; clock.at = now; }
}
/** The rollup slot right now, between reads. */
export const slotNow = () => clock.slot + (Date.now() - clock.at) / clock.msPerSlot;
/** When a battle ends, in unix seconds (an estimate for the slot timer, which is counted in slots). */
export const endsAtSec = (t: TableState) =>
  t.endSlot === null ? t.endsAt : Date.now() / 1000 + ((t.endSlot - slotNow()) * clock.msPerSlot) / 1000;
/** The settle window is over: only a refund is left. */
export const isLate = (t: TableState) =>
  t.endSlot === null ? Date.now() / 1000 > t.endsAt + SETTLE_WINDOW : slotNow() > t.endSlot + FAIR_WINDOW_SLOTS + 15;
/** A rough guess at which phase of the window the battle is in. */
export const slotsPastEnd = (t: TableState) => (t.endSlot === null ? 0 : slotNow() - t.endSlot);

export async function read(): Promise<Snapshot> {
  const [sol, accounts, tokens] = await Promise.all([
    base.getBalance(owner),
    base.getMultipleAccountsInfo([player, table, pda.botlog(owner)]),
    usdtBalance(),
  ]);
  const [p, t, bl] = accounts;
  const delegated = [p, t].map((a) => a?.owner.equals(DELEGATION) ?? false);
  const where = !p ? "none" : delegated[0] && delegated[1] ? "rollup" : delegated[0] || delegated[1] ? "mixed" : "base";
  const snap: Snapshot = {
    sol, usdt: tokens, where, player: null, myTable: null, openTables: [], battles: [],
    jackpot: [0, 0], prices: FEEDS.map(() => null),
    bot: null, botlog: { state: !bl ? "none" : bl.owner.equals(DELEGATION) ? "rollup" : "base", battles: 0, staked: 0, total: 0, windowStart: 0 },
  };

  const [feeds, house, all, slot] = await Promise.all([
    er.getMultipleAccountsInfo(FEEDS),
    onEr.account.house.fetchNullable(pda.house()),
    onEr.account.table.all(),
    er.getSlot(),
  ]);
  tickClock(slot);
  snap.prices = feeds.map((f) => (f && f.data.length >= 101 ? readI64(f.data, 73) : null));
  const [botData, logData] = await Promise.all([
    onEr.account.player.fetchNullable(pda.botPlayer()),
    snap.botlog.state === "rollup" ? onEr.account.botLog.fetchNullable(pda.botlog(owner)) : Promise.resolve(null),
  ]);
  if (botData) snap.bot = { chips: botData.chips[0].toNumber(), cards: botData.cardCount };
  if (logData) snap.botlog = { ...snap.botlog, battles: logData.battles, staked: logData.staked.toNumber(), total: logData.total, windowStart: Number(logData.windowStart.toString()) };
  if (house) snap.jackpot = [house.jackpot[0].toNumber(), house.jackpot[1].toNumber()];
  const tables = all.map((x: any) => decodeTable(x.publicKey, x.account));
  snap.openTables = tables.filter((x: TableState) => x.status === "waiting" && !x.creator.equals(owner));
  snap.battles = tables.filter(
    (x: TableState) => x.status === "live" && (x.creator.equals(owner) || x.challenger.equals(owner)),
  );

  if (p) {
    // Each account lives on whichever layer currently owns it.
    const playerData = await (delegated[0] ? onEr : onBase).account.player.fetchNullable(player);
    if (playerData) snap.player = decodePlayer(playerData);
    const tableData = await (delegated[1] ? onEr : onBase).account.table.fetchNullable(table);
    if (tableData) snap.myTable = decodeTable(table, tableData);
  }
  return snap;
}

function readI64(data: Uint8Array, at: number): bigint {
  return new DataView(data.buffer, data.byteOffset + at, 8).getBigInt64(0, true);
}

export { score } from "./rules";

async function mint(): Promise<PublicKey> {
  usdtMint ??= (await onBase.account.config.fetch(pda.config())).usdtMint as PublicKey;
  return usdtMint;
}

async function usdtBalance(): Promise<number> {
  const info = await base.getAccountInfo(ata(await mint(), owner));
  return info && info.owner.equals(TOKEN_PROGRAM) ? Number(readI64(info.data, 64)) / 1e6 : 0;
}

const n = (x: number) => new anchor.BN(x);
const ix = (builder: any): Promise<TransactionInstruction> => builder.instruction();
const usdtAccounts = async () => ({ owner, usdtMint: await mint(), ownerUsdt: ata(await mint(), owner) });

export const join = async () =>
  send(base, [await ix(onBase.methods.joinCasino().accountsPartial({ owner }))], me);

export async function buy(currency: number, chips: number): Promise<string> {
  if (currency === 0)
    return send(base, [await ix(onBase.methods.buyChips(n(chips)).accountsPartial({ owner, player }))], me);
  const accounts = await usdtAccounts();
  return send(base, [await ix(onBase.methods.buyChipsUsdt(n(chips)).accountsPartial({ ...accounts, player }))], me);
}

export async function cashOut(currency: number, chips: number): Promise<string> {
  if (currency === 0)
    return send(base, [await ix(onBase.methods.cashOut(n(chips)).accountsPartial({ owner, player }))], me);
  const accounts = await usdtAccounts();
  return send(base, [await ix(onBase.methods.cashOutUsdt(n(chips)).accountsPartial({ ...accounts, player }))], me);
}

export const faucet = async () =>
  send(base, [await ix(onBase.methods.usdtFaucet().accountsPartial(await usdtAccounts()))], me);

/** Delegates whichever of player and table is still on the base layer. */
export async function enterFloor(): Promise<string> {
  const [p, t] = await base.getMultipleAccountsInfo([player, table]);
  const instructions: TransactionInstruction[] = [];
  if (p?.owner.equals(PROGRAM_ID))
    instructions.push(await ix(onBase.methods.delegatePlayer().accountsPartial({ owner, player })));
  if (t?.owner.equals(PROGRAM_ID))
    instructions.push(await ix(onBase.methods.delegateTable().accountsPartial({ owner, table })));
  const signature = await send(base, instructions, me);
  await waitFor(async () => (await er.getMultipleAccountsInfo([player, table])).every(Boolean));
  return signature;
}

export async function leaveFloor(): Promise<string> {
  const signature = await send(er, [await ix(onEr.methods.leaveFloor().accountsPartial({ owner, player, table }))], me);
  await waitFor(async () =>
    (await base.getMultipleAccountsInfo([player, table])).every((a) => a?.owner.equals(PROGRAM_ID)), 120_000);
  return signature;
}

export interface Draw { card: Card; request: string; callback: string | null }

/** Pays for a pack and asks the VRF oracle for a random card. The card arrives later: see `finishDraw`. */
export async function requestPack(currency: number, amount: number): Promise<string> {
  const house = pda.house();
  const seed = crypto.getRandomValues(new Uint8Array(1))[0];
  return send(er, [await ix(onEr.methods.openPack(currency, seed, new anchor.BN(amount)).accountsPartial({
    payer: owner, player, house, oracleQueue: VRF_QUEUE,
  }))], me);
}

/**
 * The chances the program itself gives a pack of `amount` chips, as percentages [common, rare, epic, legendary].
 * The page keeps no table of its own: it simulates the program's quote_pack instruction and reads what comes back.
 */
export async function quotePack(amount: number): Promise<[number, number, number, number]> {
  const instruction = await onBase.methods.quotePack(new anchor.BN(amount)).accounts({}).instruction();
  const { blockhash } = await base.getLatestBlockhash();
  const message = new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions: [instruction] }).compileToV0Message();
  const sim = await base.simulateTransaction(new VersionedTransaction(message), { sigVerify: false, replaceRecentBlockhash: true });
  if (sim.value.err) throw new Error(`the program refused this amount: ${JSON.stringify(sim.value.err)}`);
  const data = sim.value.returnData?.data?.[0];
  if (!data) throw new Error("the program gave no answer");
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const v = new DataView(bytes.buffer);
  return [0, 2, 4, 6].map((o) => v.getUint16(o, true) / 100) as [number, number, number, number];
}

/** Devnet SOL balance of any address, for showing the connected wallet next to the game wallet. */
export const balanceOf = (address: string) => base.getBalance(new PublicKey(address));

/** Waits for the VRF oracle to call back. */
export async function finishDraw(request: string, timeoutMs = 60_000): Promise<Draw> {
  let drawn: PlayerState | null = null;
  await waitFor(async () => {
    const p = decodePlayer(await onEr.account.player.fetch(player));
    if (!p.packPending) drawn = p;
    return drawn !== null;
  }, timeoutMs);
  // The oracle's callback is the newest successful transaction on the player.
  const recent = await er.getSignaturesForAddress(player, { limit: 5 });
  const callback = recent.find((s) => s.signature !== request && !s.err)?.signature ?? null;
  const cards = drawn!.cards;
  return { card: cards[cards.length - 1], request, callback };
}

export const openTable = async (currency: number, tier: number, card: number, up: boolean) =>
  send(er, [await ix(onEr.methods.openTable(currency, tier, card, up).accountsPartial({ owner, player, table }))], me);

/** Creates (and moves to the rollup) my record of battles against the Bot, the first time only. */
export async function joinBotLog(state: "none" | "base"): Promise<string> {
  const log = pda.botlog(owner);
  const ixs: TransactionInstruction[] = [];
  if (state === "none") ixs.push(await ix(onBase.methods.initBotlog().accountsPartial({ owner })));
  ixs.push(await ix(onBase.methods.delegateBotlog().accountsPartial({ owner })));
  const sig = await send(base, ixs, me);
  await waitFor(async () => !!(await er.getAccountInfo(log)) && (await base.getAccountInfo(log))?.owner.equals(DELEGATION) === true);
  return sig;
}

/** Asks the Bot to take the seat at my waiting table. Its card and call come from the VRF result. */
export async function askBot(): Promise<string> {
  const seed = crypto.getRandomValues(new Uint8Array(1))[0];
  return send(er, [await ix(onEr.methods.botChallenge(seed).accountsPartial({
    payer: owner, table, botlog: pda.botlog(owner), botPlayer: pda.botPlayer(), bot: pda.bot(), oracleQueue: VRF_QUEUE,
  }))], me);
}

export const cancelBot = async () =>
  send(er, [await ix(onEr.methods.botCancel().accountsPartial({ owner, table, botlog: pda.botlog(owner) }))], me);

export const closeTable = async () =>
  send(er, [await ix(onEr.methods.closeTable().accountsPartial({ owner, player, table }))], me);

export const challenge = async (t: TableState, card: number, up: boolean) =>
  send(er, [await ix(onEr.methods.challenge(card, up).accountsPartial({
    owner, player, table: new PublicKey(t.address),
    feedA: FEEDS[t.cardA.token], feedB: FEEDS[(await myCard(card)).token],
  }))], me);

async function myCard(index: number): Promise<Card> {
  const p = decodePlayer(await onEr.account.player.fetch(player));
  const card = p.cards[index];
  if (!card) throw new Error("you do not have that card");
  return card;
}

/** Schedules MagicBlock's crank that settles the battle at its end slot. A separate step from the challenge on purpose:
 * a failing crank call cannot be caught on Solana, so it would take the challenge down with it. */
export const scheduleSettle = async (t: TableState) => {
  if (t.endSlot === null) throw new Error("this battle uses the old timer and has no crank");
  return send(er, [await ix(onEr.methods.scheduleSettle().accountsPartial({
    payer: owner, fuel: pda.fuel(), table: new PublicKey(t.address), playerA: pda.player(t.creator), playerB: pda.player(t.challenger),
    house: pda.house(), feedA: FEEDS[t.cardA.token], feedB: FEEDS[t.cardB.token], crank: crankFor(t.creator, t.endSlot),
    vault: HYDRA_VAULT, magicProgram: MAGIC, hydraProgram: HYDRA,
  }))], me);
};

/** Whether the battle's crank exists on the rollup. */
export const hasCrank = async (t: TableState) => t.endSlot !== null && (await er.getAccountInfo(crankFor(t.creator, t.endSlot))) !== null;

export const settle = async (t: TableState) =>
  send(er, [await ix(onEr.methods.settle().accountsPartial({
    table: new PublicKey(t.address),
    playerA: pda.player(t.creator),
    playerB: pda.player(t.challenger),
    house: pda.house(),
    feedA: FEEDS[t.cardA.token], feedB: FEEDS[t.cardB.token],
  }))], me);

/** Returns the game wallet's spare SOL to an address the player types. */
export async function withdraw(to: string): Promise<string> {
  const toPubkey = new PublicKey(to.trim());
  const lamports = (await base.getBalance(owner)) - 5000;
  if (lamports <= 0) throw new Error("nothing to withdraw");
  const transfer = new Transaction().add(SystemProgram.transfer({ fromPubkey: owner, toPubkey, lamports }));
  return send(base, transfer.instructions, me);
}

// ---------- card market ----------

export const MARKET_SLOTS = 4;
export const MIN_PRICE = 20;
export const MAX_PRICE = 1_000_000;

export interface Listing {
  address: string; seller: PublicKey; price: number; currency: number; card: Card; active: boolean; slot: number;
}

const listingKey = (seller: PublicKey, slot: number) =>
  PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("listing"), seller.toBytes(), Uint8Array.of(slot)], PROGRAM_ID)[0];

export { splitSale } from "./rules";

export async function listings(): Promise<Listing[]> {
  const all = await onEr.account.listing.all();
  return all
    .map((x: any) => ({
      address: x.publicKey.toBase58(), seller: x.account.seller, price: x.account.price.toNumber(),
      currency: x.account.currency, card: x.account.card, active: x.account.active, slot: x.account.slot,
    }))
    .filter((l: Listing) => l.active)
    .sort((a: Listing, b: Listing) => a.address.localeCompare(b.address));
}

/** Finds an unused listing slot, creating and delegating it on first use. */
async function freeSlot(): Promise<number> {
  const keys = Array.from({ length: MARKET_SLOTS }, (_, i) => listingKey(owner, i));
  const onChain = await base.getMultipleAccountsInfo(keys);
  for (let slot = 0; slot < MARKET_SLOTS; slot++) {
    const info = onChain[slot];
    if (info?.owner.equals(DELEGATION)) {
      const data = await onEr.account.listing.fetch(keys[slot]);
      if (!data.active) return slot;
      continue;
    }
    const accounts = { owner, listing: keys[slot] };
    const instructions = info ? [] : [await ix(onBase.methods.createListing(slot).accountsPartial(accounts))];
    instructions.push(await ix(onBase.methods.delegateListing(slot).accountsPartial(accounts)));
    await send(base, instructions, me);
    await waitFor(async () => (await er.getAccountInfo(keys[slot])) !== null);
    return slot;
  }
  throw new Error(`you can list at most ${MARKET_SLOTS} cards at once`);
}

export async function listCard(card: number, currency: number, price: number): Promise<string> {
  const slot = await freeSlot();
  return send(er, [await ix(onEr.methods.listCard(slot, card, currency, n(price))
    .accountsPartial({ owner, player, listing: listingKey(owner, slot) }))], me);
}

export const cancelListing = async (slot: number) =>
  send(er, [await ix(onEr.methods.cancelListing(slot)
    .accountsPartial({ owner, player, listing: listingKey(owner, slot) }))], me);

/** `seen` must be exactly what was on screen: the program rejects any difference. */
export const buyCard = async (seen: { seller: PublicKey; slot: number; price: number; currency: number; card: Card }) =>
  send(er, [await ix(onEr.methods.buyCard(n(seen.price), seen.currency, seen.card.token, seen.card.rarity)
    .accountsPartial({
      owner, player, listing: listingKey(seen.seller, seen.slot),
      sellerPlayer: pda.player(seen.seller), house: pda.house(),
    }))], me);

async function waitFor(check: () => Promise<boolean>, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await check().catch(() => false)) return;
    await sleep(1000);
  }
  throw new Error("this is taking longer than expected; refresh in a moment");
}
