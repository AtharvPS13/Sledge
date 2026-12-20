const { chromium } = require(require.resolve('playwright', { paths: [process.cwd()] }))
const assert=require('node:assert/strict'), fs=require('fs')
const out=process.env.OUT||'test-results/turntable'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 for(const [width,height] of [[390,844],[1440,900]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width===390})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)
   assert.ok(['404.html','lost.css','lost.js'].includes(file))
   return route.fulfill({status:file==='404.html'?404:200,path:'dist/release/site/'+file})
  })
  await p.goto('https://ride.test/404.html')
  await p.locator('[data-alpine-launch]').click()
  const btn=id=>p.locator('[data-do='+id+']')
  const shot=(r,key)=>p.screenshot({path:out+'/'+width+'-'+r+key+'.png'})
  const cdp=await p.context().newCDPSession(p)
  const x=Math.round(width*(width>800?.60:.5)),y=Math.round(height*.45)
  const touch=(type,xx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:xx?[{x:xx,y,id:1}]:[]})
  for(const r of ['Santa','Workshop elf','Reindeer']){
   if(r!=='Santa')await btn('next').click()
   assert.equal(await p.locator('.choice strong').textContent(),r)
   await p.waitForTimeout(440)
   await shot(r,'-face')
   if(width<800) {
     await touch('touchStart',x)
     for(let i=1;i<=8;i++)await touch('touchMove',x+20*i)
     await touch('touchEnd')
   } else {
     await p.mouse.move(x,y)
     await p.mouse.down()
     await p.mouse.move(x+175,y,{steps:12})
     await p.mouse.up()
   }
   await p.waitForTimeout(370)
   await shot(r,'-back')
   await btn('rotate').press('Enter')
   await btn('rotate').press('Enter')
   await p.waitForTimeout(380)
  }
  await btn('exit').click()
  assert.deepEqual(errors,[])
  await p.close()
 }
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
