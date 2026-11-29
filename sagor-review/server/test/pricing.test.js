import test from 'node:test';
import assert from 'node:assert/strict';
import { computeShipping, computeDiscount, normalizeCouponCode } from '../src/services/pricing.js';

test('shipping: fee applies below threshold, free at/above', () => {
  const s = { delivery_fee: 80, free_delivery_threshold: 3000 };
  assert.equal(computeShipping(2999.99, s), 80);
  assert.equal(computeShipping(3000, s), 0);
});
test('shipping: threshold 0 never gives free delivery; missing settings => 0', () => {
  assert.equal(computeShipping(99999, { delivery_fee: 60, free_delivery_threshold: 0 }), 60);
  assert.equal(computeShipping(100, {}), 0);
});
const base = { is_active: 1, discount_type: 'percentage', discount_value: 10, minimum_order: 500, usage_limit: null, used_count: 0, starts_at: null, expires_at: null, max_discount: null };
test('discount: percentage, cap and subtotal ceiling', () => {
  assert.equal(computeDiscount(base, 1000).discount, 100);
  assert.equal(computeDiscount({ ...base, max_discount: 50 }, 1000).discount, 50);
  assert.equal(computeDiscount({ ...base, discount_type: 'fixed', discount_value: 5000, minimum_order: 0 }, 700).discount, 700);
});
test('discount: rejects inactive / expired / future / exhausted / below minimum / unknown', () => {
  assert.equal(computeDiscount({ ...base, is_active: 0 }, 1000).ok, false);
  assert.equal(computeDiscount({ ...base, expires_at: '2000-01-01' }, 1000).ok, false);
  assert.equal(computeDiscount({ ...base, starts_at: '2999-01-01' }, 1000).ok, false);
  assert.equal(computeDiscount({ ...base, usage_limit: 3, used_count: 3 }, 1000).ok, false);
  assert.equal(computeDiscount(base, 499).ok, false);
  assert.equal(computeDiscount(null, 1000).ok, false);
});
test('coupon code normalisation', () => assert.equal(normalizeCouponCode('  eid25 '), 'EID25'));
