import { SESSION_COOKIE, CHALLENGE_COOKIE, cookieOpts, revokeSession } from "@/lib/session";
import { sameOrigin, err, json, noStore } from "@/lib/http";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return err(403, "bad_origin");
  const body = await req.json().catch(() => null);
  await revokeSession(body?.all === true);
  const res = json({ ok:true }, 200, noStore);
  for (const name of [SESSION_COOKIE, CHALLENGE_COOKIE]) res.cookies.set(name, "", cookieOpts(0));
  return res;
}
