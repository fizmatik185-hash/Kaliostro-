// Offline isometric landscape baker. The same grid functions drive navigation at runtime.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { bridge, capitalSites, cells, isForest, mapSize, pave, road, sites, tileNoise, water } from '../src/sim/world'
import type { Scene } from '../src/sim/model'

const out='public/land'
const image=await sharp('public/art/terrain.webp').removeAlpha().raw().toBuffer()
const wave=(t:number)=>t*t*(3-2*t)
const clip=(a:number)=>Math.min(1,Math.max(0,a))
const edge=(a:number,b:number,v:number)=>wave(clip((v-a)/(b-a)))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const m=64,ran=new Float32Array(m*m)
for(let j=0;j<m*m;j++)ran[j]=tileNoise(j%m,j>>6,158)
function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),a=(i&63),b=(i+1)&63,c=64*(j&63),d=64*((j+1)&63)
  const s=wave(x-i),t=wave(y-j)
  return mix(mix(ran[a+c],ran[b+c],s),mix(ran[a+d],ran[b+d],s),t)
}
const wrap=(v:number)=>{const k=(Math.floor(v)&1023);return k<512?k:1023-k}
function tex(id:number,x:number,y:number){
  const k=(wrap(x)+(id&1)*512+(wrap(y)+(id>>1)*512)*1024)*3
  return (image[k]*.24+image[k+1]*.6+image[k+2]*.16)
}
const gridSize=128
function mask(scene:Scene,test:(s:Scene,x:number,y:number)=>boolean){
  const a=new Float32Array(gridSize**2)
  for(let j=0;j<gridSize;j++)for(let i=0;i<gridSize;i++)a[i+j*gridSize]=+test(scene,i-32,j-32)
  return a
}
function sample(a:Float32Array,x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),p=i+32+(j+32)*gridSize
  const s=x-i,t=y-j
  if(p<=0||p+gridSize+1>=a.length)return 0
  return mix(mix(a[p],a[p+1],s),mix(a[p+gridSize],a[p+gridSize+1],s),t)
}

type Palette = {light:number[];shade:number[];dirt:number[];sea:number[];grove:number[];snow:number}
const palettes:Palette[]=[
  {light:[179,197,92],shade:[91,143,64],dirt:[209,174,116],grove:[56,104,63],sea:[47,137,147],snow:0},
  {light:[164,185,79],shade:[79,128,51],dirt:[215,169,107],grove:[52,90,56],sea:[35,135,145],snow:0},
  {light:[211,173,82],shade:[157,133,55],dirt:[202,152,94],grove:[109,87,41],sea:[54,121,137],snow:0},
  {light:[243,244,239],shade:[186,207,218],dirt:[168,151,133],grove:[160,183,199],sea:[77,132,156],snow:1},
  {light:[238,197,121],shade:[188,152,76],dirt:[228,179,108],grove:[99,129,62],sea:[41,154,154],snow:0},
]
async function paint(scene:Scene,q:number,name:string){
  const n=mapSize(scene),size=n+4,w=size*84,h=w/2
  const data=Buffer.alloc(w*h*3)
  const cols=palettes[q]
  const waterGrid=mask(scene,water),roadGrid=mask(scene,(s,x,y)=>road(s,x,y)&&!bridge(s,x,y))
  const squares=mask(scene,pave),forest=mask(scene,isForest)
  const built=mask(scene,()=>false)
  for(const b of (scene==='capital'?capitalSites:sites(scene)))for(const k of cells(b))built[k.x+32+(k.y+32)*gridSize]=b.art==='tent'||b.art==='ruins'?.35:1
  const rgb=[0,0,0]
  const snow=cols.snow
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=(i-w*.5)/84,b=(j-h*.5)/42+(n-1)/2,x=b+a,y=b-a,k=3*(i+w*j)
    const surf=(Math.abs(x-n*.5)>n*.51||Math.abs(y-n*.5)>n*.51)
    const outer=edge(.44,.5,Math.max(Math.abs(i/w-.5),Math.abs(j/h-.5)))
    const fn=noise(x*4.5,y*4.5)-.5
    const micro=noise(x*17,y*17)-.5
    const big=noise(x*.59,y*.59)-.5
    const dither=fn*.21+micro*.08
    const xx=x+(noise(x*1.8+9,y*1.7)-.5)*.31
    const yy=y+(noise(x*2.1,y*1.5+8)-.5)*.31
    const shore=surf?1:sample(waterGrid,xx,yy)+dither*.55
    const sea=edge(.455,.51,shore)
    const grass=tex(0,i*1.38,j*2.12)-96
    if(sea<1){
      const trees=sample(forest,x,y)*.52
      const path=sample(roadGrid,xx,yy)+dither+big*.12+grass*.0011
      const block=sample(built,x,y)
      const ind=scene==='capital'?edge(28.2,32,x+big)*edge(7,11,y)*edge(25,21,y):0
      const city=edge(.22,.85,sample(squares,x,y)+dither+big*.2+fn*.12)
      const center=Math.max(city,block*.88)
      const light=clip(.44+big*.79+noise(x*.19+2,y*.22)*.24+fn*.16+micro*.14)
      const baseGrain=grass*(snow?.32:.74)+micro*10+fn*8
      const gravel=tex(2,x*120,y*120)-168
      const stone=tex(1,(x+6)*153,(y+7)*153)-181
      const street=edge(.18,.61,path)*(1-snow*.33)
      const sand=edge(.18,.46,shore)
      const track=clip(Math.max(street,sand,ind*(.35+big*.19+fn*.09)))
      const plaza=edge(.14,.63,center+street*.24+(city>0?fn*.11:0))*(1-snow*.28)
      const margin=edge(.16,.46,shore)
      for(let c=0;c<3;c++){
        const vegetation=mix(mix(cols.shade[c],cols.light[c],light),cols.grove[c],trees)+baseGrain
        const soil=cols.dirt[c]+gravel*.81+big*18+fn*8
        const rock=[188,169,144][c]+stone*.82+big*12+fn*6+micro*5+street*12
        let v=mix(vegetation,soil,track)
        v=mix(v,rock,plaza)
        v*=1-.22*margin-.12*block-.13*trees
        if(shore>.34)v*=.93
        if(shore>.39)v*=.85
        rgb[c]=v
      }
    }
    if(sea>0){
      const pattern=tex(3,i*1.18,j*1.56)-122
      const deep=clip((Math.abs(x-(n-1)/2)+Math.abs(y-(n-1)/2)-n*.45)/10)
      const reef=1-edge(.51,.99,shore)
      const foam=(1-edge(.50,.58,shore))*.84+edge(.60,.66,shore)*(1-edge(.66,.695,shore))*.35
      const shimmer=fn*5+micro*2+(noise(x*1.2+6,y*1.1)-.5)*6+big*14
      for(let c=0;c<3;c++){
        let v=cols.sea[c]+pattern*.51+shimmer+reef*[44,39,22][c]-deep*[16,46,40][c]
        v=mix(v,[215,251,232][c],foam)
        v=mix(v,[31,84,97][c],outer)
        rgb[c]=mix(rgb[c],v,sea)
      }
    }
    for(let c=0;c<3;c++)data[k+c]=Math.max(0,Math.min(255,rgb[c]))
  }
  const file=await sharp(data,{raw:{width:w,height:h,channels:3}}).webp({quality:76,effort:5}).toFile(out+'/'+name+'.webp')
  console.log(name,w,h,file.size)
}
await mkdir(out,{recursive:true})
for(let q=0;q<4;q++)await paint('capital',q,'capital-'+q)
for(const id of ['north','east','coast'] as const)await paint(id,id==='north'?3:id==='east'?4:1,id)
