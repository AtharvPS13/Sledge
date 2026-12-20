const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]}))
const fs=require('fs')
;(async()=>{
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 const p=await b.newPage({viewport:{width:390,height:844}})
 p.on('pageerror',e=>console.log(e.message))
 await p.setContent('<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>')
 const code=fs.readFileSync('apps/web/site/lost.mjs','utf8').replaceAll('export function','function').split('// Soundscape')[0]
 const out=process.env.OUT||'test-results/angles'
 fs.mkdirSync(out,{recursive:true})
 await p.addScriptTag({content:code.replace(/PI - 0.48 .*sin\(t \* 1.2\)/,'window.angle').replace('const night = clamp','const night = window.dark || clamp').replace('const engineZ = menu ? 3','const engineZ = menu ? 80')+';window.draw=renderer(document.querySelector("canvas"), {hd:false,turn:0}).draw'})
 for(let r=0;r<3;r++)for(let a=0;a<8;a++)for(let n=0;n<2;n++){
  await p.evaluate(([r,a,n])=>{window.angle=a*Math.PI/4;window.dark=n;draw(race(24,r),true,.016)},[r,a,n])
  await p.screenshot({path:out+'/'+n+r+a+'.png',clip:{x:34,y:178,width:322,height:427}})
 }
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
