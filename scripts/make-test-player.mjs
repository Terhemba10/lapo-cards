// Builds a devnet test player in the same state as a player stuck on the floor: a waiting table and an active listing.
// Writes the throwaway key to app/public/tk.json so the dev server can hand it to the browser; delete that file afterwards.
import { writeFileSync } from "node:fs";
import { c, log, wallets, fund, setup, packFor, openTable, onBase, onEr, SOL, BRONZE } from "./arena.mjs";
const mode = process.argv[2] ?? "stuck"; // stuck | base | floor
const [k] = wallets(1);
await fund([k], 0.2);
await setup(k, { chips: 800 });
log("on the floor with chips");
await packFor(k);
log("pack opened");
if (mode === "stuck") {
  const slot = 0, listing = c.PublicKey.findProgramAddressSync([Buffer.from("listing"), k.publicKey.toBuffer(), Buffer.from([slot])], c.PROGRAM_ID)[0];
  const accounts = { owner: k.publicKey, listing };
  await onBase(k).methods.createListing(slot).accountsPartial(accounts).rpc();
  await onBase(k).methods.delegateListing(slot).accountsPartial(accounts).rpc();
  await c.until("listing on rollup", async () => c.er.getAccountInfo(listing), 90_000);
  await onEr(k).methods.listCard(slot, 1, SOL, new c.BN(100)).accountsPartial({ owner: k.publicKey, player: c.pda.player(k.publicKey), listing }).rpc();
  log("card listed");
  await openTable(k, SOL, BRONZE, 0, true);
  log("table open and waiting");
}
writeFileSync(new URL("../app/public/tk.json", import.meta.url), JSON.stringify([...k.secretKey]));
log("test player", k.publicKey.toBase58());
