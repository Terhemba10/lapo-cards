// Original artwork for the eight tokens, drawn as SVG symbols in one shared sprite.
// Shapes are invented for this game: gems, planets, a mallet, a hat. They are not
// logos or characters from any other project. The whole sprite is about 5 kB.

export const TOKEN_INFO = [
  { ticker: "BTC", name: "Bitcoin", title: "Amber Prism", color: "#ff9a2e" },
  { ticker: "ETH", name: "Ethereum", title: "Ringed Orbit", color: "#7b8cff" },
  { ticker: "SOL", name: "Solana", title: "Dawn Tide", color: "#19e6a5" },
  { ticker: "BONK", name: "Bonk", title: "Thunder Mallet", color: "#ffb020" },
  { ticker: "DOGE", name: "Dogecoin", title: "Gold Hound", color: "#e8c25a" },
  { ticker: "WIF", name: "dogwifhat", title: "Lucky Hat", color: "#ff5fa8" },
  { ticker: "PEPE", name: "Pepe", title: "Pond Blob", color: "#4bd66a" },
  { ticker: "JUP", name: "Jupiter", title: "Storm Giant", color: "#ff7b4a" },
];

const grad = (id: string, a: string, b: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const star = (x: number, y: number, s: number, fill = "#fff") =>
  `<path d="M${x} ${y - s}L${x + s * 0.28} ${y - s * 0.28}L${x + s} ${y}L${x + s * 0.28} ${y + s * 0.28}L${x} ${y + s}L${x - s * 0.28} ${y + s * 0.28}L${x - s} ${y}L${x - s * 0.28} ${y - s * 0.28}Z" fill="${fill}"/>`;

const SYMBOLS = [
  // BTC: a faceted amber gem with a bolt
  `<symbol id="a0" viewBox="0 0 120 120"><defs>${grad("g0", "#ffd98a", "#e8741a")}</defs>
    <polygon points="60,8 102,33 102,87 60,112 18,87 18,33" fill="url(#g0)"/>
    <polygon points="60,8 102,33 60,58 18,33" fill="#fff" opacity=".38"/>
    <polygon points="60,58 102,33 102,87 60,112" fill="#2b1200" opacity=".25"/>
    <polygon points="60,58 18,33 18,87 60,112" fill="#fff" opacity=".07"/>
    <polygon points="66,34 47,66 59,66 53,90 76,56 63,56" fill="#fff8e6"/>${star(98, 16, 8)}</symbol>`,
  // ETH: a ringed planet with a moon
  `<symbol id="a1" viewBox="0 0 120 120"><defs>${grad("g1", "#b7c1ff", "#4b57d6")}</defs>
    <circle cx="60" cy="62" r="30" fill="url(#g1)"/><circle cx="50" cy="50" r="11" fill="#fff" opacity=".2"/>
    <ellipse cx="60" cy="64" rx="52" ry="14" fill="none" stroke="#e3e7ff" stroke-width="5" transform="rotate(-22 60 64)" opacity=".92"/>
    <circle cx="100" cy="30" r="8" fill="#fff"/><circle cx="97" cy="28" r="3" fill="#c9d0ff"/>${star(20, 24, 7)}</symbol>`,
  // SOL: sunrise over waves
  `<symbol id="a2" viewBox="0 0 120 120"><defs>${grad("g2", "#19e6a5", "#9a54ff")}</defs>
    <path d="M14 78a46 46 0 0 1 92 0z" fill="url(#g2)"/>
    ${[-72, -48, -24, 0, 24, 48, 72].map((a) => `<path d="M60 22v-11" stroke="#19e6a5" stroke-width="5" stroke-linecap="round" transform="rotate(${a} 60 78)"/>`).join("")}
    <path d="M8 90q13-11 26 0t26 0 26 0 26 0" stroke="#9a54ff" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M8 106q13-11 26 0t26 0 26 0 26 0" stroke="#19e6a5" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/></symbol>`,
  // BONK: a thunder mallet and an impact burst
  `<symbol id="a3" viewBox="0 0 120 120"><defs>${grad("g3", "#ffd45a", "#e8740a")}</defs>
    <g transform="rotate(32 64 54)"><rect x="57" y="34" width="14" height="78" rx="7" fill="#8a5a2b"/><rect x="57" y="34" width="5" height="78" rx="2.5" fill="#fff" opacity=".18"/>
    <rect x="28" y="12" width="72" height="38" rx="11" fill="url(#g3)"/><rect x="28" y="12" width="72" height="11" rx="5.5" fill="#fff" opacity=".35"/>
    <rect x="28" y="40" width="72" height="10" rx="5" fill="#000" opacity=".16"/></g>
    <polygon points="24,80 31,92 45,90 36,100 42,113 28,106 15,114 19,100 8,91 22,91" fill="#ffd23f"/><polygon points="26,90 30,96 36,95 31,100 33,106 26,103 20,107 22,100 17,95 24,95" fill="#fff6c8"/></symbol>`,
  // DOGE: a golden hound head
  `<symbol id="a4" viewBox="0 0 120 120"><defs>${grad("g4", "#ffe49a", "#c8932a")}</defs>
    <path d="M28 44 L20 12 L48 28 H72 L100 12 L92 44 Q102 68 86 88 Q75 106 60 108 Q45 106 34 88 Q18 68 28 44Z" fill="url(#g4)"/>
    <path d="M28 44 L22 20 L40 31Z M92 44 L98 20 L80 31Z" fill="#a0701c" opacity=".55"/>
    <ellipse cx="60" cy="84" rx="23" ry="17" fill="#fff4d8"/><ellipse cx="60" cy="74" rx="7" ry="5" fill="#2a1c10"/>
    <path d="M60 79v8M50 90q10 8 20 0" stroke="#2a1c10" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="45" cy="56" r="6" fill="#2a1c10"/><circle cx="75" cy="56" r="6" fill="#2a1c10"/><circle cx="47" cy="54" r="2" fill="#fff"/><circle cx="77" cy="54" r="2" fill="#fff"/></symbol>`,
  // WIF: a lucky bowler hat with sparkles
  `<symbol id="a5" viewBox="0 0 120 120"><defs>${grad("g5", "#ff9ac8", "#d12a78")}</defs>
    <ellipse cx="60" cy="98" rx="38" ry="6" fill="#000" opacity=".25"/>
    <path d="M28 86C26 44 40 24 60 24s34 20 32 62z" fill="url(#g5)"/><path d="M40 40q6-12 20-14" stroke="#fff" stroke-width="5" opacity=".35" fill="none" stroke-linecap="round"/>
    <rect x="27" y="68" width="66" height="11" fill="#ffe08a"/><rect x="27" y="68" width="66" height="4" fill="#fff" opacity=".4"/>
    <ellipse cx="60" cy="86" rx="50" ry="13" fill="#b01d62"/><ellipse cx="60" cy="83" rx="50" ry="11" fill="#e8408f"/>
    ${star(96, 24, 9, "#ffe08a")}${star(22, 44, 6, "#fff")}${star(104, 58, 5, "#fff")}</symbol>`,
  // PEPE: a sleepy pond blob
  `<symbol id="a6" viewBox="0 0 120 120"><defs>${grad("g6", "#a6f58a", "#2c9c4a")}</defs>
    <ellipse cx="60" cy="102" rx="42" ry="7" fill="#000" opacity=".25"/>
    <path d="M14 94Q8 48 38 34Q60 24 82 34Q112 48 106 94Q60 110 14 94Z" fill="url(#g6)"/>
    <ellipse cx="42" cy="44" rx="14" ry="7" fill="#fff" opacity=".28"/>
    <circle cx="42" cy="62" r="15" fill="#fff"/><circle cx="78" cy="62" r="15" fill="#fff"/>
    <circle cx="44" cy="66" r="7" fill="#12351e"/><circle cx="80" cy="66" r="7" fill="#12351e"/>
    <path d="M27 60a15 15 0 0 1 30 0z M63 60a15 15 0 0 1 30 0z" fill="#2c9c4a"/>
    <path d="M42 88q18 11 36 0" stroke="#12351e" stroke-width="4.5" fill="none" stroke-linecap="round"/></symbol>`,
  // JUP: a banded storm giant
  `<symbol id="a7" viewBox="0 0 120 120"><defs>${grad("g7", "#ffc08a", "#d65a2a")}<clipPath id="c7"><circle cx="60" cy="60" r="42"/></clipPath></defs>
    <g clip-path="url(#c7)"><rect width="120" height="120" fill="url(#g7)"/><rect y="30" width="120" height="10" fill="#fff" opacity=".28"/>
    <rect y="50" width="120" height="14" fill="#7a2f12" opacity=".35"/><rect y="74" width="120" height="9" fill="#fff" opacity=".22"/><rect y="92" width="120" height="12" fill="#7a2f12" opacity=".3"/>
    <ellipse cx="78" cy="62" rx="12" ry="7.5" fill="#ff3d5a"/><ellipse cx="78" cy="62" rx="6" ry="3.5" fill="#ffb0bd" opacity=".8"/>
    <circle cx="36" cy="34" r="26" fill="#fff" opacity=".08"/></g>
    <circle cx="60" cy="60" r="42" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
    <circle cx="108" cy="22" r="5" fill="#fff"/><circle cx="14" cy="100" r="3.5" fill="#ffd9bd"/></symbol>`,
];

let installed = false;
/** Adds the sprite to the page once. */
export function installArt() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0">${SYMBOLS.join("")}</svg>`;
  document.body.prepend(el);
}
