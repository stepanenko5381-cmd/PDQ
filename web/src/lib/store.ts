// Minimal JSON-file store for the mock/prototype phase.
// Single-process only; swap for Postgres before production.
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";
import type { ForecastRecord } from "./types";
import type { Snapshot } from "./coingecko";

export interface Nonce { nonce: string; wallet: string; message: string; expires_at: string; used: boolean }
export interface Quote {
  id: string; wallet: string; reference: string; treasury: string; lamports: number;
  usd: number; sol_usd: number; network: string; created_at: string; expires_at: string; status: "OPEN" | "PAID" | "EXPIRED";
}
export interface Payment { signature: string; quote_id: string; wallet: string; lamports: number; verified_at: string }
export interface Subscription { wallet: string; expires_at: string; updated_at: string }

interface DB {
  forecasts: Record<string, ForecastRecord>;
  nonces: Record<string, Nonce>;
  quotes: Record<string, Quote>;
  payments: Record<string, Payment>;
  subscriptions: Record<string, Subscription>;
  context?: Record<string, Snapshot>;
}

const empty = (): DB => ({ forecasts: {}, nonces: {}, quotes: {}, payments: {}, subscriptions: {} });
const file = () => path.resolve(config.dataDir ?? ".data", "store.json");

const g = globalThis as unknown as { __pdqDb?: DB };

function load(): DB {
  if (g.__pdqDb) return g.__pdqDb;
  try { g.__pdqDb = { ...empty(), ...JSON.parse(fs.readFileSync(file(), "utf8")) }; }
  catch { g.__pdqDb = empty(); }
  return g.__pdqDb!;
}

function persist(db: DB) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  const tmp = file() + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, file());
}

/** Synchronous read-modify-write. Node runs this without interleaving, so it is atomic per process. */
export function tx<T>(fn: (db: DB) => T): T {
  const db = load();
  const r = fn(db);
  persist(db);
  return r;
}

export function read<T>(fn: (db: DB) => T): T {
  return fn(load());
}
