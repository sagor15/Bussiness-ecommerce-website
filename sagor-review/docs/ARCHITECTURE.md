# Architecture — Sagor Ventures

## Application modes
The platform is designed for both:
- **Single-vendor store:** Sagor Ventures sells and fulfils its own products.
- **Multi-vendor marketplace:** approved vendors can manage their own catalogues and receive orders.

A `vendors` table and `vendor_id` relationship are included from the start. Vendor onboarding, commissions, settlements and seller dashboards are implemented in a later phase.

## Main modules
1. Identity & access: customers, admins, vendors, roles.
2. Catalogue: categories, products, product images, inventory.
3. Commerce: carts, orders, order items, payments.
4. Marketplace: vendor profiles and vendor-owned products.
5. Operations: addresses, shipment tracking, coupons.
6. Admin: users, vendors, products, orders, settings and reports.

## API conventions
- Base URL: `/api`
- JSON request/response
- IDs are unsigned BIGINT values
- Money is stored as `DECIMAL(12,2)` and represented in BDT
- Timestamps are UTC at the application boundary; configure database/server timezone consistently.

## Initial roles
- `customer`
- `vendor`
- `admin`
- `super_admin`

Never trust a role or price sent by the browser. The API must derive permissions and authoritative totals from the database.
