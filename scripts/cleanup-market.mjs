// Cancels listings left by an interrupted market test, leaves the floor and returns SOL.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import * as c from "./common.mjs";

const admin = c.admin();
const dir = `${homedir()}/.config/solana/e2e`;
const recent = readdirSync(dir).filter((f) => Date.now() - statSync(`${dir}/${f}`).mtimeMs < 20 * 60_000);
for (const f of recent) {
  const k = c.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(`${dir}/${f}`))));
  const [player, table] = [c.pda.player(k.publicKey), c.pda.table(k.publicKey)];
  const listing = c.PublicKey.findProgramAddressSync(
    [Buffer.from("listing"), k.publicKey.toBuffer(), Buffer.from([0])], c.PROGRAM_ID)[0];
  try {
    const er = c.program(c.er, k);
    const l = await er.account.listing.fetchNullable(listing).catch(() => null);
    if (l?.active) console.log("cancelled listing", await er.methods.cancelListing(0)
      .accountsPartial({ owner: k.publicKey, player, listing }).rpc());
    if (await c.er.getAccountInfo(player)) {
      await er.methods.leaveFloor().accountsPartial({ owner: k.publicKey, player, table }).rpc().catch(() => {});
      await c.until("back on devnet", async () =>
        (await c.base.getAccountInfo(player))?.owner.equals(c.PROGRAM_ID), 120_000).catch(() => {});
    }
    const lamports = (await c.base.getBalance(k.publicKey)) - 5000;
    if (lamports > 0) {
      await c.sendTx(c.base, new c.Transaction().add(
        c.SystemProgram.transfer({ fromPubkey: k.publicKey, toPubkey: admin.publicKey, lamports })), [k]);
      console.log("returned", lamports / 1e9, "SOL from", k.publicKey.toBase58().slice(0, 4));
    }
  } catch (e) {
    console.log("skipped", f.slice(0, 4), e.message.split("\n")[0]);
  }
}
