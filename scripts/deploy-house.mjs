// Run once, right after `anchor deploy`: test USDT mint, house setup, delegation.
import { createMint } from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";
import { admin, base, explorer, pda, program, PROGRAM_ID } from "./common.mjs";

const payer = admin();
const game = program(base, payer);

let config = await game.account.config.fetchNullable(pda.config());
if (!config) {
  // The faucet PDA is the mint authority, so anyone can get test USDT from the program.
  const mint = await createMint(base, payer, pda.faucet(), null, 6);
  const [programData] = PublicKey.findProgramAddressSync(
    [PROGRAM_ID.toBuffer()],
    new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"),
  );
  const sig = await game.methods
    .initHouse()
    .accountsPartial({ payer: payer.publicKey, usdtMint: mint, program: PROGRAM_ID, programData })
    .rpc();
  console.log("init_house", explorer(sig));
  config = await game.account.config.fetch(pda.config());
}
console.log("test USDT mint", config.usdtMint.toBase58());

const house = await base.getAccountInfo(pda.house());
if (house.owner.equals(PROGRAM_ID)) {
  const sig = await game.methods.delegateHouse().accountsPartial({ payer: payer.publicKey }).rpc();
  console.log("delegate_house", explorer(sig));
} else {
  console.log("house already delegated");
}
