import { useEffect, useRef, useState, useCallback } from 'react';
import { lockScroll } from '../lib/scrollLock.js';
import { t } from '../lib/i18n.js';
import { X, Plus, Pencil, Download, Star, EyeOff, Eye, Trash2, Upload, ImagePlus } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const money = (v) => `৳${Number(v || 0).toLocaleString('en-BD')}`;
const fmt = (d) => (d ? new Date(d).toLocaleString() : '—');
const input = 'mt-1 w-full rounded-lg border p-2.5 text-sm';
const btn = 'rounded-lg border px-3 py-2 text-sm hover:bg-slate-50';
const btnPrimary = 'rounded-lg bg-[#15372b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60';
const card = 'rounded-xl border bg-white p-5';

export const EXTRA_PAGES = ['coupons', 'inventory', 'reports', 'reviews', 'staff', 'categories'];

function Modal({ title, onClose, children, wide, printable }) {
  const closeRef = useLatest(onClose);
  useEffect(() => {
    const unlock = lockScroll();
    const onKey = (ev) => { if (ev.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => { unlock(); window.removeEventListener('keydown', onKey); };
  }, [closeRef]);
  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4 ${printable ? 'print-wrap' : ''}`}>
      <div className={`max-h-[100dvh] w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-4 shadow-2xl sm:max-h-[92dvh] sm:rounded-2xl sm:p-6 ${printable ? 'print-area' : ''}`}>
        {title !== null && (
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100"><X /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/* Shared hook: load a resource and expose reload(). */
// `request` is re-created on every parent render, so it is kept in a ref to avoid reload loops.
function useLatest(value) { const ref = useRef(value); ref.current = value; return ref; }
function useLoad(request, path, setError) {
  const [data, setData] = useState(null);
  const req = useLatest(request);
  const reload = useCallback(async () => {
    try { setData(await req.current(path)); } catch (e) { setError(e.message); setData({}); }
  }, [req, path, setError]);
  useEffect(() => { reload(); }, [reload]);
  return [data, reload];
}

/* ------------------------------------------------------------ Dashboard add-ons */
export function DashboardExtras({ data, onNavigate }) {
  const days = data.dailySales || [];
  const max = Math.max(1, ...days.map((d) => Number(d.revenue || 0)));
  return (
    <div className="mt-6 grid gap-5 xl:grid-cols-3">
      <div className={`${card} xl:col-span-2`}>
        <h2 className="font-semibold">Sales · last 30 days</h2>
        {days.length === 0 ? <p className="mt-4 text-sm text-slate-500">No sales in the last 30 days.</p> : (
          <div className="mt-5 flex h-40 items-end gap-1" role="img" aria-label="Daily sales bars">
            {days.map((d) => (
              <div key={String(d.day)} className="group relative flex-1 rounded-t bg-[#15372b]/80 hover:bg-[#15372b]" style={{ height: `${Math.max(4, (Number(d.revenue) / max) * 100)}%` }}>
                <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-[10px] text-white group-hover:block">
                  {String(d.day).slice(0, 10)} · {money(d.revenue)} · {d.orders_count} orders
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className={card}>
        <h2 className="font-semibold">Orders by status</h2>
        <div className="mt-4 space-y-2 text-sm">
          {(data.ordersByStatus || []).map((s) => (
            <div key={s.status} className="flex justify-between"><span className="capitalize">{s.status}</span><strong>{s.count}</strong></div>
          ))}
          {!data.ordersByStatus?.length && <p className="text-slate-500">No orders yet.</p>}
        </div>
      </div>
      <div className={`${card} xl:col-span-3`}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Low stock (5 or fewer)</h2>
          {onNavigate && <button onClick={() => onNavigate('inventory')} className="text-xs font-semibold text-[#94743e]">Manage stock →</button>}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {(data.lowStockProducts || []).map((p) => (
            <div key={p.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
              <p className="truncate font-medium">{p.name}</p>
              <p className="text-xs text-slate-600">{p.sku} · <strong className="text-red-700">{p.stock_quantity} left</strong></p>
            </div>
          ))}
          {!data.lowStockProducts?.length && <p className="text-sm text-slate-500">All published products are well stocked.</p>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Order detail */
const STATUS_STYLE = {
  pending: 'bg-amber-100 text-amber-800', confirmed: 'bg-sky-100 text-sky-800', processing: 'bg-indigo-100 text-indigo-800',
  shipped: 'bg-violet-100 text-violet-800', delivered: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-red-100 text-red-700', refunded: 'bg-slate-200 text-slate-700',
  paid: 'bg-emerald-100 text-emerald-800', unpaid: 'bg-amber-100 text-amber-800', failed: 'bg-red-100 text-red-700'
};
const Pill = ({ value }) => <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${STATUS_STYLE[value] || 'bg-slate-100 text-slate-700'}`}>{String(value).replaceAll('_', ' ')}</span>;
const methodName = (p) => (p === 'sslcommerz' ? 'Online (SSLCOMMERZ)' : 'Cash on delivery');

// Timeline is returned newest-first. Collapse back-to-back identical entries (e.g. repeated courier refreshes).
function dedupeEvents(events) {
  const out = [];
  for (const e of events) { const prev = out[out.length - 1]; if (prev && prev.status === e.status && prev.note === e.note && prev.source === e.source) { prev.repeat = (prev.repeat || 1) + 1; continue; } out.push({ ...e }); }
  return out;
}

function InfoCard({ title, children }) {
  return <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"><h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</h3><div className="space-y-0.5 text-sm">{children}</div></section>;
}

export function OrderDetailModal({ id, request, onClose }) {
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [showAll, setShowAll] = useState(false);
  const req = useLatest(request);
  useEffect(() => { req.current(`/admin/orders/${id}`).then(setD).catch((e) => setErr(e.message)); }, [id, req]);
  const o = d?.order;
  const addr = o && (typeof o.shipping_address === 'string' ? JSON.parse(o.shipping_address) : o.shipping_address);
  const events = d ? dedupeEvents(d.events) : [];
  const shown = showAll ? events : events.slice(0, 5);
  const pay = d?.payments?.[0];
  const itemCount = d ? d.items.reduce((n, i) => n + Number(i.quantity), 0) : 0;
  return (
    <Modal title={null} onClose={onClose} wide printable>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {!d && !err && <p className="py-10 text-center text-sm text-slate-500">Loading order…</p>}
      {d && (
        <div className="text-sm">
          <header className="flex items-start justify-between gap-3 border-b pb-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Order</p>
              <h2 className="truncate text-xl font-semibold sm:text-2xl">{o.order_number}</h2>
              <p className="mt-1 text-xs text-slate-500">Placed {fmt(o.created_at)}</p>
              <div className="mt-3 flex flex-wrap gap-2"><Pill value={o.order_status} />{pay && <Pill value={pay.payment_status} />}<span className="inline-block rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{methodName(pay?.provider)}</span></div>
            </div>
            <button type="button" onClick={onClose} className="no-print -mr-1 shrink-0 rounded-lg p-2 hover:bg-slate-100" aria-label="Close"><X /></button>
          </header>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <InfoCard title="Customer">
              <p className="font-semibold">{o.customer_name}</p>
              <p><a className="text-[#15372b] underline-offset-2 hover:underline" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a></p>
              {o.customer_email && <p className="break-all text-slate-500">{o.customer_email}</p>}
            </InfoCard>
            <InfoCard title="Delivery address">
              <p>{addr?.address_line}</p>
              <p className="text-slate-500">{[addr?.upazila, addr?.district, addr?.division].filter(Boolean).join(', ')}</p>
            </InfoCard>
          </div>

          <section className="mt-5">
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Items ({itemCount})</h3>
            <ul className="divide-y rounded-xl border border-slate-200">
              {d.items.map((i, k) => (
                <li key={k} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0"><p className="font-medium">{i.product_name}</p><p className="text-xs text-slate-500">{i.sku} · {money(i.unit_price)} × {i.quantity}</p></div>
                  <p className="shrink-0 font-semibold">{money(i.line_total)}</p>
                </li>
              ))}
            </ul>
            <dl className="ml-auto mt-3 w-full max-w-xs space-y-1.5">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{money(o.subtotal)}</dd></div>
              {Number(o.discount_amount) > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount{o.coupon_code ? ` (${o.coupon_code})` : ''}</dt><dd>−{money(o.discount_amount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{Number(o.shipping_fee) > 0 ? money(o.shipping_fee) : 'Free'}</dd></div>
              <div className="flex justify-between rounded-lg bg-[#15372b] px-3 py-2 text-base font-bold text-white"><dt>Total</dt><dd>{money(o.grand_total)}</dd></div>
            </dl>
          </section>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <InfoCard title="Payment">
              {d.payments.length ? d.payments.map((p, k) => <p key={k}>{methodName(p.provider)} · <span className="capitalize">{p.payment_status}</span>{p.paid_at ? <span className="block text-xs text-slate-500">Paid {fmt(p.paid_at)}</span> : null}</p>) : <p className="text-slate-500">No payment record</p>}
            </InfoCard>
            <InfoCard title="Courier">
              {d.shipments.length ? d.shipments.map((s, k) => <p key={k}>{s.courier_name}<span className="block text-xs text-slate-500">{s.tracking_number || s.consignment_id} · {String(s.shipment_status).replaceAll('_', ' ')}</span></p>) : <p className="text-slate-500">Not booked yet</p>}
            </InfoCard>
          </div>

          <section className="mt-5">
            <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Timeline</h3>
            <ol className="relative ml-2 space-y-4 border-l-2 border-slate-200 pl-5">
              {shown.map((e, k) => (
                <li key={k} className="relative">
                  <span className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white ${k === 0 ? 'bg-[#15372b] ring-2 ring-[#15372b]/25' : 'bg-slate-300'}`} />
                  <p className="font-medium capitalize">{String(e.status).replaceAll('_', ' ')}{e.repeat > 1 && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">×{e.repeat}</span>}</p>
                  {e.note && <p className="text-xs text-slate-600">{e.note}</p>}
                  <p className="text-[11px] text-slate-400">{fmt(e.created_at)} · {e.source}</p>
                </li>
              ))}
            </ol>
            {events.length > 5 && <button type="button" onClick={() => setShowAll(!showAll)} className="no-print mt-3 text-xs font-semibold text-[#94743e]">{showAll ? 'Show less' : `Show all ${events.length} updates`}</button>}
          </section>

          <footer className="no-print sticky -bottom-4 -mx-4 mt-6 flex justify-end gap-2 border-t bg-white px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:px-6">
            <button type="button" className={btn} onClick={() => window.print()}>Print</button>
            <button type="button" className={btnPrimary} onClick={onClose}>Close</button>
          </footer>
        </div>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------------- Customer detail */
export function CustomerDetailModal({ id, request, onClose, onChanged, setError, setSuccess }) {
  const [d, setD] = useState(null);
  const req = useLatest(request);
  const load = useCallback(() => req.current(`/admin/customers/${id}`).then(setD).catch((e) => setError(e.message)), [id, req, setError]);
  useEffect(() => { load(); }, [load]);
  async function toggle() {
    const next = d.customer.status === 'active' ? 'suspended' : 'active';
    if (!window.confirm(t(next === 'suspended' ? 'Suspend this customer? They will be blocked from ordering.' : 'Reactivate this customer?'))) return;
    try { await request(`/admin/customers/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: next }) }); setSuccess(`Customer ${next}`); await load(); onChanged?.(); } catch (e) { setError(e.message); }
  }
  return (
    <Modal title={d?.customer.full_name || 'Customer'} onClose={onClose}>
      {!d ? <p className="text-sm text-slate-500">Loading…</p> : (
        <div className="space-y-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div><p>{d.customer.email}</p><p className="text-slate-500">{d.customer.phone || 'No phone'} · joined {fmt(d.customer.created_at)}</p></div>
            <button onClick={toggle} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${d.customer.status === 'active' ? 'border-red-200 text-red-700' : 'border-emerald-300 text-emerald-700'}`}>{d.customer.status === 'active' ? 'Suspend' : 'Reactivate'}</button>
          </div>
          <p>Status: <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{d.customer.status}</span></p>
          <div><p className="mb-2 text-xs uppercase text-slate-500">Saved addresses</p>{d.addresses.length ? d.addresses.map((a, k) => <p key={k} className="border-b py-1">{a.recipient_name}, {a.address_line}, {a.upazila}, {a.district}{a.is_default ? ' · default' : ''}</p>) : <p className="text-slate-500">None</p>}</div>
          <div><p className="mb-2 text-xs uppercase text-slate-500">Orders</p>{d.orders.length ? d.orders.map((o) => <div key={o.id} className="flex justify-between border-b py-1"><span>{o.order_number} · {o.order_status}</span><span>{money(o.grand_total)}</span></div>) : <p className="text-slate-500">No orders</p>}</div>
        </div>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------------------- Coupons */
const emptyCoupon = { code: '', description: '', discount_type: 'percentage', discount_value: '', minimum_order: '0', max_discount: '', usage_limit: '', per_user_limit: '1', starts_at: '', expires_at: '', is_active: true };
const toLocalInput = (v) => (v ? new Date(v).toISOString().slice(0, 16) : '');
function Coupons({ request, setError, setSuccess }) {
  const [data, reload] = useLoad(request, '/admin/coupons', setError);
  const [form, setForm] = useState(null); const [editId, setEditId] = useState(null); const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const edit = (c) => { setEditId(c.id); setForm({ ...emptyCoupon, ...c, description: c.description || '', max_discount: c.max_discount ?? '', usage_limit: c.usage_limit ?? '', starts_at: toLocalInput(c.starts_at), expires_at: toLocalInput(c.expires_at), is_active: Boolean(c.is_active), discount_value: String(c.discount_value), minimum_order: String(c.minimum_order), per_user_limit: String(c.per_user_limit) }); };
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = { ...form, discount_value: Number(form.discount_value), minimum_order: Number(form.minimum_order || 0), max_discount: form.max_discount === '' ? null : Number(form.max_discount), usage_limit: form.usage_limit === '' ? null : Number(form.usage_limit), per_user_limit: Number(form.per_user_limit || 0), starts_at: form.starts_at || null, expires_at: form.expires_at || null };
      await request(editId ? `/admin/coupons/${editId}` : '/admin/coupons', { method: editId ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setSuccess('Coupon saved'); setForm(null); setEditId(null); reload();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function toggle(c) { try { await request(`/admin/coupons/${c.id}/active`, { method: 'PATCH', body: JSON.stringify({ is_active: !c.is_active }) }); reload(); } catch (e) { setError(e.message); } }
  return (
    <div className={card}>
      <div className="flex items-center justify-between"><h2 className="font-semibold">Coupons</h2><button onClick={() => { setEditId(null); setForm(emptyCoupon); }} className={`${btnPrimary} flex items-center gap-2`}><Plus size={15} /> New coupon</button></div>
      <div className="mt-4 overflow-x-auto"><table className="rtable w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Code', 'Discount', 'Min order', 'Used', 'Valid until', 'Status', ''].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
        {(data?.coupons || []).map((c) => <tr key={c.id} className="border-t">
          <td className="p-3 font-mono font-semibold">{c.code}<span className="block font-sans text-xs font-normal text-slate-500">{c.description}</span></td>
          <td className="p-3">{c.discount_type === 'percentage' ? `${Number(c.discount_value)}%${c.max_discount ? ` (max ${money(c.max_discount)})` : ''}` : money(c.discount_value)}</td>
          <td className="p-3">{money(c.minimum_order)}</td><td className="p-3">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ''}</td><td className="p-3">{c.expires_at ? fmt(c.expires_at) : 'No expiry'}</td>
          <td className="p-3"><button onClick={() => toggle(c)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{c.is_active ? 'Active' : 'Disabled'}</button></td>
          <td className="p-3"><button onClick={() => edit(c)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Edit coupon"><Pencil size={15} /></button></td></tr>)}
      </tbody></table>{data && !data.coupons?.length && <p className="p-4 text-sm text-slate-500">No coupons yet.</p>}</div>
      {form && (
        <Modal title={editId ? 'Edit coupon' : 'New coupon'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Code<input required className={`${input} uppercase`} value={form.code} onChange={(e) => set('code', e.target.value)} placeholder="EID25" /></label>
            <label className="text-sm">Type<select className={input} value={form.discount_type} onChange={(e) => set('discount_type', e.target.value)}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (৳)</option></select></label>
            <label className="text-sm">Value<input required type="number" min="0.01" step="0.01" className={input} value={form.discount_value} onChange={(e) => set('discount_value', e.target.value)} /></label>
            <label className="text-sm">Minimum order (৳)<input type="number" min="0" className={input} value={form.minimum_order} onChange={(e) => set('minimum_order', e.target.value)} /></label>
            {form.discount_type === 'percentage' && <label className="text-sm">Max discount (৳, optional)<input type="number" min="0" className={input} value={form.max_discount} onChange={(e) => set('max_discount', e.target.value)} /></label>}
            <label className="text-sm">Total usage limit (blank = unlimited)<input type="number" min="1" className={input} value={form.usage_limit} onChange={(e) => set('usage_limit', e.target.value)} /></label>
            <label className="text-sm">Uses per customer (0 = unlimited)<input type="number" min="0" className={input} value={form.per_user_limit} onChange={(e) => set('per_user_limit', e.target.value)} /></label>
            <label className="text-sm">Starts<input type="datetime-local" className={input} value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} /></label>
            <label className="text-sm">Expires<input type="datetime-local" className={input} value={form.expires_at} onChange={(e) => set('expires_at', e.target.value)} /></label>
            <label className="text-sm sm:col-span-2">Description<input className={input} value={form.description} onChange={(e) => set('description', e.target.value)} /></label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Active</label>
            <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className={btn} onClick={() => setForm(null)}>Cancel</button><button disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : 'Save coupon'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- Inventory */
function Inventory({ request, setError, setSuccess }) {
  const [q, setQ] = useState(''); const [low, setLow] = useState(false); const [tab, setTab] = useState('stock');
  const path = tab === 'stock' ? `/admin/inventory?${new URLSearchParams({ q, ...(low ? { low: '1' } : {}) })}` : '/admin/inventory/movements';
  const [data, reload] = useLoad(request, path, setError);
  const [adj, setAdj] = useState(null); const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await request(`/admin/inventory/${adj.product.id}/adjust`, { method: 'POST', body: JSON.stringify({ change: Number(adj.change), movement_type: Number(adj.change) > 0 ? adj.type : 'adjustment', note: adj.note }) }); setSuccess(`Stock updated. New quantity: ${r.stock_quantity}`); setAdj(null); reload(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center gap-2">
        {['stock', 'movements'].map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === t ? 'bg-[#15372b] text-white' : 'border'}`}>{t === 'stock' ? 'Stock levels' : 'Movement history'}</button>)}
        {tab === 'stock' && <><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or SKU" className="ml-auto rounded-lg border p-2 text-sm" /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> Low stock only</label></>}
      </div>
      <div className="mt-4 overflow-x-auto">
        {tab === 'stock' ? (
          <table className="rtable w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Product', 'SKU', 'Status', 'In stock', ''].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
            {(data?.products || []).map((p) => <tr key={p.id} className="border-t"><td className="p-3 font-medium">{p.name}</td><td className="p-3 text-slate-500">{p.sku}</td><td className="p-3">{p.status}</td>
              <td className={`p-3 font-semibold ${p.stock_quantity <= 5 ? 'text-red-700' : ''}`}>{p.stock_quantity}</td><td className="p-3"><button className={btn} onClick={() => setAdj({ product: p, change: '', type: 'restock', note: '' })}>Adjust</button></td></tr>)}
          </tbody></table>
        ) : (
          <table className="rtable w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['When', 'Product', 'Type', 'Change', 'After', 'Note', 'By'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
            {(data?.movements || []).map((m) => <tr key={m.id} className="border-t"><td className="p-3 whitespace-nowrap">{fmt(m.created_at)}</td><td className="p-3">{m.product_name}</td><td className="p-3 capitalize">{m.movement_type}</td><td className={`p-3 font-semibold ${m.quantity_change < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{m.quantity_change > 0 ? '+' : ''}{m.quantity_change}</td><td className="p-3">{m.quantity_after}</td><td className="p-3 text-slate-500">{m.note}</td><td className="p-3 text-slate-500">{m.changed_by_name || '—'}</td></tr>)}
          </tbody></table>
        )}
        {data && !(data.products || data.movements)?.length && <p className="p-4 text-sm text-slate-500">Nothing to show.</p>}
      </div>
      {adj && (
        <Modal title={`Adjust stock · ${adj.product.name}`} onClose={() => setAdj(null)}>
          <form onSubmit={save} className="space-y-4">
            <p className="text-sm text-slate-600">Current stock: <strong>{adj.product.stock_quantity}</strong>. Use a positive number to add, negative to remove.</p>
            <label className="block text-sm">Change<input required type="number" step="1" className={input} value={adj.change} onChange={(e) => setAdj({ ...adj, change: e.target.value })} /></label>
            {Number(adj.change) > 0 && <label className="block text-sm">Reason<select className={input} value={adj.type} onChange={(e) => setAdj({ ...adj, type: e.target.value })}><option value="restock">Restock (new supply)</option><option value="adjustment">Correction</option></select></label>}
            <label className="block text-sm">Note<input className={input} value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="e.g. supplier delivery, damaged items" /></label>
            <div className="flex justify-end gap-3"><button type="button" className={btn} onClick={() => setAdj(null)}>Cancel</button><button disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : 'Update stock'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------- Reports */
const iso = (d) => d.toISOString().slice(0, 10);
function Reports({ request, setError, download }) {
  const [range, setRange] = useState({ from: iso(new Date(Date.now() - 29 * 864e5)), to: iso(new Date()) });
  const [data, reload] = useLoad(request, `/admin/reports/sales?from=${range.from}&to=${range.to}`, setError);
  const t = data?.totals;
  return (
    <div className="space-y-5">
      <div className={`${card} flex flex-wrap items-end gap-3`}>
        <label className="text-sm">From<input type="date" className={input} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
        <label className="text-sm">To<input type="date" className={input} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
        <button onClick={reload} className={btnPrimary}>Apply</button>
        <button onClick={() => download(`/admin/reports/orders.csv?from=${range.from}&to=${range.to}`, `orders_${range.from}_${range.to}.csv`)} className={`${btn} ml-auto flex items-center gap-2`}><Download size={15} /> Export orders (CSV)</button>
      </div>
      {t && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[['Revenue', money(t.revenue)], ['Orders', t.orders], ['Avg order', money(t.avg_order_value)], ['Discounts given', money(t.discounts)], ['Cancelled/refunded', t.cancelled_orders]].map(([l, v]) => <div key={l} className={card}><p className="text-sm text-slate-500">{l}</p><p className="mt-2 text-2xl font-bold">{v}</p></div>)}
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <div className={card}><h3 className="font-semibold">Top products</h3>{data.topProducts.map((p, i) => <div key={i} className="mt-3 flex justify-between text-sm"><span>{p.product_name}</span><span>{p.units} · {money(p.revenue)}</span></div>)}{!data.topProducts.length && <p className="mt-3 text-sm text-slate-500">No data.</p>}</div>
            <div className={card}><h3 className="font-semibold">By payment method</h3>{data.byPayment.map((p, i) => <div key={i} className="mt-3 flex justify-between text-sm"><span>{p.provider === 'sslcommerz' ? 'SSLCOMMERZ' : 'Cash on delivery'}</span><span>{p.orders} · {money(p.revenue)}</span></div>)}{!data.byPayment.length && <p className="mt-3 text-sm text-slate-500">No data.</p>}</div>
            <div className={card}><h3 className="font-semibold">Top districts</h3>{data.byDistrict.map((p, i) => <div key={i} className="mt-3 flex justify-between text-sm"><span>{p.district || '—'}</span><span>{p.orders} · {money(p.revenue)}</span></div>)}{!data.byDistrict.length && <p className="mt-3 text-sm text-slate-500">No data.</p>}</div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------- Reviews */
function Reviews({ request, setError }) {
  const [data, reload] = useLoad(request, '/admin/reviews', setError);
  async function toggle(r) { try { await request(`/admin/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify({ is_visible: !r.is_visible }) }); reload(); } catch (e) { setError(e.message); } }
  return (
    <div className={card}><h2 className="font-semibold">Customer reviews</h2>
      <div className="mt-4 divide-y">
        {(data?.reviews || []).map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-4 py-3 text-sm">
            <div className={r.is_visible ? '' : 'opacity-50'}>
              <p className="flex items-center gap-1 font-medium">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} className={n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)} <span className="ml-2">{r.product_name}</span></p>
              {r.title && <p className="font-medium">{r.title}</p>}<p className="text-slate-600">{r.body}</p><p className="text-xs text-slate-500">{r.author} · {fmt(r.created_at)}</p>
            </div>
            <button onClick={() => toggle(r)} className={`${btn} flex items-center gap-1`}>{r.is_visible ? <><EyeOff size={14} /> Hide</> : <><Eye size={14} /> Show</>}</button>
          </div>
        ))}
        {data && !data.reviews?.length && <p className="py-4 text-sm text-slate-500">No reviews yet. Customers can review products after delivery.</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ Staff */
function Staff({ request, setError, setSuccess }) {
  const [data, reload] = useLoad(request, '/admin/staff', setError);
  const [form, setForm] = useState({ email: '', role_ids: [] });
  const toggleRole = (id) => setForm((f) => ({ ...f, role_ids: f.role_ids.includes(id) ? f.role_ids.filter((x) => x !== id) : [...f.role_ids, id] }));
  async function save(e) { e.preventDefault(); try { await request('/admin/staff', { method: 'PUT', body: JSON.stringify(form) }); setSuccess('Staff access saved'); setForm({ email: '', role_ids: [] }); reload(); } catch (err) { setError(err.message); } }
  async function remove(u) { if (!window.confirm(t(`Remove admin access for ${u.email}?`))) return; try { await request(`/admin/staff/${u.id}`, { method: 'DELETE' }); setSuccess('Staff access removed'); reload(); } catch (err) { setError(err.message); } }
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <div className={`${card} xl:col-span-2`}><h2 className="font-semibold">Staff accounts</h2>
        <div className="mt-4 divide-y">{(data?.staff || []).map((u) => <div key={u.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{u.full_name} <span className="text-xs text-slate-500">({u.role})</span></p><p className="text-xs text-slate-500">{u.email} · {u.role_keys || (u.role === 'super_admin' ? 'all permissions' : 'no permissions assigned')}</p></div>{u.role === 'admin' && <button onClick={() => remove(u)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Remove staff"><Trash2 size={16} /></button>}</div>)}</div>
      </div>
      <form onSubmit={save} className={card}><h2 className="font-semibold">Add / update staff</h2>
        <p className="mt-1 text-xs text-slate-500">The person must already have a customer account. Saving replaces their roles.</p>
        <label className="mt-4 block text-sm">Account email<input required type="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <div className="mt-3 space-y-2">{(data?.roles || []).map((r) => <label key={r.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.role_ids.includes(r.id)} onChange={() => toggleRole(r.id)} />{r.role_name}</label>)}</div>
        <button className={`${btnPrimary} mt-5 w-full`}>Save staff access</button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------------ Router */
export function AdminExtras({ page, request, setError, setSuccess, download }) {
  const props = { request, setError, setSuccess };
  if (page === 'coupons') return <Coupons {...props} />;
  if (page === 'inventory') return <Inventory {...props} />;
  if (page === 'reports') return <Reports {...props} download={download} />;
  if (page === 'reviews') return <Reviews {...props} />;
  if (page === 'staff') return <Staff {...props} />;
  if (page === 'categories') return <Categories {...props} />;
  return null;
}


/* -------------------------------------------------------------------- Product images */
export function ProductImages({ urls = [], onChange, token }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [link, setLink] = useState('');
  const MAX = 8;
  async function pick(e) {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    if (urls.length + files.length > MAX) { setErr(`Maximum ${MAX} images per product`); return; }
    setBusy(true); setErr('');
    try {
      const f = new FormData(); files.forEach((x) => f.append('images', x));
      const r = await fetch(`${API}/admin/uploads/product-images`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: f });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Upload failed');
      onChange([...urls, ...d.urls]);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  }
  function addLink() {
    const v = link.trim(); if (!v) return;
    if (!/^https?:\/\//i.test(v)) { setErr('Image link must start with http:// or https://'); return; }
    if (urls.length >= MAX) { setErr(`Maximum ${MAX} images per product`); return; }
    setErr(''); onChange([...urls, v]); setLink('');
  }
  const makeMain = (i) => onChange([urls[i], ...urls.filter((_, k) => k !== i)]);
  const remove = (i) => onChange(urls.filter((_, k) => k !== i));
  return (
    <div className="sm:col-span-2">
      <p className="text-sm">Product images <span className="text-xs text-slate-500">(first image is the main one · JPG/PNG/WebP · up to {MAX})</span></p>
      <div className="mt-2 flex flex-wrap gap-3">
        {urls.map((u, i) => (
          <div key={u + i} className="relative h-24 w-24 overflow-hidden rounded-lg border bg-slate-50">
            <img src={u} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-[#15372b] px-1.5 py-0.5 text-[10px] text-white">Main</span>}
            <button type="button" aria-label="Remove image" onClick={() => remove(i)} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-red-600"><X size={12} /></button>
            {i !== 0 && <button type="button" onClick={() => makeMain(i)} className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-[10px] text-white">Make main</button>}
          </div>
        ))}
        {urls.length < MAX && (
          <label className={`flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-xs text-slate-500 hover:bg-slate-50 ${busy ? 'opacity-60' : ''}`}>
            {busy ? 'Uploading…' : <><ImagePlus size={20} />Upload</>}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={busy} onChange={pick} />
          </label>
        )}
      </div>
      <div className="mt-3 flex gap-2"><input className={`${input} mt-0`} placeholder="…or paste an image link (https://…)" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} /><button type="button" onClick={addLink} className={btn}>Add</button></div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------- Categories */
const slugify = (v) => String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const emptyCategory = { name: '', slug: '', parent_id: '', description: '', sort_order: '0', is_active: true };
function Categories({ request, setError, setSuccess }) {
  const [data, reload] = useLoad(request, '/admin/categories', setError);
  const [form, setForm] = useState(null); const [editId, setEditId] = useState(null); const [busy, setBusy] = useState(false); const [slugTouched, setSlugTouched] = useState(false);
  const list = data?.categories || [];
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  // A category may not become its own parent or move under one of its descendants.
  const descendants = (id) => { const out = new Set([id]); let grew = true; while (grew) { grew = false; for (const c of list) if (c.parent_id && out.has(c.parent_id) && !out.has(c.id)) { out.add(c.id); grew = true; } } return out; };
  const blocked = editId ? descendants(editId) : new Set();
  const edit = (c) => { setEditId(c.id); setSlugTouched(true); setForm({ name: c.name, slug: c.slug, parent_id: c.parent_id ? String(c.parent_id) : '', description: c.description || '', sort_order: String(c.sort_order ?? 0), is_active: Boolean(c.is_active) }); };
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = { name: form.name.trim(), slug: (form.slug || slugify(form.name)).trim(), parent_id: form.parent_id ? Number(form.parent_id) : null, description: form.description.trim() || null, sort_order: Number(form.sort_order || 0), is_active: form.is_active };
      if (!/^[a-z0-9-]{2,}$/.test(body.slug)) throw new Error('Slug must be lowercase letters, numbers and dashes (at least 2 characters)');
      await request(editId ? `/admin/categories/${editId}` : '/admin/categories', { method: editId ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setSuccess(editId ? 'Category updated' : 'Category created'); setForm(null); setEditId(null); reload();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function toggle(c) {
    try { await request(`/admin/categories/${c.id}`, { method: 'PUT', body: JSON.stringify({ name: c.name, slug: c.slug, parent_id: c.parent_id || null, description: c.description || null, sort_order: Number(c.sort_order || 0), is_active: !c.is_active }) }); reload(); } catch (e) { setError(e.message); }
  }
  async function remove(c) {
    const n = Number(c.product_count || 0);
    if (!window.confirm(`Delete category "${c.name}"?${n ? ` ${n} product(s) will become uncategorised.` : ''} Sub-categories will become top-level.`)) return;
    try { await request(`/admin/categories/${c.id}`, { method: 'DELETE' }); setSuccess('Category deleted'); reload(); } catch (e) { setError(e.message); }
  }
  const byParent = (pid) => list.filter((c) => (c.parent_id || null) === pid);
  const rows = []; const walk = (pid, depth) => byParent(pid).forEach((c) => { rows.push({ c, depth }); walk(c.id, depth + 1); }); walk(null, 0);
  const seen = new Set(rows.map((r) => r.c.id)); list.forEach((c) => { if (!seen.has(c.id)) rows.push({ c, depth: 0 }); });
  return (
    <div className={card}>
      <div className="flex items-center justify-between"><h2 className="font-semibold">Categories</h2><button onClick={() => { setEditId(null); setSlugTouched(false); setForm(emptyCategory); }} className={`${btnPrimary} flex items-center gap-2`}><Plus size={15} /> New category</button></div>
      <div className="mt-4 overflow-x-auto"><table className="rtable w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Name', 'Slug', 'Products', 'Order', 'Status', ''].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
        {rows.map(({ c, depth }) => <tr key={c.id} className="border-t">
          <td className="p-3"><span style={{ paddingLeft: depth * 18 }}>{depth > 0 && '↳ '}<b>{c.name}</b></span>{c.description && <span className="block text-xs text-slate-500" style={{ paddingLeft: depth * 18 }}>{c.description}</span>}</td>
          <td className="p-3 font-mono text-xs">{c.slug}</td><td className="p-3">{c.product_count ?? 0}</td><td className="p-3">{c.sort_order}</td>
          <td className="p-3"><button onClick={() => toggle(c)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{c.is_active ? 'Active' : 'Hidden'}</button></td>
          <td className="p-3"><div className="flex gap-1"><button onClick={() => edit(c)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Edit category"><Pencil size={15} /></button><button onClick={() => remove(c)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label="Delete category"><Trash2 size={15} /></button></div></td></tr>)}
      </tbody></table>{data && !list.length && <p className="p-4 text-sm text-slate-500">No categories yet. Click “New category”.</p>}</div>
      {form && (
        <Modal title={editId ? 'Edit category' : 'New category'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Name<input required className={input} value={form.name} onChange={(e) => { set('name', e.target.value); if (!slugTouched) set('slug', slugify(e.target.value)); }} /></label>
            <label className="text-sm">Slug (used in URLs)<input required className={`${input} font-mono`} value={form.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value); }} placeholder="men-shirts" /></label>
            <label className="text-sm">Parent category<select className={input} value={form.parent_id} onChange={(e) => set('parent_id', e.target.value)}><option value="">None (top level)</option>{list.filter((c) => !blocked.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="text-sm">Sort order<input type="number" className={input} value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} /></label>
            <label className="text-sm sm:col-span-2">Description<textarea rows="2" className={input} value={form.description} onChange={(e) => set('description', e.target.value)} /></label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Visible in the store</label>
            <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className={btn} onClick={() => setForm(null)}>Cancel</button><button disabled={busy} className={btnPrimary}>{busy ? 'Saving…' : 'Save category'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
