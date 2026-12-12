function footer(){
 return `<footer class="baseEnd">
 <div class="endWater" aria-hidden="true">${wordArt}</div>
 <div class="signoff"><a href="#home" aria-label="PDQ home">${mark}</a><p>Call the hour.<br><i>Keep the record.</i></p></div>
 <div class="endCols">
 <nav aria-label="Research"><strong>Research</strong><a href="#system">Neural engine</a><a href="#chart">Live chart</a><a href="#method">Scoring method</a><a href="#archive">Forecast archive</a></nav>
 <nav aria-label="Workspace"><strong>Workspace</strong><a href="#portfolio/overview">Portfolio</a><a href="#portfolio/performance">Performance</a><a href="#portfolio/signal">Early Access</a><a href="#portfolio/account">My account</a></nav>
 <nav aria-label="Help"><strong>Help</strong><a href="#faq">Ask PDQ</a><a href="#verification">Check a forecast</a><a href="#portfolio/support">Support inbox</a><a href="#refunds">Payments & refunds</a></nav>
 <nav aria-label="Legal"><strong>Legal</strong><a href="#terms">Terms of service</a><a href="#risk">Risk disclosure</a><a href="#privacy">Privacy policy</a><a href="#cookies">Cookie settings</a></nav></div>
 <div class="endLine"><span>© PDQ ${new Date().getUTCFullYear()}</span><span>Research only. Forecast accuracy does not measure returns.</span><button onclick="scrollTo({top:0,behavior:'instant'})">Back to top ↑</button></div></footer>`
}
function auditView(){
 const f=feed.latest
 if(!f)return '<p>No forecast is available yet. Open the archive for past results.</p>'
 const delay=(Date.parse(f.received_at)-Date.parse(f.period_start))/1000
 const chain=(Date.parse(f.proof?.published_at)-Date.parse(f.period_start))/1000
 const state=f.proof_state||'UNVERIFIED',sig=f.proof?.signature
 const clock=(title,status,seconds,limit)=>{
 const valid=Number.isFinite(seconds)&&seconds>=0
 return `<div class="proofClock"><div>${title}<b>${escapeText(status.replaceAll('_',' '))}</b></div>
 <div class="ruler" style="--point:${valid?Math.min(100,seconds/120*100):0}%;--window:${limit/1.2}%"><i></i>${valid?'<u></u>':''}</div>
 <div><span>${valid?seconds.toFixed(1)+' s after open':'No confirmed time'}</span><span>${limit} s window</span></div></div>`
 }
 const network=f.proof?.network
 const link=/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig||'')&&['mainnet-beta','devnet','testnet'].includes(network)?`<a target="_blank" rel="noopener noreferrer" href="https://explorer.solana.com/tx/${sig}?cluster=${network}">Solana Explorer ↗</a>`:''
 const note=({PENDING:'Awaiting confirmation',VERIFIED:'Confirmed within 60 s',LATE:'Confirmed after the cutoff',UNVERIFIED:'No verified proof',DEMO:'Test record'})[state]||'Status unavailable'
 return `<div class="printHead"><span>${feed.offline||feed.stale?'Saved':f.source==='mock'?'Demo':'Latest'} · BTC/USDT</span>${escapeText(f.period_start.slice(0,10))}</div>
 <div class="printCall">${escapeText(f.direction||'—')}<span>${escapeText(f.period_start.slice(11,16))} UTC<br>${f.reference_price?usd(f.reference_price):'—'}</span></div>
 ${clock('PDQ feed',f.publication||'UNKNOWN',delay,120)}
 ${clock('Solana',state,chain,60)}
 <div class="proofFoot">${note} ${link}</div>`
}
const faqLinks=[
 [['chart','Compare live prices'],['system','Explore the signal'],['method','See the scoring method'],['archive','View current forecasts']],
 [['portfolio/overview','Open portfolio'],['cookies','Review session storage'],['refunds','Read payment terms'],['portfolio/support','Open support']],
 [['archive','Check an hour'],['verification','Compare timestamps'],['method','Read scoring rules']],
 [['risk','Review risk'],['terms','Service terms'],['chart','Open live chart']]
]
function questionsFor(n){
 return faqTopics[n][1].map(([q,a],i)=>{
 const [path,name]=faqLinks[n]?.[i]||['method','Learn more']
 return `<div class="answer shown"><button aria-expanded="${!i}" aria-controls="answer${i}" onclick="answer(this,${i})">${q}<i></i></button><div id="answer${i}" aria-hidden="${!!i}" ${i?'inert':''}><div><p>${a}<a class="deep" href="#${path}">${name} ↗</a></p></div></div></div>`
 }).join('')
}
