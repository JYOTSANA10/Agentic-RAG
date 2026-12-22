import { useState } from 'react';
import api from '../api/client';
import type {Ticket} from '../api/tickets';

export default function TicketActivity({id,employee=false,onChange}:{id:string;employee?:boolean;onChange?:()=>void}){
  const [ticket,setTicket]=useState<Ticket>();
  const [text,setText]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function load(action?:object){
    setError(false);setBusy(true);
    try{
      if(action){
        await api.post('/tickets/'+id+'/activity',action);
        setText('');onChange?.();
      }
      setTicket((await api.get('/tickets/'+id)).data.ticket);
    }catch{setError(true);}finally{setBusy(false);}
  }
  return <details className="text-sm mt-3 text-slate-300" onToggle={e=>{if(e.currentTarget.open)load()}}>
    <summary className="cursor-pointer text-cyan-200">Details and activity</summary>
    {error&&<p role="alert">Couldn’t update the ticket. Refresh and retry.</p>}
    {busy&&<p role="status">Updating…</p>}
    {ticket&&<div className="space-y-3 pt-3">
      {employee&&<p className="whitespace-pre-wrap">{ticket.description}</p>}
      <p>Updated {new Date(ticket.updatedAt!).toLocaleString()}</p>
      {employee&&ticket.conversationId&&<a className="quiet" href={'/chat/'+ticket.conversationId}>Open linked conversation</a>}
      <ol className="border-l border-slate-600 pl-3 text-xs space-y-2">
        <li>{new Date(ticket.createdAt).toLocaleString()} · Opened</li>
        {ticket.events?.map((e,i)=><li key={i}>{new Date(e.createdAt).toLocaleString()} · {e.actor} · {e.detail}</li>)}
      </ol>
      <fieldset disabled={busy}>
        <textarea className="field" placeholder="Add a comment" aria-label="Comment" maxLength={2000} value={text} onChange={e=>setText(e.target.value)}/>
        <button className="quiet disabled:opacity-50" disabled={!text.trim()} onClick={()=>load({type:'comment',text})}>Post comment</button>
        {employee&&ticket.status==='resolved'&&<div className="flex flex-wrap gap-3 items-center">Resolution
          {['helpful','unhelpful'].map(rating=><button className="quiet aria-pressed:underline" key={rating} aria-pressed={ticket.rating===rating} onClick={()=>load({type:'rate',rating})}>{rating}</button>)}
          <button className="action" onClick={()=>load({type:'reopen'})}>Reopen</button>
        </div>}
      </fieldset>
    </div>}
  </details>
}
