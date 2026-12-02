// Stateless signed session cookie: base64url(payload).hmac
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { requireSecret } from "./config";

export const SESSION_COOKIE = "pdq_session";
const TTL_SEC = 7 * 24 * 3600;

const sign = (data: string) => crypto.createHmac("sha256", requireSecret("sessionSecret")).update(data).digest("base64url");

export function issueSession(wallet: string) {
  const payload = Buffer.from(JSON.stringify({ w: wallet, exp: Math.floor(Date.now() / 1000) + TTL_SEC })).toString("base64url");
  return { value: `${payload}.${sign(payload)}`, maxAge: TTL_SEC };
}

export function parseSession(raw: string | undefined): string | null {
  if (!raw) return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;
  const expected = sign(payload);
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const { w, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof w === "string" && exp > Date.now() / 1000 ? w : null;
  } catch { return null; }
}

export async function currentWallet(): Promise<string | null> {
  return parseSession((await cookies()).get(SESSION_COOKIE)?.value);
}

export const cookieOpts = (maxAge: number) => ({
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge,
});
