function setTheme(theme){
 document.documentElement.dataset.theme=theme
 try{if(localStorage.getItem('pdq-notice')==='remember')localStorage.setItem('pdq-theme',theme)}catch{}
 document.querySelectorAll('.themeKey').forEach(b=>b.setAttribute('aria-pressed',theme==='light'))
 if($('#curve'))renderMarket()
}
try{setTheme(localStorage.getItem('pdq-theme')==='light'?'light':'dark')}catch{}
function themeButton(){
 return `<button class="themeKey" aria-label="Light theme" aria-pressed="${document.documentElement.dataset.theme==='light'}" onclick="setTheme(this.getAttribute('aria-pressed')==='true'?'dark':'light')"><svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="14" cy="14" r="9"/><path d="M14 5a9 9 0 0 0 0 18Z" fill="currentColor"/></svg></button>`
}
function topbar(hero=false){
 return `${hero?'<div class="tape" aria-label="Market data"><div class="tapeRun"></div></div>':''}
 <header class="${hero?'mast':'topbar'}"><a class="brand" href="#home" onclick="if(location.hash==='#home')scrollTo(0,0)">${mark}</a>
 <a class="major" href="#system">How it works</a><a class="major" href="#chart">Live chart</a><a class="major" href="#archive">Archive</a><a class="major" href="#faq">FAQ</a>
 ${themeButton()}<button class="walletKey" onclick="showWallet()">${signedIn?'Portfolio ↗':'Connect wallet ↗'}</button>
 <button aria-label="Open menu" class="hamb" onclick="menu()"><svg width="24" height="20" stroke="currentColor"><path d="M0 6h24M0 14h24"/></svg></button></header>`
}
async function showWallet(){
 if(signedIn){login();return}
 if($('#signin')){$('#signin button').focus();return}else{
 destination=0
 popup('Connect wallet',walletBox(false).replace('<h3>Sign in</h3>',''))
 }
}
api('/api/v1/auth/me').then(data=>{if(!data.wallet)return;signedIn=true;if($('.walletKey'))$('.walletKey').textContent='Portfolio ↗'}).catch(()=>{})
const faqTopics=[
 ['Forecasts',[
 ['What does PDQ predict?','Seven models estimate whether Bitcoin will close above or below its Binance BTC/USDT opening price one hour later. The public signal gives a direction, with no price target.'],
 ['Can the direction change at 15 minutes?','The original forecast stays fixed. A WAIT signal can qualify for the strategy after the first 15 minutes. That decision never changes the scored direction.'],
 ['Why are there different accuracy figures?','The archive shows every scored call since '+shortDay(since)+', then the hours that passed the engine’s filter and the hours confirmed by the first 15 minutes. By then part of the move has happened, so we compare it with simply following the price. A filter rule shows a count until it has '+minSignals+' signals. The latest figure covers the last 24 closed hours. '+sourceNote+' Results of the earlier engine are not included.'],
 ['What comes next?','PDQ is researching closing prices and move size. Range and uncertainty estimates are planned.']
 ]],
 ['Access',[
 ['Do I need a wallet?','The live chart and archive are public. Press Connect wallet and pick a Solana wallet (Phantom, Solflare, Backpack) or an Ethereum wallet (MetaMask and others) to open your portfolio. Each address has its own account.'],
 ['What am I signing?','The wallet signs a one-time login message. Check the website address in the prompt. The session lasts 7 days and you can sign out earlier.'],
 ['How does Early Access work here?','Early Access is '+priceLabel+', paid once from a Solana wallet in your portfolio. It unlocks every model\'s confidence, the filters and the entry decision for each hour. It does not renew automatically. The site never takes deposits or moves your funds.'],
 ['Where do I get support?','Open Support in your portfolio. Requests are stored in the inbox for this version of PDQ. Never include a recovery phrase.']
 ]],
 ['Verification',[
 ['How can I check a forecast?','Choose a UTC hour in Archive and compare its direction with the opening and closing prices. Replay opens that record on the compass.'],
 ['What does Solana verify?','A confirmed transaction can establish when the basic forecast was recorded. Timely proof requires confirmation within 60 seconds of the hour. Pending means there is no confirmation yet.'],
 ['Which hours count toward accuracy?','A call must reach the site within two minutes and have a resolved outcome. Flat, missing, pending and late hours stay out of the accuracy denominator.']
 ]],
 ['Risk',[
 ['Does a correct call mean a profitable trade?','A call measures direction. A trade also depends on entry and exit prices, exposure, fees and slippage. The portfolio calculates realized results from settled records.'],
 ['Does this site trade for me?','This version displays forecasts and portfolio records. It cannot place orders or move funds.'],
 ['How should I read the live price?','The Binance line can cross the reference many times. Only the hourly close determines the result. Orca prices provide market context.']
 ]]
]
function faq(){
 return `<section class="questions chapter"><div class="split"><div><h2>Ask <em>PDQ.</em></h2>
 <div class="topics">${faqTopics.map(([name],i)=>`<button onclick="category(${i})" aria-pressed="${!i}">${name}</button>`).join('')}</div>
 <canvas class="voice" aria-hidden="true"></canvas><button class="cta" onclick="login(4)">Contact support ${arrow()}</button></div>
 <div class="answers">${questionsFor(0)}</div></div></section>`
}
function category(n){
 document.querySelectorAll('.topics button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
 $('.answers').innerHTML=questionsFor(n);$('.voice').dataset.pitch=n+1
}
