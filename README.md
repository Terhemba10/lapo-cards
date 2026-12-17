# Lapo Cards

**Stake a token card, call the market, win theirs.** A two-player card game on Solana **devnet** (test tokens only, nothing here has real value), built for MagicBlock Solana Blitz v11, "Play the Market: Entertainment Finance".

- Play: https://lapocards.vercel.app (the first version, under the old name Pink Slips, is still up at https://pink-slips-phi.vercel.app)
- Program: [`FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft`](https://explorer.solana.com/address/FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft?cluster=devnet) on devnet (the program keeps its original crate name, `pink_slips`)
- Practice mode (SIMULATED: made-up prices and opponents, no wallet): https://lapocards.vercel.app/practice.html

## How the game works

Eight token cards (BTC, ETH, SOL, BONK, DOGE, WIF, PEPE, JUP), each in four rarities with a score bonus: Common +0, Rare +1, Epic +3, Legendary +6 basis points.

1. **Packs.** You pick the size: any amount from 100 to 10,000 chips in steps of 100 (quick buttons for 100, 500, 2,000 and 10,000). One pack gives one card, drawn with MagicBlock VRF, and each token is equally likely. A bigger pack improves the *chances* of Rare, Epic and Legendary and never guarantees them. A 100-chip pack keeps the original chances. The program calculates the chances (`pack_odds` in `rules.rs`); the page asks it with `quote_pack` and shows what it answers, so the website keeps no table of its own. Amounts are never rounded: 0, 150, 10,100 and anything else off the steps is refused by the program (`BadPackSize`) and by the page, and you are charged exactly the amount you typed. From 1,000 chips the page asks you to confirm, showing the price and the chances. There are no fake near-misses.

   | Chips | Common | Rare | Epic | Legendary |
   |---|---|---|---|---|
   | 100 | 60 % | 25 % | 12 % | 3 % |
   | 500 | 45 % | 30 % | 20 % | 5 % |
   | 1,000 | 40.01 % | 31.33 % | 22.66 % | 6 % |
   | 2,000 | 30 % | 34 % | 28 % | 8 % |
   | 10,000 | 15 % | 35 % | 40 % | **10 % (cap)** |

   Sizes in between lie on a straight line between the two nearest rows (whole basis points), so every size adds to exactly 100 % and legendary never passes 10 %. Bigger packs are worse value per chip: 10,000 chips buys one card, while 100 small packs would give about three legendaries. Pack money goes to the jackpot. A pack in flight is stored in the player's old `pack_pending` byte as the price divided by 100, so accounts and pending packs from before the change keep working (an old pending pack, stored as 1, is a 100-chip pack).
2. **Tables.** A player stakes chips (Bronze 50, Silver 200, Gold 1,000) and one card, and calls a token's price up or down. Another player challenges with a card of their own and their own call.
3. **Battle.** A battle lasts 6,000 rollup slots (about 60 seconds). Each side's score is `(price change in their called direction, in basis points) + card bonus`. The better score wins the pot minus 5 % **and keeps both cards**. Equal scores return stakes and cards. A MagicBlock crank settles the battle at the timer, so the winner does not depend on who presses settle or when. If no fair end price exists, both sides are refunded.
4. **Jackpot.** 80 % of every 5 % fee (and all pack money) feeds a jackpot per currency. Win five battles in a row and you take it.
5. **Market.** List a card for chips, cancel, or buy. The same 5 % fee applies, the seller sees what they will receive before listing, and a buyer only ever pays the price they saw.
6. **Cashier.** Chips are bought and cashed out with devnet SOL (500 chips = 0.05 SOL) or a test USDT (1 USDT = 100 chips). The two balances never mix. Buying and cashing out need you off the floor, so **Get chips** (shown in the top bar when chips are low, and on the Cashier) walks through the steps: it names anything in the way (an open table, a listing, a battle, a pending pack), gives a button to fix each, cancels nothing without a click, leaves the floor, buys, and then offers to re-enter. The Cashier shows the connected wallet, the game wallet and the chips as three separate balances.
7. **Pack opening.** All 8 token cards appear and a highlight runs while the VRF result is awaited, then slows on a fixed schedule and stops on the real card, which grows and flips to show rarity and bonus. The timing never depends on the card won, so rare cards get no extra pause and there are no fake near-misses. If no result arrives, no card is shown and the screen says so.

## How it uses MagicBlock

| Feature | Where | What it does |
|---|---|---|
| **Ephemeral Rollup** (`ephemeral-rollups-sdk` 0.18.2) | `delegate_player`, `delegate_table`, `delegate_house`, `delegate_listing`, `leave_floor` | A player's account, their table, the house and market listings are delegated to the rollup (`https://devnet-as.magicblock.app`). Opening tables, challenging, settling, packs and the market run there with no wallet popups and no fees. Leaving the floor commits and undelegates them back to devnet, where chips are bought and cashed out. |
| **VRF** | `open_pack` / `pack_callback` | The pack asks the VRF queue for randomness; the callback picks the token and rarity from the random bytes without modulo bias (`unbiased_roll`: two bytes at a time, values of 60,000 and over skipped), using the chances of the size that was paid for. The app links both the request and the callback so a draw can be checked. |
| **Live price oracle** (Pyth Lazer feeds on the rollup) | `challenge`, `settle`, `crank_settle` | The start price is read when a player challenges. The end price is the first oracle update whose slot falls in the 30 slots (about 0.3 s) after the battle's end slot. Feed accounts are checked against the table. If either feed has no update in that window, the battle is refunded. |
| **Scheduled crank** (Hydra, `ephemeral-rollups-sdk` feature `crank`) | `schedule_settle` | Right after a challenge, either browser sends `schedule_settle`. It asks MagicBlock's crank to call `crank_settle` from the end slot, every 3 slots, up to 13 times, paid from a small program-owned fuel account. It is a separate step because a failing crank call cannot be caught on Solana, so it would take the challenge with it; if scheduling fails, the challenge still stands and the battle is refunded. |

All game rules live in `programs/pink-slips/src/rules.rs` (unit tested), and the web app mirrors the same maths in `app/src/rules.ts`.

## The two wallets, in plain words

Battles need dozens of quick moves, so the app keeps a small **game wallet** (a devnet-only keypair stored in your browser) that signs them without popups. Your own wallet (Phantom or any wallet-standard Solana wallet) only does two jobs: sending devnet SOL to the game wallet, and receiving it back when you withdraw. **Connect wallet → Enter the game** sets this up. The game wallet is saved per browser and per web address, so it does not move between https://lapocards.vercel.app and the old address. Never put real funds in it.

## Repository layout

```
programs/pink-slips/   Anchor program (lib.rs, rules.rs), Anchor 1.0.2
app/                   Vite + TypeScript web app (dark theme, hash-routed single page)
  src/app.ts           pages, battle screen, packs, market, cashier; Recent activity lives in the left menu (shell.ts)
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
- 5-win jackpot payout on the test-USDT table, **under the crank rule**: passed on devnet on the first attempt. Five straight wins took a 516-chip jackpot to 0 and paid the winner 565 chips (payout 95 + jackpot 516 + this battle's cut 4 - 50 stake). Card rarity made the winner certain. See `docs/test-logs/jackpot-crank-rule.log`.
- Crank settle: 24 of 24 battles settled by the crank 0.28 to 0.37 s after the end slot, no refunds. With no crank, 6 of 6 hand-settled battles ended in refunds, and 4 of 4 idle battles were refunded by the first caller. Details in the test results.
- Live site (https://lapocards.vercel.app), two browsers: join, buy chips (SOL), enter the floor, VRF pack (double click opens one), open / cancel / reopen a table, challenge, refresh mid-battle, battle with a winner, late refund (double click, one transaction), market list / cancel / buy (double click, one purchase), leave, cash out, withdraw, rejected wallet request (with a SIMULATED wallet), phone width 375 px on every page.
- **Not yet tested with a real Phantom (or other browser-wallet) extension.** The connect / send / withdraw path is tested only with a simulated wallet that rejects the signature. That test is planned with the project owner.

## Known limits

Please read these; they are real.

- **Settle timing: the gap is smaller, not gone.** A scheduled crank settles at the end slot and the end price must come from an oracle update in the following 30 slots (about 0.3 s), so nobody can wait for a better price. Still true: (1) if the crank does not run, a player can settle by hand, and inside that 0.3 s window they could pick between the few oracle updates in it. Measured on devnet, the price moves inside such a window by under 0.3 bp at the median, about 1 to 3 bp at the 99th percentile and up to about 9 bp at the worst. (2) The end price is the first update in the window, not the price at the exact timer. (3) A battle lasts 6,000 slots, and slot time drifts about 10 %, so it lasts roughly 56 to 63 seconds. (4) The crank is MagicBlock's public Hydra cranker; if it is down, battles end in refunds. (5) The fuel account that pays for cranks holds 0.1 SOL, enough for about 10,000 battles; refilling needs it to be undelegated and delegated again.
- **Hand settling mostly refunds.** Measured with no crank: 6 of 6 hand-settled battles ended in a refund, because a settle call arrives 35 to 87 slots (0.35 to 0.87 s) after the end slot, after the fair window has closed. The app still tries, but the crank is what makes battles settle.
- **Jackpot farming.** One person with two wallets can pass wins between them to reach five in a row. There is no identity check, and this is a hackathon game on devnet.
- **Challenger sees the table.** The challenger sees the creator's card and call before choosing theirs.
- **Battles started before the upgrade.** The program keeps the old 15-second rule for any battle that began before the crank upgrade, so existing accounts keep working.
- **VRF pending.** If the VRF callback never arrives, the player stays in "pack pending" and cannot open another pack or leave the floor.
- **Rounding.** A 20-chip sale gives the jackpot 0 and the house 1 chip (80 % of a 1-chip fee rounds down).
- **Listings stay delegated.** A listing account stays on the rollup after its owner leaves the floor.
- **Game wallet in the browser.** Its key lives in local storage, unencrypted. It is devnet-only by design; do not send it real funds.
- **Coarse prices for tiny tokens.** BONK and PEPE prices have few significant digits at 8 decimals, so their scores move in larger steps.
- **Full collections.** A player holds at most 16 cards (including cards listed or in a battle). A winner with a full collection leaves the extra card behind.
- **Devnet only.** Nothing here touches mainnet or real money. Practice mode is labelled SIMULATED.
- **Old address.** https://pink-slips-phi.vercel.app still works. Its game wallets are separate (they are saved per web address), so nothing there carries over to Lapo Cards; cash out on the old site first if you used it.

## Open tables, notices and sharing

When another player has an open table, **Play** in the sidebar shows a count badge (or LIVE during a battle) and every page shows a small notice with a **Join** button. The notice sits in the page flow, never over buttons, can be hidden with the x, and never lists your own table. **Join** opens the Play page with that table at the top and a Challenge button. A waiting table has a **Share table** button that copies a link of the form `https://lapocards.vercel.app/#play?table=<address>`; it opens straight to that table, also for someone who has not joined yet (it then shows the steps to get set up and keeps the table at the top). If the table has been taken or cancelled, the page says so.

## The Bot (an opponent when nobody is online)

**Play the Bot** on the Play page seats a computer opponent at your own table, so a solo player can battle. It is always labelled **Bot**, and it uses the same program, the same oracle prices and the same crank as a human opponent.

- **No private key exists for it.** The Bot's owner address is a program-derived address (`["bot"]`, `GSwAqFza4o2XWV8hve1h71PCuTMrSCteYNduLReJGEG2`), which by construction has no key. Its player account is `9PzYcA4u1s4HjCvT2jMcsESub22KKFJne2d4HkZ3m7hA`. Nothing secret is in the code, the website or any server, and it works while anyone's computer is off, because it only acts when the program is called by a player.
- **Its card and its up or down call come from the VRF.** You lock in your card and your call first (`open_table`). Then `bot_challenge` locks the table and asks the VRF oracle for a random number. In the oracle's callback (`bot_callback`, which only the VRF program can call) the program uses that number to pick the Bot's card from its collection and its direction, and reads both start prices in the same transaction. Nothing on chain says what the Bot will do before that, nobody can time the start, and you cannot cancel once it has started.
- **Limits per player:** SOL tables only, Bronze or Silver only, 6 battles and 600 chips staked per 24 hours, 30 battles in total. That caps what any one player can win from the Bot at 6 cards and 600 chips a day. The record lives in a small per-player account (`["botlog", owner]`), created the first time you press the button.
- **Spam:** the Bot has no table of its own to spam. It sits at the asking player's table, so each player can only ever have one request running, and the limits above apply.
- **Jackpot:** a battle against the Bot never feeds or wins the jackpot, never counts towards your five-win streak, and does not change your win and loss record. The whole 5 % fee goes to the house.
- **Bankroll:** the Bot started with 4,000 SOL chips and 14 cards, funded by the admin through the vault. It cannot be topped up while it is on the rollup, and when its chips or cards run out the button says so. This is a devnet demo opponent, not a house that can be farmed for ever.
- **Honest weaknesses.** (1) The oracle operator sees the random number before the program does; we trust the VRF as with packs. (2) Anyone can use many wallets, each with its own limits, to take cards and chips from the Bot until it runs out; that is the price of an opponent with no key. (3) The Bot's cards are random, mostly Common, so a player with a Rare or better card has a small edge by design; that is why the limits exist. (4) The Bot plays SOL chips only.

## Sound

Everything you hear is generated in the browser with the Web Audio API in `app/src/audio.ts` and `app/src/packfx.ts`. There are **no audio files** and no third-party sounds, so there is nothing to license. The speaker button in the top bar has separate Music and Effects switches, remembered in the browser. Sound starts after your first click or tap (browsers block it before that).

| Sound | Source |
|---|---|
| Battle music (soft pad and arpeggio, very quiet, fades in and out, battles only) | synthesized in code, original |
| Card flip, pack shuffle, stake, up and down calls, tick, win, loss, refund, jackpot, market sale | synthesized in code, original |
| Pack opening: rising hum while waiting, tick on each jump, reveal fanfare (bigger for rarer cards) | synthesized in code, original |

## Credits

Licence: MIT (see `LICENSE`). Original card art and interface by this project. Music in the demo video (when made): "The Feeling" by AgusAlvarez & Luke Bergs, from freetouse.com, used under the Free To Use licence.
