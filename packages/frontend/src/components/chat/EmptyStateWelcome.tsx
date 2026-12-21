import { ArrowUpRight, Lock, Wifi, Calendar, Laptop } from 'lucide-react';

const examples = [
  { icon: Wifi, text: 'How do I connect to the VPN?' },
  { icon: Lock, text: 'How can I reset my password?' },
  { icon: Calendar, text: 'Can I carry forward unused leave?' },
  { icon: Laptop, text: 'My laptop won’t connect to Wi-Fi.' },
];

export default function EmptyStateWelcome({ onSelectPrompt }: { onSelectPrompt: (q: string) => void }) {
  return <section className="max-w-2xl mx-auto pt-6 sm:pt-20 pb-6">
    <p className="text-xs font-semibold tracking-widest text-cyan-300 uppercase">Sentinel · IT support</p>
    <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-white">What can we help you fix?</h2>
    <p className="mt-3 text-slate-400">Ask about a device, find a company policy or open a ticket with IT.</p>
    <div className="grid sm:grid-cols-2 gap-3 mt-7">
      {examples.map(({ icon: Icon, text }) => <button key={text} onClick={() => onSelectPrompt(text)}
        className="flex gap-3 text-left items-center px-4 py-5 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-cyan-500 text-sm text-slate-200">
        <Icon className="w-5 text-cyan-300 shrink-0" />{text}<ArrowUpRight className="w-4 ml-auto shrink-0" />
      </button>)}
    </div>
  </section>;
}
