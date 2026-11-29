# Payment, Courier & Order Tracking Setup

## Providers implemented
- Payment: SSLCOMMERZ hosted checkout (sandbox by default), server-side validation, success/fail/cancel callbacks and IPN.
- Courier: Steadfast create parcel and status lookup.
- Customer order history includes payment and shipment status; admin can book confirmed/processing orders.

## 1. Run database migration once
Run `database/migrations/006_payment_courier_tracking.sql` in MySQL Workbench. Do not run it twice if your MySQL version does not support `ADD COLUMN IF NOT EXISTS`; check columns first.

## 2. Add server/.env values
```env
PUBLIC_API_URL=http://localhost:5000
SSL_COMMERZ_STORE_ID=your_sandbox_store_id
SSL_COMMERZ_STORE_PASSWORD=your_sandbox_store_password
SSL_COMMERZ_SANDBOX=true
STEADFAST_API_KEY=your_steadfast_api_key
STEADFAST_SECRET_KEY=your_steadfast_secret_key
```
Keep credentials only in `server/.env`; never put them in client `.env` or share them in chat.

## 3. Configure callbacks
Set the SSLCOMMERZ IPN URL to `https://YOUR_PUBLIC_API_HOST/api/payments/sslcommerz/ipn`. The callback must be publicly reachable over HTTPS for real payments. `PUBLIC_API_URL` must be the same public backend base URL. Localhost callbacks are not reachable by SSLCOMMERZ.

## 4. Test safely
Start with sandbox credentials and `SSL_COMMERZ_SANDBOX=true`. Use the test methods/cards from your SSLCOMMERZ sandbox merchant account. Switch to `false` only after merchant production credentials and HTTPS deployment are ready.

## 5. Steadfast
Use the API key/secret from your Steadfast merchant account. Clicking **Book Steadfast** creates a real courier booking; test only when you intend to create a parcel. Admin booking is allowed only for confirmed/processing orders.

## Important
- This integration has not been tested against your merchant accounts or live MySQL.
- A successful online payment is marked paid only after the server validates the transaction with SSLCOMMERZ and confirms amount, currency, transaction ID, and non-risky status. Risk-flagged transactions remain under review.
- Customer-facing tracking shows saved courier status; the admin tracking endpoint can query Steadfast live status.
