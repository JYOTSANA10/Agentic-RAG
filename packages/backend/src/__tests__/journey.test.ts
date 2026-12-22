import { it, expect, vi, afterAll, beforeAll } from 'vitest';
import express from 'express';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import type { Server } from 'node:http';
import jwt from 'jsonwebtoken';
import { authRouter } from '../api/auth';
import { chatRouter } from '../api/chat';
import { ticketsRouter } from '../api/tickets';
import { prisma } from '../services/prisma';
import { consumeCode, requestCode } from '../services/otp';
import { getChatModel } from '../services/openai';
import { generatorNode } from '../rag/nodes';
import { createInitialState } from '../rag/state';
import { runWorkflow } from '../rag/workflow';
import { Run, publicQuery, redact } from '../services/runtime';
import { searchWeb } from '../services/tavily';

vi.mock('../services/prisma', async () => {
  const { PrismaClient } = await import('@prisma/client');
  const { randomUUID } = await import('node:crypto');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const db = join(tmpdir(), randomUUID() + '.db');
  return { prisma: new PrismaClient({ datasourceUrl: 'file:' + db }), db };
});
vi.mock('../services/openai', () => ({
  getChatModel: vi.fn(() => ({
    invoke: async (prompt: string) => {
      if (prompt.includes('standalone')) return { content: 'How do I use VPN on Mac?' };
      if (prompt.includes('intent classifier')) return { content: prompt.includes('Slack') ? 'external_information' : 'it_support' };
      if (prompt.includes('SOURCES_USED')) return { content: 'Open AnyConnect. [1]\nSOURCES_USED: 1' };
      if (prompt.includes('short IT ticket')) return { content: 'Employee needs VPN help.' };
      return { content: 'YES' };
    },
  })),
}));
vi.mock('../services/pinecone', () => ({
  retrieveChunks: vi.fn(async () => [{ id: 'a', text: 'Open AnyConnect.', source: 'VPN guide', score: 0.8 }]),
}));
vi.mock('../services/tavily', () => ({ searchWeb: vi.fn(async () => []) }));

let server: Server;
let base: string;
let db: string;
let code = '';
const http = globalThis.fetch;
beforeAll(async () => {
  vi.stubEnv('SIGNUP_DOMAIN','example.org');
  vi.stubEnv('JWT_SECRET', randomUUID());
  vi.stubEnv('RESEND_API_KEY', 'fixture');
  vi.stubEnv('OTP_FROM', 'test@example.org');
  vi.stubGlobal('fetch', vi.fn(async (url, request) => {
    if (url !== 'https://api.resend.com/emails') throw new Error('Unexpected request');
    code = JSON.parse(request.body).text.match(/\d{6}/)[0];
    return new Response('{}');
  }));
  db = (await import('../services/prisma') as any).db;
  vi.stubEnv('SENTINEL_DB_URL', 'file:' + db);
  const schema = resolve(__dirname, '../../prisma/schema.prisma');
  const sql = execFileSync(process.execPath, [require.resolve('prisma'), 'migrate', 'diff',
    '--from-empty', '--to-schema-datamodel', schema, '--script'], { encoding: 'utf8' });
  for (const stmt of sql.split(';')) if (stmt.trim()) await prisma.$executeRawUnsafe(stmt);
  const app = express().use(express.json()).use('/auth', authRouter).use('/chat', chatRouter).use('/tickets', ticketsRouter);
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + (server.address() as any).port;
}, 30000);

afterAll(async () => {
  server?.close();
  await prisma.$disconnect();
  if (db) unlinkSync(db);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function send(path: string, body?: object, token = '', method = body ? 'POST' : 'GET', stream = false) {
  return http(base + path, { method, headers: { Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json', Accept: stream ? 'application/x-ndjson' : 'application/json' },
    body: body && JSON.stringify(body) });
}

it('verifies email, checks a sourced follow-up, records feedback and resolves a ticket', async () => {
  const form = { email: 'user@example.org', password: randomUUID(), name: 'Employee' };
  expect((await send('/auth/register', form)).status).toBe(400);
  const requested = await send('/auth/register/code', { email: form.email });
  expect(requested.status).toBe(202);
  expect(await requested.json()).toEqual({ sent: true });
  expect(await prisma.user.count()).toBe(0);
  const registered = await send('/auth/register', { ...form, code });
  expect(registered.status).toBe(201);
  const { token } = await registered.json();
  expect((await send('/auth/register', { ...form, code })).status).toBe(400);
  const response = await send('/chat', { question: 'Set up VPN' }, token, 'POST', true);
  const events = (await response.text()).trim().split('\n').map(line => JSON.parse(line));
  expect(events[0].stage).toBeTruthy();
  expect(events.map(e => e.delta).join('')).toBe(events.at(-1).result.answer);
  const { conversationId, messageId, citations } = events.at(-1).result;
  expect(citations[0]?.source).toBe('VPN guide');
  const reply = await send('/chat', { question: 'On Mac?', conversationId }, token);
  expect((await reply.json()).answer).toContain('AnyConnect');
  const { retrieveChunks } = await import('../services/pinecone');
  expect(retrieveChunks).toHaveBeenLastCalledWith('How do I use VPN on Mac?', 5);
  const rate = '/chat/messages/' + messageId + '/feedback';
  expect((await send(rate, { feedback: 'helpful' }, token, 'PATCH')).status).toBe(204);
  const draft = await (await send('/tickets/draft', { messageId }, token)).json();
  const details = { messageId, question: 'VPN', priority: 'P3', description: draft.description };
  const { ticket } = await (await send('/tickets', details, token)).json();
  expect(ticket.ticketRef).toMatch(/^INC-/);
  await send('/tickets', details, token);
  expect(await prisma.ticket.count()).toBe(1);
  expect((await send('/tickets/queue/all', undefined, token)).status).toBe(403);
  const admin = await prisma.user.create({ data: { email: 'it@example.org', role: 'admin', name: 'IT', passwordHash: 'unused' } });
  const adminToken = jwt.sign({ userId: admin.id }, process.env.JWT_SECRET!);
  expect((await send(rate, { feedback: 'unhelpful' }, adminToken, 'PATCH')).status).toBe(404);
  expect((await send('/chat/conversations/' + conversationId, undefined, adminToken)).status).toBe(404);
  const queue = await (await send('/tickets/queue/all', undefined, adminToken)).json();
  expect(queue.tickets).toHaveLength(1);
  const update = '/tickets/' + ticket.id + '/status';
  expect((await send(update, { status:'resolved',resolution:'Too soon' }, adminToken, 'PATCH')).status).toBe(409);
  expect((await send(update, { assignee: admin.id, status: 'in_progress' }, adminToken, 'PATCH')).status).toBe(200);
  expect((await send(update, { status: 'resolved', resolution: 'VPN restored' }, adminToken, 'PATCH')).status).toBe(200);
  expect((await (await send('/tickets', undefined, token)).json()).tickets[0].resolution).toBe('VPN restored');
  const activity='/tickets/'+ticket.id+'/activity';
  expect((await send(activity,{type:'rate',rating:'helpful'},token)).status).toBe(204);
  expect((await send(activity,{type:'reopen'},adminToken)).status).toBe(404);
  expect((await send(activity,{type:'reopen'},token)).status).toBe(204);
  expect((await send(activity,{type:'reopen'},token)).status).toBe(409);
  expect((await send('/chat/conversations/'+conversationId,{pinned:true,title:'VPN'},adminToken,'PATCH')).status).toBe(404);
  expect((await send('/chat/conversations/'+conversationId,{pinned:true,title:'VPN'},token,'PATCH')).status).toBe(204);
  expect((await send('/auth/login',{email:form.email,password:'invalid'})).status).toBe(401);
  expect((await send('/auth/reset/code',{email:form.email})).status).toBe(202);
  const reset={email:form.email,password:randomUUID(),code};
  expect((await send('/auth/reset',reset)).status).toBe(204);
  expect((await send('/auth/reset',reset)).status).toBe(400);
  expect((await send('/auth/me',undefined,token)).status).toBe(401);
  const fresh=await (await send('/auth/login',reset)).json();
  expect((await send('/auth/profile',{name:'Updated',current:reset.password,password:randomUUID()},fresh.token,'PATCH')).status).toBe(204);
  expect((await send('/auth/me',undefined,fresh.token)).status).toBe(401);
});

it('expires codes, limits attempts and prevents rapid resend', async () => {
  const email = 'other@example.org';
  await requestCode(email);
  expect(await requestCode(email)).toBe(false);
  for (let i = 0; i < 5; i++) expect(consumeCode(email, '000000')).toBe(false);
  expect(consumeCode(email, code)).toBe(false);
  await requestCode('later@example.org');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 601000);
  expect(consumeCode('later@example.org', code)).toBe(false);
  clock.mockRestore();
});

it('never sends a disabled search or private terms', async () => {
  await runWorkflow('Slack outage?', false);
  expect(searchWeb).not.toHaveBeenCalled();
  await runWorkflow('Slack outage on acme.example.org', true);
  expect(searchWeb).toHaveBeenCalledWith('Slack service status', 4);
  expect(publicQuery('VPN internal policy')).toBe('');
  expect(redact('password=abc user@example.org 10.1.1.1')).toBe('[secret] [email] [address]');
});

it.each(['No citation', 'False [8]\nSOURCES_USED: 8', 'False [1]\nSOURCES_USED: 1'])('rejects unverified output %s', async content => {
  vi.mocked(getChatModel).mockReturnValueOnce({ invoke: async () => ({ content }) });
  if (content.includes('[1]')) vi.mocked(getChatModel).mockReturnValueOnce({ invoke: async () => ({ content: 'NO' }) });
  const result = await generatorNode({ ...createInitialState('VPN'), sourceType: 'internal',
    documents: [{ source: 'Guide', excerpt: 'Use VPN' }] });
  expect(result.sourceType).toBe('none');
  expect(result.documents).toEqual([]);
  expect(result.answer).not.toContain('False');
});

it('limits total model calls and estimated context', () => {
  const run = new Run();
  expect(() => run.reserve('x'.repeat(50000), 100)).toThrow();
  for (let i = 0; i < 8; i++) run.reserve('hello', 100);
  expect(() => run.reserve('hello', 100)).toThrow();
});

it('accepts personal email only after a valid single-use signup code in the shared experiment', async () => {
  vi.stubEnv('SIGNUP_DOMAIN', '');
  const form = { email: 'Personal@Example.net', name: 'Guest', password: randomUUID() };
  try {
    expect((await send('/auth/register', form)).status).toBe(400);
    expect((await send('/auth/register/code', { email: form.email })).status).toBe(202);
    const signupCode = code;
    expect((await send('/auth/register', { ...form, code: '000000' })).status).toBe(400);
    const where = { email: form.email.toLowerCase() };
    expect(await prisma.user.findUnique({ where })).toBeNull();
    vi.stubEnv('SIGNUP_DOMAIN', undefined);
    const registered = await send('/auth/register', { ...form, code: signupCode });
    expect(registered.status).toBe(201);
    expect((await registered.json()).user.role).toBe('employee');
    expect((await send('/auth/register', { ...form, code: signupCode })).status).toBe(400);
    expect(await prisma.user.count({ where })).toBe(1);
  } finally {
    vi.stubEnv('SIGNUP_DOMAIN', 'example.org');
  }
});

it('enforces restricted and closed enrollment before sending and when consuming a code', async () => {
  const form = { email: 'other@example.net', name: 'Guest', password: randomUUID() };
  try {
    vi.stubEnv('SIGNUP_DOMAIN', '');
    expect((await send('/auth/register/code', { email: form.email })).status).toBe(202);
    const signupCode = code;
    const calls = vi.mocked(globalThis.fetch).mock.calls.length;
    for (const domain of ['example.org', 'closed']) {
      vi.stubEnv('SIGNUP_DOMAIN', domain);
      expect((await send('/auth/register/code', { email: form.email })).status).toBe(403);
      expect((await send('/auth/register', { ...form, code: signupCode })).status).toBe(403);
    }
    expect(vi.mocked(globalThis.fetch).mock.calls.length).toBe(calls);
  } finally {
    vi.stubEnv('SIGNUP_DOMAIN', 'example.org');
  }
});
