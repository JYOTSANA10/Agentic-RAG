import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authenticateToken, requireAdmin, type AuthenticatedRequest } from './middleware/auth';
import { extractText, ingestText, StorageProblem } from '../services/ingestion';


export const ingestRouter = Router();

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

/** Allowed file extensions and their expected MIME types */
const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  '.pdf':  ['application/pdf'],
  '.txt':  ['text/plain'],
  '.md':   ['text/plain', 'text/markdown', 'text/x-markdown'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream', // some clients send this for docx
  ],
};

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = Object.keys(ALLOWED_EXTENSIONS);

    if (!allowedExts.includes(ext)) {
      cb(new StorageProblem(415, 'Unsupported file type. Allowed: PDF, TXT, MD, DOCX'));
      return;
    }

    // MIME type validation — in addition to extension check
    const allowedMimes = ALLOWED_EXTENSIONS[ext];
    if (!allowedMimes.includes(file.mimetype)) {
      cb(new StorageProblem(415, `Invalid MIME type "${file.mimetype}" for extension "${ext}"`));
      return;
    }

    cb(null, true);
  },
});

ingestRouter.post('/', authenticateToken, requireAdmin, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
  if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return; }

  try {
    const file = req.file;
    const text = await extractText(file.path, file.originalname).catch(() => {
      throw new StorageProblem(422, 'Cannot read this file. Check its format and contents.');
    });
    const doc = await ingestText(text, file.originalname, req.userId!, file.size, req.body.replaceId);
    res.status(201).json({id:doc.id,chunkCount:doc.chunkCount});
  } catch (err) {
    if (err instanceof StorageProblem) res.status(err.status).json({error:err.message});
    else res.status(503).json({error:'Document storage unavailable. Refresh to check status.'});
  } finally { await fs.promises.unlink(req.file.path).catch(() => {}); }
});
