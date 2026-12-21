import { prisma } from './prisma';
import { current } from './runtime';
import { Pinecone } from '@pinecone-database/pinecone';
import { getEmbeddingModel } from './openai';

let pineconeClient: Pinecone | null = null;

export function getPineconeClient(): Pinecone {
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
  }
  return pineconeClient;
}

export function getIndex() {
  return getPineconeClient().index(process.env.PINECONE_INDEX_NAME || 'it-copilot');
}

export async function upsertChunks(
  chunks: Array<{ id: string; text: string; metadata: Record<string, string | number> }>
): Promise<void> {
  const embedder = getEmbeddingModel();
  const namespace = process.env.PINECONE_NAMESPACE || 'company-it-kb';
  const ns = getIndex().namespace(namespace);

  const BATCH = 100;
  for (let i = 0; i < chunks.length; i += BATCH) {
    const batch = chunks.slice(i, i + BATCH);
    const embeddings = await embedder.embedDocuments(batch.map((c) => c.text));
    await ns.upsert(
      batch.map((chunk, j) => ({
        id: chunk.id,
        values: embeddings[j],
        metadata: { ...chunk.metadata, text: chunk.text },
      }))
    );
  }
}

export async function retrieveChunks(
  query: string,
  topK = 4
): Promise<Array<{ id: string; text: string; source: string; score: number }>> {
  const embedder = getEmbeddingModel();
  const namespace = process.env.PINECONE_NAMESPACE || 'company-it-kb';
  const ns = getIndex().namespace(namespace);

  const docs = await prisma.document.findMany({ where: { namespace },
    select: { originalName: true, contentHash: true, chunkCount: true } });
  const active = new Set(docs.flatMap(doc => vectorIds(doc)));
  if (!active.size) return [];
  const [queryEmbedding] = await embedder.embedDocuments([query]);
  current.getStore()?.signal.throwIfAborted();
  const result = await ns.query({ vector: queryEmbedding, topK: topK * 3, includeMetadata: true });

  return (result.matches || []).filter(m => active.has(m.id)).slice(0, topK).map((m) => ({
    id: m.id,
    text: (m.metadata?.text as string) || '',
    source: (m.metadata?.source as string) || 'Unknown',
    score: m.score || 0,
  }));
}

type IndexedDoc = { originalName: string; contentHash: string; chunkCount: number };
export function vectorIds(doc: IndexedDoc) {
  const prefix = doc.originalName.replace(/[^a-zA-Z0-9._-]/g, '_') + '_' + doc.contentHash.slice(0, 12) + '_';
  return Array.from({ length: doc.chunkCount }, (_, i) => prefix + i);
}

export async function deleteChunksBySource(doc: IndexedDoc & { namespace: string }) {
  const ns = getIndex().namespace(doc.namespace);
  const ids = vectorIds(doc);
  for (let i = 0; i < ids.length; i += 500) await ns.deleteMany(ids.slice(i, i + 500));
}
