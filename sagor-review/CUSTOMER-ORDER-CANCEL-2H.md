# Customer order cancellation (2-hour rule)

- A signed-in customer can cancel only their own order.
- Cancellation is allowed only while the order is `pending` and within 2 hours of `created_at`.
- The backend checks the deadline using MySQL server time inside a transaction and locks the order row.
- When cancelled, order status becomes `cancelled` and item quantities are returned to product stock.
- The customer dashboard displays a cancel button and remaining minutes only when the API says cancellation is allowed.
- Admin status changes out of `pending` automatically remove the customer cancellation option.

## API
`PATCH /api/customer/orders/:id/cancel` (Bearer token required).

## Install
No database migration is required for this feature. Replace the project source with this package, but keep your existing `server/.env`. Install dependencies with `npm install` in `server` and `client`, then restart both services.

## Verification limits
Backend route syntax was checked with `node --check`. The frontend production build and live MySQL/browser flows were not run in this environment; verify them locally before deployment.
