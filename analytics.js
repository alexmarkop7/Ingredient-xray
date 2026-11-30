/* Privacy-first launch counters (v8). No cookies, no IDs, no personal data, no account.
   Each moment adds +1 to a public anonymous counter on Abacus (abacus.jasoncameron.dev, a free counting API).
   Only the event name is sent. Nothing about the food, the person or the device.
   Counts: open stats.html. To switch providers later, change PROVIDER below (see README "Analytics"). */
(function (root) {
  'use strict';
  const NS = 'alexmarkop7-ingredient-xray';
  const EVENTS = ['first_open', 'setup_done', 'setup_skipped', 'first_result', 'share_tap', 'shared_link_open'];
  const ONCE = { first_open: 1, first_result: 1, setup_done: 1, setup_skipped: 1 }; // once per phone
  const LKEY = 'xray.stats.v1';
  const qs = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(); } })();
  const local = typeof location !== 'undefined' && /^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)/.test(location.hostname);
  // The iOS app sends nothing, not even these anonymous counts (flip NATIVE_COUNTS to true to count app opens/scans too; then update the privacy policy and App Privacy answers).
  const NATIVE_COUNTS = false;
  const inApp = typeof window !== 'undefined' && !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  const off = (inApp && !NATIVE_COUNTS) || qs.has('nostats') || (local && !qs.has('stats')) || (typeof navigator !== 'undefined' && (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true));
  // Provider hook. 'abacus' needs no account. 'goatcounter' / 'plausible' need a site set up first.
  const PROVIDER = { kind: 'abacus' };
  // const PROVIDER = { kind: 'goatcounter', site: 'YOURCODE' };       // https://YOURCODE.goatcounter.com
  // const PROVIDER = { kind: 'plausible', domain: 'alexmarkop7.github.io' };
  function send(name) {
    try {
      if (PROVIDER.kind === 'abacus') return fetch(`https://abacus.jasoncameron.dev/hit/${NS}/${name}`, { mode: 'cors', credentials: 'omit', keepalive: true, cache: 'no-store' }).catch(() => {});
      if (PROVIDER.kind === 'goatcounter') return fetch(`https://${PROVIDER.site}.goatcounter.com/count?e=true&p=${encodeURIComponent(name)}&t=${encodeURIComponent(name)}&rnd=${Math.random().toString(36).slice(2)}`, { mode: 'no-cors', credentials: 'omit', keepalive: true }).catch(() => {});
      if (PROVIDER.kind === 'plausible') return fetch('https://plausible.io/api/event', { method: 'POST', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ name, url: location.origin + location.pathname, domain: PROVIDER.domain }) }).catch(() => {});
    } catch (e) {}
  }
  function store() { try { return JSON.parse(localStorage.getItem(LKEY) || '{}'); } catch (e) { return {}; } }
  function track(name) {
    if (!EVENTS.includes(name)) return false;
    const st = store(); st.n = st.n || {};
    if (ONCE[name] && st.n[name]) return false;
    st.n[name] = (st.n[name] || 0) + 1; st.last = name;
    try { localStorage.setItem(LKEY, JSON.stringify(st)); } catch (e) {}
    const sent = !off;
    if (sent) send(name);
    (root.__xrayEvents = root.__xrayEvents || []).push({ name, sent, t: Date.now() });
    if (root.console && console.debug) console.debug('[x-ray stats]', name, sent ? 'counted' : 'local only');
    return true;
  }
  function seen(name) { const st = store(); return !!(st.n && st.n[name]); }
  root.XRayStats = { track, seen, EVENTS, NS, get enabled() { return !off; } };
})(typeof window !== 'undefined' ? window : globalThis);
