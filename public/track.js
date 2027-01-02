/* AIQAP: anonymous usage counters (v3.5). It sends only a short event name, the page or mode id and a random id that lives in this browser.
   Nothing you type, no name, no e-mail. It stays silent when the browser says "Do Not Track" or when the site runs without a server. */
(() => {
'use strict';
const W = window, D = document;
if (navigator.doNotTrack === '1' || W.doNotTrack === '1') { W.AIQAP_TRACK = () => {}; return; }
let cid = '';
try {
  cid = localStorage.getItem('aiqap2:cid') || '';
  if (!/^[a-z0-9]{12,40}$/.test(cid)) { const a = new Uint8Array(12); crypto.getRandomValues(a); cid = [...a].map(x => (x % 36).toString(36)).join('') + Date.now().toString(36); localStorage.setItem('aiqap2:cid', cid); }
} catch (e) { W.AIQAP_TRACK = () => {}; return; }
const sent = new Set();
function track(e, a) {
  const key = e + ':' + (a || ''); if (/^(visit|lang|pwa)$/.test(e) && sent.has(key)) return; sent.add(key);
  if (e === 'visit') { try { if (sessionStorage.getItem('aiqap2:sv')) return; sessionStorage.setItem('aiqap2:sv', '1'); } catch (x) {} }   // one visit per browser tab session, not per page load
  try { fetch('api/ev', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e, a: String(a || '').replace(/[^\w:.-]/g, '').slice(0, 40), c: cid }) }).catch(() => {}); } catch (x) {}
}
W.AIQAP_TRACK = track;
const lang = () => { const l = D.documentElement.lang; return l === 'ru' || l === 'en' ? l : 'kk'; };
function page(r) { if (!r) return; track('page', r.name === 'mode' ? 'mode.' + r.id : r.name); }
let first = true;
D.addEventListener('aiqap:page', e => { if (first) { first = false; track('visit', lang()); try { if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) track('pwa', 'standalone'); } catch (x) {} } page(e.detail); });
if (W.AIQAP_ROUTE && first) { first = false; track('visit', lang()); page(W.AIQAP_ROUTE); }
})();
