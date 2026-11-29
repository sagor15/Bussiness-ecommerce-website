// Pure pricing helpers (no database access) so they can be unit-tested.
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const DEFAULT_STORE_SETTINGS = {
  store_name: 'Sagor Ventures', support_email: '', support_phone: '', address: '',
  currency: 'BDT', delivery_fee: 0, free_delivery_threshold: 3000, maintenance_mode: false, theme: 'forest'
};

export async function loadStoreSettings(db) {
  const [[row]] = await db.execute("SELECT setting_value FROM store_settings WHERE setting_key='store_profile'");
  let value = row?.setting_value;
  if (typeof value === 'string') { try { value = JSON.parse(value); } catch { value = null; } }
  return { ...DEFAULT_STORE_SETTINGS, ...(value || {}) };
}

// Delivery is free once the subtotal reaches the threshold (a threshold of 0 disables free delivery).
export function computeShipping(subtotal, settings) {
  const fee = Number(settings?.delivery_fee || 0);
  const threshold = Number(settings?.free_delivery_threshold || 0);
  if (threshold > 0 && Number(subtotal) >= threshold) return 0;
  return round2(Math.max(0, fee));
}

// Returns { ok, discount, reason }. Usage-limit checks that need the database live in the route.
export function computeDiscount(coupon, subtotal, now = new Date()) {
  if (!coupon) return { ok: false, discount: 0, reason: 'Coupon not found' };
  if (!coupon.is_active) return { ok: false, discount: 0, reason: 'This coupon is not active' };
  if (coupon.starts_at && new Date(coupon.starts_at) > now) return { ok: false, discount: 0, reason: 'This coupon is not valid yet' };
  if (coupon.expires_at && new Date(coupon.expires_at) < now) return { ok: false, discount: 0, reason: 'This coupon has expired' };
  if (coupon.usage_limit != null && Number(coupon.used_count) >= Number(coupon.usage_limit)) return { ok: false, discount: 0, reason: 'This coupon has reached its usage limit' };
  if (Number(subtotal) < Number(coupon.minimum_order || 0)) return { ok: false, discount: 0, reason: `Minimum order for this coupon is ৳${Number(coupon.minimum_order)}` };
  let discount = coupon.discount_type === 'percentage'
    ? Number(subtotal) * Number(coupon.discount_value) / 100
    : Number(coupon.discount_value);
  if (coupon.discount_type === 'percentage' && coupon.max_discount != null) discount = Math.min(discount, Number(coupon.max_discount));
  discount = round2(Math.min(Math.max(discount, 0), Number(subtotal)));
  return discount > 0 ? { ok: true, discount } : { ok: false, discount: 0, reason: 'This coupon gives no discount for this order' };
}

export const normalizeCouponCode = (code) => String(code || '').trim().toUpperCase();
export { round2 };
