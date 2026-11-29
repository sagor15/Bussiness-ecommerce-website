# Google Login + Customer Dashboard update

## Google OAuth origin mismatch
In Google Cloud Console → APIs & Services → Credentials → select the Web OAuth Client ID used by this project:

Add the exact browser origin under **Authorized JavaScript origins**:
- `http://localhost:5173`
- `http://127.0.0.1:5173` only if you open the site using this host.

Do not include `/`, `/login`, or any path. The scheme, host, and port must match the browser address exactly. Save, wait a few minutes, then restart Vite and reload the site. If the app is opened from another port, register that exact origin too.

## Database migration
Run `database/migrations/005_customer_profile.sql` once in MySQL Workbench. This adds `users.profile_picture_url`.

## Environment
`client/.env`:
```
VITE_GOOGLE_CLIENT_ID=585023392837-of6itr299ojubtc11ukucsnmpq0g00ve.apps.googleusercontent.com
```
`server/.env`:
```
GOOGLE_CLIENT_ID=585023392837-of6itr299ojubtc11ukucsnmpq0g00ve.apps.googleusercontent.com
```
Do not commit or share `.env` files.

## Install and run
Because Google token verification uses `google-auth-library`, run:
```
cd server
npm install
npm run dev
```
In another terminal:
```
cd client
npm install
npm run dev
```

## Customer features added
- Verified Google profile name, email and profile photo are returned to the frontend; photo URL is stored in `users.profile_picture_url`.
- Account icon opens Customer Dashboard.
- Dashboard displays customer name, email, profile image, order history and order line items.
- Logout clears the local customer session.
- Successful checkout displays an order-success message and order number; user can open the dashboard to view the order.

## Checks performed in the build environment
- `node --check` passed for changed backend route files.
- TypeScript JSX parser reported zero syntax diagnostics for `client/src/App.jsx`.
- Live Google OAuth, MySQL migration, browser end-to-end test, and Vite production build were not run here.
