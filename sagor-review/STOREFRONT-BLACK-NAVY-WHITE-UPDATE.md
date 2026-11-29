# Storefront visual update — black / navy / white

This update changes only the customer-facing storefront presentation.

## Changed files
- `client/src/index.css` — added a scoped black, navy-blue and white visual theme for `.storefront`, including responsive refinements. The existing four storefront theme choices remain supported with coordinated blue/navy variants.
- `client/index.html` — updated browser theme-color metadata.

## Not changed
- `client/src/App.jsx` and all React business logic
- `client/src/admin/AdminApp.jsx` and Admin Panel
- Server routes, controllers, middleware, database schema and migrations
- Login/Register/Google Login, cart, checkout, orders, payment, courier, tracking and cancellation logic

All new CSS selectors are scoped to `.storefront`; the Admin Panel is outside that scope.

## Apply safely
1. Back up your current project folder.
2. Extract this ZIP to a new folder.
3. Copy your existing `.env` files into the corresponding `client` and `server` folders if they are present in your working project. Do not replace your credentials with sample values.
4. From the project root, install dependencies only if needed:
   - `cd client`
   - `npm install`
   - `npm run dev`

## Verification
The uploaded ZIP was inspected. Only the two files listed above were modified in the project source. A production build could not be verified in this environment because the bundled `node_modules` lacked the platform-specific Rollup binary. No claim is made that the storefront has been browser-tested against your local database.
