import "./polyfill";
import * as game from "./game";
import type { Listing, Snapshot } from "./game";
import { $, escape, runner, short, status } from "./ui";
import { seat } from "./wallet";

const { TOKENS, RARITIES, MIN_PRICE, MAX_PRICE } = game;
const unit = (c: number) => (c === 0 ? "SOL" : "USDT");
const cardName = (l: { card: game.Card }) => `${RARITIES[l.card.rarity]} ${TOKENS[l.card.token]}`;

let snap: Snapshot | null = null;
let listed: Listing[] = [];
const { state, act } = runner(() => render(), () => refresh());

const card = $("card") as HTMLSelectElement;
const currency = $("currency") as HTMLSelectElement;
const price = $("price") as HTMLInputElement;
const validPrice = () => {
  const p = Number(price.value);
  return Number.isInteger(p) && p >= MIN_PRICE && p <= MAX_PRICE ? p : null;
};

/** Only rewrites a section when it changed, so clicks and selections survive. */
const cache = new Map<string, string>();
function put(id: string, html: string) {
  if (cache.get(id) !== html) {
    cache.set(id, html);
    $(id).innerHTML = html;
  }
}

function fee() {
  const p = validPrice();
  if (p === null) return `Enter a whole price from ${MIN_PRICE} to ${MAX_PRICE} chips.`;
  const s = game.splitSale(p);
  const c = unit(Number(currency.value));
  return `Fee 5%: ${s.fee} ${c} chips (${s.jackpot} to the jackpot, ${s.house} to the house). <strong>You receive ${s.seller} ${c} chips.</strong>`;
}

function row(l: Listing, button: string) {
  return `<div class="table-row"><span><strong>${cardName(l)}</strong> · ${l.price} ${unit(l.currency)} chips ·
    <code>${short(l.seller.toBase58())}</code></span>${button}</div>`;
}

function render() {
  if (!snap) return;
  const p = snap.player;
  const playing = snap.where === "rollup" && p !== null;
  put("me", playing
    ? `Your chips: <strong>${p!.chips[0]} SOL</strong> · <strong>${p!.chips[1]} USDT</strong> · cards ${p!.cards.length}${seat === "2" ? " (seat 2)" : ""}`
    : `To trade, <a href="./index.html${location.search}">join and enter the floor</a> first.`);
  $("sell").hidden = !playing;
  if (playing) put("card", p!.cards.map((c, i) => `<option value="${i}">${RARITIES[c.rarity]} ${TOKENS[c.token]}</option>`).join(""));
  put("fee", fee());
  ($("list") as HTMLButtonElement).disabled = state.busy || !playing || !p!.cards.length || validPrice() === null;

  const off = state.busy ? "disabled" : "";
  const mine = listed.filter((l) => l.seller.equals(game.me.publicKey));
  put("mine", mine.map((l) => row(l, `<button data-cancel="${l.slot}" ${off}>Cancel</button>`)).join("") || "<p><small>None.</small></p>");

  put("market", listed.filter((l) => !l.seller.equals(game.me.publicKey)).map((l) => {
    const why = !playing ? "Enter the floor to buy"
      : p!.chips[l.currency] < l.price ? `Need ${l.price} ${unit(l.currency)} chips`
      : p!.cards.length + p!.escrowed >= 16 ? "No free card slot"
      : "";
    // The button carries what is on screen. The program rejects the sale if it differs.
    const seen = [l.address, l.price, l.currency, l.card.token, l.card.rarity].join("|");
    return row(l, `<button class="go" data-buy="${seen}" ${off || why ? "disabled" : ""}>${why || `Buy for ${l.price} ${unit(l.currency)}`}</button>`);
  }).join("") || "<p><small>Nothing for sale right now.</small></p>");
}

let reading = false;
async function refresh() {
  if (reading) return;
  reading = true;
  try {
    [snap, listed] = await Promise.all([game.read(), game.listings()]);
    render();
  } catch (e) {
    status(`Network is slow or unreachable, retrying… <small>${escape(e instanceof Error ? e.message : String(e))}</small>`, true);
  } finally {
    reading = false;
  }
}

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const p = validPrice();
  if (p !== null) act("List card (first time in a slot takes longer)", () => game.listCard(Number(card.value), Number(currency.value), p));
});
for (const el of [price, currency]) el.addEventListener("input", render);

document.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-buy], button[data-cancel]");
  if (!el || el.disabled) return;
  if (el.dataset.cancel !== undefined) return void act("Cancel listing", () => game.cancelListing(Number(el.dataset.cancel)));
  const [address, amount, curr, token, rarity] = el.dataset.buy!.split("|");
  const l = listed.find((x) => x.address === address);
  if (!l) return status("That card is no longer for sale.", true);
  act("Buy card", () => game.buyCard({
    seller: l.seller, slot: l.slot, price: Number(amount), currency: Number(curr),
    card: { token: Number(token), rarity: Number(rarity) },
  }));
});

($("back") as HTMLAnchorElement).href = `./index.html${location.search}`;
refresh();
setInterval(() => document.visibilityState === "visible" && refresh(), 2000);
