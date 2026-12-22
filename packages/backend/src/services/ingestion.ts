import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { deleteChunksBySource, upsertChunks, vectorIds } from './pinecone';
import { demo, namespace } from './demo';
import { prisma } from './prisma';
import { getEmbeddingModel } from './openai';
import type { Document } from '@prisma/client';

export async function extractText(filePath: string, originalName: string): Promise<string> {
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.txt' || ext === '.md') {
    return fs.readFileSync(filePath, 'utf-8');
  }
  if (ext === '.pdf') {
    const pdfParse = (await import('pdf-parse')).default;
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(new Uint8Array(buffer) as Buffer, {version:'v2.0.550'});
    return data.text;
  }
  if (ext === '.docx') {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }
  throw new Error(`Unsupported file type: ${ext}`);
}

export function chunkText(text: string, chunkSize = 900, overlap = 120): string[] {
  const chunks: string[] = [];
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(start + chunkSize, clean.length);
    const chunk = clean.slice(start, end).trim();
    if (chunk.length > 50) chunks.push(chunk);
    if (end >= clean.length) break;
    start = end - overlap;
  }
  return chunks;
}

export function hashContent(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/**
 * Computes SHA-256 hash of extracted text from a file without generating
 * embeddings or upserting to Pinecone. Used for early duplicate detection.
 */
export async function computeContentHash(filePath: string, originalName?: string): Promise<string> {
  const name = originalName || path.basename(filePath);
  const text = await extractText(filePath, name);
  return hashContent(text);
}

export class StorageProblem extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const held = new Set<string>();
async function locked<T>(key: string, fn: () => Promise<T>) {
  if (held.has(key)) throw new StorageProblem(409, 'Document is busy. Retry shortly.');
  held.add(key);
  try { return await fn(); } finally { held.delete(key); }
}

export async function removeDocument(doc: Document) {
  return locked(doc.id, async () => {
    if (doc.namespace !== namespace || doc.status === 'processing') throw new StorageProblem(409, 'Check document status and namespace.');
    await prisma.document.update({where:{id:doc.id},data:{status:'deleting'}});
    try {
      await deleteChunksBySource(doc);
      await prisma.document.delete({where:{id:doc.id}});
    } catch {
      await prisma.document.update({where:{id:doc.id},data:{status:'delete_failed',error:'Excluded from search. Retry deletion.'}});
      throw new StorageProblem(503, 'Storage unavailable. Retry deletion.');
    }
  });
}

async function index(doc: Document) {
  const text = doc.text;
  if (!text) throw new StorageProblem(409, 'Re-upload the original file to recover its text.');
  const chunks = chunkText(text);
  const ids = vectorIds(doc);
  try {
    let vectors: string | null = null;
    if (demo) {
      const values = await getEmbeddingModel().embedDocuments(chunks);
      vectors = JSON.stringify(chunks.map((text,i) => ({text,vector:values[i]})));
    } else {
      await upsertChunks(chunks.map((text,i) => ({ id:ids[i],text,
        metadata: { source:doc.originalName, chunkIndex:i, namespace } })));
    }
    return await prisma.document.update({where:{id:doc.id},data:{status:'ready',error:null,vectors,modified:new Date()}});
  } catch {
    const error = 'Indexing failed. Check the embedding model, index and storage settings, then retry.';
    await prisma.document.update({where:{id:doc.id},data:{status:'failed',error}});
    throw new StorageProblem(503, error);
  }
}

export function retry(doc: Document) {
  return locked(doc.id, async () => {
    if (!doc.text || doc.namespace !== namespace || !['ready','failed'].includes(doc.status))
      throw new StorageProblem(409,'Re-upload the original document or finish the pending operation.');
    await prisma.document.update({where:{id:doc.id},data:{status:'processing',modified:new Date()}});
    return index(doc);
  });
}

export async function ingestText(text: string, name: string, owner: string, bytes: number, replaceId?: string) {
  const count = chunkText(text).length;
  if (!count || text.includes('\0') || text.length > 2_000_000) throw new StorageProblem(422,'Provide selectable text between 51 and 2 million characters.');
  const old = replaceId ? await prisma.document.findFirst({where:{id:replaceId,namespace}}) : null;
  if (replaceId && !old) throw new StorageProblem(404,'Original document unavailable.');
  const contentHash = hashContent(text);
  if (old?.contentHash === contentHash && !old.text) {
    return retry(await prisma.document.update({where:{id:old.id},data:{text}}));
  }
  const doc = await prisma.document.create({data:{
    originalName:name,filename:name,uploadedBy:owner,namespace,text,contentHash,
    chunkCount:count,sizeBytes:bytes,status:'processing',
  }}).catch(e => {
    if (e.code === 'P2002') throw new StorageProblem(409,'Already uploaded. Check the existing document status.');
    throw e;
  });
  const ready = await locked(doc.id, () => index(doc));
  if (old) await removeDocument(old);
  return ready;
}
