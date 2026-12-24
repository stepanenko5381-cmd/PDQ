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
/** What the ingest endpoint saw last: enough to debug the engine connection, never a body, header or address. */
export interface IngestAttempt { at: string; status: number; result: string; event_type?: string; event_id?: string; forecast_id?: string }
export interface IngestLog { accepted: number; duplicates: number; tests?: number; rejected: number; since: string; last_accepted?: IngestAttempt; last_rejected?: IngestAttempt; recent: IngestAttempt[] }

/** Managed-account movement, imported by the operator (never by the user). Cents, signed: deposit > 0, withdrawal < 0, trade = gross realized result. */
export interface LedgerEntry { id: string; owner: string; stamp: number; kind: "deposit" | "withdrawal" | "trade"; symbol: string; usd_cents: number; fee_cents: number }
export interface Ticket { owner: string; created: number; body: string; status: "Open" | "Answered" | "Closed" }

/** First 15 minutes of an hour on Binance, and the price of a $100 paper order on the side Bitcoin was moving to at :15. */
export interface HourCheck { open: number; p15: number; quote?: { at: string; stake: number; shares: number; price: number; fee: number } | null }

interface DB {
  checks?: Record<string, HourCheck>;
  sessions?: Record<string, { wallet:string; created:number; expires:number }>;
  forecasts: Record<string, ForecastRecord>;
  nonces: Record<string, Nonce>;
  quotes: Record<string, Quote>;
  payments: Record<string, Payment>;
  subscriptions: Record<string, Subscription>;
  context?: Record<string, Snapshot>;
  ingest?: IngestLog;
  ledger?: Record<string, LedgerEntry>;
  tickets?: Ticket[];
}

const empty = (): DB => ({ forecasts: {}, nonces: {}, quotes: {}, payments: {}, subscriptions: {} });
const file = () => path.resolve(config.dataDir ?? ".data", "store.json");

const g = globalThis as unknown as { __pdqDb?: DB };

function load(): DB {
  if (g.__pdqDb) return g.__pdqDb;
  try { g.__pdqDb = { ...empty(), ...JSON.parse(fs.readFileSync(file(), "utf8")) }; }
  catch (err) { if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err; g.__pdqDb = empty(); }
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
  try {
    const result = fn(db);
    persist(db);
    return result;
  } catch (error) {
    // Never expose a partial mutation after validation or a disk write fails.
    delete g.__pdqDb;
    throw error;
  }
}

export function read<T>(fn: (db: DB) => T): T {
  return fn(load());
}
