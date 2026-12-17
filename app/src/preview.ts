// Design preview with SAMPLE data only (nothing here is read from a chain).
// Views: #home, #cards, #battle, #win
import { TOKEN_INFO } from "./art";
import { cardHtml, type CardView } from "./card";
import { shellHtml, wireMenu, ICONS, type ShellState } from "./shell";

const PRICES = ["67,420.15", "3,512.40", "54.13", "0.0000241", "0.1825", "2.384", "0.0000118", "0.8872"];
const withPx = (c: CardView): CardView => ({ ...c, price: PRICES[c.token] });

function home(): string {
  return `
  <section class="hero">
    <div>
      <span class="chip on">Solana devnet · live prices</span>
      <h1 style="margin-top:12px">Stake a card. Call the market. <em>Win theirs.</em></h1>
      <p>Collect token cards from provably random packs, sit at a table, and call the price up or down for 60 seconds. The better real move wins the pot and both cards.</p>
      <div class="row"><button class="btn go big">Connect wallet</button><a class="btn big" href="practice.html">Try practice mode</a></div>
      <p style="margin:14px 0 0;font-size:13.5px">Practice mode is simulated. Devnet play uses test tokens with no value.</p>
    </div>
    <div class="fan">
      ${cardHtml(withPx({ token: 4, rarity: 2 }))}${cardHtml(withPx({ token: 1, rarity: 3 }))}${cardHtml(withPx({ token: 2, rarity: 1 }))}
    </div>
  </section>
  <div class="ticker" aria-label="Live prices">${TOKEN_INFO.map((t, i) => `<div class="tick"><svg viewBox="0 0 120 120"><use href="#a${i}"/></svg><div><b>${t.ticker}</b><span>$${PRICES[i]}</span></div></div>`).join("")}</div>
  <div class="tiles">
    <div class="tile"><div class="ico">${ICONS.packs}</div><h3>Provably random packs</h3><p>Every draw uses MagicBlock VRF. True odds: 60 / 25 / 12 / 3 %.</p></div>
    <div class="tile"><div class="ico">${ICONS.play}</div><h3>Fast battles</h3><p>Tables run on an Ephemeral Rollup: no popups, no gas, live oracle prices.</p></div>
    <div class="tile"><div class="ico">${ICONS.market}</div><h3>Card market</h3><p>List a card for chips, or buy one. Same 5% fee, shown before you list.</p></div>
    <div class="tile gold"><div class="ico">${ICONS.jackpot}</div><h3>Jackpot</h3><p><b class="num" style="color:var(--gold);font-size:20px">2,523</b> chips. Win 5 in a row to take it.</p></div>
  </div>`;
}

const MINE: CardView[] = [
  { token: 4, rarity: 2, tag: "In play" }, { token: 1, rarity: 3 }, { token: 2, rarity: 0 }, { token: 0, rarity: 1 },
  { token: 7, rarity: 0 }, { token: 5, rarity: 2, tag: "Listed" }, { token: 3, rarity: 1 }, { token: 6, rarity: 0 },
];

function cards(): string {
  const sel = MINE[1];
  return `
  <div class="head"><div><h1>My Cards</h1><small>8 of 16 slots used · total bonus <b>+16 bp</b></small></div>
    <div class="row"><button class="chip on">All</button><button class="chip">Common</button><button class="chip">Rare</button><button class="chip">Epic</button><button class="chip">Legendary</button></div></div>
  <div class="split">
    <div class="cards">${MINE.map((c, i) => `<button class="card-btn" aria-label="${TOKEN_INFO[c.token].ticker}">${cardHtml(withPx({ ...c, selected: i === 1 }))}</button>`).join("")}
      <div class="empty-slot"><div><div style="font-size:30px">+</div>Open a pack<br><small>100 chips</small></div></div></div>
    <aside class="panel detail">
      ${cardHtml(withPx({ ...sel, width: 220 }))}
      <h3>${TOKEN_INFO[sel.token].name} · ${TOKEN_INFO[sel.token].title}</h3>
      <div class="kv"><span>Rarity</span><span style="color:var(--r3)">Legendary</span><span>Bonus</span><span>+6 bp on your price move</span><span>Live price</span><span>$${PRICES[sel.token]}</span><span>Status</span><span>Ready</span></div>
      <div class="row" style="justify-content:center"><button class="btn go">Stake at a table</button><button class="btn">Sell on market</button></div>
    </aside>
  </div>`;
}

/** A fixed pseudo-random walk, so screenshots are repeatable. */
function walk(seed: number, n: number, drift: number): number[] {
  let x = 0, s = seed;
  return Array.from({ length: n }, () => { s = (s * 9301 + 49297) % 233280; x += (s / 233280 - 0.5) * 1.6 + drift; return x; });
}

function chart(a: number[], b: number[]): string {
  const all = [...a, ...b], min = Math.min(...all, 0) - 0.6, max = Math.max(...all, 0) + 0.6;
  const X = (i: number) => (i / (a.length - 1)) * 600, Y = (v: number) => 140 - ((v - min) / (max - min)) * 130;
  const path = (p: number[]) => p.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label="Score of both cards since the start">
    <line x1="0" x2="600" y1="${Y(0)}" y2="${Y(0)}" stroke="#3a4580" stroke-dasharray="5 6"/>
    <path d="${path(a)}" fill="none" stroke="#ff3d8b" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <path d="${path(b)}" fill="none" stroke="#4dd2ff" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${X(a.length - 1)}" cy="${Y(a[a.length - 1])}" r="5" fill="#ff3d8b"/><circle cx="${X(b.length - 1)}" cy="${Y(b[b.length - 1])}" r="5" fill="#4dd2ff"/></svg>`;
}

function battle(win: boolean): string {
  // Bend each walk so it ends exactly on the score shown under the card.
  const end = (w: number[], target: number) => w.map((v, i) => v + ((target - w[w.length - 1]) * i) / (w.length - 1));
  const a = end(walk(7, 42, 0.05), 3.84), b = end(walk(21, 42, -0.03), -1.12);
  const circ = 2 * Math.PI * 56, left = 18, total = 60;
  const confetti = win ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#ffc83d", "#ff3d8b", "#4dd2ff", "#2ee59d"][i % 4]};animation-delay:${(i % 9) * 0.22}s"></i>`).join("")}</div>` : "";
  return `
  <div class="head"><div><h1>Play</h1><small>Gold table · 1,000 chips each</small></div><button class="btn sm">Leave battle view</button></div>
  <section class="arena">
    ${win ? `<div class="result">${confetti}<div><h2>YOU WIN</h2><p class="mute" style="font-size:18px;margin:0">+950 chips · you keep both cards</p>
      <div class="cards">${cardHtml(withPx({ token: 4, rarity: 2, width: 120 }))}${cardHtml(withPx({ token: 1, rarity: 3, width: 120 }))}</div>
      <div class="row" style="justify-content:center"><button class="btn gold big">Play again</button><button class="btn big">View on explorer</button></div></div></div>` : ""}
    <div class="bar"><span class="live">Live battle</span><span class="mute">Settles automatically when the timer ends · prices from the MagicBlock oracle</span></div>
    <div class="faceoff">
      <div class="fighter l">${cardHtml(withPx({ token: 4, rarity: 2 }))}
        <div class="who">You <span class="call up">▲ UP</span></div><div class="score up">+3.84 bp</div><small>start 0.1790 · now 0.1825</small></div>
      <div class="centre">
        <div class="ring"><svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="56" fill="none" stroke="#252d57" stroke-width="10"/>
          <circle cx="66" cy="66" r="56" fill="none" stroke="#ff3d8b" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - left / total)).toFixed(1)}"/></svg>
          <div class="t">0:${String(left).padStart(2, "0")}</div></div>
        <div class="vs">VS</div></div>
      <div class="fighter r">${cardHtml(withPx({ token: 1, rarity: 3 }))}
        <div class="who">3477…Yarw <span class="call down">▼ DOWN</span></div><div class="score down">−1.12 bp</div><small>start 3,498.0 · now 3,512.4</small></div>
    </div>
    <div class="chart">${chart(a, b)}<div class="legend"><span><i style="background:#ff3d8b"></i>You (DOGE ▲)</span><span><i style="background:#4dd2ff"></i>Opponent (ETH ▼)</span><span>Score in bp, rarity bonus included</span></div></div>
    <div class="pot"><span>Pot <b>2,000</b> chips</span><span>Fee 5% <b>100</b></span><span>Winner gets <b style="color:var(--gold)">1,900</b></span></div>
  </section>`;
}

function render() {
  const route = (location.hash || "#home").slice(1);
  const base = route === "win" ? "battle" : route === "battle" ? "play" : route;
  const connected = route !== "home";
  const state: ShellState = { route: base === "battle" ? "play" : base, wallet: connected ? "G3ZrWq5bhdXw8Tt7q4gmi539nzzPhyqQdsKDroWKaxK7" : null, chips: connected ? 614 : null, currency: 0, badges: connected ? { play: "LIVE" } : undefined };
  const page = route === "cards" ? cards() : route === "battle" ? battle(false) : route === "win" ? battle(true) : home();
  document.getElementById("root")!.innerHTML = shellHtml(state, page);
}
wireMenu();
addEventListener("hashchange", render);
render();
