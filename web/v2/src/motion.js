const PI=Math.PI,tau=PI*2,cos=Math.cos,sin=Math.sin,lerp=(x,y,t)=>x+(y-x)*t
function randgen(s){return ()=>((s=(s*16807)%2147483647)/2147483647)}
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
function circle(a,x,y,r,col){a.fillStyle=col;a.beginPath();a.arc(x,y,r,0,tau);a.fill()}
function path(a,points,col,l=1){a.beginPath();for(let [x,y] of points)a.lineTo(x,y);a.strokeStyle=col;a.lineWidth=l;a.stroke()}
function inspector(c,find){
 let tip=document.createElement('output');tip.className='inspect';tip.hidden=true;c.after(tip)
 function hide(){tip.hidden=true;c.classList.remove('touchable')}
 function show(e,open=false){
 let r=find(e)
 if(!r){hide();return}
 c.classList.add('touchable')
 if(open){hide();detail(log.indexOf(r));return}
 tip.hidden=false;tip.textContent=date(r)+' UTC · '+(r[1]?'↑':'↓')+' '+(r[6]===null?'Flat':r[6]?'Correct':'Missed')+' ↗'
 tip.style.left=Math.max(9,Math.min(innerWidth-tip.offsetWidth-9,e.clientX+14))+'px'
 tip.style.top=Math.max(5,e.clientY-48)+'px'
 }
 c.addEventListener('pointermove',e=>show(e));c.addEventListener('pointerleave',hide);c.addEventListener('click',e=>show(e,true));document.onscroll=hide
}
function grain(){
 let a=surface(180,180),p=a.createImageData(180,180),rnd=randgen(368)
 for(let i=0;i<p.data.length;i+=4){p.data[i]=p.data[i+1]=p.data[i+2]=rnd()<.5?255:0;p.data[i+3]=rnd()*20}a.putImageData(p,0,0)
 document.body.style.setProperty('--papergrain','url('+a.canvas.toDataURL()+')')
}
function arrow(d=1){return '<svg class="arr" viewBox="0 0 48 26" width="45" fill="none" stroke="currentColor" stroke-width="1.6" style="transform:scaleX('+d+')"><path d="M1 13h44M30 1q4 10 16 12-12 2-16 12"/></svg>'}
function engine(canvas,frame,count){
 let t=0,last=-100,px=0,py=0,x=0,y=0,lastPage=-1,lastFrame=-1,pos=progress(),a=canvas.getContext('2d'),small=false,W,H
 function resize(){let d=Math.min(devicePixelRatio,2);W=canvas.clientWidth;H=canvas.clientHeight;small=W<790||W/H<1.03;canvas.width=W*d;canvas.height=H*d;a.setTransform(d,0,0,d,0,0)}
 resize()
 $('.pin').onpointermove=e=>{px=e.clientX/W-.5;py=e.clientY/H-.5}
 function tick(ms){
 if(!canvas.isConnected)return
 requestAnimationFrame(tick)
 if(ms-last<14||scrollY>journeyRange()+innerHeight)return
 let dt=Math.min(60,ms-last);last=ms
 if(W!==canvas.clientWidth||H!==canvas.clientHeight)resize()
 scene=progress();pos=reduce?scene:lerp(pos,scene,1-Math.exp(-dt/140));if(Math.abs(pos-scene)<.0006)pos=scene
 if(!pause&&!canvas.classList.contains("touchable")){t+=dt*.001;x+=(px-x)*(1-Math.exp(-dt/210));y+=(py-y)*(1-Math.exp(-dt/210))}
 const page=Math.round(pos)
 if(page!==lastPage){lastPage=page;document.querySelectorAll('#steps button').forEach((el,i)=>el.classList.toggle('here',page===i));$('.pin').dataset.pg=page}
 if(lastFrame!==pos){lastFrame=pos;document.querySelectorAll('.act').forEach((el,i)=>{let distance=pos-i,k=1-ease((Math.abs(distance)-.095)/.403);el.style.visibility=k<.01?'hidden':'visible';el.style.opacity=k;el.style.pointerEvents=k>.46?'auto':'none';el.style.transform='translateY('+(-distance*(reduce?0:12))+'vh)'})}
 a.clearRect(0,0,W,H);a.save();frame(a,W,H,small,t,x,y,pos,page);a.restore()
 }
 requestAnimationFrame(tick)
}
function series(i){scope=i;month=0;filter=0;location.hash='archive'}
function replay(r){return date(r)+' UTC'}
const wordmark='<svg viewBox="0 0 144 57" fill="currentColor" aria-label="PDQ"><path fill-rule="evenodd" d="M0 2h24q21 0 21 15t-21 16H15v13l7 1v1H0v-1l5-1V4zM15 4v27h6q13 0 13-14T21 4zM44 2h23q27 0 27 23T67 48H44v-1l6-1V4zm16 2v42h6q16 0 16-21T66 4zM119 1a24 24 0 1 0 0 48 24 24 0 1 0 0-48zm0 2q13 0 13 22t-13 22q-13 0-13-22t13-22z"/><path d="M105 45q6-21 22-2 8 10 17 3-10 18-24 4-10-13-15-4"/></svg>'
