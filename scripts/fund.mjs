// Sends devnet test SOL from the admin wallet to one address: node fund.mjs <address> <sol>
import { admin, base, PublicKey, SystemProgram, Transaction, sendTx } from "./common.mjs";
const [to, sol] = [new PublicKey(process.argv[2]), Number(process.argv[3] ?? 0.3)];
const a = admin();
const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: a.publicKey, toPubkey: to, lamports: Math.round(sol * 1e9) }));
const sig = await sendTx(base, tx, [a]);
console.log("sent", sol, "SOL ->", to.toBase58(), sig);
