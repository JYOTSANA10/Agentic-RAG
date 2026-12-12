import {
  Cpu,
  Database,
  GitBranch,
  Globe,
  ShieldCheck,
  Sparkles,
  Ticket,
  CheckCircle2,
} from 'lucide-react';

const PIPELINE_STEPS = [
  {
    icon: Sparkles,
    title: 'Intent Classifier',
    sub: 'Routes greetings, IT ops, policy & web queries',
    badge: 'Node 01',
    accent: 'text-cyan-300 bg-cyan-500/10 border-cyan-400/25',
  },
  {
    icon: Database,
    title: 'Pinecone Vector Retrieval',
    sub: 'BGE-Small 384d semantic search over enterprise KB',
    badge: 'Node 02',
    accent: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/25',
  },
  {
    icon: GitBranch,
    title: 'Evidence Grader & Rewriter',
    sub: 'Self-correcting query loop prevents weak answers',
    badge: 'Node 03',
    accent: 'text-indigo-300 bg-indigo-500/10 border-indigo-400/25',
  },
  {
    icon: Globe,
    title: 'Tavily Fallback & Escalation',
    sub: 'Live web fallback or instant P1–P4 IT ticket dispatch',
    badge: 'Node 04',
    accent: 'text-amber-300 bg-amber-500/10 border-amber-400/25',
  },
];

const TECH_STACK = [
  'LangGraph.js',
  'Groq Qwen3',
  'Pinecone 384d',
  'Xenova BGE',
  'Tavily Search',
  'Prisma + Express',
];

export default function BrandShowcasePanel() {
  return (
    <div className="hidden lg:flex lg:w-[54%] relative flex-col justify-between p-10 xl:p-14 overflow-hidden border-r border-slate-800/80 bg-[#050811]">
      {/* Ambient Layers */}
      <div className="absolute inset-0 bg-neural-grid opacity-80 pointer-events-none" />
      <div className="absolute inset-0 bg-radial-aurora pointer-events-none" />
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl animate-pulse-glow pointer-events-none" />
      <div className="absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-indigo-500/10 blur-3xl animate-pulse-glow pointer-events-none" />

      {/* Top Brand Header */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 p-[1px] shadow-lg shadow-cyan-500/20">
            <div className="w-full h-full rounded-[11px] bg-[#070B17] flex items-center justify-center">
              <Cpu className="w-5 h-5 text-cyan-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-white text-base">Sentinel IT Copilot</span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
                v2.0
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">Enterprise Agentic RAG Architecture</p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-surface text-xs text-emerald-300 font-medium">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          LangGraph Ready
        </div>
      </div>

      {/* Center Hero & Pipeline Card */}
      <div className="relative z-10 my-auto py-8 max-w-xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/25 text-indigo-300 text-xs font-medium mb-5">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          Zero-Hallucination Grounded Retrieval &amp; Escalation
        </div>

        <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-white leading-[1.15] mb-4">
          Autonomous IT Support,{' '}
          <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-indigo-400 bg-clip-text text-transparent">
            Engineered with Self-Correcting RAG.
          </span>
        </h1>

        <p className="text-sm xl:text-base text-slate-400 leading-relaxed mb-8">
          Every employee query passes through intent classification, semantic vector retrieval, relevance grading, and automated query rewriting — returning verified citations or dispatching real IT incidents.
        </p>

        {/* Visual Pipeline Telemetry Preview */}
        <div className="glass-card rounded-2xl p-5 shadow-2xl shadow-black/50 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/90">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              LangGraph Execution Graph
            </span>
            <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Citation Grounded
            </span>
          </div>

          <div className="grid gap-2.5">
            {PIPELINE_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700/90 transition-colors"
                >
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 ${step.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-100">{step.title}</p>
                      <span className="text-[10px] font-mono text-slate-500">{step.badge}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{step.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80">
            <span className="flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-rose-400" />
              Persistent Prisma Incident Escalation
            </span>
            <span className="font-mono text-cyan-400">RBAC · Rate-Limited</span>
          </div>
        </div>
      </div>

      {/* Bottom Stack Strip */}
      <div className="relative z-10 flex flex-wrap items-center gap-2">
        {TECH_STACK.map((tech) => (
          <span
            key={tech}
            className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-900/80 border border-slate-800 text-slate-400"
          >
            {tech}
          </span>
        ))}
      </div>
    </div>
  );
}
