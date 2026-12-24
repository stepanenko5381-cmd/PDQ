function neuron(){
 let rnd=randgen(132),R=()=>rnd()-.5,dim=2048,art=surface(dim,dim),glow=surface(192,192)
 function halo(a,x,y,r,col){let g=a.createRadialGradient(x,y,0,x,y,r);for(let [stop,op] of [[0,'ff'],[.036,'d9'],[.135,'69'],[.37,'22'],[1,'00']])g.addColorStop(stop,col+op);a.fillStyle=g;a.fillRect(x-r,y-r,2*r,2*r)}
 halo(glow,96,96,95,'#ff9822')
 function spark(a,x,y,r){a.drawImage(glow.canvas,x-r,y-r,r*2,r*2)}
 let sprites=[],back=art,branches=[],knots=[],particles=[]
 art.translate(1024,1024);art.scale(2,2);art.globalCompositeOperation='source-over';art.lineCap='round'
 const specs=[[-.19,342],[-1.14,319],[-2.08,289],[-2.81,210],[2.53,229],[1.46,297],[.63,295]]
 function twig(x,y,ang,len,depth,width,amount){
 let count=12,v=ang,drift=R()*.22,points=[[x,y]]
 for(let k=0;k<count;k++){
 v+=R()*.54+drift; x+=cos(v)*len/count;y+=sin(v)*len/count;points.push([x,y])
 if(k%2===0&&rnd()<.68){let r=rnd()**4*1.02; if(r>.57)circle(art,x,y,r,'rgba(253,142,91,'+(.14+amount*.32)+')');if(r>1.01)spark(art,x,y,4)}
 }
 path(art,points,'rgba(240,57,32,'+(.14+amount*.58)+')',width)
 if(depth<1)return
 let p=points[5+rnd()*7|0]
 twig(x,y,v+R()*.7,len*(.58+rnd()*.31),depth-1,width*.77,amount*.89)
 twig(...p,v+(rnd()<.5?1:-1)*(.34+rnd()*.88),len*(.39+rnd()*.44),depth-1,width*.65,amount*.76)
 }
 function point(br,u,v=0,j=0){
 let [ang,r,twist]=br,rad=r*u,phi=ang+twist*sin(u*PI)+v*sin(u*PI)*.17+.038*sin(u*17+j)*sin(PI*u)
 return [cos(phi)*rad,sin(phi)*rad]
 }
 for(let k=0;k<7;k++){
 art=surface(1300,1300);let [a,r]=specs[k],br=[a,r,.47*R()];branches.push(br);let [X,Y]=point(br,1);knots.push([X,Y]);art.X=X/2-325;art.Y=Y/2-325;art.w=art.h=650;art.scale(2,2);art.translate(-art.X,-art.Y);sprites.push(art)
 spark(art,X,Y,130);spark(art,X,Y,64);for(let i=0;i<13;i++){let theta=rnd()*tau;twig(X,Y,theta,18+rnd()*56,5,1.23,.78)}
 for(let i=0;i<94;i++){
 let j=rnd()*tau,b=R()*1.85,pts=[]
 for(let l=0;l<=90;l++){let u=l/90,[x,y]=point(br,u,b,j),vel=R()*(u*2.6+.6);pts.push([x+vel,y+vel]);if(rnd()<.025)circle(art,x+R()*20,y+R()*20,rnd()*1.43,'#ffba3377')}
 path(art,pts,i%9===0?'#ffcb468a':'#ff451c72',.29+rnd()*.66)
 if(i%3===0){let l=(27+rnd()*50)|0;twig(...pts[l],a+R()*2.8,20+rnd()*58,4,.71,.51)}
 }
 }
 art=back;for(let i=0;i<26;i++)twig(0,0,rnd()*tau,30+rnd()*50,5,1.35,.87)
 for(let i=0;i<5100;i++){
 let ang=rnd()*tau,r=22+460*rnd(),x=cos(ang)*r,y=sin(ang)*r
 circle(art,x,y,rnd()**4*1.42+.15,'rgba(242,122,86,'+(.04+rnd()*.39)+')')
 if(i%25===0)spark(art,x,y,rnd()*17+2)
 }
 for(let [x,y] of [[0,0]]){
 let scale=x===0?1.95:1
 spark(art,x,y,127*scale);spark(art,x,y,65*scale)
 for(let k=0;k<450;k++){
 let a=rnd()*tau,r=rnd()**1.7*37*scale
 circle(art,x+r*cos(a),y+r*sin(a),rnd()*1.65,'#ffbc8259')
 }
 }
 for(let i=0;i<2011;i++){
 let u=rnd(),v=R(),bar=i%3!==0,dist=bar?u*.88:u,off=v*(bar?414:370)
 let arrowX=bar?off*u:v*148,arrowY=bar?-211+u*211:-2+u*214
 let angle=i*2.39996322973,r=265*Math.sqrt((i+.6)/2011)
 particles.push([arrowX,arrowY,u,v,angle,r,rnd(),R()*600])
 }
 let plates,field,rot=0,previous=bunch,fade=1
 let c=$('#neuron'),drag=false
 function locate(e){
 if(!field)return -1
 let [X,Y,k]=field,dx=(e.clientX-X)/k,dy=(e.clientY-Y)/k
 if(scene>2.94){
 let col=Math.round(dx/gridStep+(columns-1)/2),hr=Math.round(dy/14+11.5)
 if(col<0||col>=columns||hr<0||hr>23)return -1
 let i=col*24+hr-offset
 return ordered[i]&&subset(ordered[i],bunch)?i:-1
 }
 if(Math.abs(scene-2)>.08||Math.hypot(dx,dy)>308||Math.hypot(dx,dy)<94)return -1
 return dialSlots[(Math.round((Math.atan2(dy,dx)+PI/2)*24/tau)+24)%24]
 }
 inspector(c,e=>scene>2.94?ordered[locate(e)]:null)
 c.addEventListener('click',e=>{
 let i=locate(e)
 if(scene>2.94&&ordered[i]&&modal.open){
 let replayButton=document.createElement('button');replayButton.className='cta';replayButton.textContent='Replay this hour ↗'
 replayButton.onclick=()=>{modal.close();selectHour(i);go(1)}
 modal.append(replayButton)
 }
 })
 const pick=e=>{let i=locate(e);if(scene<2.1){if(i==='live'){if(!following)followHour()}else if(following||i!==index)selectHour(i)}}
 c.onpointerdown=e=>{drag=true;pick(e)}
 c.onpointermove=e=>{if(drag)pick(e)}
 c.onpointerup=c.onpointerleave=c.onpointercancel=()=>drag=false
 engine(c,(a,W,H,m,t,x,y,p,page)=>{
 let f=ease(p),g=ease(p-1),h=ease(p-2),z=m?Math.min(W*1.22,H*.58):Math.min(W*.598,H*.98)
 let cx=m?W*.5:W*(.739-.48*f+.46*g-.46*h),cy=m?H*(.33-.035*g):H*.505
 let unit=lerp(z/800,Math.min(W/(m?745:1460),H/(m?1540:875)),g)
 field=[cx,cy,unit]
 $('.pin').style.setProperty('--light',100*cx/W+'%')
 $('.pin').style.setProperty('--heat',1-.81*g)
 $('#next').textContent=page===3?'Signal ↓':'Scroll ↓'
 a.translate(cx,cy);a.scale(unit,unit)
 const day=document.documentElement.dataset.theme==='light'
 a.globalCompositeOperation=day?'source-over':'lighter'
 if(f<1){
 let fade=1-ease((f-.33)/.64),scale=.83*(1+.27*sin(PI*f)-.62*f),yaw=.48*sin(t*.48)+x*.89+f*1.32
 a.save();a.scale(scale,scale);a.translate(x*42+14*sin(t*.7),y*38+10*cos(.65*t));a.rotate(.095*sin(.56*t)+x*.16+f*.95)
 if(day)plates??=inkNetwork(branches,point)
 else{a.globalAlpha=fade*.62;a.drawImage(art.canvas,-512,-512,1024,1024)}
 let heat=0
 for(let i=0;i<7;i++){
 let br=branches[i],theta=br[0],q=t*(.72+.019*i)+i*2.36,d=.59*sin(q)+.29*cos(q*.56)+yaw*cos(theta),depth=sin(d),s=1+.19*depth
 let swing=.134*sin(q*.93)+.084*cos(.51*t+i*3)+.11*depth+y*.23*sin(theta)
 let u=(t*.245+i/7)%1
 heat+=Math.pow(u,15)
 a.save();a.rotate(theta+swing);a.scale(s*(.83+.17*cos(2*d))*(1-.76*f),s*(1+.15*cos(q)));a.rotate(-theta)
 a.globalAlpha=fade*(.72+.28*depth)
 let b=(day?plates:sprites)[i];a.drawImage(b.canvas,b.X,b.Y,b.w,b.h)
 let [X,Y]=knots[i]
 if(!day)spark(a,X,Y,80+28*cos(q)+65*Math.pow(1-u,6))
 a.globalAlpha=fade
 for(let j=0;j<32;j++){
 let v=1-u+j*.005;if(v>1)break
 let [xx,yy]=point(br,v,.12*sin(j*4),0)
 if(day)circle(a,xx,yy,(1-j/33)*4,j<5?'#ff5d10':'#df320c')
 else{spark(a,xx,yy,j===0?48:6);circle(a,xx,yy,(1-j/33)*2,'#ffdf84')}
 }
 for(let j=0;j<26;j++){
 let az=2.4*j+.25*t,rad=18+12*sin(t+j*7)+j*2
 circle(a,X+cos(az)*rad,Y+sin(az)*rad,j%4?.67:1.3,day?'#bf311690':'#ff9f4288')
 }
 a.restore()
 }
 a.globalAlpha=fade
 if(day)inkCore(a,t,heat)
 else{
 spark(a,0,0,169+heat*63)
 for(let j=0;j<36;j++){
 let r=23+10*sin(j*7+.85*t)+heat*9
 a.beginPath();a.ellipse(0,0,r,r*(.51+.46*cos(t*.54+j)),j*.42+t*.19,0,tau)
 a.strokeStyle=j%4?'#ff431633':'#ffb32099';a.lineWidth=.85;a.stroke()
 }
 }
 a.restore()
 }
 let slot=dialHour
 rot=reduce?slot:rot+(((slot-rot+36)%24)-12)*.16
 const phi=rot*tau/24-PI/2,amber=day?'#c63709':'#ffa522',paper=day?'#211f1d':'#fff1dc',green=day?'#09714e':'#67df91',red=day?'#d3321a':'#ff554d',dim=day?'#69645f':'#a69889',tone=b=>b?.[6]==null?dim:b[6]?green:red
 if(f>0&&g<1){
 for(let i=0;i<particles.length;i++){
 let [X,Y,u,v,ang,rad,rand]=particles[i],s=ease((f-.36)/.64),sign=storyDirection==='UP'?1:-1
 if(!storyDirection){X=cos(ang)*rad*.69;Y=sin(ang)*rad*.69}
 let [bx,by]=point(branches[i%7],(1-u)*(1-ease(f*1.48)),v,rand*6)
 let k=ease((g-.15*rand)/.85),theta=phi+tau*u*k,rr=220+v*16*(1-k)+22*rand
 let ox=lerp(lerp(bx*.84+17*v,X+sin(5*rand+t)*4,s),rr*cos(theta),k)
 let oy=lerp(lerp(by*.84+12*v,Y*sign+cos(t*1.4+rand*8)*3,s),rr*sin(theta),k)
 a.globalAlpha=f*(1-ease((g-.55)/.45))*(.38+.58*rand)
 circle(a,ox,oy,.7+rand*1.6,day?(i%3?'#ce300a':'#251f1a'):i%2?'#ff8720':'#fff0bb')
 if(!day&&i%17===0&&f>.75)spark(a,ox,oy,18)
 }
 }
 a.globalCompositeOperation='source-over'
 if(g<=0)return
 const opacity=ease((g-.39)/.58)*(1-ease(h*1.55))
 const label=(text,X,Y,size,col=paper,align='center')=>{a.fillStyle=col;a.font=size+'px Mono';a.textAlign=align;a.textBaseline='middle';a.fillText(text,X,Y)}
 if(opacity>0){
 a.save();a.globalAlpha=opacity
 for(let rad of [108,206,246]){a.strokeStyle=day?'#29262070':'#c6986777';a.lineWidth=1.1;a.beginPath();a.arc(0,0,rad,0,tau);a.stroke()}
 for(let i=0;i<240;i++){
 let q=tau*i/240-PI/2,v=i%10===0?234:242
 path(a,[[cos(q)*249,sin(q)*249],[cos(q)*v,sin(q)*v]],i%10?dim:paper,i%10?1:2)
 }
 for(let j=0;j<24;j++){
 let b=dialSlots[j]==='live'?(storyDirection?[null,storyDirection==='UP']:null):ordered[dialSlots[j]],q=tau*j/24-PI/2,sel=j===slot
 label(pad(j),cos(q)*272,sin(q)*272,m?21:16,sel?amber:b?paper:day?'#aaa59d':'#5b534b')
 if(!b)continue
 a.save();a.rotate(q)
 if(sel){a.fillStyle=amber;a.beginPath();a.arc(0,0,246,-.112,.112);a.arc(0,0,109,.112,-.112,true);a.fill()}
 let d=b[1]?1:-1,ink=sel?(day?'#fffaf1':'#1b1209'):paper
 for(let l=-7;l<=7;l++)path(a,[[156,l*2],[156+d*(30-Math.abs(l)*2.7),l*2]],ink,1.4)
 if(sel)circle(a,222,0,9,ink)
 if(b[6]===0){for(let n of [-1,1])path(a,[[218,-4*n],[226,4*n]],red,3)}
 else circle(a,222,0,5,tone(b))
 a.restore()
 }
 path(a,[[80*cos(phi),80*sin(phi)],[106*cos(phi),106*sin(phi)]],amber,2)
 circle(a,102*cos(phi),102*sin(phi),5,amber)
 label(dialTime,0,-12,52);label(following?'LOCAL':'REPLAY',0,36,18,amber)
 label('Select an hour  /  Outward = up',0,321,m?20:15)
 a.restore()
 }
 if(h>0){
 if(previous!==bunch){fade=0;previous=bunch}
 fade=reduce?1:Math.min(1,fade+.05)
 const width=(columns-1)*(gridStep/2),edge=Math.max(width,310)
 for(let j=0;j<ordered.length;j++){
 if(!ordered[j])continue
 let b=ordered[j],col=Math.floor((j+offset)/24),row=(j+offset)%24,q=row*tau/24-PI/2,v=117+col*Math.min(16,130/columns)
 let k=ease((h-.17*col/columns)/.83),xx=lerp(v*cos(q),col*gridStep-width,k),yy=lerp(v*sin(q),(row-11.5)*14,k)
 let active=subset(b,bunch)
 a.globalAlpha=ease(h*2.5)*(active?.35+.65*ease((fade-col/170)*2):.085)
 if(!following&&j===index&&active){a.strokeStyle=paper;a.lineWidth=1.45;a.beginPath();a.arc(xx,yy,5.6,0,tau);a.stroke()}
 circle(a,xx,yy,2.86,tone(b))
 }
 a.globalAlpha=ease((h-.65)/.35)
 let size=m?20:15
 for(let j of [0,6,12,18,23])label(pad(j),-width-25,(j-11.5)*14,size,dim)
 for(let [d,l] of monthLabels)label(l,d*gridStep-width,-194,size,paper,'left')
 for(let [xx,col,l] of [[-edge,green,'Correct'],[-edge+143,red,'Missed'],[-edge+275,dim,'Flat']]){circle(a,xx,201,5,col);label(l,xx+14,201,size,paper,'left')}
 label('Select a dot ↗',edge,201,size,paper,'right')
 }
 })
}
