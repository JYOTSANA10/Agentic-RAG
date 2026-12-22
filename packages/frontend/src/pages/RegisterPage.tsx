import { Strength } from './Account';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Cpu,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  UserPlus,
} from 'lucide-react';
import api from '../api/client';
import { useAuthStore } from '../store/auth';
import BrandShowcasePanel from '../components/BrandShowcasePanel';

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [resent,setResent]=useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (!sent) {
        await api.post('/auth/register/code', { email: form.email });
        setSent(true);
        return;
      }
      const { data } = await api.post('/auth/register', { ...form, code });
      setAuth(data.token, data.user);
      navigate('/chat');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#060913] text-slate-100">
      <BrandShowcasePanel />
      <Link to="/" className="absolute top-3 left-4 z-20 lg:hidden text-cyan-200 text-sm">← Home</Link>

      {/* Right Auth Panel */}
      <div className="flex-1 relative flex flex-col items-center justify-center p-6 sm:p-10 overflow-hidden">
        <div className="absolute inset-0 bg-neural-grid opacity-40 lg:opacity-25 pointer-events-none" />
        <div className="absolute inset-0 bg-radial-aurora opacity-70 pointer-events-none" />

        <div className="relative z-10 mt-5 w-full max-w-md animate-fade-up">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-7">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 p-[1px]">
              <div className="w-full h-full rounded-[11px] bg-[#070B17] flex items-center justify-center">
                <Cpu className="w-4 h-4 text-cyan-400" />
              </div>
            </div>
            <div>
              <span className="font-bold text-white text-base block leading-tight">Sentinel IT Copilot</span>
              <span className="text-[10px] font-mono text-cyan-400">Employee support</span>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-7 sm:p-8 shadow-2xl shadow-black/60 relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-indigo-400/50 to-transparent" />

            <div className="mb-7">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-cyan-400 mb-2">
                <UserPlus className="w-3.5 h-3.5" /> Employee Onboarding
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">Create your account</h2>
              <p className="text-sm text-slate-400 mt-1">
                Verify your email to join this shared experimental workspace. Use sample information only.
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onChange={()=>setError('')} onSubmit={handleSubmit} className="space-y-4">
              <fieldset hidden={sent} disabled={sent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    aria-label="name" name="name"
                    type="text"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Jane Smith"
                    className="w-full bg-slate-950/70 border border-slate-800 hover:border-slate-700 focus:border-cyan-400/70 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Work Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    aria-label="email" name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="jane@company.com"
                    className="w-full bg-slate-950/70 border border-slate-800 hover:border-slate-700 focus:border-cyan-400/70 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    aria-label="password" name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Min. 8 characters"
                    className="w-full bg-slate-950/70 border border-slate-800 hover:border-slate-700 focus:border-cyan-400/70 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Strength value={form.password}/>
              </fieldset>
              {sent && <button type="button" className="quiet" disabled={loading} onClick={async()=>{
                setLoading(true);try{await api.post('/auth/register/code',{email:form.email});setCode('');setError('');setResent(true);}
                catch(e:any){setError(e.response?.data?.error || 'Delivery failed');}finally{setLoading(false);}
              }}>Resend code</button>}
              {resent && sent && <p role="status">New code requested.</p>}
              {sent && <div className="space-y-3 text-sm">
                <label htmlFor="otp">Enter the six-digit code sent to {form.email}. It expires in 10 minutes.</label>
                <input id="otp" autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                  className="w-full rounded-xl bg-slate-900 border border-slate-600 p-3 tracking-widest"
                  value={code} onChange={e => setCode(e.target.value)} />
                <button type="button" disabled={loading} className="text-cyan-300" onClick={() => { setSent(false); setCode(''); setError(''); }}>
                  Edit email
                </button>
              </div>}
              <button
                type="submit"
                disabled={loading || new TextEncoder().encode(form.password).length>72}
                className="w-full mt-2 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 text-sm group"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Please wait…</span>
                  </>
                ) : (
                  <>
                    <span>{sent ? 'Verify and create account' : 'Send verification code'}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-800/80 text-center">
              <p className="text-xs text-slate-400">
                Already have an account?{' '}
                <Link to="/login" className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors">
                  Sign in instead
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
