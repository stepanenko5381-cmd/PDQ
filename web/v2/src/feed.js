let feed=snapshot?.feed||{offline:true}
const log=[...(snapshot?.rows||[]).filter(r=>r[0]>historyRows[0][0]),...historyRows]
const periods=[...new Set(log.map(r=>r[0].slice(0,7)))].reverse()
const rangeLabel='15 Sep 2026 – '+log[0][0].slice(0,10)
const gridStep=Math.min(7.4,620/((Date.parse(log[0][0].slice(0,10))-Date.parse('2026-09-15'))/86400000))
const monthLabels=periods.map((m,i)=>{let d=new Date(i?m+'-01':'2026-09-15');return [(d-Date.parse('2026-09-15'))/86400000,d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'}).toUpperCase()]}).filter(([i])=>i*gridStep<575)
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
