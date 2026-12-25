// Draw seven independently branched dendrites, with pulses following the actual paths.
function drawCell(){
 const c=$('#cell'),ctx=c.getContext('2d'),ink='#1a1010',rnd=randgen(615),branches=[]
 const art=surface(1600,1600)
 art.scale(2,2);art.lineCap='round'
 function sprout(x,y,a,len,w,depth,root){
 const pts=[[x,y]],base=a
 for(let k=1;k<=32;k++){
 a+=(rnd()-.5)*.47+(base-a)*.11
 x+=cos(a)*len/32;y+=sin(a)*len/32
 const thick=w*(1-k/38)*(.65+rnd()*.7)
 path(art,[pts.at(-1),[x,y]],ink,thick)
 pts.push([x,y])
 if(rnd()<.56)circle(art,x+(rnd()-.5)*(w+10),y+(rnd()-.5)*(w+10),rnd()**3*(depth*.24+.7),ink)
 if(depth&&[9,17,26,32].includes(k)){
 const turn=k===32?(rnd()-.5)*.8:(k===17?-1:1)*(.34+rnd()*.96)
 sprout(x,y,a+turn,len*(.32+rnd()*.38),Math.max(.47,thick*.39),depth-1,false)
 }
 }
 if(root)branches.push(pts)
 }
 for(let i=0;i<7;i++)sprout(395,397,i*tau/7-.26,230+rnd()*85,24,4,true)
 for(let i=0;i<5200;i++){
 const a=rnd()*tau,r=rnd()**2*(59+19*sin(a*7)+13*sin(a*11))
 circle(art,395+r*cos(a),397+r*sin(a),.4+2.7*rnd(),ink)
 }
 for(let i=0;i<13000;i++){
 const a=rnd()*tau,r=58+rnd()*335
 circle(art,395+r*cos(a),397+r*sin(a),rnd()**5*1.5,'#30100ca0')
 }
 let t=0,last=0
 function paint(ms){
 if(!c.isConnected)return
 requestAnimationFrame(paint)
 const rect=c.getBoundingClientRect()
 if(rect.bottom<0||rect.top>innerHeight||ms-last<30)return
 if(!pause&&!reduce)t+=Math.min(ms-last,60)/1000
 last=ms
 ctx.setTransform(1.5,0,0,1.5,0,0);ctx.clearRect(0,0,800,800)
 ctx.drawImage(art.canvas,0,0,800,800)
 const cycle=reduce?.45:(t*.39+clamp((innerHeight-rect.top)/(innerHeight+rect.height))*.76)%1
 branches.forEach((pts,i)=>{
 const u=reduce?.5:clamp((cycle-.045*(i%4))/.56)
 if(u<=0||u>=1)return
 for(let j=0;j<11;j++){
 const n=Math.min(32,32*(1-u)+j*.32),k=Math.floor(n),p=pts[k],q=pts[k+1]||p
 circle(ctx,lerp(p[0],q[0],n-k),lerp(p[1],q[1],n-k),5-j*.41,'#fff5cb')
 }
 })
 const hit=clamp((cycle-.6)/.4)
 ctx.globalAlpha=1-hit;ctx.strokeStyle='#fff2c7';ctx.lineWidth=3
 ctx.beginPath();ctx.arc(395,397,16+hit*173,0,tau);ctx.stroke();ctx.globalAlpha=1
 circle(ctx,395,397,10+12*sin(hit*PI),'#ffeac2')
 }
 requestAnimationFrame(paint)
}
const phases=[
 ['Entry','The market filters and model thresholds pass. The signal qualifies for the strategy sample. No order is placed.'],
 ['Wait','PDQ checks the first 15 minutes of trading before deciding whether the signal qualifies. The original direction stays fixed.'],
 ['Skip','The conditions did not pass. PDQ still scores the forecast at the close, even if the model got the direction wrong.']
]
function phase(i){
 document.querySelectorAll('.phase button').forEach((el,k)=>el.setAttribute('aria-pressed',i===k))
 $('#phaseCopy').innerHTML='<span>'+phases[i][1]+'</span>'
}
const sampleList=[log.slice(0,24).filter(r=>r[6]!=null),...[0,1,2].map(i=>log.filter(r=>r[6]!=null&&subset(r,i)))]
let trail=[]
function sampleView(i){
 const s=sampleList[i]
 trail=s.slice(0,24).reverse()
 document.querySelectorAll('.sampleChoices button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i))
 $('#sampleRead').innerHTML='<div class="rate">'+(i&&thin(i-1)?hitsIn(s)+'<i>/</i>'+s.length:accuracy(s)+'<i>%</i>')+'</div><div class="scoreline">'+fmt(s.filter(r=>r[6]).length)+' correct / '+fmt(s.length)+' scored</div><p>'+(i&&thin(i-1)?'Too few signals to judge. ':'')+(i?rangeLabel+' · '+(100*s.length/(sampleList[1].length||1)).toFixed(1)+'% of scored hours.':'Latest 24 closed records · Flat closes excluded.')+'</p>'+line('Follow the price, no model',accuracy(priceRule)+'%')+(i>1?line('Paper result, this rule',paperOf(ruleKeys[i-1])):'')+line('Paper result, follow the price',paperOf('follow_price'))+(paperNote()?'<p>'+paperNote()+'</p>':'')
 const high=Math.max(...trail.map(r=>r[5])),low=Math.min(...trail.map(r=>r[5]))
 $('#plot').innerHTML=trail.map((r,k)=>`<button style="--height:${16+78*(r[5]-low)/(high-low||1)}%;--lag:${k*19}ms" onpointerenter="if(event.pointerType==='mouse')inspectHour(${k})" onfocus="inspectHour(${k})" onclick="inspectHour(${k})" aria-label="${date(r)} UTC · ${resultText(r)}"><i></i><b>${r[6]?'✓':'×'}</b></button>`).join('')
 if(trail.length)inspectHour(trail.length-1);else $('#readout').innerHTML='<p>No closed hours yet.</p>'
}
function inspectHour(i){
 const r=trail[i]
 document.querySelectorAll('#plot button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i))
 $('#readout').innerHTML=`<div><small>${date(r)} UTC · ${dir(r)}</small><strong>${usd(r[4])} → ${usd(r[5])}</strong></div><button onclick="selectHour(${ordered.indexOf(r)});go(2)">${resultText(r)} · Replay ↗</button>`
}
function research(){
 return `<div class="research">
 <section id="system" class="essay anatomy"><canvas id="cell" width="1200" height="1200" aria-label="Seven neural branches converge into a single signal"></canvas>
 <div class="cellCopy"><small>Inside PDQ &nbsp; / &nbsp; BTC–USDT</small>
 <h2>How a signal<br>takes <i>shape.</i></h2>
 <p>Four WIDE models and three NN models work in two groups. Every hour, PDQ combines their readings into one call — up or down from Bitcoin’s opening price.</p>
 <p>The strategy then checks whether that call qualifies for entry. Explore each outcome.</p>
 <div class="phase">${phases.map(([name],i)=>`<button onclick="phase(${i})">${name}</button>`).join('')}</div>
 <div id="phaseCopy" aria-live="polite"></div><a href="#method">Read the method ↗</a></div></section>
 <section class="essay trace" id="chart"><div class="chartSwitch"><button aria-pressed="true" onclick="switchRecord(false)">This hour, <i>live.</i></button><button aria-pressed="false" onclick="switchRecord(true)">The record</button></div><p class="signalNow" id="signalNow" aria-live="polite">${signalNow()}</p>${livePanel()}<div id="past" hidden><div class="scoreHead"><div class="sampleChoices">${['Latest',...setNames].map((name,i)=>`<button onclick="sampleView(${i})">${name}</button>`).join('')}</div></div>
 <div class="recordBody"><div><small>Direction accuracy</small><div id="sampleRead" aria-live="polite"></div></div><div class="strip"><small>Up to 24 closes in selection · Choose an hour</small><div id="plot"></div><div id="readout"></div></div></div>
 <details><summary>How to read these figures</summary><p>Latest uses the last 24 closed records. All hours covers every scored call since ${shortDay(since)}. 15-min confirmed keeps the hours when Bitcoin moved the forecast’s way in the first 15 minutes. Part of that gain comes from the move itself, so the archive compares it with simply following the price. Each bar shows the relative closing price, with a check for a correct direction and a cross for a miss. These percentages measure direction only.</p></details></div></section>
 <section class="essay audit" id="verification"><div><small>Publication & verification</small><h2>On time<i>?</i><br>On chain<i>?</i></h2><p>Both clocks start at the hour. PDQ has <strong>120 seconds</strong> to receive a call for scoring. Solana has <strong>60 seconds</strong> to confirm a timely proof.</p><p>A call can arrive on time while its proof is still pending. The closing price decides whether the call was right.</p><a href="#archive">See the archive ↗</a></div>
 <div id="auditRead">${auditView()}</div></section></div>`
}
function initResearch(){
 phase(1);sampleView(0);startMarket();$('#auditRead').dataset.last=auditView()
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){if(e.target.matches('.anatomy'))drawCell();e.target.classList.add('entered');observer.unobserve(e.target)}}),{threshold:.12})
 document.querySelectorAll('.essay').forEach(el=>observer.observe(el))
 addEventListener('hashchange',()=>observer.disconnect(),{once:true})
}
