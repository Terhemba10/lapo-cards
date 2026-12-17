// Shared devnet setup for the deploy and end-to-end scripts. Devnet only.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import anchor from "@anchor-lang/core";
import web3 from "@solana/web3.js";

export const { BN } = anchor;
export const { Connection, Keypair, PublicKey, SystemProgram, Transaction } = web3;

// DEVNET_RPC lets you use a private endpoint without writing its key into the repo.
export const BASE_RPC = process.env.DEVNET_RPC ?? "https://rpc.magicblock.app/devnet";
export const ER_RPC = "https://devnet-as.magicblock.app";
export const VRF_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
export const ORACLE = new PublicKey("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
/** Same order as TOKENS in rules.rs. */
export const FEED_IDS = [1, 2, 6, 9, 13, 10, 4, 92];

export const idl = JSON.parse(
  readFileSync(new URL("../target/idl/pink_slips.json", import.meta.url)),
);
export const PROGRAM_ID = new PublicKey(idl.address);

/** Retries dropped connections. Re-sending a signed transaction cannot run it twice. */
async function retryingFetch(input, init) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (error) {
      if (attempt >= 6) throw error;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}
const options = { commitment: "confirmed", fetch: retryingFetch };
export const base = new Connection(BASE_RPC, options);
export const er = new Connection(ER_RPC, options);

export const admin = () =>
  Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(`${homedir()}/.config/solana/id.json`))),
  );

/**
 * Signs, sends and re-broadcasts until the transaction confirms or its blockhash
 * expires. Public devnet RPCs drop transactions often.
 */
export async function sendTx(connection, tx, signers) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    tx.recentBlockhash = blockhash;
    tx.feePayer = signers[0].publicKey;
    tx.signatures = [];
    tx.sign(...signers);
    const raw = tx.serialize();
    const signature = anchor.utils.bytes.bs58.encode(tx.signature);
    do {
      await connection.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {});
      await sleep(1500);
      const [status] = (await connection.getSignatureStatuses([signature])).value;
      if (status?.err) {
        const info = await connection.getTransaction(signature, {
          commitment: "confirmed",
          maxSupportedTransactionVersion: 0,
        });
        const logs = info?.meta?.logMessages?.join("\n") ?? "";
        throw new Error(`${signature} failed: ${JSON.stringify(status.err)}\n${logs}`);
      }
      if (status && status.confirmationStatus !== "processed") return signature;
    } while ((await connection.getBlockHeight()) <= lastValidBlockHeight);
    // Expired without landing, so signing it again cannot run it twice.
  }
  throw new Error("transaction never landed");
}

export function program(connection, signer) {
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(signer), {
    commitment: "confirmed",
  });
  provider.sendAndConfirm = (tx, extra = []) => sendTx(connection, tx, [signer, ...extra]);
  return new anchor.Program(idl, provider);
}

const seeds = (...s) => PublicKey.findProgramAddressSync(s, PROGRAM_ID)[0];
export const pda = {
  house: () => seeds(Buffer.from("house")),
  vault: () => seeds(Buffer.from("vault")),
  config: () => seeds(Buffer.from("config")),
  faucet: () => seeds(Buffer.from("faucet")),
  player: (owner) => seeds(Buffer.from("player"), owner.toBuffer()),
  table: (owner) => seeds(Buffer.from("table"), owner.toBuffer()),
  fuel: () => seeds(Buffer.from("fuel")),
  bot: () => seeds(Buffer.from("bot")),
  botPlayer: () => pda.player(pda.bot()),
  botlog: (owner) => seeds(Buffer.from("botlog"), owner.toBuffer()),
};

// MagicBlock's crank program on the rollup (Hydra), its rent vault, and the magic program.
export const HYDRA = new PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
export const HYDRA_VAULT = new PublicKey("MagicVau1t999999999999999999999999999999999");
export const MAGIC = new PublicKey("Magic11111111111111111111111111111111111111");
const SLOT_FLAG = 1n << 62n;
/** The end slot of a battle, or null for a battle that started before the slot timer (its ends_at is unix seconds). */
export const endSlotOf = (endsAt) => { const v = BigInt(endsAt.toString()); return v & SLOT_FLAG ? Number(v & (SLOT_FLAG - 1n)) : null; };
/** One crank per battle: the table owner's key with the end slot mixed into its first 8 bytes. */
export function crankSeed(creator, endSlot) {
  const seed = Buffer.from(creator.toBytes()), end = Buffer.alloc(8);
  end.writeBigUInt64LE(BigInt(endSlot));
  for (let i = 0; i < 8; i++) seed[i] ^= end[i];
  return seed;
}
export const crankPda = (seed) => PublicKey.findProgramAddressSync([Buffer.from("crank"), pda.fuel().toBuffer(), seed], HYDRA)[0];

export const feed = (token) =>
  PublicKey.findProgramAddressSync(
    [Buffer.from("price_feed"), Buffer.from("pyth-lazer"), Buffer.from(String(FEED_IDS[token]))],
    ORACLE,
  )[0];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function until(label, check, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const value = await check().catch(() => null);
    if (value) return value;
    await sleep(1000);
  }
  throw new Error(`timed out waiting for ${label}`);
}

export const explorer = (sig, onRollup = false) =>
  `https://explorer.solana.com/tx/${sig}?cluster=` +
  (onRollup ? `custom&customUrl=${encodeURIComponent(ER_RPC)}` : "devnet");
