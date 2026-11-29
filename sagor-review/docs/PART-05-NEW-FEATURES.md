# Part 05: Product page, Forgot password, Order email/SMS

## Run the migration
```bash
mysql -u root -p sagor_ventures_shop < database/migrations/008_password_reset_notifications.sql
cd server && npm install   # adds nodemailer
```

## Email (SMTP) — off until SMTP_HOST + MAIL_FROM are set
Gmail (good for starting; ~500 mails/day limit): turn on 2-step verification, create an **App password**, then:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=you@gmail.com
SMTP_PASS=<16-char app password>
MAIL_FROM="Sagor Ventures <you@gmail.com>"
```
Any other SMTP (Brevo, Resend SMTP, your host) works the same way. For launch, use your own domain + SPF/DKIM so mails don't land in spam.

## SMS — off until SMS_PROVIDER is set
`SMS_PROVIDER=bulksmsbd | greenweb | alphasms | custom`, plus `SMS_API_KEY` (and `SMS_SENDER_ID` where the provider needs one).
Provider URLs/fields are in `server/src/services/notify.js`; confirm them against your provider's dashboard docs. If yours differs, use `custom` + `SMS_API_URL` (POST JSON: api_key, sender_id, to, message) or edit `postSms()`.
Numbers are normalised to `8801XXXXXXXXX`; non-BD numbers are skipped.

## What sends what
| Event | Email | SMS |
|---|---|---|
| Order placed (COD or online) | yes | yes |
| Online payment verified | "confirmed" | "confirmed" |
| Admin changes status: confirmed / shipped / delivered / cancelled | yes | yes |
| Steadfast send-to-courier -> shipped; courier sync -> delivered | yes | yes |
| Forgot password | reset link (30 min, one-time) | no |

Every attempt (sent / failed / skipped) is stored in `notifications_log`. A failing provider never blocks an order.

## Forgot / reset password
- Login modal -> "Forgot password?" -> `POST /api/auth/forgot-password` (same reply for any email, rate-limited).
- Email link opens `/reset-password?token=...` -> `POST /api/auth/reset-password`. Only a SHA-256 hash of the token is stored; used/expired tokens are rejected; all earlier unused tokens are voided.
- Customer accounts only (admins are not reset by email).
- Existing JWTs stay valid until they expire (1d). If you want "log out everywhere" on reset, add a `token_version` column later.

## Product details page
- API: `GET /api/products/slug/:slug` -> product, all images, reviews, up to 4 related products.
- Client: `/product/:slug` (gallery, price/discount, stock, qty, add to bag, share, description, reviews, related). Product cards now link to it.
- Production hosting needs SPA fallback (nginx: `try_files $uri /index.html;`).
- Google still sees an empty shell until the SEO/prerender step in Phase B.
