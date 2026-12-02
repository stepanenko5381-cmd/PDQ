import { json } from "@/lib/http";
import { jupiterBtc, phoenixBtc } from "@/lib/perps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const jupiter = await jupiterBtc();
  return json({ time: new Date().toISOString(), venues: [jupiter, phoenixBtc()] }, 200, { "Cache-Control": "public, max-age=10" });
}
