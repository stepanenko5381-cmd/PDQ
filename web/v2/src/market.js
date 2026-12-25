const hourMs=3600000,utc=t=>new Date(t).toISOString().slice(11,16)
let marketSeries,quoteNow,perps,showPool=true,slotHistory=[],hoverX=null
function currentCall(){
 const f=feed.latest
 return f?.available&&['UP','DOWN'].includes(f.direction)&&Date.parse(f.period_end)-Date.parse(f.period_start)===3600000&&!feed.offline&&!feed.stale&&Date.parse(f.period_start)<=Date.now()&&Date.parse(f.period_end)>Date.now()?f:null
}
function latestPrice(){
 return quoteNow?.reference&&Math.abs(Date.now()-Date.parse(quoteNow.time))<40000?quoteNow.reference.price:null
}
function tapeUpdate(){
 const el=$('.tapeRun')
 if(!el)return
 const f=currentCall(),q=latestPrice()
 const list=[['BTC / USDT',q?usd(q):'—'],['Hourly call',f?localHM(Date.parse(f.period_start))+' local · '+escapeText(f.direction):'Waiting'],['Reference',f?.reference_price?usd(f.reference_price):'—']]
 if(perps&&Number.isFinite(perps.funding_oi_weighted_pct)&&Number.isFinite(perps.open_interest_usd))list.push(['Funding · CoinGecko',perps.funding_oi_weighted_pct.toFixed(4)+'%'],['Open interest','$'+(perps.open_interest_usd/1e9).toFixed(2)+'B'])
 if(betRate())list.push(['Polymarket · real bets',betRate()+'% won · '+(betInfo.summary.pnl>0?'+':'')+usd(betInfo.summary.pnl)])
 list.push(['Last 24 closed · Accuracy',accuracy(sampleList[0])+'%'],['Since '+shortDay(since)+' · All hours',accuracy(sampleList[1])+'%'],['15-min confirmed',accuracy(sampleList[2])+'%'],['Follow the price · No model',accuracy(priceRule)+'%'])
 const row=list.map(([a,b])=>'<span>'+a+' <strong>'+b+'</strong></span>').join('')
 el.innerHTML='<div>'+row+'</div><div aria-hidden="true">'+row+'</div>'
}
// The 15-minute check of the running hour. The original call never changes.
function signalNow(){
 const f=currentCall()
 if(!f)return '<b>15-minute check</b> Waiting for the hourly forecast.'
 const at=localHM(Date.parse(f.period_start)+900000)
 const text={CONFIRMED:'<b class="gain">Confirmed</b> Bitcoin moved the forecast’s way in the first 15 minutes.',NOT_CONFIRMED:'<b class="loss">Not confirmed</b> Bitcoin moved against the forecast in the first 15 minutes. Skip this hour.',FLAT:'<b>Flat</b> No move in the first 15 minutes. Skip this hour.',NO_DATA:'<b>No data</b> The 15-minute check is unavailable for this hour.'}[f.m15_check]
 return text||'<b>15-minute check</b> At '+at+' local time the site checks whether Bitcoin moved the forecast’s way.'
}
function signalCard(){
 const s=feed.stats?.signals
 if(!s?.follow_price?.hours)return ''
 const row=(name,note,x,few)=>{const p=x.paper;return `<tr><td><strong>${name}</strong><small>${note}</small><td>${x.accuracy==null?'—':few?x.correct+' of '+x.hours:(100*x.accuracy).toFixed(1)+'%'}<small>${few?'Too few to judge':x.correct+' / '+x.hours+' hours'}</small><td class="${p.orders?tone(p.net):''}">${p.orders?signed(p.net):'—'}<small>${p.orders?p.won+' / '+p.orders+' won':'Collecting prices'}</small></tr>`}
 return `<div class="signalCard"><small>Signal at :15</small><div class="table"><table><thead><tr><th>Rule<th>Accuracy<th>Paper result, $${s.paper_stake} each<tbody>${s.signal?row('Filter + 15 min','The models’ filter passed and the first 15 minutes confirmed the call',s.signal,s.signal.hours<minSignals):''}${row('15-min confirmed','Bitcoin moved the forecast’s way in the first 15 minutes',s.confirmed)}${row('Follow the price','No model: whichever way the first 15 minutes went',s.follow_price)}</table></div><p>PDQ adds value only when it beats the last row. Filter + 15 min shows a percentage after ${minSignals} signals. Paper results use the Polymarket order book just after :15, with fees. ${s.paper_since?'Prices recorded since '+shortDay(s.paper_since)+'.':'Price recording has just started.'} No real orders are placed.</p></div>`
}
function livePanel(){
 return `<div id="livePanel"><div class="liveNumbers"></div>
 <div class="chartbox"><canvas tabindex="0" aria-label="Minute prices for BTC. Use arrow keys to inspect." id="curve"></canvas><output id="cross" hidden></output></div>
 <div class="keyline"><span>Binance spot</span><button onclick="showPool=!showPool;renderMarket()" aria-pressed="true">Orca · cbBTC/USDC</button><span>Hourly reference</span>${realBets.length?'<span class="betKey">◆ Polymarket bet</span>':''}<span id="fresh"></span></div></div>`
}
function switchRecord(old){
 $('#livePanel').hidden=old
 $('#past').hidden=!old
 document.querySelectorAll('.chartSwitch button').forEach((el,i)=>el.setAttribute('aria-pressed',Boolean(i)===old))
 if(!old)renderMarket()
}
function renderMarket(){
 const sn=$('#signalNow'),st=signalNow();if(sn&&sn.dataset.last!==st){sn.dataset.last=st;sn.innerHTML=st}
 const c=$('#curve')
 if(!c||!c.clientWidth||document.hidden)return
 const now=Date.now(),start=Math.floor(now/hourMs)*hourMs,from=start-2*hourMs,end=start+hourMs,f=currentCall(),ref=f?.reference_price,price=latestPrice()
 const valid=ref&&price,change=valid?(price/ref-1)*100:null,left=Math.ceil((end-now)/1000)
 const cells=[['Call · '+utc(start)+' UTC',f?escapeText(f.direction):'Waiting'],['Reference',ref?usd(ref):'—'],['Binance now',price?usd(price):'—'],['Vs. open',valid?(change>0?'+':'')+change.toFixed(3)+'%':'—'],['Closes in',pad(Math.floor(left/60))+':'+pad(left%60)]]
 $('.liveNumbers').innerHTML=cells.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')
 $('.keyline button').setAttribute('aria-pressed',showPool)
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio,2),a=c.getContext('2d')
 c.width=w*d;c.height=h*d;a.scale(d,d)
 const series=k=>(marketSeries?.[k]?.points||[]).filter(([t,v])=>t>=from&&t<=now&&Number.isFinite(v))
 const pts=series('reference'),pool=showPool?series('solana'):[]
 if(price)pts.push([now,price])
 const rows=slotHistory.filter(r=>r.available&&r.reference_price&&Date.parse(r.period_start)>=from&&Date.parse(r.period_start)<start)
 if(ref)rows.push(f)
 const vals=pts.concat(pool).map(r=>r[1]).concat(rows.map(r=>r.reference_price))
 const light=document.documentElement.dataset.theme==='light',ink=light?'#241e18':'#fff4e8',accent=light?'#bc3c0d':'#ff9a3b'
 const label=(txt,x,y,col=ink,align='left')=>{a.fillStyle=col;a.font=(w<500?'10':'12')+'px Mono';a.textAlign=align;a.fillText(txt,x,y)}
 const status=$('#fresh')
 if(pts.length<2){status.textContent='';label(marketSeries?'Minute data unavailable':'Loading minute prices…',4,h/2);return}
 status.textContent=(price?'Updated '+utc(quoteNow.time):'Last point '+utc(pts.at(-1)[0]))+' UTC'+(showPool&&!pool.length?' · Orca unavailable':'')
 const low=Math.min(...vals),high=Math.max(...vals),span=high-low||1,W=w-(w<500?53:72),H=h-68
 const X=t=>(t-from)/(3*hourMs)*W,Y=p=>36+(high-p)/span*H
 if(light){a.fillStyle="#fff2e9";a.fillRect(X(start),21,W-X(start),h-43)}
 a.lineWidth=1
 for(let i=0;i<=4;i++){
 const v=low+i*span/4
 path(a,[[0,Y(v)],[W,Y(v)]],ink+'26')
 label(Math.round(v).toLocaleString('en-US'),w-1,Y(v)+4,ink+'bc','right')
 }
 for(let t=from;t<=end;t+=hourMs){
 const x=X(t),r=rows.find(r=>Date.parse(r.period_start)===t)
 path(a,[[x,21],[x,h-22]],ink+'35')
 label(utc(t),x,h-5,ink,t===end?'right':'left')
 if(!r)continue
 a.setLineDash([5,5]);path(a,[[x,Y(r.reference_price)],[X(t+hourMs),Y(r.reference_price)]],accent);a.setLineDash([])
 label((r.direction==='UP'?'↑ UP':'↓ DOWN')+(t===start?' · NOW':r.outcome.status==='CORRECT'?' ✓':r.outcome.status==='INCORRECT'?' ×':''),x+3,13,accent)
 }
 const trace=(points,col,l)=>{
 a.beginPath();let prev=0
 for(const [t,v] of points){if(t-prev>100000)a.moveTo(X(t),Y(v));else a.lineTo(X(t),Y(v));prev=t}
 a.strokeStyle=col;a.lineWidth=l;a.stroke()
 }
 if(light)a.setLineDash([2,3])
 trace(pool,light?'#81655b':ink+'80',light?1.6:1.4);a.setLineDash([]);trace(pts,ink,light?2:1.8)
 for(const b of realBets){
 const t0=Date.parse(b[0].replace(' ','T')+':00:00Z'),t=t0+Math.max(0,b[5])*60000
 if(t<from||t>now)continue
 const near=pts.reduce((best,p)=>Math.abs(p[0]-t)<Math.abs(best[0]-t)?p:best,pts[0])
 const x=X(t),y=Y(near[1]),c=b[6]==null?accent:b[6]?(light?'#1f7a4a':'#6fdc9a'):(light?'#b3261e':'#ff6b5e')
 a.fillStyle=c;a.beginPath();a.moveTo(x,y-7);a.lineTo(x+6,y);a.lineTo(x,y+7);a.lineTo(x-6,y);a.closePath();a.fill()
 label('BET '+(b[1]?'↑':'↓')+' $'+Math.round(b[3])+' @'+b[2].toFixed(2)+(b[6]==null?'':b[6]?' WON':' LOST'),x+3,h-28,c)
 }
 const last=pts.at(-1)
 circle(a,X(last[0]),Y(last[1]),4,accent)
 const tip=$('#cross')
 tip.hidden=hoverX==null
 if(!tip.hidden){
 const p=pts.reduce((best,p)=>Math.abs(X(p[0])-hoverX)<Math.abs(X(best[0])-hoverX)?p:best)
 const x=X(p[0])
 path(a,[[x,21],[x,h-22]],accent)
 circle(a,x,Y(p[1]),5,accent)
 tip.textContent=utc(p[0])+' UTC · '+usd(p[1])
 tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x-tip.offsetWidth/2))+'px'
 tip.style.top=(Y(p[1])>h/2?35:h-68)+'px'
 }
}
function startMarket(){
 const c=$('#curve')
 hoverX=null;tapeUpdate()
 c.onpointermove=e=>{hoverX=e.offsetX;renderMarket()}
 c.onpointerleave=c.onblur=()=>{hoverX=null;renderMarket()}
 c.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();const width=c.clientWidth-(c.clientWidth<500?53:72);hoverX=Math.max(0,Math.min(width,(hoverX??width*(2+new Date().getUTCMinutes()/60)/3)+(e.key==='ArrowLeft'?-1:1)*width/180));renderMarket()}}
 let timers=[]
 function poll(route,sec,apply){
 async function load(){
 if(!c.isConnected||document.hidden)return
 try{const data=await api('/api/v1/'+route);if(c.isConnected){apply(data);renderMarket();tapeUpdate()}}catch{if(route.startsWith('market/series'))marketSeries??={}}
 }
 load();timers.push(setInterval(load,sec*1000))
 }
 poll('market/series?minutes=180',20,d=>marketSeries=d)
 poll('market/price',5,d=>quoteNow=d)
 poll('market/context',90,d=>perps=d.perps)
 poll('forecasts/history?limit=4',60,d=>slotHistory=d.items)
 timers.push(setInterval(renderMarket,1000))
 const ro=new ResizeObserver(renderMarket);ro.observe(c)
 addEventListener('hashchange',()=>{timers.forEach(clearInterval);ro.disconnect()},{once:true})
}
