# Lapo Cards

**Stake a token card, call the market, win theirs.** A two-player card game on Solana **devnet** (test tokens only, nothing here has real value), built for MagicBlock Solana Blitz v11, "Play the Market: Entertainment Finance".

- Play: https://lapocards.vercel.app (the first version, under the old name Pink Slips, is still up at https://pink-slips-phi.vercel.app)
- Program: [`FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft`](https://explorer.solana.com/address/FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft?cluster=devnet) on devnet (the program keeps its original crate name, `pink_slips`)
- Practice mode (SIMULATED: made-up prices and opponents, no wallet): https://lapocards.vercel.app/practice.html

## How the game works

Eight token cards (BTC, ETH, SOL, BONK, DOGE, WIF, PEPE, JUP), each in four rarities with a score bonus: Common +0, Rare +1, Epic +3, Legendary +6 basis points.

1. **Packs.** 100 chips buys one random card, drawn with MagicBlock VRF. True odds: Common 60 %, Rare 25 %, Epic 12 %, Legendary 3 %, and each token is equally likely. There are no fake near-misses.
2. **Tables.** A player stakes chips (Bronze 50, Silver 200, Gold 1,000) and one card, and calls a token's price up or down. Another player challenges with a card of their own and their own call.
3. **Battle.** After 60 seconds each side's score is `(price change in their called direction, in basis points) + card bonus`. The better score wins the pot minus 5 % **and keeps both cards**. Equal scores return stakes and cards. If nobody settles within 15 seconds of the timer, both sides are refunded.
4. **Jackpot.** 80 % of every 5 % fee (and all pack money) feeds a jackpot per currency. Win five battles in a row and you take it.
5. **Market.** List a card for chips, cancel, or buy. The same 5 % fee applies, the seller sees what they will receive before listing, and a buyer only ever pays the price they saw.
6. **Cashier.** Chips are bought and cashed out with devnet SOL (500 chips = 0.05 SOL) or a test USDT (1 USDT = 100 chips). The two balances never mix.

## How it uses MagicBlock

| Feature | Where | What it does |
|---|---|---|
| **Ephemeral Rollup** (`ephemeral-rollups-sdk` 0.18.2) | `delegate_player`, `delegate_table`, `delegate_house`, `delegate_listing`, `leave_floor` | A player's account, their table, the house and market listings are delegated to the rollup (`https://devnet-as.magicblock.app`). Opening tables, challenging, settling, packs and the market run there with no wallet popups and no fees. Leaving the floor commits and undelegates them back to devnet, where chips are bought and cashed out. |
| **VRF** | `open_pack` / `pack_callback` | The pack asks the VRF queue for randomness; the callback picks the token and rarity from the random bytes without modulo bias (`unbiased_roll`). The app links both the request and the callback so a draw can be checked. |
| **Live price oracle** (Pyth Lazer feeds on the rollup) | `challenge`, `settle` | The start price is read when a player challenges and the end price when the battle settles. Feed accounts are checked against the table, and prices published more than 30 seconds earlier are rejected. |

All game rules live in `programs/pink-slips/src/rules.rs` (unit tested), and the web app mirrors the same maths in `app/src/rules.ts`.

## The two wallets, in plain words

Battles need dozens of quick moves, so the app keeps a small **game wallet** (a devnet-only keypair stored in your browser) that signs them without popups. Your own wallet (Phantom or any wallet-standard Solana wallet) only does two jobs: sending devnet SOL to the game wallet, and receiving it back when you withdraw. **Connect wallet → Enter the game** sets this up. The game wallet is saved per browser and per web address, so it does not move between https://lapocards.vercel.app and the old address. Never put real funds in it.

## Repository layout

```
programs/pink-slips/   Anchor program (lib.rs, rules.rs), Anchor 1.0.2
app/                   Vite + TypeScript web app (dark theme, hash-routed single page)
  src/app.ts           pages, battle screen, packs, market, cashier
  src/game.ts          reads and sends transactions
  src/rules.ts         the game maths, mirrored from rules.rs
  src/card.ts, art.ts  original card art (SVG, no images downloaded)
  practice.html        simulated practice mode
scripts/               devnet scripts: deploy, end-to-end tests, battle proof, cleanup
docs/TEST-RESULTS.md   every test with transaction signatures
```

## Run it

Web app:

```
cd app
npm install
npm run dev        # http://localhost:5173  (?seat=2 gives a second player in the same browser)
npm run build      # type-checks, then builds to app/dist
```

The app talks to devnet through `https://rpc.magicblock.app/devnet` and the rollup at `https://devnet-as.magicblock.app`. No private RPC key is used anywhere in the code.

Program (needs WSL or Linux with Solana tools and Anchor 1.0.2):

```
cargo test -p pink-slips                                         # rule tests
cargo build-sbf --arch v3 --tools-version v1.56                  # devnet needs SBPF v3
anchor idl build -p pink_slips -o target/idl/pink_slips.json     # then copy to app/src/idl.json
node scripts/deploy-program.mjs                                  # upload and upgrade (CLI 3.1.9 cannot deploy v3 itself)
```

Keep `Cargo.lock` as it is: the `anchor-*` crates are pinned to 1.0.2. Scripts in `scripts/` read the admin key from `~/.config/solana/id.json` and keep throwaway test keys in `~/.config/solana/e2e`, outside the repo. No key is committed.

Devnet tests (each uses throwaway wallets and returns their SOL):

```
node scripts/e2e.mjs                                              # two-wallet end-to-end
node scripts/market-e2e.mjs                                       # market, three wallets
node --experimental-strip-types scripts/battle-proof.mjs AB       # score maths vs the program, and the 5-win jackpot
node --experimental-strip-types scripts/wrap-recent.mjs 60        # return SOL from test wallets of the last hour
```

## Test status (devnet, December 2026)

See [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) for every result and signature. In short:

- Rule unit tests: 7 of 7 pass.
- Two-wallet end-to-end: 29 of 29 pass. Market tests on the rollup: 25 of 25 pass.
- Score maths against real battles: in four real devnet battles with mixed tokens, rarities and calls, the winner computed by `app/src/rules.ts` matched the program's result every time. Details in the test results.
- 5-win jackpot payout on the test-USDT table: **passed** on devnet. Five straight wins took a 284-chip jackpot to 0, paid it to the winner and reset the streak (signatures in the test results). To force five wins the test used the settle-timing limit below, and it took seven attempts because a loss resets the streak.
- Live site (https://lapocards.vercel.app), two browsers: join, buy chips (SOL), enter the floor, VRF pack (double click opens one), open / cancel / reopen a table, challenge, refresh mid-battle, battle with a winner, late refund (double click, one transaction), market list / cancel / buy (double click, one purchase), leave, cash out, withdraw, rejected wallet request (with a SIMULATED wallet), phone width 375 px on every page.
- **Not yet tested with a real Phantom (or other browser-wallet) extension.** The connect / send / withdraw path is tested only with a simulated wallet that rejects the signature. That test is planned with the project owner.

## Known limits

Please read these; they are real.

- **Settle timing.** The end price is read when someone settles, anywhere in the 15 seconds after the timer. Whoever settles can choose a favourable moment inside that window. The jackpot test uses exactly this to win deterministically. A production version would fix the end price at the timer (for example from an oracle price at a given time).
- **Jackpot farming.** One person with two wallets can pass wins between them to reach five in a row. There is no identity check, and this is a hackathon game on devnet.
- **Challenger sees the table.** The challenger sees the creator's card and call before choosing theirs.
- **Nobody settles, both refunded.** There is no crank. If both browsers are closed for more than 15 seconds after the timer, anyone can still settle, but the result is a refund of both stakes and cards.
- **VRF pending.** If the VRF callback never arrives, the player stays in "pack pending" and cannot open another pack or leave the floor.
- **Rounding.** A 20-chip sale gives the jackpot 0 and the house 1 chip (80 % of a 1-chip fee rounds down).
- **Listings stay delegated.** A listing account stays on the rollup after its owner leaves the floor.
- **Game wallet in the browser.** Its key lives in local storage, unencrypted. It is devnet-only by design; do not send it real funds.
- **Coarse prices for tiny tokens.** BONK and PEPE prices have few significant digits at 8 decimals, so their scores move in larger steps.
- **Full collections.** A player holds at most 16 cards (including cards listed or in a battle). A winner with a full collection leaves the extra card behind.
- **Devnet only.** Nothing here touches mainnet or real money. Practice mode is labelled SIMULATED.
- **Old address.** https://pink-slips-phi.vercel.app still works. Its game wallets are separate (they are saved per web address), so nothing there carries over to Lapo Cards; cash out on the old site first if you used it.

## Credits

Original card art and interface by this project. Music in the demo video (when made): "The Feeling" by AgusAlvarez & Luke Bergs, from freetouse.com, used under the Free To Use licence.
