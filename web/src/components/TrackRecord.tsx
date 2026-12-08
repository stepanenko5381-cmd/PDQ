"use client";
import data from "@/data/track-record.json";
import { fmt } from "@/lib/client/api";

const REPO = "https://github.com/stepanenko5381-cmd/PDQ";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mon = (m: string) => `${MON[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
const day = (t: string) => { const d = new Date(t); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const n0 = (v: number) => v.toLocaleString("en-US");
const usd = (v: number) => `${v >= 0 ? "+" : "−"}$${fmt.usd0(Math.abs(v))}`;
type A = { n: number; correct: number; accuracy: number | null };
const cell = (a: A) => <td className="r num">{fmt.pct(a.accuracy)} <span className="muted">· {a.n}</span></td>;

/* The engine's record before this site existed: the exported hourly log and the real-money Polymarket account. */
export function TrackRecord() {
  const { engine: e, polymarket: p } = data;
  const curMonth = e.months.at(-1)!;
  return (
    <section id="record"><div className="wrap">
      <div className="shead"><div><h2 className="rv">Track Record: {n0(e.hours)} Hours, Not Two Days</h2>
        <p className="sub rv">The engine ran long before this site. Its hourly log since {day(e.from)} and every real-money bet it placed on Polymarket since {day(p.from)} are public files. Download them and recompute every number below.</p></div>
        <span className="tag ok">since {day(p.from)}</span></div>

      <div className="metrics">
        <div className="card metric" title="Hours in the engine log with a known result"><div className="lbl">Hours logged</div><div className="mv num">{n0(e.hours)}</div><div className="lbl">{day(e.from)} → {day(e.to)}</div></div>
        <div className="card metric" title="Hours that passed the engine's entry filter"><div className="lbl">Filtered signals</div><div className="mv num">{fmt.pct(e.filtered.accuracy)}</div><div className="lbl num">{e.filtered.correct} / {e.filtered.n} · {fmt.pct(e.filtered.coverage, 0)} of hours</div></div>
        <div className="card metric" title="Filtered hours whose first 15 minutes moved the forecast's way"><div className="lbl">Filtered + M15 confirmation</div><div className="mv num">{fmt.pct(e.confirmed.accuracy)}</div><div className="lbl num">{e.confirmed.correct} / {e.confirmed.n} · {fmt.pct(e.confirmed.coverage, 0)} of hours</div></div>
        <div className="card metric" title="Every hour, no filter: the honest baseline"><div className="lbl">Every hour, no filter</div><div className="mv num">{fmt.pct(e.all.accuracy)}</div><div className="lbl num">{e.all.correct} / {e.all.n} · a coin toss is 50%</div></div>
      </div>

      <div className="tr2">
        <div className="rv">
          <div className="tbl"><table><thead><tr><th>Month</th><th className="r">Every hour</th><th className="r">Filtered</th><th className="r">Filtered + M15</th></tr></thead>
            <tbody>{e.months.map(m => <tr key={m.month}><td>{mon(m.month)}</td>{cell(m.all)}{cell(m.filtered)}{cell(m.confirmed)}</tr>)}</tbody></table></div>
          <p className="note">Accuracy · hours. Direction is scored against the Binance BTCUSDT hourly candle (close vs open). {mon(curMonth.month)} so far is weak: filtered {fmt.pct(curMonth.filtered.accuracy)} on {curMonth.filtered.n} hours. It stays in the table.</p>
        </div>

        <div className="card rv pm">
          <div className="vh">Real money on Polymarket <a className="tag" href={p.profile} target="_blank" rel="noreferrer">@pred-iq ↗</a></div>
          <div className="pm3">
            <div><div className="mv num">{n0(p.n)}</div><div className="lbl">bets on BTC hourly Up/Down</div></div>
            <div><div className="mv num">{fmt.pct(p.win_rate)}</div><div className="lbl">won · {p.won} / {p.n}</div></div>
            <div><div className={`mv num ${p.pnl >= 0 ? "up" : "down"}`}>{usd(p.pnl)}</div><div className="lbl">net of fees · ${fmt.usd0(p.staked)} staked</div></div>
          </div>
          <div className="bar"><span>Entry at :15 after M15 confirmation</span><div><i className="me" style={{ width: `${(p.entry_m15.win_rate ?? 0) * 100}%` }} /><b style={{ left: "50%" }} /></div><span className="num">{fmt.pct(p.entry_m15.win_rate)} · {usd(p.entry_m15.pnl)}</span></div>
          <div className="bar"><span>Entry at :02, no confirmation</span><div><i style={{ width: `${(p.entry_early.win_rate ?? 0) * 100}%` }} /><b style={{ left: "50%" }} /></div><span className="num">{fmt.pct(p.entry_early.win_rate)} · {usd(p.entry_early.pnl)}</span></div>
          <p className="ink2" style={{ fontSize: 15, marginTop: 12 }}><b>{p.engine_match.same_side} of {p.engine_match.overlap}</b> bets since {day(e.from)} took the side of the engine&apos;s log for that hour. The bets are on-chain on Polygon, so the log can be checked against money that was actually at risk.</p>
          <p className="note">Win rate is not profit: Polymarket prices the move too (average entry {p.avg_entry_price.toFixed(2)}), and fees are paid on every bet. Confirmed entries cost more and won more; early entries lost money. {p.months.map(m => `${mon(m.month).slice(0, 3)} ${usd(m.pnl)}`).join(" · ")}.</p>
          <div className="links"><a href={p.profile} target="_blank" rel="noreferrer">Polymarket profile ↗</a><a href={`https://polygonscan.com/address/${p.wallet}`} target="_blank" rel="noreferrer">Wallet on Polygonscan ↗</a></div>
        </div>
      </div>

      <div className="rules rv">
        <div><h3>What you can check</h3><p>Every bet of the account, with its hour, side, price, stake and result, from Polymarket&apos;s public data. Every engine hour with its direction, filter and M15 flags and the Binance open and close. <a href="/data/engine-history.csv" download>engine-history.csv</a> · <a href="/data/polymarket-pred-iq.csv" download>polymarket-pred-iq.csv</a> · <a href={`${REPO}/blob/main/web/scripts/track-record.mjs`} target="_blank" rel="noreferrer">the script</a></p></div>
        <div><h3>What it is not</h3><p>The engine log is exported from our private infrastructure; it was not written on-chain at the time. The Polymarket account is the independent part: real bets, timestamped on Polygon, losses included. Model internals stay private; only outputs are published.</p></div>
        <div><h3>Where signals come from</h3><p>From the models, not from a chat or a channel. One public account, no seeded or self-traded wallets, no hand-picked hours: every bet and every hour is in the files.</p></div>
      </div>
    </div></section>
  );
}
