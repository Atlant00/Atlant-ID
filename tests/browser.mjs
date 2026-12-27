import {chromium,webkit} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'

const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png'}
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'
    if(!/^[a-z0-9._-]+$/i.test(path))throw Error()
    const bytes=await readFile(path)
    res.writeHead(200,{'content-type':mime[path.split('.').pop()]||'application/octet-stream'})
    res.end(bytes)
  }catch{res.writeHead(404);res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port+'/'
try{
 for(const engine of [chromium,webkit]){
   const browser=await engine.launch()
   try{
     const page=await browser.newPage({viewport:{width:393,height:852},locale:'ru-RU',timezoneId:'Europe/Moscow'})
     page.setDefaultTimeout(10000)
     const errors=[]
     page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
     // Keep the test local. No credentials, account changes or requests to Supabase.
     await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({
       contentType:'text/javascript',
       body:`
         const testSession={user:{id:"local-test",email:"demo@example.invalid",user_metadata:{}}};
         window.supabase={createClient:()=>({auth:{
           getSession:async()=>({data:{session:testSession}}),
           onAuthStateChange:fn=>{
             window.emitSession=fn;
             return {data:{subscription:{unsubscribe(){}}}};
           }
         }})};
       `
     }))
     await page.route('https://*.supabase.co/**',route=>route.abort())
     await page.goto(url)
     await page.waitForSelector('.atl-nav-item')
     assert.equal(await page.locator('.atl-nav-dock').count(),1)
     assert.equal(await page.locator('.atl-page-header atlant-streak').count(),1)
     await page.locator('.atl-nav-item[data-id="profile"]').focus()
     await page.keyboard.press('Enter')
     assert.equal(await page.textContent('.atl-page-title'),'Профиль')
     await page.evaluate(()=>window.emitSession('TOKEN_REFRESHED',testSession))
     assert.equal(await page.textContent('.atl-page-title'),'Профиль')
     const ms=await page.evaluate(async()=>{
       const js=[],layout=[]
       const tabs=[...document.querySelectorAll('.atl-nav-item')]
       document.body.getBoundingClientRect()
       for(let i=0;i<60;i++){
         await new Promise(resolve=>requestAnimationFrame(resolve))
         const b=tabs[(i+1)%tabs.length],t=performance.now()
         b.click()
         if(b.getAttribute('aria-current')!=='page')throw Error('Inactive tab')
         js.push(performance.now()-t)
         document.body.getBoundingClientRect()
         layout.push(performance.now()-t)
       }
       const stats=values=>{
         const ordered=values.slice().sort((a,b)=>a-b)
         return {p95:ordered[Math.ceil(.95*ordered.length)-1],max:ordered.at(-1),over10:values.filter(x=>x>10).length,n:values.length}
       }
       return {js:stats(js),throughLayout:stats(layout)}
     })
     await page.evaluate(()=>window.emitSession('SIGNED_OUT',null))
     await page.waitForSelector('.atl-auth-screen')
     assert.equal(await page.locator('.atl-nav-dock').count(),0)
     console.log('ATLANT_TIMING',engine.name(),JSON.stringify(ms))
     assert.deepEqual(errors,[])
   }finally{await browser.close()}
 }
}finally{server.close()}
