// Admin only, once: creates the Bot's player (owner = a PDA, no private key), stocks it and delegates it to the rollup. Devnet only.
// Usage: node --experimental-strip-types init-bot.mjs [chips]
import { admin, base, er, explorer, pda, program, PROGRAM_ID, BN, until } from "./common.mjs";
const payer = admin();
const game = program(base, payer);
const chips = Number(process.argv[2] ?? 4000);
// Tokens: 0 BTC 1 ETH 2 SOL 3 BONK 4 DOGE 5 WIF 6 PEPE 7 JUP. rarity 0 common 1 rare 2 epic 3 legendary.
const cards = [[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[0,1],[2,1],[4,1],[6,1],[1,2],[5,2]].map(([token, rarity]) => ({ token, rarity }));
let info = await base.getAccountInfo(pda.botPlayer());
if (!info) {
  const sig = await game.methods.initBot(new BN(chips), cards).accountsPartial({ payer: payer.publicKey }).rpc();
  console.log("init_bot", explorer(sig));
  info = await base.getAccountInfo(pda.botPlayer());
}
console.log("bot owner (PDA, no key):", pda.bot().toBase58(), "player:", pda.botPlayer().toBase58());
if (info.owner.equals(PROGRAM_ID)) {
  const sig = await game.methods.delegateBot().accountsPartial({ payer: payer.publicKey }).rpc();
  console.log("delegate_bot", explorer(sig));
  await until("bot delegated", async () => !(await base.getAccountInfo(pda.botPlayer())).owner.equals(PROGRAM_ID), 90_000);
}
await new Promise((r) => setTimeout(r, 3000));
const p = await program(er, payer).account.player.fetch(pda.botPlayer());
console.log("bot on the rollup: chips", p.chips[0].toString(), "cards", p.cardCount);
