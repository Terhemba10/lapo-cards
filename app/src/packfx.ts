// The pack-opening screen: all 8 token cards, a highlight that runs while the random result is awaited,
// slows down on a fixed schedule and stops on the real result, then that card grows and flips.
// The timing never depends on the card that was won, so rare cards get no extra drama.
import { cardHtml, RARITY_BONUS_BP, RARITY_NAMES } from "./card";
import { TOKEN_INFO } from "./art";
import { revealSound, sfx, suspense, tickAt } from "./audio";

export interface PackResult { card: { token: number; rarity: number }; links: string }

const FAST_MS = 85;
/** Gaps between the last jumps. The same every time. */
const SLOW_MS = [95, 110, 130, 155, 185, 225, 280, 350];
const MIN_SPIN_MS = 1200;
const HOLD_MS = 300;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let open = false;

/** Shows the reveal at once and resolves when the player closes it. `result` rejects with a plain message if no card arrives. */
export function playPack(result: Promise<PackResult>, o: { again?: () => void; canAgain: () => boolean }): Promise<void> {
  if (open) return Promise.resolve();
  open = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.createElement("div");
  root.className = "pk";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Opening a pack");
  const tiles = Array.from({ length: 8 }, (_, i) => {
    const t = TOKEN_INFO[i];
    return `<div class="pk-tile" data-i="${i}" style="--tk:${t.color}"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#a${i}"/></svg><b>${t.ticker}</b></div>`;
  }).join("");
  root.innerHTML = `<div class="pk-box"><p class="pk-msg" aria-live="polite">Drawing your card…</p><div class="pk-grid">${tiles}</div>
    <div class="pk-big" hidden></div><div class="pk-info" hidden></div>
    <div class="pk-actions"><button class="btn sm" data-pk="skip">Skip</button></div></div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const tileEls = [...root.querySelectorAll<HTMLElement>(".pk-tile")];
  const msg = $(".pk-msg"), actions = $(".pk-actions");
  let skip = reduced, closed = false, finish!: () => void;
  const done = new Promise<void>((r) => (finish = r));
  document.documentElement.classList.add("lock");
  const close = () => { if (closed) return; closed = true; suspense(false); root.remove(); open = false; document.documentElement.classList.remove("lock"); finish(); };
  root.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-pk]");
    if (!b) return;
    const k = b.dataset.pk;
    if (k === "skip") { skip = true; b.setAttribute("disabled", ""); }
    else if (k === "close") close();
    else if (k === "again") { close(); o.again?.(); }
  });
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && actions.querySelector('[data-pk="close"]')) { close(); removeEventListener("keydown", onKey); } };
  addEventListener("keydown", onKey);

  const mark = (i: number) => tileEls.forEach((t, j) => t.classList.toggle("on", i === j));
  let cur = 0, jumps = 0;
  const jump = (gap: number) => { cur = (cur + 1) % 8; mark(cur); tickAt((jumps++ % 12) / 12); return wait(gap); };

  (async () => {
    mark(0);
    suspense(true);
    const box: { v: PackResult | { error: string } | null } = { v: null };
    result.then((r) => (box.v = r), (e) => (box.v = { error: e instanceof Error ? e.message : String(e) }));
    const started = Date.now();
    // Run the highlight until the real result is here (and for at least a moment).
    while (!closed && !skip && (!box.v || Date.now() - started < MIN_SPIN_MS)) await jump(FAST_MS);
    while (!closed && !box.v) await wait(40); // skipped while the result is still on its way
    if (closed) return;
    suspense(false);
    const res = box.v!;
    if ("error" in res) {
      mark(-1);
      msg.textContent = res.error;
      root.classList.add("pk-failed");
      actions.innerHTML = `<button class="btn go" data-pk="close">Close</button>`;
      return;
    }
    const { card } = res;
    // Slow down on a fixed schedule so that the last jump lands on the card that was won.
    if (!skip) {
      const extra = (((card.token - cur - SLOW_MS.length) % 8) + 8) % 8;
      for (let i = 0; i < extra && !skip && !closed; i++) await jump(FAST_MS);
      for (const gap of SLOW_MS) { if (skip || closed) break; await jump(gap); }
      if (!skip && !closed) await wait(HOLD_MS);
    }
    if (closed) return;
    mark(card.token);
    actions.innerHTML = "";
    await reveal(card, res.links);
  })();

  async function reveal(card: { token: number; rarity: number }, links: string) {
    const big = $(".pk-big"), grid = $(".pk-grid"), info = $(".pk-info");
    const from = tileEls[card.token].getBoundingClientRect();
    msg.textContent = "Your card";
    big.hidden = false;
    big.innerHTML = `<div class="pk-flip"><div class="pk-face pk-front"><div class="pk-tile on" style="--tk:${TOKEN_INFO[card.token].color}"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#a${card.token}"/></svg><b>${TOKEN_INFO[card.token].ticker}</b></div></div>
      <div class="pk-face pk-back">${cardHtml({ ...card })}</div></div>`;
    grid.classList.add("pk-faded");
    const flip = big.querySelector<HTMLElement>(".pk-flip")!;
    const to = flip.getBoundingClientRect();
    const sc = from.width / to.width;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    if (!skip && !reduced) {
      const grow = flip.animate([{ transform: `translate(${dx}px,${dy}px) scale(${sc})` }, { transform: "none" }], { duration: 500, easing: "cubic-bezier(.2,.8,.2,1)" });
      await grow.finished.catch(() => {});
      sfx("flip");
      flip.classList.add("flipped");
      await wait(520);
    } else flip.classList.add("flipped", "instant");
    revealSound(card.rarity);
    tileEls.forEach((t) => t.classList.remove("on"));
    info.hidden = false;
    info.innerHTML = `<h3 class="r${card.rarity}">${RARITY_NAMES[card.rarity]} ${TOKEN_INFO[card.token].name}</h3>
      <p>Rarity bonus <b>+${RARITY_BONUS_BP[card.rarity]} bp</b> on your price move.</p><p class="pk-links">${links}</p>`;
    msg.textContent = `You drew ${RARITY_NAMES[card.rarity]} ${TOKEN_INFO[card.token].name}`;
    actions.innerHTML = `${o.canAgain() ? `<button class="btn go" data-pk="again">Open another</button>` : ""}<button class="btn" data-pk="close">Done</button>`;
    (actions.querySelector("button") as HTMLElement).focus();
  }

  return done.then(() => removeEventListener("keydown", onKey));
}

