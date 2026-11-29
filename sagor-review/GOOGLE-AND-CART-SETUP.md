# Sagor Ventures patch setup

## 1) Database migration
Open MySQL Workbench, select the `sagor_ventures_shop` connection, open and execute:
`database/migrations/004_customer_cart_google_settings.sql`

The cart and order routes use the existing `carts`, `cart_items`, `orders`, `order_items`, and `payments` tables from `database/schema.sql`; this migration only seeds the existing `store_settings` table.

## 2) Server environment
In `server/.env`, add:
```
GOOGLE_CLIENT_ID=585023392837-of6itr299ojubtc11ukucsnmpq0g00ve.apps.googleusercontent.com
```
Do not commit `.env` or share any secret. This Google Identity Services ID-token flow needs the Client ID, not a Client Secret.

## 3) Install backend dependency
In VS Code terminal:
```
cd server
npm install
npm run dev
```
`google-auth-library` is added to `server/package.json`.

## 4) Frontend environment
In `client/.env` add:
```
VITE_GOOGLE_CLIENT_ID=585023392837-of6itr299ojubtc11ukucsnmpq0g00ve.apps.googleusercontent.com
```
Restart the Vite frontend after changing env values:
```
cd client
npm run dev
```
In Google Cloud Console, open APIs & Services → Credentials → your Web OAuth Client ID. Under **Authorized JavaScript origins**, add the exact origin used in the browser:
- `http://localhost:5173` (usual Vite local URL)
- `http://127.0.0.1:5173` (only if you open the site using 127.0.0.1)

Do not add a path such as `/login` or `/`; origin entries contain only scheme + host + port. The browser address must match one of these exactly. Google documents `origin_mismatch` as a scheme/host/port mismatch. Changes can take a few minutes to propagate.

## 5) What changed
- Added authenticated `/api/customer/cart`, `/api/customer/cart/items`, `/api/customer/cart/items/:productId`, and `/api/customer/orders` endpoints.
- Added `/api/auth/google`; server verifies Google's ID token before issuing the existing Sagor Ventures JWT. New Google accounts are always created as `customer`.
- Added customer profile picture storage from the verified Google profile, customer order history API, customer dashboard, logout, and an order-success confirmation.
- Added admin-only `/api/admin/settings` GET/PUT endpoints and a Settings page in Admin.
- Existing admin route-level `requireAuth` + `requireAdmin` guard remains in force.

## 6) Manual test checklist
1. `GET http://localhost:5000/api/health` should report database connected.
2. Without a Bearer token, `GET /api/customer/cart` should return HTTP 401.
3. Login as a customer; `GET /api/customer/cart` should return `{items:[]}` initially.
4. Add a published product with stock; `POST /api/customer/cart/items` with `{ "product_id": 1, "quantity": 1 }` should return 201.
5. `POST /api/customer/orders` with the delivery fields shown in the checkout form should create an order and decrement stock.
6. Login to `/admin`; Settings should load and save values to `store_settings`.
7. Customer account icon opens My Dashboard; it shows Google profile name/email/photo, order history, and Logout. After checkout, an Order successful confirmation appears and View my orders opens the dashboard.
7. Google button requires internet access and correct OAuth origin configuration.

No live MySQL or Google Cloud credentials are available in this build environment, so database execution, live OAuth, and browser end-to-end tests still need to be performed locally.
