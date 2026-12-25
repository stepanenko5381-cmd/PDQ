const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog'),num=n=>Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),usd=n=>(n<0?'−':'')+'$'+num(n),signed=n=>(n>0?'+':'')+usd(n),tone=n=>n>=0?'gain':'loss',attr=(key,n)=>key===n?'selected':''
let narrow=false;let step=0,scope=0,page=0,month=0,filter=0,tab=0,linked=false,deposit=0,ticket=false,signedIn=false,selected=0
const date=r=>new Date(r[0].slice(0,10)+'T00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'})+' · '+r[0].slice(-2)+':00',dir=r=>r[1]?'↗ Up':'↘ Down',line=(a,b)=>'<div class="line"><span>'+a+'</span><strong>'+b+'</strong></div>'
function popup(title,body){modal.innerHTML='<button class="close" aria-label="Close" onclick="modal.close()">×</button><small>PDQ / '+(title==='Forecast detail'?'Historical data':title==='Connect wallet'?'Investor access':'Menu')+'</small><h3>'+title+'</h3>'+body;if(!modal.open)modal.showModal()}
const subset=(r,k)=>!k||k==1&&r[3]===1||k==2&&(hasFilter?r[2]===1&&r[3]===1:r[3]===0)
window.scored=log.filter(r=>r[6]!=null);function stats(){let log=window.scored;
 $('#stats').innerHTML=signalCard()+'<div class="steps">'+setNames.map((v,i)=>{let set=log.filter(r=>subset(r,i)),n=set.filter(r=>r[6]).length;return `<button class="${scope==i?'chosen':''}" onclick="scope=${i};page=0;stats()"><small>${v} ↘</small><h2>${rateOf(i)}</h2>${thin(i)?'Too few signals to judge':n+' / '+set.length+' correct'} · ${(100*set.length/(log.length||1)).toFixed(1)}% of hours</button>`}).join('')+'</div>'+(sourceNote?'<p>'+sourceNote+'</p>':'')+'<br>'+periods.map(m=>{let a=log.filter(r=>subset(r,scope)&&r[0].startsWith(m)),n=a.filter(r=>r[6]).length;return `<div class="bar"><span>${m}</span><div><div style="width:${100*n/(a.length||1)}%"></div></div><strong>${thin(scope)?'—':(100*n/(a.length||1)).toFixed(1)+'%'}</strong><span>${n} / ${a.length}</span></div>`}).join('')
 historyTable()
}
let dayFilter=''
function saveHours(){
 let rows=filteredHours()
 let link=document.createElement('a')
 link.download='PDQ-forecast-history.csv'
 link.href='data:text/csv;charset=utf-8,'+encodeURIComponent(['UTC,Direction,First15min,Open,Close,Outcome,Source',...rows.map(r=>[r[0],r[1]?'UP':'DOWN',checkText(r[3]),r[4],r[5],resultText(r),r[8]?'Telegram':'Engine'].join(','))].join('\n'))
 link.click()
}
function filteredHours(){
 return log.filter(r=>(!dayFilter||r[0].startsWith(dayFilter))&&subset(r,scope)&&(!month||r[0].startsWith(month))&&(!filter||r[6]===(filter===3?null:filter-1)))
}
function historyTable(){
 let a=filteredHours(),pages=Math.max(1,Math.ceil(a.length/8))
 $('#history').innerHTML=`<div class="row controls"><select aria-label="Sample" onchange="scope=+this.value;page=0;stats()">${setNames.map((s,i)=>`<option value="${i}" ${attr(scope,i)}>${s}</option>`).join('')}</select><select aria-label="Month" onchange="dayFilter='';month=this.value;page=0;historyTable()">${['All months',...periods].map((s,i)=>`<option value="${i?s:''}" ${attr(month,i?s:'')}>${s}</option>`).join('')}</select><select aria-label="Result" onchange="filter=+this.value;page=0;historyTable()">${['All results','Missed','Correct','Flat'].map((s,i)=>`<option value="${i}" ${attr(filter,i)}>${s}</option>`).join('')}</select><input aria-label="UTC date" type="date" value="${dayFilter}" min="${firstDay}" max="${lastDay}" onchange="dayFilter=this.value;month=page=0;historyTable()"><button onclick="saveHours()" ${a.length?'':'disabled'}>Export CSV ↓</button><small>${a.length} hours</small></div>${a.length?'':'<p>No hours match these filters. <button onclick="dayFilter=&quot;&quot;;scope=month=filter=page=0;stats()">Reset filters ↗</button></p>'}<div class="table"><table><thead><tr><th>Hour · UTC<th>Forecast<th>15-min check<th>Reference<th>Close<th>Result<th></thead><tbody>${a.slice(page*8,page*8+8).map(r=>`<tr onclick="detail(${log.indexOf(r)})"><td><button>${date(r)}</button>${r[8]?'<small class="tg">Telegram</small>':''}<td>${dir(r)}<td>${checkText(r[3])}<td>${usd(r[4])}<td>${usd(r[5])}<td class="${r[6]===null?'':r[6]?'gain':'loss'}">${r[6]===null?'Flat':r[6]?'Correct':'Missed'}<td>↗</tr>`).join('')}</tbody></table></div><div class="row end"><button ${page?'':'disabled'} onclick="page--;historyTable()">← Prev</button> ${page+1} / ${pages} <button ${page+1>=pages?'disabled':''} onclick="page++;historyTable()">Next →</button></div>`
}
function detail(i){let r=log[i];popup('Forecast detail','<p>'+date(r)+' UTC · BTC/USDT</p>'+line('Reference',usd(r[4]))+line('Forecast',dir(r))+line('First 15 minutes',checkText(r[3]))+(r[2]==null?'':line('Model filter',r[2]?'Passed':'Rejected'))+line('Close',usd(r[5]))+line('Price change',signed(r[5]-r[4]))+line('Result',r[6]===null?'Flat':r[6]?'Correct':'Missed')+'<p>'+(r[8]?'Published in Telegram at '+escapeText(r[8])+' UTC, before the engine was connected to the site.':'PDQ engine · Proof '+escapeText(r[7]||'—'))+'</p>')
 if($('.archive')){let b=document.createElement('button');b.className='cta';b.textContent='Replay this hour ↗';b.onclick=()=>{index=ordered.indexOf(r);pendingScene=1;location.hash='home'};modal.append(b)}
}
