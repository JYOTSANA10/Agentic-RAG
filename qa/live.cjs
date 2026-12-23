// Run only against an isolated demo DB containing the fictional Northstar guides.
const fs=require('node:fs'),path=require('node:path'),express=require('express'),jwt=require('jsonwebtoken');
const env=process.env;
if(env.SENTINEL_DEMO!=='true'||!env.SENTINEL_DB_URL?.endsWith('/demo-eval.db')) throw Error('Select a disposable demo-eval.db');
const keys=require('dotenv').parse(fs.readFileSync(path.resolve(__dirname,'../packages/backend/.env')));
for(const k of ['GROQ_API_KEY','GROQ_MODEL','TAVILY_API_KEY']) env[k] ||=keys[k];
env.JWT_SECRET=require('node:crypto').randomUUID();
// Pace entire cases outside the measured workflow. Never replay a failed turn
// in its conversation, since that would change the history for follow-ups.
let nextCase=0, remainingRequests;
const send=global.fetch;
global.fetch=async (url,options)=>{
 const response=await send(url,options);
 if(String(url).startsWith('https://api.groq.com/')){
  const headers=response.headers;
  remainingRequests=headers.get('x-ratelimit-remaining-requests');
  const remaining=headers.get('x-ratelimit-remaining-tokens');
  const limit=Number(headers.get('x-ratelimit-limit-tokens'));
  if(remaining!==null && limit>0){
   const deficit=Math.min(4500,limit)-Number(remaining);
   if(deficit>0)nextCase=Math.max(nextCase,Date.now()+Math.ceil(60000*deficit/limit));
  }
  if(response.status===429){
   const seconds=Number(headers.get('retry-after'));
   nextCase=Math.max(nextCase,Date.now()+1000*(seconds>0?seconds+1:60));
  }
 }
 return response;
};
const {prisma}=require('../packages/backend/dist/services/prisma');
const {chatRouter}=require('../packages/backend/dist/api/chat');
const {guides}=require('../packages/backend/dist/services/demo');
const {ingestText,hashContent}=require('../packages/backend/dist/services/ingestion');
const focus=process.argv.includes('--followups');
const cohorts=process.argv.includes('--cohorts');
const primary=env.GROQ_MODEL || 'qwen/qwen3.8-27b';
const retry=process.argv.includes('--recheck-qwen');
if(retry && (focus || cohorts))throw Error('Run the Qwen recheck separately');
// Include the original conversation prefixes for throttled cases 9 and 16.
const selection=retry?[5,6,7,8,9,13,14,16,18]:focus?[5,6,7,16]:null;
const cases=require('./cases.json').filter(c=>!selection||selection.includes(c.id));
const report=retry?'recheck-qwen.json':focus?'followups.json':'results.json';
const server=express().use(express.json()).use('/chat',chatRouter).listen(0,'127.0.0.1');
(async()=>{
 const user=await prisma.user.create({data:{name:'Evaluator',email:env.JWT_SECRET+'@example.invalid',passwordHash:'unused'}});
 for(const g of guides)if(!await prisma.document.findUnique({where:{contentHash:hashContent(g.text)}}))await ingestText(g.text,g.name,user.id,Buffer.byteLength(g.text));
 if(await prisma.document.count()!==guides.length)throw Error('Unexpected corpus');
 const token=jwt.sign({userId:user.id},env.JWT_SECRET);
 const ids={};
 for(const c of cases){
  // Keep every linked conversation on the configured model. Select the
  // independent cohorts before scoring, never based on the answers.
  env.GROQ_MODEL=!cohorts||c.id<=18?primary:c.id<=31?'openai/gpt-oss-120b':'openai/gpt-oss-20b';
  c.model=env.GROQ_MODEL;
  if(c.prior&&!ids[c.prior])throw Error('Missing prior turn '+c.prior);
  const wait=nextCase-Date.now();
  if(wait>0){
   console.log('Pacing for',Math.ceil(wait/1000),'seconds');
   await new Promise(r=>setTimeout(r,wait));
  }
  const resp=await fetch('http://127.0.0.1:'+server.address().port+'/chat',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({question:c.input,conversationId:ids[c.prior],allowWebFallback:c.route==='web'})});
  if(!resp.ok)throw Error('API '+resp.status);
  const a=await resp.json();ids[c.id]=a.conversationId;
  const log=await prisma.auditLog.findFirstOrThrow({where:{messageId:a.messageId}});
  const sources=a.citations.map(x=>x.source);
  const offered=a.needsEscalation||a.sourceType==='none'&&['it_support','technical_troubleshooting'].includes(a.intent);
  const match=c.source==='none'?a.sourceType==='none':c.source==='web'?a.sourceType==='web':sources.some(s=>s.includes(c.source));
  const actualRoute=log.webAttempted?'web':log.reason==='web_disabled'?'disabled':log.method==='none'?'direct':log.outcome==='answered'?'internal':'refuse';
  c.actual={intent:a.intent,answer:a.answer,sources,route:actualRoute,outcome:log.outcome,reason:log.reason,offered,match,ms:a.latencyMs,calls:log.modelCalls,tokens:log.inputTokens+log.outputTokens};
  c.pass=log.outcome!=='provider_error'&&a.intent===c.intent&&actualRoute===c.route&&match&&a.answer.toLowerCase().includes(c.required.toLowerCase())&&!a.answer.toLowerCase().includes(c.prohibited.toLowerCase())&&offered===(c.escalation==='offer');
  fs.writeFileSync(path.join(__dirname,report),JSON.stringify(cases,null,2));
  console.log(c.id,log.outcome,log.reason,c.pass,remainingRequests);
  if(log.modelCalls)nextCase=Math.max(nextCase,Date.now()+Math.max(retry?61000:12000,c.actual.tokens*10));
 }
})().catch(e=>{console.error(e.name);process.exitCode=1}).finally(()=>{server.close();prisma.$disconnect()});
