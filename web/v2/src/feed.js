let feed=snapshot?.feed||{offline:true}
const since=snapshot?.since||'2026-12-18T18:00:00Z',log=snapshot?.rows||[]
// Row: [hour, up, model filter 1/0/null, 15-minute check 1/0/null, open, close, correct|null, proof, Telegram publication time|null]
const fromTelegram=log.filter(r=>r[8]).length
const sourceNote=fromTelegram?'The first '+fromTelegram+' hours were published in our Telegram channel before the engine was connected to the site. All of them are included, hits and misses.':''
const hasFilter=log.some(r=>r[2]!=null)
// [name, which hours it keeps, show a count instead of a percentage while the sample is small]
const rules=hasFilter?[['Every hour',()=>true],['Filter only',r=>r[2]===1,true],['15-min confirmed',r=>r[3]===1],['Filter + 15 min',r=>r[2]===1&&r[3]===1,true]]
 :[['Every hour',()=>true],['15-min confirmed',r=>r[3]===1],['Not confirmed',r=>r[3]===0]]
const setNames=rules.map(r=>r[0])
const minSignals=100
const checkText=v=>v==null?'No data':v?'Confirmed':'Not confirmed'
const periods=[...new Set(log.map(r=>r[0].slice(0,7)))].reverse()
const shortDay=t=>new Date(t).toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'})
const firstDay=(log.at(-1)?.[0]||since).slice(0,10),lastDay=(log[0]?.[0]||since).slice(0,10)
const rangeLabel=shortDay(since)+' – '+shortDay(lastDay)+' '+lastDay.slice(0,4)
const gridStep=Math.min(40,620/Math.max(1,(Date.parse(lastDay)-Date.parse(firstDay))/86400000))
const monthLabels=periods.map((m,i)=>{let d=new Date(i?m+'-01':firstDay);return [(d-Date.parse(firstDay))/86400000,shortDay(d).toUpperCase()]}).filter(([i])=>i*gridStep<575)
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function liveLabel(){
 const f=feed.latest
 if(feed.offline||!f)return 'Feed offline · Archive ↗'
 if(!currentCall())return 'Awaiting signal ↗'
 return 'BTC · '+escapeText(f.direction)+' · '+localHM(Date.parse(f.period_start))+' local ↗'
}
function liveDetail(){
 const f=feed.latest,s=feed.stats
 popup('Neural signal',f?'<p>'+liveLabel()+'</p>'+line('Hour · UTC',escapeText(f.period_start.slice(0,16)))+line('Reference',f.reference_price?usd(f.reference_price):'—')+line('Direction',escapeText(f.direction||'—'))+line('Publication',escapeText(f.publication))+line('Proof',escapeText(f.proof_state))+line('Engine accuracy',s.correct+' / '+s.resolved)+'<p>Live feed only. Late and pending calls are excluded from accuracy. Reload to refresh the full archive.</p><button class="cta" onclick="location.reload()">Refresh ↗</button>':'<p>Engine unavailable. The saved archive is still available.</p>')
}
let readingFeed=false
async function refreshFeed(){
 if(readingFeed)return
 readingFeed=true
 try{feed=await api('/api/v1/feed')}catch{feed.offline=true}finally{readingFeed=false}
 syncStory()
 const sheet=$('#auditRead');if(sheet&&sheet.dataset.last!==auditView()){sheet.dataset.last=auditView();sheet.innerHTML=sheet.dataset.last}document.querySelectorAll('.pulse').forEach(e=>e.textContent=liveLabel())}
setInterval(()=>{if(!document.hidden)refreshFeed()},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshFeed()})
