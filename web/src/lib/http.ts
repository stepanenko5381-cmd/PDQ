import { NextResponse } from "next/server";

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers });
export const err = (status: number, code: string, message?: string) => json({ error: code, message }, status);
export const noStore = { "Cache-Control": "private, no-store" };

/** Basic same-origin check for state-changing browser requests (CSRF defense alongside SameSite cookies). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (scripts) — cookie auth still required
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}
