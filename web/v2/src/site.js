let destination=0,requests=[],newProfile=false
const accountUrl=i=>'#portfolio/'+names[i].toLowerCase()
function login(i=0){location.hash=accountUrl(i)}
function menu(){popup('Explore',`<nav class="links"><a href="#home">Home</a><a href="#system">How it works</a><a href="#chart">Live chart</a><a href="#method">Method</a><a href="#archive">Forecast archive</a><a href="#faq">FAQ</a><a href="#portfolio/overview">Portfolio ↗</a><a href="#login">Sign in</a><button onclick="login(4)">Support ↗</button></nav>`);modal.querySelectorAll('a').forEach(a=>a.onclick=()=>{modal.close();scrollTo(0,0)})}
const wordArt=mark.replace('#fff6e8','currentColor').replace('#ff9b23','currentColor')
function answer(btn,i){
 let open=btn.getAttribute('aria-expanded')==='false'
 document.querySelectorAll('.answer button').forEach(b=>{let v=b===btn&&open;b.setAttribute('aria-expanded',v);b.nextElementSibling.inert=!v;b.nextElementSibling.setAttribute('aria-hidden',!v)})
 if($('.voice'))$('.voice').dataset.pitch=open?i+2:0
}
function method(){return `<section class="paper"><div class="split"><div><h2>How we score<br>an hour.</h2><p>One call at the open. One result at the close.</p></div><div>${[['00:00','Forecast','Seven neural models converge on a single direction for BTC/USDT. Each branch represents a model. The animation illustrates convergence and keeps individual weights private. The opening price is the reference.'],['00:15','Confirmation','Did Bitcoin move the forecast’s way in the first 15 minutes? If it did, the call is confirmed. If not, the hour is a skip. The original call never changes.'],['01:00','Close','We compare the closing price with the open. Equal prices stay in the archive as flat.']].map(([t,n,s])=>`<div class="rule"><small>${t}</small><div><strong>${n}</strong><p>${s}</p></div></div>`).join('')}</div></div>
 <div class="coverage"><small>${rangeLabel} &nbsp; / &nbsp; Share of scored hours</small>
 ${sets.map((ss,i)=>`<button onclick="series(${i})"><span>${setNames[i]}</span><span class="track"><i style="width:${100*ss.length/(sets[0].length||1)}%"></i></span><span>${fmt(ss.length)} hours</span><b>${rateOf(i)}${thin(i)?', too few':' correct'} ↗</b></button>`).join('')}</div><p>Following the first 15 minutes with no model: ${accuracy(priceRule)}% correct. Flat closes are excluded. Blank spaces denote unavailable or unscored hours. The record starts on ${shortDay(since)}, with the current engine. ${sourceNote} <a href="#risk">Data notes ↗</a></p></section>`}
function access(create){
 const wires=Array.from({length:49},(_,i)=>`<path d="M0 ${i*6} C110 ${i*8-120} 280 ${360-i*8} 410 146 S610 ${i*8} 800 ${i*6}" stroke="${i%7?'#f86520':'#ffd684'}" stroke-width="${i%7?.7:1.8}"/>`).join('')
 return `<section class="access split"><div><small>PDQ / Investor access</small><h1>${create?'Create your<br>account.':'Investor<br>access'}</h1><svg class="wires" viewBox="0 0 800 300" fill="none">${wires}<circle cx="410" cy="146" r="8" fill="#ffce62"/></svg></div>${walletBox(create)}</section>`}
function animateClosing(){
 const seen=new IntersectionObserver(items=>items.forEach(e=>{if(e.isIntersecting)e.target.classList.add('shown')}))
 document.querySelectorAll('.questions,.answer').forEach(el=>seen.observe(el))
 const c=$('.voice');if(!c)return
 let t=0,level=0,last=0
 function tick(ms){
 if(!c.isConnected){seen.disconnect();return}
 requestAnimationFrame(tick)
 if(!c||ms-last<24)return
 const rect=c.getBoundingClientRect(),dt=Math.min(60,ms-last);last=ms
 if(rect.top>innerHeight||rect.bottom<0)return
 if(!pause)t+=dt/1000
 const w=rect.width,h=rect.height,d=Math.min(devicePixelRatio,2),ctx=c.getContext('2d')
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation=document.documentElement.dataset.theme==='light'?'source-over':'lighter'
 level+=(Number(c.dataset.pitch||0)-level)*(reduce?1:.14)
 for(let j=0;j<43;j++){
 const k=j/21-1
 const y=u=>h*(.5+sin(u*PI)**2*(.18*sin(u*(10+level*2)-t+j*.065)+.22*k*cos(8*u+t*.6+k)))
 ctx.beginPath()
 for(let i=0;i<=200;i++)ctx.lineTo(w*i/200,y(i/200))
 ctx.lineWidth=j%7?.7:1.25;ctx.strokeStyle=j%7?'#ff532440':'#ff932bba';ctx.stroke()
 if(j%2===0){let u=(j*.293+t*.083)%1;circle(ctx,w*u,y(u),1.5,'#ffaf55')}
 }
 }
 requestAnimationFrame(tick)
}
