import type { ForecastRecord } from "./types";

/** A record proves itself on Solana only if it was confirmed within this many ms of the hour's start. */
export const PROOF_DEADLINE_MS = 60_000;

export type ProofState = "VERIFIED" | "PENDING" | "LATE" | "UNVERIFIED" | "DEMO";
export function proofState(r: ForecastRecord): ProofState {
  const p = r.proof;
  if (!p || p.status === "AWAITING_CONFIRMATION") return "PENDING";
  if (p.status === "DEMO") return "DEMO";
  if (p.status === "LATE") return "LATE";
  if (p.status === "ON_CHAIN_VERIFIED") {
    const at = p.published_at ? Date.parse(p.published_at) : NaN;
    return Number.isFinite(at) && at - Date.parse(r.event.timestamps.period_start) <= PROOF_DEADLINE_MS ? "VERIFIED" : "LATE";
  }
  return "UNVERIFIED";
}

