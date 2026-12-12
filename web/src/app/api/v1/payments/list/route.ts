import { err, json, noStore } from "@/lib/http";
import { currentWallet } from "@/lib/session";
import { read } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const wallet = await currentWallet();
  if (!wallet) return err(401, "not_signed_in");
  const items = read(db => Object.values(db.payments).filter(p => p.wallet === wallet)).sort((a, b) => b.verified_at.localeCompare(a.verified_at));
  const recent = read(db => Object.values(db.quotes).filter(q => q.wallet === wallet && q.status !== "PAID"))
    .sort((a,b) => b.created_at.localeCompare(a.created_at)).slice(0,10)
    .map(({ id, created_at, expires_at, network, lamports }) => ({ id, created_at, expires_at, network, lamports }));
  return json({ items, recent }, 200, noStore);
}
