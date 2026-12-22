import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import {useAuthStore} from '../store/auth';

export function Strength({value}:{value:string}) {
  return <p className="text-xs text-slate-300">8 characters minimum · 72 bytes maximum · {new TextEncoder().encode(value).length>72?'Too long':value.length<8?'Too short':value.length>=14?'Longer password':'Minimum met. Prefer a long unique passphrase.'}</p>;
}

export default function Account({profile=false}:{profile?:boolean}) {
  const {user,logout}=useAuthStore();
  const [name,setName]=useState(user?.name||'');
  const [email,setEmail]=useState('');
  const [code,setCode]=useState('');
  const [password,setPassword]=useState('');
  const [current,setCurrent]=useState('');
  const [show,setShow]=useState(false);
  const [sent,setSent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const navigate=useNavigate();
  async function submit(resend=false){
    setBusy(true);
    try{
      if(profile) await api.patch('/auth/profile',{name,current,password:password||undefined});
      else if(!sent||resend){
        await api.post('/auth/reset/code',{email});
        setSent(true);setCode('');setNotice('Check your email for a six-digit code. It expires in 10 minutes.');return;
      } else await api.post('/auth/reset',{email,code,password});
      logout();navigate('/login?updated=1');
    }catch(e:any){setNotice(e.response?.data?.error||'Request failed. Try again.');}
    finally{setBusy(false);}
  }
  return <main className="min-h-dvh grid place-items-center bg-radial-aurora p-5">
    <form className="glass-card rounded-2xl p-6 w-full max-w-md space-y-4 text-sm" onChange={()=>setNotice('')} onSubmit={e=>{e.preventDefault();submit();}}>
      <Link to={profile?'/chat':'/login'} className="quiet">← {profile?'Workspace':'Sign in'}</Link>
      <h1 className="text-2xl font-semibold">{profile?'Profile settings':'Reset password'}</h1>
      {profile?<><p>{user?.email}</p><label className="block">Display name<input className="field" required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
        <label className="block">Current password<input className="field" required type={show?'text':'password'} autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)}/></label></>:
        <label className="block">Work email<input className="field" type="email" required disabled={sent} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      {sent&&<><label className="block">Verification code<input className="field" autoComplete="one-time-code" pattern="[0-9]{6}" required value={code} onChange={e=>setCode(e.target.value)}/></label>
        <button className="quiet" disabled={busy} type="button" onClick={()=>submit(true)}>Resend code</button></>}
      {(profile||sent)&&<><label className="block">New password {profile?'(optional)':''}<input className="field" required={!profile} type={show?'text':'password'} autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <Strength value={password}/><button type="button" className="quiet block" onClick={()=>setShow(!show)}>{show?'Hide':'Show'} password</button></>}
      <p role="status">{notice}</p>
      <button className="action" disabled={busy || new TextEncoder().encode(password).length>72}>{busy?'Please wait…':profile?'Save and sign in again':sent?'Reset password':'Send reset code'}</button>
    </form>
  </main>;
}
