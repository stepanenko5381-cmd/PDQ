function rememberTheme(save){
 let message=save?'Theme saved on this device.':'Preferences cleared. Theme changes apply to this visit.'
 try{
  if(save){localStorage.setItem('pdq-notice','remember');localStorage.setItem('pdq-theme',document.documentElement.dataset.theme||'dark')}
  else{localStorage.removeItem('pdq-notice');localStorage.removeItem('pdq-theme')}
 }catch{message='Browser storage unavailable.'}
 $('.notice')?.remove()
 if($('#prefState'))$('#prefState').textContent=message
}
function preferences(){
 let enabled=false
 try{enabled=localStorage.getItem('pdq-notice')==='remember'}catch{}
 return '<p id="prefState" role="status">'+(enabled?'Theme saving is on.':'Theme saving is off.')+'</p><div class="tools"><button onclick="rememberTheme(true)">Remember theme</button><button onclick="rememberTheme(false)">Clear preferences</button></div>'
}
function reconciliation(rows){
 if(!rows.length)return card('Statement','<p>Once settled records arrive, each month will show opening and closing balances, cash flows and trading results.</p>')
 const periods=new Map()
 let balance=0
 for(const r of [...rows].reverse()){
  const key=stamp(r.stamp).slice(0,7)
  if(!periods.has(key))periods.set(key,{open:balance,deposit:0,withdrawal:0,trade:0,fees:0})
  const m=periods.get(key)
  m[r.kind]+=r.usd_cents
  m.fees+=r.fee_cents
  balance+=r.usd_cents-r.fee_cents
  m.close=balance
 }
 return card('Monthly statement · USD','<p>Opening balance + signed movements + gross trading result − all fees = closing balance. Estimated PDQ fees are excluded. Only months with recorded activity appear.</p><div class="table" tabindex="0"><table><thead><tr><th>UTC<th>Open<th>In<th>Out<th>Gross P&L<th>Fees<th>Close<tbody>'+[...periods].reverse().map(([key,m])=>'<tr><td>'+key+[m.open,m.deposit,m.withdrawal,m.trade,m.fees,m.close].map(n=>'<td>'+usd(n/100)).join('')).join('')+'</table></div>')
}
function drawTrades(rows){
 const host=$('#tradesView')
 const select=(label,values)=>'<label>'+label+'<select><option value="">All</option>'+[...new Set(values)].map(x=>'<option>'+escapeText(x)+'</option>').join('')+'</select></label>'
 host.innerHTML='<div class="tools">'+select('Asset',rows.map(r=>r.symbol))+select('Month',rows.map(r=>stamp(r.stamp).slice(0,7)))+select('Result',['Profit','Loss','Flat'])+'<button id="csv">Export CSV ↓</button></div><div id="results"></div>'
 const fields=[...host.querySelectorAll('select')]
 let offset=0,filtered=[]
 const net=r=>r.usd_cents-r.fee_cents
 function show(){
  const [symbol,month,result]=fields.map(f=>f.value)
  filtered=rows.filter(r=>(!symbol||r.symbol===symbol)&&stamp(r.stamp).startsWith(month)&&(!result||result===(net(r)>0?'Profit':net(r)<0?'Loss':'Flat')))
  $('#csv').disabled=!filtered.length
  $('#results').innerHTML=line(filtered.length+' trades · Net USD',signed(filtered.reduce((s,r)=>s+net(r),0)/100))+entries(filtered.slice(offset,offset+15))+'<div class="tools"><button id="prevTrade" '+(!offset?'disabled':'')+'>← Previous</button><button id="nextTrade" '+(offset+15>=filtered.length?'disabled':'')+'>Next →</button></div>'
  $('#prevTrade').onclick=()=>{offset-=15;show()}
  $('#nextTrade').onclick=()=>{offset+=15;show()}
 }
 fields.forEach(f=>f.onchange=()=>{offset=0;show()})
 $('#csv').onclick=()=>{
  const safe=s=>'"'+String(s).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"'
  const csv=['UTC,Asset,Gross USD,Fees USD,Net USD',...filtered.map(r=>[new Date(r.stamp).toISOString(),safe(r.symbol),...[r.usd_cents,r.fee_cents,net(r)].map(v=>(v/100).toFixed(2))].join(','))].join('\r\n')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='PDQ-trades.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 show()
}
function accessHistory(el,m,p){
 el.innerHTML=line('Access',m.subscription.active?'Active':'Inactive')+(m.subscription.expires_at?line('Until UTC',stamp(Date.parse(m.subscription.expires_at))):'')+p.items.map(t=>line(stamp(Date.parse(t.verified_at)),t.lamports/1e9+' SOL')+'<details><summary>Transaction signature</summary><p class="address">'+escapeText(t.signature)+'</p></details>').join('')
 if(!p.recent?.length)return
 el.insertAdjacentHTML('beforeend','<h3>Already paid?</h3><p>Check a previous quote with the signature from your wallet. Verification sends no funds. Do not pay twice.</p>'+p.recent.map(q=>'<details><summary>'+stamp(Date.parse(q.created_at))+' UTC · '+q.lamports/1e9+' SOL · '+escapeText(q.network)+'</summary><p class="address">'+escapeText(q.id)+'</p><form><input aria-label="Transaction signature" placeholder="Transaction signature" required maxlength="100"><button class="btn">Check payment</button><p role="status" class="address"></p></form></details>').join(''))
 el.querySelectorAll('form').forEach((form,i)=>form.onsubmit=async e=>{
  e.preventDefault();form.querySelector('button').disabled=true
  try{await confirmPayment(p.recent[i],form.querySelector('input').value.trim(),form.querySelector('p'))}
  finally{form.querySelector('button').disabled=false}
 })
}

function performancePanel(a){
 const report=a.performance
 if(!report)return card('Performance fee','<p>Fee statement unavailable. Refresh to retry.</p>')
 const options=report.periods.map((p,i)=>'<option value="'+i+'">'+p.month+(p.month===report.current?' · to date':'')+'</option>').join('')
 return card('Profit split · USD','<div class="splitFee"><div class="tools"><label>Trading month · UTC<select id="feeMonth" '+(!options?'disabled':'')+'>'+ (options||'<option>No trades</option>')+'</select></label><span>Current PDQ rate · '+report.bps/100+'%</span></div><div id="feeDetail"></div><details><summary>How the fee works</summary><p>We combine gains and losses on closed trades within each UTC month, then subtract trading costs. Only a positive result carries a performance fee. Deposits and withdrawals are excluded. Losses do not carry into the next month in this estimate.</p><p>Estimated fees are not debited from the ledger. <a href="#terms">Review terms ↗</a></p></details></div>')
}
function bindFee(a){
 const field=$('#feeMonth')
 if(!field)return
 field.onchange=()=>{
  const p=a.performance.periods[Number(field.value)]
  const rate=(p?.bps??a.performance.bps)/100
  const split=p?.profit>0
  $('#feeDetail').innerHTML=p?
   line('Trading result after costs',signed(p.profit/100))+
   '<div class="shareBar" style="--part:'+(split?100-rate:100)+'%"></div>'+
   line('PDQ fee · '+rate+'%',usd(p.fee/100))+
   line('Your result · estimate',signed(p.client/100))+
   '<p>'+(split?'You retain '+(100-rate)+'% of this month’s profit.':'No performance fee for this month.')+'</p>':
   '<p>Illustration only · on $300 of monthly trading profit, PDQ would receive '+usd(rate*3)+' and you would keep '+usd(300-rate*3)+'.</p>'
 }
 field.onchange()
}
function managedSummary(a){
 const rows=a.records,report=a.performance
 const cash=rows.filter(r=>r.kind!=='trade').reduce((n,r)=>n+r.usd_cents-r.fee_cents,0)
 return card('Managed balance · USD','<div class="value">'+(rows.length?usd(a.total/100):'—')+'</div>'+
 line('Net funding',usd(cash/100))+line('Trading P&L after costs',signed(a.net/100))+
 (report?line('Estimated PDQ fees',usd(report.estimated/100))+line('After estimated fees',rows.length?usd((a.total-report.estimated)/100):'—'):'')+
 '<p>'+(rows.length?'Settled entries through '+stamp(rows[0].stamp)+' UTC. The ledger balance is before estimated PDQ fees.':'No settled movements yet. Your external wallet is separate.')+'</p><button class="cta" onclick="login(3)">Funding history ↗</button>')
}
function fundingPanel(a){
 const cash=a.records.filter(r=>r.kind!=='trade')
 const amount=k=>usd(Math.abs(cash.filter(r=>r.kind===k).reduce((sum,r)=>sum+r.usd_cents,0))/100)
 return card('Managed capital · USD',line('Deposits',amount('deposit'))+line('Withdrawals',amount('withdrawal'))+
 '<p>Only confirmed entries attributed to this wallet count towards your managed balance. Early Access payments never fund a portfolio.</p><button class="cta" onclick="fundingInquiry()">Request deposit instructions ↗</button><p>Direct transfers are disabled here. Do not send funds to the subscription address.</p>'+entries(cash))
}
function fundingInquiry(){
 popup('Deposit enquiry','<p>Ask support about funding this portfolio. This request does not transfer money or change your balance.</p><form id="enquiry"><label>Proposed amount · USD<input type="number" name="amount" min="0.01" max="999999999" step=".01" required></label><button class="btn">Submit enquiry</button><p role="status"></p></form>')
 const form=$('#enquiry')
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=form.querySelector('button')
  button.disabled=true
  try{
   await api('/api/v1/account/support',{body:'Managed deposit enquiry · '+usd(form.elements.amount.valueAsNumber)+' USD. Please provide funding requirements.'})
   if(form.isConnected&&modal.open){modal.close();login(4)}
  }catch{button.disabled=false;form.querySelector('p').textContent='Enquiry not submitted. Check your session and try again.'}
 }
}
function securityPanel(a){
 const s=a.session
 return card('Wallet security',(s?line('Active sessions',s.count)+line('Signed in · UTC',stamp(s.created))+line('Expires · UTC',stamp(s.expires)):'<p>Session details unavailable in sample mode.</p>')+
 '<p>Check the domain before signing. PDQ never needs your recovery phrase or an exchange key.</p><div class="tools"><button onclick="signOut()">Sign out</button><button onclick="confirmExit()">Sign out everywhere</button></div>')+card('Display preferences',preferences())
}
function confirmExit(){
 popup('End all sessions?','<p>Every device using this wallet will need a new signature to enter the portfolio.</p><button class="btn" onclick="signOut(true)">End all sessions</button>')
}
function networkPanel(){
 const candidates=[feed.latest,feed.forecasts?.['1h'],feed.forecasts?.['4h']].filter(Boolean)
 return [1,4].map(h=>{
  const f=candidates.find(x=>Date.parse(x.period_end)-Date.parse(x.period_start)===h*3600000)
  const valid=f&&!feed.offline&&f.available&&['UP','DOWN'].includes(f.direction)&&Date.parse(f.period_start)<=Date.now()&&Date.now()<Date.parse(f.period_end)
  const title=valid?(f.direction==='UP'?'↑ UP':'↓ DOWN'):feed.offline?'Offline':!f?'Awaiting data':Date.parse(f.period_end)<=Date.now()?'Expired':'No call'
  return '<div><small>BTC · '+h+'H</small><h3>'+title+'</h3>'+(f?'<p>'+stamp(Date.parse(f.period_start))+' → '+stamp(Date.parse(f.period_end))+' UTC</p>':'<p>Waiting for a '+h+'H forecast from the engine.</p>')+(valid&&f.reference_price?line('Reference',usd(f.reference_price)):'')+'</div>'
 }).join('')
}
async function checkDeskSession(){
 if(!location.hash.startsWith('#portfolio')||!account)return
 const previous=account.owner
 try{
  const s=await api('/api/v1/auth/me')
  if(account?.owner===previous&&s.wallet!==previous&&location.hash.startsWith('#portfolio')){
   modal.close();account=null;signedIn=false;openDesk()
  }
 }catch{}
}
setInterval(()=>{checkDeskSession();if($('#networkPanel'))$('#networkPanel').innerHTML=networkPanel()},30000)
addEventListener('pageshow',checkDeskSession)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDeskSession()})
