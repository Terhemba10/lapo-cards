// Admin only, run once after the crank upgrade: creates the fuel account that pays the cranks' rent and delegates it. Devnet only.
import { admin, base, er, explorer, pda, program, PROGRAM_ID, BN, until } from "./common.mjs";
const payer = admin();
const game = program(base, payer);
const lamports = Number(process.argv[2] ?? 100_000_000);
let info = await base.getAccountInfo(pda.fuel());
if (!info) {
  const sig = await game.methods.initFuel(new BN(lamports)).accountsPartial({ payer: payer.publicKey }).rpc();
  console.log("init_fuel", explorer(sig));
  info = await base.getAccountInfo(pda.fuel());
}
if (info.owner.equals(PROGRAM_ID)) {
  const sig = await game.methods.delegateFuel().accountsPartial({ payer: payer.publicKey }).rpc();
  console.log("delegate_fuel", explorer(sig));
  await until("fuel delegated", async () => !(await base.getAccountInfo(pda.fuel())).owner.equals(PROGRAM_ID), 90_000);
}
await new Promise((r) => setTimeout(r, 3000));
console.log("fuel on the rollup:", (await er.getBalance(pda.fuel())) / 1e9, "SOL");
