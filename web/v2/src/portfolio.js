const names=['Overview','Performance','Trades','Funding','Support','Account','Signal'],icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 20V10m6 10V4m6 16v-7m6 7V7','M3 7h17l-4-4M21 17H4l4 4','M20 8H4a2 2 0 010-4h14v4M2 6v12q0 2 2 2h16V8M21 12h-6v4h6z','M3 4h18v13H9l-6 4zM8 10h8','M16 7a4 4 0 11-8 0 4 4 0 018 0M4 21a8 7 0 0116 0','M2 12h4l3-8 6 16 3-8h4']
function dash(){
 if(location.hash!==accountUrl(tab))history.replaceState(null,'',accountUrl(tab))
 document.title='PDQ · '+names[tab]

 main.innerHTML=`<div class="desk ${narrow?'slim':''}"><aside><a class="logo" href="#home">${mark}</a>${B?'':'<button class="fold" aria-label="Toggle sidebar" onclick="narrow=!narrow;document.querySelector(\'.desk\').classList.toggle(\'slim\')">⇆</button>'}<div class="tabs">${names.map((v,i)=>`<button title="${v}" class="${tab===i?'active':''}" onclick="location.hash=accountUrl(${i})"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="${icons[i]}"/></svg>${v}</button>`).join('')}</div><a href="#home">← Home</a></aside>
 <article><div class="row title"><div><small>${who()}</small><h1>${names[tab]}</h1></div><div class="row"><button onclick="openDesk()" aria-label="Refresh portfolio">↻</button>${themeButton()}<button class="btn primary" onclick="login(3)">Wallet</button><button class="avatar" aria-label="Account" onclick="login(5)">↗</button></div></div>
 <div id="content"></div><p class="note">Wallet holdings and managed capital are reported separately. All times UTC.</p><div class="row deskfoot"><a href="#risk">Risk & data</a><a href="#terms">Terms</a><a href="#cookies">Cookies</a><a href="#refunds">Refunds</a><a href="#privacy">Privacy</a><button onclick="signOut()">Sign out ↗</button></div></article></div>`
 renderDesk();connectArt()
}
