import { useState } from 'react';
import {
  Cpu,
  User,
  Globe,
  Database,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  AlertTriangle,
  LifeBuoy,
  CheckCircle2,
  Copy,
  Check,
  Layers,
  Tag,
  Ticket,
  Loader2,
  Clock,
  FileText,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { Message, Citation, TraceStep, IntentType } from '../../api/chat';

const INTENT_LABELS: Record<IntentType, { label: string; color: string }> = {
  greeting:                { label: 'Greeting',        color: 'bg-sky-500/10 text-sky-300 border-sky-400/25' },
  general_conversation:    { label: 'General Chat',    color: 'bg-purple-500/10 text-purple-300 border-purple-400/25' },
  it_support:              { label: 'IT Support',      color: 'bg-cyan-500/10 text-cyan-300 border-cyan-400/25' },
  company_policy:          { label: 'Company Policy',  color: 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25' },
  technical_troubleshooting: { label: 'Technical',     color: 'bg-orange-500/10 text-orange-300 border-orange-400/25' },
  external_information:    { label: 'External Info',   color: 'bg-amber-500/10 text-amber-300 border-amber-400/25' },
  unknown:                 { label: 'General',         color: 'bg-slate-500/10 text-slate-300 border-slate-500/25' },
};

function IntentBadge({ intent }: { intent?: IntentType }) {
  if (!intent) return null;
  const cfg = INTENT_LABELS[intent] || INTENT_LABELS.unknown;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-mono font-medium ${cfg.color}`}>
      <Tag className="w-2.5 h-2.5" />
      {cfg.label}
    </span>
  );
}

function SourceBadge({ sourceType }: { sourceType?: string }) {
  if (!sourceType || sourceType === 'none') return null;
  if (sourceType === 'web') {
    return (
      <div className="space-y-2 mt-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 bg-amber-500/10 text-amber-300 font-medium rounded-full border border-amber-400/25">
          <Globe className="w-3 h-3 text-amber-400" /> External Web Search (Tavily Fallback)
        </span>
        <div className="flex items-start gap-2 text-[11px] text-amber-200/90 bg-amber-500/10 rounded-xl px-3 py-2 border border-amber-400/25 leading-relaxed">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>
            <strong className="text-amber-200">External Guidance Notice:</strong> Synthesized from public web sources. Verify internal policy changes with your IT administrator.
          </span>
        </div>
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 bg-emerald-500/10 text-emerald-300 font-medium rounded-full border border-emerald-400/25">
      <Database className="w-3 h-3 text-emerald-400" /> Verified Internal Knowledge Base
    </span>
  );
}

function CitationsPanel({ citations, sourceType }: { citations: Citation[]; sourceType?: string }) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  if (!citations?.length || !sourceType || sourceType === 'none') return null;

  // Deduplicate & merge by resource identity (URL or normalized source filename),
  // ignoring vector chunk IDs so identical/duplicate Pinecone chunks never render twice.
  const resourceMap = new Map<string, Citation>();
  for (const c of citations) {
    const resourceKey = (c.url || '').trim().toLowerCase() || (c.source || '').trim().toLowerCase();
    const existing = resourceMap.get(resourceKey);
    if (!existing) {
      resourceMap.set(resourceKey, { ...c });
      continue;
    }

    const existingNorm = existing.excerpt.replace(/\s+/g, ' ').trim().toLowerCase();
    const currentNorm = c.excerpt.replace(/\s+/g, ' ').trim().toLowerCase();
    const mergedScore = Math.max(existing.score ?? 0, c.score ?? 0);
    const mergedExcerpt =
      existingNorm.includes(currentNorm) || currentNorm.includes(existingNorm)
        ? existing.excerpt.length >= c.excerpt.length
          ? existing.excerpt
          : c.excerpt
        : `${existing.excerpt}\n\n${c.excerpt}`;

    resourceMap.set(resourceKey, {
      ...existing,
      score: existing.score !== undefined || c.score !== undefined ? mergedScore : undefined,
      excerpt: mergedExcerpt,
    });
  }
  const unique = Array.from(resourceMap.values());

  if (!unique.length) return null;

  return (
    <div className="mt-3 pt-3 border-t border-slate-800/80">
      <p className="text-[11px] font-mono font-semibold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
        <Layers className="w-3.5 h-3.5 text-cyan-400" /> Grounded Sources ({unique.length})
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {unique.slice(0, 4).map((c, i) => {
          const isExpanded = expandedIdx === i;
          const pct = c.score !== undefined ? Math.min(100, Math.max(0, Math.round(c.score * 100))) : null;
          return (
            <div
              key={i}
              className="rounded-xl bg-slate-900/75 border border-slate-800/90 hover:border-cyan-400/35 p-3 text-xs transition-colors flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                    <span className="font-semibold text-slate-100 truncate">{c.source}</span>
                  </div>
                  {c.url && (
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 font-mono text-[10px] flex-shrink-0"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {pct !== null && (
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-emerald-300">{c.score!.toFixed(2)}</span>
                  </div>
                )}

                <p className={`text-slate-400 leading-relaxed ${isExpanded ? '' : 'line-clamp-3'}`}>
                  {c.excerpt}
                </p>
              </div>

              {c.excerpt.length > 140 && (
                <button
                  onClick={() => setExpandedIdx(isExpanded ? null : i)}
                  className="self-start text-[10px] font-mono text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  {isExpanded ? 'Show less' : 'Inspect excerpt'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const STEP_STATUS_ICONS: Record<TraceStep['status'], React.ReactNode> = {
  done:    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
  skipped: <span className="w-3 h-3 rounded-full border-2 border-slate-600 inline-block" />,
  running: <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />,
  error:   <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />,
};

function TracePanel({ trace }: { trace: TraceStep[] }) {
  const [open, setOpen] = useState(false);
  if (!trace?.length) return null;

  const totalMs = trace.reduce((sum, t) => sum + (t.durationMs ?? 0), 0);

  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-2 text-[11px] font-mono text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/15 border border-cyan-400/25 px-3 py-1.5 rounded-lg transition-colors"
      >
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>LangGraph Trace · {trace.length} nodes</span>
        {totalMs > 0 && (
          <span className="text-slate-400 border-l border-cyan-400/20 pl-2 flex items-center gap-1">
            <Clock className="w-3 h-3 text-cyan-400" />
            {totalMs}ms
          </span>
        )}
      </button>

      {open && (
        <div className="mt-2.5 rounded-xl bg-slate-950/75 border border-slate-800/90 p-3.5 space-y-2.5 animate-fade-up">
          {trace.map((t, i) => {
            const pct = totalMs > 0 && t.durationMs ? Math.max(6, Math.round((t.durationMs / totalMs) * 100)) : 0;
            return (
              <div key={i} className="relative pl-5 border-l border-slate-800 last:border-l-transparent pb-1">
                <div className="absolute -left-[7px] top-0.5 bg-[#060913] rounded-full">
                  {STEP_STATUS_ICONS[t.status ?? 'done']}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-100">{t.step}</span>
                  {t.durationMs !== undefined && (
                    <span className="text-[10px] font-mono text-cyan-300">{t.durationMs}ms</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{t.detail}</p>
                {pct > 0 && (
                  <div className="mt-1.5 h-1 bg-slate-900 rounded-full overflow-hidden max-w-xs">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-800/80 text-slate-400 hover:text-slate-200 transition-colors text-[11px]"
      title="Copy answer"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-emerald-400 font-mono text-[10px]">Copied</span>
        </>
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
    </button>
  );
}

const PRIORITY_COLORS = {
  P1: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  P2: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  P3: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  P4: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
};

const PRIORITY_LABELS = {
  P1: 'P1 · Critical',
  P2: 'P2 · High',
  P3: 'P3 · Standard',
  P4: 'P4 · Low',
};

function EscalationBanner({
  message,
  onEscalate,
  isLoading,
  escalatedRef,
}: {
  message: Message;
  onEscalate: (msg: Message) => void;
  isLoading: boolean;
  escalatedRef?: string;
}) {
  const showEscalate =
    message.needsEscalation === true ||
    (message.sourceType === 'none' &&
      (message.intent === 'it_support' || message.intent === 'technical_troubleshooting'));

  if (!showEscalate) return null;

  const priority = message.escalationPriority ?? 'P3';

  if (escalatedRef) {
    return (
      <div className="mt-3 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>
            Incident ticket <strong className="font-mono text-emerald-300">#{escalatedRef}</strong> dispatched to IT Help Desk.
          </span>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
          OPEN
        </span>
      </div>
    );
  }

  return (
    <div className="mt-3 p-3.5 rounded-xl bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-transparent border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div className="flex items-start sm:items-center gap-2.5 text-slate-200">
        <div className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 flex-shrink-0">
          <LifeBuoy className="w-4 h-4 text-rose-400" />
        </div>
        <div>
          <p className="font-medium text-white">Need human IT intervention?</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Create a tracked incident ticket with full context.{' '}
            <span className={`inline-block ml-1 text-[10px] px-2 py-0.5 rounded-full border font-mono font-semibold ${PRIORITY_COLORS[priority]}`}>
              {PRIORITY_LABELS[priority]}
            </span>
          </p>
        </div>
      </div>
      <button
        onClick={() => onEscalate(message)}
        disabled={isLoading}
        className="bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-400 hover:to-orange-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold px-3.5 py-2 rounded-xl flex-shrink-0 transition-all shadow-lg shadow-rose-500/20 flex items-center justify-center gap-1.5"
      >
        {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ticket className="w-3.5 h-3.5" />}
        {isLoading ? 'Creating Ticket...' : 'Create IT Ticket'}
      </button>
    </div>
  );
}

export default function MessageBubble({
  message,
  onEscalate,
  ticketLoading,
  escalatedRef,
}: {
  message: Message;
  onEscalate: (msg: Message) => void;
  ticketLoading: Set<string>;
  escalatedRef?: string;
}) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end mb-6 animate-fade-up">
        <div className="flex items-start gap-3 max-w-[85%] sm:max-w-[75%]">
          <div className="rounded-2xl rounded-tr-sm px-4 py-3 bg-gradient-to-br from-cyan-500/90 to-indigo-600/95 text-white shadow-lg shadow-cyan-500/10 border border-cyan-300/20">
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          </div>
          <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5 text-cyan-300">
            <User className="w-4 h-4" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start mb-7 animate-fade-up">
      <div className="flex items-start gap-3 max-w-[95%] sm:max-w-[85%] w-full">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 p-[1px] flex-shrink-0 mt-0.5 shadow-lg shadow-cyan-500/15">
          <div className="w-full h-full rounded-[11px] bg-[#070C18] flex items-center justify-center">
            <Cpu className="w-4 h-4 text-cyan-300" />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="glass-card rounded-2xl rounded-tl-sm px-5 py-4 shadow-xl shadow-black/30">
            {/* Top metadata strip */}
            <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800/80 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-white">Sentinel Copilot</span>
                <IntentBadge intent={message.intent} />
                {message.sourceType && message.sourceType !== 'none' && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      message.sourceType === 'web'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-400/25'
                        : 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25'
                    }`}
                  >
                    {message.sourceType === 'web' ? 'Web Grounded' : 'KB Grounded'}
                  </span>
                )}
              </div>
              <CopyButton text={message.content} />
            </div>

            {/* Markdown Body */}
            <div className="markdown-body">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>

            {/* Source Trust Banner */}
            <SourceBadge sourceType={message.sourceType} />

            {/* Grounded Citations */}
            <CitationsPanel citations={message.citations} sourceType={message.sourceType} />

            {/* LangGraph Execution Trace */}
            <TracePanel trace={message.traceSteps} />

            {/* IT Escalation */}
            <EscalationBanner
              message={message}
              onEscalate={onEscalate}
              isLoading={ticketLoading.has(message.id)}
              escalatedRef={escalatedRef}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
