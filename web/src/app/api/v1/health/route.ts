import { config } from "@/lib/config";
import { json } from "@/lib/http";
export const dynamic = "force-dynamic";
export function GET() {
  return json({ ok: true, network: config.network, mock_mode: config.mockMode, treasury_configured: !!config.treasury, time: new Date().toISOString() });
}
