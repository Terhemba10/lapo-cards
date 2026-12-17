import { unlock, sfx, setBattle, tickWatcher, getPrefs, setPref } from "./audio";
import { playPack } from "./packfx";
import "./polyfill";
import "./theme.css";
import { installArt, TOKEN_INFO } from "./art";
import { cardHtml, RARITY_NAMES, RARITY_BONUS_BP } from "./card";
import { explorerAccount, explorerTx, PROGRAM_ID } from "./chain";
import * as game from "./game";
import type { Card, Listing, Snapshot, TableState } from "./game";
import {
  BOT_CANCEL_SLOTS, BOT_DAY_BATTLES, BOT_DAY_STAKE, BOT_LIFETIME, BOT_MAX_STAKE, BOT_WINDOW_SECS,
  bp, fmtExact, fmtPrice, JACKPOT_STREAK, PACK_PRICE, PACK_CONFIRM_AT, priceMove, score, SETTLE_WINDOW, splitPot, splitSale, STAKES, TIERS,
} from "./rules";
import { ICONS, shellHtml, wireMenu } from "./shell";
import {
  browserWallets, connectedWallet, connectWallet, disconnectWallet, onWalletsChanged, reconnect, seat, topUp,
} from "./wallet";

const ROUTES = ["home", "play", "cards", "packs", "market", "cashier", "jackpot", "how"];
const RARITY_COLORS = ["var(--r0)", "var(--r1)", "var(--r2)", "var(--r3)"];
const MAX_CARDS = 16;

interface Result { kind: "win" | "lose" | "draw" | "refund"; mine: Card; theirs: Card; text: string; mineScore: string; theirScore: string; signature?: string }
interface Draw { card: Card; request: string; callback: string | null }

const S = {
  snap: null as Snapshot | null,
  listings: [] as Listing[],
  currency: 0 as 0 | 1,
  busy: false,
  status: { html: "", bad: false },
  history: [] as string[],
  sel: 0,
  tier: 0,
  up: true,
  filter: -1,
  buy: 500,
  sellCard: 0,
  sellPrice: "100",
  packAmt: "100",
  packConfirm: false,
  quotes: {} as Record<number, { odds: [number, number, number, number] | null; err?: string }>,
  modal: false,
  activityOpen: false,
  withdrawTo: "",
  packStage: "idle" as "idle" | "opening" | "reveal",
  soundOpen: false,
  /** The guided "Get chips" / cash-out flow, or null when closed. */
  flow: null as null | { goal: "buy" | "cashout"; bought: boolean; cashed: boolean },
  phantomSol: null as number | null,
  /** When the player last saw an opponent join, for the short "opponent joined" moment. */
  joinedAt: 0,
  seenBattles: new Set<string>(),
  /** Open-table notices the player closed. */
  dismissed: new Set<string>(),
  /** Crank state per battle: "ok" or "failed". */
  cranks: new Map<string, "ok" | "failed">(),
  draw: null as Draw | null,
  pulls: [] as Draw[],
  result: null as Result | null,
  series: null as null | { key: string; a: [number, number][]; b: [number, number][] },
};
let packOpen = false;
let battleBase: { key: string; wins: number; losses: number; streak: number; chips: number[] } | null = null;
let lastBattle: { t: TableState; prices: (bigint | null)[]; mine: boolean } | null = null;

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const drew = (c: Card) => `${c.rarity === 2 ? "an" : "a"} ${RARITY_NAMES[c.rarity]} ${TOKEN_INFO[c.token].name}`;
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
const unit = () => (S.currency === 0 ? "SOL" : "USDT");
const chipsOf = (s: Snapshot) => (s.player ? s.player.chips[S.currency] : 0);
const fmt = (n: number) => n.toLocaleString("en-US");
const hashParts = () => { const [r, q = ""] = location.hash.slice(1).split("?"); return { r, q: new URLSearchParams(q) }; };
const route = () => { const r = hashParts().r; return ROUTES.includes(r) ? r : "home"; };
/** The table a shared link points at: #play?table=<address>. */
const sharedAddr = () => hashParts().q.get("table");
const link = (sig: string, rollup: boolean, label = "explorer") =>
  `<a href="${explorerTx(sig, rollup)}" target="_blank" rel="noopener">${label}</a>`;

function status(html: string, bad = false) { S.status = { html, bad }; render(); }
function btn(act: string, label: string, o: { arg?: string | number; cls?: string; off?: boolean; title?: string } = {}) {
  return `<button class="btn ${o.cls ?? ""}" data-act="${act}" data-arg="${o.arg ?? ""}" ${S.busy || o.off ? "disabled" : ""}${o.title ? ` title="${esc(o.title)}"` : ""}>${label}</button>`;
}
const priceOf = (token: number) => (S.snap ? fmtPrice(S.snap.prices[token]) : undefined);
const cardWith = (c: Card, extra: Partial<Parameters<typeof cardHtml>[0]> = {}) => cardHtml({ ...c, price: priceOf(c.token) ? `$${priceOf(c.token)}` : undefined, ...extra });

/** One action at a time, so a double click cannot send twice. */
async function act(label: string, fn: () => Promise<string | void>, o: { rollup?: boolean; done?: () => string } = {}) {
  if (S.busy) return;
  S.busy = true;
  S.status = { html: `${label}…`, bad: false };
  render();
  try {
    const sig = await fn();
    const message = o.done?.() ?? (sig ? `${label}: done · ${link(sig, o.rollup ?? true)}` : "");
    S.status = { html: message, bad: false };
    if (message) S.history.unshift(message);
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    const declined = /reject|declin|cancel|denied/i.test(text);
    S.status = { html: declined ? `${label}: you declined it in your wallet. Nothing was sent.` : `${label} failed: ${esc(text)}`, bad: true };
  } finally {
    S.busy = false;
    await refresh();
  }
}

// ---------- pages ----------

function fanHtml() {
  const f = (token: number, rarity: number) => cardHtml({ token, rarity, price: priceOf(token) ? `$${priceOf(token)}` : undefined });
  return `<div class="fan">${f(4, 2)}${f(1, 3)}${f(2, 1)}</div>`;
}

function homePage(s: Snapshot | null) {
  const wallet = connectedWallet();
  const ready = s && s.where !== "none";
  const cta = ready
    ? `${btn("go", "Play now", { arg: "play", cls: "go big" })}${btn("go", "Open a pack", { arg: "packs", cls: "big" })}`
    : wallet
      ? `${btn("enter-game", "Enter the game", { cls: "go big" })}<a class="btn big" href="practice.html">Try practice mode</a>`
      : `${btn("connect", "Connect wallet", { cls: "go big" })}<a class="btn big" href="practice.html">Try practice mode</a>`;
  const prices = TOKEN_INFO.map((t, i) =>
    `<div class="tick"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#a${i}"/></svg><div><b>${t.ticker}</b><span>$${s ? fmtPrice(s.prices[i]) : "…"}</span></div></div>`).join("");
  return `
  <section class="hero">
    <div class="hero-text">
      <span class="chip on">Solana devnet · live prices</span>
      <h1>Stake a card. Call the market. <em>Win theirs.</em></h1>
      <p>Collect token cards from provably random packs, sit at a table, and call the price up or down for 60 seconds. The better real move wins the pot and both cards.</p>
      <div class="row">${cta}</div>
      <p class="fine">Practice mode is simulated. Devnet play uses test tokens with no value.</p>
    </div>
    ${fanHtml()}
  </section>
  <div class="ticker" aria-label="Live prices">${prices}</div>
  <div class="tiles">
    <div class="tile"><div class="ico">${ICONS.packs}</div><h3>Provably random packs</h3><p>Every draw uses MagicBlock VRF. A 100-chip pack: 60 / 25 / 12 / 3 %. Bigger packs improve the chances, never guarantee.</p></div>
    <div class="tile"><div class="ico">${ICONS.play}</div><h3>Fast battles</h3><p>Tables run on an Ephemeral Rollup: no popups, no gas, live oracle prices.</p></div>
    <div class="tile"><div class="ico">${ICONS.market}</div><h3>Card market</h3><p>List a card for chips, or buy one. Same 5% fee, shown before you list.</p></div>
    <div class="tile gold"><div class="ico">${ICONS.jackpot}</div><h3>Jackpot</h3><p><b class="num big-gold">${s ? fmt(s.jackpot[S.currency]) : "…"}</b> ${unit()} chips. Win ${JACKPOT_STREAK} in a row to take it.</p></div>
  </div>`;
}

/** The steps before anyone can battle, with one button for the next step. */
function setupPanel(s: Snapshot) {
  const wallet = connectedWallet();
  const funded = s.sol >= 0.02 * 1e9;
  const joined = s.where !== "none";
  const chips = s.player ? s.player.chips[S.currency] : 0;
  const onFloor = s.where === "rollup";
  const step = (done: boolean, title: string, text: string) =>
    `<li class="${done ? "done" : ""}"><span class="tick-dot">${done ? "✓" : ""}</span><div><b>${title}</b><br><small>${text}</small></div></li>`;
  let next = "";
  if (!joined) {
    next = !funded && !wallet ? btn("connect", "Connect wallet", { cls: "go big" })
      : btn("enter-game", "Enter the game", { cls: "go big" });
  } else if (chips < PACK_PRICE && !onFloor) next = btn("getchips", "Get chips", { cls: "go big" });
  else if (!onFloor) next = btn("enter", "Enter the floor", { cls: "go big" });
  return `<section class="panel setup"><h2>Get ready to play</h2>
    <ol class="steps">
      ${step(!!wallet || funded, "Connect a wallet", "Phantom or any Solana wallet. It only sends devnet SOL to your game wallet.")}
      ${step(funded, "Fund your game wallet", `A small devnet wallet kept in this browser so battles need no popups. It holds ${(s.sol / 1e9).toFixed(3)} devnet SOL now.`)}
      ${step(joined, "Join the game", "Creates your player on devnet: one free SOL card.")}
      ${step(joined && chips > 0, "Buy chips", "Chips are what you stake. 500 chips cost 0.05 SOL or 5 test USDT.")}
      ${step(onFloor, "Enter the floor", "Moves your player onto MagicBlock's rollup for fast, free battles.")}
    </ol>
    <div class="row">${next}${!funded ? `<small>Need devnet SOL? <a href="https://faucet.solana.com" target="_blank" rel="noopener">faucet.solana.com</a> or copy your game address from the Cashier.</small>` : ""}</div></section>`;
}

function cardsOf(s: Snapshot): { card: Card; tag?: string; index: number }[] {
  const mine = s.player?.cards ?? [];
  return mine.map((card, index) => ({ card, index }));
}

function pickRow(s: Snapshot) {
  const p = s.player!;
  if (!p.cards.length) return `<div class="empty-slot" style="--w:130px">${btn("go", "Open a pack", { arg: "packs", cls: "go sm" })}</div>`;
  return `<div class="cards">${p.cards.map((c, i) => `<button class="card-btn" data-act="pick" data-arg="${i}" aria-label="${TOKEN_INFO[c.token].ticker} ${RARITY_NAMES[c.rarity]}">${cardWith(c, { width: 120, selected: i === S.sel })}</button>`).join("")}</div>`;
}

function liveScores(t: TableState, prices: (bigint | null)[]) {
  const row = (card: Card, start: bigint, up: boolean) => {
    const now = prices[card.token];
    if (now === null) return null;
    return { move: priceMove(start, now, up), bonus: BigInt(RARITY_BONUS_UNITS[card.rarity]), total: score(start, now, up, card.rarity), now };
  };
  return { a: row(t.cardA, t.startA, t.upA), b: row(t.cardB, t.startB, t.upB) };
}
const RARITY_BONUS_UNITS = [0, 10_000, 30_000, 60_000];

function fighter(side: "l" | "r", who: string, card: Card, up: boolean, start: bigint, r: ReturnType<typeof liveScores>["a"], now: bigint | null) {
  return `<div class="fighter ${side}">${cardWith(card)}
    <div class="who">${who} <span class="call ${up ? "up" : "down"}">${up ? "▲ UP" : "▼ DOWN"}</span></div>
    <div class="score ${r && r.total >= 0n ? "up" : "down"}">${r ? bp(r.total) : "…"}</div>
    <small class="working">${r ? `price move ${bp(r.move)} + card bonus ${bp(r.bonus)}` : "waiting for price"}</small>
    <small class="px">start $${fmtExact(start)}<br>now $${fmtExact(now)}</small></div>`;
}

function chartSvg(series: NonNullable<typeof S.series>, endsAt: number) {
  const t0 = endsAt - 60;
  const all = [...series.a, ...series.b].map((p) => p[1]);
  if (!all.length) return "";
  const min = Math.min(...all, 0) - 0.5, max = Math.max(...all, 0) + 0.5;
  const X = (t: number) => Math.max(0, Math.min(1, (t - t0) / 60)) * 600;
  const Y = (v: number) => 140 - ((v - min) / (max - min)) * 130;
  const path = (p: [number, number][]) => p.map(([t, v], i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
  const dot = (p: [number, number][], c: string) => { const l = p[p.length - 1]; return l ? `<circle cx="${X(l[0]).toFixed(1)}" cy="${Y(l[1]).toFixed(1)}" r="5" fill="${c}"/>` : ""; };
  return `<svg viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label="Score of both cards since the start">
    <line x1="0" x2="600" y1="${Y(0)}" y2="${Y(0)}" stroke="#3a4580" stroke-dasharray="5 6"/>
    <path d="${path(series.a)}" fill="none" stroke="#ff3d8b" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <path d="${path(series.b)}" fill="none" stroke="#4dd2ff" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${dot(series.a, "#ff3d8b")}${dot(series.b, "#4dd2ff")}</svg>`;
}

/** What settles a battle, said plainly. */
function crankNote(t: TableState) {
  const c = S.cranks.get(t.address + t.endSlot);
  return c === "ok" ? "Settled by a MagicBlock crank at the timer. No end price in time: both refunded"
    : c === "failed" ? "No crank (scheduling failed): settle by hand in the first 0.3 s, or both are refunded"
    : "Scheduling the settle crank…";
}

function battleHtml(s: Snapshot, t: TableState) {
  const now = Date.now() / 1000;
  const left = Math.max(0, Math.ceil(game.endsAtSec(t) - now));
  const late = game.isLate(t);
  const mine = t.creator.equals(game.me.publicKey);
  const sc = liveScores(t, s.prices);
  const circ = 2 * Math.PI * 56;
  const me = mine ? { card: t.cardA, up: t.upA, start: t.startA, r: sc.a } : { card: t.cardB, up: t.upB, start: t.startB, r: sc.b };
  const them = mine ? { card: t.cardB, up: t.upB, start: t.startB, r: sc.b } : { card: t.cardA, up: t.upA, start: t.startA, r: sc.a };
  const other = mine ? t.challenger : t.creator;
  const vsBot = game.isBot(other);
  const otherName = vsBot ? "Bot" : short(other.toBase58());
  const sp = splitPot(t.stake);
  const u = t.currency === 0 ? "SOL" : "USDT";
  const series = S.series && S.series.key === t.address + (t.endSlot ?? t.endsAt) ? S.series : null;
  const [mineSeries, theirSeries] = series ? (mine ? [series.a, series.b] : [series.b, series.a]) : [[], []] as [number, number][][];
  const view = series ? chartSvg({ ...series, a: mineSeries, b: theirSeries }, game.endsAtSec(t)) : "";
  return `<section class="arena">
    ${Date.now() - S.joinedAt < 4000 ? `<p class="joined-banner" role="status">${vsBot ? "The Bot took your seat" : mine ? "Opponent joined" : "You joined the table"}</p>` : ""}
    <div class="bar"><span class="live">${late ? "Expired" : left > 0 ? "Live battle" : "Settling"}</span>
      <span class="mute">${esc(TIERS[STAKES.indexOf(t.stake)] ?? "")} table · ${fmt(t.stake)} ${u} chips each · opened by ${mine ? "you" : esc(short(t.creator.toBase58()))}, ${mine ? esc(otherName) : "you"} joined${vsBot ? " · does not count towards the jackpot streak" : ""} · prices from the MagicBlock oracle</span></div>
    <div class="faceoff${Date.now() - S.joinedAt < 4000 ? " intro" : ""}">
      ${fighter("l", "You", me.card, me.up, me.start, me.r, me.r?.now ?? null)}
      <div class="centre">
        <div class="ring"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="56" fill="none" stroke="#252d57" stroke-width="10"/>
          <circle cx="66" cy="66" r="56" fill="none" stroke="#ff3d8b" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - Math.min(1, left / 60))).toFixed(1)}"/></svg>
          <div class="t">${late ? "—" : `0:${String(left).padStart(2, "0")}`}</div></div>
        <div class="vs">VS</div>
        <div class="row" style="justify-content:center;margin-top:10px">${btn("settle", late ? "Refund both" : "Settle", { arg: t.address, off: left > 0, cls: "go sm" })}</div>
      </div>
      ${fighter("r", otherName, them.card, them.up, them.start, them.r, them.r?.now ?? null)}
    </div>
    <div class="chart">${view || "<small>Chart starts with the first live reading.</small>"}<div class="legend"><span><i style="background:#ff3d8b"></i>You (${TOKEN_INFO[me.card.token].ticker} ${me.up ? "▲" : "▼"})</span><span><i style="background:#4dd2ff"></i>${vsBot ? "Bot" : "Opponent"} (${TOKEN_INFO[them.card.token].ticker} ${them.up ? "▲" : "▼"})</span><span>Score in bp, card bonus included</span></div></div>
    <div class="pot"><span>Pot <b>${fmt(sp.pot)}</b></span><span>Fee 5% <b>${sp.jackpot + sp.house}</b></span><span>Winner gets <b style="color:var(--gold)">${fmt(sp.payout)}</b> and both cards</span><span>${t.endSlot === null ? `Unsettled ${SETTLE_WINDOW}s after the timer: both refunded` : crankNote(t)}</span></div>
  </section>`;
}

function resultHtml(r: Result) {
  const confetti = r.kind === "win" ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#ffc83d", "#ff3d8b", "#4dd2ff", "#2ee59d"][i % 4]};animation-delay:${(i % 9) * 0.22}s"></i>`).join("")}</div>` : "";
  const title = r.kind === "win" ? "YOU WIN" : r.kind === "lose" ? "YOU LOST" : r.kind === "refund" ? "REFUNDED" : "DRAW";
  return `<div class="result ${r.kind === "lose" ? "lose" : ""}" role="dialog" aria-label="${title}">${confetti}<button class="x res-x" data-act="close-result" aria-label="Close">&times;</button><div class="res-in">
    <h2>${title}</h2><p class="mute" style="font-size:18px;margin:0">${r.text}</p>
    ${r.kind === "refund" ? "" : `<p class="mute" style="margin:6px 0 0">Reading just after settlement: you ${r.mineScore} · them ${r.theirScore}</p>`}
    <div class="cards">${cardHtml({ ...r.mine, width: 120 })}${cardHtml({ ...r.theirs, width: 120 })}</div>
    <div class="row" style="justify-content:center">${btn("close-result", "Continue", { cls: "gold big" })}${r.signature ? `<a class="btn big" href="${explorerTx(r.signature, true)}" target="_blank" rel="noopener">View on explorer</a>` : ""}</div></div></div>`;
}

function playPage(s: Snapshot) {
  if (s.where !== "rollup" || !s.player) return sharedBox(s) + setupPanel(s);
  const p = s.player;
  const chips = p.chips[S.currency];
  const waiting = s.myTable?.status === "waiting";
  const seated = s.myTable?.status !== "empty";
  const card = p.cards[S.sel];
  const live = s.battles.length ? s.battles.map((t) => battleHtml(s, t)).join("") : "";
  const stake = STAKES[S.tier];
  const sp = splitPot(stake);
  const pendingBot = s.myTable?.status === "botpending" ? s.myTable : null;
  const botBox = botPanel(s, card, stake);
  const waitingBox = pendingBot
    ? `<div class="panel" style="margin-bottom:14px"><h3 style="margin-top:0">The Bot is taking your seat</h3><div class="seat-row">
      <div class="seat"><div class="mini-card" style="display:flex;justify-content:center">${cardWith(pendingBot.cardA, { width: 100 })}</div><b>You</b><small>${pendingBot.upA ? "▲ up" : "▼ down"} · locked in</small></div>
      <div class="vs">VS</div>
      <div class="seat empty"><div class="ghost-card" aria-hidden="true">?</div><b>Bot</b><small>Picking its card and its call at random…</small></div></div>
      ${game.slotNow() - Number(pendingBot.endsAt) >= BOT_CANCEL_SLOTS ? `<div class="row" style="justify-content:center;margin-top:12px"><small>The random result is late.</small>${btn("botcancel", "Take my table back")}</div>` : ""}</div>`
    : waiting && s.myTable
    ? `<div class="panel" style="margin-bottom:14px"><h3 style="margin-top:0">You opened this table</h3><div class="seat-row">
      <div class="seat"><div class="mini-card" style="display:flex;justify-content:center">${cardWith(s.myTable.cardA, { width: 100 })}</div><b>You</b><small>${esc(TIERS[STAKES.indexOf(s.myTable.stake)])} · ${fmt(s.myTable.stake)} chips · ${s.myTable.upA ? "▲ up" : "▼ down"}</small></div>
      <div class="vs">VS</div>
      <div class="seat empty"><div class="ghost-card" aria-hidden="true">?</div><b>Waiting for an opponent…</b><small>Anyone can take this seat</small></div></div>
      <div class="row" style="justify-content:center;margin-top:12px">${btn("share", "Share table")}${btn("close", "Cancel my table")}</div>
      <p class="mute" style="text-align:center;margin:8px 0 0"><small>Send the link: it opens straight to this table. <code>${esc(shareLink(s.myTable.address))}</code></small></p></div>` : "";
  const shared = sharedAddr();
  const ordered = [...s.openTables].sort((a, b) => Number(b.address === shared) - Number(a.address === shared));
  const open = ordered.map((t) => {
    const need = p.chips[t.currency] < t.stake;
    const label = !card ? "Pick a card first" : need ? `Need ${fmt(t.stake)} ${t.currency === 0 ? "SOL" : "USDT"} chips` : `Challenge ${TOKEN_INFO[card.token].ticker} ${S.up ? "▲" : "▼"}`;
    return `<div class="line${t.address === shared ? " hl" : ""}">${t.address === shared ? `<span class="tag-shared">Shared table</span>` : ""}<div class="mini-card">${cardWith(t.cardA, { width: 72 })}</div>
      <div class="grow"><b>${TIERS[STAKES.indexOf(t.stake)] ?? ""} · ${fmt(t.stake)} ${t.currency === 0 ? "SOL" : "USDT"} chips</b><br><small>Opened by ${esc(short(t.creator.toBase58()))} · calls ${t.upA ? "▲ up" : "▼ down"}</small></div>
      ${btn("challenge", label, { arg: t.address, cls: "go sm", off: !card || need })}</div>`;
  }).join("") || `<p class="mute">No open tables right now. Open one, or use a second browser.</p>`;
  const builder = `<div class="panel"><h2>Take a seat</h2>
    <small>1. Pick your card</small>${pickRow(s)}
    <div class="grid cols2" style="margin-top:12px"><div><small>2. Table</small><div class="row" style="margin-top:6px">${TIERS.map((n, i) => `<button class="chip ${i === S.tier ? "on" : ""}" data-act="tier" data-arg="${i}">${n} · ${fmt(STAKES[i])}</button>`).join("")}</div></div>
    <div><small>3. Your call</small><div class="row" style="margin-top:6px"><button class="chip ${S.up ? "on" : ""}" data-act="dir" data-arg="up">▲ Price goes up</button><button class="chip ${S.up ? "" : "on"}" data-act="dir" data-arg="down">▼ Price goes down</button></div></div></div>
    <div class="row" style="margin-top:14px">${waiting ? btn("close", "Cancel my open table") : btn("open", "Open a table", { cls: "go", off: seated || !card || chips < stake })}
      <small>${fmt(stake)} ${unit()} chips each · winner gets <b>${fmt(sp.payout)}</b> and both cards · 5% fee, 80% of it to the jackpot${!waiting && card && chips < stake ? ` · <span class="down">you have ${fmt(chips)}</span> ${btn("getchips", "Get chips", { cls: "sm get-chips" })}` : ""}</small></div></div>`;
  const gone = shared && !s.openTables.some((t) => t.address === shared) && s.myTable?.address !== shared
    ? `<p class="status bad">The shared table is no longer open: someone joined it, or its owner cancelled it.</p>` : "";
  return `${gone}${live}${waitingBox}${botBox}<div class="grid cols2 wide">${builder}<div class="panel"><h2>Open tables</h2><div class="list">${open}</div></div></div>`;
}

/** The "Play the Bot" panel: what the Bot is, its limits, and for every blocked state the reason with a button that fixes it. */
function botPanel(s: Snapshot, card: Card | undefined, stake: number) {
  const p = s.player!;
  const bl = s.botlog;
  const nowSec = Date.now() / 1000;
  const fresh = bl.state === "rollup" && nowSec - bl.windowStart < BOT_WINDOW_SECS;
  const used = fresh ? bl : { battles: 0, staked: 0 };
  const busy = s.myTable?.status === "botpending" || s.battles.some((t) => game.isBot(t.challenger));
  const table = s.myTable?.status === "waiting" ? s.myTable : null;
  const useStake = table ? table.stake : stake;
  let why = "", fix = "";
  if (busy) why = "A Bot battle is running.";
  else if (S.currency !== 0) { why = "The Bot plays SOL chips only."; fix = btn("currency", "Switch to SOL chips", { arg: "0", cls: "sm" }); }
  else if (!table && S.tier > 1) { why = "The Bot plays Bronze and Silver tables only."; fix = btn("tier", "Use the Silver table", { arg: "1", cls: "sm" }); }
  else if (!table && !card) why = "Pick a card first (step 1 below).";
  else if (!table && p.chips[0] < useStake) { why = `You need ${fmt(useStake)} SOL chips and have ${fmt(p.chips[0])}.`; fix = btn("getchips", "Get chips", { cls: "sm get-chips" }); }
  else if (table && table.currency !== 0) why = "Your open table is a USDT table, and the Bot plays SOL tables only.";
  else if (table && table.stake > BOT_MAX_STAKE) why = "Your open table is Gold, and the Bot plays Bronze and Silver only.";
  else if (!s.bot) why = "The Bot could not be read right now. Try again in a moment.";
  else if (s.bot.chips < useStake || s.bot.cards === 0) why = "The Bot is out of chips or cards for now.";
  else if (bl.total >= BOT_LIFETIME) why = `You have played the limit of ${BOT_LIFETIME} battles against the Bot.`;
  else if (used.battles >= BOT_DAY_BATTLES) why = `You have played ${BOT_DAY_BATTLES} Bot battles in the last 24 hours. You can play it again at ${new Date((bl.windowStart + BOT_WINDOW_SECS) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Other players are always open to you.`;
  else if (used.staked + useStake > BOT_DAY_STAKE) {
    why = `This table would take you over ${BOT_DAY_STAKE} chips staked against the Bot in 24 hours (you are at ${fmt(used.staked)}).`;
    if (!table && used.staked + STAKES[0] <= BOT_DAY_STAKE && S.tier !== 0) fix = btn("tier", "Use the Bronze table", { arg: "0", cls: "sm" });
  }
  const left = Math.max(0, BOT_DAY_BATTLES - used.battles), leftStake = Math.max(0, BOT_DAY_STAKE - used.staked);
  return `<div class="panel bot-panel" style="margin-bottom:14px"><h2>Play the Bot <span class="tag-bot">Bot</span></h2>
    <p class="mute" style="margin:0 0 8px">Nobody online? The Bot takes the other seat. It is a player controlled by the program, with no private key anywhere. After you lock in your card and call, the oracle's random number picks the Bot's card and its up or down call, so neither you nor anyone else can predict or time it. Battles against the Bot do not feed or win the jackpot and do not count towards your streak or record.</p>
    <p class="mute" style="margin:0 0 8px"><small>Bot bankroll: ${s.bot ? `${fmt(s.bot.chips)} SOL chips · ${s.bot.cards} cards` : "…"} · Limits per player: Bronze or Silver, SOL chips only, ${BOT_DAY_BATTLES} battles and ${BOT_DAY_STAKE} chips staked per 24 hours (${left} battles and ${fmt(leftStake)} chips left now), ${BOT_LIFETIME} battles in total.</small></p>
    <div class="row">${btn("playbot", table ? "Play the Bot at my open table" : "Play the Bot", { cls: "go", off: !!why })}${why ? `<small class="down">${why}</small>` : `<small>${table ? "Uses your open table." : `Opens a ${TIERS[S.tier]} table (${fmt(stake)} chips) and asks the Bot to sit.`}</small>`}${fix}</div></div>`;
}

const shareLink = (address: string) => `${location.origin}${location.pathname}#play?table=${address}`;

/** A small notice in the page flow (never over buttons) when another player has an open table. Your own table is never listed. */
function openNote(s: Snapshot | null, r: string) {
  if (!s) return "";
  const shared = sharedAddr();
  const list = s.openTables.filter((t) => !S.dismissed.has(t.address));
  if (!list.length) return "";
  // On a shared link's own page the table is already shown in full.
  const t = list.find((x) => x.address === shared) ?? list[0];
  if (r === "play" && t.address === shared && list.length === 1) return "";
  const more = list.length - 1;
  const u = t.currency === 0 ? "SOL" : "USDT";
  return `<div class="open-note" role="status"><span class="dotlive" aria-hidden="true"></span>
    <span class="grow"><b>${esc(short(t.creator.toBase58()))}</b> has an open table: ${TOKEN_INFO[t.cardA.token].ticker} ${t.upA ? "▲" : "▼"} · ${esc(TIERS[STAKES.indexOf(t.stake)] ?? "")} · ${fmt(t.stake)} ${u} chips${more > 0 ? ` <small class="mute">+${more} more</small>` : ""}</span>
    <a class="btn go sm" href="#play?table=${t.address}">Join</a><button class="x sm" data-act="dismiss-note" data-arg="${t.address}" aria-label="Hide this notice">&times;</button></div>`;
}

/** For someone who opened a shared link before getting set up. */
function sharedBox(s: Snapshot) {
  const a = sharedAddr();
  if (!a) return "";
  const t = s.openTables.find((x) => x.address === a);
  if (!t) return `<p class="status bad">The shared table is no longer open: someone joined it, or its owner cancelled it.</p>`;
  return `<div class="panel" style="margin-bottom:14px"><h3 style="margin-top:0">You were invited to a table</h3><div class="line hl"><div class="mini-card">${cardWith(t.cardA, { width: 72 })}</div>
    <div class="grow"><b>${esc(TIERS[STAKES.indexOf(t.stake)] ?? "")} · ${fmt(t.stake)} ${t.currency === 0 ? "SOL" : "USDT"} chips</b><br><small>Opened by ${esc(short(t.creator.toBase58()))} · calls ${t.upA ? "▲ up" : "▼ down"}</small></div></div>
    <p class="mute" style="margin:8px 0 0">Finish the steps below (join, chips, enter the floor), then press Challenge on this table. It stays at the top of your open tables.</p></div>`;
}

function myCardTiles(s: Snapshot) {
  const p = s.player!;
  const tiles = p.cards.map((c, i) => ({ c, i, tag: "" as string | undefined }));
  const ghosts: { c: Card; tag: string }[] = [];
  if (s.myTable?.status === "waiting") ghosts.push({ c: s.myTable.cardA, tag: "At table" });
  for (const t of s.battles) ghosts.push({ c: t.creator.equals(game.me.publicKey) ? t.cardA : t.cardB, tag: "In battle" });
  for (const l of S.listings) if (l.seller.equals(game.me.publicKey)) ghosts.push({ c: l.card, tag: "Listed" });
  return { tiles, ghosts };
}

function cardsPage(s: Snapshot) {
  if (!s.player) return setupPanel(s);
  const { tiles, ghosts } = myCardTiles(s);
  const shown = tiles.filter((t) => S.filter < 0 || t.c.rarity === S.filter);
  const bonus = s.player.cards.reduce((n, c) => n + RARITY_BONUS_BP[c.rarity], 0);
  const sel = s.player.cards[S.sel] ?? s.player.cards[0];
  const detail = sel ? `<aside class="panel detail">${cardWith(sel, { width: 210 })}
      <h3>${TOKEN_INFO[sel.token].name} · ${TOKEN_INFO[sel.token].title}</h3>
      <div class="kv"><span>Rarity</span><span style="color:${RARITY_COLORS[sel.rarity]}">${RARITY_NAMES[sel.rarity]}</span><span>Bonus</span><span>+${RARITY_BONUS_BP[sel.rarity]} bp on your price move</span><span>Live price</span><span>$${fmtPrice(s.prices[sel.token])}</span></div>
      <div class="row" style="justify-content:center">${btn("go", "Stake at a table", { arg: "play", cls: "go", off: s.where !== "rollup" })}${btn("sell", "Sell on market", { off: s.where !== "rollup" })}</div>
      ${s.where !== "rollup" ? `<small>Enter the floor (Cashier) to stake or sell.</small>` : ""}</aside>` : `<aside class="panel detail"><h3>No cards yet</h3><p class="mute">Open a pack to get your first collectible.</p>${btn("go", "Open a pack", { arg: "packs", cls: "go" })}</aside>`;
  return `<div class="head"><div><h1>My Cards</h1><small>${s.player.cards.length + ghosts.length} of ${MAX_CARDS} slots used · total bonus <b>+${bonus} bp</b></small></div>
    <div class="row">${[-1, 0, 1, 2, 3].map((r) => `<button class="chip ${S.filter === r ? "on" : ""}" data-act="filter" data-arg="${r}">${r < 0 ? "All" : RARITY_NAMES[r]}</button>`).join("")}</div></div>
    <div class="split"><div class="cards">${shown.map((t) => `<button class="card-btn" data-act="pick" data-arg="${t.i}" aria-label="${TOKEN_INFO[t.c.token].ticker} ${RARITY_NAMES[t.c.rarity]}">${cardWith(t.c, { selected: t.i === S.sel })}</button>`).join("")}
      ${S.filter < 0 ? ghosts.map((g) => cardWith(g.c, { tag: g.tag, ghost: true })).join("") : ""}
      ${S.filter < 0 ? `<button class="empty-slot card-btn" data-act="go" data-arg="packs"><div><div style="font-size:30px">+</div>Open a pack<br><small>${PACK_PRICE} chips</small></div></button>` : ""}</div>${detail}</div>`;
}

/** What the Packs box says about the typed amount: a valid size, or why not. Nothing is ever rounded for the player. */
function packAmount(): { n: number | null; why: string; near: number[] } {
  const raw = S.packAmt.replace(/[,\s]/g, "");
  if (!/^\d+$/.test(raw)) return { n: null, why: "Type a whole number of chips.", near: [] };
  const n = Number(raw);
  if (n < game.PACK_MIN) return { n: null, why: `The smallest pack is ${fmt(game.PACK_MIN)} chips.`, near: [] };
  if (n > game.PACK_MAX) return { n: null, why: `The largest pack is ${fmt(game.PACK_MAX)} chips.`, near: [] };
  if (n % game.PACK_STEP) {
    const lo = n - (n % game.PACK_STEP);
    return { n: null, why: `Packs go up in steps of ${game.PACK_STEP}. Nothing is rounded for you: choose one.`, near: [lo, lo + game.PACK_STEP] };
  }
  return { n, why: "", near: [] };
}

/** Asks the program for the chances of the typed amount, once per amount. */
function wantQuote(n: number) {
  if (S.quotes[n]) return;
  S.quotes[n] = { odds: null };
  game.quotePack(n)
    .then((odds) => { S.quotes[n] = { odds }; })
    .catch((e) => { delete S.quotes[n]; S.quotes[n] = { odds: null, err: String(e?.message ?? e) }; })
    .finally(() => render());
}

function oddsRows(odds: [number, number, number, number] | null) {
  const names = ["Common", "Rare", "Epic", "Legendary"];
  return names.map((name, r) => `<div class="line"><b style="color:${RARITY_COLORS[r]};width:90px">${name}</b><div class="grow"><div class="meter"><i style="width:${(odds?.[r] ?? 0) * 1.6}%;background:${RARITY_COLORS[r]}"></i></div></div><b class="num">${odds ? `${odds[r]}%` : "…"}</b></div>`).join("");
}

function packsPage(s: Snapshot) {
  if (!s.player) return setupPanel(s);
  const chips = s.player.chips[S.currency];
  const amt = packAmount();
  const n = amt.n;
  if (n !== null) wantQuote(n);
  const quote = n !== null ? S.quotes[n] : undefined;
  const afford = n !== null && chips >= n;
  const can = s.where === "rollup" && afford && !s.player.packPending && !!quote?.odds;
  const stageHtml = s.player.packPending && !packOpen
    ? `<div class="pack shake"><span>Lapo<br>Pack</span></div><p class="mute" style="text-align:center">A pack is waiting for its random result from the VRF oracle. Your card appears in My Cards when it arrives.</p>${btn("packcheck", "Check now", { cls: "sm" })}`
    : `<div class="pack"><span>Lapo<br>Pack</span></div>`;
  const hint = s.where !== "rollup" ? `You are off the floor. ${btn("enter", "Enter the floor", { cls: "sm go" })}` : n !== null && !afford ? `You have ${fmt(chips)} ${unit()} chips, this pack costs ${fmt(n)}. ${btn("getchips", "Get chips", { cls: "sm get-chips" })}` : "Pack money goes to the jackpot.";
  const picker = `<div class="row" role="group" aria-label="Pack size" style="justify-content:center;margin-top:14px">${game.PACK_QUICK.map((q) => `<button class="chip ${n === q ? "on" : ""}" data-act="packamt" data-arg="${q}" aria-pressed="${n === q}">${fmt(q)}</button>`).join("")}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><label>Chips <input data-in="packAmt" value="${esc(S.packAmt)}" inputmode="numeric" class="field" aria-label="Pack size in chips" style="width:120px"></label><small>${fmt(game.PACK_MIN)} to ${fmt(game.PACK_MAX)}, in steps of ${game.PACK_STEP}</small></div>
    ${amt.why ? `<p class="why" style="text-align:center;margin:8px 0 0">${amt.why}${amt.near.map((v) => ` ${btn("packamt", fmt(v), { arg: String(v), cls: "sm" })}`).join("")}</p>` : ""}`;
  const price = n !== null ? `<p class="mute" style="text-align:center;margin:10px 0 0">You pay exactly <b>${fmt(n)}</b> ${unit()} chips for <b>one card</b>.</p>` : "";
  return `<div class="head"><div><h1>Packs</h1><small>Each draw is random from MagicBlock VRF. More chips improve your chances, and never guarantee a card</small></div></div>
  <div class="grid cols2 wide"><div class="panel" style="text-align:center">${stageHtml}${picker}${price}
    <div class="row" style="justify-content:center;margin-top:14px">${btn("pack", n !== null ? `Open pack · ${fmt(n)} ${unit()} chips` : "Choose a pack size", { cls: "go big", off: !can })}</div>
    <div class="row" style="justify-content:center;margin-top:8px"><small>${hint}</small></div></div>
    <div class="panel"><h2>Your chances${n !== null ? ` at ${fmt(n)} chips` : ""}</h2>
    ${n === null ? `<p class="mute">Choose a valid pack size to see its chances.</p>` : quote?.err ? `<p class="why">Could not ask the program for the chances: ${esc(quote.err)}. The pack stays closed until it answers.</p>` : `<div class="list">${oddsRows(quote?.odds ?? null)}</div>
    <p class="mute" style="margin:8px 0 0">${quote?.odds ? "These numbers were calculated by the program, not by this page. They are chances, not a promise: any pack can give a common card." : "Asking the program…"}</p>`}
    <p class="mute" style="margin-bottom:0">Each of the 8 tokens is equally likely. The card is decided only by the VRF result. The highlight on the opening screen always stops on the same schedule, so it never hints at what you won, and rare cards get no extra pause. There are no hidden near-misses.</p>
    ${S.pulls.length ? `<h3 style="margin-top:14px">Your pulls this session</h3><div class="cards">${S.pulls.slice(0, 6).map((d) => cardWith(d.card, { width: 74 })).join("")}</div>` : ""}</div></div>`;
}

/** Large packs ask once more, showing exactly what will be paid and the chances. */
function packConfirmHtml() {
  const n = packAmount().n;
  const odds = n !== null ? S.quotes[n]?.odds ?? null : null;
  if (n === null || !odds) return "";
  return `<div class="modal-back" data-act="pack-cancel"><div class="modal" role="dialog" aria-label="Confirm pack" data-act="noop">
    <div class="modal-head"><h2>Open a ${fmt(n)}-chip pack?</h2><button class="x" data-act="pack-cancel" aria-label="Close">&times;</button></div>
    <div class="modal-body"><p>You pay exactly <b>${fmt(n)}</b> ${unit()} chips and get <b>one card</b>. Chances, from the program:</p>
    <div class="list">${oddsRows(odds)}</div>
    <p class="mute">Not a guarantee: you can still get a common card. Pack money goes to the jackpot and is not refunded.</p>
    <div class="row" style="margin-top:12px">${btn("pack-go", `Pay ${fmt(n)} chips and open`, { cls: "go" })}<button class="btn" data-act="pack-cancel">Cancel</button></div></div></div></div>`;
}

function marketPage(s: Snapshot) {
  const playing = s.where === "rollup" && !!s.player;
  const p = s.player;
  const me = game.me.publicKey;
  const price = Number(S.sellPrice);
  const valid = Number.isInteger(price) && price >= game.MIN_PRICE && price <= game.MAX_PRICE;
  const fee = valid ? splitSale(price) : null;
  const mine = S.listings.filter((l) => l.seller.equals(me));
  const others = S.listings.filter((l) => !l.seller.equals(me));
  const sell = playing && p ? `<div class="panel"><h2>Sell a card</h2>
    ${p.cards.length ? `<div class="cards">${p.cards.map((c, i) => `<button class="card-btn" data-act="sellpick" data-arg="${i}">${cardWith(c, { width: 96, selected: i === Math.min(S.sellCard, p.cards.length - 1) })}</button>`).join("")}</div>` : "<p class=\"mute\">You have no cards to sell.</p>"}
    <div class="row" style="margin-top:12px"><label>Price <input data-in="sellPrice" value="${esc(S.sellPrice)}" inputmode="numeric" class="field" aria-label="Price in chips"></label><b>${unit()} chips</b>${btn("list", "List card", { cls: "go", off: !valid || !p.cards.length })}</div>
    <p style="margin:10px 0 0" aria-live="polite">${fee ? `Fee 5%: ${fee.fee} chips (${fee.jackpot} to the jackpot, ${fee.house} to the house). <b>You receive ${fmt(fee.seller)} ${unit()} chips.</b>` : `Enter a whole price from ${game.MIN_PRICE} to ${fmt(game.MAX_PRICE)} chips.`}</p>
    <small>A listed card leaves your collection until it sells or you cancel, so it cannot be staked. To change a price, cancel and list again. A buyer always pays exactly the price they saw, or nothing.</small></div>` : `<div class="panel"><h2>Sell a card</h2><p class="mute">Enter the floor to buy and sell. ${btn("go", "Go to Play", { arg: "play", cls: "sm" })}</p></div>`;
  const listing = (l: Listing, mineRow: boolean) => {
    const u = l.currency === 0 ? "SOL" : "USDT";
    let action: string;
    if (mineRow) action = btn("cancel", "Cancel listing", { arg: l.slot });
    else {
      const why = !playing ? "Enter the floor to buy" : p!.chips[l.currency] < l.price ? `Need ${fmt(l.price)} ${u} chips` : p!.cards.length + p!.escrowed >= MAX_CARDS ? "No free card slot" : "";
      action = btn("buy-card", why || `Buy for ${fmt(l.price)} ${u}`, { arg: [l.address, l.price, l.currency, l.card.token, l.card.rarity].join("|"), cls: "go sm", off: !!why });
    }
    return `<div class="listing">${cardWith(l.card, { width: 150 })}<div class="listing-foot"><b>${fmt(l.price)} ${u} chips</b><small>${esc(short(l.seller.toBase58()))}</small>${action}</div></div>`;
  };
  return `<div class="head"><div><h1>Market</h1><small>Cards for chips on the rollup. SOL chips and test USDT chips never mix.</small></div></div>
    ${sell}
    <h2 style="margin:18px 0 10px">Your listings</h2><div class="cards">${mine.map((l) => listing(l, true)).join("") || "<p class=\"mute\">None.</p>"}</div>
    <h2 style="margin:18px 0 10px">For sale</h2><div class="cards">${others.map((l) => listing(l, false)).join("") || "<p class=\"mute\">Nothing for sale right now.</p>"}</div>`;
}

function whereText(s: Snapshot) {
  return s.where === "rollup" ? "On the floor (rollup)" : s.where === "base" ? "In the cashier (devnet)" : s.where === "none" ? "Not joined" : "Moving between layers";
}

function cashierPage(s: Snapshot) {
  const wallet = connectedWallet();
  const u = unit();
  const chips = chipsOf(s);
  const costPer = S.currency === 0 ? 0.05 : 5;
  const atTable = s.myTable?.status === "waiting" && s.myTable.currency === S.currency ? s.myTable.stake : 0;
  return `<div class="head"><div><h1>Cashier</h1><small>Move money between your wallets and chips</small></div></div>
  <div class="balances">
    <div class="panel"><h3>Connected wallet${wallet ? ` · ${esc(wallet.name)}` : ""}</h3><div class="big num">${wallet ? (S.phantomSol === null ? "…" : (S.phantomSol / 1e9).toFixed(4) + " SOL") : "not connected"}</div><small>${wallet ? `<code>${short(wallet.address)}</code> · yours, kept separate` : "Connect Phantom to send devnet SOL to your game wallet"}</small></div>
    <div class="panel"><h3>Game wallet (in this browser)</h3><div class="big num">${(s.sol / 1e9).toFixed(4)} SOL</div><small>${s.usdt.toFixed(2)} test USDT · <a href="${explorerAccount(game.me.publicKey)}" target="_blank" rel="noopener"><code>${short(game.me.publicKey.toBase58())}</code></a></small></div>
    <div class="panel"><h3>Your ${u} chips</h3><div class="big num">${fmt(chips)}</div><small>${whereText(s)}${atTable ? ` · ${fmt(atTable)} more at your open table` : ""}</small></div></div>
  <div class="grid cols2 wide">
  <div class="panel"><h2>Wallets</h2>
    <p class="mute" style="margin:0 0 10px">Your <b>game wallet</b> is a small devnet-only wallet kept in this browser, so battles never pop up a signature request. Your own wallet only sends it devnet SOL, and takes it back when you withdraw. Never send the game wallet real funds.</p>
    <div class="row">${wallet ? [0.1, 0.2, 0.5].map((v) => btn("fund", `Send ${v} SOL`, { arg: v })).join("") + btn("withdraw", "Withdraw SOL back", { off: s.sol <= 5000 }) + btn("disconnect", "Disconnect", { cls: "sm" })
      : btn("connect", "Connect wallet", { cls: "go" }) + `<button class="btn" data-act="copy">Copy game address</button><a class="btn" href="https://faucet.solana.com" target="_blank" rel="noopener">Devnet faucet</a>`}</div>
    ${wallet ? "" : `<div class="row" style="margin-top:10px"><input data-in="withdrawTo" class="field wide-field" placeholder="Withdraw SOL to this devnet address" value="${esc(S.withdrawTo)}" aria-label="Withdraw address">${btn("withdraw-to", "Withdraw SOL", { off: s.sol <= 5000 || !S.withdrawTo.trim() })}</div>`}
    <small>In Phantom, turn on Settings → Developer Settings → Testnet Mode so it uses devnet.</small></div>
  <div class="panel"><h2>Chips</h2>
    <div class="kv"><span>Rate</span><span>500 chips = ${costPer} ${S.currency === 0 ? "SOL" : "test USDT"}</span></div>
    ${!s.player ? `<div class="row">${btn("enter-game", "Enter the game", { cls: "go" })}</div>` : `
    <div class="row" role="group" aria-label="Amount of chips">${[500, 1000, 2500].map((n) => `<button class="chip ${S.buy === n ? "on" : ""}" data-act="buyamt" data-arg="${n}" aria-pressed="${S.buy === n}">${fmt(n)}</button>`).join("")}</div>
    <div class="row" style="margin-top:10px">${btn("getchips", `Buy ${fmt(S.buy)} chips`, { cls: "go" })}${btn("cashout-flow", `Cash out ${fmt(chips)} chips`)}${s.where === "base" ? btn("enter", "Enter the floor", { cls: "go" }) : ""}${S.currency === 1 ? btn("faucet", "Get 100 test USDT") : ""}</div>
    <small>Buying and cashing out happen off the floor. These buttons walk you through it step by step and ask before cancelling anything.</small>`}</div></div>
  <div class="panel" style="margin-top:16px"><small>Recent activity is in the menu on the left. Program <a href="${explorerAccount(PROGRAM_ID)}" target="_blank" rel="noopener"><code>${PROGRAM_ID}</code></a></small></div>`;
}

/** The guided buy / cash-out flow. It says what blocks each step and gives a button for it. Nothing is cancelled without a click. */
function flowHtml(s: Snapshot): string {
  const f = S.flow!;
  const u = unit();
  const me = game.me.publicKey;
  const wallet = connectedWallet();
  const buy = f.goal === "buy";
  const p = s.player;
  const chips = p ? p.chips[S.currency] : 0;
  const onFloor = s.where === "rollup", moving = s.where === "mixed", onBase = s.where === "base";
  const feeLamports = 10_000_000; // 0.01 SOL kept for network fees
  const needLamports = (S.currency === 0 ? S.buy * game.LAMPORTS_PER_CHIP : 0) + feeLamports;
  const solOk = s.sol >= needLamports;
  const usdtOk = S.currency === 0 || s.usdt >= S.buy / 100;
  const done = buy ? f.bought : f.cashed;
  const fundsOk = done || !buy || (solOk && usdtOk);
  const mine = S.listings.filter((l) => l.seller.equals(me) && l.active);

  // What stops the player from leaving the floor, each with its own fix.
  const blockers: string[] = [];
  if (onFloor || moving) {
    for (const t of s.battles) blockers.push(`<div class="why"><b>A battle is running</b> (${esc(TIERS[STAKES.indexOf(t.stake)] ?? "")} table). It settles about a minute after it started and then you can leave. Nothing to cancel.</div>`);
    if (s.myTable?.status === "botpending") blockers.push(`<div class="why"><b>The Bot is taking your seat.</b> The random result arrives in a few seconds; this page updates by itself.</div>`);
    if (s.myTable?.status === "waiting") blockers.push(`<div class="why"><b>Your table is open</b> with ${TOKEN_INFO[s.myTable.cardA.token].ticker} and ${fmt(s.myTable.stake)} chips on it.</div>${btn("close", "Cancel my table (card and chips come back)", { cls: "sm" })}`);
    for (const l of mine) blockers.push(`<div class="why"><b>A card is listed</b> on the market: ${TOKEN_INFO[l.card.token].ticker} ${RARITY_NAMES[l.card.rarity]} for ${fmt(l.price)} chips.</div>${btn("cancel", "Cancel listing (card comes back)", { arg: l.slot, cls: "sm" })}`);
    if (p?.packPending) blockers.push(`<div class="why"><b>A pack is still being drawn.</b> The random result arrives in a few seconds; this page updates by itself.</div>`);
    if (!blockers.length && p && p.escrowed > 0) blockers.push(`<div class="why"><b>A card is held on the floor</b> that this page cannot name yet. Wait a few seconds for it to refresh; if it stays, tell us which action you did last.</div>`);
  }
  const clear = !blockers.length;

  const phantomEnough = S.phantomSol !== null && S.phantomSol >= Math.max(0, needLamports - s.sol) + 5000;
  const topup = Math.max(0.05, Math.ceil(((needLamports - s.sol) / 1e9) * 100) / 100);
  const fundText = !usdtOk
    ? `<div class="why">You need ${(S.buy / 100).toFixed(2)} test USDT and have ${s.usdt.toFixed(2)}.</div>${btn("faucet", "Get 100 test USDT", { cls: "sm" })}`
    : `<div class="why">Your game wallet has ${(s.sol / 1e9).toFixed(4)} SOL. ${fmt(S.buy)} chips need ${(needLamports / 1e9).toFixed(4)} SOL (including network fees).${wallet ? ` Your ${esc(wallet.name)} has ${S.phantomSol === null ? "…" : (S.phantomSol / 1e9).toFixed(4)} SOL.` : ""}</div>` +
      (wallet ? btn("fund", `Send ${topup} SOL from ${esc(wallet.name)}`, { arg: topup, cls: "sm", off: !phantomEnough }) + (phantomEnough ? "" : `<div class="why down">${esc(wallet.name)} does not have enough devnet SOL (is Testnet Mode on?).</div>`)
        : btn("connect", "Connect wallet", { cls: "sm" }) + ` <button class="btn sm" data-act="copy">Copy game address</button> <a class="btn sm" href="https://faucet.solana.com" target="_blank" rel="noopener">Devnet faucet</a>`);

  const amounts = buy ? `<div class="row" role="group" aria-label="Amount of chips">${[500, 1000, 2500].map((n) => `<button class="chip ${S.buy === n ? "on" : ""}" data-act="buyamt" data-arg="${n}" aria-pressed="${S.buy === n}">${fmt(n)}</button>`).join("")}</div>` : "";
  const goLabel = buy ? `${onFloor || moving ? "Leave the floor and buy" : "Buy"} ${fmt(S.buy)} chips` : `${onFloor || moving ? "Leave the floor and cash out" : "Cash out"} ${fmt(chips)} chips`;
  const goOff = !p || !clear || !fundsOk || (!buy && chips === 0);
  const goWhy = !p ? "Enter the game first." : !clear ? "Fix the item above first." : !fundsOk ? "Add funds first (step 1)." : !buy && chips === 0 ? "You have no chips to cash out." : "";
  const step = (cls: string, n: number, title: string, body: string) =>
    `<li class="${cls}"><span class="tick-dot">${cls === "done" ? "✓" : n}</span><div><b>${title}</b>${body}</div></li>`;
  const stepsHtml = [
    buy ? step(fundsOk ? "done" : "now", 1, fundsOk ? "Game wallet has enough" : "Add funds to your game wallet", fundsOk ? "" : fundText) : "",
    (onFloor || moving) ? step(done ? "done" : clear ? "" : fundsOk ? "now" : "", buy ? 2 : 1, clear ? "Nothing in the way" : "Something is in the way", clear ? `<div class="why">No open table, battle, listing or pending pack.</div>` : blockers.join("")) : "",
    step(done ? "done" : onBase ? "" : "", buy ? 3 : 2, "Leave the floor", `<div class="why">${onBase ? "You are already at the cashier." : "Moves your chips from the rollup back to Solana devnet. It can take up to a minute."}</div>`),
    step(done ? "done" : fundsOk && clear ? "now" : "", buy ? 4 : 3, buy ? `Buy ${fmt(S.buy)} chips` : `Cash out ${fmt(chips)} chips`, buy ? amounts : ""),
    step(done && onFloor ? "done" : done ? "now" : "", buy ? 5 : 4, "Go back to the floor", `<div class="why">You choose this at the end. Nothing is moved back unless you press the button.</div>`),
  ].join("");
  const status = S.status.html ? `<p class="status ${S.status.bad ? "bad" : ""}" role="status">${S.status.html}</p>` : "";
  const finished = done
    ? `<p><b>${buy ? "Chips bought." : "Cashed out."}</b> ${onFloor ? "You are back on the floor." : "Want to go back to the floor to play?"}</p>
       <div class="row">${onFloor ? "" : btn("enter", "Enter the floor again", { cls: "go" })}<button class="btn" data-act="flow-close">${onFloor ? "Done" : "Stay at the cashier"}</button></div>`
    : `<div class="row">${btn("flow-go", goLabel, { cls: "go", off: goOff })}<button class="btn" data-act="flow-close">Not now</button></div>${goOff && goWhy ? `<small>${goWhy}</small>` : ""}`;
  return `<div class="modal-back" data-act="flow-close"><div class="modal flow" role="dialog" aria-label="${buy ? "Get chips" : "Cash out"}" data-act="noop">
    <div class="modal-head"><h2>${buy ? "Get chips" : "Cash out"}</h2><button class="x" data-act="flow-close" aria-label="Close" ${S.busy ? "disabled" : ""}>&times;</button></div>
    <div class="modal-body"><p class="mute" style="margin:0">${buy ? "Chips are bought off the floor, so here is what happens, in order. Nothing is cancelled unless you press its button." : "Chips are cashed out off the floor. Here is what happens, in order."}</p>
    <div class="flow-bal"><div><small>${wallet ? esc(wallet.name) : "Connected wallet"}</small><b>${wallet ? (S.phantomSol === null ? "…" : (S.phantomSol / 1e9).toFixed(3) + " SOL") : "not connected"}</b></div>
      <div><small>Game wallet</small><b>${(s.sol / 1e9).toFixed(3)} SOL</b></div><div><small>${u} chips</small><b>${fmt(chips)}</b></div></div>
    ${status}<ol class="flow-steps">${stepsHtml}</ol>${finished}</div></div></div>`;
}

function jackpotPage(s: Snapshot | null) {
  const streak = s?.player?.streak ?? 0;
  const dots = Array.from({ length: JACKPOT_STREAK }, (_, i) => `<i class="${i < streak ? "on" : ""}"></i>`).join("");
  return `<div class="head"><div><h1>Jackpot</h1><small>Win ${JACKPOT_STREAK} battles in a row and the whole pot is yours</small></div></div>
  <section class="jackpot-hero"><div><small>${unit()} jackpot</small><div class="jp num">${s ? fmt(s.jackpot[S.currency]) : "…"} <span>chips</span></div>
    <small>${S.currency === 0 ? "test USDT" : "SOL"} jackpot: ${s ? fmt(s.jackpot[S.currency === 0 ? 1 : 0]) : "…"} chips · paid in the same currency it was won in</small></div>
    <div><small>Your streak</small><div class="streak">${dots}</div><b>${streak} of ${JACKPOT_STREAK}</b>${s?.player ? `<br><small>${s.player.wins} won · ${s.player.losses} lost</small>` : ""}</div></section>
  <div class="tiles" style="margin-top:14px">
    <div class="tile gold"><div class="ico">${ICONS.jackpot}</div><h3>How it fills</h3><p>80% of the 5% fee on every battle and market sale, plus all pack money, goes into the jackpot.</p></div>
    <div class="tile"><div class="ico">${ICONS.play}</div><h3>How to win it</h3><p>Win ${JACKPOT_STREAK} battles straight. A loss resets your streak. A draw or refund is not a win.</p></div>
    <div class="tile"><div class="ico">${ICONS.cashier}</div><h3>What you get</h3><p>The full pot as chips, then the streak restarts. Chips can be cashed out like any others.</p></div>
    <div class="tile"><div class="ico">${ICONS.help}</div><h3>Known limit</h3><p>One person using two wallets could pass wins between them. This is a hackathon game, on devnet only.</p></div></div>`;
}

function howPage() {
  const step = (n: number, h: string, t: string) => `<div class="tile"><div class="ico num">${n}</div><h3>${h}</h3><p>${t}</p></div>`;
  return `<div class="head"><div><h1>How to play</h1><small>Lapo Cards runs on Solana devnet with test tokens that have no value</small></div></div>
  <div class="tiles">${step(1, "Connect and join", "Connect Phantom (or another Solana wallet) set to devnet, then press Enter the game. A small game wallet is made in your browser so battles need no popups.")}
    ${step(2, "Buy chips", "500 chips cost 0.05 SOL or 5 test USDT. The two chip balances never mix. Enter the floor to move onto the rollup.")}
    ${step(3, "Open a pack", `100 to 10,000 chips (steps of 100) for one random card from MagicBlock VRF. At 100 chips the chances are 60 Common, 25 Rare, 12 Epic, 3 Legendary; more chips improve them and never guarantee anything. The Packs page shows the exact chances the program calculates.`)}
    ${step(4, "Battle", "Open a table or challenge one. Pick a card and call the price up or down. After 60 seconds the better move wins the pot minus 5%, and both cards.")}</div>
  <div class="grid cols2 wide" style="margin-top:16px">
    <div class="panel"><h2>How a battle is scored</h2><p class="mute">Score = the real price move in your chosen direction (in basis points, 1 bp = 0.01%) + your card's rarity bonus. Common +0, Rare +1, Epic +3, Legendary +6 bp. Prices come from the MagicBlock oracle; the final price is read when the battle is settled, a moment after the timer. A MagicBlock crank settles the battle at the timer, so nobody can pick a better moment. The end price is the first oracle update after the timer (within 0.3 seconds), and if there is none both players get a refund.</p>
      <p class="mute" style="margin-bottom:0">Low-priced tokens such as BONK and PEPE move in coarse price steps (the oracle price has 8 decimals), so their scores jump in larger steps.</p></div>
    <div class="panel"><h2>Fees and the market</h2><p class="mute">Every pot and every market sale pays a 5% fee. 80% of it feeds the jackpot, 20% goes to the house. You see the fee and what you receive before you list or stake.</p>
      <p class="mute" style="margin-bottom:0">Practice mode is a simulation with made-up prices. Everything else here runs on devnet, and every action shows its transaction link.</p></div></div>
  <div class="row" style="margin-top:16px"><a class="btn big" href="practice.html">Try practice mode (simulated)</a></div>`;
}

// ---------- rendering ----------

function modalHtml() {
  const wallets = browserWallets();
  return `<div class="modal-back" data-act="close-modal"><div class="modal" role="dialog" aria-label="Connect wallet" data-act="noop">
    <div class="modal-head"><h2>Connect a wallet</h2><button class="x" data-act="close-modal" aria-label="Close">&times;</button></div>
    <div class="modal-body"><p class="mute">Used only to send devnet SOL to your game wallet and take it back. Your wallet never signs game moves.</p>
    ${wallets.length ? wallets.map((w) => `<button class="btn wal" data-act="pick-wallet" data-arg="${esc(w.name)}">${w.icon ? `<img src="${esc(w.icon)}" alt="" width="24" height="24">` : ""}${esc(w.name)}</button>`).join("")
      : `<p>No Solana wallet found in this browser. Install <a href="https://phantom.com" target="_blank" rel="noopener">Phantom</a> or Solflare, then reload this page.</p>`}
    <div class="row" style="margin-top:12px"><button class="btn" data-act="close-modal">Close</button></div></div></div></div>`;
}

function activityHtml() {
  return `<div class="modal-back" data-act="close-activity"><div class="modal" role="dialog" aria-label="Recent activity" data-act="noop">
    <div class="modal-head"><h2>Recent activity</h2><button class="x" data-act="close-activity" aria-label="Close">&times;</button></div>
    <div class="modal-body">${S.history.length ? `<ul class="hist">${S.history.slice(0, 50).map((h) => `<li>${h}</li>`).join("")}</ul>` : `<p class="mute">Nothing has happened in this browser yet. Every move you make is listed here with its transaction link.</p>`}
    <div class="row" style="margin-top:12px"><button class="btn" data-act="close-activity">Close</button></div></div></div></div>`;
}

/** Recent activity survives a reload: it is kept in this browser, per game wallet, the latest 50 entries. */
let historyLoaded = false;
function syncHistory() {
  try {
    const key = `lapo-activity-${game.me.publicKey.toBase58()}`;
    if (!historyLoaded) { historyLoaded = true; const old = JSON.parse(localStorage.getItem(key) ?? "[]"); if (Array.isArray(old)) S.history = [...S.history, ...old.filter((x) => typeof x === "string" && !S.history.includes(x))]; }
    localStorage.setItem(key, JSON.stringify(S.history.slice(0, 50)));
  } catch { /* storage may be blocked: the list then lives for this visit only */ }
}

let lastHtml = "";
let lastLayer = "";
function render() {
  installArt();
  const s = S.snap, r = route();
  const wallet = connectedWallet();
  const joined = !!s?.player;
  const page = (() => {
    if (r === "home") return homePage(s);
    if (r === "jackpot") return jackpotPage(s);
    if (r === "how") return howPage();
    if (!s) return `<p class="mute">Connecting to devnet…</p>`;
    if (r === "play") return playPage(s);
    if (r === "cards") return cardsPage(s);
    if (r === "packs") return packsPage(s);
    if (r === "market") return marketPage(s);
    return cashierPage(s);
  })();
  setBattle(!!s?.battles.length);
  const statusHtml = S.status.html ? `<p class="status ${S.status.bad ? "bad" : ""}" role="status" aria-live="polite">${S.status.html}</p>` : "";
  syncHistory();
  const html = shellHtml({
    route: r, wallet: wallet?.address ?? (joined ? game.me.publicKey.toBase58() : null), walletKind: wallet ? "wallet" : "game",
    chips: joined ? chipsOf(s!) : null, currency: S.currency,
    badges: s?.battles.length ? { play: "LIVE" } : s && s.openTables.length ? { play: String(s.openTables.length) } : undefined,
    sound: { open: S.soundOpen, ...getPrefs() },
    activity: S.history,
    lowChips: joined && chipsOf(s!) < PACK_PRICE && r !== "cashier",
  }, `${statusHtml}${openNote(s, r)}${page}`);
  // Pop-ups live in their own layer, so a price tick behind them never restarts their animation.
  const layer = (S.modal ? modalHtml() : "") + (S.activityOpen ? activityHtml() : "") + (S.packConfirm ? packConfirmHtml() : "") + (S.flow && s?.player ? flowHtml(s) : "") + (S.result ? resultHtml(S.result) : "");
  if (layer !== lastLayer) { lastLayer = layer; $("layer").innerHTML = layer; }
  document.documentElement.classList.toggle("lock", !!layer);
  if (html === lastHtml) return;
  lastHtml = html;
  // Keep typing focus when the page is redrawn.
  const a = document.activeElement as HTMLInputElement | null;
  const keep = a?.dataset?.in ? { id: a.dataset.in, at: a.selectionStart } : null;
  $("root").innerHTML = html;
  if (keep) { const el = document.querySelector<HTMLInputElement>(`[data-in="${keep.id}"]`); el?.focus(); if (keep.at !== null) el?.setSelectionRange(keep.at, keep.at); }
}

let reading = false;
let listingsAt = 0;
async function refresh() {
  if (reading) return;
  reading = true;
  try {
    const before = S.snap;
    const snap = await game.read();
    const w = connectedWallet();
    S.phantomSol = w ? await game.balanceOf(w.address).catch(() => S.phantomSol) : null;
    if (route() === "market" || route() === "cards" || Date.now() - listingsAt > 10_000) {
      S.listings = await game.listings().catch(() => S.listings);
      listingsAt = Date.now();
    }
    S.snap = snap;
    trackBattle(before, snap);
    if (S.sel >= (snap.player?.cards.length ?? 0)) S.sel = 0;
    render();
    ensureCrank(snap);
    autoSettle(snap);
  } catch (e) {
    status(`Network is slow or unreachable, retrying… <small>${esc(e instanceof Error ? e.message : String(e))}</small>`, true);
  } finally {
    reading = false;
  }
}

/** Records the score history while a battle runs, and shows the outcome when it ends. */
function trackBattle(before: Snapshot | null, after: Snapshot) {
  const now = Date.now() / 1000;
  const t = after.battles[0];
  if (t) {
    const key = t.address + (t.endSlot ?? t.endsAt);
    if (!S.seenBattles.has(key)) { S.seenBattles.add(key); S.joinedAt = Date.now(); sfx("stake"); }
    // The player's record as the battle starts. Comparing against it, not against the previous tick, keeps the result right
    // even when one read caught the table before settlement and the player after it.
    if (after.player && battleBase?.key !== key) battleBase = { key, wins: after.player.wins, losses: after.player.losses, streak: after.player.streak, chips: [...after.player.chips] };
    if (!S.series || S.series.key !== key) S.series = { key, a: [], b: [] };
    const sc = liveScores(t, after.prices);
    if (sc.a && sc.b && now <= game.endsAtSec(t) + 1) {
      S.series.a.push([now, Number(sc.a.total) / 1e4]);
      S.series.b.push([now, Number(sc.b.total) / 1e4]);
    }
    lastBattle = { t, prices: after.prices, mine: t.creator.equals(game.me.publicKey) };
    return;
  }
  const b = after.player;
  const a = battleBase && b ? { wins: battleBase.wins, losses: battleBase.losses, chips: battleBase.chips, streak: battleBase.streak } : null;
  if (!lastBattle || !a || !b || !before!.battles.length) return;
  // The ended battle's own start record, even if a later one began since.
  const keyEnded = lastBattle.t.address + (lastBattle.t.endSlot ?? lastBattle.t.endsAt);
  if (battleBase?.key !== keyEnded) return;
  const { t: ended, mine } = lastBattle;
  // Fresh prices read just after settlement: a closer match to the price the program used than the last tick of the battle.
  const sc = liveScores(ended, after.prices);
  const [me, them] = mine ? [sc.a, sc.b] : [sc.b, sc.a];
  // Equal scores are a draw. Anything else without a winner means no fair end price arrived, and both were refunded.
  const equal = !!(me && them && me.total === them.total);
  const late = ended.endSlot === null ? Date.now() / 1000 > ended.endsAt + SETTLE_WINDOW : !equal;
  const fee = splitPot(ended.stake);
  const vsBot = game.isBot(ended.challenger);
  // Battles against the Bot do not change wins or losses, so the chips tell the story: payout = win, stake back = refund or draw, nothing = loss.
  const gain = b.chips[ended.currency] - a.chips[ended.currency];
  const kind = vsBot ? (gain >= fee.payout ? "win" : gain === 0 ? "lose" : late ? "refund" : "draw")
    : b.wins > a.wins ? "win" : b.losses > a.losses ? "lose" : late ? "refund" : "draw";
  const jackpotHit = !vsBot && kind === "win" && a.streak + 1 >= JACKPOT_STREAK;
  S.result = {
    kind, mine: mine ? ended.cardA : ended.cardB, theirs: mine ? ended.cardB : ended.cardA,
    text: kind === "win" ? `+${fmt(fee.payout)} chips${jackpotHit ? " and the JACKPOT" : ""} · you keep both cards`
      : kind === "lose" ? `You lost ${fmt(ended.stake)} chips and your card` : kind === "refund" ? (ended.endSlot === null ? "Nobody settled within 15 seconds, so both stakes and cards were returned" : "No fair end price arrived in time, so both stakes and cards were returned") : "Equal scores: stakes and cards returned",
    mineScore: me ? bp(me.total) : "n/a", theirScore: them ? bp(them.total) : "n/a",
  };
  sfx(kind === "win" ? (jackpotHit ? "jackpot" : "win") : kind === "lose" ? "lose" : "even");
  S.history.unshift(`Battle: ${kind === "win" ? "won" : kind === "lose" ? "lost" : kind === "refund" ? "refunded" : "draw"} (${S.result.text})`);
  lastBattle = null;
  S.series = null;
}

const crankTried = new Set<string>();
/** Makes sure a live battle has its crank. Anyone may schedule it, so both players' browsers try. */
function ensureCrank(s: Snapshot) {
  for (const t of s.battles) {
    if (t.endSlot === null) continue;
    const key = t.address + t.endSlot;
    if (crankTried.has(key)) continue;
    if (game.slotsPastEnd(t) > -150) { crankTried.add(key); if (!S.cranks.has(key)) S.cranks.set(key, "failed"); continue; } // too close to the end to schedule
    crankTried.add(key);
    game.hasCrank(t)
      .then((has) => has ? "ok" as const : game.scheduleSettle(t).then(() => { S.history.unshift("Settle crank scheduled"); return "ok" as const; }))
      .catch((e) => { S.history.unshift(`Settle crank not scheduled: ${esc(String(e?.message ?? e))}. The battle can still be settled by hand.`); return "failed" as const; })
      .then((state) => { S.cranks.set(key, state); render(); });
  }
}

const settleTried = new Map<string, number>();
/** A fallback only: the crank normally settles at the timer. Anyone may call settle, and the end price does not depend on who does. */
function autoSettle(s: Snapshot) {
  const now = Date.now();
  for (const t of s.battles) {
    const key = t.address + (t.endSlot ?? t.endsAt);
    if (S.busy || (settleTried.get(key) ?? 0) > now - 1500) continue;
    if (t.endSlot === null) {
      const sec = now / 1000;
      if (sec < t.endsAt + 1 || sec > t.endsAt + SETTLE_WINDOW || settleTried.has(key)) continue;
    } else if (game.slotsPastEnd(t) < 45) continue; // the crank settles about 30-40 slots after the end; this only covers a missed crank
    settleTried.set(key, now);
    game.settle(t).then((sig) => { S.history.unshift(`Settled · ${link(sig, true)}`); if (S.result) S.result.signature = sig; }).catch(() => {}).finally(refresh);
  }
}

// ---------- actions ----------

const ACTIONS: Record<string, (arg: string) => void> = {
  go: (a) => { location.hash = a; },
  currency: (a) => { S.currency = Number(a) as 0 | 1; },
  pick: (a) => { S.sel = Number(a); sfx("flip"); },
  sound: () => { S.soundOpen = !S.soundOpen; },
  snd: (a) => { setPref(a as "music" | "fx", !getPrefs()[a as "music" | "fx"]); },
  sellpick: (a) => { S.sellCard = Number(a); },
  tier: (a) => { S.tier = Number(a); },
  dir: (a) => { S.up = a === "up"; sfx(S.up ? "up" : "down"); },
  filter: (a) => { S.filter = Number(a); },
  buyamt: (a) => { S.buy = Number(a); },
  getchips: () => { S.flow = { goal: "buy", bought: false, cashed: false }; S.status = { html: "", bad: false }; listingsAt = 0; refresh(); },
  "cashout-flow": () => { S.flow = { goal: "cashout", bought: false, cashed: false }; S.status = { html: "", bad: false }; listingsAt = 0; refresh(); },
  "flow-close": () => { if (S.busy) return; S.flow = null; S.status = { html: "", bad: false }; },
  "flow-go": () => {
    const f = S.flow;
    if (!f) return;
    act(f.goal === "buy" ? `Buy ${fmt(S.buy)} chips` : "Cash out", async () => {
      let s = S.snap!;
      if (s.where === "rollup" || s.where === "mixed") await game.leaveFloor();
      s = await game.read();
      if (s.where !== "base") throw new Error("you are not off the floor yet. Wait a few seconds and press the button again");
      const sig = f.goal === "buy" ? await game.buy(S.currency, S.buy) : await game.cashOut(S.currency, s.player!.chips[S.currency]);
      if (f.goal === "buy") f.bought = true; else f.cashed = true;
      return sig;
    }, { rollup: false });
  },
  connect: () => { S.modal = true; },
  noop: () => {},
  "close-modal": () => { S.modal = false; },
  activity: () => { S.activityOpen = true; document.body.classList.remove("nav-open"); },
  "close-activity": () => { S.activityOpen = false; },
  "close-result": () => { S.result = null; },
  "pick-wallet": (name) => { S.modal = false; act(`Connect ${name}`, async () => { await connectWallet(name); }, { done: () => "Wallet connected." }); },
  disconnect: () => { act("Disconnect", async () => { await disconnectWallet(); }, { done: () => "Wallet disconnected." }); },
  copy: () => navigator.clipboard.writeText(game.me.publicKey.toBase58()).then(() => status("Game wallet address copied."), () => status("Could not copy. Select the address instead.", true)),
  fund: (v) => act(`Send ${v} SOL to your game wallet`, () => topUp(game.me.publicKey, Math.round(Number(v) * 1e9)), { rollup: false }),
  withdraw: () => { const w = connectedWallet(); if (w) act("Withdraw SOL to your wallet", () => game.withdraw(w.address), { rollup: false }); },
  "withdraw-to": () => act("Withdraw SOL", () => game.withdraw(S.withdrawTo), { rollup: false }),
  "enter-game": () => act("Enter the game", async () => {
    let s = S.snap!;
    const w = connectedWallet();
    if (s.sol < 0.03 * 1e9) {
      if (!w) throw new Error("your game wallet has no devnet SOL: connect a wallet or use the faucet");
      await topUp(game.me.publicKey, 200_000_000);
      for (let i = 0; i < 20 && (await game.read()).sol < 0.03 * 1e9; i++) await new Promise((r) => setTimeout(r, 800));
    }
    s = await game.read();
    if (s.where === "none") return game.join();
  }, { rollup: false }),
  cashout: () => act("Cash out", () => game.cashOut(S.currency, S.snap!.player!.chips[S.currency]), { rollup: false }),
  faucet: () => act("Test USDT faucet", game.faucet, { rollup: false }),
  enter: () => act("Enter the floor", game.enterFloor, { rollup: false }),
  leave: () => act("Leave the floor (can take a minute)", game.leaveFloor),
  packamt: (v) => { S.packAmt = v; },
  "pack-cancel": () => { S.packConfirm = false; },
  "pack-go": () => { S.packConfirm = false; ACTIONS.packnow(""); },
  pack: () => {
    if (S.busy || packOpen) return;
    const n = packAmount().n;
    if (n === null || !S.quotes[n]?.odds) return;
    if (n >= PACK_CONFIRM_AT) { S.packConfirm = true; return; }
    ACTIONS.packnow("");
  },
  packnow: () => {
    if (S.busy || packOpen) return;
    const amount = packAmount().n;
    if (amount === null) return;
    const currency = S.currency;
    let drawn: Draw | null = null;
    sfx("shuffle");
    // The result promise starts the highlight at once and stops it only when the real card arrives.
    const result = (async () => {
      const request = await game.requestPack(currency, amount);
      try { drawn = await game.finishDraw(request, 30_000); }
      catch { throw new Error("The random result has not arrived yet, so no card is shown. Your pack is paid for and still pending: your card will appear in My Cards as soon as the VRF oracle answers. Nothing was lost."); }
      S.snap = await game.read().catch(() => S.snap);
      return { card: drawn.card, links: `Verify this draw: ${link(request, true, "request")}${drawn.callback ? ` · ${link(drawn.callback, true, "VRF callback")}` : ""}` };
    })();
    packOpen = true;
    void playPack(result, {
      canAgain: () => { const p = S.snap?.player; return !!p && S.snap!.where === "rollup" && p.chips[S.currency] >= amount && !p.packPending; },
      again: () => ACTIONS.pack(""),
    }).finally(() => { packOpen = false; render(); });
    act("Open pack", async () => { await result; S.pulls.unshift(drawn!); }, { done: () => `You drew ${drew(drawn!.card)}.` });
  },
  packcheck: () => act("Check pack", async () => { const d = await game.finishDraw("", 20_000); S.pulls.unshift(d); }, { done: () => "Your card arrived: see My Cards." }),
  open: () => { sfx("stake"); act("Open table", () => game.openTable(S.currency, S.tier, S.sel, S.up)); },
  close: () => act("Cancel table", game.closeTable),
  share: async () => {
    const t = S.snap?.myTable;
    if (!t) return;
    const link = shareLink(t.address);
    try { await navigator.clipboard.writeText(link); status("Link copied. Anyone who opens it lands on your table."); }
    catch { status(`Copy this link: <code>${esc(link)}</code>`); }
    render();
  },
  "dismiss-note": (a) => { S.dismissed.add(a); },
  playbot: () => { sfx("stake"); act("Play the Bot", async () => {
    const s = S.snap!;
    if (s.botlog.state !== "rollup") await game.joinBotLog(s.botlog.state);
    if (s.myTable?.status !== "waiting") await game.openTable(0, S.tier, S.sel, S.up);
    return game.askBot();
  }); },
  botcancel: () => act("Take my table back", game.cancelBot),
  challenge: (address) => { sfx("stake"); act("Challenge", () => {
    const t = S.snap!.openTables.find((x) => x.address === address);
    if (!t) throw new Error("that table is gone");
    return game.challenge(t, S.sel, S.up);
  }); },
  settle: (address) => act("Settle", () => {
    const t = S.snap!.battles.find((x) => x.address === address);
    if (!t) throw new Error("that battle is already settled");
    return game.settle(t);
  }),
  sell: () => { S.sellCard = S.sel; location.hash = "market"; },
  list: () => act("List card", async () => { const sig = await game.listCard(Math.min(S.sellCard, S.snap!.player!.cards.length - 1), S.currency, Number(S.sellPrice)); sfx("stake"); return sig; }),
  cancel: (slot) => act("Cancel listing", () => game.cancelListing(Number(slot))),
  "buy-card": (seen) => {
    const [address, amount, curr, token, rarity] = seen.split("|");
    const l = S.listings.find((x) => x.address === address);
    if (!l) return status("That card is no longer for sale.", true);
    act("Buy card", async () => {
      const sig = await game.buyCard({ seller: l.seller, slot: l.slot, price: Number(amount), currency: Number(curr), card: { token: Number(token), rarity: Number(rarity) } });
      sfx("sale");
      return sig;
    });
  },
};

// Browsers keep sound off until the player has clicked or tapped once.
for (const type of ["click", "touchend", "keydown"]) document.addEventListener(type, unlock, { passive: true });
document.addEventListener("click", (e) => {
  if (S.soundOpen && !(e.target as HTMLElement).closest(".snd")) { S.soundOpen = false; render(); }
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
  if (!el || (el as HTMLButtonElement).disabled) return;
  ACTIONS[el.dataset.act!]?.(el.dataset.arg ?? "");
  render();
});
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset?.in === "sellPrice") S.sellPrice = el.value;
  if (el.dataset?.in === "packAmt") S.packAmt = el.value;
  if (el.dataset?.in === "withdrawTo") S.withdrawTo = el.value;
  render();
});
addEventListener("hashchange", () => { render(); scrollTo(0, 0); if (route() === "market" || route() === "cards") refresh(); });

wireMenu();
// The last 10 seconds of a battle tick once a second.
setInterval(() => { const t = S.snap?.battles[0]; tickWatcher(t ? Math.ceil(game.endsAtSec(t) - Date.now() / 1000) : null); }, 250);
// The sprite and menu are wired once. Everything else is drawn from state.
onWalletsChanged(() => { reconnect().then(render); render(); });
reconnect().then(render);
render();
refresh();
setInterval(() => {
  render();
  if (S.snap) { ensureCrank(S.snap); autoSettle(S.snap); }
  if (document.visibilityState === "visible") refresh();
}, 1500);
void seat;

// Escape closes the top pop-up, except while a transaction is running (the pack screen handles its own Escape).
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (S.flow) ACTIONS["flow-close"]?.(""); else if (S.modal) ACTIONS["close-modal"]?.(""); else if (S.packConfirm) ACTIONS["pack-cancel"]?.(""); else if (S.activityOpen) ACTIONS["close-activity"]?.(""); else if (S.result) ACTIONS["close-result"]?.(""); else return;
  render();
});
