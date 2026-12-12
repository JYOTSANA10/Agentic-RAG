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
  const [loading, setLoading] = useState(false);
  const [allowWeb, setAllowWeb] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [ticketToast, setTicketToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [ticketLoading, setTicketLoading] = useState<Set<string>>(new Set());
  const [escalatedTickets, setEscalatedTickets] = useState<Record<string, string>>({});
  const [myTickets, setMyTickets] = useState<TicketData[] | null>(null);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [showTicketsModal, setShowTicketsModal] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    getConversations().then(setConversations).catch(console.error);
    getMyTickets().then(setMyTickets).catch(console.error);
  }, []);

  useEffect(() => {
    if (conversationId) {
      getConversation(conversationId)
        .then((c) => setMessages(c.messages || []))
        .catch(console.error);
    } else {
      setMessages([]);
    }
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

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
      if (!q || loading) return;
      setInput('');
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
        const result = await sendChat(q, conversationId, allowWeb);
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
        const axiosErr = err as { response?: { status?: number } };
        let errorMsg = '⚠️ An unexpected error occurred. Please try again.';
        if (axiosErr?.response?.status === 500) {
          errorMsg = '⚠️ The AI service encountered an error. Please try again in a moment.';
        } else if (!axiosErr?.response) {
          errorMsg = '⚠️ Network error. Please check your connection and try again.';
        }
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
        setLoading(false);
        inputRef.current?.focus();
      }
    },
    [input, loading, conversationId, allowWeb, navigate],
  );

  const handleEscalate = useCallback(
    async (msg: Message) => {
      if (ticketLoading.has(msg.id) || escalatedTickets[msg.id]) return;

      setTicketLoading((prev) => new Set(prev).add(msg.id));

      // Prefer the user's preceding prompt as the ticket question so My Tickets stays readable
      const msgIdx = messages.findIndex((m) => m.id === msg.id);
      const precedingUserMsg =
        msgIdx > 0
          ? [...messages.slice(0, msgIdx)].reverse().find((m) => m.role === 'user')
          : undefined;
      const ticketQuestion = (precedingUserMsg?.content || msg.content).slice(0, 1900);
      const ticketDescription = `Copilot Intent: ${msg.intent || 'unknown'}\n\nAssistant Summary:\n${msg.content}`.slice(
        0,
        4800,
      );

      try {
        const ticket = await createTicket({
          question: ticketQuestion,
          description: ticketDescription,
          priority: msg.escalationPriority || 'P3',
        });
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
    },
    [ticketLoading, escalatedTickets, messages],
  );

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

  const openTicketCount = myTickets?.filter((t) => t.status === 'open').length ?? 0;
  const userInitials = (user?.name || user?.email || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-screen bg-[#060913] text-slate-100 overflow-hidden relative">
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
      <aside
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
                Agentic RAG v2.0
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
            filteredConversations.map((c) => {
              const active = conversationId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    navigate(`/chat/${c.id}`);
                    if (window.innerWidth < 1024) setSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all flex items-center gap-2.5 group ${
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
              );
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
              <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-400/25">
                KB
              </span>
            </button>
          )}

          {/* User Identity Card */}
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
                  Enterprise IT Support Copilot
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
                  {loading ? 'Orchestrating...' : 'LangGraph v2 · Ready'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate">
                Intent Routing · Pinecone 384d Retrieval · Self-Correcting Grader · Grounded Citations
              </p>
            </div>
          </div>

          {/* Interactive Web Fallback Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={allowWeb}
            onClick={() => setAllowWeb((v) => !v)}
            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-xs transition-all flex-shrink-0 ${
              allowWeb
                ? 'bg-cyan-500/10 border-cyan-400/30 text-cyan-200'
                : 'bg-slate-900/70 border-slate-800 text-slate-400'
            }`}
            title="Allow Tavily web search fallback when internal KB evidence is insufficient"
          >
            <Globe className={`w-3.5 h-3.5 ${allowWeb ? 'text-cyan-400' : 'text-slate-500'}`} />
            <span className="hidden md:inline font-medium">Web Fallback</span>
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
          <div className="max-w-4xl mx-auto h-full">
            {messages.length === 0 && !loading && (
              <EmptyStateWelcome onSelectPrompt={(q) => handleSend(q)} />
            )}

            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                onEscalate={handleEscalate}
                ticketLoading={ticketLoading}
                escalatedRef={escalatedTickets[m.id]}
              />
            ))}

            {loading && <AgentThinkingIndicator />}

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
                placeholder="Ask an IT question, check company policy, or report a technical incident..."
                rows={1}
                disabled={loading}
                className="flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none disabled:opacity-60 max-h-40 scrollbar-thin"
              />
              <button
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
              </button>
            </div>
            <div className="flex items-center justify-between px-2 mt-2 text-[10px] font-mono text-slate-500">
              <span>Enter to send · Shift+Enter for newline</span>
              <span>LangGraph · Groq · Pinecone · Tavily</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Tickets Modal */}
      <TicketsModal
        open={showTicketsModal}
        onClose={() => setShowTicketsModal(false)}
        tickets={myTickets}
        loading={ticketsLoading}
      />
    </div>
  );
}
