// @solana/web3.js and Anchor expect Node's Buffer in the browser.
import { Buffer } from "buffer";

(globalThis as { Buffer?: typeof Buffer }).Buffer ??= Buffer;
