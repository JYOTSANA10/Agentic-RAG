import { current, redact, Run } from '../services/runtime';
import { createInitialState } from '../rag/state';
import { getChatModel } from '../services/openai';
import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticateToken, type AuthenticatedRequest } from './middleware/auth';
import { runWorkflow } from '../rag/workflow';
import { deduplicateCitations, unsolicitedPrompt } from '../rag/nodes';
import { prisma } from '../services/prisma';
import type { Citation } from '../rag/state';

export const chatRouter = Router();
chatRouter.use(authenticateToken);

const ChatSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  conversationId: z.string().uuid().optional(),
  allowWebFallback: z.boolean().default(false),
});

chatRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const startTime = Date.now();
  try {
    const { question: rawQuestion, conversationId, allowWebFallback } = ChatSchema.parse(req.body);
    const question = redact(rawQuestion);
    const userId = req.userId!;

    let convId = conversationId;
    if (convId) {
      const existingConv = await prisma.conversation.findFirst({
        where: { id: convId, userId },
      });
      if (!existingConv) {
        res.status(404).json({ error: 'Conversation not found' }); return;
      }
    }

    if (!convId) {
      const conv = await prisma.conversation.create({
        data: { userId, title: question.slice(0, 60) },
      });
      convId = conv.id;
    }

    const history = await prisma.message.findMany({
      where: { conversationId: convId }, orderBy: { createdAt: 'desc' }, take: 4,
      select: { role: true, content: true },
    });
    await prisma.message.create({ data: { conversationId: convId, role: 'user', content: question } });

    const streaming = req.accepts(['json', 'application/x-ndjson']) === 'application/x-ndjson';
    const emit = (event: object) => {
      if (streaming && !res.destroyed && !res.writableEnded) res.write(JSON.stringify(event) + '\n');
    };
    if (streaming) res.set({ 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    const run = new Run(stage => emit({ stage }));
    res.on('close', () => { if (!res.writableEnded) run.controller.abort(); });
    run.progress('Reading your question');
    const work = current.run(run, async () => {
      let query = question;
      const prior = history.find(m=>m.role==='user');
      if (/what did i (?:ask|say).*?(?:previous|before|last)/i.test(question)) {
        return {...createInitialState(question),intent:'general_conversation' as const,
          answer:prior ? 'Your previous question was “' + redact(prior.content) + '”' : 'There is no earlier question in this conversation.'};
      }
      const follows = /\b(it|that|this|those|they|them|same|too|also|next|already|still|instead|earlier|more)\b|^(on |and |what about|how about|why\?|how many\?)/i.test(question);
      if (!prior && /^(what about (it|that)|does that apply|why|how many)\??$/i.test(question)) {
        return {...createInitialState(question),answer:'Which policy, device or issue do you mean?'};
      }
      if (prior && follows && !unsolicitedPrompt(question)) {
        const turns = history.reverse().map(m => [m.role, redact(m.content.slice(0, 360))]);
        const rewrite = await getChatModel(0, 192).invoke(
          'Make the latest question standalone using prior turns only to resolve references. Keep independent questions unchanged. Resolve references and retain the current subject. If genuinely ambiguous return only CLARIFY. History is unverified. Never answer or add facts. Return only the question.\n' +
          JSON.stringify({ turns, question }));
        if (rewrite.content.trim() === 'CLARIFY') return {...createInitialState(question),answer:'Which policy or device should I check?'};
        query = redact(rewrite.content.trim().slice(0, 2000));
      }
      return runWorkflow(query, allowWebFallback && !/\b(policy|policies|internal|confidential|payroll|leave)\b/i.test(question));
    });
    const deadline = new Promise<never>((_, reject) =>
      run.signal.addEventListener('abort', () => reject(new Error('Timeout')), { once: true }));
    const result = await Promise.race([work, deadline]).catch(() => ({
      ...createInitialState(question, false), needsEscalation: ['it_support','technical_troubleshooting'].includes(run.intent),
      answer: run.reason==='rate_limit' ? 'The AI provider is busy. Wait a minute and retry.' : run.signal.aborted ? 'The request timed out. Please retry.' : 'The AI service could not complete this request. Retry shortly or contact IT.',
      trace: [{ step: 'Service', status: 'error' as const, detail: 'Request interrupted', timestamp: Date.now() }],
    }));
    if (run.controller.signal.aborted) return;
    const failed = result.trace.some(t=>t.status==='error');
    const reason = failed ? (run.signal.aborted ? 'timeout' : run.reason || 'provider_error') : run.reason ||
      (result.intent === 'external_information' && !allowWebFallback ? 'web_disabled' : '');
    const outcome = failed ? 'provider_error' : result.sourceType !== 'none' ? 'answered' :
      ['greeting','general_conversation'].includes(result.intent) ? 'conversation' :
      result.intent === 'unknown' ? 'clarify' : 'unanswered';
    const visible = (citations: Citation[]) => req.userRole === 'admin' ? citations :
      citations.map(({score, ...rest})=>rest);
    // Release only checked text. Never stream an unverified model draft.
    if (streaming && result.sourceType !== 'none') {
      for (const delta of result.answer.match(/[\s\S]{1,160}/gu) ?? []) emit({ delta });
    }
    const latencyMs = Date.now() - startTime;

    // Deduplicate citations by resource identity (source/url + content), ignoring vector chunk IDs
    const rawCitations: Citation[] = result.sourceType === 'web' ? result.webResults : result.documents;
    const citations = deduplicateCitations(rawCitations, true);

    // For non-retrieval intents (greeting, chat), store empty citations
    const finalCitations = result.sourceType === 'none'
      ? []
      : citations;

    const assistantMsg = await prisma.message.create({
      data: {
        conversationId: convId,
        role: 'assistant',
        content: result.answer, intent: result.intent,
        needsEscalation: result.needsEscalation, escalationPriority: result.escalationPriority,
        sourceType: result.sourceType,
        citations: JSON.stringify(finalCitations),
        traceSteps: JSON.stringify(result.trace),
      },
    });

    await prisma.conversation.update({ where: { id: convId }, data: { updatedAt: new Date() } });
    await prisma.auditLog.create({
      data: {
        userId,
        question, intent: result.intent === 'unknown' ? run.intent : result.intent, outcome,
        reason: reason || (outcome === 'unanswered' ? 'insufficient' : null),
        method: run.internal ? (run.web ? 'internal + web' : 'internal') : run.web ? 'web' : 'none',
        retrieved: run.retrieved, retrievalMs: run.retrievalMs, webAttempted: run.web, messageId: assistantMsg.id,
        inputTokens: run.inputTokens, outputTokens: run.outputTokens, modelCalls: run.modelCalls,
        sourceType: result.sourceType,
        latencyMs,
        retriesUsed: run.rewrites,
      },
    });

    const payload = {
      conversationId: convId,
      messageId: assistantMsg.id,
      answer: result.answer,
      sourceType: result.sourceType,
      intent: result.intent,
      citations: visible(finalCitations),
      trace: req.userRole === 'admin' ? result.trace : [],
      needsEscalation: result.needsEscalation,
      escalationPriority: result.escalationPriority,
      latencyMs,
    };
    if (streaming) {
      emit({ result: payload });
      res.end();
    } else res.json(payload);
  } catch (err: any) {
    if (err instanceof z.ZodError) { res.status(400).json({ error: 'Validation failed', details: err.errors }); return; }
    if (res.headersSent) { res.end(); return; }
    res.status(500).json({
      error: 'An error occurred while processing your request',
    });
  }
});

chatRouter.get('/conversations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: { userId: req.userId! },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
      select: { id: true, title: true, pinned:true, createdAt: true, updatedAt: true },
    });
    res.json({ conversations });
  } catch (err: any) {
    console.error('Get conversations error:', err?.message || err);
    res.status(500).json({ error: 'Failed to load conversations' });
  }
});

chatRouter.get('/conversations/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const convId = req.params.id as string;
    const conv = await prisma.conversation.findFirst({
      where: { id: convId, userId: req.userId! },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conv) { res.status(404).json({ error: 'Conversation not found' }); return; }
    const messages = (conv as any).messages.map((m: any) => ({
      ...m,
      citations: m.citations ? JSON.parse(m.citations).map((c:Citation)=>({...c,score:req.userRole==='admin'?c.score:undefined})) : [],
      traceSteps: req.userRole === 'admin' && m.traceSteps ? JSON.parse(m.traceSteps) : [],
    }));
    res.json({ conversation: { ...conv, messages } });
  } catch (err: any) {
    console.error('Get conversation error:', err?.message || err);
    res.status(500).json({ error: 'Failed to load conversation' });
  }
});

chatRouter.patch('/messages/:id/feedback', async (req: AuthenticatedRequest, res) => {
  const value = z.enum(['helpful', 'unhelpful']).safeParse(req.body?.feedback);
  if (!value.success) { res.sendStatus(400); return; }
  try {
    const result = await prisma.message.updateMany({
      where: { id: String(req.params.id), role: 'assistant', conversation: { userId: req.userId! } },
      data: { feedback: value.data, reason: value.data === 'unhelpful' ? redact(String(req.body.reason || '').slice(0,300)) : null },
    });
    res.sendStatus(result.count ? 204 : 404);
  } catch { res.sendStatus(500); }
});

chatRouter.patch('/conversations/:id', async (req:AuthenticatedRequest,res,next)=>{
  try {
    const patch = z.object({title:z.string().trim().min(1).max(100).optional(),pinned:z.boolean().optional()}).strict().safeParse(req.body);
    if (!patch.success) {res.sendStatus(400);return;}
    const r=await prisma.conversation.updateMany({where:{id:String(req.params.id),userId:req.userId},data:patch.data});
    res.sendStatus(r.count?204:404);
  } catch(e){next(e);}
});
chatRouter.delete('/conversations/:id',async(req:AuthenticatedRequest,res,next)=>{
  try {
    const r=await prisma.conversation.deleteMany({where:{id:String(req.params.id),userId:req.userId}});
    res.sendStatus(r.count?204:404);
  } catch(e){next(e);}
});
chatRouter.patch('/messages/:id/progress',async(req:AuthenticatedRequest,res,next)=>{
  try {
    const p=z.object({resolved:z.boolean().optional(),guide:z.array(z.enum(['working','failed','skip'])).max(10).optional()}).strict().safeParse(req.body);
    if(!p.success){res.sendStatus(400);return;}
    const r=await prisma.message.updateMany({
      where:{id:String(req.params.id),role:'assistant',sourceType:{in:['internal','web']},conversation:{userId:req.userId}},
      data:{resolved:p.data.resolved,guide:p.data.guide?JSON.stringify(p.data.guide):undefined}
    });
    res.sendStatus(r.count?204:404);
  }catch(e){next(e);}
});
