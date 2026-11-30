/* "Find it at" retailers. ONE place to edit.
 *
 * Every button is a plain public search URL for the exact product name. Nothing is sent from the app itself:
 * tapping a button opens the retailer's own site (in the system browser inside the iOS app).
 *
 * To add affiliate tracking later, put the program's query parameters in `affiliate` below, for example
 *   amazon: { tag: 'yourtag-20' }       -> https://www.amazon.com/s?k=...&tag=yourtag-20
 *   target: { afid: 'abc', ... }
 * and flip `disclose` to true so the "may earn a commission" line shows under the buttons (App Store and FTC friendly).
 * Leave everything empty and the links are plain, untracked searches. */
(function (root) {
  'use strict';
  const CONFIG = {
    disclose: false,                                   // show "Links may earn us a commission" under the buttons
    affiliate: { target: {}, walmart: {}, amazon: {}, instacart: {}, kroger: {} },
    stores: [
      { id: 'target',    name: 'Target',    mark: 'T', url: q => 'https://www.target.com/s?searchTerm=' + q },
      { id: 'walmart',   name: 'Walmart',   mark: 'W', url: q => 'https://www.walmart.com/search?q=' + q },
      { id: 'amazon',    name: 'Amazon',    mark: 'a', url: q => 'https://www.amazon.com/s?k=' + q },
      { id: 'instacart', name: 'Instacart', mark: 'i', url: q => 'https://www.instacart.com/store/s?k=' + q },
      { id: 'kroger',    name: 'Kroger',    mark: 'K', url: q => 'https://www.kroger.com/search?query=' + q + '&searchType=default_search' }
    ]
  };
  function build(store, name) {
    const q = encodeURIComponent(String(name || '').trim().replace(/\s+/g, ' '));
    let u = store.url(q);
    const extra = CONFIG.affiliate[store.id] || {};
    const add = Object.keys(extra).filter(k => extra[k]).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(extra[k])).join('&');
    if (add) u += (u.indexOf('?') < 0 ? '?' : '&') + add;
    return u;
  }
  function links(name) { return CONFIG.stores.map(s => ({ id: s.id, name: s.name, mark: s.mark, href: build(s, name) })); }
  function disclose() { return !!CONFIG.disclose || CONFIG.stores.some(s => Object.keys(CONFIG.affiliate[s.id] || {}).some(k => CONFIG.affiliate[s.id][k])); }
  root.XRayStores = { CONFIG, links, disclose, build };
  if (typeof module !== 'undefined') module.exports = root.XRayStores;
})(typeof window !== 'undefined' ? window : globalThis);
