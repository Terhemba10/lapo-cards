// Pure game maths, no browser or chain code, so scripts can import it too.
// Each function mirrors the Rust in programs/pink-slips/src/rules.rs.
export const RARITY_BONUS = [0n, 10_000n, 30_000n, 60_000n]; // 1e-8 price change; 10_000 = 1 basis point
export const STAKES = [50, 200, 1000];
export const TIERS = ["Bronze", "Silver", "Gold"];
export const PACK_PRICE = 100;
/** A pack costs any multiple of 100 chips from 100 to 10,000. The program refuses everything else. */
export const PACK_MIN = 100, PACK_MAX = 10_000, PACK_STEP = 100;
export const PACK_QUICK = [100, 500, 2_000, 10_000];
/** From this many chips the page asks you to confirm before opening. */
export const PACK_CONFIRM_AT = 1_000;
export const RAKE_BPS = 500;
export const JACKPOT_SHARE_BPS = 8000;
export const JACKPOT_STREAK = 5;
export const BATTLE_SECONDS = 60;
export const SETTLE_WINDOW = 15;
/** The slot timer (see rules.rs): a battle lasts 6,000 rollup slots (about 60 s), and the end price is a feed update in the 30 slots after. */
export const BATTLE_SLOTS = 6_000;
/** The Bot: SOL tables up to Silver; per player 6 battles and 600 chips staked per 24 hours, 30 battles in total (same numbers as rules.rs). */
export const BOT_MAX_STAKE = 200;
export const BOT_WINDOW_SECS = 86_400;
export const BOT_DAY_BATTLES = 6;
export const BOT_DAY_STAKE = 600;
export const BOT_LIFETIME = 30;
export const BOT_CANCEL_SLOTS = 3_000;
export const FAIR_WINDOW_SLOTS = 30;
export const SLOT_DEADLINE = 1n << 62n;

/** `score` in rules.rs. BigInt division truncates toward zero, like Rust's i128 division. */
export function score(start: bigint, end: bigint, up: boolean, rarity: number): bigint {
  return priceMove(start, end, up) + RARITY_BONUS[rarity];
}

/** The price part of the score alone: change in the chosen direction, in 1e-8 units. */
export function priceMove(start: bigint, end: bigint, up: boolean): bigint {
  const change = ((end - start) * 100_000_000n) / start;
  return up ? change : -change;
}

/** `split_pot` in rules.rs: (winner payout, jackpot cut, house cut). */
export function splitPot(stake: number) {
  const pot = stake * 2;
  const rake = Math.floor((pot * RAKE_BPS) / 10_000);
  const jackpot = Math.floor((rake * JACKPOT_SHARE_BPS) / 10_000);
  return { pot, payout: pot - rake, jackpot, house: rake - jackpot };
}

/** `split_sale` in rules.rs. */
export function splitSale(price: number) {
  const fee = Math.floor((price * RAKE_BPS) / 10_000);
  const jackpot = Math.floor((fee * JACKPOT_SHARE_BPS) / 10_000);
  return { fee, jackpot, house: fee - jackpot, seller: price - fee };
}

/** A score in basis points, two decimals, with a real minus sign. */
export function bp(units: bigint): string {
  const v = Math.round(Number(units) / 100) / 100; // rounded first, so a tiny negative never shows as "-0.00"
  return `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)} bp`;
}

/** The full oracle price (8 decimals, trailing zeros trimmed), used in battles so every score can be checked by hand. */
export function fmtExact(raw: bigint | null | undefined): string {
  if (raw === null || raw === undefined) return "…";
  const neg = raw < 0n;
  const v = neg ? -raw : raw;
  const whole = (v / 100_000_000n).toLocaleString("en-US");
  let frac = (v % 100_000_000n).toString().padStart(8, "0");
  while (frac.length > 2 && frac.endsWith("0")) frac = frac.slice(0, -1);
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

/**
 * A feed price (integer, 1e-8 dollars) as text. Large prices get two decimals, and small
 * prices keep four significant digits, so BONK and PEPE never collapse to 0.0000.
 */
export function fmtPrice(raw: bigint | null | undefined): string {
  if (raw === null || raw === undefined) return "…";
  const p = Number(raw) / 1e8;
  if (p >= 1000) return p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 100) return p.toFixed(2);
  if (p >= 1) return p.toFixed(4);
  if (p <= 0) return "0";
  const decimals = Math.min(10, Math.max(4, 3 - Math.floor(Math.log10(p))));
  return p.toFixed(decimals);
}
