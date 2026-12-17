// Left sidebar and top bar, shared by every screen.
import { installArt } from "./art";

const icon = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICONS = {
  home: icon('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  play: icon('<path d="M14.5 4.5l5 5-10 10-5 0 0-5z"/><path d="M13 6l5 5"/>'),
  cards: icon('<rect x="4" y="5" width="11" height="15" rx="2"/><path d="M9 3h8a2 2 0 0 1 2 2v12"/>'),
  packs: icon('<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8v12M3 13h18M12 8c-3 0-5-1-5-3s3-2 5 3c2-5 5-5 5-3s-2 3-5 3"/>'),
  market: icon('<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M5 12v8h14v-8"/>'),
  cashier: icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5C9.5 8.5 11 8 12 8s2.5.5 2.5 1.7S13 11.5 12 11.7 9.5 12.3 9.5 13.8 11 16 12 16s2.5-.6 2.5-1.6"/>'),
  jackpot: icon('<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>'),
  help: icon('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.9M12 17h.01"/>'),
  menu: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  coin: icon('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'),
};

export const NAV: { id: string; label: string; icon: keyof typeof ICONS }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "play", label: "Play", icon: "play" },
  { id: "cards", label: "My Cards", icon: "cards" },
  { id: "packs", label: "Packs", icon: "packs" },
  { id: "market", label: "Market", icon: "market" },
  { id: "cashier", label: "Cashier", icon: "cashier" },
  { id: "jackpot", label: "Jackpot", icon: "jackpot" },
  { id: "how", label: "How to play", icon: "help" },
];

export interface ShellState {
  route: string;
  /** Connected browser wallet address, or null. */
  wallet: string | null;
  chips: number | null;
  currency: 0 | 1;
  /** "game" when the address shown is the game wallet, not a connected wallet. */
  walletKind?: "wallet" | "game";
  /** Small gold badge on a nav item, e.g. a live battle. */
  badges?: Record<string, string>;
  /** The sound button in the top bar: whether its panel is open, and the two switches. */
  sound?: { open: boolean; music: boolean; fx: boolean };
  /** Chips are low: show the Get chips button in the top bar. */
  lowChips?: boolean;
  /** Newest first. The sidebar shows the latest few. */
  activity?: string[];
}

export const shortAddr = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function sidebarHtml(s: ShellState): string {
  return `<aside class="side" id="side">
    <a class="logo" href="#home"><span class="mark">${ICONS.cards.replace("<svg", '<svg width="18" height="18" style="color:#fff"')}</span><span>Lapo <b>Cards</b></span></a>
    <nav class="nav" aria-label="Main">${NAV.map((n) => `<a href="#${n.id}" data-route="${n.id}" class="${n.id === s.route ? "on" : ""}">${ICONS[n.icon]}${n.label}${s.badges?.[n.id] ? `<span class="dot">${s.badges[n.id]}</span>` : ""}</a>`).join("")}</nav>
    <section class="recent" aria-label="Recent activity"><button class="recent-head" data-act="activity" aria-label="Open the full list of recent activity"><h3>Recent activity</h3><span>${s.activity?.length ? `View all (${s.activity.length})` : "Open"}</span></button>${s.activity?.length ? `<ul>${s.activity.slice(0, 4).map((h) => `<li>${h}</li>`).join("")}</ul>` : `<p>Nothing yet.</p>`}</section>
    <div class="foot">Solana devnet · test tokens only<br>Nothing here has real value.</div>
  </aside>`;
}

const SPEAKER = (on: boolean) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="m17 9 5 6m0-6-5 6"/>'}</svg>`;

function soundHtml(s: { open: boolean; music: boolean; fx: boolean }) {
  const row = (key: string, label: string, on: boolean) =>
    `<div class="sw"><span id="snd-${key}">${label}</span><button role="switch" aria-checked="${on}" aria-labelledby="snd-${key}" class="${on ? "on" : ""}" data-act="snd" data-arg="${key}"></button></div>`;
  return `<span class="snd"><button class="icon-btn" data-act="sound" aria-label="Sound settings" aria-expanded="${s.open}" title="Sound">${SPEAKER(s.music || s.fx)}</button>
    ${s.open ? `<div class="snd-pop" role="group" aria-label="Sound settings">${row("music", "Music", s.music)}${row("fx", "Effects", s.fx)}<small>Music plays during battles only.</small></div>` : ""}</span>`;
}

export function topbarHtml(s: ShellState): string {
  const unit = s.currency === 0 ? "SOL" : "test USDT";
  return `<header class="top">
    <button class="menu-btn" data-act="menu" aria-label="Open menu">${ICONS.menu}</button>
    <span class="devnet">Devnet, test tokens only</span>
    <span class="grow"></span>
    ${s.chips !== null ? `<span class="pill" title="Your ${unit} chips"><svg class="coin" viewBox="0 0 24 24" fill="#ffc83d" stroke="#8a6200" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10h6M9 14h6" stroke="#8a6200"/></svg><span class="num">${s.chips.toLocaleString("en-US")}</span> chips</span>` : ""}
    ${s.lowChips ? `<button class="btn get-chips sm" data-act="getchips">Get chips</button>` : ""}
    <span class="seg" role="group" aria-label="Currency">
      <button data-act="currency" data-arg="0" class="${s.currency === 0 ? "on" : ""}">SOL</button>
      <button data-act="currency" data-arg="1" class="${s.currency === 1 ? "on" : ""}">test USDT</button></span>
    ${s.sound ? soundHtml(s.sound) : ""}
    ${s.wallet ? `<a class="pill addr" href="#cashier" title="${s.wallet}">${s.walletKind === "game" ? '<span class="gw">Game wallet </span>' : ""}${shortAddr(s.wallet)}</a>` : `<button class="btn go sm" data-act="connect">Connect wallet</button>`}
  </header>`;
}

export function shellHtml(s: ShellState, page: string): string {
  return `<div class="shell">${sidebarHtml(s)}<div class="scrim" data-act="menu"></div>
    <div class="main">${topbarHtml(s)}<main class="page" id="page">${page}</main></div></div>`;
}

/** Opens and closes the phone menu, and closes it after a choice. */
export function wireMenu() {
  installArt();
  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-act="menu"]')) document.body.classList.toggle("nav-open");
    else if (t.closest(".nav a")) document.body.classList.remove("nav-open");
  });
}
