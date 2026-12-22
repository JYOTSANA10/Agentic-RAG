import { disclosure, links } from '../links';
import { Menu, UploadCloud, MessagesSquare, CheckCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ShieldCheck, Check, Ticket, Wifi, KeyRound, Headphones } from 'lucide-react';
import { useAuthStore } from '../store/auth';

const scenarios = [
  { icon: Wifi, name: 'VPN', question: 'How do I connect from home?', source: 'Remote work guide', steps: ['Open Cisco AnyConnect on your work laptop.', 'Choose the company VPN and sign in.', 'Approve the Duo request you just initiated.'] },
  { icon: KeyRound, name: 'Password', question: 'I forgot my password. What do I do?', source: 'Account recovery', steps: ['Open the employee sign-in page.', 'Choose Forgot password and request a code.', 'Enter the emailed code and set a new password.'] },
  { icon: Headphones, name: 'Audio', question: 'My headset is silent during calls.', source: 'Meeting room handbook', steps: ['Open audio settings in your meeting app.', 'Select the headset as your speaker.', 'Play a test sound before rejoining.'] },
];

export default function Home() {
  const [menu,setMenu]=useState(false);
  const [anchor,setAnchor]=useState(location.hash);
  const token = useAuthStore(s => s.token);
  const [active, setActive] = useState(0);
  const [result, setResult] = useState('');
  const example = scenarios[active];
  const cta = 'inline-flex items-center gap-2 bg-cyan-300 hover:bg-cyan-200 text-slate-950 rounded-xl px-5 py-3 text-sm font-bold';
  return <main className="min-h-screen bg-radial-aurora">
    <div className="max-w-7xl mx-auto px-5 sm:px-10">
      <header onKeyDown={e=>{if(e.key==="Escape")setMenu(false)}} className="relative flex justify-between items-center py-6 border-b border-white/10">
        <div className="flex items-center gap-2 text-xl font-bold"><ShieldCheck className="text-cyan-300 w-7 h-7"/>Sentinel</div>
        <nav className="flex items-center gap-3 sm:gap-5 text-sm">
          <div className={(menu?'flex':'hidden')+' absolute z-30 top-full left-0 w-full bg-slate-950 p-5 flex-col gap-5 md:static md:flex md:flex-row md:p-0 md:bg-transparent md:w-auto'}>
            {['Features','How it works','FAQ'].map(label=>{
              const id='#'+label.toLowerCase().replace(/ /g,'-');
              return <a key={id} className={anchor===id?'text-cyan-300':'hover:text-cyan-300'} href={id}
                onClick={()=>{setMenu(false);setAnchor(id)}}>{label}</a>;
            })}
          </div>
          {!token && <Link to="/login" className="hover:text-cyan-300">Sign in</Link>}
          <Link to={token ? '/chat' : '/register'} className="border border-slate-600 rounded-lg px-3 py-2 hover:border-cyan-300">{token ? 'Open workspace' : 'Get started'}</Link>
          <button className="md:hidden" aria-label="Toggle navigation" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu size={19}/></button>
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
            {result ? <div className="mt-5 flex flex-wrap justify-between gap-2 text-emerald-300">{result==='ticket'?<div className="space-y-2 text-slate-200">
              <strong className="text-cyan-200">Sample ticket INC-000001 · Open</strong>
              <p>{example.question} · Suggested priority P3</p>
              <p>Sample timeline</p>
              <ol className="border-l border-cyan-400 pl-4"><li>09:10 · Request received</li><li>09:15 · IT reviews the issue</li><li>09:30 · Employee confirms the fix</li></ol>
              <small>Simulation only. Nothing was sent.</small>
            </div>:result}<button className="underline text-slate-300" onClick={() => setResult('')}>Reset</button></div> :
              <div className="mt-5 flex flex-wrap gap-4">
                <button onClick={() => setResult('Sample issue marked resolved.')} className="flex gap-2 items-center text-emerald-300"><Check size={16}/>That worked</button>
                <button onClick={() => setResult('ticket')} className="flex gap-2 items-center text-slate-300"><Ticket size={16}/>Try a sample ticket</button>
              </div>}
          </div>
        </section>
      </div>
      <p className="border-y border-slate-800 py-4 text-sm text-slate-300">{disclosure}</p>
      <section id="how-it-works" className="landing">
        <h2>How it works</h2>
        <ol className="grid md:grid-cols-3 gap-8">{[
          [UploadCloud,'Connect your knowledge','Upload company policies, troubleshooting guides and documentation.'],
          [MessagesSquare,'Ask Sentinel','Describe the problem in your own words and ask follow-up questions.'],
          [CheckCircle,'Resolve or escalate','Check the source, try a fix or share a reviewed summary with IT.'],
        ].map(([Icon,title,text],i)=><li key={i} className="border-t border-cyan-500/40 pt-5">
          <span className="flex items-center justify-between text-cyan-300"><Icon/>0{i+1}</span>
          <h3>{String(title)}</h3><p>{String(text)}</p></li>)}</ol>
      </section>
      <section id="features" className="landing grid lg:grid-cols-2 gap-10">
        <div><h2>Features for your workday</h2>
          <h3>Employees · Find a fix</h3><p>Search company guides, ask a follow-up and open the passage behind an answer. Follow documented checks for VPN, Wi-Fi and audio.</p>
          <h3>IT support · Pick up the conversation</h3><p>Review AI-assisted ticket handovers, assign a request, discuss the issue and record the resolution.</p>
          <h3>Knowledge administrators · Find missing guides</h3><p>Review unanswered questions and feedback, then update the documents employees search.</p>
        </div>
        <aside className="glass-card rounded-2xl p-6 self-center">
          <p className="text-xs uppercase tracking-widest">Admin overview · Sample data</p>
          <div className="grid grid-cols-2 gap-6 my-7">{[['Support requests','12'],['Company answers','32 / 40'],['Unanswered','8'],['Helpful ratings','14 / 16']].map(([label,value])=>
            <div key={label}><b className="text-2xl text-cyan-200">{value}</b><p>{label}</p></div>)}</div>
          <p className="border-t border-slate-700 pt-4">INC-000001 · VPN connection · In progress</p>
        </aside>
      </section>
      <section id="faq" className="landing max-w-3xl mx-auto">
        <h2>Frequently asked questions</h2>
        {[
          ['What is Sentinel?', 'An IT service desk that connects company guides, employee questions and support tickets.'],
          ['How does it find answers?', 'It searches for relevant passages, checks the evidence and links the sources it uses. Check important details against the original guide.'],
          ['What if there is no answer?', 'Sentinel can ask for clarification, direct policy questions to HR or offer a ticket for an IT problem.'],
          ['Can it use company documents?', 'Administrators upload approved guides. All members of a workspace share its guides. Use fictional data here.'],
          ['Which formats are supported?', 'PDF with selectable text, DOCX, Markdown and plain text up to 20 MB per upload.'],
          ['When is public web search used?', 'It starts off. When enabled, supported public product topics can be searched using predefined terms. Company policy questions stay out of web search.'],
          ['How do tickets work?', 'Review the issue, add attempted steps and confirm submission. Track the reference and updates under My Support Tickets.'],
          ['How is information protected?', 'Signed-in users have separate histories. Administrators manage guides, audit questions and support tickets. Queries and relevant excerpts may be processed by external AI providers. Never enter secrets.'],
        ].map(([q,a])=><details key={q} className="border-b border-slate-800 py-4"><summary className="cursor-pointer font-semibold hover:text-cyan-200">{q}</summary><p className="pt-3">{a}</p></details>)}
      </section>
      <section className="text-center py-14"><h2 className="text-3xl font-bold mb-6">Try your first support request</h2><a className={cta} href="#demo">Explore the demo ↑</a></section>
      <footer className="border-t border-white/10 py-8 text-sm text-slate-300 space-y-5">
        <b>Sentinel · Employee IT support and company guides</b>
        <nav className="flex flex-wrap gap-5"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a>
          {Object.entries(links).map(([label,url])=><a href={url} key={label}>{label}</a>)}</nav>
        <details><summary className="cursor-pointer">Privacy information</summary><p className="mt-2">Signed-in chats, ratings, questions and tickets are saved. Administrators can review support records. Public sample interactions stay on this page.</p></details>
        <p>Jyotsana Chauhan · Software Developer</p>
      </footer>
    </div>
  </main>;
}
