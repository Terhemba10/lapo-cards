# Lapo Cards: submission text (MagicBlock Solana Blitz v11, "Play the Market: Entertainment Finance")

Submit at build.magicblock.app. Deadline treated as 22 Dec 10:00 UTC; aim to submit on 21 Dec.

## Short pitch (about 50 words)

Lapo Cards turns the live market into a card duel. Open provably random packs, stake a token card at a table, and call the price up or down for 60 seconds. The better real price move wins the pot and both cards. Rollup speed, no popups, test tokens only on Solana devnet.

## One-line description

Two-player token-card duels settled by live oracle prices, on a MagicBlock Ephemeral Rollup, with VRF card packs, a card market and a jackpot.

## What it does (for the form)

Players collect token cards (BTC, ETH, SOL, BONK, DOGE, WIF, PEPE, JUP) in four rarities, each with a score bonus. Two players stake chips and one card each and call a token's price up or down. After 60 seconds the better price move in the called direction, plus the rarity bonus, wins the pot minus 5 % and keeps both cards. 80 % of the fee feeds a jackpot that pays out after five wins in a row. Packs, tables, battles and a card market all run on the rollup, with no wallet popups.

## How MagicBlock is used

- **Ephemeral Rollups:** player, table, house and market-listing accounts are delegated to the rollup (`devnet-as.magicblock.app`) so tables, challenges, settlement and the market run quickly and free of fees; leaving the floor commits and undelegates back to devnet for buying and cashing out chips.
- **VRF:** every card pack is drawn from VRF randomness (`open_pack` and `pack_callback`), in sizes from 100 to 10,000 chips. A 100-chip pack has 60 / 25 / 12 / 3 % chances; bigger packs improve them (legendary capped at 10 %) and never guarantee anything. The program calculates the chances, and the roll is unbiased.
- **Crank (Hydra):** each battle schedules a MagicBlock crank that settles it at the end slot, so the winner does not depend on who presses settle, and it works with both browsers closed.
- **VRF for the Bot:** the Bot opponent, a key-less program-derived player, takes its card and its up or down call from VRF randomness after the human has locked in.
- **Live oracle prices on the rollup:** the start price is read at challenge and the end price at settlement, from the rollup's price feed accounts, with feed and staleness checks.

## Links

| Field | Value |
|---|---|
| Live site | https://lapocards.vercel.app |
| Practice mode (simulated) | https://lapocards.vercel.app/practice.html |
| Program (devnet) | https://explorer.solana.com/address/FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft?cluster=devnet |
| Market upgrade transaction | https://explorer.solana.com/tx/3GCLmzuxsMAUFy2JQAVKe4Y89A4xacAwS5cKkQLtrTMqPxVUMuYs9LB5TA87PKRJNM7oYkJAYw95SFcAhF18yfm7?cluster=devnet |
| Pack sizes upgrade transaction | https://explorer.solana.com/tx/5iuyh3xRgG3KbPCrdwxEz3suqRTFVHVfecTscm6Z6Z15u8jddXz4eTK2iiWtVJRxXn2nkfkEdYnVR6V3BuZaExrQ?cluster=devnet |
| Test results with signatures | `docs/TEST-RESULTS.md` |
| Real wallet activity (Phantom accounts and their game wallets), read from the chain | `docs/DEMO-WALLETS.md` |
| Source code | **Not yet published.** Needs your OK to create a GitHub repository and push. |
| Demo video | **Not rendered yet.** Script v3 is in `docs/VIDEO-SCRIPT.md`, waiting for your approval. |

## Notes for judges

- Devnet only. Test SOL and a test USDT with no value. Practice mode is simulated and labelled so.
- Known limits are listed in the README (the settle-timing gap is smaller, not gone; jackpot farming with two wallets; the Bot can be drained by many wallets, and others).
- The real-wallet (Phantom) path has been tested only with a simulated wallet so far; a hands-on Phantom test with the project owner is planned before submission.
