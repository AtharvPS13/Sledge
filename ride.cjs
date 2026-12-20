const fs=require('fs'),http=require('http'),{chromium}=require(require.resolve('playwright',{paths:[process.cwd()]}))
const tilt=process.env.TILT==='1'
const [,,w,job='film',lane='roof',rider='0']=process.argv,width=+w,height=width<600?844:900
const dir=(process.env.OUT || 'test-results/ride-')+job+width+lane+rider
fs.mkdirSync(dir,{recursive:true})
const root=(process.env.SITE || 'dist/release/site')+'/'
const server=http.createServer((req,res)=>{
 const file=req.url==='/cold'?'404.html':req.url.slice(1)
 if(!['404.html','lost.js','lost.css'].includes(file)||!fs.existsSync(root+file)){res.writeHead(404);res.end();return}
 res.writeHead(file==='404.html'?404:200,{'content-type':file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'font/woff2','cache-control':'no-store','referrer-policy':'no-referrer'})
 res.end(fs.readFileSync(root+file))
}).listen(0,'127.0.0.1')
;(async()=>{
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 const ctx=await b.newContext({viewport:{width,height},hasTouch:width<600,...(job==='film'||job==='final'?{recordVideo:{dir,size:{width,height}}}:{})})
 if(job==='final')await ctx.addInitScript(()=>{window.captureAudio=true})
 const p=await ctx.newPage()
 const client=await ctx.newCDPSession(p)
 p.on('pageerror',e=>console.log('ERROR',e))
 p.on('console',m=>{if(m.type()!=='warning')console.log(m.text().slice(0,150))})
 const calls=[]
 p.on('request',r=>calls.push(r.url()))
 await p.addInitScript(({lane,tilt})=>{
  if(tilt)DeviceOrientationEvent.requestPermission=async()=> "granted"
  const rand=Math.random
  Math.random=()=>{Math.random=rand;return 24/4294967296}
  if(window.captureAudio){
    const orig=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination && !window.track){
        const sink=this.context.createMediaStreamDestination()
        orig.call(this,sink)
        const recorder=window.track=new MediaRecorder(sink.stream)
        const frames=[]
        recorder.ondataavailable=e=>frames.push(e.data)
        window.soundtrack=new Promise(resolve=>recorder.onstop=async()=>{
          const data=new Uint8Array(await new Blob(frames).arrayBuffer())
          let result=''
          for(let i=0;i<data.length;i+=4096)result+=String.fromCharCode(...data.subarray(i,i+4096))
          resolve(btoa(result))
        })
        recorder.start()
      }
      return orig.call(this,dest,...args)
    }
  }
  const raf=window.requestAnimationFrame.bind(window)
  let prior, lastButton='', previous=0, integral=0
  window.times=[]
  const key=(k,type='keydown')=>document.activeElement.dispatchEvent(new KeyboardEvent(type,{key:k,bubbles:true,cancelable:true}))
  window.requestAnimationFrame=callback=>raf(t=>{
   const text=document.querySelector('.metres')?.textContent
   if(text) {
    const d=parseInt(text)
    const ms = prior ? t-prior : 0
    if(ms>0)times.push([d,ms])
    prior=t
    const line=d<7?0:d<38?-.86:d<100?1.74:d<159?-1.55:d<(tilt?222:245)?(lane==='low'?-1.25:3.22):d<269?-1:d<315?1.06:d<375?-1.55:-.55
    const delta=line-integral
    const steer=Math.abs(delta)<.10?'':delta>0?'d':'a'
    const value=steer==='d'?1:steer==='a'?-1:0
    if(tilt) {
      const send=gamma=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:5,gamma}))
      if(!ms) send(0)
      send(value*18)
    } else if(lastButton!==steer) {
      if(lastButton) key(lastButton,'keyup')
      if(steer) key(steer)
      lastButton=steer
    }
    integral+=value*6.1*ms/1000
    for(const n of [tilt?17:21,50,72,93,113,129,153,181,219,228,275,293,329,346,tilt?362:366,394]){
      if(previous<n&&d>=n&&!(lane==='miss'&&n===181)&&!([228].includes(n)&&lane==='roof'))key('ArrowUp')
    }
    if(lane!=='low'){
     if(previous<169&&d>=169)key('b')
     if(previous<178&&d>=178&&lane==='roof')key('ArrowUp')
     const exit=tilt?225:245; if(previous<exit&&d>=exit)key('ArrowUp')
     if(previous<375&&d>=375)key('b')
    }
    if(previous!==d&&d%10===0)console.log(d+' '+document.querySelector('.cue').innerText)
    previous=d
   }
   callback(t)
  })
 },{lane,tilt})
 await p.goto('http://127.0.0.1:'+server.address().port+'/cold')
 await p.waitForTimeout(250)
 const snap=name=>p.screenshot({path:dir+'/'+name+'.png'})
 const resources=await p.evaluate(()=>[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].map(r=>[new URL(r.name).pathname,r.transferSize,r.encodedBodySize]))
 console.log(b.version(),resources)
 await snap('idle')
 if(job==='base')fs.writeFileSync(dir+'/data.json',JSON.stringify({resources}))
 if(job!=='base'){
  const count=calls.length
  await p.locator('[data-alpine-launch]').click()
  for(let i=0;i<+rider;i++)await p.locator('[data-do=next]').click()
  if(tilt)await p.locator('[data-do=tilt]').tap()
  if(process.env.HD)await p.locator('[data-do=hd]').click()
  await p.waitForTimeout(950)
  await snap('board')
  const gpu=await p.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl');return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
  console.log({gpu})
  await p.locator('[data-do=start]').click()
  if(process.env.WIDE)await p.keyboard.press('c')
  if(width<600&&job==='perf')await client.send('Emulation.setCPUThrottlingRate',{rate:4})
  if(job==='film'||job==='final')for(const d of [7,16,21,23,25,63,75,104,113,126,138,172,182,186,189,190,197,202,212,219,222,225,234,249,265,285,296,306,318,335,360,367,382,398]){
   await p.waitForFunction(d=>parseInt(document.querySelector('.metres')?.innerText)>=d||document.querySelector('.ticket'),d,{timeout:25000})
   await snap('at'+d)
  }
  await p.locator('.ticket').waitFor({timeout:95000})
  if(job==='final'){
   const audio=await p.evaluate(()=>{window.track.stop();return window.soundtrack})
   fs.writeFileSync(dir+'/audio.webm',Buffer.from(audio,'base64'))
  }
  await p.waitForTimeout(650)
  await snap('ticket')
  console.log(await p.locator('.ticket').innerText(),calls.slice(count))
  const times=await p.evaluate(()=>window.times)
  let result={gpu,resources,times,extra:calls.slice(count)}
  for(const [a,b] of [[0,404],[1,100],[100,155],[155,266],[266,336],[336,404]]){
   let ms=times.filter(t=>t[0]>=a&&t[0]<b).map(t=>t[1]).sort((x,y)=>x-y)
   const stats={n:ms.length,p50:ms[Math.floor(ms.length*.5)],p95:ms[Math.floor(ms.length*.95)],fps:ms.length*1000/ms.reduce((a,b)=>a+b,0)}
   result[a]=stats
   console.log(a,stats)
  }
  fs.writeFileSync(dir+'/data.json',JSON.stringify(result))
  if((job==='film'||job==='final')&&await p.locator('[data-do=watch]').count()){
   await p.locator('[data-do=watch]').click()
   await p.waitForTimeout(2800)
   await snap('replay')
   await p.locator('[data-do=skip]').click()
   await p.locator('[data-do=start]').click()
   await p.waitForTimeout(2400)
   await snap('retry')
  }
 }
 await ctx.close()
 await b.close()
 server.close()
})().catch(e=>{console.error(e);process.exit(1)})
