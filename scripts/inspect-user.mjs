import * as c from "./common.mjs";
const owner = new c.PublicKey(process.argv[2]);
const dummy = c.Keypair.generate();
const player = c.pda.player(owner), table = c.pda.table(owner);
console.log("game wallet SOL on base:", (await c.base.getBalance(owner)) / 1e9);
const out = {};
for (const [n, k] of [["player", player], ["table", table]]) {
  const b = await c.base.getAccountInfo(k), e = await c.er.getAccountInfo(k);
  console.log(n, k.toBase58(), "| base owner:", b?.owner.toBase58() ?? "none", "| rollup:", e ? e.owner.toBase58() : "none");
}
for (const [label, conn] of [["BASE", c.base], ["ROLLUP", c.er]]) {
  const pr = c.program(conn, dummy);
  const p = await pr.account.player.fetchNullable(player).catch((x) => "ERR " + x.message);
  const t = await pr.account.table.fetchNullable(table).catch((x) => "ERR " + x.message);
  console.log(label, "player:", p && typeof p === "object" ? JSON.stringify({ chips: p.chips.map(String), escrowed: p.escrowed, packPending: p.packPending, cards: p.cardCount, wins: p.wins }) : p);
  console.log(label, "table:", t && typeof t === "object" ? JSON.stringify({ status: Object.keys(t.status)[0] }) : t);
  for (let s = 0; s < 8; s++) {
    const l = await pr.account.listing.fetchNullable(c.PublicKey.findProgramAddressSync([Buffer.from("listing"), owner.toBuffer(), Buffer.from([s])], c.PROGRAM_ID)[0]).catch(() => null);
    if (l) console.log(label, "listing slot", s, JSON.stringify({ active: l.active, price: String(l.price), card: l.card, seller: l.seller.toBase58() }));
  }
}
