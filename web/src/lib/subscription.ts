import { read } from "./store";

export function subscriptionOf(wallet: string) {
  const s = read(db => db.subscriptions[wallet]);
  const active = !!s && Date.parse(s.expires_at) > Date.now();
  return { wallet, active, expires_at: s?.expires_at ?? null };
}
