let account,provider
const offer=snapshot?.offer
const priceLabel=offer?'$'+offer.usd+' in SOL for '+offer.days+' days':'priced at checkout'
const who=()=>account.owner.slice(0,6)+'…'+account.owner.slice(-5)
async function api(url,data){
 const res=await fetch(url,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})
 const obj=await res.json().catch(()=>null)
 if(!res.ok||!obj)throw Object.assign(Error(obj?.message||obj?.error||'Service unavailable'),{status:res.status})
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
 return `<div id="signin"><small>Connect wallet</small><h3>${create?'Create account':'Sign in'}</h3><p>Choose a wallet and sign a one-time message. Your first signature creates your private portfolio. One wallet, one account. Check that the request shows ${escapeText(location.host)}.</p>
 <div class="wallets">${list}</div>
 <p role="status" id="notice">No transaction, no spending approval. You can sign out at any time.</p>
 <a href="#terms">Terms</a> · <a href="#privacy">How we use your address ↗</a></div>`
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
 if(!box.isConnected||!message.startsWith(location.host+' wants to sign in')&&!message.startsWith(location.host+' wants you to sign in'))throw Error('Sign-in domain mismatch. Check the URL and try again.')
 const bytes=new TextEncoder().encode(message)
 box.textContent='Check the site address in '+w[1]+' before signing.'
 let signature
 if(eth)signature=await p.request({method:'personal_sign',params:['0x'+Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join(''),wallet]})
 else{const r=await p.signMessage(bytes,'utf8');const sig=r?.signature||r;signature=btoa(String.fromCharCode(...new Uint8Array(sig)))}
 const active=eth?(await p.request({method:'eth_accounts'}))[0]:p.publicKey?.toString()
 if(!active||(eth?active.toLowerCase()!==wallet.toLowerCase():active!==wallet))throw Error('Wallet changed. Start sign-in again.')
 await api('/api/v1/auth/verify',{nonce,signature,encoding:'base64'})
 provider=p;try{provider.on?.(eth?'accountsChanged':'accountChanged',signOut);provider.on?.('disconnect',signOut)}catch{}
 signedIn=true;location.hash=accountUrl(destination)
 }catch(e){box.textContent=e?.code===4001||/reject/i.test(e?.message||'')?'Request rejected in the wallet.':e.message}
 finally{buttons.forEach(b=>b.disabled=false)}
}
async function signOut(all=false){
 try{await api('/api/v1/auth/logout',{all:all===true})}catch{popup('Still signed in','<p>Could not reach the server. Please retry.</p>');return}
 try{for(const name of ['accountsChanged','accountChanged','disconnect'])provider?.removeListener?.(name,signOut)}catch{};provider=null
 modal.close();account=null;signedIn=false;destination=0;location.hash='home'
}
async function openDesk(){
 const target=location.hash
 main.innerHTML='<section class="access">Checking session…</section>'
 try{
 const data=await api('/api/v1/account')
 if(location.hash!==target)return
 account=data;signedIn=true
 }catch(e){if(location.hash!==target)return
 account=null
 if(e.status===401){signedIn=false;location.replace('#login')}
 else main.innerHTML='<section class="access"><p>Portfolio unavailable. Your session could not be checked.</p><button class="btn" onclick="openDesk()">Retry</button> <a href="#home">Home</a></section>'
 return}
 dash()
}
// Policies come from the server (src/lib/legal.ts), the same texts everywhere.
const POLICIES=['terms','privacy','risk','refunds','cookies']
function info(path){
 const L=snapshot?.legal?.[path]
 if(!L)return '<section class="paper"><h1>Policy unavailable</h1><p>Reload the page.</p></section>'
 return `<section class="paper policy"><small>PDQ / Policies · ${L.version||''}</small><h1>${escapeText(L.title)}</h1><nav class="policyNav">${POLICIES.map(k=>`<a href="#${k}"${k===path?' aria-current="page"':''}>${escapeText(snapshot.legal[k]?.title||k)}</a>`).join('')}</nav><div class="split"><div><p>${escapeText(L.intro||'')}</p>${path==='cookies'?preferences():''}<a href="#portfolio/support">Contact support ↗</a></div><div>${L.items.map(([a,b])=>'<h3>'+escapeText(a)+'</h3><p>'+escapeText(b)+'</p>').join('')}</div></div></section>`
}

function storageNotice(){
 try{if(localStorage.getItem('pdq-notice')==='remember')return}catch{return}
 const n=document.createElement('aside');n.className='notice';n.setAttribute('role','region');n.setAttribute('aria-label','Cookies and storage')
 n.innerHTML='<p>Sign-in uses a session cookie. Save your theme on this device? <a href="#cookies">Storage details</a></p><button onclick="rememberTheme(false)">This visit only</button><button onclick="rememberTheme(true)">Remember theme</button>'
 n.querySelector('a').onclick=()=>n.remove()
 document.body.append(n)
}
const card=(title,body)=>'<section class="card"><small>'+title+'</small>'+body+'</section>'
const stamp=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')
function entries(rows){
 return rows.length?'<div class="table" tabindex="0"><table><thead><tr><th>UTC<th>Asset<th>Event<th>Fees<th>Net USD<tbody>'+rows.map(r=>'<tr><td>'+stamp(r.stamp)+'<td>'+escapeText(r.symbol)+'<td>'+escapeText(r.kind)+'<td>'+usd(r.fee_cents/100)+'<td>'+signed((r.usd_cents-r.fee_cents)/100)).join('')+'</table></div>':'<p>No settled records for this wallet.</p>'
}
function renderDesk(){
 const a=account,rows=a.records,trades=rows.filter(r=>r.kind==='trade'),months=Object.entries(a.months),net=trades.length?signed(a.net/100):'—'
 const main=a.network==='mainnet-beta',chain=a.eth?'Ethereum · Mainnet':'Solana · '+(main?'Mainnet':'Devnet')
 const balance=card('Connected wallet','<h3>'+chain+'</h3><p class="address">'+a.owner+'</p><div id="native">Reading balance…</div><p>External holdings are excluded from managed returns.</p>')
 const signal=card('Neural forecasts','<div id="networkPanel">'+networkPanel()+'</div><a class="cta" href="#archive">Forecast archive ↗</a>')
 const summary=managedSummary(a)
 const max=Math.max(1,...months.map(x=>Math.abs(x[1])))
 const chart=card('Monthly trading P&L · before PDQ fees',months.length?months.map(([m,v])=>line(m,signed(v/100))+'<div style="height:5px;background:'+(v<0?'var(--loss)':'var(--gain)')+';width:'+Math.abs(v)*100/max+'%"></div>').join(''):'<p>Monthly results appear after the first settled trade.</p>')
 const support=card('Support inbox','<form id="ticketBox"><h3>Contact the team</h3><textarea aria-label="Message" maxlength="1200" required placeholder="Describe the issue"></textarea><p>Up to ten requests per day. Include a quote ID for payment issues. Never share private keys or a recovery phrase.</p><button class="btn">Submit request ↗</button><p role="status"></p></form>')+card('Your requests',a.tickets.map(t=>line(stamp(t.created),escapeText(t.status))+'<p class="address">'+escapeText(t.body)+'</p>').join('')||'<p>No requests yet.</p>')
 const funding=fundingPanel(a)+(!a.eth?card('Early Access'+(main?'':' · Devnet test'),'<div id="sub">Checking subscription…</div><p>'+(main?''+priceLabel+', paid from this wallet. A subscription to analytics, not an investment.':'Test SOL on Devnet, for access only.')+'</p><button class="btn" '+(offer?.enabled?'':'disabled')+' onclick="quote()">'+(!offer?.enabled?'Checkout unavailable':main?'Get Early Access':'Request test quote')+' ↗</button>'):'')
 $('#content').innerHTML='<div class="cols">'+[summary+performancePanel(a)+signal+chart,performancePanel(a)+chart+reconciliation(rows),card('Closed trades','<div id="tradesView"></div>'),funding+balance,support,securityPanel(a)+balance,signal+card('Early Access signal','<div id="premium">Loading this hour…</div>')][tab]+'</div>'
 bindFee(a)
 if($('#tradesView'))drawTrades(trades)
 if($('#premium'))premiumSignal($('#premium'),a).catch(()=>{if($('#premium'))$('#premium').textContent='Unable to load the signal. Refresh to retry.'})
 const native=$('#native')
 if(native)api('/api/v1/account/balance').then(x=>native.textContent=x.value+(a.eth?' ETH':main?' SOL':' test SOL')).catch(()=>native.textContent='RPC unavailable')
 const sub=$('#sub')
 if(sub)api('/api/v1/payments/list').then(p=>accessHistory(sub,a,p)).catch(()=>sub.textContent='Payment history unavailable. Refresh before paying.')
 if($('#ticketBox'))$('#ticketBox').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;form.querySelector('button').disabled=true;try{await api('/api/v1/account/support',{body:form.querySelector('textarea').value});if(form.isConnected)openDesk()}catch(err){form.querySelector('button').disabled=false;form.querySelector('[role=status]').textContent=err.status===429?'Request limit reached. Try again later.':err.status===401?'Session expired. Copy your message before signing in again.':'Could not save. Check message and try again.'}}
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
 if(q.network!==account.network||q.usd!==offer?.usd||q.access_days!==offer.days)throw Error('Offer changed. Reload before continuing.')
 popup('Early Access · '+q.access_days+' days',line('Price','$'+q.usd+' in SOL')+line('Amount',q.amount_sol+' SOL')+line('Network','Solana '+escapeText(q.network))+line('Quote valid until',stamp(Date.parse(q.expires_at))+' UTC')
 +'<p class="address">Recipient · '+escapeText(q.treasury)+'</p><p>One payment for analytics. No automatic renewal. Network fees may apply. Check the amount and recipient before signing.</p><p><a href="#terms">Terms ↗</a> · <a href="#refunds">Refunds ↗</a></p><label><input type="checkbox" id="reviewed"> I checked the network and price.</label><button disabled class="btn" id="payNow">Pay with wallet ↗</button><p role="status" class="address" id="payStatus"></p>'
 +'<details id="alternate" hidden><summary>Pay another way</summary><p>Copy this Solana Pay link into the same wallet, then paste the transaction signature.</p><p class="address">'+escapeText(q.solana_pay_url)+'</p><form id="verify"><input required aria-label="Signature" placeholder="Transaction signature"><button class="btn">Verify</button><p role="status"></p></form></details>')
 const pay=$('#payNow'),review=$('#reviewed')
 const alternate=$('#alternate')
 const available=()=>{
   if(!pay.isConnected)return
   const expired=Date.now()>=Date.parse(q.expires_at)
   pay.disabled=alternate.hidden=!review.checked||expired
   if(expired){review.disabled=true;$('#payStatus').textContent='Quote expired. If you paid, check the signature in Funding.'}
 }
 review.onchange=available
 setTimeout(()=>{if(!review.disabled)available()},Math.max(0,Date.parse(q.expires_at)-Date.now()+5))
 pay.onclick=()=>{review.disabled=alternate.hidden=true;payWithWallet(q)}
 $('#verify').onsubmit=async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=pay.disabled=review.disabled=true;await confirmPayment(q,$('#verify input').value.trim(),$('#verify p'));button.disabled=false}
 }catch(e){popup('Access unavailable','<p>'+escapeText(e.message==='treasury_not_configured'?'Payments are not enabled yet.':e.message)+'</p>')}
}
async function payWithWallet(q){
 const st=$('#payStatus'),btn=$('#payNow');btn.disabled=true;let dispatched=false
 try{
 const ws=standardWallets()
 if(!ws.length)throw Error('No Solana wallet found. Open the site in Phantom, Solflare or Backpack, or use "Pay another way".')
 st.textContent='Connecting…'
 let w,acc
 for(const x of ws){const r=await x.features['standard:connect'].connect({silent:true}).catch(()=>null);const a=(r?.accounts||x.accounts||[]).find(a=>a.address===account.owner);if(a){w=x;acc=a;break}}
 if(!w){for(const x of ws){const r=await x.features['standard:connect'].connect().catch(()=>null);const a=(r?.accounts||[]).find(a=>a.address===account.owner);if(a){w=x;acc=a;break}}}
 if(!w)throw Error('Switch your wallet to '+who()+', the address you signed in with.')
 const {transaction,chain}=await api('/api/v1/payments/transaction',{quote_id:q.id})
 if(!modal.open||!btn.isConnected||Date.now()>=Date.parse(q.expires_at))throw Error('Quote expired or closed. Request a new quote.')
 st.textContent='Approve the transfer in '+w.name+'…'
 const bytes=Uint8Array.from(atob(transaction),c=>c.charCodeAt(0))
 dispatched=true
 const [res]=await w.features['solana:signAndSendTransaction'].signAndSendTransaction({account:acc,transaction:bytes,chain})
 await confirmPayment(q,b58(res.signature),st)
 }catch(e){st.textContent=e?.code===4001||/reject/i.test(e?.message||'')?'Payment rejected in the wallet.':e.message}
 finally{if(btn.isConnected&&!dispatched){$('#reviewed').disabled=false;$('#reviewed').onchange()}}
}
async function confirmPayment(q,signature,st){
 try{
 st.textContent='Confirming on Solana…'
 for(let i=0;i<20;i++){
 if(!st.isConnected||st.closest("dialog")&&!modal.open)return
 const r=await fetch('/api/v1/payments/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({quote_id:q.id,signature})}),d=await r.json().catch(()=>({}))
 if(!st.isConnected||st.closest("dialog")&&!modal.open)return
 if(r.ok&&d.ok){modal.close();popup('Early Access active','<p>Active until '+escapeText(d.subscription?.expires_at?.slice(0,10)||'')+'. The full signal is in your portfolio.</p><button class="btn" onclick="modal.close();location.hash=\'portfolio/signal\'">Open the signal ↗</button>');openDesk();return}
 if(r.status!==202){st.textContent='Not confirmed: '+(d.message||d.error||'error')+'. Write to support with the signature: '+signature;return}
 await new Promise(t=>setTimeout(t,3000))
 }
 st.textContent='Still pending. Do not pay again. Retry in Funding with signature '+signature
 }catch{st.textContent='Verification unavailable. Do not pay again. Retry in Funding with signature '+signature}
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
 if(r.status===401){el.innerHTML='<a href="#login">Session expired. Sign in ↗</a>';return}
 if(r.status===402){el.innerHTML='<p>Every model\'s confidence, ensemble thresholds, market filters and the ENTRY / WAIT / SKIP decision with its 15-minute confirmation. '+priceLabel+', no auto-renewal.</p><button class="btn" onclick="login(3)">Review access ↗</button>';return}
 const f=d.forecast
 if(!r.ok||!f){el.innerHTML='<p>No signal for this hour yet. The engine publishes within about a minute of :00.</p>';return}
 if(!['UP','DOWN'].includes(f.direction)||f.available===false||!Number.isFinite(Date.parse(f.period_start))){el.textContent='No directional call available.';return}
 if(Date.parse(f.period_end||'')<=Date.now()||Date.parse(f.period_start)+3600000<=Date.now()) {el.textContent='The last signal has expired. Waiting for the next hour.';return}
 const td=f.trade_decision,m=f.m15_confirmation,ens=Object.entries(f.ensembles||{}),fl=Object.entries(f.filters||{})
 el.innerHTML='<p class="sigHead"><b class="'+(f.direction==='UP'?'gain':'loss')+'">'+(f.direction==='UP'?'↑ UP':'↓ DOWN')+'</b> '+stamp(Date.parse(f.period_start))+'–'+f.period_end.slice(11,16)+' UTC · reference '+(f.reference_price?usd(f.reference_price):'—')+'</p>'
 +(td?line('Decision','<b>'+escapeText(td.action)+'</b>')+'<p>'+escapeText(td.reason||'')+'</p>':'')
 +(m?line('15-minute confirmation',m.confirmed==null?escapeText(m.status):m.confirmed?'Confirmed':'Not confirmed'):'')
 +(ens.length?'<h3>Ensembles</h3>'+ens.map(([k,e])=>line(escapeText(k),escapeText(e.direction)+' · '+pct(e.confidence_pct)+' · '+(e.threshold_passed?'threshold passed':'below threshold'))).join(''):'')
 +((f.models||[]).length?'<h3>Models</h3>'+f.models.map(x=>line(escapeText(x.group+' · '+x.id),escapeText(x.direction)+' · '+pct(x.confidence_pct))+'<div class="conf"><i style="width:'+Math.max(0,Math.min(100,x.confidence_pct))+'%"></i></div>').join(''):'')
 +(fl.length?'<h3>Filters</h3>'+fl.map(([k,v])=>line(escapeText(k.replaceAll('_',' ')),v?'Pass':'Block')).join(''):'')
 +'<p>Subscription active until '+escapeText((d.subscription?.expires_at||'').slice(0,10))+'. Analytics, not advice.</p>'
}
