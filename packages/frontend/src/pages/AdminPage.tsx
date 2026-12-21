import TicketQueue from '../components/TicketQueue';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Trash2,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  Database,
  Layers,
  HardDrive,
  Activity,
  RefreshCw,
  ShieldCheck,
  Clock,
  Globe,
  Cpu,
} from 'lucide-react';
import {
  getDocuments,
  uploadDocument,
  deleteDocument,
  getAuditLogs,
  type Document,
  type AuditLog,
} from '../api/admin';

type Tab = 'tickets' | 'documents' | 'audit';
type SourceFilter = 'all' | 'internal' | 'web' | 'none';

const formatBytes = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

const SOURCE_BADGES: Record<string, string> = {
  internal: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  web: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  none: 'bg-slate-500/15 text-slate-300 border-slate-600/30',
};

function getFileExtensionBadge(filename: string) {
  const ext = filename.split('.').pop()?.toUpperCase() || 'DOC';
  if (ext === 'PDF') return 'bg-rose-500/15 text-rose-300 border-rose-400/30';
  if (ext === 'DOCX') return 'bg-sky-500/15 text-sky-300 border-sky-400/30';
  if (ext === 'MD') return 'bg-purple-500/15 text-purple-300 border-purple-400/30';
  return 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30';
}

export default function AdminPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('documents');
  const [docs, setDocs] = useState<Document[]>([]);
  const [ratings, setRatings] = useState({ helpful: 0, unhelpful: 0 });
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [logPages, setLogPages] = useState(1);
  const [logPage, setLogPage] = useState(1);
  const [logTotal, setLogTotal] = useState(0);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function showToast(type: 'success' | 'error', msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4500);
  }

  async function loadInitialData() {
    setRefreshing(true);
    try {
      const [docsData, logsData] = await Promise.all([
        getDocuments(),
        getAuditLogs(logPage),
      ]);
      setDocs(docsData);
      setRatings({ helpful: logsData.helpful, unhelpful: logsData.unhelpful });
      setLogs(logsData.logs);
      setLogPages(logsData.pages);
      setLogTotal(logsData.total);
    } catch {
      showToast('error', 'Failed to refresh telemetry data');
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === 'audit') {
      getAuditLogs(logPage)
        .then((d) => {
          setRatings({ helpful: d.helpful, unhelpful: d.unhelpful });
          setLogs(d.logs);
          setLogPages(d.pages);
          setLogTotal(d.total);
        })
        .catch(() => showToast('error', 'Failed to load audit logs'));
    }
  }, [tab, logPage]);

  async function processFileUpload(file: File) {
    setUploading(true);
    try {
      await uploadDocument(file);
      showToast('success', `"${file.name}" embedded and indexed in Pinecone`);
      setDocs(await getDocuments());
    } catch (err: any) {
      showToast('error', err.response?.data?.error || 'Document ingestion failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFileUpload(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !uploading) processFileUpload(file);
  }

  async function handleDelete(id: string, name: string) {
    setDeletingId(id);
    try {
      await deleteDocument(id);
      setDocs((d) => d.filter((doc) => doc.id !== id));
      setConfirmDeleteId(null);
      showToast('success', `"${name}" and its vector chunks removed`);
    } catch {
      showToast('error', 'Failed to delete document');
    } finally {
      setDeletingId(null);
    }
  }

  const telemetryStats = useMemo(() => {
    const totalChunks = docs.reduce((s, d) => s + d.chunkCount, 0);
    const totalBytes = docs.reduce((s, d) => s + d.sizeBytes, 0);
    const avgLatency =
      logs.length > 0
        ? Math.round(logs.reduce((s, l) => s + l.latencyMs, 0) / logs.length)
        : null;
    const internalCount = logs.filter((l) => l.sourceType === 'internal').length;
    const kbRate = logs.length > 0 ? Math.round((internalCount / logs.length) * 100) : null;

    return { totalChunks, totalBytes, avgLatency, kbRate };
  }, [docs, logs]);

  const filteredLogs = useMemo(() => {
    if (sourceFilter === 'all') return logs;
    return logs.filter((l) => l.sourceType === sourceFilter);
  }, [logs, sourceFilter]);

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 relative overflow-x-hidden">
      <div className="absolute inset-0 bg-neural-grid opacity-35 pointer-events-none" />
      <div className="absolute inset-0 bg-radial-aurora opacity-75 pointer-events-none" />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 glass-card flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl text-xs sm:text-sm animate-fade-up ${
            toast.type === 'success'
              ? 'border-emerald-400/35 text-emerald-200'
              : 'border-rose-400/40 text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <header className="relative z-10 glass-surface border-b border-slate-800/80 px-5 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              onClick={() => navigate('/chat')}
              className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-cyan-400/40 text-slate-300 hover:text-white transition-all"
              title="Back to Copilot"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base sm:text-lg text-white tracking-tight">
                  Knowledge &amp; Telemetry Console
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
                  <ShieldCheck className="w-3 h-3" /> ADMIN
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Manage Pinecone vector embeddings, document ingestion &amp; query audit logs
              </p>
            </div>
          </div>

          <button
            onClick={loadInitialData}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 hover:text-white transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 py-7 space-y-6">
        {/* KPI Bento Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Indexed Documents</span>
              <Database className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-2xl font-bold text-white font-mono">{docs.length}</p>
            <p className="text-[11px] text-slate-500 mt-1">Deduplicated by SHA-256</p>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Vector Chunks</span>
              <Layers className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-bold text-white font-mono">
              {telemetryStats.totalChunks.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">384d BGE-Small embeddings</p>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Corpus Volume</span>
              <HardDrive className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-2xl font-bold text-white font-mono">
              {formatBytes(telemetryStats.totalBytes)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">PDF · DOCX · MD · TXT</p>
          </div>

          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Query Telemetry</span>
              <Activity className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-bold text-white font-mono">
              {telemetryStats.avgLatency !== null ? `${telemetryStats.avgLatency}ms` : '—'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {telemetryStats.kbRate !== null
                ? `${telemetryStats.kbRate}% KB grounded · ${logTotal} total`
                : 'No queries recorded yet'}
            </p>
          </div>
        </div>

        {/* Segmented Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="inline-flex flex-wrap gap-1 bg-slate-900/80 border border-slate-800 rounded-xl p-1">
            {(
              [
                { id: 'documents', label: `Knowledge Base (${docs.length})` },
                { id: 'tickets', label: 'IT tickets' },
                { id: 'audit', label: `Query Audit Log (${logTotal})` },
              ] as { id: Tab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  tab === t.id
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/15'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'audit' && (
            <div className="flex items-center gap-1.5">
              {(['all', 'internal', 'web', 'none'] as SourceFilter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setSourceFilter(f)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase border transition-colors ${
                    sourceFilter === f
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/35'
                      : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        {tab === 'tickets' && <TicketQueue />}
        {/* Documents Tab */}
        {tab === 'documents' && (
          <div className="space-y-5">
            {/* Drag-and-Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`glass-card rounded-2xl p-8 text-center border-2 border-dashed transition-all ${
                dragActive
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-700/80 hover:border-cyan-400/50'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center mx-auto mb-3.5">
                {uploading ? (
                  <Loader2 className="w-6 h-6 text-cyan-300 animate-spin" />
                ) : (
                  <Upload className="w-6 h-6 text-cyan-300" />
                )}
              </div>

              <h3 className="text-sm font-semibold text-white mb-1">
                {uploading
                  ? 'Chunking, embedding & upserting vectors into Pinecone...'
                  : 'Drag & drop an enterprise document, or browse'}
              </h3>
              <p className="text-xs text-slate-400 mb-5">
                Supports <span className="font-mono text-slate-300">PDF, DOCX, MD, TXT</span> · Max 20 MB · Automatic SHA-256 deduplication
              </p>

              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.txt,.md,.docx"
                onChange={handleFileInput}
                className="hidden"
              />

              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-60 text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-cyan-500/15 inline-flex items-center gap-2"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? 'Ingesting Document...' : 'Select File to Ingest'}
              </button>
            </div>

            {/* Documents List */}
            <div className="space-y-2.5">
              {docs.length === 0 ? (
                <div className="glass-card rounded-2xl py-12 text-center">
                  <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-300">Knowledge Base is empty</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Upload IT runbooks, HR policies, or troubleshooting guides above.
                  </p>
                </div>
              ) : (
                docs.map((d) => {
                  const ext = d.originalName.split('.').pop()?.toUpperCase() || 'DOC';
                  const isConfirming = confirmDeleteId === d.id;
                  return (
                    <div
                      key={d.id}
                      className="glass-card rounded-xl px-4 py-3.5 flex items-center gap-3.5 hover:border-slate-700 transition-colors"
                    >
                      <div
                        className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-mono font-bold flex-shrink-0 ${getFileExtensionBadge(
                          d.originalName,
                        )}`}
                      >
                        {ext}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-100 truncate">{d.originalName}</p>
                        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 mt-0.5 flex-wrap">
                          <span className="text-emerald-300">{d.chunkCount} chunks</span>
                          <span>·</span>
                          <span>{formatBytes(d.sizeBytes)}</span>
                          <span>·</span>
                          <span>{new Date(d.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => handleDelete(d.id, d.originalName)}
                            disabled={deletingId === d.id}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors flex items-center gap-1"
                          >
                            {deletingId === d.id && <Loader2 className="w-3 h-3 animate-spin" />}
                            Delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === d.id}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(d.id)}
                          className="text-slate-500 hover:text-rose-400 p-2 rounded-lg hover:bg-rose-500/10 transition-colors flex-shrink-0"
                          title="Delete document and Pinecone vectors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Audit Log Tab */}
        {tab === 'audit' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <p className="text-sm text-slate-300 my-4">All answer ratings · {ratings.helpful} helpful · {ratings.unhelpful} unhelpful</p>
              {filteredLogs.length === 0 ? (
                <div className="glass-card rounded-2xl py-12 text-center">
                  <Cpu className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-300">No matching audit records</p>
                </div>
              ) : (
                filteredLogs.map((l) => {
                  const latencyColor =
                    l.latencyMs < 1200
                      ? 'text-emerald-300'
                      : l.latencyMs < 2800
                      ? 'text-amber-300'
                      : 'text-rose-300';
                  return (
                    <div
                      key={l.id}
                      className="glass-card rounded-xl px-4 py-3.5 hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <p className="text-sm text-slate-100 font-medium flex-1 leading-snug">
                          {l.question}
                        </p>
                        <span
                          className={`text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full border flex-shrink-0 flex items-center gap-1 ${
                            SOURCE_BADGES[l.sourceType] || SOURCE_BADGES.none
                          }`}
                        >
                          {l.sourceType === 'web' && <Globe className="w-3 h-3" />}
                          {l.sourceType === 'internal' && <Database className="w-3 h-3" />}
                          {l.sourceType}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400 flex-wrap">
                        {l.user && <span className="text-slate-300">{l.user.name}</span>}
                        <span className={`flex items-center gap-1 ${latencyColor}`}>
                          <Clock className="w-3 h-3" />
                          {l.latencyMs}ms · {l.modelCalls} calls · {l.inputTokens + l.outputTokens} tokens
                        </span>
                        {l.retriesUsed > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-400/25">
                            {l.retriesUsed} rewrite
                          </span>
                        )}
                        <span className="ml-auto text-slate-500">
                          {new Date(l.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {logPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  disabled={logPage === 1}
                  onClick={() => setLogPage(logPage - 1)}
                  className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 border border-slate-800 rounded-lg disabled:opacity-40 hover:border-slate-700 text-slate-300"
                >
                  Previous
                </button>
                <span className="text-xs font-mono text-slate-400">
                  Page {logPage} / {logPages}
                </span>
                <button
                  disabled={logPage === logPages}
                  onClick={() => setLogPage(logPage + 1)}
                  className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 border border-slate-800 rounded-lg disabled:opacity-40 hover:border-slate-700 text-slate-300"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
