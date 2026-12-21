import { useEffect, useState } from 'react';
import api from '../api/client';
import type { Ticket } from '../api/tickets';

type Agent = { id: string; name: string };
type Incident = Ticket & { user: { name: string } };
type Queue = { tickets: Incident[]; agents: Agent[] };

function TicketRow({ ticket, agents }: { ticket: Incident; agents: Agent[] }) {
  const [status, setStatus] = useState(ticket.status);
  const [assignee, setAssignee] = useState(ticket.assignee || '');
  const [resolution, setResolution] = useState(ticket.resolution || '');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const field = 'block mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white';
  return <form className="glass-card p-5 space-y-3 text-sm text-slate-300 rounded-xl" onChange={() => setNotice('')}
    onSubmit={async e => {
      e.preventDefault();
      setBusy(true);
      try {
        await api.patch('/tickets/' + ticket.id + '/status', { status, assignee: assignee || null, resolution });
        setNotice('Saved');
      } catch { setNotice('Could not save. Check the ticket and retry.'); }
      finally { setBusy(false); }
    }}>
    <p className="text-cyan-300">{ticket.ticketRef} · {ticket.priority} · {ticket.user.name} · {new Date(ticket.createdAt).toLocaleDateString()}</p>
    <h3 className="font-semibold break-words text-white">{ticket.question}</h3>
    <p className="whitespace-pre-wrap break-words">{ticket.description}</p>
    <div className="grid sm:grid-cols-2 gap-3">
      <label>Assigned to<select className={field} value={assignee} onChange={e => setAssignee(e.target.value)}>
        <option value="">Unassigned</option>
        {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select></label>
      <label>Status<select className={field} value={status} onChange={e => setStatus(e.target.value as Ticket['status'])}>
        <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
      </select></label>
    </div>
    {status === 'resolved' && <label className="block">Resolution visible to the employee
      <textarea className={field} maxLength={2000} required value={resolution} onChange={e => setResolution(e.target.value)} /></label>}
    <button disabled={busy} className="bg-cyan-300 text-slate-950 font-semibold px-4 py-2 rounded-lg">Save changes</button>
    <span role="status" className="ml-3">{notice}</span>
  </form>;
}

export default function TicketQueue() {
  const [queue, setQueue] = useState<Queue>();
  const [error, setError] = useState(false);
  useEffect(() => {
    api.get<Queue>('/tickets/queue/all').then(r => setQueue(r.data)).catch(() => setError(true));
  }, []);
  if (!queue) return <p>{error ? 'Could not load tickets.' : 'Loading tickets…'}</p>;
  return <section className="space-y-3">
    {queue.tickets.length === 0 && <p>No support requests yet.</p>}
    {queue.tickets.map(ticket => <TicketRow key={ticket.id} ticket={ticket} agents={queue.agents} />)}
  </section>;
}
