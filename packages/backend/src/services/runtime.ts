import { AsyncLocalStorage } from 'node:async_hooks';

export class Run {
  inputTokens = 0;
  outputTokens = 0;
  modelCalls = 0;
  controller = new AbortController();
  signal = AbortSignal.any([AbortSignal.timeout(30_000),this.controller.signal]);
  intent = 'unknown';
  retrieved = 0;
  retrievalMs = 0;
  internal = false;
  web = false;
  reason = '';
  stage = '';
  rewrites = 0;
  constructor(public progress: (stage: string) => void = () => {}) {}
  reserve(prompt: string, max: number) {
    this.signal.throwIfAborted();
    const estimate = Math.ceil(Buffer.byteLength(prompt) / 3) + 100;
    const remaining = 15000 - this.inputTokens - this.outputTokens - estimate;
    if (remaining < 64 || this.modelCalls >= 8) throw new Error('Workflow budget reached');
    this.modelCalls++;
    return { estimate, limit: Math.min(max, remaining) };
  }
}

export const current = new AsyncLocalStorage<Run>();

export function redact(text: string) {
  return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]+/gi, '[email]')
    .replace(/\b(?:bearer\s+|(?:password|secret|token|api[_ -]?key)\s*[:=]\s*)\S+/gi, '[secret]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[address]');
}

// Search terms are assembled exclusively from public product names and topics.
export function publicQuery(text: string) {
  if (/\b(policy|policies|internal|payroll|leave|reimbursement|confidential)\b/i.test(text)) return '';
  if (/wi[- ]?fi/i.test(text)) return 'site:support.microsoft.com Windows Wi-Fi troubleshooting';
  const products = ['Microsoft Teams', 'Teams', 'Slack', 'Microsoft 365', 'Outlook', 'Gmail', 'Google Drive',
    'Zoom', 'Windows', 'macOS', 'Chrome', 'GitHub', 'Azure', 'AWS', 'VPN', 'DNS', 'WiFi', 'Linux'];
  const product = products.find(p => new RegExp('\\b' + p + '\\b', 'i').test(text));
  if (!product) return '';
  const topic = /outage|down|status/i.test(text) ? 'service status' :
    /version|update|latest/i.test(text) ? 'latest release' : 'troubleshooting guide';
  return product + ' ' + topic;
}
