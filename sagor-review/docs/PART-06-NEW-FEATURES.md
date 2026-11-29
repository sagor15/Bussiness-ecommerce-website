# Part 06: Image upload, Category UI, Pending-payment expiry, Policy pages, Storefront filters

## Setup
```bash
cd server && npm install            # adds multer
# no new migration needed
```
Restart the API. Optional `.env` keys are in `server/.env.example` (Cloudinary, UPLOAD_MAX_MB, PENDING_PAYMENT_EXPIRE_MIN).

## 1. Product image upload (multiple images)
- Admin -> Products -> Add/Edit: "Product images" (upload up to 8 JPG/PNG/WebP, 5 MB each, or paste a link). First image is the main one; "Make main" reorders.
- API: `POST /api/admin/uploads/product-images` (admin + `products.manage`). File type is checked from the file's bytes, not its name.
- Storage: **local disk** (`server/uploads/products`, served at `/uploads`) by default. Set all three `CLOUDINARY_*` keys and uploads go to Cloudinary instead (no code change). On a server with several instances or ephemeral disk (Docker/Heroku-style), use Cloudinary or mount a persistent volume for `server/uploads`.
- Products accept `image_urls: []` (replaces all images). The old single `image_url` still works. Only http(s) links are accepted.
- Back up `server/uploads` together with the database.

## 2. Admin category UI
Admin -> Categories: create / edit / delete, parent-child tree, slug auto-fill, sort order, show/hide toggle, product count. A category cannot be its own parent or moved under its own child. Deleting keeps products (they become uncategorised) and lifts sub-categories to top level.

## 3. Pending online payment auto-cancel
- Orders paid via SSLCOMMERZ that are still `pending` and unpaid after `PENDING_PAYMENT_EXPIRE_MIN` (default **30**, `0` = off) are cancelled by a background job (checks every 5 min): stock goes back, coupon use is released, timeline gets a "system" entry, customer gets the "cancelled" email/SMS.
- Cash on Delivery orders are never auto-cancelled.
- If a customer pays *after* the cancellation, the payment is recorded and the order timeline shows "payment_after_cancel" so you can refund or re-create the order (look for it in order details).
- Keep `POLICY.unpaidOnlineExpiryMinutes` in `client/src/lib/policies.js` equal to this value.
- The job runs inside the API process; if you run several API instances it is safe (rows are locked), just wasteful.

## 4. Policy pages
`/policy/terms`, `/policy/privacy`, `/policy/returns`, `/policy/shipping`, `/policy/about`, `/policy/contact`, linked from the footer; checkout shows "By placing this order you agree to Terms, Return & Refund and Privacy". Contact details and delivery fee come from Admin -> Settings (fill in email, phone, address!).
**These are default texts, not legal advice.** Edit numbers/wording in `client/src/lib/policies.js` (return window, refund days, delivery times) to match what you really do, and have them reviewed before applying to SSLCOMMERZ.

## 5. Storefront pagination / filter / sort
- API: `GET /api/products?page=&limit=&sort=newest|price_asc|price_desc|rating|name&in_stock=1&min_price=&max_price=&min_rating=&category=&q=` -> `{products, page, limit, total, pages}`.
- Storefront: 12 per page, page buttons, sort, price range, in-stock only, clear filters; search is debounced and server-side.
- Production note: the dev server and nginx need the SPA fallback (`try_files $uri /index.html;`) for `/product/...` and `/policy/...`.
