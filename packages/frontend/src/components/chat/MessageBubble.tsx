import api from '../../api/client';
import { useState } from 'react';
import {
  Cpu,
  User,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  LifeBuoy,
  CheckCircle2,
  Copy,
  Check,
  Layers,
  Ticket,
  Loader2,
  Clock,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import type { Message, TraceStep } from '../../api/chat';

function Answer({ message }: { message: Message }) {
  const [open, setOpen] = useState<number>();
  const [rating, setRating] = useState(message.feedback);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [reason,setReason]=useState(message.reason||'');
  async function rate(feedback: string) {
    setSaving(true);
    setError(false);
    try {
      await api.patch('/chat/messages/' + message.id + '/feedback', { feedback,reason });
      setRating(feedback);
    } catch { setError(true); }
    finally { setSaving(false); }
  }
  const markdown = message.content.replace(/\[(\d+)\](?!\()/g, (_, id) => '[' + id + '](#source-' + id + ')');
  return <>
    <div className="markdown-body break-words">
      <ReactMarkdown components={{
        img: () => null,
        a: ({ href, children }) => {
          const n = Number(href?.match(/^#source-(\d+)$/)?.[1]);
          return message.citations[n - 1] ?
            <button className="text-cyan-300 font-semibold" onClick={() => setOpen(n)} aria-label={'Show source ' + n}>[{n}]</button> :
            <span>{children}</span>;
        },
      }}>{markdown}</ReactMarkdown>
    </div>
    {message.citations.map((c, i) => <div key={i} className="mt-3 border-t border-slate-800 pt-2 text-xs">
      <button aria-expanded={open === i + 1} className="text-left text-cyan-300 break-all" onClick={() => setOpen(open === i + 1 ? undefined : i + 1)}>
        [{i + 1}] {c.source} {c.excerpt.match(/^## (.+)$/m)?.[1]} · {open === i + 1 ? 'Hide excerpt' : 'Read excerpt'}
      </button>
      {open === i + 1 && <div className="mt-2 leading-5 text-slate-300 whitespace-pre-wrap break-words"><mark className="bg-cyan-900/40 text-cyan-100">{c.excerpt.trim()}</mark>
        {c.url?.startsWith('https://') && <a href={c.url} target="_blank" rel="noreferrer" className="block text-cyan-300 break-all">{c.url}</a>}
      </div>}
    </div>)}
    {!message.id.startsWith('err-') && <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400">
      Was this helpful?
      {['helpful', 'unhelpful'].map(value => <button key={value} disabled={saving} aria-pressed={rating === value}
        className={rating === value ? 'text-cyan-300 underline' : 'text-slate-300'} onClick={() => rate(value)}>
        {value === 'helpful' ? 'Helpful' : 'Not helpful'}
      </button>)}
      {rating==='unhelpful'&&<div className="w-full"><input className="field" aria-label="Optional feedback reason" maxLength={300} placeholder="What was missing? (optional)" value={reason} onChange={e=>setReason(e.target.value)}/><button disabled={saving} className="quiet" onClick={()=>rate('unhelpful')}>Save reason</button></div>}
      {error && <span role="alert">Couldn’t save feedback.</span>}
    </div>}
  </>;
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
        <span>Developer trace · {trace.length} nodes</span>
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
  const showEscalate = message.needsEscalation || !!escalatedRef || message.sourceType==='none' && (message.intent==='it_support'||message.intent==='technical_troubleshooting');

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
          SUBMITTED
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
          <p className="font-medium text-white">Still need help?</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Review the details before sending.{' '}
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
        {isLoading ? 'Creating Ticket...' : 'Review IT ticket'}
      </button>
    </div>
  );
}

function Guidance({message,onEscalate}:{message:Message;onEscalate:(m:Message)=>void}){
  const steps=message.citations.flatMap(c=>c.excerpt.split('\n').filter(line=>/^Step: (Check |Confirm |Try |Reopen |Select |Play )/i.test(line)).map(s=>s.slice(6))).filter(s=>!/(delete|reset|install|disable|erase|format|password|download|https?:|run |execute|sudo|command)/i.test(s)).slice(0,10);
  const [attempts,setAttempts]=useState<string[]>(JSON.parse(message.guide||'[]'));
  const [active,setActive]=useState(false);
  const [done,setDone]=useState(message.resolved);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState(false);
  async function record(value:string){
    const next=value==='resolved'?attempts:attempts.concat(value);
    const resolved=value==='resolved'||value==='working';
    setSaving(true);setError(false);
    try{
      await api.patch('/chat/messages/'+message.id+'/progress',{guide:next,resolved});
      setAttempts(next);setDone(resolved);
    }catch{setError(true);}finally{setSaving(false);}
  }
  if(done)return <p className="text-emerald-300 text-sm">Marked resolved</p>;
  const i=attempts.length;
  return <div className="mt-3 text-sm">
    {error&&<p role="alert">Could not save progress.</p>}
    {steps.length>0&&message.sourceType==='internal'&&(!active?<button className="quiet mr-4" onClick={()=>setActive(true)}>Guided troubleshooting</button>:
      <fieldset disabled={saving} className="p-3 rounded-lg bg-slate-900">
        {i<steps.length?<><p>Step {i+1} of {steps.length} · {steps[i]}</p>
          {['working','failed','skip'].map((v,j)=><button className="quiet mr-4" key={v} onClick={()=>record(v)}>{['Working','Not working','Skip'][j]}</button>)}</>:
          <button className="quiet mr-4" onClick={()=>onEscalate(message)}>Ask IT for help</button>}
        <button className="text-slate-300" onClick={()=>setActive(false)}>Exit</button>
      </fieldset>)}
    <button disabled={saving} className="quiet" onClick={()=>record('resolved')}>This solved my issue</button>
  </div>;
}

export default function MessageBubble({
  onAsk, developer, prompt, disabled,
  message,
  onEscalate,
  ticketLoading,
  escalatedRef,
}: {
  message: Message;
  onEscalate: (msg: Message) => void;
  ticketLoading: Set<string>;
  onAsk:(text:string)=>void; developer:boolean; prompt?:string; disabled:boolean;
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
                {message.sourceType && message.sourceType !== 'none' && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      message.sourceType === 'web'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-400/25'
                        : 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25'
                    }`}
                  >
                    {message.sourceType === 'web' ? 'Public web' : 'Company guides'}
                  </span>
                )}
              </div>
              <CopyButton text={message.content} />
            </div>

            <Answer message={message} />
            {developer && message.traceSteps.length > 0 && <><TracePanel trace={message.traceSteps} />
              {message.citations.map((c,i)=><small className="text-slate-400" key={i}> [{i+1}] similarity {c.score?.toFixed(3)}</small>)}</>}
            <p className="text-xs text-slate-400 mt-2">{new Date(message.createdAt).toLocaleString()}</p>
            {prompt&&<button disabled={disabled} className="quiet mr-4" onClick={()=>onAsk(prompt)}>{message.id.startsWith('err-')||message.sourceType==='none'?'Retry':'Regenerate answer'}</button>}
            {!!message.citations.length && <>
              <button disabled={disabled} className="quiet" onClick={()=>onAsk(message.intent==='company_policy'?'Are there exceptions to that policy?':'What should I try if that does not work?')}>{message.intent==='company_policy'?'Ask about exceptions':'What if that doesn’t work?'}</button>
              {!escalatedRef&&<Guidance message={message} onEscalate={onEscalate}/>}
            </>}

            {!escalatedRef && !message.needsEscalation && message.sourceType!=='none' && (message.intent==='it_support'||message.intent==='technical_troubleshooting') &&
              <details><summary className="quiet cursor-pointer">Still need help?</summary>
                <button className="action" onClick={()=>onEscalate(message)}>Review IT ticket</button></details>}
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
