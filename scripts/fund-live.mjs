// Makes a fresh devnet wallet for the video capture and sends it 0.2 devnet SOL from the admin wallet. Writes the key outside the repo.
import { writeFileSync } from "node:fs";
import * as c from "./common.mjs";
const a = c.admin(), k = c.Keypair.generate();
const tx = new c.Transaction().add(c.SystemProgram.transfer({ fromPubkey: a.publicKey, toPubkey: k.publicKey, lamports: 0.2e9 }));
const sig = await c.sendTx(c.base, tx, [a]);
writeFileSync(process.argv[2], JSON.stringify([...k.secretKey]), { mode: 0o600 });
console.log("funded", k.publicKey.toBase58(), sig);
console.log("admin balance", (await c.base.getBalance(a.publicKey)) / 1e9);
