;const mark='{{LOGO}}',ordered=[],offset=0,epoch=Date.parse(firstDay+'T00:00Z')
for(const row of log)ordered[(Date.parse(row[0].replace(' ','T')+':00Z')-epoch)/3600000]=row
const columns=Math.ceil(ordered.length/24)
let index=ordered.length-1,bunch=0
const fmt=n=>n.toLocaleString('en-US'),pad=n=>String(n).padStart(2,'0'),resultText=r=>r[6]==null?'Flat':r[6]?'Correct':'Missed'
// The feed and archive stay in UTC. Only the story clock uses the browser zone.
const localHM=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())}
const localDay=ms=>new Date(ms).toLocaleDateString('en-GB',{day:'2-digit',month:'short'})
const localOffset=ms=>{
 const n=-new Date(ms).getTimezoneOffset()
 return 'UTC'+(n<0?'−':'+')+pad(Math.floor(Math.abs(n)/60))+':'+pad(Math.abs(n)%60)
}
let following=true,dialSlots=[],dialHour=0,dialTime='',storyDirection=null,storyKey=''
function setDial(at,now){
 const d=new Date(at)
 dialTime=localHM(following?now:at)
 dialHour=d.getHours()
 dialSlots=Array(24)
 // Map actual UTC starts to local hours, including skipped hours and half-hour zones.
 for(let n=-25;n<=25;n++){
  const ms=at+n*3600000,t=new Date(ms),i=(ms-epoch)/3600000
  if(t.toDateString()===d.toDateString()&&ordered[i])dialSlots[t.getHours()]=i
 }
 dialSlots[dialHour]=following?'live':index
 if(!following&&new Date(now).toDateString()===d.toDateString()&&new Date(Math.floor(now/3600000)*3600000).getHours()!==dialHour)
  dialSlots[new Date(Math.floor(now/3600000)*3600000).getHours()]='live'
}
function followHour(){
 following=true
 storyKey=''
 syncStory()
}
function syncStory(){
 if(!$('.call')||!following)return
 const now=Date.now(),f=currentCall()
 const at=f?Date.parse(f.period_start):Math.floor(now/3600000)*3600000
 const end=at+3600000
 const key=[Math.floor(now/60000),localOffset(now),f?.direction,f?.reference_price,at,feed.offline].join('|')
 if(key===storyKey)return
 storyKey=key
 tapeUpdate()
 document.querySelectorAll('.pulse').forEach(e=>e.textContent=liveLabel())
 storyDirection=f?.direction??null
 setDial(at,now)
 const time='<div class="timing"><button onclick="selectHour(ordered.length-1)">← Replay</button><span>'+localDay(now)+' · '+localOffset(now)+'</span><span>Local</span></div>'
 const price=Number.isFinite(f?.reference_price)?usd(f.reference_price):'—'
 const period=localHM(at)+' → '+localHM(end)+(localDay(at)!==localDay(end)?' · '+localDay(end):'')
 const dir=f?.direction==='UP'?'Above':'Below'
 const title=f?dir+'<br><i>'+price+'</i>':'Waiting'
 const note=f?'PDQ expects Bitcoin to close '+dir.toLowerCase()+' the opening price at '+localHM(end)+'.':feed.offline?'The feed is offline. Waiting to reconnect.':'Waiting for the hourly forecast from PDQ.'
 $('.call').innerHTML=time+'<h1>'+title+'</h1><p>'+note+'</p><div class="ref">'+line('BTC · 1H',period)+line('Prediction',storyDirection||'Pending')+'</div><button class="cta" onclick="go(2)">Local clock '+arrow()+'</button>'
 $('.closeup').innerHTML=time+'<h1>'+localHM(now)+'<i>.</i></h1><p>'+(f?'Bitcoin · '+storyDirection+' from '+price+'. The result is measured at the close.':note)+'</p><div class="ref">'+line('Your local hour',period)+line('Until close',Math.ceil((end-now)/60000)+' min')+'</div><button class="cta" onclick="go(3)">See all hours '+arrow()+'</button>'
}
setInterval(syncStory,1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncStory()})
function selectHour(i){
 if(!ordered[i])return
 following=false
 index=i
 const r=ordered[i],hour=+r[0].slice(-2),start=i-hour,delta=r[5]-r[4],day=ordered.slice(Math.max(0,start),start+24)
 const at=epoch+i*3600000
 storyDirection=r[1]?'UP':'DOWN'
 setDial(at,Date.now())
 const step=amt=>{
 let n=index+amt
 while(n>=0&&n<ordered.length&&!ordered[n])n+=amt
 return '<button '+(!ordered[n]?'disabled':'')+' onclick="selectHour('+n+')">'+(amt<0?'←':'→')+'</button>'
 }
 const time='<div class="timing">'+step(-1)+'<span>Replay · '+localDay(at)+' '+localHM(at)+' '+localOffset(at)+'</span>'+step(1)+'<button onclick="followHour()">Live ↗</button></div>'
 $('.call').innerHTML=time+'<h1>'+(r[1]?'Above':'Below')+'<br><i>'+usd(r[4])+'</i></h1><p>PDQ called a '+(r[1]?'rise':'fall')+' from the opening price by '+localHM(at+3600000)+'.</p><div class="ref">'+line('Source','PDQ engine')+line('Publication','On time')+'</div><button class="cta" onclick="go(2)">Check the close '+arrow()+'</button>'
 $('.closeup').innerHTML=time+'<h1>'+resultText(r)+'.</h1><p>PDQ called '+(r[1]?'up':'down')+'. Bitcoin '+(delta?(delta>0?'rose ':'fell ')+usd(Math.abs(delta)):'closed flat')+'.</p><div class="ref">'+line('Open → Close',usd(r[4])+' → '+usd(r[5]))+line('UTC day accuracy',day.filter(b=>b[6]).length+' / '+day.filter(b=>b[6]!=null).length+' correct')+'</div><button class="cta" onclick="go(3)">See all hours '+arrow()+'</button><button class="more" onclick="detail(log.indexOf(ordered[index]))">Record ↗</button>'
}
function chooseSet(i){
 bunch=i
 const all=sets[0],row=(label,rate,paper)=>label+'<b>'+rate+'</b><b class="moneyCell">'+paper+'</b>'
 $('.proof').innerHTML='<small>' + rangeLabel + ' · UTC</small><h1>'+accuracy(all)+'<i>%</i></h1><p>'+fmt(hitsIn(all))+' correct in '+fmt(all.length)+' scored hours. '+(thin(i)?'Filter + 15 min has '+sets[2].length+' signals: too few to judge.':'Flat closes are excluded.')+'</p><div class="ref rules"><div class="pick head">Rule<b>Correct</b><b class="moneyCell">Paper, $100</b></div>'+setNames.map((label,k)=>'<button class="pick '+(i===k?'sel':'')+'" aria-pressed="'+(i===k)+'" onclick="chooseSet('+k+')">'+row(label,rateOf(k),ruleKeys[k]?paperOf(ruleKeys[k]):'—')+'</button>').join('')+'<div class="pick">'+row('Follow the price, no model',accuracy(priceRule)+'%',paperOf('follow_price'))+'</div></div><button class="cta" onclick="series(bunch)">Open archive '+arrow()+'</button>'
}
function start(){
 grain()
 main.innerHTML=`<div class="journey"><div class="pin"><canvas id="neuron"></canvas>
 ${topbar(true)}
 <div class="act intro"><div class="introline"><svg width="48" viewBox="0 0 48 20" fill="none" stroke="currentColor">${Array.from({length:7},(_,i)=>'<path d="M0 '+(1+i*3)+'C27 '+(1+i*3)+' 15 10 47 10"/>').join('')}</svg><button class="pulse" onclick="liveDetail()">${liveLabel()}</button></div><h1><svg aria-label="Seven models." role="img" viewBox="0 0 694 96" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(5 7)" stroke-width="6.4" d="M60 20C54 -9 5 -4 5 20C5 47 61 32 61 60C61 86 10 88 4 60"/><path transform="translate(72 7)" stroke-width="6.4" d="M5 54H52C52 18 5 18 5 53C5 84 40 88 51 68"/><path transform="translate(131 7)" stroke-width="6.4" d="M2 27L24 77Q26 83 29 77L51 27"/><path transform="translate(186 7)" stroke-width="6.4" d="M5 54H52C52 18 5 18 5 53C5 84 40 88 51 68"/><path transform="translate(245 7)" stroke-width="6.4" d="M6 27V80M6 54C6 19 50 16 50 48V80"/><path transform="translate(304 7)" stroke-width="6.4" d=""/><path transform="translate(328 7)" stroke-width="6.4" d="M6 27V80M6 53C6 20 44 16 44 47V80M44 52C44 21 82 15 82 47V80"/><path transform="translate(418 7)" stroke-width="6.4" d="M30 26C-4 26 -4 81 30 81C63 81 63 26 30 26Z"/><path transform="translate(479 7)" stroke-width="6.4" d="M54 0V80M54 54C54 17 5 17 5 54C5 90 54 90 54 54"/><path transform="translate(541 7)" stroke-width="6.4" d="M5 54H52C52 18 5 18 5 53C5 84 40 88 51 68"/><path transform="translate(600 7)" stroke-width="6.4" d="M6 0V68Q6 80 17 80"/><path transform="translate(621 7)" stroke-width="6.4" d="M45 39C40 19 6 24 6 40C6 58 45 47 45 66C45 85 9 86 4 68"/><path transform="translate(674 7)" stroke-width="11" d="M7 76L7.2 76"/></svg><svg aria-label="One forecast." role="img" viewBox="0 0 648 96" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(5 7)" stroke-width="6.4" d="M40 0C-7 0 -7 81 40 81C87 81 87 0 40 0Z"/><path transform="translate(87 7)" stroke-width="6.4" d="M6 27V80M6 54C6 19 50 16 50 48V80"/><path transform="translate(146 7)" stroke-width="6.4" d="M5 54H52C52 18 5 18 5 53C5 84 40 88 51 68"/><path transform="translate(205 7)" stroke-width="6.4" d=""/><path transform="translate(229 7)" stroke-width="6.4" d="M9 80V19Q9 -2 32 0M0 28H30"/><path transform="translate(263 7)" stroke-width="6.4" d="M30 26C-4 26 -4 81 30 81C63 81 63 26 30 26Z"/><path transform="translate(324 7)" stroke-width="6.4" d="M6 27V80M6 58Q6 26 34 26"/><path transform="translate(362 7)" stroke-width="6.4" d="M5 54H52C52 18 5 18 5 53C5 84 40 88 51 68"/><path transform="translate(421 7)" stroke-width="6.4" d="M51 43C43 16 5 22 5 54C5 85 43 91 51 64"/><path transform="translate(479 7)" stroke-width="6.4" d="M7 41C10 21 50 19 50 44V80M50 43C50 57 5 44 5 67C5 88 50 87 50 55"/><path transform="translate(538 7)" stroke-width="6.4" d="M45 39C40 19 6 24 6 40C6 58 45 47 45 66C45 85 9 86 4 68"/><path transform="translate(591 7)" stroke-width="6.4" d="M10 10V59Q10 83 33 80M0 28H32"/><path transform="translate(628 7)" stroke-width="11" d="M7 76L7.2 76"/></svg></h1><p>Every hour, PDQ combines seven neural models to predict whether Bitcoin will close higher or lower.</p><button class="cta" onclick="go(1)">Current forecast ${arrow()}</button></div>
 <div class="act call"></div><div class="act closeup"></div><div class="act proof"></div>
 <div class="rail"><button id="stop" onclick="freeze()">${pause?'▷ Play':'Ⅱ Pause'}</button><div id="steps">${['Core','Forecast','Compass','Accuracy'].map((v,i)=>`<button aria-label="${v}" onclick="go(${i})"><span>${v}</span></button>`).join('')}</div><button onclick="scene>2.6?moreContent():go(Math.round(scene)+1)" id="next">Scroll ↓</button></div></div></div>`
 followHour();chooseSet(bunch);neuron()
}
