import { feeReport } from "./performance";
// Wallet accounts: managed-portfolio ledger (operator import) and support tickets.
import bs58 from "bs58";
import { checksum, isEvmAddress } from "./evm";
import { read, tx, type LedgerEntry } from "./store";

export const isEvm = (owner: string) => owner.startsWith("0x");

/** Canonical owner id: checksummed 0x address, or a base58 Solana key. Throws if neither. */
export function ownerId(raw: unknown): string {
  if (isEvmAddress(raw)) return checksum(raw);
  if (typeof raw === "string" && raw.length <= 50) { try { if (bs58.decode(raw).length === 32) return raw; } catch {} }
  throw new Error("bad_owner");
}

export function portfolio(owner: string) {
  const records = read(db => Object.values(db.ledger ?? {}).filter(r => r.owner === owner)).sort((a, b) => b.stamp - a.stamp);
  const months: Record<string, number> = {}; let total = 0, net = 0;
  for (const r of records) {
    const v = r.usd_cents - r.fee_cents; total += v;
    if (r.kind === "trade") { const m = new Date(r.stamp).toISOString().slice(0, 7); months[m] = (months[m] ?? 0) + v; net += v; }
  }
  const tickets = read(db => (db.tickets ?? []).filter(t => t.owner === owner)).sort((a, b) => b.created - a.created).slice(0, 50).map(({ created, body, status }) => ({ created, body, status }));
  return { records, months, total, net, tickets, performance:feeReport(months) };
}

export function addTicket(owner: string, body: string) {
  tx(db => { (db.tickets ??= []).push({ owner, created: Date.now(), body, status: "Open" }); });
}

/** Imports settled movements. Idempotent by id; a reused id with different content is rejected. All or nothing. */
export function importLedger(rows: unknown): number {
  if (!Array.isArray(rows) || rows.length > 5000) throw new Error("expected_array");
  const clean: LedgerEntry[] = rows.map((r: Record<string, unknown>) => {
    const { id, stamp, kind, usd_cents: v, fee_cents: fee, symbol } = r ?? {};
    const owner = ownerId(r?.owner);
    if (typeof id !== "string" || !/^[-A-Za-z0-9_:./]{1,128}$/.test(id) || !Number.isSafeInteger(stamp) || (stamp as number) < 1e12 || (stamp as number) > Date.now()
      || !["deposit", "withdrawal", "trade"].includes(kind as string) || !Number.isSafeInteger(v) || !Number.isSafeInteger(fee) || (fee as number) < 0
      || (kind === "deposit" && (v as number) <= 0) || (kind === "withdrawal" && (v as number) >= 0) || typeof symbol !== "string" || !/^[-A-Z0-9/]{1,24}$/.test(symbol)) throw new Error("invalid_entry");
    return { id, owner, stamp: stamp as number, kind: kind as LedgerEntry["kind"], symbol, usd_cents: v as number, fee_cents: fee as number };
  });
  return tx(db => {
    const L = (db.ledger ??= {}); let added = 0;
    const staged = new Map<string, LedgerEntry>();
    for (const e of clean) {
      const old = staged.get(e.id) ?? L[e.id];
      if (old) { if ((Object.keys(e) as (keyof LedgerEntry)[]).some(k => old[k] !== e[k])) throw new Error("conflicting_id"); continue; }
      staged.set(e.id, e);
    }
    for (const e of staged.values()) if (!L[e.id]) { L[e.id] = e; added++; }
    return added;
  });
}
