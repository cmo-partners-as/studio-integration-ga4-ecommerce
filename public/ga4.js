/* GA4 for a web shop: gtag with consent mode and the four ecommerce events.
   The Measurement ID comes from /config.js (window.GA4_ID), so it is not in the repository. */
(function () {
  var ID = window.GA4_ID;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };

  // 1. Consent mode: start with everything denied. Nothing is stored until the visitor agrees.
  gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());

  var loaded = false;
  window.ga4Consent = function (analytics) {
    gtag('consent', 'update', { analytics_storage: analytics ? 'granted' : 'denied' });
    localStorage.setItem('consent_analytics', analytics ? '1' : '0');
    if (analytics && ID && !loaded) {
      loaded = true;
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
      document.head.appendChild(s);
      gtag('config', ID);
    }
  };
  var saved = localStorage.getItem('consent_analytics');
  if (saved === '1') window.ga4Consent(true);

  // 2. Items. item_id must be the same id you use in the Merchant Center feed (g:id).
  function items(list) {
    return list.map(function (i) {
      return { item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty || 1 };
    });
  }
  function total(list) { return list.reduce(function (s, i) { return s + i.price * (i.qty || 1); }, 0); }
  var CUR = window.GA4_CURRENCY || 'USD';

  // 3. The four events. Call these from your shop code.
  window.shopTrack = {
    viewItem: function (p) { gtag('event', 'view_item', { currency: CUR, value: p.price, items: items([p]) }); },
    addToCart: function (p, qty) { p = Object.assign({}, p, { qty: qty || 1 }); gtag('event', 'add_to_cart', { currency: CUR, value: total([p]), items: items([p]) }); },
    beginCheckout: function (cart) { gtag('event', 'begin_checkout', { currency: CUR, value: total(cart), items: items(cart) }); },
    purchase: function (orderId, cart) {
      // transaction_id stops double counting if the visitor reloads the thank-you page.
      var seen = JSON.parse(localStorage.getItem('seen_orders') || '[]');
      if (seen.indexOf(orderId) >= 0) return;
      seen.push(orderId);
      localStorage.setItem('seen_orders', JSON.stringify(seen.slice(-30)));
      gtag('event', 'purchase', { transaction_id: orderId, currency: CUR, value: total(cart), items: items(cart) });
    },
  };

  // The browser's own GA client id, to send with the server-side purchase so both belong to one visit.
  window.ga4ClientId = function () {
    return new Promise(function (resolve) {
      if (!ID) return resolve(null);
      gtag('get', ID, 'client_id', function (v) { resolve(v || null); });
      setTimeout(function () { resolve(null); }, 1500);
    });
  };
})();
