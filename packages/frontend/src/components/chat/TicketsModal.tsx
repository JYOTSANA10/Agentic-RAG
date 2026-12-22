import TicketActivity from '../TicketActivity';
import { useState,useEffect,useRef } from 'react';
import { Ticket, X, Loader2, LifeBuoy, Check, Copy } from 'lucide-react';
import type { Ticket as TicketData } from '../../api/tickets';

interface TicketsModalProps {
  open: boolean;
  onClose: () => void;
  tickets: TicketData[] | null;
  loading: boolean;
  refresh:()=>void;
}

type FilterTab = 'reopened' | 'all' | 'open' | 'in_progress' | 'resolved';

export default function TicketsModal({ open, onClose, tickets, loading, refresh }: TicketsModalProps) {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(open)dialog.current?.showModal();},[open]);
  if (!open) return null;

  const list = tickets ?? [];
  const counts = {
    all: list.length,
    reopened:list.filter(t=>t.status==='reopened').length,
    open: list.filter((t) => t.status === 'open').length,
    in_progress: list.filter((t) => t.status === 'in_progress').length,
    resolved: list.filter((t) => t.status === 'resolved').length,
  };

  const filtered = filter === 'all' ? list : list.filter((t) => t.status === filter);

  async function handleCopyRef(ref: string) {
    await navigator.clipboard.writeText(`#${ref}`);
    setCopiedRef(ref);
    setTimeout(() => setCopiedRef(null), 1600);
  }

  return (
    <dialog ref={dialog} onCancel={onClose} className="bg-transparent text-slate-100 w-[96%] max-w-2xl backdrop:bg-black/70">
      <div className="glass-card rounded-2xl shadow-2xl shadow-black/70 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-fade-up relative">
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/90 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-400/25">
              <Ticket className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">IT Support Incident Tracker</h3>
              <p className="text-[11px] text-slate-400">Your requests and updates</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Filter Bar */}
        <div className="px-5 py-3 border-b border-slate-800/70 bg-slate-950/40 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { key: 'all', label: 'All Tickets' },
              { key: 'open', label: 'Open' },
              { key: 'in_progress', label: 'In Progress' },
              { key: 'resolved', label: 'Resolved' },{key:'reopened',label:'Reopened'},
            ] as { key: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-slate-900/90 text-slate-300">
                {counts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 scrollbar-thin">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-14 text-slate-400 text-xs">
              <Loader2 className="w-6 h-6 text-cyan-400 animate-spin mb-2.5" />
              <span>Loading incident tickets...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-14 px-4">
              <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto mb-3">
                <LifeBuoy className="w-6 h-6 text-slate-500" />
              </div>
              <p className="text-sm font-semibold text-slate-200 mb-1">
                {list.length === 0 ? 'No Tickets Submitted Yet' : `No ${filter.replace('_', ' ')} tickets`}
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                When an IT troubleshooting issue cannot be resolved automatically from the knowledge base, click{' '}
                <strong className="text-slate-200">Review IT ticket</strong> to escalate directly here.
              </p>
            </div>
          ) : (
            filtered.map((t) => {
              const priColor =
                t.priority === 'P1'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                  : t.priority === 'P2'
                  ? 'bg-orange-500/15 text-orange-300 border-orange-500/35'
                  : t.priority === 'P3'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-slate-500/15 text-slate-300 border-slate-500/35';

              const statusColor =
                t.status === 'open'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : t.status === 'in_progress'
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                  : 'bg-slate-500/15 text-slate-400 border-slate-600/35';

              return (
                <div
                  key={t.id}
                  className="p-4 rounded-xl bg-slate-900/75 border border-slate-800/90 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleCopyRef(t.ticketRef)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-white bg-slate-950/80 border border-slate-800 hover:border-cyan-400/40 px-2 py-0.5 rounded-md transition-colors"
                        title="Copy ticket reference"
                      >
                        #{t.ticketRef}
                        {copiedRef === t.ticketRef ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-500" />
                        )}
                      </button>
                      <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${priColor}`}>
                        {t.priority}
                      </span>
                      <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded-full border ${statusColor}`}>
                        {t.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {new Date(t.createdAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 font-medium leading-relaxed break-words">
                    {t.question}
                    {t.resolution && <span className="block mt-2 text-emerald-300 break-words">Resolution · {t.resolution}</span>}
                  </p>
                  <TicketActivity employee id={t.id} onChange={refresh}/>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800/80 bg-slate-950/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
