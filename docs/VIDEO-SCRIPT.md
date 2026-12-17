# Lapo Cards demo video: script and timing for approval (version 3, 17 Dec)

Target 2:45, hard limit under 3:00. Voice: an ElevenLabs voice named "Alex" (you choose from six samples, see below). Dark mode everywhere. Same style as the Meno video: first person, short sentences, one screen recording per scene, subtitles. **Nothing is rendered until you approve this.**

Everything is Solana **devnet** with test tokens. Every clip carries a small tag in the corner, so the video never passes history off as live:

- **LIVE** = a screen recording made for this video, on https://lapocards.vercel.app, on devnet.
- **YOUR RECORDING** = your own screen recording of your Phantom wallet (to come).
- **PAST, 17 DEC** = an explorer page of a transaction that already happened earlier today. These are your two Phantom accounts and their game wallets; the full list, read straight from the chain, is kept privately and is not in this repository. Nothing is reworded.
- The practice page, if shown, is labelled "simulated" on screen.

## The wallets (from the chain)

| Wallet | What it is | What it did (devnet, 17 Dec) |
|---|---|---|
| Phantom 1 | Your Phantom account 1 (it holds the SOL) | Received 5 SOL from another devnet address, then sent 0.2, 0.2, 0.1 and 0.5 SOL to its game wallet. It has never received anything back. |
| `68jJ9eMw…DYwe` | Game wallet of Phantom 1 | Joined, bought chips, opened 3 packs of 100 and 3 of 500 chips, opened tables, challenged and was challenged, played the Bot twice, listed and bought cards, left the floor and cashed out once. |
| Phantom 2 | Your Phantom account 2 | Sent 0.2, 0.12 and 0.5 SOL to its game wallet. Nothing back. |
| `9o5MGXBD…CHPd` | Game wallet of Phantom 2 | Joined, bought chips, opened packs (3 of 100, then 2,000, 500, 500, 500), opened and challenged tables, listed and bought cards, cashed out once. **It has an open table (JUP up, Bronze) that you can cancel in your browser.** |

## What is missing for the video, and exactly what to click

1. **Withdraw back to Phantom.** Neither Phantom account has received SOL back. On https://lapocards.vercel.app in your browser: Cashier → press **Cash out** (follow the steps) → press **Connect wallet**, choose Phantom → press **Withdraw SOL back** and approve. I will confirm it on devnet.
2. **Pack of 1,000 or more with the confirmation pop-up** in your own wallet (Packs → 1,000 → Open pack → confirm). Optional: I can show it from my own test wallet instead, labelled.
3. **Your screen recording** of steps 1 and 2 and of connecting Phantom and sending SOL (Windows: Win+Alt+R, or Win+G → Capture; the file lands in `Videos\Captures`). Give me the file path.

## Scenes

| # | Time | On screen | Voice |
|---|---|---|---|
| 1 | 0:00–0:14 | **LIVE.** Home: prices moving, card fan | This is Lapo Cards. It turns the live market into a card duel. Every card is a token. Every battle is settled by a real price, on Solana devnet, with test tokens only. |
| 2 | 0:14–0:32 | **LIVE.** Packs: type 500, the chances appear ("calculated by the program"), press Open. Then type 150 and show "nothing is rounded for you" | Cards come from packs, and I choose the size, from a hundred to ten thousand chips. More chips improve my chances. They never guarantee a rare. The program works out the chances, and they are on screen. |
| 3 | 0:32–0:46 | **LIVE.** The reveal; then **PAST, 17 DEC:** explorer page of your 500-chip pack `3wkb9aTd…` and its VRF callback | All eight tokens light up while MagicBlock's randomness is on its way. The frame slows and stops on the card the chain picked. Same timing every time. |
| 4 | 0:46–1:12 | **YOUR RECORDING:** connect Phantom, send SOL, Get chips. Then **PAST, 17 DEC:** explorer pages of Phantom 1's transfers to its game wallet | Chips are how you play. My Phantom wallet only sends SOL to my game wallet, and takes it back. It never signs a move. Here are my real transfers on devnet. |
| 5 | 1:12–1:40 | **LIVE** (two browsers, my test wallets): open a table, the second player challenges, both cards face to face, timer, result. **PAST, 17 DEC:** explorer for the challenge between your two game wallets | I pick a card, a table and a call. A second player joins. Both start prices come from the oracle right then. After sixty seconds the better price move, plus the card's rarity bonus, wins the pot and both cards. |
| 6 | 1:40–1:58 | **LIVE.** Play the Bot panel with its limits; a battle labelled Bot. **PAST, 17 DEC:** your Bot challenge `8SZF8ggx…` on the explorer | Nobody online? Play the Bot. It has no private key at all. Its card and its call come from the same randomness, after I lock in. It never counts towards the jackpot, and it has limits for every player. |
| 7 | 1:58–2:14 | **LIVE.** Market: list and buy a card. **PAST, 17 DEC:** your ListCard and BuyCard transactions | Cards can be traded on the market. Five wins in a row pays the jackpot. |
| 8 | 2:14–2:30 | **YOUR RECORDING:** Cash out and Withdraw back to Phantom, with the explorer pages for those two transactions (only once you have done it) | Then I cash out and send the SOL back to Phantom. Both steps are on the explorer. |
| 9 | 2:30–2:45 | Test results page, the known limits, the closing card with the URL and the music credit | It all runs on the rollup with no wallet popups. The tests and their transactions are public. The limits are listed honestly: the timing gap is smaller, not gone, and a battle can still end in a refund. Lapo Cards, live on devnet. |

About 410 spoken words. If the read runs long, scene 7 is cut first. If step 8 is not done by recording time, scene 8 is dropped and scene 4 says "this is how SOL goes in"; the video will not claim a withdrawal that did not happen.

## Honest notes that appear on screen

- "LIVE" and "PAST, 17 DEC" tags on every clip, as above.
- "Test tokens on Solana devnet. Nothing here has real value."
- Refund rate: 0 in 42 scripted battles and 1 in 3 in a hand test, so "smaller, not gone".
- The jackpot on devnet is test money that I reset by winning it back in a test.

## Voice: six "Alex" samples

There is no plain "Alex" in ElevenLabs; there are many. Sample files (each is the voice's own public preview) are in `C:\dev\pink-slips-video\voice-samples\`:

1. `1-Alex-the-natural-American.mp3` (warm, early 30s)
2. `2-Alex-Clear-American-Narrator.mp3` (calm, explainer)
3. `3-Alex-Deep-Relaxed-Professional.mp3` (deep)
4. `4-Alex-YouTube-Narrator.mp3`
5. `5-Alex-Carter-Storytelling.mp3`
6. `6-Alex-Down-to-Earth-Friendly.mp3`

The Meno video used a free Microsoft voice called "Andrew". If that is the voice you meant, tell me, and I will not use ElevenLabs.

## Music and its licence (I re-read it today)

`AgusAlvarez & Luke Bergs - The Feeling (freetouse.com).mp3`, about 16 dB under the voice, fading out over the last 3 seconds. Credit in the video description and on the last card:

> Music from Free To Use
> Source: https://freetouse.com/music
> The Feeling by AgusAlvarez & Luke Bergs

**One risk you should decide on.** The Free To Use *free* licence covers "user-generated content" by an individual. It forbids use in "commercial content" and "digital products" made to promote a business or earn money. A hackathon entry posted by you as an individual is probably fine, but a prize-seeking product demo is a grey area. If you want to be certain, their paid Personal or Commercial plan removes the question, or I can leave the music out. Your call.

## Before rendering I need

1. Your OK on this script, or your changes.
2. Which Alex (1 to 6, or Andrew).
3. Your decision on the music risk.
4. Your recording and the withdrawal (steps above), or your OK to drop scenes 4 and 8 as "past history" only.
