import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ShieldCheck, Check, Ticket, Wifi, KeyRound, Headphones } from 'lucide-react';
import { useAuthStore } from '../store/auth';

const scenarios = [
  { icon: Wifi, name: 'VPN', question: 'How do I connect from home?', source: 'Remote work guide', steps: ['Open Cisco AnyConnect on your work laptop.', 'Choose the company VPN and sign in.', 'Approve the Duo request you just initiated.'] },
  { icon: KeyRound, name: 'Password', question: 'I forgot my password. What do I do?', source: 'Account recovery', steps: ['Open the employee sign-in page.', 'Choose Forgot my password.', 'Verify your email and set a new password.'] },
  { icon: Headphones, name: 'Audio', question: 'My headset is silent during calls.', source: 'Meeting room handbook', steps: ['Open audio settings in your meeting app.', 'Select the headset as your speaker.', 'Play a test sound before rejoining.'] },
];

export default function Home() {
  const token = useAuthStore(s => s.token);
  const [active, setActive] = useState(0);
  const [result, setResult] = useState('');
  const example = scenarios[active];
  const cta = 'inline-flex items-center gap-2 bg-cyan-300 hover:bg-cyan-200 text-slate-950 rounded-xl px-5 py-3 text-sm font-bold';
  return <main className="min-h-screen bg-radial-aurora">
    <div className="max-w-7xl mx-auto px-5 sm:px-10">
      <header className="flex justify-between items-center py-6 border-b border-white/10">
        <div className="flex items-center gap-2 text-xl font-bold"><ShieldCheck className="text-cyan-300 w-7 h-7"/>Sentinel</div>
        <nav className="flex items-center gap-5 text-sm">
          {!token && <Link to="/login" className="hover:text-cyan-300">Sign in</Link>}
          <Link to={token ? '/chat' : '/register'} className="border border-slate-600 rounded-lg px-3 py-2 hover:border-cyan-300">{token ? 'Open chat' : 'Get started'}</Link>
        </nav>
      </header>
      <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center py-12 lg:py-24">
        <section>
          <p className="text-cyan-300 uppercase tracking-[.22em] text-xs font-semibold">Employee IT support</p>
          <h1 className="text-5xl sm:text-6xl xl:text-7xl font-bold tracking-[-.055em] leading-[1.08] mt-6">Get unstuck.<br/><span className="text-cyan-300">Get back to work.</span></h1>
          <p className="text-slate-300 mt-6 text-lg leading-8 max-w-md">Find answers in company guides, try a fix and pass the details to IT if you still need help.</p>
          <div className="flex gap-6 items-center mt-8">
            <Link className={cta} to={token ? '/chat' : '/register'}>{token ? 'Open chat' : 'Create account'}<ArrowRight size={17}/></Link>
            <a href="#demo" className="text-sm hover:text-cyan-200">Try the demo ↓</a>
          </div>
        </section>
        <section id="demo" className="rounded-3xl border border-slate-700 bg-[#0b1222] p-5 sm:p-7 shadow-2xl shadow-indigo-950/50">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Try Sentinel</h2>
            <span className="text-xs text-slate-400">Sample data only</span>
          </div>
          <div className="flex gap-2 mt-5 flex-wrap">
            {scenarios.map(({ name, icon: Icon }, i) => <button key={name} aria-pressed={active === i}
              className={'flex items-center gap-2 rounded-full text-xs px-3 py-2 border ' + (active === i ? 'bg-cyan-300/10 text-cyan-200 border-cyan-400/60' : 'text-slate-300 border-slate-700')}
              onClick={() => { setActive(i); setResult(''); }}><Icon size={14}/>{name}</button>)}
          </div>
          <div aria-live="polite" className="mt-6 text-sm leading-6">
            <p className="ml-auto w-fit rounded-2xl rounded-tr-sm px-4 py-3 bg-indigo-600">{example.question}</p>
            <div className="mt-5 bg-slate-800/60 rounded-2xl rounded-tl-sm p-4">
              <ol className="space-y-2 list-decimal pl-5 marker:text-cyan-300">{example.steps.map(step => <li key={step}>{step}</li>)}</ol>
              <p className="mt-4 pt-3 border-t border-white/10 text-xs text-cyan-200 flex gap-2"><BookOpen size={16}/>{example.source}</p>
            </div>
            {result ? <div className="mt-5 flex flex-wrap justify-between gap-2 text-emerald-300">{result}<button className="underline text-slate-300" onClick={() => setResult('')}>Reset</button></div> :
              <div className="mt-5 flex flex-wrap gap-4">
                <button onClick={() => setResult('Sample issue marked resolved.')} className="flex gap-2 items-center text-emerald-300"><Check size={16}/>That worked</button>
                <button onClick={() => setResult('Demo ticket INC-000001 · Open · Nothing sent')} className="flex gap-2 items-center text-slate-300"><Ticket size={16}/>Try a sample ticket</button>
              </div>}
          </div>
        </section>
      </div>
      <footer className="border-t border-white/10 py-6 text-sm text-slate-400">Sentinel IT Copilot · Experimental workspace. Use sample information only.</footer>
    </div>
  </main>;
}
