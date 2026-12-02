// Browser test of the real sign-in: a stand-in Phantom provider signs with the local devnet test key.
import { createRequire } from "node:module"; import fs from "node:fs"; import os from "node:os";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright"); const nacl = require("tweetnacl"); const { Keypair } = require("@solana/web3.js");
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(`${os.homedir()}/.config/pdq/test-user-devnet.json`))));
const BASE = process.env.PDQ_BASE ?? "http://localhost:3000", OUT = "../design/app-shots";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.exposeFunction("__pdqSign", bytes => Array.from(nacl.sign.detached(Uint8Array.from(bytes), kp.secretKey)));
await p.addInitScript(pk => {
  const key = { toBytes: () => Uint8Array.from(pk.bytes), toBase58: () => pk.b58, toString: () => pk.b58, equals: o => o?.toBase58?.() === pk.b58 };
  const ev = {}; const w = { isPhantom: true, publicKey: null, isConnected: false,
    connect: async () => { w.publicKey = key; w.isConnected = true; (ev.connect || []).forEach(f => f(key)); return { publicKey: key }; },
    disconnect: async () => { w.isConnected = false; w.publicKey = null; },
    signMessage: async m => ({ signature: Uint8Array.from(await window.__pdqSign(Array.from(m))), publicKey: key }),
    on: (e, f) => { (ev[e] = ev[e] || []).push(f); }, off: () => {}, removeListener: () => {} };
  window.phantom = { solana: w }; window.solana = w; window.isPhantomInstalled = true;
}, { bytes: Array.from(kp.publicKey.toBytes()), b58: kp.publicKey.toBase58() });
await p.goto(BASE + "/", { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
await p.click("#connect"); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/ui-1-connect.png` });
await p.click("dialog .wl button:has-text('Phantom')"); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/ui-2-sign.png` });
await p.click("dialog button:has-text('Sign in with')"); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/ui-3-signed.png` });
const me = await p.evaluate(() => fetch("/api/v1/auth/me").then(r => r.json()));
console.log("session wallet:", me.wallet === kp.publicKey.toBase58() ? "OK " + me.wallet : "MISMATCH " + JSON.stringify(me));
await p.click("dialog button:has-text('Open my account')"); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/ui-4-account.png`, fullPage: true });
await p.click("button:has-text('Subscribe · $10')"); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/ui-5-quote.png` });
const prem = await p.evaluate(() => fetch("/api/v1/premium/latest").then(r => r.status));
console.log("premium before payment:", prem === 402 ? "402 OK (locked)" : prem);
console.log(errs.length ? "ERRORS " + errs.join(" | ") : "no page errors"); await b.close();
