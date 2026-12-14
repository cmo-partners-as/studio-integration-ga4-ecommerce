// Serves the demo page, the Measurement ID as /config.js, and POST /api/purchase (Measurement Protocol).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sendPurchase } from './src/mp.mjs';

const PUBLIC = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const PORT = Number(process.env.PORT || 8000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

createServer(async (req, res) => {
  const path = (req.url || '/').split('?')[0];

  if (path === '/config.js') {
    // The Measurement ID is public in any page that uses GA4. Only the API secret must stay on the server.
    res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
    res.end(`window.GA4_ID=${JSON.stringify(process.env.GA4_MEASUREMENT_ID || '')};window.GA4_CURRENCY=${JSON.stringify(process.env.GA4_CURRENCY || 'USD')};`);
    return;
  }

  if (req.method === 'POST' && path === '/api/purchase') {
    let raw = '';
    for await (const c of req) { raw += c; if (raw.length > 100_000) { res.writeHead(413).end(); return; } }
    try {
      const { orderId, clientId, cart } = JSON.parse(raw);
      if (!orderId || !Array.isArray(cart) || !cart.length) throw new Error('bad body');
      // In a real shop: load the order from YOUR database by orderId. Never trust prices sent by the browser.
      const items = cart.map((i) => ({ item_id: String(i.id), item_name: String(i.name), price: Number(i.price), quantity: Number(i.qty) || 1 }));
      const r = await sendPurchase({
        clientId: clientId || `server.${orderId}`, // when consent was refused there is no browser id
        transactionId: orderId,
        currency: process.env.GA4_CURRENCY || 'USD',
        value: items.reduce((s, i) => s + i.price * i.quantity, 0),
        items,
        debug: process.env.GA4_DEBUG === '1',
      });
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(r));
    } catch (e) {
      res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: e.message }));
    }
    return;
  }

  const file = path === '/' ? '/index.html' : path;
  if (!/^\/[\w.-]+$/.test(file)) { res.writeHead(404).end(); return; }
  try {
    const body = await readFile(join(PUBLIC, file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, () => console.log(`Shop demo on :${PORT}`));
