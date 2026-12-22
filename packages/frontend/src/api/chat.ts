import { useAuthStore } from '../store/auth';
import api from './client';

export type IntentType =
  | 'greeting'
  | 'general_conversation'
  | 'it_support'
  | 'company_policy'
  | 'technical_troubleshooting'
  | 'external_information'
  | 'unknown';

export interface Citation {
  id?: string;
  source: string;
  excerpt: string;
  score?: number;
  url?: string;
}

export interface TraceStep {
  step: string;
  detail: string;
  status: 'running' | 'done' | 'skipped' | 'error';
  durationMs?: number;
  timestamp: number;
}

export interface ChatResponse {
  conversationId: string;
  messageId: string;
  answer: string;
  sourceType: 'internal' | 'web' | 'none';
  intent: IntentType;
  citations: Citation[];
  trace: TraceStep[];
  needsEscalation: boolean;
  escalationPriority: 'P1' | 'P2' | 'P3' | 'P4' | null;
  latencyMs: number;
}

export interface Message {
  feedback?: string;
  reason?: string;
  guide?: string;
  resolved?: boolean;
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sourceType?: string;
  intent?: IntentType;
  citations: Citation[];
  traceSteps: TraceStep[];
  needsEscalation?: boolean;
  escalationPriority?: 'P1' | 'P2' | 'P3' | 'P4' | null;
  createdAt: string;
}

export interface Conversation {
  pinned?: boolean;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: Message[];
}

export async function sendChat(
  question: string,
  conversationId?: string,
  allowWebFallback = false,
  progress?: (stage: string) => void,
  onVerified?: (text: string) => void,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = await fetch('/api/chat', {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson',
      Authorization: 'Bearer ' + useAuthStore.getState().token },
    body: JSON.stringify({ question, conversationId, allowWebFallback }),
  });
  if (response.status === 401) {
    useAuthStore.getState().logout();
    window.location.href = '/login';
  }
  if (!response.ok || !response.body) throw new Error((await response.json()).error || 'Request failed');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let verified = '';
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) throw new Error('Connection interrupted. Check your conversation before retrying.');
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop()!;
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.stage) progress?.(event.stage);
      if (event.delta) {
        verified += event.delta;
        onVerified?.(verified);
      }
      if (event.result) return event.result;
    }
  }
}

export async function getConversations(): Promise<Conversation[]> {
  const { data } = await api.get<{ conversations: Conversation[] }>('/chat/conversations');
  return data.conversations;
}

export async function getConversation(id: string): Promise<Conversation> {
  const { data } = await api.get<{ conversation: Conversation }>(`/chat/conversations/${id}`);
  return data.conversation;
}
