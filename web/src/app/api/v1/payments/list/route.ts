import { err, json, noStore } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { read } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  const items = read(db => Object.values(db.payments).filter(p => p.wallet === wallet)).sort((a, b) => b.verified_at.localeCompare(a.verified_at));
  return json({ items }, 200, noStore);
}
