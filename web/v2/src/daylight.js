// Ink plates follow the same seven branch transforms as the night scene.
// Draw once per canvas and keep only the occupied part of each limb.
function inkNetwork(branches,point){
 const random=randgen(4831),jitter=()=>random()-.5
 const carbon='#252120',carmine='#df3910',orange='#ff6519'
 function split(ctx,x,y,angle,length,width,depth,color){
  let turn=angle
  for(let n=0;n<10;n++){
   turn+=jitter()*.65+(angle-turn)*.1
   const a=x,b=y
   x+=cos(turn)*length*.1;y+=sin(turn)*length*.1
   path(ctx,[[a,b],[x,y]],color,width*(1-n*.062))
   if(random()<.21)circle(ctx,x,y,random()*.95,color)
   if(depth&&(n===4||n===8))split(ctx,x,y,turn+(n===4?1:-1)*(.3+random()),length*(.39+.32*random()),width*.65,depth-1,color)
  }
  if(depth)split(ctx,x,y,turn+jitter(),length*.67,width*.67,depth-1,color)
 }
 return branches.map((br,i)=>{
  const [endX,endY]=point(br,1),pad=180
  const w=Math.ceil(Math.abs(endX)+2*pad),h=Math.ceil(Math.abs(endY)+2*pad)
  const ctx=surface(2*w,2*h)
  Object.assign(ctx,{X:Math.min(0,endX)-pad,Y:Math.min(0,endY)-pad,w,h})
  ctx.scale(2,2);ctx.translate(-ctx.X,-ctx.Y);ctx.lineCap='round'
  for(let j=0;j<47;j++){
   const drift=jitter()*1.6,phase=random()*tau,pts=[]
   for(let k=0;k<=86;k++){
    const u=k/86,[x,y]=point(br,u,drift,phase)
    const xx=x+jitter()*(3+7*u),yy=y+jitter()*(3+7*u)
    pts.push([xx,yy])
    if(random()<.07)circle(ctx,xx+jitter()*22,yy+jitter()*22,random()*1.5,carbon+'8c')
   }
   path(ctx,pts,j%6?carbon+'9a':carmine+'df',.36+random()*.62)
   if(j%3===0)split(ctx,...pts[12+Math.floor(random()*60)],br[0]+jitter()*3.4,35+random()*53,1,3,carbon+'94')
  }
  for(let j=0;j<19;j++)split(ctx,endX,endY,tau*j/19,24+random()*52,1.45,4,j%4?carbon+'b0':carmine+'cd')
  for(let j=0;j<1700;j++){
   const t=random()*tau,r=random()**2*109
   circle(ctx,endX+cos(t)*r,endY+sin(t)*r,random()**3*1.85+.14,j%3?carbon+'ad':orange+'ca')
  }
  circle(ctx,endX,endY,8+i%4,orange)
  circle(ctx,endX,endY,3,carbon)
  return ctx
 })
}
function inkCore(a,t,heat){
 const rad=38+heat*6
 for(let j=0;j<48;j++){
  const r=rad*(.78+.39*sin(j*2+t*.86))
  a.beginPath();a.ellipse(0,0,r*1.24,r*.67,j*.22+t*.14,0,tau)
  a.strokeStyle=j%4?'#ed420eb0':'#27181499';a.lineWidth=1.25;a.stroke()
 }
 circle(a,0,0,rad*.7,'#f74810')
 circle(a,0,0,rad*.35,'#ff8d35')
 circle(a,0,0,7,'#fffaf2')
}
