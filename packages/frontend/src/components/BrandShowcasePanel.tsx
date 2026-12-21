import { Link } from 'react-router-dom';
import { ShieldCheck, BookOpen, Ticket, MessagesSquare } from 'lucide-react';

export default function BrandShowcasePanel() {
  return <aside className="hidden lg:flex w-1/2 flex-col justify-between p-16 bg-radial-aurora border-r border-slate-800">
    <Link to="/" className="flex gap-3 items-center text-xl font-bold"><ShieldCheck className="text-cyan-300" /> Sentinel</Link>
    <div className="max-w-md">
      <h2 className="text-5xl leading-tight font-bold tracking-tight">IT help for your workday.</h2>
      <div className="mt-10 space-y-6 text-slate-300">
        <p className="flex gap-4"><MessagesSquare className="text-cyan-300" />Describe the issue in your own words.</p>
        <p className="flex gap-4"><BookOpen className="text-cyan-300" />Check the guide behind an answer.</p>
        <p className="flex gap-4"><Ticket className="text-cyan-300" />Follow your ticket through resolution.</p>
      </div>
    </div>
    <Link to="/" className="text-sm text-cyan-300">Explore the sample workspace →</Link>
  </aside>;
}
