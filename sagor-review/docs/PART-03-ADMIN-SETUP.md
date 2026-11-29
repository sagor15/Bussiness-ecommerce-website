# Part 03 — Admin foundation (integrated)

This increment adds an admin workspace to the existing Vite customer app and protected admin APIs to the existing Express app. It does not create a second application or database.

## Included in this increment

- `/admin` route in the existing React app.
- Admin sign-in reuses `POST /api/auth/login`; only `admin` and `super_admin` roles are accepted by the UI.
- Backend authorization is enforced on every `/api/admin/*` route using JWT authentication, admin role checks, and granular permission checks (super_admin bypasses grants).
- Dashboard metrics, recent orders, top-selling products, daily sales series, category CRUD, order listing/status transitions, customer listing, and activity-log read endpoint.
- Migration `database/migrations/003_admin_rbac_inventory.sql` creates role/permission grants, activity logs, and inventory movement foundation.

## Apply database migration

Back up the database first. Then from the repository root run:

```powershell
mysql -u root -p sagor_ventures_shop < database/migrations/003_admin_rbac_inventory.sql
```

Create/promote the first administrator only after confirming the intended account email:

```sql
-- Replace the email with the account you own and have already registered.
UPDATE users SET role='super_admin', status='active' WHERE email='YOUR_ADMIN_EMAIL';
```

The `super_admin` role bypasses granular role grants. Do not expose this account to staff. For ordinary staff accounts, assign a role explicitly, for example:

```sql
INSERT INTO user_roles(user_id, role_id)
SELECT u.id, r.id FROM users u JOIN admin_roles r ON r.role_key='order_manager'
WHERE u.email='STAFF_EMAIL';
```

## Run

Terminal 1:

```powershell
cd server
Copy-Item .env.example .env  # only if .env does not already exist
npm install
npm run dev
```

Set real local values in `server/.env`; never commit this file. `JWT_SECRET` must be at least 32 characters.

Terminal 2:

```powershell
cd client
npm install
npm run dev
```

Open `http://localhost:5173/admin` and sign in with the active admin account.

## API endpoints added

- `GET /api/admin/dashboard` — `dashboard.view`
- `GET /api/admin/categories` — `categories.view`
- `POST /api/admin/categories` — `categories.manage`
- `PUT /api/admin/categories/:id` — `categories.manage`
- `DELETE /api/admin/categories/:id` — `categories.manage`
- `GET /api/admin/orders` — `orders.view`
- `PATCH /api/admin/orders/:id/status` — `orders.manage`
- `GET /api/admin/customers` — `customers.view`
- `GET /api/admin/activity` — `activity.view`

## Test checklist

1. Apply migration 003 against a backup/ development database.
2. Promote a known account to `super_admin` using the SQL above.
3. Confirm unauthenticated `GET /api/admin/dashboard` returns HTTP 401.
4. Confirm a customer token returns HTTP 403.
5. Confirm super_admin can read dashboard/categories/orders.
6. Create a category and verify it appears in `categories` table and `GET /api/products/categories` if active.
7. Test legal and illegal order status transitions; illegal transitions must return HTTP 409.
8. Confirm an activity row is recorded for category create/update and order status change.

## Not implemented / not verified yet

This increment is not the full requested admin system. Product admin UI, product variants/media upload, order detail/invoice/returns/refunds, customer detail/status/address management, stock adjustment UI and stock transaction wiring, payment verification/provider webhooks, Pathao/Steadfast/RedX live courier booking, coupons/banners/newsletter, staff management UI, settings UI, reports/export, and full customer checkout/order lifecycle remain future increments.

No live MySQL connection, browser integration, provider sandbox, end-to-end checkout, or production deployment test can be claimed from this package alone. Those require the user's local `.env`, database, provider credentials, and runtime test results.
