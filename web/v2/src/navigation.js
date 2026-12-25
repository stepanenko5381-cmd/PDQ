const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),mix=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')'
const sets=[0,1,2].map(k=>log.filter(r=>r[6]!=null&&subset(r,k))),accuracy=d=>d.length?(100*d.filter(r=>r[6]).length/d.length).toFixed(1):'—'
// Filter + 15 min shows a count, not a percentage, until it has enough signals to mean something.
const hitsIn=d=>d.filter(r=>r[6]).length
const thin=k=>k===2&&hasFilter&&sets[2].length<minSignals
const rateOf=k=>thin(k)?hitsIn(sets[k])+' of '+sets[k].length:accuracy(sets[k])+'%'
// Benchmark without a model: whichever way the first 15 minutes went.
const priceRule=sets[0].filter(r=>r[3]!=null).map(r=>[...r.slice(0,6),r[3]?r[6]:+!r[6]])
// Paper result of a rule: a $100 order on Polymarket just after :15, fees included.
function paperOf(key){
 const p=feed.stats?.signals?.[key]?.paper
 return p?.orders?'<span class="'+tone(p.net)+'">'+signed(p.net)+'</span>':'—'
}
const ruleKeys=[null,'confirmed',hasFilter?'signal':'not_confirmed']
const paperNote=()=>{const s=feed.stats?.signals;return s?.paper_since?'Paper: $'+s.paper_stake+' orders on Polymarket at :15, after fees, since '+shortDay(s.paper_since)+'.':''}
let scene=0,pause=reduce
function freeze(){pause=!pause;document.body.classList.toggle('stopped',pause);$('#stop').innerText=pause?(B?'▷ Play':'▶ PLAY'):(B?'Ⅱ Pause':'Ⅱ PAUSE')}
function progress(){return clamp(scrollY/Math.max(1,journeyRange()))*(B?3:2)}
let flight
function halt(){cancelAnimationFrame(flight)}
for(const key of ['wheel','touchstart','pointerdown','keydown'])addEventListener(key,halt,{passive:true})
function go(i){
 halt()
 const from=scrollY,to=journeyRange()*i/3,begin=performance.now(),duration=900+Math.min(600,Math.abs(from-to)/5)
 function move(now){
 const u=reduce?1:clamp((now-begin)/duration)
 scrollTo({top:lerp(from,to,u*u*u*(10+u*(-15+6*u))),behavior:'instant'})
 if(u<1)flight=requestAnimationFrame(move)
 }
 flight=requestAnimationFrame(move)
}
function highlight(){document.querySelectorAll('#steps button').forEach((el,i)=>el.classList.toggle('here',Math.round(scene)===i))}
function archive(){
 main.innerHTML=`${topbar()}<div class="archive"><h1>${B?'Forecast archive.':'Broadcast log'}</h1><p>Hourly Bitcoin forecasts · ${rangeLabel} · UTC</p><div id="stats"></div><p>Closed, on-time calls of the current engine since ${shortDay(since)}, ${since.slice(11,16)} UTC. Results of the earlier engine are not included. Accuracy does not measure investment return.</p><div id="history"></div></div>`
 stats()
}
let pendingScene=0
function journeyRange(){return $('.journey')?$('.journey').offsetHeight-$('.pin').offsetHeight:0}
function moreContent(){$('.anatomy').scrollIntoView({behavior:reduce?'instant':'smooth'})}
// Links from the previous site keep working.
const ALIAS={record:'archive',history:'archive',performance:'archive',context:'chart',perps:'chart',forecast:'home',analytics:'portfolio/signal',access:'portfolio/signal',roadmap:'faq'}
function route(){halt();
 const al=ALIAS[location.hash.slice(1)];if(al){history.replaceState(null,'','#'+al)}
 if(modal.open)modal.close()
 document.onscroll=null
 scrollTo({top:0,behavior:'instant'})
 let [path,sub]=location.hash.slice(1).split('/')
 document.title='PDQ · Neural Bitcoin Forecasts'
 if(path==='portfolio'){
 tab=Math.max(0,names.findIndex(n=>n.toLowerCase()===sub))
 destination=tab;openDesk();return
 }
 if(path==='archive'){page=0;dayFilter='';archive()}
 else if(['method','faq','login','register',...POLICIES].includes(path)){
 document.title='PDQ · '+path[0].toUpperCase()+path.slice(1)
 main.innerHTML=topbar()+(path==='method'?method():path==='faq'?faq():POLICIES.includes(path)?info(path):access(path==='register'))
 }else{
 if(path==='compass'||path==='direction')pendingScene=path==='compass'?2:1
 start()
 main.insertAdjacentHTML('beforeend',research()+faq());initResearch()
 if(['system','chart','verification'].includes(path))$('#'+path).scrollIntoView({behavior:'instant'})
 else if(pendingScene){scrollTo({top:journeyRange()*pendingScene/3,behavior:'instant'});pendingScene=0}
 }
 main.insertAdjacentHTML('beforeend',footer());animateClosing();connectArt()
}
history.scrollRestoration='manual'
window.addEventListener('hashchange',route)
window.addEventListener('keydown',e=>{
 if(!$('.pin')||modal.open||scrollY>journeyRange()+1||e.target.matches('input,select,textarea'))return
 if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();go(Math.max(0,Math.min(3,Math.round(scene)+(e.key==='ArrowRight'?1:-1))))}
})
route()
storageNotice()
