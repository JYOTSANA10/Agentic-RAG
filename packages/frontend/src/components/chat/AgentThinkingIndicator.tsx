import { useEffect, useState } from 'react';
import { Cpu, CheckCircle2, Loader2 } from 'lucide-react';

const STAGES = [
  'Classifying query intent & trust boundary',
  'Generating 384d BGE-Small semantic embedding',
  'Querying Pinecone enterprise vector index',
  'Grading retrieved chunks & rewriting if needed',
  'Synthesizing grounded citation response',
];

export default function AgentThinkingIndicator() {
  const [stageIdx, setStageIdx] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    const stageTimer = setInterval(() => {
      setStageIdx((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 950);

    return () => {
      clearInterval(timer);
      clearInterval(stageTimer);
    };
  }, []);

  return (
    <div className="flex justify-start mb-6 animate-fade-up">
      <div className="flex items-start gap-3 max-w-xl w-full">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 p-[1px] flex-shrink-0 mt-0.5 shadow-lg shadow-cyan-500/15">
          <div className="w-full h-full rounded-[11px] bg-[#070C18] flex items-center justify-center">
            <Cpu className="w-4 h-4 text-cyan-300 animate-pulse" />
          </div>
        </div>

        <div className="glass-card rounded-2xl rounded-tl-sm p-4 flex-1 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-cyan-400/60 via-indigo-400/60 to-transparent" />

          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
              <span className="text-xs font-semibold text-white">LangGraph Agent Orchestrating</span>
            </div>
            <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 px-2 py-0.5 rounded-full">
              {(elapsedMs / 1000).toFixed(1)}s
            </span>
          </div>

          <div className="space-y-1.5">
            {STAGES.map((label, idx) => {
              const isDone = idx < stageIdx;
              const isActive = idx === stageIdx;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 text-xs transition-opacity duration-200 ${
                    idx > stageIdx ? 'opacity-35' : 'opacity-100'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  ) : isActive ? (
                    <span className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping absolute" />
                      <span className="w-2 h-2 rounded-full bg-cyan-400 relative" />
                    </span>
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-700 flex-shrink-0" />
                  )}
                  <span className={isActive ? 'text-cyan-200 font-medium' : isDone ? 'text-slate-300' : 'text-slate-500'}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
