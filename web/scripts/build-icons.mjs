// Regenerate PDQ's browser and launcher assets with node scripts/build-icons.mjs.
import sharp from 'sharp'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const app=join(root,'src/app'), pub=join(root,'public'), dir=join(pub,'icons')
await mkdir(dir,{recursive:true})
const ink='#1b1917',paper='#fff8ec',orange='#ff741c'
// Optical redraw of the Q in PDQ-Core. The open counter and detached point survive at 16px.
const q='M30 8C44 8 53 17 53 30Q53 39 47 45L40 40Q42 36 42 30C42 18 38 12 30 12S18 19 18 30Q18 43 25 47C27 40 32 39 38 42L46 47L44 52C37 51 33 45 30 46Q27 47 28 52C15 51 7 43 7 30C7 17 16 8 30 8Z'
function svg(mode='tab'){
 const mask=mode==='mono',safe=mode==='safe'
 return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
${mask?'':`<rect width="64" height="64" rx="${mode==='tab'?13:0}" fill="${ink}"/>`}
<g transform="translate(32 32) scale(${safe?.82:mode==='apple'?1.04:1}) translate(-32 -32)">
<path fill="${mask?'#000':paper}" d="${q}"/>
<circle cx="53" cy="51" r="5.4" fill="${mask?'#000':orange}"/>
</g></svg>\n`)
}
const raster=(size,mode='tab')=>sharp(svg(mode),{density:1152}).resize(size,size).png().toBuffer()
await writeFile(join(app,'icon.svg'),svg())
await writeFile(join(dir,'pdq.svg'),svg())
await writeFile(join(dir,'pinned.svg'),svg('mono'))
const sizes=[16,32,48,64,128,256],header=Buffer.alloc(6+16*sizes.length)
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
let offset=header.length
const images=[]
for(const [i,size] of sizes.entries()){
 const png=await raster(size),p=6+i*16
 header[p]=header[p+1]=size%256
 header.writeUInt16LE(1,p+4);header.writeUInt16LE(32,p+6)
 header.writeUInt32LE(png.length,p+8);header.writeUInt32LE(offset,p+12)
 images.push(png);offset+=png.length
 if(size<=48)await writeFile(join(dir,'tab-'+size+'.png'),png)
}
await writeFile(join(app,'favicon.ico'),Buffer.concat([header,...images]))
for(const size of [152,167,180]){
 const png=await raster(size,'apple')
 await writeFile(join(dir,'apple-'+size+'.png'),png)
 if(size===180)await writeFile(join(app,'apple-icon.png'),png)
}
const icons=[]
for(const [purpose,mode] of [['any','tab'],['maskable','safe'],['monochrome','mono']]){
 for(const size of [192,512]){
 const name=purpose+'-'+size+'.png'
 await writeFile(join(dir,name),await raster(size,mode))
 icons.push({src:'/icons/'+name,sizes:size+'x'+size,type:'image/png',purpose})
 }
}
await writeFile(join(dir,'tile-150.png'),await raster(150,'safe'))
await writeFile(join(pub,'browserconfig.xml'),`<?xml version="1.0" encoding="utf-8"?>
<browserconfig><msapplication><tile><square150x150logo src="/icons/tile-150.png"/><TileColor>${ink}</TileColor></tile></msapplication></browserconfig>\n`)
await writeFile(join(pub,'site.webmanifest'),JSON.stringify({name:'PDQ · Neural Bitcoin Forecasts',short_name:'PDQ',id:'/',start_url:'/',scope:'/',display:'standalone',background_color:ink,theme_color:ink,icons},null,2)+'\n')
