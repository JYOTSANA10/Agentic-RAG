import api from './client';

export interface Document { owner?:string;status:string;modified?:string;error?:string; id: string; originalName: string; chunkCount: number; sizeBytes: number; uploadedBy: string; createdAt: string; }
export interface AuditLog { intent?:string;method:string;outcome:string;reason?:string;retrieved:number;webAttempted:boolean;retrievalMs:number; modelCalls: number; inputTokens: number; outputTokens: number; id: string; question: string; sourceType: string; latencyMs: number; retriesUsed: number; createdAt: string; user?: { email: string; name: string }; }

export async function uploadDocument(file: File, replaceId?:string,progress?:(pct:number)=>void): Promise<void> {
  const form = new FormData();
  if(replaceId)form.append('replaceId',replaceId);
  form.append('file', file);
  await api.post('/ingest', form, { onUploadProgress:e=>progress?.(Math.round(100*(e.progress||0))) });
}

export async function deleteDocument(id: string): Promise<void> {
  await api.delete(`/documents/${id}`);
}

export async function getAuditLogs(page = 1, filters=""): Promise<{ helpful: number; unhelpful: number; logs: AuditLog[]; total: number; pages: number }> {
  const { data } = await api.get(`/audit?page=${page}&limit=20&${filters}`);
  return data;
}
