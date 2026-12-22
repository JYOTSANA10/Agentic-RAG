const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),express=require('express'),crypto=require('node:crypto'),bcrypt=require('bcryptjs');
const env=process.env,uid=crypto.randomUUID();
if(!env.SENTINEL_DB_URL?.endsWith('/demo-workspace.db')||env.SENTINEL_DEMO!=='true')throw Error('Requires isolated demo-workspace.db');
Object.assign(env,{JWT_SECRET:uid,RESEND_API_KEY:'mock',OTP_FROM:'mock@example.invalid'});
let code;
const orig=global.fetch;
global.fetch=async(url,req)=>{
  if(url==='https://api.resend.com/emails'){code=JSON.parse(req.body).text.match(/\d{6}/)[0];return new Response('{}');}
  if(String(url).startsWith('http://127.0.0.1:'))return orig(url,req);
  throw Error('Unexpected external request');
};
const {prisma}=require('../packages/backend/dist/services/prisma');
const model=require('../packages/backend/dist/services/openai');
model.getChatModel=()=>({invoke:async p=>({content:p.includes('intent classifier')?'it_support':p.includes('SOURCES_USED')?'Open Cisco AnyConnect. [1]\nSOURCES_USED: 1':p.includes('short IT ticket')?'VPN help requested.':'YES'})});
const app=express().use(express.json());
for(const name of ['auth','chat','tickets','audit','ingest','documents'])app.use('/api/'+name,require('../packages/backend/dist/api/'+name)[name+'Router']);
const dist=path.resolve('packages/frontend/dist');
app.use(express.static(dist)).get('*',(_,res)=>res.sendFile(dist+'/index.html'));
const server=app.listen(0,'127.0.0.1');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
(async()=>{
 const out='qa/screens';fs.mkdirSync(out,{recursive:true});
 const pwd=crypto.randomUUID(),email=uid+'@example.invalid',admin='admin-'+email;
 const owner=await prisma.user.create({data:{name:'IT Support',email:admin,passwordHash:await bcrypt.hash(pwd,10),role:'admin'}});
 const {guides}=require('../packages/backend/dist/services/demo');
 const {ingestText,hashContent}=require('../packages/backend/dist/services/ingestion');
 for(const g of guides)if(!await prisma.document.findUnique({where:{contentHash:hashContent(g.text)}}))await ingestText(g.text,g.name,owner.id,Buffer.byteLength(g.text));
 browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1366,height:768}});
 const problems=[];
 page.on('pageerror',e=>problems.push(e.message));
 page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,80))});
 page.on('response',r=>{if(r.status()>=400)problems.push(r.status()+new URL(r.url()).pathname)});
 page.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')problems.push(new URL(r.url()).pathname)});
 await page.route('https://**/*',route=>route.fulfill({contentType:'text/css',body:''}));
 page.setDefaultTimeout(12000);
 const goto=p=>page.goto('http://127.0.0.1:'+server.address().port+p);
 const btn=name=>page.getByRole('button',{name,exact:true}).first();
 const click=name=>btn(name).click();
 const fill=(sel,value)=>page.locator(sel).first().fill(value);
 let count=0;
 async function screen(name){
  console.log(name);
  await sleep(360);
  for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))problems.push(name+' overflow '+width);
    if(width===1366||width===390)await page.screenshot({path:out+'/'+name+'-'+width+'.png',fullPage:name==='home'});
    count++;
  }
  await page.setViewportSize({width:1366,height:768});
 }
 await goto('/');await screen('home');
 await click('Password');await click('Try a sample ticket');await click('Reset');
 await goto('/register');await screen('register');
 await fill('input[name=name]','Case Tester');await fill('input[name=email]',email);await fill('input[name=password]',pwd);
 await click('Send verification code');await page.locator('#otp').waitFor();await screen('verify');await fill('#otp',code);await click('Verify and create account');
 await page.waitForURL('**/chat');await screen('workspace');
 await click('Profile settings');await screen('profile');await goto('/chat');
 await click('Sign Out');await screen('login');await goto('/forgot');await screen('forgot');
 await fill('input[type=email]',email);await click('Send reset code');await btn('Reset password').waitFor();await screen('reset');
 await fill('input[autocomplete=one-time-code]',code);await fill('input[type=password]',pwd);await click('Reset password');await page.waitForURL('**/login?updated=1');
 async function login(account){await goto('/login');await fill('input[type=email]',account);await fill('input[type=password]',pwd);await click('Sign In to Copilot');await page.waitForURL('**/chat');}
 await login(email);await fill('textarea','How do I connect to the VPN?');await page.locator('textarea').press('Enter');
 await page.waitForURL('**/chat/*');await page.reload();await click('Show source 1');await screen('chat');
 await click('Not helpful');await page.getByText('Still need help?',{exact:true}).first().click();
 await click('Review IT ticket');await btn('Create ticket').waitFor();await screen('ticket-review');await click('Cancel');
 await click('Review IT ticket');await click('Create ticket');await page.locator('dialog[open]').waitFor({state:'hidden'});
 await page.reload();await click('My Support Tickets');await page.getByText('Details and activity').first().waitFor();await screen('tickets');
 await page.getByText('Details and activity').first().click();await fill('textarea[aria-label=Comment]','Still blocked');await click('Post comment');await screen('activity');
 await click('Close');await click('Sign Out');await login(admin);await page.getByRole('button',{name:/Admin Console/}).click();await page.getByText('Total questions').waitFor();await screen('overview');
 for(const name of ['Knowledge Base','IT Tickets','Knowledge Gaps','Analytics','Audit Logs']){
   await click(name);await screen(name.replaceAll(' ','-'));
   if(name==='IT Tickets'){
     for(const value of ['in_progress','resolved']){
       await page.locator('form select').nth(1).selectOption(value);
       if(value==='resolved')await fill('form textarea','VPN restored');
       await click('Save changes');await page.getByText('Saved',{exact:true}).first().waitFor();await sleep(300);
     }
   }
 }
 await goto('/chat');await click('Sign Out');await login(email);await click('My Support Tickets');await page.getByText('Details and activity').first().click();await click('Reopen');
 await page.getByText('REOPENED',{exact:true}).last().waitFor();
 console.log(JSON.stringify({count,problems}));
 if(problems.length)process.exitCode=1;
})().catch(e=>{console.log(e.message.slice(0,450));process.exitCode=1}).finally(async()=>{await browser?.close();server.close();await prisma.$disconnect()});
