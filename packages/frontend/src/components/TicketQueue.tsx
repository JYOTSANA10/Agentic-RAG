import TicketActivity from './TicketActivity';
import { useEffect, useState } from 'react';
import api from '../api/client';
import type { Ticket } from '../api/tickets';

type Agent = { id: string; name: string };
type Incident = Ticket & { user: { name: string } };
type Queue = { tickets: Incident[]; agents: Agent[] };

function TicketRow({ ticket, agents, refresh }: { ticket: Incident; agents: Agent[]; refresh:()=>void }) {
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
        setNotice('Saved');refresh();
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
        {[ticket.status,({open:'in_progress',reopened:'in_progress',in_progress:'resolved',resolved:'reopened'})[ticket.status]].map(s=><option value={s} key={s}>{s.replace('_',' ')}</option>)}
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
  const [q,setQ]=useState('');
  const [status,setStatus]=useState('');
  const [priority,setPriority]=useState('');
  function refresh(){
    api.get<Queue>('/tickets/queue/all').then(r => setQueue(r.data)).catch(() => setError(true));
  }
  useEffect(refresh, []);
  if (!queue) return <p>{error ? 'Could not load tickets.' : 'Loading tickets…'}</p>;
  function matches(t:Ticket){return t.ticketRef.includes(q.toUpperCase().trim())&&(!status||status===t.status)&&(!priority||priority===t.priority);}
  return <section className="space-y-3">
    <div className="grid sm:grid-cols-3 gap-3">
      <input className="field" aria-label="Ticket reference" placeholder="Search by reference" value={q} onChange={e=>setQ(e.target.value)}/>
      <select className="field" aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="">All statuses</option>{['open','in_progress','resolved','reopened'].map(s=><option key={s} value={s}>{s.replace('_',' ')}</option>)}</select>
      <select className="field" aria-label="Filter priority" value={priority} onChange={e=>setPriority(e.target.value)}>
        <option value="">All priorities</option>{['P1','P2','P3','P4'].map(p=><option key={p}>{p}</option>)}</select>
    </div>
    {!queue.tickets.some(matches)&&<p>No matching tickets.</p>}
    {queue.tickets.filter(matches).map(ticket=><div key={ticket.id}>
      <TicketRow ticket={ticket} agents={queue.agents} refresh={refresh}/>
      <TicketActivity id={ticket.id} key={ticket.updatedAt}/>
    </div>)}
  </section>;
}
