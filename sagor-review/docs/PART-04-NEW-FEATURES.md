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

## Responsive update (phones, tablets, laptops)
- All popups (admin product form, order details, customer detail, coupon/stock forms, storefront login and checkout) now fit any screen: they scroll inside themselves, use the dynamic viewport height (`dvh`) so phone browser bars do not hide buttons, become bottom sheets on phones, and lock the page behind them. Esc closes admin popups. The product form's Save/Cancel bar stays visible.
- Fixed the checkout/login popup top being cut off on short screens (centred flex + overflow bug).
- Admin tables turn into readable cards on phones (order actions such as Approve/Cancel/Ship were off-screen before). Admin sidebar scrolls on short laptop screens; phones get a section dropdown and a sign-out button.
- Verified in headless Chromium at 360x640, 390x844, 740x360 (landscape), 768x1024, 1280x600, 1366x768: no sideways page scroll, popups inside the viewport, action buttons reachable, no JS errors (88 checks, with a mocked API).

## Fix: stuck page scroll, repeated order updates, new order popup
- **Page stopped scrolling after closing a popup:** two places each saved/restored `body.overflow`, so the page stayed locked. Replaced with one reference-counted lock (`client/src/lib/scrollLock.js`); verified the page scrolls again after closing via X, Close button and Esc.
- **Order updates repeated many times:** every "Refresh tracking" click and every SSLCOMMERZ callback (browser redirect + IPN) added a duplicate timeline row. They are now written only when something changed, and the popup also collapses existing duplicates (shown as "×6"). The admin orders list no longer shows duplicate rows for orders with several payment/shipment records.
- **Order details popup redesigned:** status/payment badges, customer and address cards, item list with totals, payment and courier cards, vertical timeline (latest 5, "Show all"), sticky Print / Close bar. **Print** now prints only the order, not the whole admin page.

## Admin language switch (English / বাংলা)
- A **বাংলা / English** button sits in the admin header (and on the sign-in screen). The choice is remembered in the browser.
- Covers every admin page and popup: menu, buttons, form labels, placeholders, table headers, order summary/details, timeline, status names, reports, messages and confirm dialogs. Names, SKUs, emails, dates and other data stay as they are.
- It translates the rendered page from a dictionary, so no logic or data changes. To translate new text or fix wording, edit `client/src/lib/i18n.bn.js`; untranslated text simply stays English.
- Tested in headless Chromium by visiting every admin page and popup in Bangla and switching back (no Bangla left, no errors).
