# Payment, Courier and Tracking Update

This update builds on the latest Sagor Ventures project and keeps the existing customer/admin architecture.

## Changed/new files
- `server/src/config/env.js` — optional merchant integration settings.
- `server/src/app.js` — mounts payment and admin courier routes.
- `server/src/routes/customer.routes.js` — checkout payment choice, payment retry, customer payment/shipment/timeline data.
- `server/src/routes/payment.routes.js` — SSLCOMMERZ callbacks and IPN validation.
- `server/src/routes/courier.routes.js` — admin-only Steadfast booking and status refresh.
- `server/src/services/sslcommerz.js` — hosted session creation and server-side validation.
- `server/src/services/steadfast.js` — Steadfast API adapter.
- `server/src/routes/admin.routes.js` — shipment details and tracking event history on order status changes; paid online orders cannot be cancelled without refund processing.
- `client/src/App.jsx` — payment selector, redirect, retry payment, customer order timeline.
- `client/src/admin/AdminApp.jsx` — Steadfast parcel booking and tracking refresh controls.
- `database/migrations/006_payment_courier_tracking.sql` — consignment fields and tracking timeline table.
- `server/.env.example` — credentials template only; contains no real secrets.

## Safety behavior
- SSLCOMMERZ payment is marked paid only after server-side validation of status, transaction ID, BDT amount and non-risky result.
- Failed online payments can be retried from My Orders while the order remains pending.
- A pending online payment cannot be customer-cancelled while payment is still in progress.
- Admin cancellation of a paid online order is blocked until the refund is processed externally. Automated gateway refund is not part of this release.
- Steadfast booking is a real external courier booking. Admin sees a confirmation before it is submitted.
- Paid online orders are booked with COD amount zero; unpaid/COD orders use the order total as COD amount.
