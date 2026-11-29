import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { policyPages, POLICY_LINKS } from '../lib/policies.js';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function PolicyPage() {
  const slug = window.location.pathname.replace(/^\/policy\//, '').replace(/\/$/, '');
  const [store, setStore] = useState({});
  useEffect(() => { fetch(`${API}/store/settings`).then((r) => r.json()).then((d) => setStore(d.settings || {})).catch(() => {}); }, []);
  const page = policyPages(store)[slug];
  useEffect(() => { document.title = `${page ? page.title : 'Page not found'} | ${store.store_name || 'Sagor Ventures'}`; }, [page, store]);

  return (
    <div className="min-h-screen bg-[#f8f6ef] text-[#1c2b23]">
      <header className="border-b border-[#e8e4da] bg-white px-6 py-4"><a href="/" className="display-font text-xl font-bold text-[#173329]">{store.store_name || 'Sagor Ventures'}</a></header>
      <main className="mx-auto max-w-[820px] px-6 py-10">
        <a href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-[#5f6b61] hover:text-[#173329]"><ArrowLeft size={16} /> Back to shop</a>
        <nav className="mb-8 flex flex-wrap gap-2">{POLICY_LINKS.map(([s, label]) => <a key={s} href={`/policy/${s}`} className={`rounded-full px-4 py-2 text-xs font-semibold ${s === slug ? 'bg-[#173329] text-white' : 'bg-white text-[#5f6b61] ring-1 ring-[#e5e2d9] hover:ring-[#c5a66a]'}`}>{label}</a>)}</nav>
        {!page ? <p className="py-16 text-center text-[#6b7168]">This page does not exist.</p> : (
          <article className="rounded-2xl border border-[#e8e4da] bg-white p-6 sm:p-9">
            <h1 className="display-font text-3xl">{page.title}</h1>
            {page.updated && <p className="mt-1 text-xs text-[#9a9c93]">Last updated: {new Date().getFullYear()}</p>}
            {page.sections.map(([h, body]) => <section key={h} className="mt-6"><h2 className="text-base font-semibold text-[#173329]">{h}</h2><p className="mt-2 leading-7 text-[#59635a]">{body}</p></section>)}
          </article>
        )}
      </main>
    </div>
  );
}
