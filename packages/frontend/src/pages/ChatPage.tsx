import api from '../api/client';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Send,
  Loader2,
  Globe,
  Plus,
  LogOut,
  Settings,
  AlertTriangle,
  CheckCircle2,
  Ticket,
  PanelLeft,
  Search,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuthStore } from '../store/auth';
import {
  sendChat,
  getConversations,
  getConversation,
  type Message,
  type Conversation,
} from '../api/chat';
import { createTicket, getMyTickets, type Ticket as TicketData } from '../api/tickets';
import MessageBubble from '../components/chat/MessageBubble';
import EmptyStateWelcome from '../components/chat/EmptyStateWelcome';
import AgentThinkingIndicator from '../components/chat/AgentThinkingIndicator';
import TicketsModal from '../components/chat/TicketsModal';

export default function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const request=useRef<AbortController>();
  const [developer,setDeveloper]=useState(false);
  const [loading, setLoading] = useState(false);
  const [allowWeb, setAllowWeb] = useState(false);
  const [verified, setVerified] = useState('');
  const [stage, setStage] = useState('Reading your question');
  const [draft, setDraft] = useState<{ msg: Message; question: string; description: string; device:string; attempted:string; error:string; outcome:string }>();
  const [summarizing, setSummarizing] = useState(false);
  const ticketDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (draft && !ticketDialog.current?.open) ticketDialog.current?.showModal();
    if (!draft) ticketDialog.current?.close();
  }, [draft]);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 1024px)');
    const sync=()=>setSidebarOpen(media.matches);
    media.addEventListener('change',sync);
    return ()=>media.removeEventListener('change',sync);
  },[]);
  const [ticketToast, setTicketToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [ticketLoading, setTicketLoading] = useState<Set<string>>(new Set());
  const [escalatedTickets, setEscalatedTickets] = useState<Record<string, string>>({});
  const [myTickets, setMyTickets] = useState<TicketData[] | null>(null);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [showTicketsModal, setShowTicketsModal] = useState(false);

  async function editHistory(c:Conversation,action:string){
    const path='/chat/conversations/'+c.id;
    try{
      if(action==='delete'){
        if(!confirm('Delete this conversation and its messages? Submitted tickets stay available.'))return;
        await api.delete(path);
        if(conversationId===c.id)navigate('/chat');
      } else if(action==='pin') await api.patch(path,{pinned:!c.pinned});
      else {
        const title=prompt('Conversation title',c.title)?.trim();
        if(!title)return;
        await api.patch(path,{title});
      }
      setConversations(await getConversations());
    }catch{setErrorToast('Could not update history.');setTimeout(()=>setErrorToast(null),4000);}
  }
  useEffect(()=>()=>request.current?.abort(),[conversationId]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    getConversations().then(setConversations).catch(console.error);
    getMyTickets().then(setMyTickets).catch(console.error);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (conversationId) {
      getConversation(conversationId)
        .then((c) => { if (!cancelled) setMessages(c.messages || []); })
        .catch(console.error);
    } else {
      setMessages([]);
    }
    return () => { cancelled = true; };
  }, [conversationId]);

  useEffect(() => {
    const el=bottomRef.current;
    if(el && (!verified || el.getBoundingClientRect().top<window.innerHeight+160)) el.scrollIntoView({behavior:'instant'});
  }, [messages, loading, verified]);

  // Auto-resize composer textarea smoothly
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const filteredConversations = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, historySearch]);

  const handleSend = useCallback(
    async (customText?: string) => {
      const q = (customText || input).trim();
      if (!q || loading || request.current) return;
      const active=new AbortController();
      request.current=active;
      setInput('');
      setVerified('');
      setStage('Reading your question');
      setLoading(true);

      const tempMsg: Message = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content: q,
        citations: [],
        traceSteps: [],
        createdAt: new Date().toISOString(),
      };
      setMessages((p) => [...p, tempMsg]);

      try {
        const result = await sendChat(q, conversationId, allowWeb, setStage, setVerified, active.signal);
        if (!conversationId) {
          navigate(`/chat/${result.conversationId}`, { replace: true });
          setConversations((p) => [
            {
              id: result.conversationId,
              title: q.slice(0, 60),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...p,
          ]);
        }
        setMessages((p) => [
          ...p,
          {
            id: result.messageId,
            role: 'assistant',
            content: result.answer,
            sourceType: result.sourceType,
            intent: result.intent,
            citations: result.citations,
            traceSteps: result.trace,
            needsEscalation: result.needsEscalation,
            escalationPriority: result.escalationPriority,
            createdAt: new Date().toISOString(),
          },
        ]);
      } catch (err: unknown) {
        const errorMsg = active.signal.aborted ? 'Generation stopped.' : err instanceof Error ? err.message : 'Please try again.';
        setMessages((p) => [
          ...p,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: errorMsg,
            citations: [],
            traceSteps: [],
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        request.current=undefined;
        setLoading(false);
        inputRef.current?.focus();
      }
    },
    [input, loading, conversationId, allowWeb, navigate],
  );

  function handleEscalate(msg: Message) {
    const idx = messages.findIndex(m => m.id === msg.id);
    const question = messages[idx - 1]?.content || '';
    const device=question.match(/\b(?:windows(?: 1[01])?|macos|macbook|laptop|iphone|android|linux)\b/i)?.[0]||'';
    const error=question.match(/(?:error|message)[: ]+([^.!?]+)/i)?.[1]||'';
    const attempted=question.split(/[.!?]/).filter(s=>/tried|restarted|reinstalled|checked/i.test(s)).join('. ');
    const next={msg,question:question.slice(0,150),description:question,device,error,attempted,outcome:''};
    setDraft(next);
    void summarize(next);
  }

  async function summarize(item=draft) {
    if (!item) return;
    setSummarizing(true);
    try {
      const { data } = await api.post('/tickets/draft', { messageId: item.msg.id });
      setDraft(prev => prev?.msg.id === item.msg.id ? { ...prev, description: data.description,attempted:[prev.attempted,data.attempted].filter(Boolean).join(' ').slice(0,300) } : prev);
    } catch {
      setErrorToast('Summary unavailable. You can enter details manually.');
      setTimeout(() => setErrorToast(null), 5000);
    } finally { setSummarizing(false); }
  }

  async function submitTicket() {
      if (!draft) return;
      const { msg, question, description } = draft;
      if (ticketLoading.has(msg.id)) return;
      setTicketLoading(prev => new Set(prev).add(msg.id));
      try {
        const ticket = await createTicket({
          question, description:[description,draft.device&&'Device · '+draft.device,draft.error&&'Error · '+draft.error,draft.attempted&&'Tried · '+draft.attempted,draft.outcome&&'Outcome · '+draft.outcome].filter(Boolean).join('\n'), messageId: msg.id, priority: msg.escalationPriority || 'P3',
        });
        setDraft(undefined);
        const priority = ticket.priority ?? 'P3';
        setEscalatedTickets((prev) => ({ ...prev, [msg.id]: ticket.ticketRef }));
        setTicketToast(
          `Ticket #${ticket.ticketRef} created · Priority: ${priority} · Dispatched to IT Help Desk.`,
        );
        setTimeout(() => setTicketToast(null), 6000);
        getMyTickets().then(setMyTickets).catch(() => {});
      } catch {
        setErrorToast('Failed to create ticket. Please try again.');
        setTimeout(() => setErrorToast(null), 5000);
      } finally {
        setTicketLoading((prev) => {
          const next = new Set(prev);
          next.delete(msg.id);
          return next;
        });
      }
  }

  const handleMyTickets = useCallback(async () => {
    setShowTicketsModal(true);
    setTicketsLoading(true);
    try {
      const tickets = await getMyTickets();
      setMyTickets(tickets);
    } catch {
      // Keep existing list on transient fetch failure
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const openTicketCount = myTickets?.filter((t) => t.status !== 'resolved').length ?? 0;
  const userInitials = (user?.name || user?.email || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-dvh bg-[#060913] text-slate-100 overflow-hidden relative">
      {/* Ambient Background Layers */}
      <div className="absolute inset-0 bg-neural-grid opacity-35 pointer-events-none" />
      <div className="absolute inset-0 bg-radial-aurora opacity-75 pointer-events-none" />

      {/* Success Toast */}
      {ticketToast && (
        <div className="fixed top-4 right-4 z-50 glass-card text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-xs sm:text-sm border border-emerald-400/35 max-w-sm animate-fade-up">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span>{ticketToast}</span>
        </div>
      )}

      {/* Error Toast */}
      {errorToast && (
        <div className="fixed top-4 right-4 z-50 glass-card text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-xs sm:text-sm border border-rose-400/40 max-w-sm animate-fade-up">
          <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside aria-hidden={!sidebarOpen} style={{visibility:sidebarOpen?'visible':'hidden'}}
        className={`${
          sidebarOpen ? 'translate-x-0 w-72' : '-translate-x-full w-72 lg:translate-x-0 lg:w-0'
        } fixed lg:relative inset-y-0 left-0 z-40 transition-all duration-300 bg-[#080D1A]/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col overflow-hidden flex-shrink-0`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 p-[1px] flex-shrink-0 shadow-md shadow-cyan-500/20">
              <div className="w-full h-full rounded-[11px] bg-[#070B17] flex items-center justify-center">
                <Cpu className="w-4 h-4 text-cyan-300" />
              </div>
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm tracking-tight text-white block truncate">
                Sentinel Copilot
              </span>
              <span className="text-[10px] text-cyan-400 font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                IT support
              </span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat + Search */}
        <div className="p-3 space-y-2.5">
          <button
            onClick={() => {
              if (loading) return;
              navigate('/chat');
              setMessages([]);
              if (window.innerWidth < 1024) setSidebarOpen(false);
            }}
            className="w-full flex items-center justify-center gap-2 text-xs font-semibold bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white px-3 py-2.5 rounded-xl transition-all shadow-lg shadow-cyan-500/15"
          >
            <Plus className="w-4 h-4" /> New Conversation
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Filter sessions..."
              className="w-full bg-slate-900/70 border border-slate-800 focus:border-cyan-400/50 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1 scrollbar-thin">
          <div className="px-2 py-1 text-[10px] font-mono font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Recent Sessions</span>
            <span>{filteredConversations.length}</span>
          </div>

          {filteredConversations.length === 0 ? (
            <p className="px-2 py-4 text-[11px] text-slate-500 text-center">
              {historySearch ? 'No matching sessions' : 'No conversations yet'}
            </p>
          ) : (
            filteredConversations.map((c,i) => {
              const active = conversationId === c.id;
              const date=new Date(c.updatedAt).toLocaleDateString();
              const group=c.pinned?'Pinned':date;
              const prev=filteredConversations[i-1];
              return <div key={c.id}>
                {(!prev || group!==(prev.pinned?'Pinned':new Date(prev.updatedAt).toLocaleDateString()))&&<p className="text-slate-400 text-xs pt-3 pl-2">{group}</p>}
                <div className="flex items-center"><button disabled={loading}
                  onClick={() => {
                    if (loading) return;
                    navigate(`/chat/${c.id}`);
                    if (window.innerWidth < 1024) setSidebarOpen(false);
                  }}
                  className={`flex-1 min-w-0 text-left px-3 py-2 rounded-xl text-xs transition-all flex items-center gap-2.5 group ${
                    active
                      ? 'bg-cyan-500/15 text-white border border-cyan-400/30 shadow-sm'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <MessageSquare
                    className={`w-3.5 h-3.5 flex-shrink-0 ${
                      active ? 'text-cyan-300' : 'text-slate-600 group-hover:text-slate-400'
                    }`}
                  />
                  <span className="truncate">{c.title}</span>
                </button>
                <select disabled={loading} aria-label={'Actions for '+c.title} value="" onChange={e=>editHistory(c,e.target.value)} className="w-10 text-xs bg-slate-900 text-slate-200 py-2">
                  <option value="" disabled>•••</option><option value="rename">Rename</option><option value="pin">{c.pinned?'Unpin':'Pin'}</option><option value="delete">Delete</option>
                </select></div></div>;
            })
          )}
        </div>

        {/* Bottom Dock */}
        <div className="p-3 border-t border-slate-800/80 space-y-1.5 bg-[#060A15]/80">
          <button
            onClick={handleMyTickets}
            disabled={ticketsLoading}
            className="w-full flex items-center gap-2.5 text-xs text-slate-300 hover:text-white px-3 py-2 rounded-xl hover:bg-slate-800/70 transition-colors disabled:opacity-60"
          >
            <Ticket className="w-4 h-4 text-cyan-400" />
            <span className="font-medium">My Support Tickets</span>
            {ticketsLoading ? (
              <Loader2 className="w-3.5 h-3.5 ml-auto animate-spin text-slate-400" />
            ) : myTickets !== null ? (
              <span
                className={`ml-auto text-[10px] font-mono px-2 py-0.5 rounded-full ${
                  openTicketCount > 0
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {openTicketCount} open
              </span>
            ) : null}
          </button>

          {user?.role === 'admin' && (
            <button
              onClick={() => navigate('/admin')}
              className="w-full flex items-center gap-2.5 text-xs text-slate-300 hover:text-white px-3 py-2 rounded-xl hover:bg-slate-800/70 transition-colors"
            >
              <Settings className="w-4 h-4 text-indigo-400" />
              <span className="font-medium">Admin Console</span>

            </button>
          )}

          <div className="flex justify-between px-3"><button className="quiet" onClick={()=>navigate('/profile')}>Profile settings</button>
          {user?.role==='admin'&&<button className="quiet" aria-pressed={developer} onClick={()=>setDeveloper(!developer)}>Developer {developer?'on':'off'}</button>}</div>
          <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-600/50 flex items-center justify-center text-xs font-bold text-cyan-300 flex-shrink-0">
              {userInitials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-100 truncate">
                {user?.name || user?.email}
              </p>
              <p className="text-[10px] font-mono text-slate-400 uppercase flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                {user?.role || 'employee'}
              </p>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Command Bar */}
        <header className="glass-surface border-b border-slate-800/80 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-colors"
              aria-label="Toggle sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-white text-sm sm:text-base tracking-tight truncate">
                  Sentinel IT support
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                    loading
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-400/25'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      loading ? 'bg-cyan-400 animate-ping' : 'bg-emerald-400'
                    }`}
                  />
                  {loading ? 'Working…' : 'Ready'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate">
                Company guides and IT support
              </p>
            </div>
          </div>

          {/* Interactive Web Fallback Toggle Switch */}
          <button
            type="button"
            role="switch" aria-label="Search the web" disabled={loading}
            aria-checked={allowWeb}
            onClick={() => setAllowWeb((v) => !v)}
            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-xs transition-all flex-shrink-0 ${
              allowWeb
                ? 'bg-cyan-500/10 border-cyan-400/30 text-cyan-200'
                : 'bg-slate-900/70 border-slate-800 text-slate-400'
            }`}
            title="Only supported public product topics are sent. Company policies stay internal."
          >
            <Globe className={`w-3.5 h-3.5 ${allowWeb ? 'text-cyan-400' : 'text-slate-500'}`} />
            <span className="font-medium text-xs">Search the web</span>
            <span
              className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                allowWeb ? 'bg-cyan-500 justify-end' : 'bg-slate-700 justify-start'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
            </span>
          </button>
        </header>

        {/* Message Stream */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 scrollbar-thin">
          <div className="max-w-4xl mx-auto min-h-full">
            {messages.length === 0 && !loading && (
              <EmptyStateWelcome onSelectPrompt={(q) => handleSend(q)} />
            )}

            {messages.map((m,i) => (
              <MessageBubble
                key={m.id}
                message={m}
                developer={developer}
                onAsk={handleSend}
                prompt={messages[i-1]?.content}
                disabled={loading}
                onEscalate={handleEscalate}
                ticketLoading={ticketLoading}
                escalatedRef={escalatedTickets[m.id] || myTickets?.find(t => t.messageId === m.id)?.ticketRef}
              />
            ))}

            {loading && (verified ? <p role="status" className="whitespace-pre-wrap text-sm leading-6 break-words">{verified}</p> : <AgentThinkingIndicator stage={stage} />)}

            <div ref={bottomRef} className="h-2" />
          </div>
        </main>

        {/* Command Composer */}
        <footer className="px-4 sm:px-6 pb-4 pt-2">
          <div className="max-w-4xl mx-auto">
            <div className="glass-card rounded-2xl p-2 shadow-2xl shadow-black/50 focus-within:border-cyan-400/50 focus-within:ring-2 focus-within:ring-cyan-500/15 transition-all flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Sentinel…"
                rows={1} maxLength={2000} aria-label="Ask Sentinel"
                disabled={loading}
                className="min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none disabled:opacity-60 max-h-40 scrollbar-thin"
              />
              {loading?<button className="quiet px-3" onClick={()=>request.current?.abort()}>Stop</button>:<button
                onClick={() => handleSend()}
                disabled={loading || !input.trim()}
                className="bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-35 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-xl transition-all flex-shrink-0 shadow-lg shadow-cyan-500/20 flex items-center gap-2 text-xs font-semibold"
                title="Send Message (Enter)"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span className="hidden sm:inline">Send</span>
                    <Send className="w-4 h-4" />
                  </>
                )}
              </button>}
            </div>
            <div className="flex items-center justify-between px-2 mt-2 text-[10px] font-mono text-slate-500">
              <span>Enter to send · Shift+Enter for newline</span>
              <span>Never share passwords or codes</span>
            </div>
          </div>
        </footer>
      </div>

      <dialog ref={ticketDialog} onCancel={() => setDraft(undefined)}
        className="w-[92%] max-w-lg bg-slate-950 text-white border border-slate-700 rounded-2xl p-6 backdrop:bg-black/70">
        {draft && <form className="space-y-4 text-sm" onSubmit={e => { e.preventDefault(); submitTicket(); }}>
          <h2 className="text-xl font-semibold">Review IT ticket</h2>
          <p className="text-slate-400">IT will receive these details. Check the summary and remove sensitive information.</p>
          <label className="block">Issue
            <input required maxLength={2000} className="w-full mt-1 rounded-lg p-3 bg-slate-900" value={draft.question}
              onChange={e => setDraft({ ...draft, question: e.target.value })} />
          </label>
          <button type="button" className="text-cyan-300" disabled={summarizing} onClick={()=>summarize()}>
            {summarizing ? 'Preparing summary…' : 'Summarize my recent messages with AI'}
          </button>
          <label className="block">Problem description
            <textarea required maxLength={3500} rows={3} disabled={summarizing} className="w-full mt-1 rounded-lg p-3 bg-slate-900"
              value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} />
          </label>
          <p>Suggested priority · {draft.msg.escalationPriority || 'P3'} · Conversation linked</p>
          {(['device','error','attempted','outcome'] as const).map(key=><label className="block" key={key}>
            {{device:'Device',error:'Error message',attempted:'Steps attempted',outcome:'Current outcome'}[key]}
            <input className="field" maxLength={300} placeholder="Unknown" value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>
          </label>)}
          {errorToast && <p role="alert" className="text-amber-300">{errorToast}</p>}
          <div className="flex justify-between">
            <button type="button" onClick={() => setDraft(undefined)}>Cancel</button>
            <button disabled={summarizing || ticketLoading.has(draft.msg.id) || !draft.description.trim() || !draft.question.trim()}
              className="rounded-lg bg-cyan-300 text-slate-950 px-4 py-2 disabled:opacity-50">Create ticket</button>
          </div>
        </form>}
      </dialog>
      {/* Tickets Modal */}
      <TicketsModal
        open={showTicketsModal}
        onClose={() => setShowTicketsModal(false)}
        refresh={handleMyTickets}
        tickets={myTickets}
        loading={ticketsLoading}
      />
    </div>
  );
}
