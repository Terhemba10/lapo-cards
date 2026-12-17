// One collectible card, used everywhere: My Cards, packs, tables, battles and the market.
import { TOKEN_INFO } from "./art";

export const RARITY_NAMES = ["Common", "Rare", "Epic", "Legendary"];
/** Same numbers as the program: bonus in units of 1e-8, shown in basis points. */
export const RARITY_BONUS_BP = [0, 1, 3, 6];

export interface CardView {
  token: number;
  rarity: number;
  /** Live price, if known. */
  price?: string;
  /** Small tag in the corner, e.g. "In play" or "Listed". */
  tag?: string;
  /** Pixel width. Everything inside scales with it. */
  width?: number;
  selected?: boolean;
  /** Dim the card and show only the frame, e.g. for a card you do not own. */
  ghost?: boolean;
}

export function cardHtml(c: CardView): string {
  const t = TOKEN_INFO[c.token];
  const r = c.rarity;
  const bonus = RARITY_BONUS_BP[r];
  const gems = Array.from({ length: 4 }, (_, i) => `<s class="${i <= r ? "on" : ""}"></s>`).join("");
  return `<div class="card r${r}${c.selected ? " sel" : ""}${c.ghost ? " ghost" : ""}" style="--tk:${t.color};${c.width ? `--w:${c.width}px` : ""}" data-token="${c.token}">
    <div class="c-in">
      <div class="c-top"><b>${t.ticker}</b><i>${RARITY_NAMES[r]}</i></div>
      <div class="c-art"><svg viewBox="0 0 120 120" aria-hidden="true"><use href="#a${c.token}"/></svg>${c.tag ? `<span class="c-tag">${c.tag}</span>` : ""}</div>
      <div class="c-name"><span>${t.title}</span><span class="gems" aria-hidden="true">${gems}</span></div>
      <div class="c-bot"><span class="bonus" title="Rarity bonus added to your price move">+${bonus} bp</span><span class="px">${c.price ?? t.name}</span></div>
    </div></div>`;
}
