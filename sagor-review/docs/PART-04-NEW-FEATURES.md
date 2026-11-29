# Part 04 — Review fixes and new features

Everything from earlier parts is unchanged in behaviour (storefront, cart, checkout, SSLCOMMERZ, Steadfast, themes, order cancel window, admin RBAC). This update fixes bugs found in review and adds new modules.

## Apply
1. Back up the database and the project folder.
2. Run the new migration **once**: `mysql -u root -p sagor_ventures_shop < database/migrations/007_coupons_inventory_wishlist_reviews.sql`
   (MySQL has no `ADD COLUMN IF NOT EXISTS`; a second run fails harmlessly on the first `ALTER`.)
3. Optional: add `TRUST_PROXY=1` to `server/.env` if you deploy behind nginx / Cloudflare (see `.env.example`).
4. `npm install` is not needed (no new dependencies). Restart server and client.
5. Run tests: `cd server && npm test` (13 tests, no database required).

## Bugs fixed
| Problem | Fix |
|---|---|
| "Pay now" button called `/api/customer/orders/:id/pay`, which did not exist (404). | Route added; creates a fresh SSLCOMMERZ session with a unique transaction id. |
| SSLCOMMERZ session response has no `tran_id`, so `provider_transaction_id` was saved as NULL and the payment callback could not find the payment. | The transaction id we send is now stored. |
| Checkout always charged ৳0 delivery, ignoring Settings → delivery fee / free-delivery threshold. | Delivery fee is applied server-side; the banner "Free delivery over ৳3,000" is now driven by settings. |
| `maintenance_mode` setting did nothing. | New orders are refused (HTTP 503) and the storefront shows a notice. |
| Any admin account (even with no role) could edit products and store settings. | New permissions `products.manage`, `settings.manage`. **Staff who are not `super_admin` need a role that includes them** (migration grants `products.manage` to Catalog Manager). |
| A demoted/suspended admin or customer kept access until the JWT expired (1 day). | Admin and customer routes re-check the account status in the database. |
| Login / register / Google endpoints only had the global 300 req / 15 min limit. | 20 attempts / 15 min per IP on credential endpoints. |
| Refunded orders were counted as sales on the dashboard. | Cancelled and refunded orders are excluded. |
| Stock was returned on cancel without any history; customer cancel left no timeline entry. | Every stock change is recorded in `inventory_movements`; cancel writes a tracking event. |
| Admin mobile view had no navigation (sidebar hidden below `md`). | Section dropdown added to the header. |

## New features
**Storefront / customer**
- Coupon code at checkout with live price summary (subtotal, delivery, discount, total).
- Saved addresses (add / edit / delete / default) and "use saved address" at checkout.
- Edit profile, change password.
- Wishlist synced to the account (still works locally when logged out).
- Verified-purchase reviews (after delivery) and star ratings on product cards.
- Free-delivery progress hint in the bag.

**Admin**
- Order details modal (items, totals, coupon, payment, courier, full timeline, print) and order search/status filter.
- Coupons: percentage/fixed, minimum order, max discount, total and per-customer limits, start/expiry, enable/disable. Usage is released again if the order is cancelled.
- Inventory: stock levels, low-stock filter, adjust stock with reason, movement history.
- Reports: revenue, orders, average order, discounts, top products, payment split, top districts, date range, **orders CSV export** (formula-injection safe).
- Dashboard: 30-day sales bars, orders by status, low-stock list.
- Customers: search, detail view (orders, addresses), suspend / reactivate.
- Reviews moderation (hide / show).
- Staff management (super admin only): grant roles by email, remove staff access.

## New API (all admin routes need the listed permission; `super_admin` bypasses)
| Route | Permission |
|---|---|
| `GET /api/store/settings` (public) | — |
| `POST /api/customer/checkout/preview` | login |
| `POST /api/customer/orders/:id/pay` | login |
| `GET/PUT /api/customer/profile`, `POST /api/customer/password` | login |
| `GET/POST/PUT/DELETE /api/customer/addresses[/:id]` | login |
| `GET/PUT/DELETE /api/customer/wishlist[/:productId]` | login |
| `POST /api/customer/reviews`, `GET /api/products/:id/reviews` | login / public |
| `GET /api/admin/orders/:id` | `orders.view` |
| `GET /api/admin/reports/sales`, `GET /api/admin/reports/orders.csv` | `reports.view` |
| `GET/POST/PUT /api/admin/coupons`, `PATCH /api/admin/coupons/:id/active` | `coupons.view` / `coupons.manage` |
| `GET /api/admin/inventory`, `GET /api/admin/inventory/movements`, `POST /api/admin/inventory/:productId/adjust` | `inventory.view` / `inventory.manage` |
| `GET /api/admin/customers/:id`, `PATCH /api/admin/customers/:id/status` | `customers.view` / `customers.manage` |
| `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id` | `reviews.manage` |
| `GET/PUT/DELETE /api/admin/staff` | super_admin |

## Verification status (be honest about it)
- Passed here: syntax check of all server files, 13 automated tests (pricing/coupon maths and route authorization/validation against a stubbed database), JSX parse and undefined-identifier check of all four client files.
- **Not run here:** `vite build` (the bundled `client/node_modules` was installed on Windows and lacks Linux native binaries — run `npm install` locally), a real MySQL, browser clicking, SSLCOMMERZ and Steadfast sandboxes. Test checkout, coupon, "Pay now" and the admin pages locally before production.

## Known limitations left as-is
- `App.jsx` returns `<AdminApp/>` before calling hooks; this works because `/admin` is a full page load, but splitting into a router is cleaner.
- `GET /customer/orders` runs several queries per order; fine for normal volumes, worth batching if customers have hundreds of orders.
- Real credentials were present in the uploaded `server/.env` / `client/.env`. They are not in git, but if the ZIP was shared, rotate the JWT secret, DB password, SSLCOMMERZ and Steadfast keys.
