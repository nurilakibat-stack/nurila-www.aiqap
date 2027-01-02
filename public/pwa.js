/* AIQAP: install as an app (v3.5). Registers the service worker and shows an install link on the home page when the browser allows it. */
(() => {
'use strict';
const W = window, D = document, $ = s => D.querySelector(s);
const lang = () => { const l = D.documentElement.lang; return l === 'ru' || l === 'en' ? l : 'kk'; };
const TX = {
  i: { kk: 'Қолданба ретінде орнату', ru: 'Установить как приложение', en: 'Install as an app' },
  ios: { kk: 'Safari-де «Бөлісу» түймесін, содан кейін «Басты экранға қосу» дегенді бас.', ru: 'В Safari нажмите «Поделиться», затем «На экран «Домой»».', en: 'In Safari tap Share, then “Add to Home Screen”.' }
};
const T = o => o[lang()] || o.kk;
const track = (e, a) => { try { W.AIQAP_TRACK && W.AIQAP_TRACK(e, a); } catch (x) {} };
const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
let ev = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; draw(); });
addEventListener('appinstalled', () => { ev = null; track('pwa', 'installed'); const b = $('.pwa-i'); if (b) b.closest('span.pwa').remove(); });
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
function draw() {
  if (standalone() || !(ev || ios) || $('.pwa-i')) return;
  const host = $('.tr-link') || (() => { const cta = $('.hero .cta'); if (!cta) return null; const p = D.createElement('p'); p.className = 'tr-link'; cta.parentElement.append(p); return p; })();
  if (!host) return;
  const s = D.createElement('span'); s.className = 'pwa';
  s.innerHTML = '<button type="button" class="pwa-i"><span class="pl" aria-hidden="true">⬇</span><span class="pt"></span></button><small class="pwa-n" hidden></small>';
  $('.pt', s).textContent = T(TX.i); $('.pwa-n', s).textContent = T(TX.ios);
  s.firstChild.onclick = async () => {
    if (ev) { track('pwa', 'prompt'); try { ev.prompt(); await ev.userChoice; } catch (e) {} ev = null; draw(); }
    else { const n = $('.pwa-n', s); n.hidden = !n.hidden; }
  };
  host.append(s);
}
D.addEventListener('aiqap:page', e => { if (e.detail && e.detail.name === 'home') setTimeout(draw, 0); });
if (W.AIQAP_ROUTE && W.AIQAP_ROUTE.name === 'home') draw();
})();
