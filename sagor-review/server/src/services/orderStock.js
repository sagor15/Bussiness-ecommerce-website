// Shared by customer cancel, admin cancel and (future) failed-payment cleanup.
// Must be called inside an open transaction on `conn`.
export async function releaseOrderResources(conn, orderId, { userId = null, note = 'Order cancelled' } = {}) {
  const [items] = await conn.execute('SELECT product_id, quantity FROM order_items WHERE order_id=?', [orderId]);
  for (const item of items) {
    if (!item.product_id) continue;
    await conn.execute('UPDATE products SET stock_quantity=stock_quantity+? WHERE id=?', [item.quantity, item.product_id]);
    const [[p]] = await conn.execute('SELECT stock_quantity FROM products WHERE id=?', [item.product_id]);
    await conn.execute(
      "INSERT INTO inventory_movements(product_id,changed_by,movement_type,quantity_change,quantity_after,note) VALUES(?,?,'return',?,?,?)",
      [item.product_id, userId, item.quantity, p.stock_quantity, note]
    );
  }
  const [redemptions] = await conn.execute('SELECT id, coupon_id FROM coupon_redemptions WHERE order_id=?', [orderId]);
  for (const r of redemptions) {
    await conn.execute('UPDATE coupons SET used_count=GREATEST(used_count,1)-1 WHERE id=?', [r.coupon_id]);
    await conn.execute('DELETE FROM coupon_redemptions WHERE id=?', [r.id]);
  }
}
