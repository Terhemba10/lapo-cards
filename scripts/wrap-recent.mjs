// Returns devnet test SOL from throwaway wallets saved by the battle tests: leaves the floor, cashes out, sends SOL to the admin wallet.
// Usage: node --experimental-strip-types wrap-recent.mjs [minutes]   (default: keys written in the last 60 minutes)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { c, wrapUp, log } from "./arena.mjs";
const dir = `${homedir()}/.config/solana/e2e`;
const since = Date.now() - Number(process.argv[2] ?? 60) * 60_000;
for (const f of readdirSync(dir)) {
  if (!f.endsWith(".json") || statSync(`${dir}/${f}`).mtimeMs < since) continue;
  const k = c.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(`${dir}/${f}`))));
  const bal = await c.base.getBalance(k.publicKey);
  if (bal < 20_000) continue;
  log(k.publicKey.toBase58().slice(0, 6), `${(bal / 1e9).toFixed(3)} SOL`, await wrapUp(k));
}
log("done");
