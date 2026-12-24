// Real-money bets of the public Polymarket account @pred-iq (server: /api/v1/track/polymarket).
// Row: [hour "YYYY-MM-DD HH", up 1/0, entry price, stake, shares, entry minute, won 1/0/null, pnl|null, tx hash]
let realBets=[],betInfo=null,betByHour=new Map()
const betSide=b=>b[1]?'↗ Up':'↘ Down',betPnl=b=>b[7]==null?'Open':(b[7]>0?'+':'')+usd(b[7])
const betCell=b=>b?`<span class="${b[6]==null?'':b[6]?'gain':'loss'}">${b[1]?'Up':'Down'} $${Math.round(b[3])} · ${betPnl(b)}</span>`:'<span class="muted">—</span>'
function betRate(){const s=betInfo?.summary;return s&&s.resolved?(100*s.won/s.resolved).toFixed(1):null}
function betLines(b){
 if(!b)return realBets.length?line('Polymarket bet','None this hour'):''
 return line('Polymarket bet',betSide(b)+' · $'+b[3].toFixed(2)+' at '+b[2].toFixed(2))+line('Entry','Minute '+b[5].toFixed(1))+line('Bet result',b[6]==null?'Open':(b[6]?'Won ':'Lost ')+betPnl(b))+(b[8]?'<p><a href="https://polygonscan.com/tx/'+escapeText(b[8])+'" target="_blank" rel="noopener">Transaction on Polygonscan ↗</a></p>':'')
}
function betSummaryCard(){
 const s=betInfo?.summary
 if(!s?.bets)return ''
 return `<div class="realMoney"><small>Real money · Polymarket <a href="${escapeText(betInfo.profile)}" target="_blank" rel="noopener">@pred-iq ↗</a></small><div class="steps"><div><small>Bets won</small><h2>${betRate()?betRate()+'%':'—'}</h2>${s.won} / ${s.resolved} resolved</div><div><small>Net result</small><h2 class="${s.pnl>=0?'gain':'loss'}">${(s.pnl>0?'+':'')+usd(s.pnl)}</h2>on ${usd(s.staked)} staked</div><div><small>Since</small><h2>${new Date(s.from.replace(' ','T')+':00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'})}</h2>last bet ${escapeText(s.to)}:00 UTC</div></div><p>Every bet the account placed since ${shortDay(since)}, read from Polymarket's public data and scored on the Binance hourly candle the market settles on. ${betInfo.source==='saved_export'?'Polymarket is unreachable right now; showing the saved export.':'Updated '+new Date(betInfo.updated).toISOString().slice(11,16)+' UTC.'}</p></div>`
}
async function loadBets(){
 try{
  betInfo=await api('/api/v1/track/polymarket');realBets=betInfo.bets;betByHour=new Map(realBets.map(b=>[b[0],b]))
  if($('#stats'))stats()
  if(typeof tapeUpdate==='function')tapeUpdate()
  if(typeof renderMarket==='function')renderMarket()
 }catch{}
}
loadBets();setInterval(loadBets,300000)
