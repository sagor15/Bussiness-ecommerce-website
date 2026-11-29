# Sagor Ventures – Navigation, Orders, Product Cards & Themes Update

## Included changes
- Customer login now remembers the action that opened the login dialog: Account returns to the customer dashboard, Cart returns to Cart, Checkout returns to Checkout, and Add to Cart adds the selected product then opens Cart after login.
- Product cards use a cleaner standard layout and show category, description, SKU, price, compare-at price, and stock availability. Out-of-stock items cannot be added to cart.
- Admin Orders now has Approve, Cancel, Processing, Ship, and Delivered actions where valid.
- Admin cancellation restores the reserved product quantity to stock and records the status change in the activity log.
- Four storefront themes: Forest & Gold, Ocean Blue, Royal Plum, Terracotta.
- Theme changes require an authenticated admin session AND a separate password stored only in the backend environment.
- Public storefront theme endpoint: GET /api/store/theme.

## Install
1. Back up the current project folder.
2. Extract this ZIP and copy the updated source into your project, or use the extracted project as the new source.
3. Keep your existing `server/.env`; do not replace it with a blank file.
4. Add this line to `server/.env`, choosing a long private password that is different from the normal admin login password:

   `ADMIN_THEME_PASSWORD=your-own-long-private-theme-password`

5. Run `npm install` in `server` and `client` if needed.
6. Restart backend and frontend.
7. Sign in as admin, open Settings, select a theme, enter the separate theme password, and choose Save theme securely.

No database migration is required for these changes. They use the existing `store_settings` and `admin_activity_logs` tables created by the earlier setup migrations.

## Validation notes
- Backend JavaScript syntax checks passed with Node.js.
- Frontend production build and live MySQL/Browser integration tests were not run in this environment. Test these locally before production deployment.
