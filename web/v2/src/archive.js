const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog'),num=n=>Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),usd=n=>(n<0?'−':'')+'$'+num(n),signed=n=>(n>0?'+':'')+usd(n),tone=n=>n>=0?'gain':'loss',attr=(key,n)=>key===n?'selected':''
let narrow=false;let step=0,scope=0,page=0,month=0,filter=0,tab=0,linked=false,deposit=0,ticket=false,signedIn=false,selected=0
const sample=log[3],date=r=>new Date(r[0].slice(0,10)+'T00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'})+' · '+r[0].slice(-2)+':00',side=r=>r[2]&&r[3],dir=r=>r[1]?'↗ Up':'↘ Down',line=(a,b)=>'<div class="line"><span>'+a+'</span><strong>'+b+'</strong></div>'
function popup(title,body){modal.innerHTML='<button class="close" aria-label="Close" onclick="modal.close()">×</button><small>PDQ / '+(title==='Forecast detail'?'Historical data':title==='Connect wallet'?'Investor access':'Menu')+'</small><h3>'+title+'</h3>'+body;if(!modal.open)modal.showModal()}
const subset=(r,k)=>!k||k==1&&r[2]||k==2&&side(r)
window.scored=log.filter(r=>r[6]!=null);function stats(){let log=window.scored;
 $('#stats').innerHTML=betSummaryCard()+'<div class="steps">'+['Every hour','Filter passed','Filter + 15 min'].map((v,i)=>{let set=log.filter(r=>subset(r,i)),n=set.filter(r=>r[6]).length;return `<button class="${scope==i?'chosen':''}" onclick="scope=${i};page=0;stats()"><small>${v} ↘</small><h2>${(100*n/set.length).toFixed(1)}%</h2>${n} / ${set.length} correct · ${(100*set.length/log.length).toFixed(1)}% coverage</button>`}).join('')+'</div><br>'+periods.map(m=>{let a=log.filter(r=>subset(r,scope)&&r[0].startsWith(m)),n=a.filter(r=>r[6]).length;return `<div class="bar"><span>${m}</span><div><div style="width:${100*n/(a.length||1)}%"></div></div><strong>${(100*n/(a.length||1)).toFixed(1)}%</strong><span>${n} / ${a.length}</span></div>`}).join('')
 historyTable()
}
let dayFilter=''
function saveHours(){
 let rows=filteredHours()
 let link=document.createElement('a')
 link.download='PDQ-forecast-history.csv'
 link.href='data:text/csv;charset=utf-8,'+encodeURIComponent(['UTC,Direction,Filter,M15,Open,Close,Outcome',...rows.map(r=>[r[0],r[1]?'UP':'DOWN',r[2],r[3],r[4],r[5],resultText(r)].join(','))].join('\n'))
 link.click()
}
function filteredHours(){
 return log.filter(r=>(!dayFilter||r[0].startsWith(dayFilter))&&subset(r,scope)&&(!month||r[0].startsWith(month))&&(!filter||r[6]===(filter===3?null:filter-1)))
}
function historyTable(){
 let a=filteredHours(),pages=Math.max(1,Math.ceil(a.length/8))
 $('#history').innerHTML=`<div class="row controls"><select aria-label="Sample" onchange="scope=+this.value;page=0;stats()">${['Every hour','Filter passed','Filter + 15 min'].map((s,i)=>`<option value="${i}" ${attr(scope,i)}>${s}</option>`).join('')}</select><select aria-label="Month" onchange="dayFilter='';month=this.value;page=0;historyTable()">${['All months',...periods].map((s,i)=>`<option value="${i?s:''}" ${attr(month,i?s:'')}>${s}</option>`).join('')}</select><select aria-label="Result" onchange="filter=+this.value;page=0;historyTable()">${['All results','Missed','Correct','Flat'].map((s,i)=>`<option value="${i}" ${attr(filter,i)}>${s}</option>`).join('')}</select><input aria-label="UTC date" type="date" value="${dayFilter}" min="2026-09-15" max="${log[0][0].slice(0,10)}" onchange="dayFilter=this.value;month=page=0;historyTable()"><button onclick="saveHours()" ${a.length?'':'disabled'}>Export CSV ↓</button><small>${a.length} hours</small></div>${a.length?'':'<p>No hours match these filters. <button onclick="dayFilter=&quot;&quot;;scope=month=filter=page=0;stats()">Reset filters ↗</button></p>'}<div class="table"><table><thead><tr><th>Hour · UTC<th>Forecast<th>Reference<th>Close<th>Result<th>Polymarket<th></thead><tbody>${a.slice(page*8,page*8+8).map(r=>`<tr onclick="detail(${log.indexOf(r)})"><td><button>${date(r)}</button><td>${dir(r)}<td>${usd(r[4])}<td>${usd(r[5])}<td class="${r[6]===null?'':r[6]?'gain':'loss'}">${r[6]===null?'Flat':r[6]?'Correct':'Missed'}<td>${betCell(betByHour.get(r[0]))}<td>↗</tr>`).join('')}</tbody></table></div><div class="row end"><button ${page?'':'disabled'} onclick="page--;historyTable()">← Prev</button> ${page+1} / ${pages} <button ${page+1>=pages?'disabled':''} onclick="page++;historyTable()">Next →</button></div>`
}
function detail(i){let r=log[i];popup('Forecast detail','<p>'+date(r)+' UTC · BTC/USDT</p>'+line('Reference',usd(r[4]))+line('Forecast',dir(r))+line('Entry filter',r[2]==null?'Not public':r[2]?'Passed':'Rejected')+line('M15 flag',r[3]==null?'Not public':r[3]?'Yes':'No')+line('Close',usd(r[5]))+line('Price change',signed(r[5]-r[4]))+line('Result',r[6]===null?'Flat':r[6]?'Correct':'Missed')+betLines(betByHour.get(r[0]))+'<p>'+(r[7]?'PDQ engine · Proof '+escapeText(r[7]):'Historical engine export · No on-chain proof')+'</p>')
 if($('.archive')){let b=document.createElement('button');b.className='cta';b.textContent='Replay this hour ↗';b.onclick=()=>{index=ordered.indexOf(r);pendingScene=1;location.hash='home'};modal.append(b)}
}
