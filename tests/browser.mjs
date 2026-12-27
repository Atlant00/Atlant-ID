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
     await page.addInitScript(()=>{
       window.splashSeen=false
       new MutationObserver(records=>{
         for(const record of records)for(const n of record.addedNodes){
           if(n.nodeType===1&&n.matches('.atl-splash'))window.splashSeen=true
         }
       }).observe(document,{childList:true,subtree:true})
       Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}})
     })
     await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({
       contentType:'text/javascript',
       body:`
         const testSession={user:{id:"local-test",email:"demo@example.invalid",user_metadata:{username:"test-handle"}}};
         window.lookups=[];
         window.supabase={createClient:()=>({
           from(table){
             if(table!=="atlant_numbers")throw Error("unexpected table")
             return {select(column){
               if(column!=="number")throw Error("unexpected selection")
               return {eq(field,id){
                 if(field!=="user_id")throw Error("missing user filter")
                 return {maybeSingle:async()=>{
                   window.lookups.push(id)
                   if(id==="slow")await new Promise(resolve=>{window.finishLookup=resolve})
                   return {data:{number:id==="local-test"?1:id==="slow"?99:2},error:null}
                 }}
               }}
             }}
           },
           auth:{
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
     assert.equal(await page.evaluate(()=>window.splashSeen),false)
     await page.waitForFunction(()=>document.querySelector('[data-account-number]')?.textContent==='ID:000001')
     assert.deepEqual(await page.evaluate(async()=>{
       const api=await import('./index.js')
       return [api.formatAtlantId(testSession.user),api.formatAtlantId(null),...[0,12,1000000].map(api.numberLabel)]
     }),['ID:000001','','','ID:000012','ID:1000000'])
     await page.locator('.atl-nav-item[data-id="profile"]').focus()
     await page.keyboard.press('Enter')
     assert.equal(await page.textContent('.atl-page-title'),'Профиль')
     assert.equal(await page.textContent('[data-account-number]'),'ID:000001')
     await page.click('[aria-label="Скопировать ATLANT ID"]')
     assert.equal(await page.evaluate(()=>window.copied),'ID:000001')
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
     assert.deepEqual(await page.evaluate(()=>window.lookups),['local-test'])
     await page.evaluate(()=>window.emitSession('SIGNED_IN',{user:{id:'slow'}}))
     await page.waitForFunction(()=>!!window.finishLookup)
     await page.evaluate(()=>window.emitSession('SIGNED_IN',{user:{id:'second'}}))
     await page.waitForFunction(()=>document.querySelector('[data-account-number]')?.textContent==='ID:000002')
     await page.evaluate(()=>window.finishLookup())
     await page.click('.atl-nav-item[data-id="profile"]')
     assert.equal(await page.textContent('[data-account-number]'),'ID:000002')
     assert.equal(await page.evaluate(()=>localStorage.getItem('atlant:registration:slow')),null)
     await page.evaluate(()=>window.emitSession('SIGNED_OUT',null))
     await page.waitForSelector('.atl-auth-screen')
     assert.equal(await page.locator('.atl-nav-dock').count(),0)
     console.log('ATLANT_TIMING',engine.name(),JSON.stringify(ms))
     assert.deepEqual(errors,[])
   }finally{await browser.close()}
 }
}finally{server.close()}
