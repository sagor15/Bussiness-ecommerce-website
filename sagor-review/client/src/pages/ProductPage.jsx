import { useEffect, useState } from 'react';
import { ArrowLeft, Minus, Plus, ShoppingBag, Share2, Star } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const money = (n) => `৳${Number(n || 0).toLocaleString('en-BD')}`;
const FALLBACK = 'https://placehold.co/900x1000?text=Sagor+Ventures';

export default function ProductPage() {
  const slug = decodeURIComponent(window.location.pathname.replace(/^\/product\//, '').replace(/\/$/, ''));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = false;
    fetch(`${API}/products/slug/${encodeURIComponent(slug)}`)
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.message || 'Product not found'); return d; })
      .then((d) => { if (!off) { setData(d); document.title = `${d.product.name} | Sagor Ventures`; } })
      .catch((e) => { if (!off) setError(e.message); });
    return () => { off = true; };
  }, [slug]);

  if (error) return <Shell><p className="py-24 text-center text-[#6b7168]">{error}. <a className="text-[#8a6c38] underline" href="/">Back to shop</a></p></Shell>;
  if (!data) return <Shell><p className="py-24 text-center text-[#6b7168]">Loading…</p></Shell>;

  const { product, images, reviews, related } = data;
  const gallery = images.length ? images.map((i) => ({ url: i.image_url, alt: i.alt_text || product.name })) : [{ url: product.image_url || FALLBACK, alt: product.name }];
  const inStock = Number(product.stock_quantity) > 0;
  const maxQty = Math.max(1, Math.min(10, Number(product.stock_quantity) || 1));
  const discount = product.compare_at_price && Number(product.compare_at_price) > Number(product.price) ? Math.round((1 - Number(product.price) / Number(product.compare_at_price)) * 100) : 0;

  async function addToBag() {
    const token = localStorage.getItem('sv_customer_token');
    if (!token) { window.location.href = '/?login=1'; return; }
    setBusy(true); setMsg('');
    try {
      const r = await fetch(`${API}/customer/cart/items`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ product_id: product.id, quantity: qty }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Could not add to bag');
      setMsg('added');
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }
  async function share() {
    const url = window.location.href;
    try { if (navigator.share) await navigator.share({ title: product.name, url }); else { await navigator.clipboard.writeText(url); setMsg('Link copied'); } } catch { /* user cancelled */ }
  }

  return (
    <Shell>
      <a href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-[#5f6b61] hover:text-[#173329]"><ArrowLeft size={16} /> Back to shop</a>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="aspect-[4/4.6] overflow-hidden rounded-2xl border border-[#e8e4da] bg-[#e9e2d4]"><img src={gallery[active]?.url} alt={gallery[active]?.alt} className="h-full w-full object-cover" /></div>
          {gallery.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto">{gallery.map((g, i) => <button key={i} onClick={() => setActive(i)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === active ? 'border-[#173329]' : 'border-transparent'}`}><img src={g.url} alt="" className="h-full w-full object-cover" /></button>)}</div>}
        </div>
        <div>
          {product.category_name && <p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#9a8a69]">{product.category_name}</p>}
          <h1 className="display-font mt-2 text-3xl text-[#1c2b23]">{product.name}</h1>
          {Number(product.review_count) > 0 && <p className="mt-2 flex items-center gap-1 text-sm text-[#b18a4b]"><Star size={14} fill="currentColor" /> {product.avg_rating} <span className="text-[#9a9c93]">({product.review_count} reviews)</span></p>}
          <div className="mt-4 flex items-baseline gap-3"><span className="text-3xl font-semibold text-[#173329]">{money(product.price)}</span>{discount > 0 && <><span className="text-lg text-[#9a9c93] line-through">{money(product.compare_at_price)}</span><span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">-{discount}%</span></>}</div>
          <p className={`mt-3 text-sm font-medium ${inStock ? 'text-emerald-700' : 'text-red-700'}`}>{inStock ? `In stock (${product.stock_quantity} available)` : 'Out of stock'}</p>
          {product.short_description && <p className="mt-4 leading-7 text-[#59635a]">{product.short_description}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-[#d8d3c6]"><button aria-label="Decrease" onClick={() => setQty(Math.max(1, qty - 1))} className="p-3"><Minus size={14} /></button><span className="w-8 text-center text-sm">{qty}</span><button aria-label="Increase" onClick={() => setQty(Math.min(maxQty, qty + 1))} className="p-3"><Plus size={14} /></button></div>
            <button disabled={!inStock || busy} onClick={addToBag} className="inline-flex items-center gap-2 rounded-full bg-[#173329] px-7 py-3 text-sm font-semibold text-white disabled:bg-slate-400"><ShoppingBag size={16} /> {inStock ? (busy ? 'Adding…' : 'Add to bag') : 'Out of stock'}</button>
            <button onClick={share} aria-label="Share" className="rounded-full border border-[#d8d3c6] p-3"><Share2 size={16} /></button>
          </div>
          {msg === 'added' ? <p className="mt-3 text-sm text-emerald-700">Added to bag. <a className="underline" href="/?cart=1">View bag &amp; checkout</a></p> : msg && <p className="mt-3 text-sm text-red-600">{msg}</p>}
          {product.sku && <p className="mt-5 text-xs text-[#9a9c93]">SKU: {product.sku}</p>}
        </div>
      </div>

      {product.description && <section className="mt-12"><h2 className="display-font text-xl">Description</h2><p className="mt-3 whitespace-pre-line leading-7 text-[#59635a]">{product.description}</p></section>}

      <section className="mt-12"><h2 className="display-font text-xl">Reviews</h2>
        {reviews.length === 0 ? <p className="mt-3 text-sm text-[#7b8178]">No reviews yet.</p> : <div className="mt-4 space-y-4">{reviews.map((r) => <div key={r.id} className="rounded-xl border border-[#e8e4da] bg-white p-4"><p className="text-sm text-[#b18a4b]">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} <span className="ml-2 text-[#1c2b23]">{r.author}</span></p>{r.title && <p className="mt-1 font-medium">{r.title}</p>}{r.body && <p className="mt-1 text-sm text-[#59635a]">{r.body}</p>}</div>)}</div>}
      </section>

      {related.length > 0 && <section className="mt-12"><h2 className="display-font text-xl">Related products</h2><div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">{related.map((p) => <a key={p.id} href={`/product/${p.slug}`} className="block overflow-hidden rounded-xl border border-[#e8e4da] bg-white"><div className="aspect-square bg-[#e9e2d4]"><img src={p.image_url || FALLBACK} alt={p.name} loading="lazy" className="h-full w-full object-cover" /></div><div className="p-3"><p className="line-clamp-1 text-sm font-medium">{p.name}</p><p className="text-sm text-[#173329]">{money(p.price)}</p></div></a>)}</div></section>}
    </Shell>
  );
}

function Shell({ children }) {
  return <div className="min-h-screen bg-[#f8f6ef] text-[#1c2b23]"><header className="border-b border-[#e8e4da] bg-white px-6 py-4"><a href="/" className="display-font text-xl font-bold text-[#173329]">Sagor Ventures</a></header><main className="mx-auto max-w-[1100px] px-6 py-8">{children}</main></div>;
}
