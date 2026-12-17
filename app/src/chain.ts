// Devnet connections, addresses and a sender that survives dropped transactions.
// Everything here is public: no private keys or private RPC keys.
import * as anchor from "@anchor-lang/core";
import {
  Connection, Keypair, PublicKey, Transaction, TransactionInstruction,
} from "@solana/web3.js";
import idl from "./idl.json";

export const BASE_RPC = "https://rpc.magicblock.app/devnet";
export const ER_RPC = "https://devnet-as.magicblock.app";
export const VRF_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
const ORACLE = new PublicKey("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
export const DELEGATION = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
export const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ATA_PROGRAM = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
export const PROGRAM_ID = new PublicKey(idl.address);

/** Retries dropped connections. Re-sending a signed transaction cannot run it twice. */
async function retryingFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (error) {
      if (attempt >= 5) throw error;
      await sleep(attempt * 1000);
    }
  }
}
const options = { commitment: "confirmed" as const, fetch: retryingFetch as typeof fetch };
export const base = new Connection(BASE_RPC, options);
export const er = new Connection(ER_RPC, options);

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const seeds = (...s: Uint8Array[]) => PublicKey.findProgramAddressSync(s, PROGRAM_ID)[0];
const text = (s: string) => new TextEncoder().encode(s);
export const pda = {
  house: () => seeds(text("house")),
  vault: () => seeds(text("vault")),
  config: () => seeds(text("config")),
  faucet: () => seeds(text("faucet")),
  player: (owner: PublicKey) => seeds(text("player"), owner.toBytes()),
  table: (owner: PublicKey) => seeds(text("table"), owner.toBytes()),
  fuel: () => seeds(text("fuel")),
  /** The Bot's owner address: a PDA of the program, so it has no private key. */
  bot: () => seeds(text("bot")),
  botPlayer: () => seeds(text("player"), seeds(text("bot")).toBytes()),
  botlog: (owner: PublicKey) => seeds(text("botlog"), owner.toBytes()),
};

// MagicBlock's crank program on the rollup (Hydra), its rent vault, and the magic program.
export const HYDRA = new PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
export const HYDRA_VAULT = new PublicKey("MagicVau1t999999999999999999999999999999999");
export const MAGIC = new PublicKey("Magic11111111111111111111111111111111111111");
/** One crank per battle: the table owner's key with the end slot mixed into its first 8 bytes. */
export function crankFor(creator: PublicKey, endSlot: number): PublicKey {
  const seed = creator.toBytes();
  let n = BigInt(endSlot);
  for (let i = 0; i < 8; i++) { seed[i] ^= Number(n & 0xffn); n >>= 8n; }
  return PublicKey.findProgramAddressSync([text("crank"), pda.fuel().toBytes(), seed], HYDRA)[0];
}

/** Same order as TOKENS in rules.rs. */
export const FEEDS = [1, 2, 6, 9, 13, 10, 4, 92].map(
  (id) => PublicKey.findProgramAddressSync(
    [text("price_feed"), text("pyth-lazer"), text(String(id))], ORACLE)[0],
);

export const ata = (mint: PublicKey, owner: PublicKey) =>
  PublicKey.findProgramAddressSync(
    [owner.toBytes(), TOKEN_PROGRAM.toBytes(), mint.toBytes()], ATA_PROGRAM)[0];

/** A read/instruction-building client. Signing happens in `send`. */
export function program(connection: Connection, owner: PublicKey): any {
  const wallet = { publicKey: owner, signTransaction: async (t: any) => t, signAllTransactions: async (t: any) => t };
  const provider = new anchor.AnchorProvider(connection, wallet as any, { commitment: "confirmed" });
  return new anchor.Program(idl as anchor.Idl, provider);
}

/** Turns program logs into the message written in the Rust error. */
export function explain(err: unknown, logs: string[] = []): string {
  const found = logs.join("\n").match(/Error Message: (.+?)\.?$/m);
  if (found) return found[1];
  const text = JSON.stringify(err);
  const code = text.match(/"Custom":(\d+)/)?.[1];
  const known = (idl as any).errors.find((e: any) => e.code === Number(code));
  if (known) return known.msg;
  if (logs.some((l) => /insufficient (lamports|funds)/i.test(l))) return "not enough SOL or tokens in the game wallet";
  return text;
}

/** Signs with the game wallet, re-broadcasts until confirmed, returns the signature. */
export async function send(connection: Connection, instructions: TransactionInstruction[], signer: Keypair): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    const tx = new Transaction().add(...instructions);
    tx.recentBlockhash = blockhash;
    tx.feePayer = signer.publicKey;
    tx.sign(signer);
    const raw = tx.serialize();
    const signature = anchor.utils.bytes.bs58.encode(tx.signature!);
    do {
      await connection.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {});
      await sleep(connection === er ? 500 : 1500);
      const [status] = (await connection.getSignatureStatuses([signature])).value;
      if (status?.err) {
        const info = await connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
        throw new Error(explain(status.err, info?.meta?.logMessages ?? []));
      }
      if (status && status.confirmationStatus !== "processed") return signature;
    } while ((await connection.getBlockHeight()) <= lastValidBlockHeight);
    // Expired without landing, so signing again cannot run it twice.
  }
  throw new Error("the network did not accept the transaction, please try again");
}

export const explorerTx = (sig: string, onRollup: boolean) =>
  `https://explorer.solana.com/tx/${sig}?cluster=` +
  (onRollup ? `custom&customUrl=${encodeURIComponent(ER_RPC)}` : "devnet");
export const explorerAccount = (key: PublicKey | string) =>
  `https://explorer.solana.com/address/${key}?cluster=devnet`;
