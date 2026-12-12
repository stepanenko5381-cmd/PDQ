let account,provider
const who=()=>account.owner.slice(0,6)+'…'+account.owner.slice(-5)
async function api(url,data){
 const res=await fetch(url,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})
 const obj=await res.json()
 if(!res.ok)throw Error(obj.message||obj.error||'Service unavailable')
 return obj
}
// One "Connect wallet" entry: the chooser lists Solana and Ethereum wallets, marking which ones are installed.
const WALLETS=[
 ['phantom','Phantom','Solana',()=>window.phantom?.solana],
 ['solflare','Solflare','Solana',()=>window.solflare],
 ['backpack','Backpack','Solana',()=>window.backpack],
 ['metamask','MetaMask','Ethereum',()=>(window.ethereum?.providers||[window.ethereum]).find(x=>x?.isMetaMask)],
 ['evm','Other Ethereum wallet','Ethereum',()=>window.ethereum]
]
const INSTALL={phantom:'https://phantom.com/download',solflare:'https://solflare.com/download',backpack:'https://backpack.app/download',metamask:'https://metamask.io/download/',evm:'https://ethereum.org/wallets/find-wallet/'}
function walletBox(create){
 const list=WALLETS.filter(([k,,,get])=>k!=='evm'||(get()&&!WALLETS[3][3]())).map(([k,name,chain,get])=>`<button class="wallet" onclick="connect('${k}')"><span><b>${name}</b><small>${chain}</small></span><em>${get()?'Detected':'Install ↗'}</em></button>`).join('')
 return `<div id="signin"><small>Connect wallet</small><h3>${create?'Create account':'Sign in'}</h3><p>Choose a wallet and sign a one-time message. Your first signature creates your private portfolio. One wallet, one account.</p>
 <div class="wallets">${list}</div>
 <p role="status" id="notice">No transaction, no spending approval. You can sign out at any time.</p>
 <a href="#privacy">How we use your address ↗</a></div>`
}
async function connect(kind){
 const box=$('#notice'),buttons=document.querySelectorAll('#signin button'),w=WALLETS.find(x=>x[0]===kind),eth=w[2]==='Ethereum'
 const p=w[3]()
 if(!p){window.open(INSTALL[kind],'_blank','noopener');box.textContent='Install '+w[1]+', reload this page and connect again.';return}
 buttons.forEach(b=>b.disabled=true)
 box.textContent='Connecting to '+w[1]+'…'
 try{
 let wallet
 if(eth)wallet=(await p.request({method:'eth_requestAccounts'}))[0]
 else{const r=await p.connect();wallet=(r?.publicKey||p.publicKey).toString()}
 const {message,nonce}=await api('/api/v1/auth/challenge',{wallet,network:eth?'ethereum':'solana'})
 const bytes=new TextEncoder().encode(message)
 box.textContent='Check the site address in '+w[1]+' before signing.'
 let signature
 if(eth)signature=await p.request({method:'personal_sign',params:['0x'+Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join(''),wallet]})
 else{const r=await p.signMessage(bytes,'utf8');const sig=r?.signature||r;signature=btoa(String.fromCharCode(...new Uint8Array(sig)))}
 await api('/api/v1/auth/verify',{nonce,signature,encoding:'base64'})
 provider=p;provider.on?.(eth?'accountsChanged':'accountChanged',signOut)
 signedIn=true;location.hash=accountUrl(destination)
 }catch(e){box.textContent=e?.code===4001||/reject/i.test(e?.message||'')?'Request rejected in the wallet.':e.message}
 finally{buttons.forEach(b=>b.disabled=false)}
}
async function signOut(){
 try{await api('/api/v1/auth/logout',{})}catch{popup('Still signed in','<p>Could not reach the server. Please retry.</p>');return}
 provider?.removeListener?.('accountsChanged',signOut);provider?.removeListener?.('accountChanged',signOut)
 account=null;signedIn=false;destination=0;location.hash='home'
}
async function openDesk(){
 const target=location.hash
 main.innerHTML='<section class="access">Checking session…</section>'
 try{
 const data=await api('/api/v1/account')
 if(location.hash!==target)return
 account=data;signedIn=true
 }catch(e){if(location.hash===target){signedIn=false;location.replace('#login')}return}
 dash()
}
// Policies come from the server (src/lib/legal.ts), the same texts everywhere.
const POLICIES=['terms','privacy','risk','refunds']
function info(path){
 const L=snapshot?.legal?.[path]
 if(!L)return '<section class="paper"><h1>Policy unavailable</h1><p>Reload the page.</p></section>'
 return `<section class="paper policy"><small>PDQ / Policies · ${L.version||''}</small><h1>${escapeText(L.title)}</h1><nav class="policyNav">${POLICIES.map(k=>`<a href="#${k}"${k===path?' aria-current="page"':''}>${escapeText(snapshot.legal[k]?.title||k)}</a>`).join('')}</nav><div class="split"><div><p>${escapeText(L.intro||'')}</p></div><div>${L.items.map(([a,b])=>'<h3>'+escapeText(a)+'</h3><p>'+escapeText(b)+'</p>').join('')}</div></div></section>`
}
// Storage notice: one essential cookie and local storage, no trackers. Shown once.
function storageNotice(){
 try{if(localStorage.getItem('pdq-notice'))return}catch{return}
 const n=document.createElement('aside');n.className='notice';n.setAttribute('role','region');n.setAttribute('aria-label','Cookies and storage')
 n.innerHTML='<p>PDQ uses one essential session cookie after you sign in and local storage for your theme. No ads, no analytics, no trackers. <a href="#privacy">Privacy policy ↗</a></p><button class="btn">OK</button>'
 n.querySelector('button').onclick=()=>{try{localStorage.setItem('pdq-notice','1')}catch{}n.remove()}
 document.body.append(n)
}
const card=(title,body)=>'<section class="card"><small>'+title+'</small>'+body+'</section>'
const stamp=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')
function entries(rows){
 return rows.length?'<div class="table"><table><thead><tr><th>UTC<th>Asset<th>Event<th>Fees<th>Net USD<tbody>'+rows.map(r=>'<tr><td>'+stamp(r.stamp)+'<td>'+escapeText(r.symbol)+'<td>'+escapeText(r.kind)+'<td>'+usd(r.fee_cents/100)+'<td>'+signed((r.usd_cents-r.fee_cents)/100)).join('')+'</table></div>':'<p>No settled records for this wallet.</p>'
}
function renderDesk(){
 const a=account,rows=a.records,trades=rows.filter(r=>r.kind==='trade'),months=Object.entries(a.months),net=trades.length?signed(a.net/100):'—'
 const main=a.network==='mainnet-beta',chain=a.eth?'Ethereum · Mainnet':'Solana · '+(main?'Mainnet':'Devnet')
 const balance=card('Connected wallet','<h3>'+chain+'</h3><p class="address">'+a.owner+'</p><div id="native">Reading balance…</div><p>External holdings are excluded from managed returns.</p>')
 const signal=card('Network output','<h3><button class="pulse" onclick="liveDetail()">'+liveLabel()+'</button></h3>'+line('Last scored hour',date(log[0]))+line('Result',resultText(log[0]))+'<button class="cta" onclick="detail(0)">Trace forecast ↗</button>')
 const summary=card('Managed portfolio · USD','<div class="value">'+(rows.length?usd(a.total/100):'—')+'</div>'+line('Realized P&L',net)+line('Closed trades',trades.length)+'<p>'+(rows.length?'Settled movements only.':'No managed account activity has been imported.')+'</p>')
 const max=Math.max(1,...months.map(x=>Math.abs(x[1])))
 const chart=card('Realized P&L by month',months.length?months.map(([m,v])=>line(m,signed(v/100))+'<div style="height:5px;background:'+(v<0?'#ff654b':'#ffae42')+';width:'+Math.abs(v)*100/max+'%"></div>').join(''):'<p>Monthly results appear after the first settled trade.</p>')
 const support=card('Support inbox','<form id="ticketBox"><h3>Contact the team</h3><textarea aria-label="Message" maxlength="1200" required placeholder="Describe the issue"></textarea><p>Saved to this server. Never share a recovery phrase.</p><button class="btn">Submit request ↗</button><p role="status"></p></form>')+card('Your requests',a.tickets.map(t=>line(stamp(t.created),escapeText(t.status))+'<p class="address">'+escapeText(t.body)+'</p>').join('')||'<p>No requests yet.</p>')
 const funding=card('Funding','<p>Managed deposits and withdrawals are unavailable. Do not send funds.</p>'+entries(rows.filter(r=>r.kind!=='trade')))+(!a.eth?card('Early Access'+(main?'':' · Devnet test'),'<div id="sub">Checking subscription…</div><p>'+(main?'$10 in SOL for 30 days, paid from this wallet. A subscription to analytics, not an investment.':'Test SOL on Devnet, for access only.')+'</p><button class="btn" onclick="quote()">'+(main?'Get Early Access':'Request test quote')+' ↗</button>'):'')
 $('#content').innerHTML='<div class="cols">'+[summary+signal+balance+chart,chart+summary,card('Closed trades',entries(trades)),balance+funding,support,balance+card('Access',line('Session','Wallet signature · 7 days')+'<button class="cta" onclick="signOut()">Sign out ↗</button>'),card('Early Access signal','<div id="premium">Loading this hour…</div>')][tab]+'</div>'
 if($('#premium'))premiumSignal($('#premium'),a)
 const native=$('#native')
 if(native)api('/api/v1/account/balance').then(x=>native.textContent=x.value+(a.eth?' ETH':main?' SOL':' test SOL')).catch(()=>native.textContent='RPC unavailable')
 const sub=$('#sub')
 if(sub)Promise.all([api('/api/v1/auth/me'),api('/api/v1/payments/list')]).then(([m,p])=>sub.innerHTML=line('Access',m.subscription.active?'Active':'Inactive')+p.items.map(t=>line(stamp(Date.parse(t.verified_at)),t.lamports/1e9+' SOL')).join('')).catch(()=>sub.textContent='Service unavailable')
 if($('#ticketBox'))$('#ticketBox').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;form.querySelector('button').disabled=true;try{await api('/api/v1/account/support',{body:form.querySelector('textarea').value});if(form.isConnected)openDesk()}catch{form.querySelector('button').disabled=false;form.querySelector('[role=status]').textContent='Could not save. Check message and session.'}}
}
// Early Access checkout: quote → the wallet signs and sends the transfer (Wallet Standard) → the server verifies it on Solana.
const B58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function b58(bytes){const d=[];for(const v of bytes){let c=v;for(let i=0;i<d.length;i++){c+=d[i]*256;d[i]=c%58;c=Math.floor(c/58)}while(c){d.push(c%58);c=Math.floor(c/58)}}let s='';for(const v of bytes){if(v)break;s+='1'}for(let i=d.length-1;i>=0;i--)s+=B58[d[i]];return s}
function standardWallets(){
 const found=[]
 const api={register:(...w)=>{found.push(...w);return()=>{}}}
 try{window.dispatchEvent(new CustomEvent('wallet-standard:app-ready',{detail:api}))}catch{}
 return found.filter(w=>w.features?.['solana:signAndSendTransaction']&&w.features?.['standard:connect'])
}
async function quote(){
 try{
 const q=await api('/api/v1/payments/quote',{})
 popup('Early Access · '+q.access_days+' days',line('Price','$'+q.usd+' in SOL')+line('Amount',q.amount_sol+' SOL')+line('Network','Solana '+escapeText(q.network))+line('Quote valid until',stamp(Date.parse(q.expires_at))+' UTC')
 +'<p>Your wallet shows the transfer before you approve it. Access starts as soon as it is confirmed on Solana. One-time payment, no auto-renewal.</p><button class="btn" id="payNow">Pay with wallet ↗</button><p role="status" id="payStatus"></p>'
 +'<details><summary>Pay another way</summary><p>Scan or open this Solana Pay link in a wallet, then paste the transaction signature.</p><p class="address">'+escapeText(q.solana_pay_url)+'</p><form id="verify"><input required aria-label="Signature" placeholder="Transaction signature"><button class="btn">Verify</button><p role="status"></p></form></details>')
 $('#payNow').onclick=()=>payWithWallet(q)
 $('#verify').onsubmit=async e=>{e.preventDefault();await confirmPayment(q,$('#verify input').value.trim(),$('#verify p'))}
 }catch(e){popup('Access unavailable','<p>'+escapeText(e.message==='treasury_not_configured'?'Payments are not enabled yet.':e.message)+'</p>')}
}
async function payWithWallet(q){
 const st=$('#payStatus'),btn=$('#payNow');btn.disabled=true
 try{
 const ws=standardWallets()
 if(!ws.length)throw Error('No Solana wallet found. Open the site in Phantom, Solflare or Backpack, or use "Pay another way".')
 st.textContent='Connecting…'
 let w,acc
 for(const x of ws){const r=await x.features['standard:connect'].connect({silent:true}).catch(()=>null);const a=(r?.accounts||x.accounts||[]).find(a=>a.address===account.owner);if(a){w=x;acc=a;break}}
 if(!w){for(const x of ws){const r=await x.features['standard:connect'].connect().catch(()=>null);const a=(r?.accounts||[]).find(a=>a.address===account.owner);if(a){w=x;acc=a;break}}}
 if(!w)throw Error('Switch your wallet to '+who()+', the address you signed in with.')
 const {transaction,chain}=await api('/api/v1/payments/transaction',{quote_id:q.id})
 st.textContent='Approve the transfer in '+w.name+'…'
 const bytes=Uint8Array.from(atob(transaction),c=>c.charCodeAt(0))
 const [res]=await w.features['solana:signAndSendTransaction'].signAndSendTransaction({account:acc,transaction:bytes,chain})
 await confirmPayment(q,b58(res.signature),st)
 }catch(e){st.textContent=e?.code===4001||/reject/i.test(e?.message||'')?'Payment rejected in the wallet.':e.message}
 finally{btn.disabled=false}
}
async function confirmPayment(q,signature,st){
 st.textContent='Confirming on Solana…'
 for(let i=0;i<20;i++){
 const r=await fetch('/api/v1/payments/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({quote_id:q.id,signature})}),d=await r.json().catch(()=>({}))
 if(r.ok&&d.ok){modal.close();popup('Early Access active','<p>Active until '+escapeText(d.subscription?.expires_at?.slice(0,10)||'')+'. The full signal is in your portfolio.</p><button class="btn" onclick="modal.close();location.hash=\'portfolio/signal\'">Open the signal ↗</button>');openDesk();return}
 if(r.status!==202){st.textContent='Not confirmed: '+(d.message||d.error||'error')+'. Write to support with the signature: '+signature;return}
 await new Promise(t=>setTimeout(t,3000))
 }
 st.textContent='Still pending. Do not pay again; it will be confirmed. Signature: '+signature
}
function connectArt(){
 const el=$('.archive h1,.paper h1,.paper .split h2,.desk .title')
 if(!el)return
 let paths=''
 for(let i=0;i<7;i++){
 const y=10+i*13,mid=300+i*48,x=780+Math.sin(i)*90
 const d='M0 '+y+' C180 '+y+' 170 49 '+mid+' 49 S'+x+' '+(95-y)+' 1000 '+(95-y)
 paths+='<path opacity=".36" d="'+d+'"/><path class="impulse" pathLength="100" style="animation-delay:-'+i*.62+'s" d="'+d+'"/><circle cx="'+mid+'" cy="49" r="3.6" fill="currentColor"/>'
 }
 el.insertAdjacentHTML('afterend','<svg class="synaptic" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1000 100">'+paths+'</svg>')
}

// Early Access: the full signal for this hour (models, ensembles, filters, decision), from /api/v1/premium/latest.
const pct=v=>v==null?'—':(+v).toFixed(1)+'%'
async function premiumSignal(el,a){
 if(a.eth){el.innerHTML='<p>Early Access is paid in SOL. Sign in with a Solana wallet to subscribe and see the full signal.</p>';return}
 const r=await fetch('/api/v1/premium/latest',{cache:'no-store'}),d=await r.json().catch(()=>({}))
 if(r.status===402){el.innerHTML='<p>Every model\'s confidence, ensemble thresholds, market filters and the ENTRY / WAIT / SKIP decision with its 15-minute confirmation. $10 in SOL for 30 days, no auto-renewal.</p><button class="btn" onclick="quote()">Get Early Access ↗</button>';return}
 const f=d.forecast
 if(!r.ok||!f){el.innerHTML='<p>No signal for this hour yet. The engine publishes within about a minute of :00.</p>';return}
 const td=f.trade_decision,m=f.m15_confirmation,ens=Object.entries(f.ensembles||{}),fl=Object.entries(f.filters||{})
 el.innerHTML='<p class="sigHead"><b class="'+(f.direction==='UP'?'gain':'loss')+'">'+(f.direction==='UP'?'↑ UP':'↓ DOWN')+'</b> '+stamp(Date.parse(f.period_start))+'–'+f.period_end.slice(11,16)+' UTC · reference '+(f.reference_price?usd(f.reference_price):'—')+'</p>'
 +(td?line('Decision','<b>'+escapeText(td.action)+'</b>')+'<p>'+escapeText(td.reason||'')+'</p>':'')
 +(m?line('15-minute confirmation',m.confirmed==null?escapeText(m.status):m.confirmed?'Confirmed':'Not confirmed'):'')
 +(ens.length?'<h3>Ensembles</h3>'+ens.map(([k,e])=>line(escapeText(k),escapeText(e.direction)+' · '+pct(e.confidence_pct)+' · '+(e.threshold_passed?'threshold passed':'below threshold'))).join(''):'')
 +((f.models||[]).length?'<h3>Models</h3>'+f.models.map(x=>line(escapeText(x.group+' · '+x.id),escapeText(x.direction)+' · '+pct(x.confidence_pct))+'<div class="conf"><i style="width:'+Math.max(0,Math.min(100,x.confidence_pct))+'%"></i></div>').join(''):'')
 +(fl.length?'<h3>Filters</h3>'+fl.map(([k,v])=>line(escapeText(k.replaceAll('_',' ')),v?'Pass':'Block')).join(''):'')
 +'<p>Subscription active until '+escapeText((d.subscription?.expires_at||'').slice(0,10))+'. Analytics, not advice.</p>'
}
