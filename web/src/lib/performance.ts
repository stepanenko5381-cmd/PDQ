// A reporting projection only. The imported ledger remains authoritative.
// Append effective UTC months instead of replacing rates for closed months.
export function feeSchedule(input = process.env.PDQ_FEE_SCHEDULE ?? "") {
  const rates: Record<string, number> = { "1970-01": 3000 };
  if (input.trim()) for (const pair of input.split(",")) {
    const match = /^(\d{4}-(?:0[1-9]|1[0-2])):(\d{1,5})$/.exec(pair.trim());
    if (!match || Number(match[2]) > 10000) throw Error("Invalid PDQ_FEE_SCHEDULE");
    rates[match[1]] = Number(match[2]);
  }
  return rates;
}
export function feeReport(months: Record<string,number>, rates = feeSchedule(), now = new Date()) {
  const keys = Object.keys(rates).sort().reverse();
  const rateFor = (month:string) => rates[keys.find(k=>k<=month)!];
  const current = now.toISOString().slice(0,7);
  const periods = Object.entries(months).sort(([a],[b])=>b.localeCompare(a)).map(([month,profit])=>{
    const bps = rateFor(month);
    if (!Number.isSafeInteger(profit)) throw Error("Invalid monthly result");
    const fee = Number((BigInt(Math.max(0,profit))*BigInt(bps)+BigInt(5000))/BigInt(10000));
    return {month,profit,bps,fee,client:profit-fee};
  });
  return {current,bps:rateFor(current),periods,estimated:periods.reduce((sum,p)=>sum+p.fee,0)};
}
