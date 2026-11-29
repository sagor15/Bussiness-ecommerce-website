import { useEffect, useState, useCallback } from 'react';
import { Star } from 'lucide-react';

const field = 'mt-2 w-full rounded-lg border p-2.5 text-sm';
const small = 'rounded-full bg-[#173329] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60';

async function call(API, token, path, method = 'GET', body) {
  const r = await fetch(`${API}/customer${path}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || 'Request failed');
  return d;
}

const emptyAddress = { recipient_name: '', phone: '', division: '', district: '', upazila: '', address_line: '', is_default: false };

/* Profile, password and saved delivery addresses (all optional, collapsed by default). */
export function AccountPanel({ API, token, customer, onProfileSaved }) {
  const [open, setOpen] = useState('');
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [profile, setProfile] = useState({ full_name: customer?.name || '', phone: '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [addresses, setAddresses] = useState([]); const [addr, setAddr] = useState(null);
  const flash = (m) => { setErr(''); setMsg(m); };
  const fail = (e) => { setMsg(''); setErr(e.message); };

  const loadAddresses = useCallback(() => call(API, token, '/addresses').then((d) => setAddresses(d.addresses || [])).catch(() => {}), [API, token]);
  useEffect(() => { call(API, token, '/profile').then((d) => setProfile({ full_name: d.profile.full_name, phone: d.profile.phone || '' })).catch(() => {}); loadAddresses(); }, [API, token, loadAddresses]);

  const saveProfile = async (e) => { e.preventDefault(); try { await call(API, token, '/profile', 'PUT', profile); onProfileSaved?.(profile.full_name); flash('Profile updated'); } catch (x) { fail(x); } };
  const changePassword = async (e) => { e.preventDefault(); try { await call(API, token, '/password', 'POST', pw); setPw({ current_password: '', new_password: '' }); flash('Password changed'); } catch (x) { fail(x); } };
  const saveAddress = async (e) => { e.preventDefault(); try { await call(API, token, addr.id ? `/addresses/${addr.id}` : '/addresses', addr.id ? 'PUT' : 'POST', addr); setAddr(null); flash('Address saved'); loadAddresses(); } catch (x) { fail(x); } };
  const removeAddress = async (a) => { if (!window.confirm('Delete this address?')) return; try { await call(API, token, `/addresses/${a.id}`, 'DELETE'); loadAddresses(); } catch (x) { fail(x); } };
  const tab = (id, label) => <button type="button" onClick={() => { setOpen(open === id ? '' : id); setMsg(''); setErr(''); }} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${open === id ? 'border-[#173329] bg-[#173329] text-white' : 'border-[#ddd8cc]'}`}>{label}</button>;

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-2">{tab('profile', 'Edit profile')}{tab('password', 'Change password')}{tab('addresses', `Addresses (${addresses.length})`)}</div>
      {msg && <p className="mt-3 text-xs text-emerald-700">{msg}</p>}{err && <p className="mt-3 text-xs text-red-600">{err}</p>}
      {open === 'profile' && (
        <form onSubmit={saveProfile} className="mt-3 rounded-2xl border border-[#e7e2d7] bg-white p-4">
          <label className="text-xs">Full name<input required minLength={2} className={field} value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} /></label>
          <label className="mt-3 block text-xs">Phone<input className={field} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label>
          <button className={`${small} mt-4`}>Save profile</button>
        </form>
      )}
      {open === 'password' && (
        <form onSubmit={changePassword} className="mt-3 rounded-2xl border border-[#e7e2d7] bg-white p-4">
          <label className="text-xs">Current password<input required type="password" autoComplete="current-password" className={field} value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></label>
          <label className="mt-3 block text-xs">New password (8+ characters)<input required minLength={8} type="password" autoComplete="new-password" className={field} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></label>
          <button className={`${small} mt-4`}>Change password</button>
          <p className="mt-2 text-[10px] text-[#85877d]">Signed up with Google? You have no password yet, so this option does not apply to you.</p>
        </form>
      )}
      {open === 'addresses' && (
        <div className="mt-3 rounded-2xl border border-[#e7e2d7] bg-white p-4">
          {addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-3 border-b py-3 text-xs last:border-0">
              <div><p className="font-semibold">{a.recipient_name} · {a.phone}{a.is_default ? <span className="ml-2 rounded-full bg-[#f1ead9] px-2 py-0.5 text-[9px] font-bold uppercase text-[#6e5528]">Default</span> : null}</p><p className="text-[#777b70]">{a.address_line}, {a.upazila}, {a.district}, {a.division}</p></div>
              <div className="flex gap-3 whitespace-nowrap"><button type="button" onClick={() => setAddr({ ...a, is_default: Boolean(a.is_default) })} className="font-semibold text-[#94743e]">Edit</button><button type="button" onClick={() => removeAddress(a)} className="font-semibold text-red-600">Delete</button></div>
            </div>
          ))}
          {!addresses.length && !addr && <p className="text-xs text-[#85877d]">No saved addresses yet. Saved addresses can be picked at checkout.</p>}
          {addr ? (
            <form onSubmit={saveAddress} className="mt-3 grid gap-2 sm:grid-cols-2">
              {[['recipient_name', 'Recipient name'], ['phone', 'Phone'], ['division', 'Division'], ['district', 'District'], ['upazila', 'Upazila']].map(([k, l]) => <input key={k} required className="rounded-lg border p-2.5 text-sm" placeholder={l} value={addr[k] || ''} onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} />)}
              <input required minLength={5} className="rounded-lg border p-2.5 text-sm sm:col-span-2" placeholder="Full address" value={addr.address_line || ''} onChange={(e) => setAddr({ ...addr, address_line: e.target.value })} />
              <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" checked={Boolean(addr.is_default)} onChange={(e) => setAddr({ ...addr, is_default: e.target.checked })} /> Make default</label>
              <div className="flex gap-2 sm:col-span-2"><button className={small}>Save address</button><button type="button" onClick={() => setAddr(null)} className="rounded-full border px-4 py-2 text-xs">Cancel</button></div>
            </form>
          ) : <button type="button" onClick={() => setAddr(emptyAddress)} className={`${small} mt-3`}>Add address</button>}
        </div>
      )}
    </div>
  );
}

/* "Rate this product" for items in delivered orders. */
export function ReviewButton({ API, token, productId }) {
  const [open, setOpen] = useState(false); const [rating, setRating] = useState(5);
  const [text, setText] = useState({ title: '', body: '' }); const [state, setState] = useState('');
  const submit = async (e) => { e.preventDefault(); try { await call(API, token, '/reviews', 'POST', { product_id: productId, rating, ...text }); setState('Thanks for your review!'); setOpen(false); } catch (x) { setState(x.message); } };
  if (state === 'Thanks for your review!') return <span className="text-[10px] text-emerald-700">{state}</span>;
  return (
    <span className="block">
      <button type="button" onClick={() => setOpen(!open)} className="text-[10px] font-semibold text-[#94743e]">{open ? 'Close' : 'Write a review'}</button>
      {state && <span className="ml-2 text-[10px] text-red-600">{state}</span>}
      {open && (
        <form onSubmit={submit} className="mt-2 rounded-xl bg-[#f7f5ef] p-3">
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star`}><Star size={18} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} /></button>)}</div>
          <input className="mt-2 w-full rounded-lg border p-2 text-xs" placeholder="Title (optional)" maxLength={120} value={text.title} onChange={(e) => setText({ ...text, title: e.target.value })} />
          <textarea className="mt-2 w-full rounded-lg border p-2 text-xs" rows="2" placeholder="Share your experience" maxLength={2000} value={text.body} onChange={(e) => setText({ ...text, body: e.target.value })} />
          <button className="mt-2 rounded-full bg-[#173329] px-3 py-1.5 text-[10px] font-semibold text-white">Submit review</button>
        </form>
      )}
    </span>
  );
}
