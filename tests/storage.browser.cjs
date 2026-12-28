const assert=require('node:assert/strict'),fs=require('node:fs'),{resolve}=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const html=fs.readFileSync(resolve(__dirname,'../index.html'),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [390,1280]){
   const ctx=await browser.newContext({viewport:{width,height:900}});
   await ctx.addInitScript(()=>{for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw new DOMException('Storage blocked','SecurityError')}})});
   const room={host:'test-user',status:'lobby',round:0,size:1,seconds:90,players:{'test-user':{name:'guest'}}};
   const src={
    'firebase-app.js':'export const initializeApp=()=>({});',
    'firebase-auth.js':"export const getAuth=()=>({}),signInAnonymously=async()=>({}),onAuthStateChanged=(a,f)=>queueMicrotask(()=>f({uid:'test-user'}));",
    'firebase-database.js':"let state="+JSON.stringify(room)+";const snap=x=>({exists:()=>!!x,val:()=>x});export const getDatabase=()=>({}),ref=(d,p)=>p,get=async p=>snap(p.endsWith('ABCDEF')?state:null),set=async(p,x)=>{state=x},onValue=(p,fn)=>{queueMicrotask(()=>fn(snap(state)));return ()=>{}},update=async()=>{},runTransaction=async()=>{},remove=async()=>{},onDisconnect=()=>({});"
   };
   await ctx.route('**/*',route=>{const url=route.request().url();if(url.startsWith('http://scribble.test/'))return route.fulfill({body:html,contentType:'text/html'});const name=url.split('/').at(-1);if(src[name])return route.fulfill({body:src[name],contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});return route.abort()});
   const page=await ctx.newPage();
   await page.goto('http://scribble.test/?room=ABCDEF&keep=1');
   await page.locator('#lobby').waitFor({state:'visible'});assert.equal(await page.locator('#roomcode').textContent(),'ABCDEF');
   await page.locator('#leave').click();assert.equal(new URL(page.url()).searchParams.get('room'),null);assert.equal(new URL(page.url()).searchParams.get('keep'),'1');
   await page.reload();await page.locator('#welcome').waitFor({state:'visible'});
   await page.locator('#nick').fill('test');await page.locator('#create').click();await page.locator('#lobby').waitFor({state:'visible'});
   assert.match(await page.locator('#people').textContent(),/test/);
   console.log('PASS '+width+'px: blocked storage, invite join, leave, no automatic rejoin, create (mock Firebase)');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
