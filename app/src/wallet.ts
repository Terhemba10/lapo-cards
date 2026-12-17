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

// ---------- connected browser wallet (Phantom, Solflare, ...) ----------
// It only moves devnet SOL in and out of the game wallet. Game moves never ask it for a signature.
const REMEMBER = "lapo-wallet";
let current: { wallet: any; account: any } | null = null;

export interface Connected { name: string; address: string }
export const connectedWallet = (): Connected | null =>
  current ? { name: current.wallet.name, address: current.account.address } : null;

export async function connectWallet(name: string, silent = false): Promise<Connected> {
  const wallet = browserWallets().find((w) => w.name === name);
  if (!wallet) throw new Error("that wallet is not available in this browser");
  const { accounts } = await (wallet.features["standard:connect"] as any).connect(silent ? { silent: true } : undefined);
  if (!accounts?.[0]) throw new Error("the wallet shared no account");
  current = { wallet, account: accounts[0] };
  try { localStorage.setItem(REMEMBER, name); } catch { /* storage blocked */ }
  return connectedWallet()!;
}

/** Reconnects without a popup if the player connected before and the wallet still allows it. */
export async function reconnect(): Promise<void> {
  if (current) return;
  let name: string | null = null;
  try { name = localStorage.getItem(REMEMBER); } catch { /* storage blocked */ }
  if (name && browserWallets().some((w) => w.name === name)) await connectWallet(name, true).catch(() => {});
}

export async function disconnectWallet(): Promise<void> {
  try { await (current?.wallet.features["standard:disconnect"] as any)?.disconnect(); } catch { /* ignore */ }
  current = null;
  try { localStorage.removeItem(REMEMBER); } catch { /* storage blocked */ }
}

/** Asks the connected wallet to send devnet SOL to the game wallet. */
export async function topUp(to: PublicKey, lamports: number): Promise<string> {
  if (!current) throw new Error("connect a wallet first");
  const { wallet, account } = current;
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
