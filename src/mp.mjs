// Server-side purchase event through the GA4 Measurement Protocol.
// Docs: https://developers.google.com/analytics/devguides/collection/protocol/ga4

const COLLECT = 'https://www.google-analytics.com/mp/collect';
const DEBUG = 'https://www.google-analytics.com/debug/mp/collect'; // validates the payload and explains problems

/**
 * @param {object} p
 * @param {string} p.clientId        the same client_id the browser used (gtag 'get' client_id), so GA4 joins the visit
 * @param {string} p.transactionId   your order number. GA4 drops a second purchase with the same transaction_id
 * @param {string} [p.currency]
 * @param {number} p.value           total, same currency
 * @param {{item_id:string,item_name:string,price:number,quantity:number}[]} p.items  item_id must equal the id in your product feed
 * @param {boolean} [p.debug]        true: use the validation endpoint (nothing is recorded)
 */
export async function sendPurchase(p, { measurementId = process.env.GA4_MEASUREMENT_ID, apiSecret = process.env.GA4_API_SECRET } = {}) {
  if (!measurementId || !apiSecret) return { ok: false, error: 'GA4_MEASUREMENT_ID or GA4_API_SECRET is not set' };
  const url = `${p.debug ? DEBUG : COLLECT}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;
  const body = {
    client_id: p.clientId,
    events: [
      {
        name: 'purchase',
        params: {
          transaction_id: p.transactionId,
          currency: p.currency || 'USD',
          value: p.value,
          items: p.items,
          // Needed for the event to show up in the Realtime report.
          engagement_time_msec: 1,
        },
      },
    ],
  };
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  // The collect endpoint answers 204 with an empty body even for bad payloads. Only the debug endpoint returns messages.
  const text = await res.text();
  let validation = null;
  try { validation = JSON.parse(text); } catch { /* empty body */ }
  return { ok: res.ok && !(validation?.validationMessages?.length), status: res.status, validation };
}
