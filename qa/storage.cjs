const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const env=process.env;
if(!process.argv[2]){
  env.SENTINEL_DB_URL='file:'+fs.mkdtempSync(path.join(os.tmpdir(),'sentinel-')).replaceAll('\\','/')+'/demo-restart.db';
  env.SENTINEL_DEMO='true';env.NODE_ENV='test';env.JWT_SECRET=randomUUID();env.QA_PASSWORD=randomUUID();
  const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'});
  fs.closeSync(fs.openSync(env.SENTINEL_DB_URL.slice(5),'wx'));
  run(require.resolve('prisma'),'db','push','--skip-generate','--schema','packages/backend/prisma/schema.prisma');
  run(__filename,'write');run(__filename,'read');
  return;
}
if(!env.SENTINEL_DB_URL?.endsWith('/demo-restart.db')||env.SENTINEL_DEMO!=='true')throw Error('Disposable DB required');
const express=require('express'),bcrypt=require('bcryptjs'),Zip=require('jszip');
const {prisma}=require('../packages/backend/dist/services/prisma');
const {retrieveChunks}=require('../packages/backend/dist/services/pinecone');
const model=require('../packages/backend/dist/services/openai');
const app=express().use(express.json());
for(const n of ['auth','chat','tickets','audit','ingest','documents'])app.use('/'+n,require('../packages/backend/dist/api/'+n)[n+'Router']);
app.use(require('../packages/backend/dist/api/middleware/errorHandler').errorHandler);
const server=app.listen(0,'127.0.0.1');
let token='';
async function call(route,body,method=body?'POST':'GET',status=200){
  const form=body instanceof FormData;
  const r=await fetch('http://127.0.0.1:'+server.address().port+route,{method,headers:{Authorization:'Bearer '+token,...(form?{}:{'Content-Type':'application/json'})},body:form?body:JSON.stringify(body)});
  if(r.status!==status)console.log(await r.clone().text());
  assert.equal(r.status,status,route+' '+r.status);
  return r.status===204?{}:r.json();
}
function upload(name,text,status=201,replace){
 const f=new FormData();
 if(replace)f.append('replaceId',replace);
 const ext=name.split('.').pop();
 f.append('file',new Blob([text],{type:({txt:'text/plain',md:'text/markdown',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pdf:'application/pdf'})[ext]||'application/octet-stream'}),name);
 console.log(name);return call('/ingest',f,'POST',status);
}
function pdf(){
 const stream='BT /F1 12 Tf 40 700 Td (Fictional company audio troubleshooting. Choose a headset and test the sound.) Tj ET';
 const objects=['<</Type /Catalog /Pages 2 0 R>>','<</Type /Pages /Count 1 /Kids [3 0 R]>>','<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <</Font <</F1 4 0 R>>>> /Contents 5 0 R>>','<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>','<</Length '+stream.length+'>>\nstream\n'+stream+'\nendstream'];
 let s='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n';
 objects.forEach((o,i)=>{xref+=String(s.length).padStart(10,'0')+' 00000 n \n';s+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 return s+xref+'trailer\n<</Size 6 /Root 1 0 R>>\nstartxref\n'+s.length+'\n%%EOF\n';
}
(async()=>{
 await require('node:events').once(server,'listening');
 const email='admin@example.invalid',password=env.QA_PASSWORD;
 if(process.argv[2]==='write')await prisma.user.create({data:{name:'Admin',email,passwordHash:await bcrypt.hash(password,10),role:'admin'}});
 token=(await call('/auth/login',{email,password})).token;
 if(process.argv[2]==='read'){
  assert.equal((await call('/chat/conversations')).conversations.length,1);
  assert.equal((await call('/tickets')).total,1);
  assert.equal((await call('/audit')).total,1);
  assert.equal((await call('/documents')).documents.length,4);
  assert.equal((await retrieveChunks('How do I renew my bicycle permit?'))[0].source,'Bicycle.md');
  console.log('PASS new process login, history, tickets, audit, documents, vector retrieval');return;
 }
 const a=await call('/chat',{question:'Hi'});
 await call('/tickets',{question:'Lost phone',description:'Lost work phone',messageId:a.messageId,priority:'P3'},'POST',201);
 await upload('file.exe','x',415);await upload('blank.txt','',422);await upload('large.txt',Buffer.alloc(21*1024*1024),413);
 console.log('PASS unsupported, empty and oversized uploads');
 const text='All employees renew their bicycle permit every November using the cycle portal.';
 const doc=await upload('Bicycle.md',text);
 await upload('Duplicate.md',text,409);
 const docx=new Zip();
 docx.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Fictional travel policy. Hotel bookings must be made via the travel desk.</w:t></w:r></w:p></w:body></w:document>');
 await upload('travel.docx',await docx.generateAsync({type:'nodebuffer'}));
 await upload('sound.pdf',pdf());
 const old=await upload('printer.txt','A network printer is available in the west wing on the third floor.');
 console.log('PASS MD, duplicate, DOCX, PDF, TXT');
 const newer=await upload('printer.txt','The printer has moved to the second floor near reception in the east wing.',201,old.id);
 assert(!(await retrieveChunks('printer',20)).some(r=>r.text.includes('west wing')));
 await call('/documents/'+newer.id,undefined,'DELETE',204);
 assert(!(await retrieveChunks('printer',20)).some(r=>r.source==='printer.txt'));
 console.log('PASS replacement and deletion');
 const get=model.getEmbeddingModel;model.getEmbeddingModel=()=>{throw Error('test outage')};
 await upload('fault.txt','The fictional company supplies spare keyboards from the fourth floor.',503);
 model.getEmbeddingModel=get;
 const fault=(await call('/documents')).documents.find(d=>d.originalName==='fault.txt');
 assert.equal(fault.status,'failed');assert(!(await retrieveChunks('keyboards',10)).some(r=>r.source==='fault.txt'));
 await call('/documents/'+fault.id+'/retry',{},'POST',204);
 assert.equal((await call('/documents/'+doc.id+'/check',{})).matches,true);
 console.log('PASS fault exclusion, retry, reconciliation');
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{server.close();await prisma.$disconnect()});
