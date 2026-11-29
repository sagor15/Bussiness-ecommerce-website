# Sagor Ventures — Storefront Visual Refresh

This update refreshes only the customer-facing storefront presentation. Existing React state, API calls, authentication, cart, checkout, payment, courier, order tracking, cancellation rules, and Admin application logic were not intentionally changed.

## Visual changes
- Updated storefront palette to modern emerald/ivory/champagne with theme-aware Ocean, Royal, and Sunset palettes.
- Refined header, navigation, hero, collection filters, product cards, buttons, forms, and footer styling.
- Improved mobile layout and made Add to Bag visible on touch devices.
- Added keyboard focus-visible styles.
- Scoped new visual rules under `.storefront` so Admin styles are not targeted by the new storefront layer.

## Files changed
- `client/src/App.jsx`: added the `storefront` CSS scope class to the existing root wrapper only.
- `client/src/index.css`: appended presentation-only responsive styles and theme variables.
- `client/index.html`: updated browser theme-color metadata.

## Install
Replace the project with this updated archive after backing up the current folder, or copy the three changed files above into the matching locations. Keep your existing `.env` files and database unchanged.

Run from `client`:
```powershell
npm install
npm run dev
```

## Verification
- Source-level review confirms no API, event-handler, React state, or business-rule changes were made for this visual refresh.
- A production build could not be verified in this environment because dependency installation timed out and Vite was unavailable. Run `npm install` locally before `npm run build`.
