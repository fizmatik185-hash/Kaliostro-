import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { site } from './server.mjs'
import assert from 'node:assert/strict'

const target=await site()
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const sizes=[[320,480],[320,568],[360,640],[375,667],[390,844],[430,932],[540,720],[768,1024],[820,1180],[568,320],[600,390],[640,360],[667,375],[720,430],[812,375],[844,390],[932,430],[1024,768],[1180,820],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440]]
await mkdir('reports',{recursive:true})
const issues=[]
const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
await page.addInitScript(()=>localStorage.setItem('kaliostro.preferences.1',JSON.stringify({sound:false,quality:'low',motion:false})))
page.on('pageerror',err=>issues.push(err.message))
const click=async action=>page.locator('button[data-do="'+action+'"]:visible:not([inert] *)').first().click()
const visit=async(name,selectors,sweep=sizes)=>{
 for(const [width,height] of sweep){
  await page.setViewportSize({width,height})
  const flub=await page.evaluate(async list=>{
   await document.fonts.ready
   await new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)))
   const faults=[]
   const items=list.map(selector=>[selector,document.querySelector(selector)?.getBoundingClientRect()]).filter(([,r])=>r&&r.width>1)
   for(const [i,[name,r]] of items.entries()){
    if(r.x<-1||r.y<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)faults.push([name,'outside',...[r.x,r.y,r.right,r.bottom].map(Math.round)])
    for(const [other,t] of items.slice(i+1)){
     const w=Math.min(t.right,r.right)-Math.max(t.x,r.x)
     const h=Math.min(t.bottom,r.bottom)-Math.max(t.y,r.y)
     if(w>1&&h>1)faults.push([name,other,'overlap',Math.round(w),Math.round(h)])
    }
   }
   return faults
  },selectors)
  if(flub.length){
    issues.push({name,width,height,flub})
    await page.screenshot({path:'reports/layout-'+name+'-'+width+'-'+height+'.jpg'})
  }
 }
}
try{
 await page.goto(target.url)
 const menu=['.identity','.main-menu','.title-actions','.title-foot']
 await page.waitForSelector('.title-main')
 await visit('title',menu)
 await click('new')
 await visit('choice',['.create-head','.select-royal','.name-box','.preamble','.choose-difficulty','.create-inner>.noble'])
 await page.fill('#ruler-name','Александра Розенгольд')
 await click('start')
 await page.waitForSelector('.hud')
 await visit('hud',['.royal-hud','.hud-wealth','.hud-time','.mission','.map-tools','.location','.dock','.advance'])
 await click('build')
 await click('place:coal')
 await visit('build',['.royal-hud','.hud-wealth','.hud-time','.map-tools','.location','.construction-bar'])
 await click('cancel')
 await click('pause')
 await click('leave')
 await visit('resume',menu)
 console.log(sizes.length+' viewport sizes, '+(sizes.length*5)+' layout checks, '+issues.length+' issues')
 if(issues.length)console.log(JSON.stringify(issues))
 assert.equal(issues.length,0)
}finally{await browser.close();target.close()}
