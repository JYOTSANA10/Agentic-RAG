import {
  Cpu,
  Database,
  GitBranch,
  Globe,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  Lock,
  Calendar,
  Wifi,
  Activity,
} from 'lucide-react';

interface EmptyStateWelcomeProps {
  onSelectPrompt: (prompt: string) => void;
}

const PIPELINE_NODES = [
  { label: 'Intent', sub: 'Router', icon: Sparkles, color: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10' },
  { label: 'Pinecone', sub: '384d KB', icon: Database, color: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10' },
  { label: 'Grader', sub: 'Self-Fix', icon: GitBranch, color: 'text-indigo-300 border-indigo-400/30 bg-indigo-500/10' },
  { label: 'Tavily', sub: 'Web Fallback', icon: Globe, color: 'text-amber-300 border-amber-400/30 bg-amber-500/10' },
  { label: 'Grounded', sub: 'Verified', icon: ShieldCheck, color: 'text-sky-300 border-sky-400/30 bg-sky-500/10' },
];

const SMART_PROMPTS = [
  {
    category: 'Security Policy',
    route: 'Internal KB',
    icon: Lock,
    accent: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/20',
    question: 'Is MFA mandatory for all employees?',
  },
  {
    category: 'HR & Operations',
    route: 'Company Policy',
    icon: Calendar,
    accent: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
    question: 'What is the annual leave carry-forward policy?',
  },
  {
    category: 'IT Troubleshooting',
    route: 'Support & Ticket',
    icon: Wifi,
    accent: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/20',
    question: 'How do I set up the company VPN from home?',
  },
  {
    category: 'Live Cloud Status',
    route: 'Web Fallback',
    icon: Activity,
    accent: 'text-amber-300 bg-amber-500/10 border-amber-500/20',
    question: 'What is the latest Microsoft Teams service status?',
  },
];

export default function EmptyStateWelcome({ onSelectPrompt }: EmptyStateWelcomeProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-full max-w-3xl mx-auto px-2 py-8 animate-fade-up">
      {/* Center Emblem */}
      <div className="relative mb-5">
        <div className="absolute -inset-3 rounded-3xl bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-indigo-500/25 blur-xl animate-pulse-glow pointer-events-none" />
        <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 p-[1px] shadow-2xl shadow-cyan-500/20">
          <div className="w-full h-full rounded-[15px] bg-[#070C18] flex items-center justify-center">
            <Cpu className="w-8 h-8 text-cyan-300" />
          </div>
        </div>
      </div>

      {/* Headline */}
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-cyan-300 text-[11px] font-mono mb-3">
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
        LangGraph v2 · Self-Correcting Agentic RAG
      </div>

      <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-center text-white mb-2.5">
        How can{' '}
        <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-400 bg-clip-text text-transparent">
          Sentinel Copilot
        </span>{' '}
        help today?
      </h2>

      <p className="text-sm text-slate-400 text-center max-w-xl leading-relaxed mb-7">
        Ask about IT incidents, security policies, or cloud status. Every query is classified, retrieved with relevance grading, and strictly grounded in verified citations.
      </p>

      {/* Interactive Architecture Strip */}
      <div className="w-full glass-card rounded-2xl p-4 mb-7">
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Autonomous Orchestration Pipeline
          </span>
          <span className="text-[10px] font-mono text-emerald-400">
            Evidence-Verified · Zero Fabrication
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PIPELINE_NODES.map((node, idx) => {
            const Icon = node.icon;
            return (
              <div
                key={node.label}
                className="relative flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-900/75 border border-slate-800/90"
              >
                <div className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 ${node.color}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-100 leading-tight truncate">
                    {idx + 1}. {node.label}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 truncate">{node.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2x2 Bento Smart Prompts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
        {SMART_PROMPTS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.question}
              onClick={() => onSelectPrompt(item.question)}
              className="group text-left glass-card hover:border-cyan-400/45 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-cyan-500/10 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <span className={`p-1.5 rounded-lg border ${item.accent}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-300">{item.category}</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-slate-400 group-hover:text-cyan-300 group-hover:border-cyan-400/30 transition-colors">
                  {item.route}
                </span>
              </div>

              <div className="flex items-end justify-between gap-2">
                <p className="text-sm font-medium text-slate-100 group-hover:text-white leading-snug">
                  {item.question}
                </p>
                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all flex-shrink-0" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
