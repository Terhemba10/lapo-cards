// Feasibility test for MagicBlock Hydra cranks on devnet-as, using the throwaway probe program (probe/).
// Usage: node crank-probe.mjs setup | run <delaySeconds> [count] | broken | close
import { readFileSync } from "node:fs";
import anchor from "@anchor-lang/core";
import * as c from "./common.mjs";
import { log } from "./arena.mjs";

const idl = JSON.parse(readFileSync("/root/crank-test/crank_probe.json"));
const PID = new c.PublicKey(idl.address);
const admin = c.admin();
import { existsSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
const ownerFile = process.env.PROBE_OWNER ? `${homedir()}/.config/solana/e2e/probe-${process.env.PROBE_OWNER}.json` : null;
if (ownerFile && !existsSync(ownerFile)) writeFileSync(ownerFile, JSON.stringify([...c.Keypair.generate().secretKey]), { mode: 0o600 });
const owner = ownerFile ? c.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(ownerFile)))) : admin;
const HYDRA = new c.PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
const VAULT = new c.PublicKey("MagicVau1t999999999999999999999999999999999");
const MAGIC = new c.PublicKey("Magic11111111111111111111111111111111111111");
const prog = (conn) => new anchor.Program(idl, new anchor.AnchorProvider(conn, new anchor.Wallet(owner), { commitment: "confirmed" }));
const onBase = prog(c.base), onEr = prog(c.er);
const [probe] = c.PublicKey.findProgramAddressSync([Buffer.from("probe"), owner.publicKey.toBuffer()], PID);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const crankFor = (seed) => c.PublicKey.findProgramAddressSync([Buffer.from("crank"), probe.toBuffer(), seed], HYDRA)[0];
const fetchProbe = async () => { const a = await c.er.getAccountInfo(probe); return a ? onEr.coder.accounts.decode("probe", a.data) : null; };
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };

async function slotRate() {
  const a = await c.er.getSlot(), t0 = Date.now(); await sleep(6000);
  const b = await c.er.getSlot(), t1 = Date.now();
  return { slots: b - a, ms: t1 - t0, msPerSlot: (t1 - t0) / (b - a) };
}

async function schedule(delaySlots, breakIt, interval = 20, remaining = 1) {
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const crank = crankFor(seed);
  const ix = await onEr.methods.schedule([...seed], new c.BN(delaySlots), new c.BN(interval), new c.BN(remaining), breakIt)
    .accountsPartial({ owner: owner.publicKey, probe, crank, vault: VAULT, magicProgram: MAGIC, hydraProgram: HYDRA }).instruction();
  const tSend = Date.now();
  const sig = await c.sendTx(c.er, new c.Transaction().add(ix), [owner]);
  return { sig, tSend, tDone: Date.now(), crank };
}

const mode = process.argv[2];
if (mode === "setup") {
  if (!owner.publicKey.equals(admin.publicKey) && (await c.base.getBalance(owner.publicKey)) < 20_000_000)
    await c.sendTx(c.base, new c.Transaction().add(c.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: owner.publicKey, lamports: 50_000_000 })), [admin]);
  const info = await c.base.getAccountInfo(probe);
  if (!info) {
    await c.sendTx(c.base, new c.Transaction().add(await onBase.methods.initialize(new c.BN(Number(process.env.EXTRA ?? 50_000_000))).accountsPartial({ owner: owner.publicKey, probe }).instruction()), [owner]);
    log("initialised probe", probe.toBase58());
  }
  if ((await c.base.getAccountInfo(probe)).owner.equals(PID)) {
    await c.sendTx(c.base, new c.Transaction().add(await onBase.methods.delegateProbe().accountsPartial({ owner: owner.publicKey, probe }).instruction()), [owner]);
    await c.until("probe delegated", async () => !(await c.base.getAccountInfo(probe)).owner.equals(PID), 90_000);
    await sleep(3000);
  }
  log("probe delegated; ER balance", (await c.er.getBalance(probe)) / 1e9, "SOL");
} else if (mode === "run") {
  const delay = Number(process.argv[3] ?? 10), count = Number(process.argv[4] ?? 3);
  const rate = await slotRate();
  log(`ER slot rate: ${rate.slots} slots in ${rate.ms} ms = ${rate.msPerSlot.toFixed(1)} ms per slot`);
  const lateSlots = [], seenLate = [];
  for (let i = 0; i < count; i++) {
    const before = await c.er.getBalance(probe);
    const s = await schedule(Math.round(delay * 1000 / rate.msPerSlot), false);
    const p0 = await fetchProbe();
    log(`run ${i + 1}: scheduled (${s.tDone - s.tSend} ms), slot ${p0.schedSlot}, target slot ${p0.targetSlot}, rent paid ${(before - await c.er.getBalance(probe)) / 1e9} SOL, failed flag ${p0.scheduleFailed}  tx ${s.sig.slice(0, 20)}`);
    const t0 = s.tDone, deadline = Date.now() + (delay + 60) * 1000;
    let p; let seen = 0;
    while (Date.now() < deadline) { p = await fetchProbe(); if (p.fired) { seen = Date.now(); break; } await sleep(40); }
    if (!p?.fired) { log(`  NOT FIRED within ${delay + 60}s`); lateSlots.push(NaN); continue; }
    const late = Number(p.firedSlot) - Number(p0.targetSlot);
    lateSlots.push(late);
    const sinceTarget = seen - (t0 + (Number(p0.targetSlot) - Number(p0.schedSlot)) * rate.msPerSlot);
    seenLate.push(sinceTarget);
    log(`  fired at slot ${p.firedSlot}: ${late} slots after the target (= ${(late * rate.msPerSlot).toFixed(0)} ms); client saw it ${(seen - t0)} ms after scheduling (expected ${delay * 1000} ms)`);
    await sleep(2000);
  }
  const ok = lateSlots.filter((x) => !Number.isNaN(x));
  log(`summary: ${ok.length}/${count} fired. lateness slots: ${lateSlots.join(", ")}; ms per slot ${rate.msPerSlot.toFixed(1)}`);
} else if (mode === "multi") {
  const [delay, interval, remaining] = process.argv.slice(3).map(Number);
  const rate = await slotRate();
  const bal0 = await c.er.getBalance(probe);
  const s = await schedule(Math.round(delay * 1000 / rate.msPerSlot), false, interval, remaining);
  let p = await fetchProbe();
  const crankInfo = await c.er.getAccountInfo(s.crank);
  log(`scheduled: target slot ${p.targetSlot}, interval ${interval}, remaining ${remaining}; probe paid ${(bal0 - await c.er.getBalance(probe))} lamports; crank account ${crankInfo ? crankInfo.data.length + " bytes, " + crankInfo.lamports + " lamports" : "none"}; failed flag ${p.scheduleFailed}`);
  const deadline = Date.now() + (delay + 40) * 1000;
  while (Date.now() < deadline) { p = await fetchProbe(); if (p.fired && Number(p.lastSlot) - Number(p.firedSlot) >= interval * (remaining - 1) - 1) break; await sleep(100); }
  await sleep(1500); p = await fetchProbe();
  const after = await c.er.getAccountInfo(s.crank);
  log(`result: fired ${p.count} of ${remaining}; first slot ${p.firedSlot} (target ${p.targetSlot}, +${Number(p.firedSlot) - Number(p.targetSlot)}); last slot ${p.lastSlot} (+${Number(p.lastSlot) - Number(p.targetSlot)}); crank account after: ${after ? after.lamports + " lamports" : "closed"}; probe lamports change ${(await c.er.getBalance(probe)) - bal0}`);
} else if (mode === "broken") {
  const s = await schedule(100, true);
  const p = await fetchProbe();
  log(`broken schedule: transaction succeeded=${!!s.sig}, schedule_failed flag=${p.scheduleFailed}  tx ${s.sig}`);
} else throw new Error("mode");
