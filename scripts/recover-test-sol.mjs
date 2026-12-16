// Returns leftover SOL from interrupted e2e runs to the admin wallet. Devnet only.
import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import * as c from "./common.mjs";

const admin = c.admin();
const dir = `${homedir()}/.config/solana/e2e`;
for (const file of readdirSync(dir)) {
  const k = c.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(`${dir}/${file}`))));
  const lamports = (await c.base.getBalance(k.publicKey)) - 5000;
  if (lamports <= 0) continue;
  await c.sendTx(c.base, new c.Transaction().add(
    c.SystemProgram.transfer({ fromPubkey: k.publicKey, toPubkey: admin.publicKey, lamports })), [k]);
  console.log("recovered", lamports / 1e9, "SOL from", k.publicKey.toBase58());
}
console.log("admin balance", (await c.base.getBalance(admin.publicKey)) / 1e9, "SOL");
