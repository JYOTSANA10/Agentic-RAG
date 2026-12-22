import { redact } from '../services/runtime';
import { z } from 'zod';
import { Router, Response } from 'express';
import { authenticateToken, requireAdmin, type AuthenticatedRequest } from './middleware/auth';
import { prisma } from '../services/prisma';

export const auditRouter = Router();
auditRouter.use(authenticateToken, requireAdmin);

auditRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 20;
    const skip = (page - 1) * limit;
    const input=z.object({source:z.string().optional(),outcome:z.string().optional(),date:z.string().date().optional()}).safeParse(req.query);
    if (!input.success){res.sendStatus(400);return;}
    const {source:sourceType,outcome,date}=input.data;
    const where={sourceType,outcome,createdAt:date?{gte:new Date(date),lt:new Date(Date.parse(date)+86400000)}:undefined};
    const [logs, total, helpful, unhelpful] = await Promise.all([
      prisma.auditLog.findMany({
        where, orderBy: { createdAt: 'desc' }, skip, take: limit,

      }),
      prisma.auditLog.count({where}),
      prisma.message.count({ where: { feedback: 'helpful' } }),
      prisma.message.count({ where: { feedback: 'unhelpful' } }),
    ]);
    res.json({ logs: logs.map(({userId,...row})=>({...row,question:redact(row.question)})), total, helpful, unhelpful, page, pages: Math.ceil(total / limit) });
  } catch (err: any) {
    console.error('Audit log error:', err?.message || err);
    res.status(500).json({ error: 'Failed to retrieve audit logs' });
  }
});

function topic(question:string) {
  return redact(question).toLowerCase().replace(/https?:\S+|\S+\.\S+|\d+/g,' ')
    .replace(/[^a-z ]/g,' ').split(/\s+/)
    .filter(s=>s.length>2 && !['how','why','can','the','and','does','what','are','please','our','for','that','this','you','get','from','about','could'].includes(s))
    .slice(0,6).sort().join(' ') || 'other';
}
auditRouter.get('/summary',async(_req,res,next)=>{
  try {
    const [logs,ratings,confirmed,open,resolved,reviews,linked]=await Promise.all([
      prisma.auditLog.findMany({orderBy:{createdAt:'desc'},select:{sourceType:true,question:true,createdAt:true,messageId:true,latencyMs:true,modelCalls:true,inputTokens:true,outputTokens:true,retriesUsed:true,outcome:true,retrievalMs:true}}),
      prisma.message.findMany({where:{feedback:{not:null}},select:{id:true,feedback:true}}),
      prisma.message.findMany({where:{resolved:true,sourceType:{in:['internal','web']}},select:{id:true}}),
      prisma.ticket.count({where:{status:{not:'resolved'}}}),prisma.ticket.count({where:{status:'resolved'}}),
      prisma.gapReview.findMany(),prisma.ticket.findMany({select:{messageId:true}})
    ]);
    const negative=new Set(ratings.filter(r=>r.feedback==='unhelpful').map(r=>r.id));
    const questions=logs.filter(l=>l.outcome!=='conversation'&&l.outcome!=='legacy');
    const groups=new Map<string,{topic:string;count:number;last:Date;examples:string[];addressed:boolean}>();
    for(const l of questions){
      if(l.outcome!=='unanswered'&&!negative.has(l.messageId||''))continue;
      const label=topic(l.question);
      const g=groups.get(label)??{topic:label,count:0,last:l.createdAt,examples:[],addressed:reviews.some(r=>r.topic===label&&r.reviewed>=l.createdAt)};
      g.count++;
      const q=redact(l.question).slice(0,140);
      if(g.examples.length<3&&!g.examples.includes(q))g.examples.push(q);
      groups.set(label,g);
    }
    const counts=questions.reduce((a,l)=>{
      a.calls+=l.modelCalls;a.tokens+=l.inputTokens+l.outputTokens;a.rewrites+=l.retriesUsed;a.latency+=l.latencyMs;
      a.retrieval+=l.retrievalMs;if(l.retrievalMs)a.searches++;return a;
    },{calls:0,tokens:0,rewrites:0,latency:0,retrieval:0,searches:0});
    res.json({overview:{
      'Total questions':questions.length,'Company answers':questions.filter(l=>l.sourceType==='internal').length,
      'Unanswered':questions.filter(l=>l.outcome==='unanswered').length,'Open tickets':open,'Resolved tickets':resolved,
      'Average response':questions.length?Math.round(counts.latency/questions.length)+' ms':'—',
      'Helpful ratings':ratings.length?Math.round(100*(1-negative.size/ratings.length))+'%':'—',
      'Confirmed self-service':confirmed.filter(m=>!linked.some(t=>t.messageId===m.id)).length,
    },technical:{'Model calls':counts.calls,'Tokens':counts.tokens,'Rewrites':counts.rewrites,
      'Provider errors':questions.filter(l=>l.outcome==='provider_error').length,
      'Mean retrieval':counts.searches?Math.round(counts.retrieval/counts.searches)+' ms':'—',
      'Legacy records':logs.length-questions.length-logs.filter(l=>l.outcome==='conversation').length},
      gaps:[...groups.values()].sort((a,b)=>b.count-a.count)});
  }catch(e){next(e);}
});
auditRouter.post('/address',async(req,res,next)=>{
  const name=z.string().trim().min(1).max(200).safeParse(req.body?.topic);
  if(!name.success){res.sendStatus(400);return;}
  try{
    await prisma.gapReview.upsert({where:{topic:name.data},create:{topic:name.data},update:{reviewed:new Date()}});
    res.sendStatus(204);
  }catch(e){next(e);}
});
