# Lapo test results, 17 Dec 2026 (devnet only; the app was then named Pink Slips)

Site: https://pink-slips-phi.vercel.app
Program: `FumJ9JdqKD2LoVM1uP85dFtNZWwrdyeepvAanFWDNaft`
Upgrade with the market: `3GCLmzuxsMAUFy2JQAVKe4Y89A4xacAwS5cKkQLtrTMqPxVUMuYs9LB5TA87PKRJNM7oYkJAYw95SFcAhF18yfm7`

## Live site (browser)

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
