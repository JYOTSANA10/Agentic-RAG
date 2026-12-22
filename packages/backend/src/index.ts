import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { authRouter } from './api/auth';
import { chatRouter } from './api/chat';
import { ingestRouter } from './api/ingest';
import { documentsRouter } from './api/documents';
import { auditRouter } from './api/audit';
import { ticketsRouter } from './api/tickets';
import { healthRouter } from './api/health';
import { errorHandler } from './api/middleware/errorHandler';
import { prisma } from './services/prisma';

const app = express();
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('your_jwt')) {
  throw Error('Set a unique JWT_SECRET with at least 32 characters');
}
if (process.env.RENDER) app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

// Security headers - disable strict CSP so SPA assets load cleanly
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: true }));

// ── Rate Limiters ────────────────────────────────────────────────────────────

/** General API: 100 requests per minute */
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});

/** Auth endpoints: 10 requests per 15 minutes */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again in 15 minutes.' },
});

/** Chat endpoint: 30 requests per minute */
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many chat requests, please slow down.' },
});

/** Ingest endpoint: 5 requests per minute */
const ingestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many ingest requests, please slow down.' },
});

// Apply general limiter to all /api routes, then per-route limiters
app.use('/api', generalLimiter);

// API Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authLimiter, authRouter);
app.use('/api/chat', chatLimiter, chatRouter);
app.use('/api/ingest', ingestLimiter, ingestRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/audit', auditRouter);
app.use('/api/tickets', ticketsRouter);

// Serve Frontend SPA in Production / Single-Container mode
const possibleDistPaths = [
  path.resolve(__dirname, '../../frontend/dist'),
  path.resolve(__dirname, '../frontend/dist'),
  path.resolve(process.cwd(), 'packages/frontend/dist'),
  path.resolve(process.cwd(), 'dist/frontend'),
];

const frontendDist = possibleDistPaths.find((p) => fs.existsSync(p));

if (frontendDist) {
  console.log(`📦 Serving static frontend from: ${frontendDist}`);
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use(errorHandler);

// Prevent process crashes from unhandled async errors
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit — keep the server alive
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught Exception:', err);
  // Don't exit — keep the server alive for other requests
});

async function start() {
  try {
    await prisma.$connect();
    await prisma.user.findFirst({ select: { sessionVersion: true } });
    await prisma.document.updateMany({ where: { status: { in: ['processing','deleting'] } },
      data: { status: 'failed', error: 'Operation interrupted. Check storage and retry or delete.' } });
    console.log('✅ Database connected');
    app.listen(Number(PORT), process.env.HOST || '0.0.0.0', () => {
      console.log(`🚀 IT Copilot running on http://localhost:${PORT}`);
      console.log(`📚 Health check available at http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

start();
