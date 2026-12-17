// Two wallets. The "game wallet" is a devnet burner kept in this browser, so
// battles need no popups. A browser wallet (Phantom, Solflare, ...) is only
// used to move devnet SOL into it.
import { Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { getWallets } from "@wallet-standard/app";
import { base } from "./chain";

/** `?seat=2` gives a second player in the same browser. */
export const seat = new URLSearchParams(location.search).get("seat") === "2" ? "2" : "1";
// The key keeps its original name so wallets saved before the rename still load.
const STORE = `pinkslips-devnet-wallet-${seat}`;

export function gameWallet(): Keypair {
  try {
    const saved = localStorage.getItem(STORE);
    if (saved) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(saved)));
  } catch {
    // Unreadable or blocked storage: fall through to a new wallet.
  }
  const fresh = Keypair.generate();
  try {
    localStorage.setItem(STORE, JSON.stringify(Array.from(fresh.secretKey)));
  } catch {
    alert("This browser blocks storage, so the game wallet will be lost on refresh.");
  }
  return fresh;
}

export const browserWallets = () =>
  getWallets().get().filter((w) => "solana:signTransaction" in w.features && "standard:connect" in w.features);

export const onWalletsChanged = (fn: () => void) => getWallets().on("register", fn);

/** Asks the browser wallet to send devnet SOL to the game wallet. */
export async function topUp(name: string, to: PublicKey, lamports: number): Promise<string> {
  const wallet = browserWallets().find((w) => w.name === name);
  if (!wallet) throw new Error("wallet not found");
  const { accounts } = await (wallet.features["standard:connect"] as any).connect();
  const account = accounts[0];
  if (!account) throw new Error("the wallet shared no account");
  const from = new PublicKey(account.address);
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: from, toPubkey: to, lamports }));
  tx.feePayer = from;
  tx.recentBlockhash = (await base.getLatestBlockhash()).blockhash;
  const [{ signedTransaction }] = await (wallet.features["solana:signTransaction"] as any).signTransaction({
    account,
    chain: "solana:devnet",
    transaction: new Uint8Array(tx.serialize({ requireAllSignatures: false, verifySignatures: false })),
  });
  // Sent through our devnet RPC, so a wallet set to mainnet cannot spend real funds.
  const signature = await base.sendRawTransaction(signedTransaction);
  const res = await base.confirmTransaction(signature, "confirmed");
  if (res.value.err) throw new Error("the transfer failed");
  return signature;
}
