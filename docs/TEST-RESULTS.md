# Lapo Cards test results (devnet only)

The first section below is the retest of the **new site, https://lapocards.vercel.app** (17 Dec 2026, UTC). Everything after it was run on the first version of the app, under its old name Pink Slips (https://pink-slips-phi.vercel.app, still online), against the same program.

Old site
Program: `FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft`
Upgrade with the market: `3GCLmzuxsMAUFy2JQAVKe4Y89A4xacAwS5cKkQLtrTMqPxVUMuYs9LB5TA87PKRJNM7oYkJAYw95SFcAhF18yfm7`

## New site: https://lapocards.vercel.app (browser, two players)

| Test | Result | Transactions |
|---|---|---|
| Connect, join the game, buy 1,000 SOL chips, enter the floor (both players) | PASS | join [`23X2dQhc1T…`](https://explorer.solana.com/tx/23X2dQhc1TDrSuUmVbgQMJYZGrFQRr715KJspxQgHpgvZUmtJwJyuwRKams5yBptWfNqJJxpBFpLmUJUmX5toFy4?cluster=devnet), buy [`TUJx9zvnxi…`](https://explorer.solana.com/tx/TUJx9zvnxiFBgBocUDaZW8zqHoLyGFkfSgPLyBYcanBRqcVbqLEouhMTLmiqNiqv2pVREMJdm5DGowRdXZgBKqf?cluster=devnet), enter [`5kUNQUYSKn…`](https://explorer.solana.com/tx/5kUNQUYSKnVTK8DawfRqYuFYXjqNv1aNpqwxG9hzkwHQsV8az3rtA9V74hVpWkkVfdxh83oWZDZ2A5NLpCdiLW46?cluster=devnet) |
| Open a table, cancel it, reopen it (double click opens one) | PASS | open [`67eG9FWiFn…`](https://explorer.solana.com/tx/67eG9FWiFnVopXtfx8NHmg7hFh2hcH12d5go8d8jPURxznd3o4dJtoxE3KatnSrSPLt8MzxJJpSbBjv1e4F66KLZ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), cancel [`43o1LUctvf…`](https://explorer.solana.com/tx/43o1LUctvf1L8tv9SFk75GA6t9feJuMDZgEnWgZt1P2Za83jdNToBXJJPV8WVUAkBowhKY8hvpYGCbq5g2v1t2zZ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), reopen [`43ePhjVAgp…`](https://explorer.solana.com/tx/43ePhjVAgpZzuA5ERxnP9FawfANJeBJKmTMNXJvpu3kmFC5edHePX9FtTEHHesGvpbWuPn73qQt8nQkct9U5CaPL?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Challenge, battle screen, refresh mid-battle (restored with countdown), auto-settle, win / lose screen | PASS | challenge [`vLykDqtCEi…`](https://explorer.solana.com/tx/vLykDqtCEifnR8VDyaWasSe23ZnUMT2iFG8XHgUsF9YfJtNXBuWto9yRPgNUo8dHrgEwhaMYNzdgUq31mdb7ArN?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), settle [`2n23aB5ok3…`](https://explorer.solana.com/tx/2n23aB5ok3rTwBPLyt9nQua47swWQwpFhEBjccpaxL3TdY8doJT1yyQQRsm4VHeQPedWvoECzTLRtAvLdz65P85H?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app). Winner chips 1,000 → 1,045 (+95 −50), as the pot maths says. |
| VRF pack, both players (double click opens one pack) | PASS | seat 1 [`4J6hbGCjQK…`](https://explorer.solana.com/tx/4J6hbGCjQKaNEwoUUXjWqSoQwXFVKjHAGHRqgL2unsZSBbYAVZ8T5CtiVJ6knuhXBJJrduf2M6tLKMYrUBQws7ex?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), seat 2 [`3sryDsTxVp…`](https://explorer.solana.com/tx/3sryDsTxVpDCCTnUDoXWKFoonZEMXiN55SKFAJACYD4oaMGFq37qqtEzcaooxbyWxHpfFqFyhf5FcN3XkcJPbJPT?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Market: list (double click lists once), buy (double click buys once), cancel | PASS | list [`2bw2eAjWgh…`](https://explorer.solana.com/tx/2bw2eAjWghLvncNP7VAgcaZ1dfW85hUREJrttGETUhZXurwR5gYbnbKeeaZzzDegWnW52vX4Ai6RxLJqGp6j6znG?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), buy [`4TMkvuNX26…`](https://explorer.solana.com/tx/4TMkvuNX26ubG3tRXCnQBbJxhzKh2kPfqXY3KVfpiXfr8C6MuEtADLnmVNQRyonsPg5p7L6ZacSTgza6URdGX1e6?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), cancel [`3Hwm3fsYjM…`](https://explorer.solana.com/tx/3Hwm3fsYjM7NHexTfmaeLxG1gJ1cu8b9sd2Fj5wCkH2sTCBjYRB6wcjXQZu4fv2Dspxs8N9MCekaLK4owZVyV7DJ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app). Fee shown before listing: 6 of 120 chips, seller receives 114. |
| Leave the floor, cash out 680 chips (= 0.068 SOL), withdraw SOL to a typed address (double click sends once) | PASS | leave [`RSkDmCqqH3…`](https://explorer.solana.com/tx/RSkDmCqqH3Q37hDPm1ZuHYwzn8bXGpkXMtjF2YrqiC6XGGqRaiVatXa8MseUPu9bt7rMLqhLQ9Pdb9eH1QwLcZh?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), cash out [`24pXR2X8r8…`](https://explorer.solana.com/tx/24pXR2X8r87QV7KAqfjabUyurrqJ7taxJLqCVkQK98TaxzQkxzigeDJvrCihgrs4kMC9mc7shmYGaAfuerDuiVYg?cluster=devnet), withdraw [`2MxeVT4G8v…`](https://explorer.solana.com/tx/2MxeVT4G8vnmPiq6cYRt62N6wJLipxyvDay9VNNaJJUD1eDQHP7RhDh1WSp6NWv4ht4izQu51ECxzzReWzsSLYzy?cluster=devnet). Balance rose by 0.0683 SOL. |
| Late refund: nobody settles for more than 15 s, screen shows EXPIRED and a "Refund both" button, double click sends one transaction, stake returned (345 → 395 chips) | PASS | refund [`4d8MRJjZpi…`](https://explorer.solana.com/tx/4d8MRJjZpiT8yU3UAfTmYMpzJ8B6qdHsgFdwLPtJDtwqqfpBafusc7eALapCY1NB9ii26nw49Nw7jp6BuVh3TgZc?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app). The result screen first said DRAW with scores; fixed to say REFUNDED, redeployed. |
| Leave, cash out and withdraw at the end (both players) | PASS | seat 1 leave [`5ZVQ5KnuRP…`](https://explorer.solana.com/tx/5ZVQ5KnuRPkvM9Wb8SMnswzxAo79Eo12Fu3ESyAiGsapMx8Xu6nHtzn6yHcc6GFNN91v1P1yjzQpbw4zyApEpyBU?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), cash out [`cumeLuGGea…`](https://explorer.solana.com/tx/cumeLuGGeapKvhBSd2SCDKSrMTf8YwjpRyTM9y9xWjnZAwJs7nrj1CFpMT5n7btp9jbXcd4E3LmHC8xSSUiowK3?cluster=devnet); seat 2 leave [`4U9obzxGj6…`](https://explorer.solana.com/tx/4U9obzxGj6wvMGwAnMYhfEvSdW8vVkv7TUPaRtpZUpF8tMfibKbHAasVtMT5CSoF6BrvTNmvfMPKxDD4HVLS3zdQ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app), cash out [`2EqhxgjWyV…`](https://explorer.solana.com/tx/2EqhxgjWyVxMgtch7ZG3SHLhD5VBVfMcTJ9fgAPWz5u8oaZJMqf11hd7X9hmErjZnaFBDVy8yYL5JaVF8RJWnwo8?cluster=devnet) |
| Rejected wallet request, with a SIMULATED wallet | PASS | No transaction. Message shown: "you declined it in your wallet. Nothing was sent." |
| Home page: featured cards never cover text, price strip never clips, tiny prices show digits (BONK 0.0001893, PEPE 0.0003751) | PASS | Overlap and clip checker run at 360, 420, 600, 700, 821, 900, 1001, 1100, 1180, 1182, 1250, 1400, 1600 and 1900 px wide. It found an overlap at 1001 px (fixed by stacking the hero up to 1180 px) and the check then passed at every width. |
| Phone width 375 px: every page has no sideways scroll, menu opens | PASS | All eight pages, checked with a script. Screenshot check, no transaction. |
| Not tested | OPEN | A real Phantom / browser-wallet extension (connect, send SOL in, withdraw back). Planned with the project owner. |

## Score maths against real battles (devnet, scripts/battle-proof.mjs phase A)

Four real battles on the rollup between players holding VRF-pack cards of different tokens, rarities and calls. Just before and just after each settle transaction the script read the oracle prices (both feeds in one request) and scored both sides with `app/src/rules.ts`, the same file the web app uses and a mirror of `score` in `rules.rs`. The "just before / just after" pair brackets the price the program used, which is read at the moment it settles. The winner the app computed matched the winner the program recorded in **4 of 4** battles (both brackets agreed in every one). The numbers include the rarity bonus (Rare +1 bp, Epic +3 bp).

| Cards and calls | App score before / after settle | Program winner | Settle |
|---|---|---|---|
| PEPE common, up, start 0.00037390 | WIF common, up, start 0.10877037 | A +2.94 / +3.74 bp, B +0.04 bp | A | [`2fNqzT1jYp…`](https://explorer.solana.com/tx/2fNqzT1jYpaS7NFRp35jgbGBX6NMyrvzCF6CKoyewQZPoaYAUb8tDpCJrj9TTQsjxQKFxTVZt5sccxZYKiQ5XHQA?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| PEPE common, down, start 0.00037392 | JUP rare, up, start 0.19172630 | A −3.21 / −1.87 bp, B +0.34 / +0.29 bp | B | [`ciPnYPE8z3…`](https://explorer.solana.com/tx/ciPnYPE8z3s1UHromeGuQah7GNaggjtkUZ3maMJjB8bhHw3qhaHDuekAwLbSXP2mtym6h1QNjN2BsEYj1p2J3Cn?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| JUP common, up, start 0.19172635 | DOGE common, down, start 0.04547526 | A −0.67 / −0.72 bp, B +7.19 / +7.22 bp | B | [`2y76j1kGaw…`](https://explorer.solana.com/tx/2y76j1kGawLV2VU34YkpZC9Rh5Bff1tby1FB2aumM6Rs7Pm65f1LmQupn75Xw3DyVgzam7ft6E9uRRRPjgvLFg2M?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| ETH epic, down, start 1,403.27294722 | WIF epic, down, start 0.10877070 | A +0.81 / +0.85 bp, B +2.99 bp | B | [`5YyMWA4NgB…`](https://explorer.solana.com/tx/5YyMWA4NgBfwcPmFyug7FhFaXkWCaauJJg2hKcWUopzfWkpmxyMMS5pXaEVPGivpn69Jnuo3awtrLdEbdkYEhGfR?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |

An earlier run of the same check had one battle marked "not decisive": two identical cards (PEPE epic, up, same start) came out as a draw on chain, which is correct for equal scores. The script had read the two feeds in two separate requests, so the oracle moved between them. It now reads both in one request.

Reading the same numbers off the live site: in a real battle, BONK common calling up, start 0.00018929, now 0.00018921, showed −4.23 bp, and WIF epic with a flat price showed +3.00 bp (0 move + 3 bp bonus). Both match the formula. The result screen now says "Reading just after settlement", because the program does not store the end price it used.

## Jackpot payout (devnet, scripts/battle-proof.mjs phase B, test-USDT table)

One winner beat five different challengers in a row at the Bronze table (50 chips each). To make winning likely, the script watched the oracle and settled during the 15-second window at a moment when the app's score maths said the winner was ahead. That uses the settle-timing limit described in the README; it is how the test forces five wins. The winner reached five in a row once. Six earlier attempts over several runs ended at 0 to 3 wins when a loss reset the streak; the payout came on attempt 2 of the last run. The script retries with fresh wallets each time and returns the SOL of every attempt.

| Battle | Winner's streak | USDT jackpot (chips) | Settle |
|---|---|---|---|
| 1 | 0 → 1 | 268 → 272 | [`28eiEeVnv4…`](https://explorer.solana.com/tx/28eiEeVnv4STMohKroZd6QJHmYR6vKWRMas3zkpBoTV3UjtovbnGRTfRqKymPUoas76TbZnWn89bbg6ktgKnGcZy?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| 2 | 1 → 2 | 272 → 276 | [`3FudqnJn8H…`](https://explorer.solana.com/tx/3FudqnJn8HfkTxgBjCNxo7UnS865ZL1qZqeodyYDEFcuFte88dB1BkoRPwAZJWtM4wvvYW6yz6oFgQY8EnpF2UEf?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| 3 | 2 → 3 | 276 → 280 | [`3uZDcBs8cm…`](https://explorer.solana.com/tx/3uZDcBs8cmxxx2YvDGobeBM1Ky7jSzNptT681E4HamEXHaVKwMwPp3xBXQBkprYLCQKZQTpTRYgQYJBb563shzhK?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| 4 | 3 → 4 | 280 → 284 | [`5AasDZRrES…`](https://explorer.solana.com/tx/5AasDZRrESZFiAVBCyYB3CGm4Qy2JTepmbgARZHNEkLM5BN6YzsRny3WJhGAzbSbgEoGEX94zgtkWY2LTh9jtbar?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| 5 | **4 → 0 (reset)**, 5 wins | **284 → 0 (paid out)** | [`43xx9oGcqB…`](https://explorer.solana.com/tx/43xx9oGcqBvp2kSAVcjWVbDoRk6QLZeBfsGnfKRV2NYdg53kAh6EiRWgXkQ2NBT9kyroAsAaSK8ULaJoe8iE8mcW?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |

**Result: PASS.** On the fifth win the winner's chips rose by 333 net: pot payout 95 + jackpot 284 + this battle's own 4-chip cut − the 50-chip stake paid at the challenge = 333. The jackpot dropped to 0 and the streak reset to 0. (The script's own check first compared the gain without the stake and reported a mismatch; the arithmetic above is what the chain did, and the check is fixed in `scripts/battle-proof.mjs`.) All test wallets then left the floor, cashed out and returned their SOL to the admin wallet.

## Old site (first version, browser)

| Test | Result | Transactions |
|---|---|---|
| Settle a battle with a winner | PASS | [open](https://explorer.solana.com/tx/ZCzFPTSFyBmSdLaAbkFqT618KDe7WFRG5e3wZuLWCuzjARZyCJ4eBs8ox8EgWdxeFvmn8BaCxNBDcjPg3X7xvkT?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`ZCzFPTSFyBmSdLaAbkFqT618KDe7WFRG5e3wZuLWCuzjARZyCJ4eBs8ox8EgWdxeFvmn8BaCxNBDcjPg3X7xvkT`<br>[challenge](https://explorer.solana.com/tx/38FweWf6F4LTwwZshrouLtMGyz9KrF9Xuny6YG8FwgwbUUr6igWu6xVo64bDyLFaK3r9g5XcBUqRqxEBrcPBvm9d?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`38FweWf6F4LTwwZshrouLtMGyz9KrF9Xuny6YG8FwgwbUUr6igWu6xVo64bDyLFaK3r9g5XcBUqRqxEBrcPBvm9d`<br>[settle](https://explorer.solana.com/tx/4PAR3nvZBcsg887yQRq13XkS7KEZ6Z7jJE4yacnmQ1fQr7oNmqdt2uH3Xb1oG7tMqkFc1SuVGfX9ueSM6EtHBeh?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`4PAR3nvZBcsg887yQRq13XkS7KEZ6Z7jJE4yacnmQ1fQr7oNmqdt2uH3Xb1oG7tMqkFc1SuVGfX9ueSM6EtHBeh` |
| Refresh mid-battle (battle restored) | PASS | Same battle as above |
| Leave the floor, both players | PASS | [seat 1](https://explorer.solana.com/tx/2qhFhf9zSwJzcKvx1KGqmPPFAiqfgkUB4FXfZEW8B4CMHLq3Pgai9BxriVdKESYeKwqfpFyV48RESCUEVKaLqp82?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2qhFhf9zSwJzcKvx1KGqmPPFAiqfgkUB4FXfZEW8B4CMHLq3Pgai9BxriVdKESYeKwqfpFyV48RESCUEVKaLqp82`<br>[seat 2](https://explorer.solana.com/tx/h5TDR1PvWwtvBrdafd4B7xjZvZk5AjDucBinqQd5Sy5nuGpr1rprknnXmPUkcjzVD4iKjmrrXoMN4CuPnkTdt3E?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`h5TDR1PvWwtvBrdafd4B7xjZvZk5AjDucBinqQd5Sy5nuGpr1rprknnXmPUkcjzVD4iKjmrrXoMN4CuPnkTdt3E` |
| Cash out SOL and test USDT, amounts exact | PASS | [seat 1 SOL](https://explorer.solana.com/tx/67k1VTd3bqsVHDaN7joWusZZFP4DqKBJEx5QfFFtBuBUs2Cyrqz3YnrG4RMLuhahaLGuBJV1s3rAJHjHVCYimfAW?cluster=devnet)<br>`67k1VTd3bqsVHDaN7joWusZZFP4DqKBJEx5QfFFtBuBUs2Cyrqz3YnrG4RMLuhahaLGuBJV1s3rAJHjHVCYimfAW`<br>[seat 1 USDT](https://explorer.solana.com/tx/4KusPaYqdUTihbxGFaDGSgkYVcua8577qkrho9QsioT4tx7Egv95cNR8kkoPH7WVAUkjf6SQ8HmA849XJvL5MP6?cluster=devnet)<br>`4KusPaYqdUTihbxGFaDGSgkYVcua8577qkrho9QsioT4tx7Egv95cNR8kkoPH7WVAUkjf6SQ8HmA849XJvL5MP6`<br>[seat 2 SOL](https://explorer.solana.com/tx/2jyPpkdSAvwdPgAmGBup71buX1xi3nZkEq6K4UYgXdGc47kED4ThYoHdJZkDM6dyT5qYtPFhCSswkQ4eyS6FY2SU?cluster=devnet)<br>`2jyPpkdSAvwdPgAmGBup71buX1xi3nZkEq6K4UYgXdGc47kED4ThYoHdJZkDM6dyT5qYtPFhCSswkQ4eyS6FY2SU` |
| VRF pack, double click opens one | PASS | [request](https://explorer.solana.com/tx/2GtjLXs2rHAzub71GoBZiQwwCGrk78WtQEfpRawTijQAUoyBheKPFZN28Zbf9i3N7X6iQYEV5b8nobdeaHYakatr?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2GtjLXs2rHAzub71GoBZiQwwCGrk78WtQEfpRawTijQAUoyBheKPFZN28Zbf9i3N7X6iQYEV5b8nobdeaHYakatr`<br>[VRF callback](https://explorer.solana.com/tx/xSMAtNRjgJpE7dRiGjPd3pnD7ZNnvnUT37irnemUh7WPncm6ZkW7BnnV667yAuWt9SUqzrnfdkXkHocGGZLMuzz?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`xSMAtNRjgJpE7dRiGjPd3pnD7ZNnvnUT37irnemUh7WPncm6ZkW7BnnV667yAuWt9SUqzrnfdkXkHocGGZLMuzz` |
| Open, cancel, reopen a table, challenge | PASS | [open](https://explorer.solana.com/tx/5e3XAp7aYCD66fWDxN8sdGrMJJ6bp6m75y1ykcjp7tLrFvDoQKvwCoeDVh5UVgyngYUW5fufXk7JUt8xeindAgJi?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`5e3XAp7aYCD66fWDxN8sdGrMJJ6bp6m75y1ykcjp7tLrFvDoQKvwCoeDVh5UVgyngYUW5fufXk7JUt8xeindAgJi`<br>[cancel](https://explorer.solana.com/tx/5eZk2hcAkFJrFySaT1vGKTQNF11MKa7Ahp9JL2X8TGxNNNsiFA8b49he4ndKTh2so4dtVSaL4XjrpbcxEXqnCkZp?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`5eZk2hcAkFJrFySaT1vGKTQNF11MKa7Ahp9JL2X8TGxNNNsiFA8b49he4ndKTh2so4dtVSaL4XjrpbcxEXqnCkZp`<br>[reopen](https://explorer.solana.com/tx/3N9yvNJ943BP2TZeG5j1DTMaEoiF9uA1CHWf3vMTEscMSEcF5LWwb7ETFoT3DibwrJNXjeVisnajSamdcGQf7wGR?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`3N9yvNJ943BP2TZeG5j1DTMaEoiF9uA1CHWf3vMTEscMSEcF5LWwb7ETFoT3DibwrJNXjeVisnajSamdcGQf7wGR`<br>[challenge](https://explorer.solana.com/tx/52n2r33MeKa6joqzCxYZ7haaKzetk54LYzU6zAgjeTzfYBx9WCEMrMiw7mkzwarnWEjbRoYLq9UrZwKhHKsq1vj?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`52n2r33MeKa6joqzCxYZ7haaKzetk54LYzU6zAgjeTzfYBx9WCEMrMiw7mkzwarnWEjbRoYLq9UrZwKhHKsq1vj` |
| Late refund, double click | PASS | [refund](https://explorer.solana.com/tx/2gfsDjC1gRjVoX761hJU3Jm9hufiATRoKbmLKKdvT9irrExwUzLj4X4XuNnudEtqPfSyKthwovanwUmCSEEBt2LW?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2gfsDjC1gRjVoX761hJU3Jm9hufiATRoKbmLKKdvT9irrExwUzLj4X4XuNnudEtqPfSyKthwovanwUmCSEEBt2LW` |
| Slow network + double click: one purchase | PASS | [buy](https://explorer.solana.com/tx/M9zYtJLxq6KLNp48JtoMfuATycUiYy5emjtLvdzs74XHvx5D29rL3Pqfo1PiGrRVxYR82kgHam6vuFnDHR65aBi?cluster=devnet)<br>`M9zYtJLxq6KLNp48JtoMfuATycUiYy5emjtLvdzs74XHvx5D29rL3Pqfo1PiGrRVxYR82kgHam6vuFnDHR65aBi` |
| Test USDT faucet and USDT purchase | PASS | [faucet](https://explorer.solana.com/tx/5yj2ibnynYV4yp6tP51fnDpz39mJR9E7odk2wv6ZYXcHKAbxVQ2AddUKPfTP3K7iqbW1Qa8dZ5XRVrvx3NEYvCJ8?cluster=devnet)<br>`5yj2ibnynYV4yp6tP51fnDpz39mJR9E7odk2wv6ZYXcHKAbxVQ2AddUKPfTP3K7iqbW1Qa8dZ5XRVrvx3NEYvCJ8`<br>[buy](https://explorer.solana.com/tx/57fn9nSAcooh29EsHStWa1JcTGjF728VCKLNqkNtPPF6ZACtWK95X62XdwNQqdjujAvbNNx1iF9hWSshzPPXAc1P?cluster=devnet)<br>`57fn9nSAcooh29EsHStWa1JcTGjF728VCKLNqkNtPPF6ZACtWK95X62XdwNQqdjujAvbNNx1iF9hWSshzPPXAc1P` |
| Rejected wallet request (SIMULATED wallet) | PASS | No transaction: nothing is sent |
| Re-enter the floor | PASS | [enter](https://explorer.solana.com/tx/WcH8yWEpvADzqkorsUaN3o1WVqGnzPpn1TVoBvkGkcB8orJBz55GDchuwLCDdH5py2uuhU61kPhCdjQ2fRmP2az?cluster=devnet)<br>`WcH8yWEpvADzqkorsUaN3o1WVqGnzPpn1TVoBvkGkcB8orJBz55GDchuwLCDdH5py2uuhU61kPhCdjQ2fRmP2az` |
| Brand-new player: join, buy, enter, pack | PASS | [join](https://explorer.solana.com/tx/52xFddbNFKGapSE59nRKhyiznz73s89NNyUoaEiPt8hDYkNSxQgRHYMxRdtyhazRqKqyPPotSodABHCzqLC5m6om?cluster=devnet)<br>`52xFddbNFKGapSE59nRKhyiznz73s89NNyUoaEiPt8hDYkNSxQgRHYMxRdtyhazRqKqyPPotSodABHCzqLC5m6om`<br>[buy](https://explorer.solana.com/tx/45u9FN6PyRYv3ZMJtSFaUE4hf3Yjic9Q4uK69SYPqAU5EkNHjXjhP6SthDP9nLHDpJNdKv91HspATDRwgpeaNdw6?cluster=devnet)<br>`45u9FN6PyRYv3ZMJtSFaUE4hf3Yjic9Q4uK69SYPqAU5EkNHjXjhP6SthDP9nLHDpJNdKv91HspATDRwgpeaNdw6`<br>[enter](https://explorer.solana.com/tx/3N4ycF4WVvWHXeDJkUsvFvgj1Aqz2NALBvR6DjEFEiHdxSUG6UkgoZwfGPXqLA8ph5svwz9YdChNpjTeDULrc8pw?cluster=devnet)<br>`3N4ycF4WVvWHXeDJkUsvFvgj1Aqz2NALBvR6DjEFEiHdxSUG6UkgoZwfGPXqLA8ph5svwz9YdChNpjTeDULrc8pw`<br>[pack request](https://explorer.solana.com/tx/7N6536mt2iATXsPcBqwUkViVxDsjPjxKH9GwHSSsoccnnEHq5NzRRiyBws1BNt1mfiz66aRw7rvkt1Ke54eqVyz?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`7N6536mt2iATXsPcBqwUkViVxDsjPjxKH9GwHSSsoccnnEHq5NzRRiyBws1BNt1mfiz66aRw7rvkt1Ke54eqVyz` |
| Brand-new player: leave, cash out, withdraw | PASS | [leave](https://explorer.solana.com/tx/2NQMDPgeBHDQR93ogDhkez1vhruHkoZtKKTa6L4RhSsoAP49WeR7f3MiHao11ZVbBFSRdW41pKxThwrfsNtfYC5z?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2NQMDPgeBHDQR93ogDhkez1vhruHkoZtKKTa6L4RhSsoAP49WeR7f3MiHao11ZVbBFSRdW41pKxThwrfsNtfYC5z`<br>[cash out](https://explorer.solana.com/tx/4MKvzDKWDWrfKY6f19gWWX9DGMoGyJqvwU19W5cymFwkW7UrNBMjybQr3PhnbkoMyXoutmGdaWgLxXPis3D3fe1?cluster=devnet)<br>`4MKvzDKWDWrfKY6f19gWWX9DGMoGyJqvwU19W5cymFwkW7UrNBMjybQr3PhnbkoMyXoutmGdaWgLxXPis3D3fe1`<br>[withdraw](https://explorer.solana.com/tx/3eNYNbUd1uk2oggN1Dpw66rQjVWvSSNF4HqmbNhP2oJewmDx87dBi4dGTfxPRsXLzhfFzfVEYk4AUeRjUDXDq6Hu?cluster=devnet)<br>`3eNYNbUd1uk2oggN1Dpw66rQjVWvSSNF4HqmbNhP2oJewmDx87dBi4dGTfxPRsXLzhfFzfVEYk4AUeRjUDXDq6Hu` |
| Market page: create listing, list, cancel, relist | PASS | [create](https://explorer.solana.com/tx/56dz3YmHJw9JAX7HxeYPuHAy993yYoXfcg5MrSvywhkj9kQoeLKN5QPFJZc2qPSSStvbNvHqVaCz9iMqqW4BBdpA?cluster=devnet)<br>`56dz3YmHJw9JAX7HxeYPuHAy993yYoXfcg5MrSvywhkj9kQoeLKN5QPFJZc2qPSSStvbNvHqVaCz9iMqqW4BBdpA`<br>[list](https://explorer.solana.com/tx/5S6PA3MGAfnDFibXK8JpK2KMcahpV6Uap4mGrKCvxovf2pyTPjXn1BgtjF9BsEoEL9rfrVsBhoSNAtrgoN4Scyv2?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`5S6PA3MGAfnDFibXK8JpK2KMcahpV6Uap4mGrKCvxovf2pyTPjXn1BgtjF9BsEoEL9rfrVsBhoSNAtrgoN4Scyv2`<br>[cancel](https://explorer.solana.com/tx/ajLSNdVGg6xFiQNX5RrFiA1dTnH4NT7SBdzUZEvzJqHEodE6wnFg9agkuWMVBSMr2MXz4QtnJAdERcbSJH1afk3?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`ajLSNdVGg6xFiQNX5RrFiA1dTnH4NT7SBdzUZEvzJqHEodE6wnFg9agkuWMVBSMr2MXz4QtnJAdERcbSJH1afk3`<br>[relist](https://explorer.solana.com/tx/1212LFZSGvYamgjzH1gQhLYPrQ97E4nuV7v8xRyGr8GUbHYqFzf9V6EhGvt2hocawasroeyj3DvQMdcJE7Pc6ZuE?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`1212LFZSGvYamgjzH1gQhLYPrQ97E4nuV7v8xRyGr8GUbHYqFzf9V6EhGvt2hocawasroeyj3DvQMdcJE7Pc6ZuE` |
| Player from BEFORE the upgrade buys on the market (double click) | PASS | [buy](https://explorer.solana.com/tx/2H367Kg5Q3kzVrDBfwmujf4x3Wwicmh5mELyYhHKWLYAhYNC6QyVfxNEFejVStkJb1Cau9KhhiMQQ1kmYRVZbUui?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2H367Kg5Q3kzVrDBfwmujf4x3Wwicmh5mELyYhHKWLYAhYNC6QyVfxNEFejVStkJb1Cau9KhhiMQQ1kmYRVZbUui` |
| Market after leaving and re-entering the floor | PASS | [list](https://explorer.solana.com/tx/2jbu7ssMbr7eW1DUU6p79RbNCPNRK7cUDKyYP3DTQQ9EMN3dihpTioDveJYP9SknX9bWM1WYMMdFEHopv2AEBLae?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2jbu7ssMbr7eW1DUU6p79RbNCPNRK7cUDKyYP3DTQQ9EMN3dihpTioDveJYP9SknX9bWM1WYMMdFEHopv2AEBLae`<br>[cancel](https://explorer.solana.com/tx/4rL4yk3DeTYwE2MzXpxcV2ZvUt2bVbxY5TKeTZRdrDP7RcuwDzFryjmwpzG673PBxauqy5enVGATjg2ai52hFuNj?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`4rL4yk3DeTYwE2MzXpxcV2ZvUt2bVbxY5TKeTZRdrDP7RcuwDzFryjmwpzG673PBxauqy5enVGATjg2ai52hFuNj`<br>[list at 120](https://explorer.solana.com/tx/4MBZuBF1L4M8nAZuJ7dB236jez33skau2VFwGyqtqM11L8idL6KZaeThB5D4UBKBFSjm4DfMamd3qPxc5B4KPWgr?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`4MBZuBF1L4M8nAZuJ7dB236jez33skau2VFwGyqtqM11L8idL6KZaeThB5D4UBKBFSjm4DfMamd3qPxc5B4KPWgr` |
| Brand-new player buys on the market | PASS | [buy](https://explorer.solana.com/tx/2ax5zqTv4Km1GGfzuZSQZB1ezF884uuTC3B2i8wBXz2AbKLRJTs7hdSnkaAnwQnLhBX9DgWjfa2aw39p3WdqQdtJ?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app)<br>`2ax5zqTv4Km1GGfzuZSQZB1ezF884uuTC3B2i8wBXz2AbKLRJTs7hdSnkaAnwQnLhBX9DgWjfa2aw39p3WdqQdtJ` |
| Phone width 375 px: game and market, no sideways scroll | PASS | Screenshot check, no transaction |

## Market tests on the devnet rollup (25 passed, scripts/market-e2e.mjs)

Lines without a signature are rejections or state checks.

```
ok  fund three wallets  3JytepoqTgkqZNeeYXe9HNNzQEZ6EkwH5fjVhViLtNkPkyQp3PLPdxoBAX58BV1iQhZaXs4RtqRi2kX1xVn8ngRB
ok  ann: join, buy 100 chips, enter the floor
ok  ben: join, buy 100 chips, enter the floor
ok  cat: join, buy 2000 chips, enter the floor
ok  price below the minimum is rejected
ok  list a card  2fiaEh6oVqzQRcbUimigLYar83KPsUa5nCLgP32bSYq838JVPX38w564KgGmerFwXjFi2QzE7JxTxuXqYizD75Bj
ok  a listed card cannot be staked
ok  cannot buy your own card
ok  cannot leave the floor with a card listed
ok  cancel the listing  85kQokv5KaHouQsKbEWAeseVY34dZ16X8NEELizrBzEnzQCApZy1MADNzPCgq3TJMHL2SkM6nxjhHbQC4p8HR5k
ok  a cancelled listing cannot be bought
ok  a staked card cannot be listed
ok  relist at a higher price  6RidfQQUo5B1kdDK9fR5kYb4eiqPd5QXrqrTYWZh4Tj7xHGzuxaggymVQWKL1CURQvEidgJqGktGszSFoNdVf2z
ok  buying at the old price pays nothing
ok  buying with the other currency pays nothing
ok  not enough chips
ok  nothing moved after the failed purchases
ok  two buyers at once: exactly one gets the card  3cBi3RyFHJXr7aynLfufkwpmSfoKqGGdmn4ncmnAEBJifdPe3JHVVwJhSkVgwJrRRZCHAqXAmybnpdLA348HkK8M
ok  fill a collection to 16 cards with packs
ok  seller opens a pack and lists the card  28bJ3boKNMfTCRwndnoxXMGEL2bQ5334F5XVpJbGb81khM9Nr14kNtqcTaWtG6yFL9NKDBjEegeeYoBRWSRXraYP
ok  a full collection cannot buy
ok  cancel  2p9ZJSsDYSJr9GATkSEZdQqxpxvvnYkr3vrqDb7oM7aDkpikeM4KaAp34GTQjTk6MR4539M94H433ZnjhmdPyyRV
ok  ann: leave, cash out, return SOL  3w2R2pjfCasgTEUP3PhQdtae27DNUtGVAfwzyGY6UYmh75v6yhnnu1BURCvnbaLDwGaiFduDBoqUDtp65d6xJYin
ok  ben: leave, cash out, return SOL  VqDMZjm2qobtQbQZQPy4vLzs6edRDVkq8HvJZPVZR1JdQXVQ3zBHywd1eQGSrxsr2E6U4cSRbt8hVsTKT8wNZzW
ok  cat: leave, cash out, return SOL  4dMxVGCyJdR6kExF7LYyaqS9rmBNXJM6AXxwq4geLMRMQUgJnKUJrQ94TE9tZHPFKeYtv75vMaEdPwgWxFECZMVP
25 checks passed
```

## Two-wallet tests (29 passed, scripts/e2e.mjs)

Lines without a signature are rejections or state checks.

```
ok  fund two wallets  5m4M3oSBwWWMgWJSC7NtNjs32t1BtuUBXyr7RQnDnMniHc38LHFjQhpmPQfnridsvZ15LRc1fkfdqihoTnY3Jz3k
ok  alice: join  5bzf9ad8aQpeNozzWw5Ur6oaRayaWBkVavGYKbTr1VQZN9TWeot2Lo4aATe2SyoMYq45ecLbvmw5dHoauhxd6hY1
ok  alice: buy 500 SOL chips  4wuJosV38gNWJ9jtJyL6hZGLZLnzNc8foXoL2D68VaNymn4VDUPzRbhjem3NPupGzBRMY6XUi818oRbxSxmzsJoN
ok  alice: test USDT faucet  4XXCnX9JS775EoFPNoEiCzYnpzbu6e9kkxjj96hjpFP56ZgPebKpQgnwwZEbpWio7HHvmsgPvpSDKnwZChnAKh2k
ok  alice: buy 500 USDT chips  4FV2yfNisxWcaji1QC2aqdUp92TfMvRn3UiwGsjM3DByjqK5ZZmXNg8B4J7UVJYPoJVYXciHeHTkkTRCns27woUA
ok  bob: join  595m6a8aN4TGybdyZwNvYyx1QPjXWNvbo4pyh5RVDzzz3J7JJsi51Ae4FMgxx1kVfMFXDQ6hzzhL3W47bo62pM6F
ok  bob: buy 500 SOL chips  5mmEWSe2m34oqDd5swFmvZRYEZsBZzvmWDHq6jMbKE62mSwKPtA3N7WHzi1jAkijtfM9ME5awd2qVHxJoU9PRinx
ok  bob: test USDT faucet  5beFzqGmuwcjNfugQcRc2XrpjsPgExD175Fb4o9SetCxyFsXUoHqQnQFVD8yQL6qkbsfSvAkDStKeBzBVtoHCxY7
ok  bob: buy 500 USDT chips  4N55KfziWLu1HWNmo1Qbkz6x9EbA3QBzDozPv2N8QB6P9KxABL79bTabKmb4mmz685qnbqhbAmt6Kdfos7pnacZ3
ok  stale or missing price is rejected
ok  close the waiting table  ZjwdkAhnzdLqPJP3rLbbqWbzjw7cvaGHAQXtmt4NBxi6ecm1xXW6i3ewiqHRj7H6vyzo8g1rqVTexmtxA61SW6D
ok  alice: delegate player and table  3MQmFLakt3C8iLysoZvWKaEU4tVbyaPwoySMNXMXN3ycBkGHpsdxN2HfsAdKdoFxx6hWnRVp6o6Zhwm6VMofy6R2
ok  bob: delegate player and table  2Zyjv1gaf9cTGiL3qyvrr8bWYorKALt2J3id6ox4Sv2Qi9ui5ZK2CUfikUP3JyHDDaYNVVzMs7zhqBZe2E3VyZTk
ok  open a pack with VRF  4XWEjcpUuuBVf171WBmHaPjewkPCheSrca8eNgZ3g59zVtgdfWN1e35Xy3dFU7JBpC1VrLei7NeFjAGAJD5n5Yho
ok  open a table  3NjTurEfKzwQ8RaKN12tPPQqsyxj8bF3yyWC9Y8B5FHwvkth63FPQe9Chr8fZEkVamcLMMBZ7GZtQsJWzU4E1upT
ok  cannot challenge your own table
ok  wrong price feed is rejected
ok  challenge (same token, same call)  KaJMfWh49YEs1nrsMueNTg9uzMZM3xMVa2htYHPtvEsbs7UH64MNvWasp6fEtz2PZK7p9izSXBqxe3AXabuXSr2
ok  cannot settle early
ok  settle a draw: stakes and cards returned  45NmgNosg6EoL3ciJ8Xp7jc62y9wcFE2YbXiwcinfzNRyRsH8mxmt8XHGWv14YN6MEGeg38maDCnpzm4YwdJDHQg
ok  battle with a winner (opposite calls)  5fmAbr9GkxqeH19sNXWJ7mV8hbKoysvfPfwd3cVyQi3r3ZoZS18EMaBmG9AVAWzokdzu3GGV39U3HaZhPLc8W6D1
ok  late settlement refunds both (waits 76 s)  2yzNXTRamw8qZSk7dWn1zyPyzusD6hHyigUAHgYVxaYdrPKbaA17hLWp7sLzBwRmSR6YdT8QXtgwaBMqw5UGS2d5
ok  only the admin can delegate the house
ok  alice: leave the floor  5WnG4k9D3X3MgeiSCwHPv9wkr1YgNpwMjrqhMwo46EDzdawT8ZoBxJeBTM38199adKoFMNWJGqj4815UeJjtu4B6
ok  alice: cash out SOL and USDT  2SAATGBvejzZrpXxAgNBUsw2yT7xT3vGwEbbubXzxbTULfkJBRoDapb2EG2Pswqvm82QWexwiMNPArHA1sghX2NN
ok  alice: return leftover SOL  45EMwHXbN13v8zUfJZoSivXqiXtS9VKXzEAgKUMJv5er7iRqA29rGgt3QA7GZvyb8PG5e1EZAs6piEdvkVwGWJ58
ok  bob: leave the floor  nFqugyC6KnPKVgv6U8ugqV5GuALGqvtaZ2ezyBDahf64itUMYAEXmFc3XabuabGBb5hBGqi4atH47DEkw2kGy7j
ok  bob: cash out SOL and USDT  53sta237z38KYZUKKi26cc8hmuBcCu97Wuks5igFUJEtRXKc2gSGf7EzJXeMKA63ngHZhizEP2gKGuj94EwbwMmr
ok  bob: return leftover SOL  3zWSHvYLNZWxh6F9HDjUetxy8RRrr25CSBycWdGdWvGJ4g67VHvpAz3C5SxtU1kZWqJmPLkAPtXLhEJnCL5GPNud
29 checks passed
```

## Settle timing upgrade (crank), 17 Dec 2026

Raw logs with every transaction signature are in `docs/test-logs/`.

| Test | Result |
|---|---|
| 24 battles settled by the scheduled crank (`crank-24-battles.log`) | **24 of 24 settled by the crank, 0 refunds, 0 hand settles.** Delay after the end slot: 28 to 37 slots (about 0.28 to 0.37 s): 1 at 28, 4 at 31 to 34, 19 at 37. The crank was scheduled about 2.1 s after each challenge. Winners: 13 creator, 11 challenger. |
| Hand settling with no crank (`manual-settle.log`) | 6 of 6 battles ended in a refund; the settle call landed 35 to 87 slots after the end slot, past the fair window. This is why the crank matters. |
| Nobody settles (`idle-refund.log`) | 4 of 4 refunded by the first caller, 140 to 453 slots after the end slot. |
| 5-win jackpot under the crank rule (`jackpot-crank-rule.log`) | **PASS** on the first attempt: five straight wins (streak 1, 2, 3, 4, then reset to 0), jackpot 516 to 0, winner gained 565 chips = payout 95 + jackpot 516 + this battle's cut 4 - 50 stake. The test makes the winner certain with a higher-rarity card of the same token, both calling UP; every battle was settled by the crank in 57 to 58 s. |
| Live site, both browsers closed | A battle between two accounts that joined before the upgrade was challenged in a browser, which scheduled the crank; both pages were then closed. About 80 s later the chain showed the battle settled (winner paid, both tables empty). |
| Live site, market | A pre-upgrade account listed a card and another pre-upgrade account bought it: both succeeded. |
| Live site, Get chips with a stuck player | An account on the floor with an open table and an active listing was walked through: both blockers named, cancelled by button, then leave floor and buy 500 chips (about 10 s), chips 350 to 900. |
| Live site, pack opening | Real VRF packs on devnet, highlight stops on the real card, flips, shows rarity and bonus (about 4.4 s from press to flip). |

Older results above were measured under the old 15-second settle rule. The earlier jackpot pass used that rule's timing limit; the table above replaces it.


## The Bot (17 Dec 2026)

Program upgrade: the Bot instructions were added to the same program address. Bot created and delegated with `init_bot` (https://explorer.solana.com/tx/ZyoDSXSXe6Wv4rCShbG5CwfJvig2bLCAemJj1SZgiu8UmjgoXbGjtJf1SrhG6QGe7os8DXWj8MNfpcCDHyPRdSq?cluster=devnet) and `delegate_bot` (https://explorer.solana.com/tx/6TuK6d5ryiQurnmu9xjMfbLDUHqyZtRPnS4XaRSSfCYTvDsX3UAi6x9Ky7SwcmHd4xjoQS2WQskSzp8B6pr3z9z?cluster=devnet). The full log is `docs/test-logs/bot-tests.log`.

| Test | Result |
|---|---|
| 9 battles against the Bot, all settled by the crank (57 to 59 s each) | The player won 2, lost 6, refunded 1; the Bot called UP 2 times and DOWN 7 times (random, small sample). In every battle the jackpot was unchanged and the player's streak, wins and losses did not move. |
| Chips conserved in the sequential battles (player + Bot + fees = 0) | Checked and passed. |
| Gold table | Refused (`BotStake`). |
| Asking with no open table | Refused (`TableBusy`). |
| Cancelling when nothing is pending, or after the battle started | Refused (`NotPending`). |
| Closing the table, asking twice, leaving the floor, or another player challenging the table after the request | All refused. |
| Calling `bot_callback` directly, with chosen "randomness" | Refused (only the VRF program can call it). |
| 7th battle within 24 h (Bronze) | Refused (`BotLimit`) after 6. |
| 4th Silver battle within 24 h (600-chip stake limit) | Refused (`BotLimit`) after 3. |
| Pre-upgrade account on the live site | A game wallet that joined before the settle upgrade created its Bot record, opened a table and played the Bot on https://lapocards.vercel.app. It won +95 chips, settled by the crank. |
| Blocked states in the app | USDT selected, Gold selected: the panel says why and offers "Switch to SOL chips" or "Use the Silver table". |

Not tested: a stuck VRF request (the callback arrived within a second every time, so `bot_cancel` after 30 s was only tested for its refusals); many-wallet farming (reasoned about in the README, not run).

## Pack sizes, 100 to 10,000 chips (17 Dec 2026, devnet)

Program upgrade signature `5iuyh3xRgG3KbPCrdwxEz3suqRTFVHVfecTscm6Z6Z15u8jddXz4eTK2iiWtVJRxXn2nkfkEdYnVR6V3BuZaExrQ`. Previous binary kept in WSL `/root/rollback/pink_slips_before_packs.so` (the rollback if this had not been tested by the end of 19 Dec). Logs: `docs/test-logs/pack-tests-small.log`, `pack-tests-big.log`.

| Check | Result |
|---|---|
| Rust unit tests (15): 100-chip chances unchanged, quick amounts, every step from 100 to 10,000 adds to 100 % with legendary at most 10 % and never fewer legendaries with more chips, the roll is exact over all 60,000 values, only steps of 100 are valid | PASS |
| `quote_pack` simulated on devnet (the page's way): 100, 500, 1,000, 2,000, 9,900, 10,000 return the approved chances | PASS |
| Refused by `quote_pack`: 0, 99, 101, 150, 10,100, 20,000 (`BadPackSize`) | PASS |
| `open_pack` refuses 0, 99, 150, 10,100 and charges nothing | PASS |
| 100, 500, 2,000 chips: charged exactly that, one card added, jackpot grew by exactly that (e.g. 2,000-chip pack `4FFoy4CZ…Wkwj3`) | PASS |
| 9,900 and 10,000 chips: same checks (`27fqZ7vu…GcERh9bJ`, `39vuYboM…K4MWA`) | PASS |
| A pack bigger than the chips held is refused (`not enough chips`) | PASS |
| An account made before the upgrade (browser seat 2) opened a 500-chip pack on the live site: 590 → 90 chips, one card | PASS |
| A 1,000-chip pack on the live site asked for confirmation, showed price and the program's chances, Escape cancelled it, and confirming charged exactly 1,000 | PASS |
| Page: 150 shows "steps of 100, nothing is rounded for you" with the two nearest sizes as buttons; 0, 10,100 and text are refused; the open button stays off | PASS |

Not tested live, and said plainly: **a pack that was already pending when the upgrade happened.** The oracle answers within seconds, so it cannot be held across an upgrade. What protects it: the pending flag was one byte that held 0 or 1, and the new code reads 1 as a 100-chip pack, which is what it always was (unit test `a_100_chip_pack_keeps_todays_odds`). No account had a pending pack when the program was upgraded (scan of 224 test players with `scripts/find-pending.mjs`).
Also: the check "three packs sent at once leaves one taken" failed in its first form because the oracle answered between the transactions. The refusal itself was seen (`a card pack is still being drawn`), and a later run showed only the first pack charged. That check cannot be made deterministic on devnet.

Cost of these tests: pack money goes to the jackpot. I won it back with the 5-win test on SOL chips (`CUR=sol scripts/jackpot-proof.mjs`: jackpot 25,347 chips → 0, winner +25,396 chips, `docs/test-logs/jackpot-sol-after-packs.log`), so the SOL jackpot on devnet is now empty and starts again from zero.

## Refund rate rerun (17 Dec 2026)

`scripts/crank-battles.mjs 4 5 crank` on the live program after the pack upgrade: **18 battles, all settled by the crank, 0 refunds**, 31 to 37 slots after the end slot (`docs/test-logs/crank-18-battles-after-packs.log`). Two earlier runs: 24/24. By hand through the website (two browsers, share link): **3 battles, 1 refund** (no fair end price arrived in time). So the gap is smaller, not gone: about 1 in 45 battles refunded in scripted runs, 1 in 3 in my hand test. Refunds return both stakes and cards.
