# GA4 for a web shop: gtag, ecommerce events and a server-side purchase

A small shop page that sends the four main Google Analytics 4 ecommerce events from the browser, with consent mode, and a server endpoint that sends the `purchase` event through the Measurement Protocol. No dependencies. Node 22 or newer.

## When to use it

- You want GA4 to show product views, add to cart, checkout starts and purchases.
- Browsers or ad blockers hide some purchases, and you want the server to report them too.
- You also use Google Merchant Center and need the product ids to match.

## Setup

1. In Google Analytics create a **web data stream**. Copy the **Measurement ID** (`G-...`).
2. In the same stream open **Measurement Protocol API secrets** and create a secret.
3. Copy `.env.example` to `.env` and fill in `GA4_MEASUREMENT_ID` and `GA4_API_SECRET`. Set `GA4_DEBUG=1` while testing.

## Run locally

```bash
cp .env.example .env
npm run dev
# open http://localhost:8000
```

Accept analytics in the banner, press the buttons, then open Google Analytics > Reports > Realtime. Events appear within a minute. Use **DebugView** (Admin > DebugView) for detail.

## The events

| Event | When | Where |
|---|---|---|
| `view_item` | product page opens | `public/ga4.js` `shopTrack.viewItem` |
| `add_to_cart` | button pressed | `shopTrack.addToCart` |
| `begin_checkout` | checkout starts | `shopTrack.beginCheckout` |
| `purchase` | payment confirmed | browser `shopTrack.purchase` and server `src/mp.mjs` |

Each event has `currency`, `value` and `items`. Every item has `item_id`, `item_name`, `price`, `quantity`.

**`item_id` must be the same id as `g:id` in your Merchant Center feed** (see the merchant-center-feed example). Then GA4, Google Ads and Merchant Center all talk about the same product.

## Consent mode

`ga4.js` sets everything to `denied` first and loads `gtag.js` only after the visitor allows analytics. If you do not need a banner in your market, adjust it, but check your local rules first.

## Server-side purchase (Measurement Protocol)

`src/mp.mjs` posts to `https://www.google-analytics.com/mp/collect` with the measurement id and the API secret:

```json
{
  "client_id": "123.456",
  "events": [{ "name": "purchase", "params": { "transaction_id": "ORDER-1", "currency": "USD", "value": 29, "items": [ ... ], "engagement_time_msec": 1 } }]
}
```

Things that matter:

- `client_id` should be the browser's GA client id (`ga4ClientId()` reads it) so the server purchase joins the visit. If there is none, the server makes one up and the purchase shows as a separate user.
- `transaction_id` is your order number. Send the same one from the browser and the server: GA4 counts the purchase once.
- The collect endpoint answers `204` even for a broken payload. Test with `GA4_DEBUG=1`: it uses `/debug/mp/collect`, returns `validationMessages` and records nothing.
- Take prices and totals from your own database, never from the browser.
- Measurement Protocol events do not carry consent by themselves. Send them only for customers whose order you may report, and follow your privacy policy.

## Deploy on CMO Studio

Templates and the Deploy button: https://studio.cmopartners.co/templates/

Deploy this folder as a Node project. Set `GA4_MEASUREMENT_ID`, `GA4_API_SECRET`, `GA4_CURRENCY` in the project's Variables.

## For AI agents

- Files to adapt: `public/ga4.js` (item mapping and currency), the shop's own cart code (call `shopTrack.*`), `server.mjs` (load the real order by id instead of trusting `cart`), `src/mp.mjs`.
- Env vars: `GA4_MEASUREMENT_ID` (public, not secret), `GA4_API_SECRET` (secret: set with `request_env_values`), `GA4_CURRENCY`, `GA4_DEBUG`.
- Pitfalls:
  - Keep `item_id` identical to the product feed id.
  - Never put the API secret in browser code or the repository.
  - Without `GA4_DEBUG=1` a wrong payload fails silently.
  - Reloading the thank-you page must not send a second purchase (the code remembers order ids).
  - `value` must be a number in the same currency as `currency`.

## License

MIT, CMO Partners AS.

## Credit

Built by CMO Partners. **Used in:** [Badstueshop](https://badstueshop.no/).
