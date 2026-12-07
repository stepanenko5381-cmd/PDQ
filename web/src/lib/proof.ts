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


/** A forecast must reach the site within this many ms of the hour's start to count in accuracy.
 *  Later than that, part of the hour is already visible, so it is shown as late and left out of every score. */
export const PUBLISH_GRACE_MS = 120_000;
export const publishedOnTime = (r: ForecastRecord) => Date.parse(r.received_at) - Date.parse(r.event.timestamps.period_start) <= PUBLISH_GRACE_MS;
