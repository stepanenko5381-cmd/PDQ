"use client";
// App-wide state: Solana wallet adapters, the signed-in session, the live feed, dialogs and toasts.
import { ConnectionProvider, WalletProvider, useWallet, useConnection } from "@solana/wallet-adapter-react";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import bs58 from "bs58";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, fmt, type History, type Latest, type Me, type Price, type Quote } from "@/lib/client/api";
import { Icon } from "./Icon";

const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
const NETWORK = process.env.NEXT_PUBLIC_SOLANA_NETWORK ?? "devnet";

/* ---------------- feed: latest forecast, history, prices ---------------- */
interface Feed { latest: Latest | null; history: History | null; price: Price | null; now: number }
const FeedCtx = createContext<Feed>({ latest: null, history: null, price: null, now: Date.now() });
export const useFeed = () => useContext(FeedCtx);

function FeedProvider({ children }: { children: React.ReactNode }) {
  const [latest, setLatest] = useState<Latest | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [price, setPrice] = useState<Price | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const skew = useRef(0); // server clock minus browser clock
  useEffect(() => {
    let alive = true;
    const loadLatest = () => api<Latest>("/api/v1/forecasts/latest").then(d => { if (!alive) return; skew.current = Date.parse(d.server_time) - Date.now(); setLatest(d); }).catch(() => {});
    const loadHist = () => api<History>("/api/v1/forecasts/history?limit=72").then(d => alive && setHistory(d)).catch(() => {});
    const loadPrice = () => api<Price>("/api/v1/market/price").then(d => alive && setPrice(d)).catch(() => {});
    loadLatest(); loadHist(); loadPrice();
    const a = setInterval(loadLatest, 15_000), b = setInterval(loadHist, 60_000), c = setInterval(loadPrice, 5_000);
    const d = setInterval(() => setNow(Date.now() + skew.current), 1000);
    return () => { alive = false; [a, b, c, d].forEach(clearInterval); };
  }, []);
  return <FeedCtx.Provider value={{ latest, history, price, now }}>{children}</FeedCtx.Provider>;
}

/* ---------------- session + dialogs ---------------- */
interface Session { me: Me | null; refresh: () => Promise<void>; connect: (then?: () => void) => void; checkout: () => void; signOut: () => Promise<void>; toast: (m: string) => void; ready: boolean }
const SessionCtx = createContext<Session>(null as unknown as Session);
export const useSession = () => useContext(SessionCtx);

type Dlg = null | { kind: "connect"; then?: () => void } | { kind: "sign" } | { kind: "signed"; then?: () => void } | { kind: "quote"; quote: Quote } | { kind: "paying"; step: string } | { kind: "paid"; until: string } | { kind: "error"; msg: string };

function SessionProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [dlg, setDlg] = useState<Dlg>(null);
  const [toastMsg, setToast] = useState("");
  const thenRef = useRef<(() => void) | undefined>(undefined);
  const { wallets, select, wallet, publicKey, signMessage, sendTransaction, disconnect } = useWallet();
  const { connection } = useConnection();
  const dref = useRef<HTMLDialogElement>(null);

  const toast = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); }, []);
  const refresh = useCallback(async () => { try { setMe(await api<Me>("/api/v1/auth/me")); } catch { setMe(null); } finally { setReady(true); } }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { const d = dref.current; if (!d) return; if (dlg && !d.open) d.showModal(); if (!dlg && d.open) d.close(); }, [dlg]);

  // A different wallet than the session's: the session belongs to the old one, so sign out.
  useEffect(() => { if (me?.wallet && publicKey && publicKey.toBase58() !== me.wallet) { api("/api/v1/auth/logout", { method: "POST" }).then(refresh); } }, [publicKey, me?.wallet, refresh]);

  const connect = useCallback((then?: () => void) => { thenRef.current = then; setDlg({ kind: "connect", then }); }, []);

  const pickWallet = async (name: WalletName) => {
    const w = wallets.find(x => x.adapter.name === name);
    if (!w) return;
    if (w.readyState !== WalletReadyState.Installed && w.readyState !== WalletReadyState.Loadable) { window.open(w.adapter.url, "_blank", "noopener"); return; }
    try { select(name); await w.adapter.connect(); setDlg({ kind: "sign" }); }
    catch { toast("Connection was rejected in the wallet"); }
  };

  const signIn = async () => {
    const adapter = wallet?.adapter; const pk = adapter?.publicKey ?? publicKey;
    if (!adapter || !pk) return setDlg({ kind: "connect" });
    const sign = (adapter as unknown as { signMessage?: (m: Uint8Array) => Promise<Uint8Array> }).signMessage?.bind(adapter) ?? signMessage;
    if (!sign) return setDlg({ kind: "error", msg: "This wallet cannot sign messages. Try Phantom or Solflare." });
    try {
      const ch = await api<{ nonce: string; message: string }>("/api/v1/auth/challenge", { method: "POST", body: JSON.stringify({ wallet: pk.toBase58() }) });
      const sig = await sign(new TextEncoder().encode(ch.message));
      await api("/api/v1/auth/verify", { method: "POST", body: JSON.stringify({ wallet: pk.toBase58(), nonce: ch.nonce, signature: bs58.encode(sig) }) });
      await refresh();
      setDlg({ kind: "signed", then: thenRef.current });
    } catch (e) {
      // Show what the wallet actually said, so a cancelled request and a wallet error look different.
      const why = e instanceof Error && e.message ? e.message : "";
      console.error("PDQ sign-in", e);
      setDlg({ kind: "error", msg: e instanceof ApiError ? `Sign-in failed: ${e.code}` : `The wallet did not sign the message${why ? `: ${why}` : "."}` });
    }
  };

  const checkout = useCallback(async () => {
    if (!me?.wallet) return connect(() => checkoutRef.current());
    try { setDlg({ kind: "quote", quote: await api<Quote>("/api/v1/payments/quote", { method: "POST" }) }); }
    catch (e) { setDlg({ kind: "error", msg: e instanceof ApiError && e.code === "treasury_not_configured" ? "Payments are not enabled yet." : "Could not get a SOL quote. Try again." }); }
  }, [me?.wallet, connect]);
  const checkoutRef = useRef(checkout); checkoutRef.current = checkout;

  const pay = async (q: Quote) => {
    const pk = wallet?.adapter.publicKey ?? publicKey;
    if (!pk) return connect(() => checkoutRef.current());
    try {
      setDlg({ kind: "paying", step: "Approve the payment in your wallet" });
      const ix = SystemProgram.transfer({ fromPubkey: pk, toPubkey: new PublicKey(q.treasury), lamports: q.lamports });
      ix.keys.push({ pubkey: new PublicKey(q.reference), isSigner: false, isWritable: false }); // one-time reference, lets the server find and match this payment
      const tx = new Transaction().add(ix);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      tx.recentBlockhash = blockhash; tx.feePayer = pk;
      const signature = await sendTransaction(tx, connection);
      setDlg({ kind: "paying", step: "Confirming on Solana: amount, recipient, payer" });
      await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed").catch(() => {});
      for (let i = 0; i < 30; i++) {
        const r = await api<{ ok?: boolean; status?: string; subscription?: { expires_at: string } }>("/api/v1/payments/verify", { method: "POST", body: JSON.stringify({ quote_id: q.id, signature }) });
        if (r.ok) { await refresh(); return setDlg({ kind: "paid", until: r.subscription!.expires_at }); }
        await new Promise(res => setTimeout(res, 2000));
      }
      setDlg({ kind: "error", msg: "The payment is still pending. Do not pay again: it will appear in your account once confirmed." });
    } catch (e) { setDlg({ kind: "error", msg: e instanceof ApiError ? `Payment could not be verified: ${e.code}` : "The payment was cancelled or failed." }); }
  };

  const signOut = useCallback(async () => { await api("/api/v1/auth/logout", { method: "POST" }).catch(() => {}); await disconnect().catch(() => {}); await refresh(); toast("Signed out"); }, [disconnect, refresh, toast]);

  const ctx = useMemo(() => ({ me, refresh, connect, checkout, signOut, toast, ready }), [me, refresh, connect, checkout, signOut, toast, ready]);
  const close = () => setDlg(null);
  const steps = (n: number) => <div className="stepper">{[1, 2, 3].map(i => <i key={i} className={i <= n ? "on" : ""} />)}</div>;
  const listed = wallets.filter(w => w.readyState !== WalletReadyState.Unsupported);

  return (
    <SessionCtx.Provider value={ctx}>
      {children}
      <dialog ref={dref} onClose={() => setDlg(null)} onCancel={close}>
        {dlg && <>
          <div className="dh"><h3>{({ connect: "Connect a wallet", sign: "Sign in", signed: "Signed in", quote: `Early Access · ${30} days`, paying: "Confirming", paid: "Early Access active", error: "Something went wrong" } as const)[dlg.kind]}</h3>
            <button className="x" aria-label="Close" onClick={close}><Icon n="x" /></button></div>
          <div className="db">
            {dlg.kind === "connect" && <>{steps(1)}
              <p className="ink2" style={{ fontSize: 15, marginBottom: 14 }}>Your wallet is your account. No email, no password.</p>
              <div className="wl">{listed.map(w => {
                const ok = w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable;
                return <button key={w.adapter.name} onClick={() => pickWallet(w.adapter.name)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={w.adapter.icon} alt="" width={32} height={32} style={{ borderRadius: 8 }} />{w.adapter.name}
                  <span className={`st ${ok ? "ok" : ""}`}>{ok ? "Detected" : "Install"}</span></button>;
              })}</div>
              <p className="fine">On a phone, open this site inside the Phantom or Solflare app browser. Network: Solana {NETWORK}.</p></>}
            {dlg.kind === "sign" && <>{steps(2)}
              <p className="ink2" style={{ fontSize: 15 }}>Confirm it is your wallet by signing a one-time message.</p>
              <div className="kv" style={{ marginTop: 12 }}><span>Wallet</span><span className="num">{fmt.short((wallet?.adapter.publicKey ?? publicKey)?.toBase58())}</span></div>
              <div className="kv"><span>Transaction</span><span>none</span></div><div className="kv"><span>Fee</span><span>0 SOL</span></div>
              <button className="btn btn-acc" style={{ width: "100%", marginTop: 16 }} onClick={signIn}>Sign in with {wallet?.adapter.name}</button>
              <p className="fine">The message contains this site, your address, a one-time code and an expiry. Your wallet shows it in full before you sign.</p></>}
            {dlg.kind === "signed" && <>{steps(3)}<div className="okc"><Icon n="check" s={24} /></div>
              <p className="center" style={{ fontSize: 18 }} >{fmt.short(me?.wallet)}</p><p className="center ink2" style={{ fontSize: 14, marginTop: 4 }}>Signature verified by the server.</p>
              <button className="btn btn-acc" style={{ width: "100%", marginTop: 18 }} onClick={() => { const t = dlg.then; if (t) t(); else { close(); location.href = "/account"; } }}>{dlg.then ? "Continue to payment" : "Open my account"}</button></>}
            {dlg.kind === "quote" && <Quote q={dlg.quote} active={!!me?.subscription?.active} onPay={() => pay(dlg.quote)} />}
            {dlg.kind === "paying" && <><div className="spin" /><p className="center">{dlg.step}</p><p className="center lbl" style={{ marginTop: 4 }}>Keep this window open</p></>}
            {dlg.kind === "paid" && <><div className="okc"><Icon n="check" s={24} /></div><p className="center" style={{ fontSize: 18 }}>Active until {fmt.date(dlg.until)}</p>
              <p className="center ink2" style={{ fontSize: 14, marginTop: 4 }}>Advanced AI Intelligence is unlocked.</p>
              <button className="btn btn-acc" style={{ width: "100%", marginTop: 18 }} onClick={() => { close(); location.href = "/#analytics"; }}>Open Advanced Intelligence</button></>}
            {dlg.kind === "error" && <><p className="ink2">{dlg.msg}</p><button className="btn btn-line" style={{ width: "100%", marginTop: 16 }} onClick={close}>Close</button></>}
          </div></>}
      </dialog>
      <div className={`toast ${toastMsg ? "on" : ""}`} role="status">{toastMsg}</div>
    </SessionCtx.Provider>
  );
}

function Quote({ q, active, onPay }: { q: Quote; active: boolean; onPay: () => void }) {
  const [left, setLeft] = useState(Date.parse(q.expires_at) - Date.now());
  useEffect(() => { const t = setInterval(() => setLeft(Date.parse(q.expires_at) - Date.now()), 1000); return () => clearInterval(t); }, [q.expires_at]);
  const expired = left <= 0;
  return <>
    <div className="q"><span className="lbl">You pay</span><span className="big" title={`${q.amount_sol} SOL exactly`}>{Number(q.amount_sol).toFixed(4)} SOL</span>
      <span className="lbl">= ${q.usd.toFixed(2)} at {q.sol_usd.toFixed(2)} USD per SOL · rate held for <span className="num">{fmt.mmss(left)}</span></span></div>
    <div className="kv"><span>To</span><span className="num">PDQ treasury · {fmt.short(q.treasury)}</span></div>
    <div className="kv"><span>Network fee</span><span className="num">≈ 0.000005 SOL</span></div>
    <div className="kv"><span>Access</span><span>{active ? "+30 days to your current end date" : "30 days from confirmation"}</span></div>
    <div className="kv"><span>Renewal</span><span>manual</span></div>
    <button className="btn btn-acc" style={{ width: "100%", marginTop: 16 }} disabled={expired} onClick={onPay}>{expired ? "Quote expired, reopen" : "Pay with wallet"}</button>
    <p className="fine">A purchase of current analytics for 30 days. Not an investment, share or promise of profit, and it does not include future PDQ Pro. Solana {NETWORK}. The server checks the transfer on-chain before granting access. {NETWORK === "devnet" && <>Test SOL: faucet.solana.com. </>}See <a href="/refunds" style={{ textDecoration: "underline" }}>payments and refunds</a>.</p>
  </>;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint={RPC}>
      <WalletProvider wallets={wallets} autoConnect={false}>
        <FeedProvider><SessionProvider>{children}</SessionProvider></FeedProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
