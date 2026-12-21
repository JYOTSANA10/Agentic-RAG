import { getChatModel } from '../services/openai';
import { redact } from '../services/runtime';
import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticateToken, requireAdmin, type AuthenticatedRequest } from './middleware/auth';
import { prisma } from '../services/prisma';

export const ticketsRouter = Router();
ticketsRouter.use(authenticateToken);

const CreateTicketSchema = z.object({
  messageId: z.string().uuid().optional(),
  question: z.string().trim().min(1).max(2000),
  description: z.string().trim().min(1).max(5000),
  priority: z.enum(['P1', 'P2', 'P3', 'P4']),
});

const UpdateStatusSchema = z.object({
  assignee: z.string().uuid().nullable().optional(),
  resolution: z.string().trim().max(2000).optional(),
  status: z.enum(['open', 'in_progress', 'resolved']),
});

/** Generate a unique INC-XXXXXX ticket reference, checking DB for collisions */
async function generateUniqueTicketRef(): Promise<string> {
  for (let attempts = 0; attempts < 10; attempts++) {
    const digits = Math.floor(100000 + Math.random() * 900000).toString();
    const ticketRef = `INC-${digits}`;
    const existing = await prisma.ticket.findUnique({ where: { ticketRef } });
    if (!existing) return ticketRef;
  }
  throw new Error('Failed to generate unique ticket reference after 10 attempts');
}

// POST /api/tickets — create a ticket (any authenticated user)
ticketsRouter.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { question, description, priority, messageId } = CreateTicketSchema.parse(req.body);
    const userId = req.userId!;

    if (messageId) {
      const message = await prisma.message.findFirst({ where: {
        id: messageId, role: 'assistant', conversation: { userId },
      } });
      if (!message) { res.sendStatus(404); return; }
      const existing = await prisma.ticket.findUnique({ where: { messageId } });
      if (existing) { res.json({ ticket: existing }); return; }
    }
    const ticketRef = await generateUniqueTicketRef();
    const data = { ticketRef, userId, messageId, question: redact(question), description: redact(description), priority };
    const select = { id: true, ticketRef: true, priority: true, status: true, createdAt: true };
    const ticket = messageId
      ? await prisma.ticket.upsert({ where: { messageId }, create: data, update: {}, select })
      : await prisma.ticket.create({ data, select });

    res.status(201).json({ ticket });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    console.error('Create ticket error:', err?.message || err);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

// GET /api/tickets — list user's own tickets (paginated)
ticketsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 20;
    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      prisma.ticket.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: { id: true, ticketRef: true, resolution: true, messageId: true, question: true, priority: true, status: true, createdAt: true, updatedAt: true },
      }),
      prisma.ticket.count({ where: { userId } }),
    ]);

    res.json({ tickets, total, page, pages: Math.ceil(total / limit) });
  } catch (err: any) {
    console.error('List tickets error:', err?.message || err);
    res.status(500).json({ error: 'Failed to list tickets' });
  }
});

// Shared support queue for administrators.
ticketsRouter.get('/queue/all', requireAdmin, async (_req, res) => {
  try {
    const [tickets, agents] = await Promise.all([
      prisma.ticket.findMany({ orderBy: { updatedAt: 'desc' }, include: { user: { select: { name: true } } } }),
      prisma.user.findMany({ where: { role: 'admin' }, select: { id: true, name: true } }),
    ]);
    res.json({ tickets, agents });
  } catch { res.sendStatus(500); }
});

ticketsRouter.post('/draft', async (req: AuthenticatedRequest, res) => {
  try {
    const message = await prisma.message.findFirst({ where: {
      id: String(req.body.messageId), role: 'assistant', conversation: { userId: req.userId! },
    } });
    if (!message) { res.sendStatus(404); return; }
    const turns = await prisma.message.findMany({
      where: { conversationId: message.conversationId, role: 'user', createdAt: { lte: message.createdAt } },
      orderBy: { createdAt: 'desc' }, take: 4, select: { content: true },
    });
    const facts = turns.reverse().map(t => redact(t.content.slice(0, 500)));
    const summary = await getChatModel(0, 300).invoke(
      'Write a short IT ticket for the latest issue. Include only relevant details and attempted steps explicitly reported by the employee. No speculation or advice. Plain text only.\n' + JSON.stringify(facts));
    res.json({ description: redact(summary.content.slice(0, 4000)) });
  } catch { res.sendStatus(503); }
});

ticketsRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ticketId = req.params.id as string;
    const userId = req.userId!;
    const userRole = req.userRole!;

    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }
    if (ticket.userId !== userId && userRole !== 'admin') {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    res.json({ ticket });
  } catch (err: any) {
    console.error('Get ticket error:', err?.message || err);
    res.status(500).json({ error: 'Failed to retrieve ticket' });
  }
});

// PATCH /api/tickets/:id/status — update status (admin only)
ticketsRouter.patch('/:id/status', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ticketId = req.params.id as string;
    const { status, assignee, resolution } = UpdateStatusSchema.parse(req.body);
    if (assignee && !await prisma.user.findFirst({ where: { id: assignee, role: 'admin' } })) {
      res.status(400).json({ error: 'Choose an IT administrator.' }); return;
    }
    if (status === 'resolved' && !resolution) {
      res.status(400).json({ error: 'Add a resolution note.' }); return;
    }

    const existing = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!existing) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }

    const ticket = await prisma.ticket.update({
      where: { id: ticketId },
      data: { status, assignee, resolution: status === 'resolved' ? redact(resolution!) : null },
      select: { id: true, ticketRef: true, priority: true, status: true, updatedAt: true },
    });

    res.json({ ticket });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed', details: err.errors });
      return;
    }
    console.error('Update ticket status error:', err?.message || err);
    res.status(500).json({ error: 'Failed to update ticket status' });
  }
});
