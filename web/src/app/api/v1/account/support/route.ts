import { addTicket } from "@/lib/account";
import { err, json, noStore, sameOrigin } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { read } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const owner = await currentWallet();
  if (!owner) return err(401, "not_signed_in", "Sign in required");
  const { body } = await req.json().catch(() => ({}));
  if (typeof body !== "string" || !body.trim() || body.length > 1200) return err(400, "bad_message", "Message is empty or too long");
  const day = Date.now() - 86_400_000;
  if (read(db => (db.tickets ?? []).filter(t => t.owner === owner && t.created > day).length) >= 10) return err(429, "too_many", "Ten requests a day per wallet");
  addTicket(owner, body.trim());
  return json({ ok: true }, 201, noStore);
}
