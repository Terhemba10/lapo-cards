// Sends devnet SOL from the admin wallet to one address: node fund-addr.mjs <address> <sol>
import { c, fund, log } from "./arena.mjs";
await fund([{ publicKey: new c.PublicKey(process.argv[2]) }], Number(process.argv[3] ?? 0.15));
log("funded", process.argv[2], process.argv[3]);
