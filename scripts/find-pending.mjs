// Looks through the saved throwaway wallets for any player whose pack is still pending on the rollup or base layer (old layout).
import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import * as c from "./common.mjs";
const dir = `${homedir()}/.config/solana/e2e`;
const dummy = c.Keypair.generate();
let n = 0;
for (const f of readdirSync(dir)) {
  const k = c.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(`${dir}/${f}`, "utf8"))));
  const pl = c.pda.player(k.publicKey);
  for (const [label, conn] of [["ER", c.er], ["BASE", c.base]]) {
    const a = await c.program(conn, dummy).account.player.fetchNullable(pl).catch(() => null);
    if (a) { n++; if (a.packPending) console.log("PENDING", label, k.publicKey.toBase58(), "chips", a.chips.map(String).join("/"), "cards", a.cardCount); }
  }
}
console.log("players checked", n);
