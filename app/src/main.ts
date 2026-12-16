import "./polyfill";
import { explorerAccount, explorerTx, PROGRAM_ID } from "./chain";
import * as game from "./game";
import { browserWallets, onWalletsChanged, seat, topUp } from "./wallet";
import type { Card, Snapshot, TableState } from "./game";

const { TOKENS, RARITIES, STAKES, TIERS, BONUS, PACK_PRICE, SETTLE_WINDOW } = game;
const $ = (id: string) => document.getElementById(id)!;

let snap: Snapshot | null = null;
let currency = 0, tier = 0, cardIndex = 0, up = true;
let busy = false;
let lastHtml = "";
const history: string[] = [];
const autoSettled = new Set<string>();

const unit = () => (currency === 0 ? "SOL" : "USDT");
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
const link = (sig: string, rollup: boolean, label = "explorer") =>
  `<a href="${explorerTx(sig, rollup)}" target="_blank" rel="noopener">${label}</a>`;

function status(html: string, bad = false) {
  const el = $("status");
  el.innerHTML = html;
  el.hidden = !html;
  el.classList.toggle("bad", bad);
}

/** Runs one action at a time, so a double click cannot send twice. */
async function act(label: string, fn: () => Promise<string | void>, onRollup = true) {
  if (busy) return;
  busy = true;
  render();
  status(`${label}…`);
  try {
    const signature = await fn();
    const done = signature ? `${label}: done · ${link(signature, onRollup)}` : "";
    status(done);
    if (signature) history.unshift(done);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const declined = /reject|declin|cancel/i.test(message);
    status(declined ? `${label}: you declined it in your wallet. Nothing was sent.` : `${label} failed: ${escape(message)}`, true);
  } finally {
    busy = false;
    await refresh();
  }
}

const cardHtml = (c: Card) =>
  `<span class="card r${c.rarity}"><strong>${TOKENS[c.token]}</strong><small>${RARITIES[c.rarity]} · +${Number(BONUS[c.rarity]) / 1e4} bp</small></span>`;
const arrow = (isUp: boolean) => (isUp ? "▲ up" : "▼ down");
const price = (p: bigint | null) =>
  p === null ? "…" : (Number(p) / 1e8).toLocaleString("en-US", { maximumSignificantDigits: 7 });
const bp = (v: bigint) => `${v >= 0n ? "+" : ""}${(Number(v) / 1e4).toFixed(2)} bp`;
const button = (action: string, label: string, opts: { arg?: string | number; off?: boolean; cls?: string } = {}) =>
  `<button data-act="${action}" data-arg="${opts.arg ?? ""}" class="${opts.cls ?? ""}" ${busy || opts.off ? "disabled" : ""}>${label}</button>`;

function walletPanel(s: Snapshot) {
  const wallets = browserWallets();
  const low = s.sol < 0.05 * 1e9;
  return `<section class="panel" style="margin-top:14px">
    <div class="row"><strong>Game wallet${seat === "2" ? " (seat 2)" : ""}</strong>
      <a href="${explorerAccount(game.me.publicKey)}" target="_blank" rel="noopener"><code>${game.me.publicKey}</code></a></div>
    <div class="row" style="margin-top:6px">
      <span>${(s.sol / 1e9).toFixed(4)} devnet SOL · ${s.usdt.toFixed(2)} test USDT</span>
      ${button("copy", "Copy address")}
      ${wallets.map((w) => button("topup", `Send 0.2 SOL from ${escape(w.name)}`, { arg: escape(w.name) })).join("")}
      <a href="https://faucet.solana.com" target="_blank" rel="noopener">Devnet faucet</a>
      ${button("withdraw", "Withdraw SOL", { off: s.sol <= 5000 })}
    </div>
    <small>${low ? "Add at least 0.05 devnet SOL to this address to start. " : ""}This devnet-only key is stored in your browser so battles need no popups. Never send it real funds.</small>
  </section>`;
}

function battleHtml(s: Snapshot, t: TableState) {
  const now = Date.now() / 1000;
  const left = Math.ceil(t.endsAt - now);
  const late = now > t.endsAt + SETTLE_WINDOW;
  const side = (card: Card, isUp: boolean, start: bigint, who: string) => {
    const live = s.prices[card.token];
    return `<div>${cardHtml(card)}<small>${who} · ${arrow(isUp)}</small>
      <div class="score ${live !== null && game.score(start, live, isUp, card.rarity) >= 0n ? "up" : "down"}">
        ${live === null ? "…" : bp(game.score(start, live, isUp, card.rarity))}</div>
      <small>start ${price(start)} · now ${price(live)}</small></div>`;
  };
  const mine = t.creator.equals(game.me.publicKey);
  const clock = left > 0 ? `${left}s` : late ? "expired" : `settle ${Math.max(0, Math.ceil(t.endsAt + SETTLE_WINDOW - now))}s`;
  return `<section class="panel">
    <div class="vs">${side(t.cardA, t.upA, t.startA, mine ? "You" : short(t.creator.toBase58()))}
      <strong>${clock}</strong>
      ${side(t.cardB, t.upB, t.startB, mine ? short(t.challenger.toBase58()) : "You")}</div>
    <div class="row" style="justify-content:center;margin-top:8px">
      ${button("settle", late ? "Refund both" : "Settle", { arg: t.address, off: left > 0, cls: "go" })}
      <small>${t.stake} ${t.currency === 0 ? "SOL" : "USDT"} chips each. Unsettled ${SETTLE_WINDOW}s after the timer, both get a refund.</small>
    </div>
  </section>`;
}

function floorHtml(s: Snapshot) {
  const p = s.player!;
  const chips = p.chips[currency];
  const waiting = s.myTable?.status === "waiting";
  const seated = s.myTable?.status !== "empty";
  const card = p.cards[cardIndex];
  return `
  ${s.battles.length ? `<h2>Live battle</h2>${s.battles.map((t) => battleHtml(s, t)).join("")}` : ""}
  <h2>Your cards</h2>
  <div class="cards">${p.cards.map((c, i) =>
    button("card", cardHtml(c), { arg: i, cls: i === cardIndex ? "on" : "" })).join("") || "<em>No cards. Open a pack.</em>"}</div>
  <div class="row" style="margin-top:10px">
    ${button("pack", `Open pack · ${PACK_PRICE} chips`, { off: chips < PACK_PRICE || p.packPending })}
    <small>Odds: Common 60% · Rare 25% · Epic 12% · Legendary 3%. Each of the 8 tokens is equally likely.</small>
  </div>
  <h2>Take a seat</h2>
  <div class="row">${TIERS.map((name, i) => button("tier", `${name} · ${STAKES[i]}`, { arg: i, cls: i === tier ? "on" : "" })).join("")}</div>
  <div class="row" style="margin:10px 0">
    ${button("dir", "▲ Price goes up", { arg: "up", cls: up ? "on" : "" })}
    ${button("dir", "▼ Price goes down", { arg: "down", cls: up ? "" : "on" })}
    ${waiting
      ? button("close", "Cancel my open table")
      : button("open", "Open a table", { cls: "go", off: seated || !card || chips < STAKES[tier] })}
  </div>
  ${waiting ? `<p>Your ${TIERS[STAKES.indexOf(s.myTable!.stake)]} table is open and waiting for a challenger.</p>` : ""}
  <small>Winner gets the pot minus 5% and keeps both cards. 80% of that 5% feeds the jackpot.</small>
  <h2>Open tables</h2>
  ${s.openTables.map((t) => `<div class="table-row">
      <span><strong>${TOKENS[t.cardA.token]}</strong> ${RARITIES[t.cardA.rarity]} ${arrow(t.upA)} · ${t.stake} ${t.currency === 0 ? "SOL" : "USDT"} chips ·
        <code>${short(t.creator.toBase58())}</code></span>
      ${button("challenge", card ? `Challenge with ${TOKENS[card.token]} ${up ? "▲" : "▼"}` : "Need a card",
        { arg: t.address, cls: "go", off: !card || p.chips[t.currency] < t.stake })}
    </div>`).join("") || "<p><small>No open tables right now. Open one, or use a second browser.</small></p>"}
  <h2>Leave the floor</h2>
  <div class="row">${button("leave", "Leave to cash out", { off: seated || s.battles.length > 0 || p.packPending })}
    <small>Buying and cashing out happen on the base layer.</small></div>`;
}

function cashierHtml(s: Snapshot) {
  const chips = s.player!.chips[currency];
  const per = currency === 0 ? "0.05 SOL" : "5 test USDT";
  const funds = currency === 0 ? s.sol >= 500 * game.LAMPORTS_PER_CHIP : s.usdt >= 5;
  return `<h2>Cashier</h2>
  <div class="row">
    ${button("buy", `Buy 500 chips · ${per}`, { off: !funds })}
    ${button("cashout", `Cash out ${chips} chips`, { off: chips === 0 })}
    ${currency === 1 ? button("faucet", "Get 100 test USDT") : ""}
  </div>
  <div class="row" style="margin-top:14px">${button("enter", "Enter the floor", { cls: "go" })}
    <small>Moves your player and table onto MagicBlock's rollup for fast, gasless play.</small></div>`;
}

function html(s: Snapshot): string {
  const p = s.player;
  const stats = `<div class="stats">
    <div class="stat"><span>Your ${unit()} chips</span><strong>${p ? p.chips[currency] : 0}</strong></div>
    <div class="stat"><span>${unit()} jackpot (5 wins in a row)</span><strong>${s.jackpot[currency]}</strong></div>
    <div class="stat"><span>Won / lost · streak</span><strong>${p ? `${p.wins} / ${p.losses} · ${p.streak}` : "0 / 0 · 0"}</strong></div>
  </div>`;
  let body: string;
  if (s.where === "none")
    body = `<h2>Join</h2><div class="row">${button("join", "Join and get a free SOL card", { cls: "go", off: s.sol < 0.02 * 1e9 })}
      <small>Creates your player and table accounts on devnet.</small></div>`;
  else if (!p) body = "<p>Loading your player…</p>";
  else if (s.where === "rollup") body = floorHtml(s);
  else if (s.where === "mixed") body = `<div class="row">${button("enter", "Finish entering the floor", { cls: "go" })}</div>`;
  else body = cashierHtml(s);
  return `${walletPanel(s)}${stats}${body}
    ${history.length ? `<h2>Your transactions</h2><ul>${history.slice(0, 8).map((h) => `<li>${h}</li>`).join("")}</ul>` : ""}
    <p><small>Program <a href="${explorerAccount(PROGRAM_ID)}" target="_blank" rel="noopener"><code>${PROGRAM_ID}</code></a></small></p>`;
}

function render() {
  if (!snap) return;
  if (snap.player && cardIndex >= snap.player.cards.length) cardIndex = 0;
  // The currency buttons live outside #app.
  for (const i of [0, 1]) $(`cur${i}`).classList.toggle("on", i === currency);
  const next = html(snap);
  // Only touch the page when something changed, so clicks are not swallowed.
  if (next !== lastHtml) $("app").innerHTML = lastHtml = next;
}

let reading = false;
async function refresh() {
  if (reading) return;
  reading = true;
  try {
    const before = snap;
    snap = await game.read();
    report(before, snap);
    render();
    autoSettle(snap);
  } catch (e) {
    status(`Network is slow or unreachable, retrying… <small>${escape(e instanceof Error ? e.message : String(e))}</small>`, true);
  } finally {
    reading = false;
  }
}

/** Says how a battle ended, whoever settled it. */
function report(before: Snapshot | null, after: Snapshot) {
  const a = before?.player, b = after.player;
  if (!a || !b || !before!.battles.length) return;
  const over = before!.battles.filter((t) => !after.battles.some((x) => x.address === t.address));
  if (!over.length) return;
  const message = b.wins > a.wins ? "You won: the pot and both cards are yours."
    : b.losses > a.losses ? "You lost this battle and its card."
    : "Draw or expired: your stake and card were returned.";
  history.unshift(message);
  status(message);
}

/** Settles as soon as the timer ends. Anyone may settle, and only one attempt succeeds. */
function autoSettle(s: Snapshot) {
  const now = Date.now() / 1000;
  for (const t of s.battles) {
    const key = `${t.address}:${t.endsAt}`;
    if (busy || now < t.endsAt + 1 || now > t.endsAt + SETTLE_WINDOW || autoSettled.has(key)) continue;
    autoSettled.add(key);
    // The other player's browser may get there first, which is fine.
    game.settle(t).then((sig) => history.unshift(`Settled · ${link(sig, true)}`)).catch(() => {}).finally(refresh);
  }
}

const actions: Record<string, (arg: string) => void> = {
  currency: (a) => { currency = Number(a); },
  card: (a) => { cardIndex = Number(a); },
  tier: (a) => { tier = Number(a); },
  dir: (a) => { up = a === "up"; },
  copy: () => navigator.clipboard.writeText(game.me.publicKey.toBase58())
    .then(() => status("Address copied."), () => status("Could not copy. Select the address instead.", true)),
  topup: (name) => act(`Send SOL from ${escape(name)}`, () => topUp(name, game.me.publicKey, 200_000_000), false),
  withdraw: () => {
    const to = prompt("Devnet address to send this game wallet's SOL to:");
    if (to) act("Withdraw", () => game.withdraw(to), false);
  },
  join: () => act("Join", game.join, false),
  buy: () => act("Buy 500 chips", () => game.buy(currency, 500), false),
  cashout: () => act("Cash out", () => game.cashOut(currency, snap!.player!.chips[currency]), false),
  faucet: () => act("Test USDT faucet", game.faucet, false),
  enter: () => act("Enter the floor", game.enterFloor, false),
  leave: () => act("Leave the floor (can take a minute)", game.leaveFloor),
  pack: () => act("Open pack", async () => {
    const draw = await game.openPack(currency);
    history.unshift(`Pack: ${RARITIES[draw.card.rarity]} ${TOKENS[draw.card.token]}. Verify this draw: ${link(draw.request, true, "request")}${draw.callback ? ` · ${link(draw.callback, true, "VRF callback")}` : ""}`);
  }),
  open: () => act("Open table", () => game.openTable(currency, tier, cardIndex, up)),
  close: () => act("Cancel table", game.closeTable),
  challenge: (address) => act("Challenge", () => {
    const t = snap!.openTables.find((x) => x.address === address);
    if (!t) throw new Error("that table is gone");
    return game.challenge(t, cardIndex, up);
  }),
  settle: (address) => act("Settle", () => {
    const t = snap!.battles.find((x) => x.address === address);
    if (!t) throw new Error("that battle is already settled");
    return game.settle(t);
  }),
};

document.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-act]");
  if (!el || el.disabled) return;
  actions[el.dataset.act!]?.(el.dataset.arg!);
  render();
});

onWalletsChanged(render);
refresh();
setInterval(() => {
  render(); // countdown
  if (snap) autoSettle(snap); // the settle window is short, even in a background tab
  if (document.visibilityState === "visible") refresh();
}, 1500);
