# Sagor Ventures — E-commerce Platform

Premium single-vendor + multi-vendor-ready commerce platform starter.

## Stack
- Customer/Admin UI: React + Vite + Tailwind CSS
- API: Node.js + Express
- Database: MySQL 8+
- Auth foundation: JWT + bcrypt
- Validation/security foundation: Helmet, CORS, rate limiting, Zod

## Project layout
```text
sagor-ventures-ecommerce/
├── client/                 # React customer storefront + admin-ready routing
├── server/                 # Express REST API
├── database/               # MySQL schema and seed data
├── docs/                   # Architecture and API notes
├── .gitignore
└── README.md
```

## Prerequisites
1. Node.js 20 LTS or newer
2. MySQL 8.0+
3. Git (recommended)
4. VS Code

## 1) Configure MySQL
Create a database and user, or use your local MySQL root account:

```sql
CREATE DATABASE sagor_ventures_shop
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Import `database/schema.sql`, then optionally import `database/seed.sql`.

## 2) Configure environment
Copy `server/.env.example` to `server/.env` and fill in your MySQL credentials and a long random JWT secret.

## 3) Install dependencies
Open a terminal in the project root:

```bash
cd server
npm install
```

Open a second terminal:

```bash
cd client
npm install
```

## 4) Run in development
Terminal 1:
```bash
cd server
npm run dev
```

Terminal 2:
```bash
cd client
npm run dev
```

Client: http://localhost:5173  
API health: http://localhost:5000/api/health

## Windows PowerShell note
If PowerShell blocks `npm.ps1`, use Command Prompt (cmd) in VS Code, or run:
```powershell
npm.cmd install
npm.cmd run dev
```

## Important security notes
- Never commit `.env`.
- Use HTTPS and strong secrets in production.
- Keep payment credentials server-side only.
- Do not store raw card data. Use a PCI-compliant payment gateway.
- Before production, add automated tests, logging/monitoring, backups, and a security review.

## Build phases
- Phase 1 (this package): architecture, environment, database foundation, API skeleton, React/Tailwind foundation.
- Phase 2: customer storefront, product catalogue, cart, checkout, customer accounts and order flow.
- Phase 3: admin dashboard, seller/vendor portal, product/order management, reports, settings and role permissions.
- Phase 4: Bangladesh payment and courier integrations, testing, deployment and production hardening.

This is a runnable foundation, not yet a complete production commerce system. Payment/courier integrations and full business workflows are added in later phases.

## Updated storefront UI
The customer homepage now includes a responsive premium storefront layout, collection filtering, product search, saved-item toggles, a client-side shopping bag with quantity controls, and a newsletter interaction. The displayed product cards are sample catalogue content for the UI; they are not yet loaded from MySQL. Checkout is a placeholder until customer authentication, inventory, order APIs, and payment workflows are implemented and tested.

## Part 03 Admin foundation

See `docs/PART-03-ADMIN-SETUP.md` for migration, administrator bootstrap, commands, API routes, and verification checklist. The integrated admin UI is served at `/admin` by the existing Vite app.


## Theme security setup

To allow theme changes from Admin Settings, add a separate password to `server/.env` (do not commit or share it):

```env
ADMIN_THEME_PASSWORD=use-a-long-unique-private-password
```

Theme changes are available only to authenticated admins and require this separate password. Four storefront themes are available: Forest & Gold, Ocean Blue, Royal Plum, and Terracotta.


## Payment, Courier & Order Tracking
See `PAYMENT-COURIER-SETUP.md`. Run migration `006_payment_courier_tracking.sql`, then configure merchant credentials in `server/.env`.

## Part 04 — fixes and new features
Coupons, inventory, reports/CSV, saved addresses, reviews, staff management and several bug fixes. See `docs/PART-04-NEW-FEATURES.md` and run migration `007_coupons_inventory_wishlist_reviews.sql`.
