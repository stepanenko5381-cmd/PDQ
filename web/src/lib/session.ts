import crypto from "node:crypto";
import { cookies } from "next/headers";
import { requireSecret } from "./config";
import { read, tx } from "./store";

export const SESSION_COOKIE = "pdq_session";
export const CHALLENGE_COOKIE = "pdq_challenge";
const TTL_SEC = 7 * 24 * 3600;
const digest = (token: string) => crypto.createHmac("sha256", requireSecret("sessionSecret")).update(token).digest("hex");
const tokenKey = (raw?: string) => raw && /^[a-f0-9]{64}$/.test(raw) ? digest(raw) : null;

export function issueSession(wallet: string, previous?: string) {
  const value = crypto.randomBytes(32).toString("hex");
  const created = Date.now(), expires = created + TTL_SEC * 1000;
  const key = digest(value), old = tokenKey(previous);
  tx(db => {
    const sessions = db.sessions ??= {};
    for (const [id,s] of Object.entries(sessions)) if (s.expires <= created || id === old) delete sessions[id];
    sessions[key] = { wallet, created, expires };
  });
  return { value, maxAge: TTL_SEC };
}

function lookup(raw?: string) {
  const key = tokenKey(raw);
  if (!key) return null;
  return read(db => {
    const s = db.sessions?.[key];
    if (!s || s.expires <= Date.now()) return null;
    return s;
  });
}
export function parseSession(raw?: string) { return lookup(raw)?.wallet ?? null; }
export async function sessionInfo() {
  const s = lookup((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const count = read(db => Object.values(db.sessions ?? {}).filter(x => x.wallet === s.wallet && x.expires > Date.now()).length);
  return { ...s, count };
}
export async function currentWallet() { return parseSession((await cookies()).get(SESSION_COOKIE)?.value); }
export async function revokeSession(all: boolean) {
  const key = tokenKey((await cookies()).get(SESSION_COOKIE)?.value);
  if (!key) return;
  tx(db => {
    const sessions = db.sessions ?? {}, active = sessions[key];
    if (!active) return;
    if (all && active.expires > Date.now()) {
      for (const [id,s] of Object.entries(sessions)) if (s.wallet === active.wallet) delete sessions[id];
    }
    delete sessions[key];
  });
}
export const cookieOpts = (maxAge: number) => ({
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge,
});
