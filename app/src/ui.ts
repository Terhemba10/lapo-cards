// Small pieces shared by the game and market pages.
import { explorerTx } from "./chain";
import { BONUS, RARITIES, TOKENS, type Card } from "./game";

export const $ = (id: string) => document.getElementById(id)!;
export const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
export const link = (sig: string, rollup: boolean, label = "explorer") =>
  `<a href="${explorerTx(sig, rollup)}" target="_blank" rel="noopener">${label}</a>`;
export const cardHtml = (c: Card) =>
  `<span class="card r${c.rarity}"><strong>${TOKENS[c.token]}</strong><small>${RARITIES[c.rarity]} · +${Number(BONUS[c.rarity]) / 1e4} bp</small></span>`;

export function status(html: string, bad = false) {
  const el = $("status");
  el.innerHTML = html;
  el.hidden = !html;
  el.classList.toggle("bad", bad);
}

export const history: string[] = [];

/** Runs one action at a time, so a double click cannot send twice. */
export function runner(render: () => void, refresh: () => Promise<void>) {
  const state = { busy: false };
  async function act(
    label: string,
    fn: () => Promise<string | void>,
    { rollup = true, done }: { rollup?: boolean; done?: () => string } = {},
  ) {
    if (state.busy) return;
    state.busy = true;
    render();
    status(`${label}…`);
    try {
      const signature = await fn();
      const message = done?.() ?? (signature ? `${label}: done · ${link(signature, rollup)}` : "");
      status(message);
      if (message) history.unshift(message);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      const declined = /reject|declin|cancel/i.test(text);
      status(declined ? `${label}: you declined it in your wallet. Nothing was sent.` : `${label} failed: ${escape(text)}`, true);
    } finally {
      state.busy = false;
      await refresh();
    }
  }
  return { state, act };
}
