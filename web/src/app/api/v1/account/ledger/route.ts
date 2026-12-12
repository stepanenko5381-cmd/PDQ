import crypto from "node:crypto";
import { importLedger } from "@/lib/account";
import { err, json, noStore } from "@/lib/http";

export const runtime = "nodejs";

// Operator-only import of settled managed-account movements. Disabled unless PDQ_LEDGER_SECRET (32+ chars) is set.
export async function POST(req: Request) {
  const secret = process.env.PDQ_LEDGER_SECRET ?? "";
  if (secret.length < 32) return err(404, "not_found");
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (got.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return err(401, "unauthorized");
  try { return json({ added: importLedger(await req.json()) }, 200, noStore); }
  catch (e) { return err(400, (e as Error).message); }
}
