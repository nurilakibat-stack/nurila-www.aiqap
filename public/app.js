/* AIQAP — the multi-page app: router with Motion-Slide transitions, 8 modes, progress, streak. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '';
const wait = ms => new Promise(r => setTimeout(r, ms));
const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
const I18N = window.AIQAP_I18N, MODES = window.AIQAP_MODES, ORDER = window.AIQAP_MODE_ORDER, TOPICS = window.AIQAP_TOPICS, Engine = window.AIQAPEngine, Parse = window.AIQAPParse, MANI = window.AIQAP_MANIFESTO;
const Ranks = window.AIQAP_RANKS;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ===== Storage, accounts and sync =====
   Everything is kept in this browser first (works for guests and offline). When the user signs in on the
   AIQAP server, the keys in SYNC_KEYS are pulled from and pushed to their account (GET/PUT /api/state). */
const SYNC_KEYS = ['prog', 'streak', 'mat', 'savedMats', 'lang', 'pitch', 'lastDemo', 'cnt'];
let onStoreSet = null;
const mem = {};
const Store = {
  get(k, d) { try { const v = localStorage.getItem('aiqap2:' + k); if (v !== null) return JSON.parse(v); } catch (e) {} return k in mem ? mem[k] : d; },
  setLocal(k, v) { mem[k] = v; try { localStorage.setItem('aiqap2:' + k, JSON.stringify(v)); } catch (e) {} },
  set(k, v) { Store.setLocal(k, v); if (onStoreSet && SYNC_KEYS.includes(k)) onStoreSet(k); },
  del(k) { delete mem[k]; try { localStorage.removeItem('aiqap2:' + k); } catch (e) {} }
};
const Auth = {
  server: false, user: null,
  async init() {
    if (location.protocol !== 'file:') try {
      const r = await fetch('api/auth/me', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (j && 'user' in j) { Auth.server = true; Auth.user = j.user; if (Auth.user) await Sync.pull(false); return; } }
    } catch (e) { /* no AIQAP server: local profile */ }
    Auth.user = Store.get('profile', null);
  },
  async call(p, body) {
    let r; try { r = await fetch('api/auth/' + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }); } catch (e) { throw Object.assign(new Error('net'), { code: 'net' }); }
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || 'failed'), { code: j.error || (r.status === 429 ? 'too_many' : 'failed') });
    return j;
  },
  async register(name, email, password) { const j = await Auth.call('register', { name, email, password }); Auth.user = j.user; await Sync.pull(true); refreshScore(); },
  async login(email, password) { const j = await Auth.call('login', { email, password }); Auth.user = j.user; await Sync.pull(true); refreshScore(); },
  async logout() {
    if (Auth.server) { await Sync.flush(); await Auth.call('logout').catch(() => {}); SYNC_KEYS.filter(k => k !== 'lang' && k !== 'pitch').forEach(k => Store.del(k)); }
    else Store.set('profile', null);
    Auth.user = null; Score.me = null; reloadState();
  },
  async update(p) { if (Auth.server) { const j = await Auth.call('profile', p); Auth.user = j.user; } else { Auth.user = Object.assign({}, Auth.user, p); Store.set('profile', Auth.user); } },
  async password(old, pw) { await Auth.call('password', { old, password: pw }); }
};
const Sync = {
  t: null,
  snapshot() { const o = {}; SYNC_KEYS.forEach(k => { const v = Store.get(k, null); if (v !== null && v !== undefined) o[k] = v; }); return o; },
  async pull(merge) {
    let s = null;
    try { const r = await fetch('api/state', { cache: 'no-store' }); if (!r.ok) return; s = (await r.json()).state; } catch (e) { return; }
    const local = Sync.snapshot();
    if (s && typeof s === 'object' && Object.keys(s).length) {
      if (merge) { // keep what was done on this device before signing in
        if (local.streak && Array.isArray(local.streak.days)) { s.streak = s.streak || { days: [], best: 0 }; s.streak.days = [...new Set((s.streak.days || []).concat(local.streak.days))].sort().slice(-1000); s.streak.best = Math.max(s.streak.best || 0, local.streak.best || 0); }
        if (local.prog && Array.isArray(local.prog.mistakes) && local.prog.mistakes.length) { s.prog = s.prog || {}; const ids = new Set((s.prog.mistakes || []).map(m => m.id)); s.prog.mistakes = local.prog.mistakes.filter(m => !ids.has(m.id)).concat(s.prog.mistakes || []).slice(0, 200); }
        if (Array.isArray(local.savedMats) && local.savedMats.length) { const sigs = new Set((s.savedMats || []).map(m => m.sig)); s.savedMats = local.savedMats.filter(m => !sigs.has(m.sig)).concat(s.savedMats || []); }
      }
      SYNC_KEYS.forEach(k => { if (k in s) Store.setLocal(k, s[k]); });
      reloadState();
      if (merge) Sync.push();
    } else Sync.push();
  },
  push() { if (!Auth.server || !Auth.user) return; clearTimeout(Sync.t); Sync.t = setTimeout(() => Sync.send(), 1200); },
  async flush(keep) { if (Sync.t) { clearTimeout(Sync.t); Sync.t = null; await Sync.send(keep); } },
  async send(keep) {
    Sync.t = null; if (!Auth.server || !Auth.user) return;
    const state = Sync.snapshot(); let body = JSON.stringify({ state });
    if (body.length > 2000000) {
      if (state.savedMats) delete state.savedMats;
      if (state.mat && state.mat.chunks) state.mat = { kind: 'demo', id: Store.get('lastDemo', 'prompt') || 'prompt' };
      body = JSON.stringify({ state });
    }
    try { await fetch('api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body, keepalive: !!keep && body.length < 60000 }); } catch (e) {}
  }
};
onStoreSet = () => Sync.push();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Sync.flush(true); });

/* ===== Language ===== */
let L = Store.get('lang', 'kk'); if (!I18N[L]) L = 'kk';
const EXTRA_I18N = {
  kk: { myMatsH: 'Сақталған өз материалдарым', myMatsEmpty: 'Әзірге сақталған материал жоқ. Төменде файл жүктеңіз немесе мәтін қойыңыз — ол осында мәңгі сақталады.', myMatDel: 'Материалды өшіру', myMatDeleted: 'Материал өшірілді' },
  ru: { myMatsH: 'Мои сохранённые материалы', myMatsEmpty: 'Пока нет сохранённых материалов. Загрузите файл или вставьте текст ниже — он останется здесь навсегда.', myMatDel: 'Удалить материал', myMatDeleted: 'Материал удалён' },
  en: { myMatsH: 'My saved materials', myMatsEmpty: 'No saved materials yet. Upload a file or paste text below — it will stay here permanently.', myMatDel: 'Delete material', myMatDeleted: 'Material deleted' }
};
for (const l in (window.AIQAP_I18N_X || {})) EXTRA_I18N[l] = Object.assign(EXTRA_I18N[l] || {}, window.AIQAP_I18N_X[l]);   // texts added in v2.1 (i18n-extra.js)
const t = (k, v) => { let s = (EXTRA_I18N[L] && EXTRA_I18N[L][k]) ?? (I18N[L] && I18N[L][k]) ?? EXTRA_I18N.kk[k] ?? I18N.kk[k] ?? k; if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };
const tx = o => o == null ? '' : typeof o === 'string' ? o : (o[L] ?? o.kk ?? '');
const plRu = (n, a) => { const a10 = n % 10, a100 = n % 100; return a[a10 === 1 && a100 !== 11 ? 0 : a10 >= 2 && a10 <= 4 && (a100 < 10 || a100 >= 20) ? 1 : 2]; };
const dw = n => L === 'kk' ? n + ' күн' : L === 'ru' ? n + ' ' + plRu(n, ['день', 'дня', 'дней']) : n + (n === 1 ? ' day' : ' days');
const rowL = n => L === 'kk' ? 'күн қатарынан' : L === 'ru' ? plRu(n, ['день', 'дня', 'дней']) + ' подряд' : (n === 1 ? 'day' : 'days') + ' in a row';
const MON = { kk: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'], ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
const WD = { kk: ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жс'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] };
const CASEQ = [
  { kk: 'Қызық шешім. Неге дәл осы тәсіл? Ол бұл жағдаяттың қай себебіне әсер етеді деп ойлайсың?', ru: 'Интересное решение. Почему именно этот подход? На какую причину ситуации он, по-вашему, влияет?', en: 'Interesting solution. Why this particular approach? Which cause of the situation do you think it addresses?' },
  { kk: 'Түсіндім. Ең енжар немесе ең әлсіз оқушыларды бұл тәсілге қалай тартасың — бір нақты әрекет атай аласың ба?', ru: 'Понятно. Как вы вовлечёте самых пассивных или слабых учеников — можете назвать одно конкретное действие?', en: 'I see. How will you involve the least engaged or weakest students — can you name one concrete action?' },
  { kk: 'Жақсы. Тәсілің жұмыс істегенін сабақ соңында қалай білесің — қандай дәлел жинайсың?', ru: 'Хорошо. Как в конце урока вы поймёте, что подход сработал, — какие доказательства соберёте?', en: 'Good. How will you know at the end of the lesson that your approach worked — what evidence will you collect?' },
  { kk: 'Талдау: біз шешіміңді «себеп → әрекет → дәлел» тізбегі бойынша қарастырдық — бұл педагогикалық ойлаудың мықты құрылымы. Соңғы сұрақ: егер тәсілің нәтиже бермесе, қандай балама жоспарың бар?', ru: 'Разбор: мы прошли ваше решение по цепочке «причина → действие → доказательство» — это сильная структура педагогического мышления. Последний вопрос: если подход не сработает, какой у вас запасной план?', en: 'Review: we walked your solution through a “cause → action → evidence” chain — a strong structure for pedagogical thinking. Last question: if the approach doesn’t work, what’s your plan B?' },
  { kk: 'Жарайсың! Күнді есептеу үшін «Аяқтау» батырмасын бас немесе «Жаңа кейс» таңда.', ru: 'Отлично! Нажмите «Завершить», чтобы засчитать день, или выберите «Новый кейс».', en: 'Well done! Press “Finish” to count the day or choose “New case”.' }];
const FT = {
  short: { kk: 'Толығырақ түсіндір: кемінде 3–4 сөйлем жаз.', ru: 'Раскройте подробнее: хотя бы 3–4 предложения.', en: 'Go deeper: write at least 3–4 sentences.' },
  cause: { kk: 'Себеп-салдарды көрсет: «…болғандықтан, …» деп ойларыңды байланыстыр.', ru: 'Покажите причинно-следственные связи: «…, поэтому …».', en: 'Show cause and effect: link ideas with “…, so …”.' },
  add: { kk: 'Келесі жолы мынаны қос: {x}.', ru: 'В следующий раз добавьте: {x}.', en: 'Next time include: {x}.' },
  great: { kk: 'Өте жақсы! Енді осыны 10 жасар балаға түсіндіргендей қарапайым етіп айтып көр.', ru: 'Отлично! Теперь попробуйте объяснить это так просто, как десятилетнему ребёнку.', en: 'Excellent! Now try explaining it as simply as you would to a ten-year-old.' } };
const CAUSE = /себебі|сондықтан|өйткені|болғандықтан|себеп|потому|поэтому|так как|значит|because|therefore|so that|since|\bso\b/;

/* ===== Small UI helpers ===== */
let tT;
function toast(s) { const e = $('#toast'); e.textContent = s; e.hidden = false; clearTimeout(tT); tT = setTimeout(() => { e.hidden = true; }, 3400); }
let lastFocus = null;
function openModal(html, label) { lastFocus = document.activeElement; const d = $('#dlg'); d.innerHTML = '<div class="orn-b"></div>' + html; d.setAttribute('aria-label', label || ''); $('#ov').hidden = false; const f = d.querySelector('input[type=text]'); if (!f) d.tabIndex = -1; (f || d).focus({ preventScroll: true }); d.scrollTop = 0; }
function closeModal() { $('#ov').hidden = true; $('#dlg').innerHTML = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
const icon = (id, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true"><use href="#' + id + '"/></svg>';
const QM = 'M20 15V9C20 4 15 1.5 11 2.5C7 3.5 6 7.5 8 9.5C10 11.5 13 10 12 8M20 9C20 4 25 1.5 29 2.5C33 3.5 34 7.5 32 9.5C30 11.5 27 10 28 8';
const TT = 'M12 3C15 3 16 6 14 8C17 6 21 8 21 12C21 16 17 18 14 16C16 18 15 21 12 21C9 21 8 18 10 16C7 18 3 16 3 12C3 8 7 6 10 8C8 6 9 3 12 3Z';
const COR = 'M2 22V11C2 6 6 2 11 2H22M2 11C2 7 6 6.5 7 8.5C8 10.5 6 11.5 5 10.5M11 2C7 2 6.5 6 8.5 7C10.5 8 11.5 6 10.5 5';
const qm = (d = 0) => '<svg class="draw" viewBox="0 0 40 16" aria-hidden="true" style="--d:' + d + '"><path pathLength="1" d="' + QM + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const divider = () => '<div class="divider" aria-hidden="true"><span class="ln"></span><svg class="draw" viewBox="0 0 120 28"><g fill="none" stroke-width="1.6" stroke-linecap="round"><path pathLength="1" stroke="#D9B26F" transform="translate(0 8)" d="' + QM + '"/><path pathLength="1" stroke="#4FB3AA" transform="translate(48 2)" d="' + TT + '" style="--d:250"/><path pathLength="1" stroke="#D9B26F" transform="translate(80 8)" d="' + QM + '"/></g></svg><span class="ln"></span></div>';
const sh = (title, d, tag) => '<div class="sh">' + qm(d) + '<' + (tag || 'h2') + '>' + esc(title) + '</' + (tag || 'h2') + '></div>';
const ICON_PATHS = ['M166 15A146 146 0 0 0 167 307', 'M110 30C90 40 80 54 88 64C96 74 109 68 111 80C113 92 99 98 105 106C111 114 125 112 131 102M134 36V62M144 40V62M154 44V62', 'M14 132C30 127 43 136 49 150C55 164 69 172 82 166C93 161 98 172 93 183C88 193 76 197 66 193', 'M52 262C58 240 75 222 96 216C114 211 124 223 137 222C147 222 151 232 145 240M125 254H170M131 266H170M125 278H160M137 290H165', 'M215 50V125H145M280 121V151H120M120 179H286M125 205H220V248H250'];

/* ===== Material & Permanent Library ===== */
let savedMats = Store.get('savedMats', []);
if (!Array.isArray(savedMats)) savedMats = [];
let mat = Store.get('mat', null); if (!mat || !mat.kind) mat = { kind: 'demo', id: 'prompt' };
if (mat.kind === 'own' && Array.isArray(mat.chunks) && !savedMats.some(x => x.sig === mat.sig)) {
  savedMats.unshift({ id: uid(), name: mat.name, sig: mat.sig, chunks: mat.chunks, createdAt: Date.now() });
  Store.setLocal('savedMats', savedMats);
}
const saveMat = () => Store.set('mat', mat);
const saveMyMats = () => Store.set('savedMats', savedMats);
function addOrSelectOwnMat(item) {
  const existingIdx = savedMats.findIndex(x => x.sig === item.sig);
  const entry = {
    id: existingIdx >= 0 ? savedMats[existingIdx].id : uid(),
    name: item.name,
    sig: item.sig,
    chunks: item.chunks,
    createdAt: Date.now()
  };
  if (existingIdx >= 0) savedMats.splice(existingIdx, 1);
  savedMats.unshift(entry);
  saveMyMats();
  mat = { kind: 'own', name: entry.name, sig: entry.sig, chunks: entry.chunks };
  saveMat();
}
function removeOwnMat(id) {
  const target = savedMats.find(x => x.id === id);
  if (!target) return;
  savedMats = savedMats.filter(x => x.id !== id);
  saveMyMats();
  if (mat.kind === 'own' && mat.sig === target.sig) {
    if (savedMats.length > 0) {
      const next = savedMats[0];
      mat = { kind: 'own', name: next.name, sig: next.sig, chunks: next.chunks };
    } else {
      mat = { kind: 'demo', id: Store.get('lastDemo', 'prompt') || 'prompt' };
    }
    saveMat();
  }
}
const topicById = id => TOPICS.find(x => x.id === id);
const curTopic = () => mat.kind === 'demo' ? (topicById(mat.id) || TOPICS[0]) : null;
const demoTopic = () => curTopic() || topicById(Store.get('lastDemo', 'prompt')) || TOPICS[0];
const slug = s => String(s || '').toLowerCase().replace(/\s+/g, '-').slice(0, 60);
const matKey = () => mat.kind === 'demo' ? 'demo:' + mat.id : mat.kind === 'topic' ? 'topic:' + slug(mat.topic) : 'own:' + mat.sig;
const contentKey = () => aiOn() ? matKey() : 'demo:' + demoTopic().id;
function srcList() {
  const tp = curTopic();
  if (tp) return tp.src.map(s => ({ id: s.id, title: s.title, url: s.url, text: tx(s.f) }));
  if (mat.kind === 'topic') return (mat.sources || []).map((s, i) => ({ id: 'S' + (i + 1), title: s.title, url: s.url, text: s.text, ai: !s.web, web: !!s.web }));
  return [];
}
const matName = () => mat.kind === 'demo' ? tx(curTopic().t) : mat.kind === 'topic' ? mat.topic : mat.name;
const matLabel = () => mat.kind === 'own' ? t('tabOwn') + ' · ' + matName() + ' · ' + t('chunkN', { n: (mat.chunks || []).length }) : t('tabTopic') + ' · ' + matName() + ' · ' + t('srcN', { n: srcList().length });
/* Big files: send at most MAT_CAP characters per request, taking chunks evenly across the whole file
   (chunk ids stay the same, so every reference still points to the right place). */
const MAT_CAP = 60000;
function pickChunks(chunks) {
  let total = 0; chunks.forEach(c => { total += (c.text || '').length; });
  if (total <= MAT_CAP) return chunks;
  const out = [], n = Math.ceil(total / MAT_CAP); let used = 0;
  for (let i = 0; i < chunks.length; i += n) {
    const t = (chunks[i].text || '').slice(0, 2500); if (used + t.length > MAT_CAP) continue;
    out.push(chunks[i]); used += t.length;
  }
  return out.length ? out : chunks.slice(0, 1);
}
function matPayload() {
  if (mat.kind === 'own') return { kind: 'own', topic: mat.name, chunks: pickChunks(mat.chunks || []).map(c => ({ id: c.id, label: Parse.label(c.loc, L), text: c.text.slice(0, 2500) })) };
  return { kind: 'topic', topic: matName(), sources: srcList() };
}
function resolveRef(r) {
  const raw = typeof r === 'string' ? r : (r && r.ref); if (!raw) return null;
  const id = String(raw).replace(/[[\]\s]/g, ''), frag = r && r.fragment ? String(r.fragment) : '';
  if (/^c\d+$/i.test(id) && mat.kind === 'own') { const c = (mat.chunks || []).find(x => x.id === id.toLowerCase()); return c ? { lab: Parse.label(c.loc, L), title: mat.name, url: '', frag: frag || cut(c.text, 220) } : null; }
  const m = /^S(\d+)$/i.exec(id);
  if (m) { const s = (aiOn() ? srcList() : demoTopic().src.map(x => ({ id: x.id, title: x.title, url: x.url, text: tx(x.f) }))).find(x => x.id === 'S' + m[1]); return s ? { lab: s.id, title: s.title, url: safeUrl(s.url), frag: frag || s.text, ai: s.ai } : null; }
  return null;
}
function resolveRefs(refs) { const out = [], seen = new Set(); (refs || []).forEach(r => { const x = resolveRef(r); if (x && !seen.has(x.lab)) { seen.add(x.lab); out.push(x); } }); return out.sort((a, b) => a.lab.localeCompare(b.lab, 'en', { numeric: true })); }
function refsEl(refs, open) {
  const rs = resolveRefs(refs); if (!rs.length) return null;
  const d = document.createElement('details'); if (open) d.open = true;
  const s = document.createElement('summary'); s.textContent = t('sources') + ': ' + rs.map(r => r.lab).join(' · '); d.append(s);
  const ul = document.createElement('ul'); ul.className = 'rl';
  rs.forEach(r => { const li = document.createElement('li'), l = document.createElement('span'); l.className = 'lab'; l.textContent = r.lab; li.append(l);
    const a = document.createElement(r.url ? 'a' : 'b'); a.textContent = r.title; if (r.url) { a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; } li.append(a);
    const p = document.createElement('p'); p.textContent = (r.ai ? t('aiSrc') + ' · ' : '') + r.frag; li.append(p); ul.append(li); });
  d.append(ul); return d;
}
const refChips = refs => resolveRefs(refs).map(x => x.url ? '<a class="rc" href="' + esc(x.url) + '" target="_blank" rel="noopener" title="' + esc(x.title) + '">' + esc(x.lab) + '</a>' : '<span class="rc" title="' + esc(x.frag) + '">' + esc(x.lab) + '</span>').join('');

/* ===== AI connection: own server → Claude (preview) → demo ===== */
const AI = { mode: 'check', search: false, sample: null };
let DICT = null;
const aiOn = () => AI.mode === 'server' || AI.mode === 'claude';
function setAIStatus() { $$('.aist').forEach(e => { e.dataset.s = AI.mode; e.hidden = !aiOn(); e.textContent = aiOn() ? t(AI.mode === 'server' ? 'aiServer' : 'aiClaude') : ''; }); if (window.__aid) window.__aid.labels(); }
async function initAI() {
  if (location.protocol !== 'file:') try {
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 4000);
    const r = await fetch('api/health', { cache: 'no-store', signal: c.signal }); clearTimeout(tm);
    if (r.ok) { const j = await r.json(); if (j && j.ai) { AI.mode = 'server'; AI.search = !!j.search; setAIStatus(); if (route && route.name === 'material') navigate(true); return; } }
  } catch (e) { /* no server here */ }
  AI.mode = 'demo'; setAIStatus();
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('dictation').then(d => { if (d) { DICT = d; wireDict(); } }).catch(() => {});
    try { const s = await window.claude.use('sample'); if (s) { AI.sample = s; AI.mode = 'claude'; setAIStatus(); if (route && route.name === 'material') navigate(true); } } catch (e) {}
  }
}
const callSample = async ({ system, prompt, tier }) => { const r = await AI.sample(system + '\n\n' + prompt, { cache: false, modelTier: tier === 'quick' ? 'quick' : 'default' }); return (r && r.text) || ''; };
async function serverRun(task, payload, chk) {
  const r = await fetch('api/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task, payload }) });
  if (!r.ok) { let code = 'failed'; try { code = (await r.json()).error || code; } catch (e) {} throw Object.assign(new Error(code), { code }); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', result = null, error = null;
  const take = line => { line = line.trim(); if (!line) return; const o = JSON.parse(line); if (o.step && chk) chk.step(o.step); if (o.result) result = o.result; if (o.error) error = o.error; };
  for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { take(buf.slice(0, i)); buf = buf.slice(i + 1); } }
  take(buf);
  if (error || !result) throw Object.assign(new Error(error || 'failed'), { code: error || 'failed' });
  return result;
}
async function aiRun(task, payload, chk) {
  if (AI.mode === 'server') return serverRun(task, payload, chk);
  if (AI.mode === 'claude') return Engine.run(task, payload, callSample, n => chk && chk.step(n));
  throw Object.assign(new Error('demo'), { code: 'demo' });
}
function aiFail(e) { const c = e && e.code; if (c === 'not_granted') { AI.mode = 'demo'; AI.sample = null; setAIStatus(); toast(t('aiDenied')); } else if (c === 'rate_limited') toast(t('aiBusy')); else toast(t('aiErr')); }

/* Double-check indicator: "Step 1 drafting → Step 2 checking against sources → confirmed ✓" (at least 0.8 s) */
/* Waiting card: while the AI writes (up to a minute), a proverb or a «Did you know?» fact appears inside the indicator and changes every 9 s.
   It shows only after 1.2 s, so a quick answer never flashes it. aria-hidden: a screen reader must not announce every change. */
function waitTip(el) {
  const PVs = window.AIQAP_PROVERBS || [], FCs = (window.AIQAP_FACTS && window.AIQAP_FACTS.LIST) || [], li = Math.max(0, ['kk', 'ru', 'en'].indexOf(L));
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  if (!PVs.length && !FCs.length) return { stop() {} };
  const pq = mix(PVs.map((x, i) => i)), fq = mix(FCs.map((x, i) => i)); let n = Math.floor(Math.random() * 2), tm = 0, box = null;
  const lbP = tx({ kk: 'Мақал', ru: 'Пословица', en: 'Proverb' }), lbF = tx({ kk: 'Білесіз бе?', ru: 'Знаете ли вы?', en: 'Did you know?' });
  const next = () => {
    if (!el.isConnected) return;
    const useP = (n++ % 2 === 0 && pq.length) || !fq.length; let lab, html;
    if (useP) { const i = pq.shift(); pq.push(i); lab = lbP; html = '<p>\u00AB' + esc(PVs[i][li]) + '\u00BB</p>'; }
    else { const i = fq.shift(); fq.push(i); const f = FCs[i][L] || FCs[i].kk; lab = lbF; html = '<p><b>' + esc(f[0]) + '.</b> ' + esc(f[1]) + '</p>'; }
    const first = !box; if (first) { box = document.createElement('div'); box.className = 'dc-tip'; box.setAttribute('aria-hidden', 'true'); el.append(box); }
    box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
    box.innerHTML = '<small>' + esc(lab) + '</small>' + html;
    if (first) box.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    tm = setTimeout(next, 9000);
  };
  tm = setTimeout(next, 1200);
  return { stop() { clearTimeout(tm); if (box) { box.remove(); box = null; } } };
}
function checker(parent, quiet) {
  const el = document.createElement('div'); el.className = 'dc'; el.setAttribute('role', 'status');
  el.innerHTML = '<span class="s" data-k="1"><i></i><em></em></span><span class="arr" aria-hidden="true">→</span><span class="s" data-k="2"><i></i><em></em></span>';
  $('[data-k="1"] em', el).textContent = t('dc1'); $('[data-k="2"] em', el).textContent = t('dc2');
  el.querySelectorAll('em').forEach(e => { e.style.fontStyle = 'normal'; });
  parent.append(el); if (!quiet) el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  const t0 = Date.now(); let cur = 0; const tip = quiet ? { stop() {} } : waitTip(el);
  const set = n => $$('.s', el).forEach(s => { const k = +s.dataset.k; s.classList.toggle('on', k === n); s.classList.toggle('ok', k < n); });
  const ctl = {
    el, step(n) { if (n <= cur) return; cur = n; set(Math.min(n, 3)); },
    async demo() { ctl.step(1); await wait(420); ctl.step(2); await wait(420); },
    async done(kind) {
      tip.stop();
      if (cur < 2) ctl.step(2);
      const dt = Date.now() - t0; if (dt < 800) await wait(800 - dt);
      set(3); el.classList.add('done');
      $('[data-k="2"] em', el).textContent = kind === 'demo' ? t('dcDemo') : kind === 'ok' ? t('dc3') : t('unverified');
      await wait(reduced ? 200 : 650);
    },
    remove() { tip.stop(); el.remove(); }
  };
  ctl.step(1); return ctl;
}

/* ===== Streak ===== */
const pad = n => String(n).padStart(2, '0'), dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), today = () => dkey(new Date());
const addD = (k, n) => { const [a, b, c] = k.split('-').map(Number); return dkey(new Date(a, b - 1, c + n)); };
let st = Store.get('streak', null); if (!st || !Array.isArray(st.days)) st = { days: [], best: 0 };
function calc() {
  const s = new Set(st.days), td = today(); let k = s.has(td) ? td : addD(td, -1), cur = 0;
  while (s.has(k)) { cur++; k = addD(k, -1); }
  let lng = 0, run = 0, prev = null; [...s].sort().forEach(d => { run = prev && addD(prev, 1) === d ? run + 1 : 1; lng = Math.max(lng, run); prev = d; });
  return { cur, done: s.has(td), risk: !s.has(td) && cur > 0, best: Math.max(st.best || 0, lng) };
}
function renderStreakChip() { const c = calc(), b = $('#stBtn'); b.classList.toggle('lit', c.done); b.classList.toggle('risk', c.risk); $('#stN').textContent = c.cur; b.setAttribute('aria-label', t('streakT') + ': ' + dw(c.cur)); }
function loadProg() { const p = Store.get('prog', null) || {}; ['mistakes', 'ucards'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; }); ['subs', 'srs', 'done', 'diag'].forEach(k => { if (!p[k] || typeof p[k] !== 'object') p[k] = {}; }); return p; }
let prog = loadProg();
function reloadState() {
  st = Store.get('streak', null); if (!st || !Array.isArray(st.days)) st = { days: [], best: 0 };
  prog = loadProg();
  savedMats = Store.get('savedMats', []); if (!Array.isArray(savedMats)) savedMats = [];
  mat = Store.get('mat', null);
  if (!mat || !mat.kind || (mat.kind === 'own' && !Array.isArray(mat.chunks)) || (mat.kind === 'topic' && !mat.topic)) mat = { kind: 'demo', id: Store.get('lastDemo', 'prompt') || 'prompt' };
  const l = Store.get('lang', L); if (I18N[l]) L = l;
  document.documentElement.classList.toggle('pitch', !!Store.get('pitch', false));
  applyI18n(); renderHeader(); renderFooter(); renderStreakChip(); setAIStatus(); if (route) navigate(true);
}
const saveProg = () => Store.set('prog', prog);
function completeDay(mode) {
  const k = today(), had = st.days.includes(k);
  if (!had) st.days = st.days.concat(k).slice(-1000);
  const c = calc(); st.best = Math.max(st.best || 0, c.best); Store.set('streak', st);
  prog.done[mode] = (prog.done[mode] || 0) + 1; saveProg();
  renderStreakChip(); toast(t('doneToast', { s: dw(c.cur) }));
  if (!had) { const b = $('#stBtn'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
}
function addSub(q, ok) {
  const key = contentKey(), e = prog.subs[key] = prog.subs[key] || { name: aiOn() ? matName() : tx(demoTopic().t), s: {} };
  const sid = q.sid || q.sub || '—', x = e.s[sid] = e.s[sid] || { c: 0, t: 0, name: q.sub };
  x.t++; if (ok) x.c++; saveProg();
}
function addMistake(q, chosen, mode) {
  prog.mistakes.unshift({ id: uid(), key: contentKey(), topic: aiOn() ? matName() : tx(demoTopic().t), mode, q: q.q, your: q.options[chosen], right: q.options[q.answer], why: q.why || '', ref: q.ref || null, date: Date.now(), carded: false });
  prog.mistakes = prog.mistakes.slice(0, 200); saveProg();
}
function mistakeToCard(m) { if (m.carded) return false; prog.ucards.push({ id: 'u:' + m.id, key: m.key, f: m.q, b: m.right + (m.why ? ' — ' + m.why : ''), ref: m.ref }); m.carded = true; saveProg(); return true; }
const subName = (key, sid, x) => { if (key.startsWith('demo:')) { const tp = topicById(key.slice(5)); if (tp && tp.subs[sid]) return tx(tp.subs[sid]); } return x.name || sid; };

/* ===== Router & Motion-Slide transitions ===== */
const ORDER_IDX = { home: 0, material: 1, modes: 2, mode: 3, progress: 4 };
let route = null, navCount = 0;
function parseHash() {
  const h = location.hash.replace(/^#\/?/, ''), [a, b] = h.split('/');
  if (a === 'mode' && MODES[b]) return b === 'progress' ? { name: 'progress' } : { name: 'mode', id: b };
  if (a === 'material' || a === 'modes' || a === 'progress') return { name: a };
  if (MODES[a] && a !== 'progress') return { name: 'mode', id: a };
  return { name: 'home' };
}
function navigate(noAnim) {
  const r = parseHash(), prev = route;
  const dir = !prev || noAnim ? 0 : (ORDER_IDX[r.name] - ORDER_IDX[prev.name]) || (r.name === 'mode' ? 1 : 0);
  route = r; navCount++; stopMic();
  const page = document.createElement('div'); page.className = 'page';
  ({ home: pageHome, material: pageMaterial, modes: pageModes, mode: pageMode, progress: pageProgress })[r.name](page, r);
  swap(page, dir);
  renderNav(); renderCrumbs(); setAIStatus(); vfDraw();
  document.title = (r.name === 'home' ? 'AIQAP — ' + t('motto') : (r.name === 'mode' ? tx(MODES[r.id].t) : t('nav' + r.name[0].toUpperCase() + r.name.slice(1))) + ' · AIQAP');
  window.AIQAP_ROUTE = r; document.dispatchEvent(new CustomEvent('aiqap:page', { detail: r }));   // v3.4: the guided tour and the mode panels listen to this
}
function swap(page, dir) {
  const stage = $('#stage'), old = [...stage.children];
  window.scrollTo(0, 0);
  stage.append(page);
  requestAnimationFrame(() => page.classList.add('in'));
  if (!old.length || reduced || !dir) { old.forEach(o => o.remove()); return; }
  const dx = dir > 0 ? 1 : -1, ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
  old.forEach(o => { o.classList.add('leaving'); const a = o.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + (-dx * 10) + '%)', opacity: 0 }], { duration: 480, easing: ease, fill: 'forwards' }); a.onfinish = () => o.remove(); });
  page.animate([{ transform: 'translateX(' + (dx * 10) + '%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 680, easing: ease });
  stage.focus({ preventScroll: true });
}
function renderNav() { const n = route.name === 'mode' ? 'modes' : route.name; $$('[data-nav]').forEach(a => { if (a.dataset.nav === n) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
function renderCrumbs() {
  const c = $('#crumbs'), r = route;
  if (r.name === 'home') { c.hidden = true; return; }
  const items = [['#/', t('navHome')]];
  if (r.name !== 'progress') items.push(['#/material', t('navMaterial')]);
  if (r.name === 'modes' || r.name === 'mode') items.push(['#/modes', t('navModes')]);
  if (r.name === 'mode') items.push([null, tx(MODES[r.id].t)]);
  if (r.name === 'progress') items.push([null, t('navProgress')]);
  if (r.name === 'material') items[items.length - 1][0] = null;
  if (r.name === 'modes') items[items.length - 1][0] = null;
  c.innerHTML = '<button type="button" class="bk" id="bkBtn">' + icon('ia') + esc(t('back')) + '</button>' +
    items.map((x, i) => (i ? '<span class="sep" aria-hidden="true">›</span>' : '') + (x[0] ? '<a href="' + x[0] + '">' + esc(x[1]) + '</a>' : '<b aria-current="page">' + esc(x[1]) + '</b>')).join('');
  c.hidden = false;
  $('#bkBtn').onclick = () => { if (navCount > 1 && history.length > 1) history.back(); else location.hash = r.name === 'mode' ? '#/modes' : r.name === 'modes' ? '#/material' : '#/'; };
}

/* ===== Header, footer, i18n ===== */
const AV = [['#4FB3AA', '#1F4E4A'], ['#F2A99A', '#1F4E4A'], ['#D9B26F', '#1F4E4A'], ['#0B4F4C', '#FFF8EE'], ['#A8DED8', '#1F4E4A'], ['#B8513C', '#FFF8EE']];
function applyI18n() { document.documentElement.lang = L; $$('[data-i]').forEach(e => { e.textContent = t(e.dataset.i); }); $$('[data-ip]').forEach(e => { e.placeholder = t(e.dataset.ip); }); $$('[data-ia]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ia)); }); }
function renderHeader() {
  $$('.langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === L));
  $('#pitchBtn').setAttribute('aria-pressed', document.documentElement.classList.contains('pitch'));
  const u = Auth.user, lb = $('#loginBtn');
  lb.innerHTML = u ? avHTML(u, Score.me ? Score.me.lvl | 0 : 0) + '<span class="ln">' + esc(u.name) + '</span>'
    : icon('iu', 'ui') + '<span class="ln">' + esc(t('login')) + '</span>';
  lb.setAttribute('aria-label', u ? t('pT') + ': ' + u.name : t('login'));
  document.documentElement.dataset.auth = u ? '1' : '0';
}
function renderFooter() { $('#manH').textContent = MANI[L]; $('#manAlt').innerHTML = Object.keys(MANI).filter(k => k !== L).map(k => '<span lang="' + k + '">' + esc(MANI[k]) + '</span>').join(''); }
function infoModal(id) {
  const m = MODES[id];
  openModal('<p class="mh">' + esc(t('infoH')) + '</p><h2>' + esc(tx(m.t)) + '</h2><p>' + esc(tx(m.i)) + '</p><p class="basis"><b>' + esc(t('basis')) + ':</b> ' + esc(tx(m.b)) + '</p><div class="mact"><button type="button" class="btn2" data-close>' + esc(t('ok')) + '</button>' +
    (route && route.name === 'mode' && route.id === id ? '' : '<a class="btn" data-close href="' + (id === 'progress' ? '#/progress' : '#/mode/' + id) + '">' + esc(t('start')) + '</a>') + '</div>', tx(m.t));
}
const authErr = c => t({ exists: 'errExists', bad_login: 'errBad', email: 'errEmail', password: 'errPw', name: 'errName', too_many: 'errMany' }[c] || 'errNet');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function accountModal() {
  if (!Auth.server) return profileModal();
  const u = Auth.user;
  if (u) {
    const lv = Score.me ? Score.me.lvl | 0 : 0;
    openModal('<h2>' + esc(t('pT')) + '</h2><div class="acc">' + avHTML(u, lv, 'big') + '<div><b>' + esc(u.name) + '</b><small>' + esc(u.email) + '</small><small>' + esc(lvName(lv)) + (Score.me ? ' · ' + Score.me.total + ' ' + esc(t('xpUnit')) : '') + '</small></div></div><p class="note" style="margin-bottom:.8rem">✓ ' + esc(t('syncOn')) + '</p>' +
      '<form id="pf"><label>' + esc(t('pName')) + '<input class="field" type="text" id="pn" maxlength="40" required value="' + esc(u.name) + '"></label><fieldset><legend>' + esc(t('pAva')) + '</legend><div class="avs">' +
      AV.map((c, i) => '<label class="avo"><input type="radio" name="av" value="' + i + '"' + (i === (u.av | 0) ? ' checked' : '') + '><span style="background:' + c[0] + ';color:' + c[1] + '">' + esc(u.name.charAt(0).toUpperCase()) + '</span></label>').join('') + '</div></fieldset><label class="chk"><input type="checkbox" id="phide"' + (u.hide ? ' checked' : '') + '> ' + esc(t('rankHide')) + '</label><p class="note">' + esc(t('rankHideNote')) + '</p><div class="mact"><button class="btn">' + esc(t('pSave')) + '</button></div></form>' +
      '<details><summary>' + esc(t('chPw')) + '</summary><form id="pwf" class="auth" style="margin-top:.7rem"><label>' + esc(t('oldPw')) + '<input class="field" type="password" id="op" autocomplete="current-password" required></label><label>' + esc(t('newPw')) + ' <span class="hint">' + esc(t('pwHint')) + '</span><input class="field" type="password" id="np" autocomplete="new-password" minlength="8" required></label><p class="err" id="pwErr" role="alert"></p><div class="mact"><button class="btn2">' + esc(t('chPw')) + '</button></div></form></details>' +
      '<div class="mact"><button type="button" class="btn3" id="out">' + esc(t('logout')) + '</button></div>', t('pT'));
    $('#pn').addEventListener('input', e => { const ch = (e.target.value.trim() || 'A').charAt(0).toUpperCase(); $$('.avo span').forEach(s => { s.textContent = ch; }); });
    $('#pf').addEventListener('submit', async e => { e.preventDefault(); const name = $('#pn').value.trim(); if (!name) return; try { await Auth.update({ name, av: +((($('input[name=av]:checked') || {}).value) || 0), hide: !!$('#phide').checked }); renderHeader(); closeModal(); toast(t('saved')); } catch (err) { toast(authErr(err.code)); } });
    $('#pwf').addEventListener('submit', async e => { e.preventDefault(); const np = $('#np').value; if (np.length < 8) { $('#pwErr').textContent = t('errPw'); return; } try { await Auth.password($('#op').value, np); $('#pwErr').textContent = ''; e.target.reset(); toast(t('pwChanged')); } catch (err) { $('#pwErr').textContent = authErr(err.code); } });
    $('#out').addEventListener('click', async () => { closeModal(); await Auth.logout(); renderHeader(); });
    return;
  }
  let mode = 'in';
  openModal('<div class="auth"><h2>' + esc(t('pT')) + '</h2><div class="tabs" role="tablist"><button type="button" role="tab" data-at="in">' + esc(t('login')) + '</button><button type="button" role="tab" data-at="up">' + esc(t('register')) + '</button></div>' +
    '<form id="af" novalidate><label id="nmL" hidden>' + esc(t('pName')) + '<input class="field" type="text" id="an" maxlength="40" autocomplete="name"></label><label>' + esc(t('email')) + '<input class="field" type="email" id="ae" autocomplete="email" inputmode="email"></label>' +
    '<label>' + esc(t('password')) + ' <span class="hint" id="ph" hidden>' + esc(t('pwHint')) + '</span><input class="field" type="password" id="ap" autocomplete="current-password"></label><p class="err" id="aerr" role="alert"></p><div class="mact"><button class="btn" id="asub"></button></div></form>' +
    '<p class="note" style="margin-top:.8rem">' + esc(t('accNote')) + '</p></div>', t('pT'));
  const setMode = m => { mode = m; $$('[data-at]').forEach(b => b.setAttribute('aria-selected', b.dataset.at === m)); $('#nmL').hidden = m !== 'up'; $('#ph').hidden = m !== 'up'; $('#ap').autocomplete = m === 'up' ? 'new-password' : 'current-password'; $('#asub').textContent = t(m === 'up' ? 'register' : 'login'); $('#aerr').textContent = ''; };
  $$('[data-at]').forEach(b => b.addEventListener('click', () => { setMode(b.dataset.at); (b.dataset.at === 'up' ? $('#an') : $('#ae')).focus(); }));
  setMode('in'); $('#ae').focus();
  $('#af').addEventListener('submit', async e => {
    e.preventDefault(); const name = $('#an').value.trim(), email = $('#ae').value.trim(), pw = $('#ap').value, err = $('#aerr');
    if (mode === 'up' && !name) { err.textContent = t('errName'); return; }
    if (!EMAIL_RE.test(email)) { err.textContent = t('errEmail'); return; }
    if (mode === 'up' && pw.length < 8) { err.textContent = t('errPw'); return; }
    if (!pw) { err.textContent = t('errBad'); return; }
    const b = $('#asub'); b.disabled = true; err.textContent = '';
    try { if (mode === 'up') await Auth.register(name, email, pw); else await Auth.login(email, pw); closeModal(); renderHeader(); if (route && route.name === 'progress') navigate(true); toast(t('welcome', { n: Auth.user.name })); }
    catch (x) { err.textContent = authErr(x.code); b.disabled = false; }
  });
}
function profileModal() {
  const u = Auth.user, init = ((u && u.name) || 'A').charAt(0).toUpperCase();
  openModal('<h2>' + esc(t('pT')) + '</h2><form id="pf"><label>' + esc(t('pName')) + '<input class="field" type="text" id="pn" maxlength="30" required value="' + esc(u ? u.name : '') + '"></label><fieldset><legend>' + esc(t('pAva')) + '</legend><div class="avs">' +
    AV.map((c, i) => '<label class="avo"><input type="radio" name="av" value="' + i + '"' + (i === ((u && u.av) | 0) ? ' checked' : '') + '><span style="background:' + c[0] + ';color:' + c[1] + '">' + esc(init) + '</span></label>').join('') +
    '</div></fieldset><p class="note">' + esc(t('pNote')) + '</p><div class="mact">' + (u ? '<button type="button" class="btn3" id="pOut">' + esc(t('pOut')) + '</button>' : '') + '<button class="btn">' + esc(t('pSave')) + '</button></div></form>', t('pT'));
  $('#pn').addEventListener('input', e => { const ch = (e.target.value.trim() || 'A').charAt(0).toUpperCase(); $$('.avo span').forEach(s => { s.textContent = ch; }); });
  $('#pf').addEventListener('submit', async e => { e.preventDefault(); const name = $('#pn').value.trim(); if (!name) return; await Auth.update({ name, av: +((($('input[name=av]:checked') || {}).value) || 0) }); renderHeader(); closeModal(); });
  const o = $('#pOut'); if (o) o.addEventListener('click', async () => { closeModal(); await Auth.logout(); renderHeader(); });
}

/* ===================== PAGES ===================== */
function emblemSVG() {
  let rings = '<svg class="rings draw" viewBox="0 0 400 400" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle pathLength="1" cx="200" cy="200" r="176"/><circle pathLength="1" cx="200" cy="200" r="150" style="--d:300"/>';
  for (let i = 0; i < 12; i++) rings += '<path pathLength="1" style="--d:' + (200 + i * 60) + '" transform="rotate(' + (i * 30) + ' 200 200) translate(188 6) scale(.6)" d="' + TT + '"/>';
  rings += '</g></svg>';
  const corner = c => '<svg class="corner ' + c + ' draw" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="' + COR + '" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" style="--d:500"/></svg>';
  const ic = '<svg class="ic" viewBox="0 0 310 320" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">' + ICON_PATHS.map(d => '<path pathLength="1" d="' + d + '"/>').join('') +
    [[215, 40], [280, 111], [296, 179], [260, 248]].map(p => '<circle pathLength="1" cx="' + p[0] + '" cy="' + p[1] + '" r="11"/>').join('') + '<circle cx="166" cy="15" r="8" fill="currentColor" stroke="none"/><circle cx="167" cy="307" r="8" fill="currentColor" stroke="none"/></g></svg>';
  return '<div class="emblem rv" style="--i:2" role="img" aria-label="AIQAP">' + rings + corner('c1') + corner('c2') + corner('c3') + corner('c4') + '<div class="mark">' + ic + '<span class="hr"></span><svg class="wm" viewBox="-5 -5 805 140" aria-hidden="true"><use href="#lg-word"/></svg></div></div>';
}
function riskBanner() { const c = calc(); return c.risk ? '<div class="riskb">' + icon('fl') + '<p>' + esc(t('risk', { n: dw(c.cur + 1) })) + '</p><a class="btn" href="#/modes">' + esc(t('riskGo')) + '</a></div>' : ''; }

/* ===================== EXTERNAL REVIEW (home page, v2.5): the reviewer's scores, remarks and recommendation, shown whole and unedited ===================== */
const REVIEW = {
  who: 'Prof. Dr. Gul Rahman', date: '09.12.2026', scores: [4, 4, 3, 5, 4],
  pages: ['assets/review/review-p1.jpg', 'assets/review/review-p2.jpg'], pdf: 'assets/review/AIQAP-external-review.pdf',
  // the reviewer's own handwritten remarks (transcribed); the Kazakh / Russian versions are translations kept in i18n-extra.js
  s: 'This is a nice tool that can be used for teaching purposes as well.',
  w: 'When I open it through YouTube, it was asking for sign in, it must not ask to sign in.',
  g: 'Use some tool to plot the data as well.'
};
function reviewSection() {
  const sc = REVIEW.scores, avg = sc.reduce((a, b) => a + b, 0) / sc.length, avgS = avg.toFixed(1).replace('.', L === 'en' ? '.' : ',');
  const rows = sc.map((n, i) => '<div class="rev-row rv" style="--i:' + (i + 3) + '"><h3>' + esc(t('rvC' + (i + 1))) + '</h3><span class="rev-n">' + n + '<small> / 5</small></span>' +
    '<div class="rev-bar" role="img" aria-label="' + n + ' / 5"><i style="width:' + (n * 20) + '%;animation-delay:' + (300 + i * 110) + 'ms"></i></div><p>' + esc(t('rvO' + (i + 1))) + '</p></div>').join('');
  const q = (cls, hk, tk, orig, i) => '<article class="rev-qc ' + cls + ' rv" style="--i:' + i + '"><h3>' + esc(t(hk)) + '</h3><blockquote><small>' + esc(t('rvOrig')) + '</small>“' + esc(orig) + '”</blockquote>' +
    (L === 'en' ? '' : '<p class="rev-tr">' + esc(t(tk)) + '</p>') + '</article>';
  return '<section class="band rev" aria-labelledby="revH"><div class="wrap">' +
    '<div class="rv" style="--i:0"><p class="rev-eye">' + icon('ik') + esc(t('rvEye')) + '</p><h2 id="revH">' + esc(t('rvT')) + '</h2><p class="rev-lead">' + esc(t('rvP')) + '</p></div>' +
    '<div class="rev-grid"><div class="rev-v rv" style="--i:1"><p class="rev-vh">' + esc(t('rvVerdictH')) + '</p>' +
      '<div class="rev-seal"><span class="ck">' + icon('ik') + '</span><div><b>Approve as Submitted</b>' + (L === 'en' ? '' : '<small>' + esc(t('rvVerdict')) + '</small>') + '</div></div>' +
      '<p>' + esc(t('rvVerdictD')) + '</p>' +
      '<div class="rev-avg"><b>' + avgS + '</b><span>/ 5 · ' + esc(t('rvAvgL')) + '</span></div><p class="rev-avgn">' + esc(t('rvAvgN', { s: sc.join(' · ') })) + '</p>' +
      '<dl class="rev-meta"><div><dt>' + esc(t('rvRevL')) + '</dt><dd>' + esc(REVIEW.who) + '</dd></div><div><dt>' + esc(t('rvDateL')) + '</dt><dd>' + esc(REVIEW.date) + '</dd></div></dl></div>' +
    '<div class="rev-sc rv" style="--i:2"><h3 class="rev-sh">' + esc(t('rvScoreH')) + '</h3><p class="rev-scale">' + esc(t('rvScale')) + '</p>' + rows + '</div></div>' +
    '<h3 class="rev-qh rv" style="--i:7">' + esc(t('rvQH')) + '</h3>' +
    '<div class="rev-q">' + q('s', 'rvSH', 'rvS', REVIEW.s, 8) + q('w', 'rvWH', 'rvW', REVIEW.w, 9) + q('g', 'rvGH', 'rvG', REVIEW.g, 10) + '</div>' +
    '<div class="rev-sum rv" style="--i:11"><span>' + esc(t('rvSumL')) + '</span><b>“Very useful tool”</b>' + (L === 'en' ? '' : '<em>' + esc(t('rvSum')) + '</em>') + '</div>' +
    '<div class="rev-act rv" style="--i:12"><button type="button" class="btn big" data-rvopen>' + icon('id') + esc(t('rvOpenBtn')) + '</button><a class="btn3 big" href="' + REVIEW.pdf + '" download="AIQAP-external-review.pdf">' + esc(t('rvPdfBtn')) + '</a></div>' +
    '<p class="rev-note">' + esc(t('rvNote')) + '</p></div></section>';
}
function reviewModal() {
  openModal('<div class="rvbox"><h2>' + esc(t('rvModalT')) + '</h2><div class="pgs">' + REVIEW.pages.map((p, i) => '<a href="' + p + '" target="_blank" rel="noopener"><img src="' + p + '" alt="' + esc(t('rvModalT') + ' · ' + t('rvPageN', { n: i + 1 })) + '" loading="lazy"></a>').join('') + '</div>' +
    '<div class="mact"><a class="btn" href="' + REVIEW.pdf + '" download="AIQAP-external-review.pdf">' + esc(t('rvPdfBtn')) + '</a><button type="button" class="btn3" data-close>' + esc(t('close')) + '</button></div></div>', t('rvModalT'));
}

/* ===== v2.6: Aiqap history modal, teaser, pilot chart, contest strip ===== */
const PILOT = { n: 12, max: 15, mean: [8.42, 11.33], hi: [0, 5], lo: [2, 0] };   // AIQAP statistical analysis report (24 students, 12 + 12)
function aiqapModal() {
  const map = [1, 2, 3, 4, 5, 6].map(i => '<div class="aq-r"><span class="a">' + esc(t('aqA' + i)) + '</span><i aria-hidden="true">→</i><span class="b">' + esc(t('aqB' + i)) + '</span></div>').join('');
  openModal('<div class="aqbox"><p class="mh">' + esc(t('aqEye')) + '</p><h2>' + esc(t('aqT')) + '</h2><p class="aq-lead">' + esc(t('aqLead')) + '</p>' +
    '<h3>' + esc(t('aqH1')) + '</h3><p>' + esc(t('aqP1')) + '</p><p>' + esc(t('aqP2')) + '</p><p>' + esc(t('aqP3')) + '</p>' +
    '<h3>' + esc(t('aqH2')) + '</h3><p>' + esc(t('aqP4')) + '</p>' +
    '<h3>' + esc(t('aqH3')) + '</h3><div class="aq-map"><div class="aq-r hd"><b>' + esc(t('aqColA')) + '</b><i aria-hidden="true"></i><b>' + esc(t('aqColB')) + '</b></div>' + map + '</div>' +
    '<h3>' + esc(t('aqH4')) + '</h3><p>' + esc(t('aqP5')) + '</p>' +
    '<h3>' + esc(t('aqSrcH')) + '</h3><p class="note">' + esc(t('aqSrc')) + '</p><p class="note">' + esc(t('aqNote')) + '</p>' +
    '<div class="mact"><button type="button" class="btn3" data-close>' + esc(t('close')) + '</button></div></div>', t('aqT'));
}
function aqTeaser() {
  return '<section class="aqt" aria-label="' + esc(t('aqTeaseT')) + '"><div class="wrap"><div class="aqt-in rv"><span class="aqt-q" aria-hidden="true">?</span><div><h2>' + esc(t('aqTeaseT')) + '</h2><p>' + esc(t('aqTeaseP')) + '</p></div>' +
    '<button type="button" class="btn big" data-aq>' + esc(t('aqTeaseBtn')) + icon('ir') + '</button></div></div></section>';
}
function pilotSection() {
  const nf = x => x.toFixed(2).replace('.', L === 'en' ? '.' : ','), P = PILOT, g = [t('plG1'), t('plG2')], cls = ['a', 'b'];
  const row = (i, val, max, label) => '<span class="pl-g">' + esc(g[i]) + '</span><span class="pl-tr" title="' + esc(g[i] + ': ' + label) + '"><i class="pl-f ' + cls[i] + '" style="--w:' + (val / max * 100).toFixed(2) + '%"></i><b style="--w:' + (val / max * 100).toFixed(2) + '%">' + label + '</b></span>';
  const ax = (m, step) => '<span></span><span class="pl-ax" aria-hidden="true">' + [0, 1, 2, 3].map(k => '<em style="left:' + (k * 33.333) + '%">' + (k * step) + '</em>').join('') + '</span>';
  const c1 = '<div class="pl-ch" role="img" aria-label="' + esc(t('plC1') + ': ' + g[0] + ' ' + nf(P.mean[0]) + ', ' + g[1] + ' ' + nf(P.mean[1])) + '">' + row(0, P.mean[0], P.max, nf(P.mean[0])) + row(1, P.mean[1], P.max, nf(P.mean[1])) + ax(P.max, 5) + '</div>';
  const cat = (nameK, a, b) => '<p class="pl-cat">' + esc(t(nameK)) + '</p>' + row(0, a, P.n, '' + a) + row(1, b, P.n, '' + b);
  const c2 = '<div class="pl-ch" role="img" aria-label="' + esc(t('plC2') + ': ' + t('plHi') + ' ' + P.hi[0] + ' / ' + P.hi[1] + '; ' + t('plLo') + ' ' + P.lo[0] + ' / ' + P.lo[1]) + '">' + cat('plHi', P.hi[0], P.hi[1]) + cat('plLo', P.lo[0], P.lo[1]) + ax(P.n, 4) + '</div>';
  const pct = v => Math.round(v / P.max * 100);
  const table = '<details class="pl-tb"><summary>' + esc(t('plTb')) + '</summary><table><thead><tr><th>' + esc(t('plTh')) + '</th><th>' + esc(g[0]) + '</th><th>' + esc(g[1]) + '</th></tr></thead><tbody>' +
    '<tr><td>' + esc(t('plC1')) + '</td><td>' + nf(P.mean[0]) + '</td><td>' + nf(P.mean[1]) + '</td></tr>' +
    '<tr><td>' + esc(t('plHi')) + '</td><td>' + P.hi[0] + '</td><td>' + P.hi[1] + '</td></tr>' +
    '<tr><td>' + esc(t('plLo')) + '</td><td>' + P.lo[0] + '</td><td>' + P.lo[1] + '</td></tr></tbody></table></details>';
  const diff = (P.mean[1] - P.mean[0]).toFixed(1).replace('.', L === 'en' ? '.' : ',');
  return '<section class="band alt pl" aria-labelledby="plH"><div class="wrap"><p class="pl-eye rv">' + esc(t('plEye')) + '</p><h2 id="plH" class="rv" style="--i:1">' + esc(t('plT')) + '</h2><p class="lead rv" style="--i:2">' + esc(t('plP')) + '</p>' +
    '<div class="pl-st rv" style="--i:3"><div><b>+' + diff + '</b><small>' + esc(t('plS1')) + '</small></div><div><b>' + pct(P.mean[0]) + ' % → ' + pct(P.mean[1]) + ' %</b><small>' + esc(t('plS2')) + '</small></div></div>' +
    '<div class="pl-grid"><article class="pl-card rv" style="--i:4"><h3>' + esc(t('plC1')) + '</h3>' + c1 + '</article><article class="pl-card rv" style="--i:5"><h3>' + esc(t('plC2')) + '</h3>' + c2 + '</article></div>' +
    table + '<p class="pl-lim rv" style="--i:6">' + esc(t('plLim')) + '</p><p class="note">' + esc(t('plSrc')) + '</p>' +
    '<div class="ct rv" style="--i:7"><p class="pl-eye">' + esc(t('ctEye')) + '</p><h3>' + esc(t('ctT')) + '</h3><div class="ct-b"><div class="ct-c"><small>' + esc(t('ctNomL')) + '</small><b>' + esc(t('ctNomV')) + '</b></div><div class="ct-c"><small>' + esc(t('ctLetL')) + '</small><b>' + esc(t('ctLetV')) + '</b></div></div><p class="note">' + esc(t('ctNote')) + '</p></div>' +
    '</div></section>';
}

/* ===== v3.0: gallery of national figures (photo-ready portraits, auto slideshow) + «Did you know?» facts ===== */
const FG = { cat: 'bi', id: null, auto: false };
const FGA = { t: 0, hold: false };
const FGMS = 7000;
const figData = () => window.AIQAP_FIG || null;
const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const canHover = () => !!(window.matchMedia && matchMedia('(hover: hover)').matches);
function figuresSection() {
  const D = figData(); if (!D) return '';
  const U = D.UI[L] || D.UI.kk;
  return D.filters() + '<section class="band fg" id="figures" aria-labelledby="fgH"><div class="wrap"><p class="pl-eye rv">' + esc(U.eye) + '</p><h2 id="fgH" class="rv" style="--i:1">' + esc(U.t) + '</h2><p class="lead rv" style="--i:2">' + esc(U.p) + '</p>' +
    '<div class="fg-bar rv" style="--i:3"><div class="fg-tabs" id="fgTabs" role="tablist" aria-label="' + esc(U.cats) + '"></div><button type="button" class="fg-auto" id="fgAuto" data-fauto aria-pressed="false"></button></div><p class="fg-cd" id="fgCd"></p>' +
    '<div class="fg-rail" id="fgRail" role="tablist" aria-label="' + esc(U.list) + '"></div><div id="fgDet" aria-live="polite"></div><p class="note">' + esc(U.note) + '</p></div></section>';
}
/* a stylised illustration; if a real portrait exists at assets/figures/<id>.jpg it is laid over it and restyled by an SVG filter in the category colours */
const figPhotoBox = (D, x, cat) => '<span class="fg-ph" data-cat="' + cat.id + '">' + D.portrait(x, cat.c) + '<img class="fg-photo" src="' + esc(D.photo(x)) + '" alt="" decoding="async" style="filter:url(#fgf-' + cat.id + ')"></span>';
function figPhotos(root) {
  root.querySelectorAll('.fg-photo').forEach(im => {
    const ok = () => { if (im.parentNode) im.parentNode.classList.add('has'); }, bad = () => im.remove();
    im.addEventListener('load', ok); im.addEventListener('error', bad);
    if (im.complete) (im.naturalWidth ? ok : bad)();
  });
}
function figUpdateAuto() {
  const D = figData(), b = document.getElementById('fgAuto'); if (!b || !D) return;
  const U = D.UI[L] || D.UI.kk;
  b.setAttribute('aria-pressed', FG.auto ? 'true' : 'false'); b.classList.toggle('on', FG.auto);
  b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">' + (FG.auto ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>') + '</svg><span>' + esc(FG.auto ? U.stop : U.auto) + '</span>';
}
function figRender(root) {
  const D = figData(); if (!D) return; root = root || document;
  const q = sel => root.querySelector(sel); if (!q('#fgTabs')) return;
  const U = D.UI[L] || D.UI.kk, cat = D.CATS.find(c => c.id === FG.cat) || D.CATS[0], ck = cat[L] || cat.kk;
  const list = D.LIST.filter(f => f.c === cat.id); if (!list.some(f => f.id === FG.id)) FG.id = list[0].id;
  const f = list.find(x => x.id === FG.id), fk = f[L] || f.kk, idx = list.indexOf(f);
  q('#fgTabs').innerHTML = D.CATS.map(c => '<button type="button" role="tab" data-fcat="' + c.id + '" aria-selected="' + (c.id === cat.id) + '">' + esc((c[L] || c.kk).n) + '</button>').join('');
  q('#fgCd').textContent = ck.d;
  q('#fgRail').innerHTML = list.map(x => '<button type="button" role="tab" data-fid="' + x.id + '" aria-selected="' + (x.id === f.id) + '">' + figPhotoBox(D, x, cat) + '<small>' + esc((x[L] || x.kk).n) + '</small></button>').join('');
  q('#fgDet').innerHTML = '<article class="fg-card" style="--c1:' + cat.c[0] + ';--c2:' + cat.c[1] + ';--c3:' + cat.c[2] + '"><div class="fg-por">' + figPhotoBox(D, f, cat) + '<span class="fg-years">' + esc(fk.y) + '</span></div>' +
    '<div class="fg-tx"><h3>' + esc(fk.n) + '</h3><p class="fg-role">' + esc(fk.r) + '</p><p class="fg-bio">' + esc(fk.b) + '</p><h4>' + esc(U.deeds) + '</h4><ol class="fg-d">' + fk.d.map((d, i) => '<li style="--i:' + i + '"><span>' + (i + 1) + '</span>' + esc(d) + '</li>').join('') + '</ol>' +
    '<div class="fg-nav"><button type="button" data-fnav="-1" aria-label="' + esc(U.prev) + '"' + (list.length < 2 ? ' disabled' : '') + '>' + icon('ia') + '</button><span>' + (idx + 1) + ' / ' + list.length + '</span><button type="button" data-fnav="1" aria-label="' + esc(U.next) + '"' + (list.length < 2 ? ' disabled' : '') + '><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#ia"/></svg></button></div></div>' +
    (FG.auto ? '<div class="fg-prog" aria-hidden="true"><i style="animation-duration:' + FGMS + 'ms"></i></div>' : '') + '</article>';
  figPhotos(root); figUpdateAuto();
  const det = q('#fgDet'); if (canHover()) { det.onmouseenter = () => { FGA.hold = true; }; det.onmouseleave = () => { FGA.hold = false; }; }
}
function figStep(d) {
  const D = figData(); if (!D) return;
  const ls = D.LIST, i = Math.max(0, ls.findIndex(f => f.id === FG.id)), nx = ls[(i + d + ls.length) % ls.length];
  FG.cat = nx.c; FG.id = nx.id; figRender();
}
function figAuto(on) {
  clearInterval(FGA.t); FG.auto = !!on; FGA.hold = false;
  if (on) FGA.t = setInterval(() => {
    const sec = document.getElementById('figures');
    if (!sec || !sec.isConnected) { clearInterval(FGA.t); FG.auto = false; return; }
    if (document.hidden || FGA.hold) return;
    const r = sec.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    figStep(1);
  }, FGMS);
  figRender();
}
const figManual = () => { if (FG.auto) { clearInterval(FGA.t); FG.auto = false; } };

const FK = { cat: 'all', i: 0, hold: false, t: 0 };
const FKMS = 9500;
const factData = () => window.AIQAP_FACTS || null;
function factList() {
  const D = factData(); if (!D) return [];
  if (FK.cat !== 'all') return D.LIST.filter(f => f.c === FK.cat);
  const by = D.CATS.map(c => D.LIST.filter(f => f.c === c.id)), out = [];   // mix the categories instead of showing them in blocks
  for (let i = 0; out.length < D.LIST.length; i++) by.forEach(a => { if (a[i]) out.push(a[i]); });
  return out;
}
function factsSection() {
  const D = factData(); if (!D) return '';
  const U = D.UI[L] || D.UI.kk;
  return '<section class="band alt fk" id="facts" aria-labelledby="fkH"><div class="wrap"><p class="pl-eye rv">' + esc(U.eye) + '</p><h2 id="fkH" class="rv" style="--i:1">' + esc(U.t) + '</h2><p class="lead rv" style="--i:2">' + esc(U.p.replace('{n}', D.LIST.length)) + '</p>' +
    '<div class="fg-tabs fk-tabs rv" id="fkTabs" style="--i:3" role="tablist"></div><div id="fkCard" aria-live="polite"></div><p class="note">' + esc(U.note) + '</p></div></section>';
}
function factsRender(root) {
  const D = factData(); if (!D) return; root = root || document;
  const q = sel => root.querySelector(sel); if (!q('#fkTabs')) return;
  const U = D.UI[L] || D.UI.kk, list = factList();
  FK.i = ((FK.i % list.length) + list.length) % list.length;
  const f = list[FK.i], cat = D.CATS.find(c => c.id === f.c), ft = f[L] || f.kk;
  q('#fkTabs').innerHTML = '<button type="button" role="tab" data-kcat="all" aria-selected="' + (FK.cat === 'all') + '">' + esc(U.all) + '</button>' +
    D.CATS.map(c => '<button type="button" role="tab" data-kcat="' + c.id + '" aria-selected="' + (FK.cat === c.id) + '">' + esc(c[L] || c.kk) + '</button>').join('');
  q('#fkCard').innerHTML = '<article class="fk-card" style="--c1:' + cat.c[0] + ';--c2:' + cat.c[1] + ';--c3:' + cat.c[2] + '"><div class="fk-no"><span class="fk-cat">' + esc(cat[L] || cat.kk) + '</span><b>' + (FK.i + 1) + '</b><small>' + U.of + ' ' + list.length + '</small></div>' +
    '<div class="fk-tx"><h3>' + esc(ft[0]) + '</h3><p>' + esc(ft[1]) + '</p><div class="fg-nav fk-nav"><button type="button" data-knav="-1" aria-label="' + esc(U.prev) + '">' + icon('ia') + '</button><button type="button" data-knav="1" aria-label="' + esc(U.next) + '"><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#ia"/></svg></button><button type="button" class="btn3" data-krnd>' + esc(U.rnd) + '</button></div></div>' +
    (reduceMotion() ? '' : '<div class="fk-prog" aria-hidden="true"><i style="animation-duration:' + FKMS + 'ms"></i></div>') + '</article>';
  const card = q('#fkCard'); if (canHover()) { card.onmouseenter = () => { FK.hold = true; }; card.onmouseleave = () => { FK.hold = false; }; }
}
function factsAuto() {
  clearInterval(FK.t); if (reduceMotion()) return;
  FK.t = setInterval(() => {
    const sec = document.getElementById('facts');
    if (!sec || !sec.isConnected) { clearInterval(FK.t); return; }
    if (document.hidden || FK.hold) return;
    const r = sec.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    FK.i++; factsRender();
  }, FKMS);
}
const scrollToId = id => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); return el; };

function glowRow() {
  const F = figData(), K = factData(); if (!F && !K) return '';
  const star = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l2.6 6.4L21 9.3l-4.9 4.3L17.5 21 12 17.5 6.5 21l1.4-7.4L3 9.3l6.4-.9z" fill="currentColor"/></svg>';
  return '<div class="glow-row">' + (F ? '<button type="button" class="glow" data-fgo>' + star + '<span>' + esc((F.UI[L] || F.UI.kk).go) + '</span><i aria-hidden="true"></i></button>' : '') +
    (K ? '<button type="button" class="glow alt" data-fkgo><span>' + esc((K.UI[L] || K.UI.kk).eye) + '</span><i aria-hidden="true"></i></button>' : '') + '</div>';
}

function pageHome(el) {
  const steps = [['ib', 's1T', 's1D', '#/material'], ['ig', 's2T', 's2D', '#/modes'], ['i2', 's3T', 's3D', '#/mode/socratic']];
  el.innerHTML = '<section class="hero"><div class="wrap"><div class="rv" style="--i:0">' + riskBanner() + '<h1>' + esc(t('heroT')) + '</h1><p class="motto">' + qm(200) + '<span>' + esc(t('motto')) + '</span></p><p class="lead">' + esc(t('heroP')) + '</p>' +
    '<div class="cta"><a class="btn big" href="#/material">' + esc(t('heroCta1')) + icon('ir') + '</a><a class="btn3 big" href="#/modes">' + esc(t('heroCta2')) + '</a></div>' + glowRow() + '</div>' + emblemSVG() + '</div></section><div class="orn-b"></div>' + aqTeaser() + videoSlot() + reviewSection() + pilotSection() + figuresSection() + factsSection() +
    '<section class="band"><div class="wrap">' + sh(t('howT'), 0) + '<div class="steps">' + steps.map((s, i) => '<a class="card step rv frame" style="--i:' + (i + 1) + '" href="' + s[3] + '"><span class="n">' + icon(s[0]) + '</span><h3>' + (i + 1) + '. ' + esc(t(s[1])) + '</h3><p>' + esc(t(s[2])) + '</p><span class="go">' + esc(t('start')) + icon('ir') + '</span></a>').join('') + '</div></div></section>' +
    divider() +
    '<section class="band"><div class="wrap trust"><div class="rv" style="--i:1">' + sh(t('trustT'), 150) + '<p class="lead">' + esc(t('trustP')) + '</p></div><div class="card frame rv" style="--i:2" id="trustDemo"></div></div></section>' +
    '<section class="band" style="padding-top:0"><div class="wrap"><div class="guide rv"><span class="gi">' + icon('itg') + '</span><div><h2>' + esc(t('guideT')) + '</h2><p>' + esc(t('guideP')) + '</p></div><a class="tgb" href="' + esc(window.AIQAP_TELEGRAM) + '" target="_blank" rel="noopener">' + icon('itg') + esc(t('guideBtn')) + '</a></div></div></section>' +
    '<section class="band alt"><div class="wrap">' + sh(t('modesPrev'), 0) + '<div class="chips" style="margin-top:1rem">' + ORDER.map((id, i) => '<a class="chip rv" style="--i:' + i + '" href="' + (id === 'progress' ? '#/progress' : '#/mode/' + id) + '">' + icon(MODES[id].ic) + esc(tx(MODES[id].t)) + '</a>').join('') + '</div></div></section>';
  clearInterval(FGA.t); FG.auto = false; figRender(el); factsRender(el); factsAuto();
  // a live sample of the double check
  const box = $('#trustDemo', el), tp = demoTopic(), card = tp.cards[0];
  const loop = async () => {
    while (box.isConnected) {
      box.innerHTML = '<div class="msg ai"><span class="ta">' + icon('lg-icon') + '</span><div class="bub"><p></p></div></div>';
      $('.bub p', box).textContent = tx(card.f);
      const chk = checker(box, true); chk.el.style.marginLeft = '0'; await chk.demo(); await chk.done('ok');
      if (!box.isConnected) return;
      const m = document.createElement('div'); m.className = 'msg ai'; m.innerHTML = '<span class="ta">' + icon('lg-icon') + '</span><div class="bub"><p></p><div class="meta"><span class="tag v">✓ ' + esc(t('verified')) + '</span></div></div>';
      $('p', m).textContent = tx(card.b); const r = refsEl([card.r], true); if (r) $('.meta', m).append(r);
      chk.remove(); box.append(m);
      await wait(6500);
    }
  };
  setTimeout(loop, 900);
}

function pageMaterial(el) {
  let tab = mat.kind === 'own' ? 'own' : 'topic', pending = null;
  el.innerHTML = '<div class="wrap"><div class="ph rv">' + sh(t('matT'), 0, 'h1') + '<p class="lead">' + esc(t('matP')) + '</p></div>' +
    '<div class="tabs rv" style="--i:1" role="tablist"><button type="button" role="tab" data-tab="topic">' + esc(t('tabTopic')) + '</button><button type="button" role="tab" data-tab="own">' + esc(t('tabOwn')) + '</button></div>' +
    '<div id="pT" role="tabpanel"><h3 class="rv" style="--i:2;margin-bottom:.8rem">' + esc(t('demoTopics')) + '</h3><div class="topics" id="tps"></div>' +
    '<h3 style="margin:1.6rem 0 .7rem">' + esc(t('searchT')) + '</h3><form class="row" id="fS"><label class="sr" for="tq">' + esc(t('searchT')) + '</label><input class="field" id="tq" autocomplete="off" placeholder="' + esc(t('topicPh')) + '"><button class="btn" id="fB">' + icon('is') + esc(t('find')) + '</button></form>' +
    '<p class="note" id="sNote" style="margin-top:.5rem"></p><p class="note" id="sMsg" aria-live="polite" style="color:var(--cod);font-weight:500"></p><ul class="srcs" id="srcs"></ul></div>' +
    '<div id="pO" role="tabpanel" hidden>' +
    '<div id="myMatsWrap" style="margin-bottom:1.6rem"><h3 style="margin-bottom:.7rem">' + esc(t('myMatsH')) + '</h3><div class="topics" id="myMats"></div><p class="note" id="myMatsEmpty" hidden>' + esc(t('myMatsEmpty')) + '</p></div>' +
    '<label class="drop" id="drop">' + icon('iup') + '<b>' + esc(t('dropT')) + '</b><span class="note">' + esc(t('dropF')) + '</span><input type="file" id="file" multiple accept=".txt,.md,.docx,.pptx,.pdf,.png,.jpg,.jpeg,.webp,image/*"></label>' +
    '<ul class="fq" id="fq"></ul><p class="note" id="ocrNote" hidden></p>' +
    '<p class="note" id="pMsg" aria-live="polite" style="margin-top:.6rem"></p><div id="pv" hidden><h3 style="margin-top:1rem">' + esc(t('preview')) + ': <span id="pvN"></span></h3><ul class="chunks" id="chunks"></ul><div class="row" style="margin-top:.7rem"><button type="button" class="btn" id="useP">' + esc(t('useOwn')) + '</button></div></div>' +
    '<h3 style="margin:1.6rem 0 .6rem">' + esc(t('pasteT')) + '</h3><label class="sr" for="paste">' + esc(t('pasteT')) + '</label><textarea class="field" id="paste" placeholder="' + esc(t('pastePh')) + '"></textarea>' +
    '<div class="row" style="margin-top:.6rem"><button type="button" class="btn2" id="useT">' + esc(t('usePaste')) + '</button><button type="button" class="btn3" id="demoN">' + icon('id') + esc(t('demoNotes')) + '</button></div><p class="note" style="margin-top:.8rem">' + esc(t('ownNote')) + '</p></div>' +
    '<div class="actbar"><b>' + esc(t('active')) + ':</b><span class="v" id="actV"></span><span class="aist"></span><a class="btn" href="#/modes">' + esc(t('toModes')) + icon('ir') + '</a></div></div>';
  const render = () => {
    $$('[data-tab]', el).forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    $('#pT', el).hidden = tab !== 'topic'; $('#pO', el).hidden = tab !== 'own';
    $('#tps', el).innerHTML = TOPICS.map((tp, i) => '<button type="button" class="card topic frame rv" style="--i:' + (i + 2) + '" data-tp="' + tp.id + '" aria-pressed="' + (mat.kind === 'demo' && mat.id === tp.id) + '"><span class="ic">' + icon(tp.ic) + '</span><h3>' + esc(tx(tp.t)) + '</h3><p>' + esc(tx(tp.d)) + '</p><span class="tag v sel">' + icon('ik') + esc(t('chosen')) + '</span></button>').join('');
    const mm = $('#myMats', el), mmEmpty = $('#myMatsEmpty', el);
    mmEmpty.hidden = savedMats.length > 0;
    mm.innerHTML = savedMats.map(m => {
      const isAct = mat.kind === 'own' && mat.sig === m.sig;
      const preview = m.chunks && m.chunks[0] ? cut(m.chunks[0].text, 90) : '';
      return '<div class="card topic frame" style="position:relative;cursor:pointer;text-align:left;' + (isAct ? 'border-color:var(--tq);background:var(--tq3);' : '') + '" data-mymat="' + esc(m.id) + '" role="button" tabindex="0" aria-pressed="' + isAct + '">' +
        '<button type="button" data-delmat="' + esc(m.id) + '" aria-label="' + esc(t('myMatDel')) + '" title="' + esc(t('myMatDel')) + '" style="position:absolute;top:.55rem;right:.55rem;width:22px;height:22px;padding:0;border-radius:50%;border:1px solid var(--ln);background:var(--bg,#fff);color:var(--cod,#B8513C);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;z-index:2"><svg style="width:12px;height:12px;display:block" aria-hidden="true"><use href="#ix"/></svg></button>' +
        '<span class="ic">' + icon('id') + '</span>' +
        '<h3 style="padding-right:1.6rem">' + esc(m.name) + '</h3>' +
        '<p>' + esc(t('chunkN', { n: (m.chunks || []).length })) + (preview ? ' · ' + esc(preview) : '') + '</p>' +
        (isAct ? '<span class="tag v sel" style="opacity:1;transform:none">' + icon('ik') + esc(t('chosen')) + '</span>' : '') +
      '</div>';
    }).join('');
    $('#sNote', el).textContent = AI.mode === 'server' ? (AI.search ? t('searchNote') : t('searchNoteClaude')) : AI.mode === 'claude' ? t('searchNoteClaude') : t('demoOnly');
    $('#srcs', el).innerHTML = (mat.kind !== 'own' ? srcList() : []).map(s => { const u = safeUrl(s.url); let d = ''; try { d = u ? new URL(u).hostname.replace(/^www\./, '') : ''; } catch (e) {}
      return '<li><span class="lab">' + esc(s.id) + '</span>' + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' : '<b>' + esc(s.title) + '</b>') + '<small>' + esc(d) + (s.web ? ' · ' + esc(t('webSrc')) : s.ai ? ' · ' + esc(t('aiSrc')) : '') + '</small><p>' + esc(s.text) + '</p></li>'; }).join('');
    $('#actV', el).textContent = matLabel(); setAIStatus();
    if (el.classList.contains('in')) $$('.rv', el).forEach(x => { x.style.opacity = 1; x.style.transform = 'none'; });
  };
  el.addEventListener('click', e => {
    const del = e.target.closest('[data-delmat]');
    if (del) { e.stopPropagation(); removeOwnMat(del.dataset.delmat); render(); toast(t('myMatDeleted')); return; }
    const mm = e.target.closest('[data-mymat]');
    if (mm) {
      const found = savedMats.find(x => x.id === mm.dataset.mymat);
      if (found) { mat = { kind: 'own', name: found.name, sig: found.sig, chunks: found.chunks }; saveMat(); render(); toast(t('ownSet')); }
      return;
    }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; render(); return; }
    const tp = e.target.closest('[data-tp]'); if (tp) { mat = { kind: 'demo', id: tp.dataset.tp }; Store.set('lastDemo', mat.id); saveMat(); render(); toast(t('topicSet')); }
  });
  $('#fS', el).addEventListener('submit', async e => {
    e.preventDefault(); const v = $('#tq', el).value.trim(); $('#sMsg', el).textContent = ''; if (!v) return;
    const hit = TOPICS.find(tp => Object.values(tp.t).some(x => x.toLowerCase().includes(v.toLowerCase())) || (/промт|промпт|prompt/i.test(v) && tp.id === 'prompt') || (/ыбырай|ибрай|алтынсарин|altynsarin/i.test(v) && tp.id === 'ybyrai') || (/present simple/i.test(v) && tp.id === 'present'));
    if (hit) { mat = { kind: 'demo', id: hit.id }; Store.set('lastDemo', hit.id); saveMat(); render(); toast(t('topicSet')); return; }
    if (!aiOn()) { $('#sMsg', el).textContent = t('demoOnly'); return; }
    const b = $('#fB', el); b.disabled = true; $('#sMsg', el).innerHTML = '<span class="spin"></span> ' + esc(t('finding'));
    try {
      let sources = [];
      if (AI.mode === 'server' && AI.search) {
        const r = await fetch('api/sources', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ topic: v, lang: L }) });
        const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { code: j.error }); sources = j.sources || [];
      } else {
        const p = Engine.sourcesPrompt(v, L);
        const txt = AI.mode === 'claude' ? await callSample({ system: p.system, prompt: p.prompt.replace('Use web search to find', 'From your knowledge, name') }) : '';
        sources = (Engine.parseJSON(txt).sources || []).slice(0, 5).map(s => ({ title: String(s.title || '').slice(0, 160), url: safeUrl(s.url), text: String(s.summary || '').slice(0, 420), web: false }));
      }
      mat = { kind: 'topic', topic: v, sources }; saveMat(); $('#sMsg', el).textContent = ''; toast(t('topicSet'));
    } catch (err) { $('#sMsg', el).textContent = ''; aiFail(err); }
    b.disabled = false; render();
  });
  const showPending = () => {
    $('#pv', el).hidden = !pending; if (!pending) return;
    $('#pvN', el).textContent = pending.name + ' · ' + t('parsed', { n: pending.chunks.length });
    $('#chunks', el).innerHTML = pending.chunks.slice(0, 80).map(c => '<li><span class="lab">' + esc(Parse.label(c.loc, L)) + '</span><span>' + esc(cut(c.text, 180)) + '</span></li>').join('');
  };
  const accept = (name, res) => { pending = { name, sig: name.length + ':' + res.chunks.length + ':' + res.chunks[0].text.slice(0, 40), chunks: res.chunks }; showPending(); };
  /* several files at once: each is read on its own, then the pieces go into one material (every piece remembers its file) */
  const MAX_FILES = 8, MAX_TOTAL = 900;
  let queue = [], seq = 0;
  const combine = () => {
    const ok = queue.filter(q => q.chunks); if (!ok.length) { pending = null; showPending(); return; }
    const per = Math.max(30, Math.floor(MAX_TOTAL / ok.length)); let n = 0, out = [];
    ok.forEach(q => q.chunks.slice(0, per).forEach(c => { out.push({ id: 'c' + (++n), loc: ok.length > 1 ? Object.assign({}, c.loc, { f: cut(q.name, 28) }) : c.loc, text: c.text }); }));
    const name = ok.length === 1 ? ok[0].name : cut(ok[0].name, 24) + ' +' + (ok.length - 1);
    pending = { name, sig: ok.map(q => q.name.length + ':' + q.chunks.length).join('|') + ':' + out[0].text.slice(0, 40), chunks: out }; showPending();
    $('#pvN', el).textContent = name + ' · ' + t('fqTotal', { n: out.length, f: ok.length });
  };
  const renderQ = () => {
    $('#fq', el).innerHTML = queue.map(q => '<li class="' + (q.err ? 'bad' : q.chunks ? 'ok' : '') + '"><span class="fn"></span><small>' + (q.err ? esc(q.err) : q.chunks ? esc(t('parsed', { n: q.chunks.length })) : '<span class="spin"></span> ' + esc(q.note || t('parsing'))) + '</small><button type="button" class="x" data-fx="' + q.id + '" aria-label="' + esc(t('fqRm')) + '" title="' + esc(t('fqRm')) + '"><svg aria-hidden="true"><use href="#ix"/></svg></button></li>').join('');
    $$('#fq li', el).forEach((li, i) => { $('.fn', li).textContent = queue[i].name; });
  };
  const parseErrText = err => err.code === 'big' ? t('parseBig') : err.code === 'empty' ? (err.scan ? t('parseScan') : t('parseEmpty')) : err.code === 'pwd' ? t('parsePwd') : err.code === 'ocr_off' ? t('parseOcrOff') : err.code === 'ocr_fail' ? t('parseOcrFail') : err.code === 'rate' ? t('parseTooMany') : t('parseErr');
  const ocrImage = async dataUrl => {
    const r = await fetch('api/ocr', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: dataUrl }) });
    if (r.status === 429) throw Object.assign(new Error('rate'), { code: 'rate' });
    if (!r.ok) throw Object.assign(new Error('ocr'), { code: r.status === 503 ? 'ocr_off' : 'ocr_fail' });
    return String((await r.json()).text || '');
  };
  const addFiles = async list => {
    const files = Array.from(list || []); if (!files.length) return;
    const room = MAX_FILES - queue.length; const m = $('#pMsg', el); m.textContent = files.length > room ? t('fqMax', { n: MAX_FILES }) : '';
    const items = files.slice(0, Math.max(0, room)).map(f => ({ id: 'q' + (++seq), name: f.name, f }));
    queue.push(...items); renderQ();
    for (const q of items) {
      if (!el.isConnected) return;
      try {
        const r = await Parse.file(q.f, { ocr: AI.mode === 'server' ? ocrImage : null, progress: pr => { q.note = t('fqOcr', { i: pr.i, n: pr.n }); renderQ(); } });
        q.chunks = r.chunks; q.f = null; q.note = '';
        if (r.ocr) { const n = $('#ocrNote', el); n.textContent = t('ocrNote', { n: Parse.OCR_PAGES }); n.hidden = false; }
      } catch (err) { q.err = parseErrText(err); q.f = null; }
      renderQ(); combine();
    }
  };
  $('#fq', el).addEventListener('click', e => { const x = e.target.closest('[data-fx]'); if (!x) return; queue = queue.filter(q => q.id !== x.dataset.fx); renderQ(); combine(); });
  $('#file', el).addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  const drop = $('#drop', el);
  ['dragenter', 'dragover'].forEach(k => drop.addEventListener(k, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(k => drop.addEventListener(k, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
  $('#useP', el).addEventListener('click', () => { if (!pending) return; addOrSelectOwnMat({ name: pending.name, sig: pending.sig, chunks: pending.chunks }); queue = []; renderQ(); pending = null; showPending(); $('#ocrNote', el).hidden = true; $('#pMsg', el).textContent = ''; render(); toast(t('ownSet')); });
  $('#useT', el).addEventListener('click', () => { const v = $('#paste', el).value.trim(); if (v.length < 60) { toast(t('parseEmpty')); return; } try { const r = Parse.text(v); accept(t('pasteT'), r); addOrSelectOwnMat({ name: cut(v.split('\n')[0], 40), sig: pending.sig, chunks: r.chunks }); render(); toast(t('ownSet')); } catch (err) { toast(t('parseErr')); } });
  $('#demoN', el).addEventListener('click', () => { const tp = demoTopic(); $('#paste', el).value = t('notesT') + ': ' + tx(tp.t) + '\n\n' + tp.src.map(s => tx(s.f)).join('\n\n'); });
  render();
}

const MODE_GROUPS = [
  { n: 1, ids: ['socratic', 'case', 'peer'], t: { kk: 'Түсін', ru: 'Понять', en: 'Understand' }, d: { kk: 'Тақырыпты өз сөзіңмен, сұрақтар арқылы түсін.', ru: 'Разберите тему своими словами, через вопросы.', en: 'Make sense of the topic through questions and discussion.' } },
  { n: 2, ids: ['flash', 'feynman'], t: { kk: 'Жатта', ru: 'Запомнить', en: 'Remember' }, d: { kk: 'Білгеніңді ұмытпау үшін қайталап, өз сөзіңмен айт.', ru: 'Закрепите знания: повторение и пересказ.', en: 'Lock it in with spaced repetition and retelling.' } },
  { n: 3, ids: ['diag', 'quiz', 'game'], t: { kk: 'Тексер', ru: 'Проверить', en: 'Test yourself' }, d: { kk: 'Деңгейіңді біл, тест тапсыр немесе ойнап жат.', ru: 'Узнайте уровень, пройдите тест или поиграйте.', en: 'Find your level, take a quiz or learn by playing.' } }
];
function modeCard(id, i) {
  const m = MODES[id]; if (!m) return '';
  return '<article class="card mc rv" style="--i:' + (i + 2) + '"><div class="mt"><span class="ic">' + icon(m.ic) + '</span><button type="button" class="ib" data-info="' + id + '" aria-label="' + esc(t('infoH') + ' — ' + tx(m.t)) + '"><span>i</span></button></div><h3>' + esc(tx(m.t)) + '</h3><p>' + esc(tx(m.d)) + '</p><div class="ft2"><a class="btn" href="#/mode/' + id + '">' + esc(t('start')) + icon('ir') + '</a></div></article>';
}
function pageModes(el) {
  const adv = advice(), top = adv[0], rest = adv.slice(1);
  const hero = '<section class="md-hero rv" style="--i:1" aria-labelledby="mdH"><div class="md-hx"><span class="md-eye">' + icon('lg-icon') + esc(tx({ kk: 'Ai-Dos таңдасы', ru: 'Выбор Ai-Dos', en: 'Ai-Dos picks' })) + '</span>' +
    '<h2 id="mdH">' + esc(top.txt) + '</h2><p>' + esc(tx({ kk: 'Қайсысын таңдарыңды білмесең, осыдан баста. Келесі қадамды өзім ұсынамын.', ru: 'Не знаете, с чего начать? Начните отсюда: следующий шаг подскажу сам.', en: 'Not sure where to begin? Start here: I suggest the next step.' })) + '</p></div>' +
    '<a class="btn big glowbtn" href="' + top.href + '"' + (top.cnt ? ' data-setcnt="' + top.cnt[0] + ':' + top.cnt[1] + '"' : '') + '>' + esc(tx({ kk: 'Осыдан бастау', ru: 'Начать отсюда', en: 'Start here' })) + icon('ir') + '</a></section>' +
    (rest.length ? '<details class="md-more rv" style="--i:1"><summary>' + esc(tx({ kk: 'Басқа кеңестер', ru: 'Другие советы', en: 'More tips' })) + ' (' + rest.length + ')</summary>' + adviceHTML(rest) + '</details>' : '');
  let k = 0;
  const groups = MODE_GROUPS.map(g => '<section class="md-grp" aria-labelledby="mg' + g.n + '"><div class="md-gh rv"><span class="md-n">' + g.n + '</span><div><h2 id="mg' + g.n + '">' + esc(tx(g.t)) + '</h2><p>' + esc(tx(g.d)) + '</p></div></div><div class="cards">' + g.ids.filter(id => MODES[id]).map(id => modeCard(id, k++)).join('') + '</div></section>').join('');
  const pm = MODES.progress, prog_ = pm ? '<a class="md-prog rv" href="#/progress">' + icon(pm.ic) + '<span><b>' + esc(tx(pm.t)) + '</b>' + esc(tx(pm.d)) + '</span>' + icon('ir') + '</a>' : '';
  el.innerHTML = '<div class="wrap"><div class="ph rv">' + sh(t('modesT'), 0, 'h1') + '<p class="lead">' + esc(t('modesP')) + '</p></div>' +
    '<div class="actbar rv" style="--i:1;margin:0 0 1.4rem"><b>' + esc(t('active')) + ':</b><span class="v">' + esc(matLabel()) + '</span><span class="aist"></span><a class="btn" href="#/material">' + esc(t('changeMat')) + '</a></div>' +
    hero + groups + prog_ + '</div>';
  setAIStatus();
}

/* ===== v2.9: full screen for the mode pages (native Fullscreen API; an overlay where it is not available, e.g. iPhone) ===== */
const FS_T = { on: { kk: 'Толық экран', ru: 'Полный экран', en: 'Full screen' }, off: { kk: 'Толық экраннан шығу', ru: 'Выйти из полного экрана', en: 'Exit full screen' } };
const FS_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FS = { el: null, native: false };
const fsNative = () => document.fullscreenElement || document.webkitFullscreenElement;
function fsPaint() {
  $$('.fsb').forEach(b => { const on = !!FS.el, lab = tx(on ? FS_T.off : FS_T.on); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', lab); b.title = lab; });
}
function fsClean() { if (FS.el) FS.el.classList.remove('fs-on', 'fs-ps'); document.body.classList.remove('fs-lock'); FS.el = null; FS.native = false; fsPaint(); }
async function fsEnter(el) {
  FS.el = el; FS.native = false; el.classList.add('fs-on');
  const rq = el.requestFullscreen || el.webkitRequestFullscreen;
  if (rq) { try { await rq.call(el); FS.native = true; } catch (e) {} }
  if (!FS.native) { el.classList.add('fs-ps'); document.body.classList.add('fs-lock'); }
  fsPaint(); window.scrollTo(0, 0);
}
function fsExit() { if (!FS.el) return; const n = FS.native && fsNative(); fsClean(); if (n) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} } }
const fsToggle = el => { if (FS.el) fsExit(); else if (el) fsEnter(el); };
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { if (FS.el && FS.native && !fsNative()) fsClean(); }));
window.addEventListener('hashchange', fsExit);

function pageMode(el, r) {
  const id = r.id, m = MODES[id];
  el.innerHTML = '<div class="wrap"><div class="ph rv"><div class="xh"><span class="ic">' + icon(m.ic) + '</span><h1>' + esc(tx(m.t)) + '</h1><button type="button" class="ib fsb" data-fs aria-pressed="false" aria-label="' + esc(tx(FS_T.on)) + '" title="' + esc(tx(FS_T.on)) + '"><span>' + FS_ICON + '</span></button><button type="button" class="ib" data-info="' + id + '" aria-label="' + esc(t('infoH')) + '"><span>i</span></button></div>' +
    '<div class="xmeta"><span class="tag">' + esc(matLabel()) + '</span><span class="aist"></span><a href="#/material" class="note">' + esc(t('changeMat')) + '</a></div>' +
    '</div><div class="xbody rv" style="--i:1" id="xb"></div></div>';
  setAIStatus();
  const box = $('#xb', el);
  // start after the page is attached to the stage (navigate → swap runs synchronously right after this)
  Promise.resolve().then(() => ({ socratic: b => modeChat(b, 'socratic'), case: b => modeChat(b, 'case'), feynman: modeFeynman, diag: b => modeTest(b, 'diag'), quiz: b => modeTest(b, 'quiz'), game: modeGame, peer: modePeer, flash: modeFlash })[id](box));
}

/* ===================== MODES ===================== */
function msgEl(m, kind, fb) {
  const w = document.createElement('div'); w.className = 'msg ' + (m.who === 'ai' ? 'ai' : 'me');
  if (m.who === 'ai') { const a = document.createElement('span'); a.className = 'ta'; a.innerHTML = icon('lg-icon'); w.append(a); }
  const b = document.createElement('div'); b.className = 'bub'; const p = document.createElement('p'); p.textContent = m.text;
  if (m.who === 'ai') { const nm = document.createElement('b'); nm.className = 'who'; nm.textContent = 'Ai-Dos'; b.append(nm); }
  b.append(p);
  if (m.who === 'ai') {
    const f = document.createElement('div'); f.className = 'meta';
    const quiet = m.plain || m.scope === 'site' || m.scope === 'other';     // support answers about the site carry no "verified" tag
    const tags = quiet ? [] : [m.demo ? ['d', t('demoBadge')] : m.verified ? ['v', '✓ ' + t('verified')] : ['u', t('unverified')]]; if (m.notIn) tags.push(['n', t('notIn')]);
    tags.forEach(([c, s]) => { const e = document.createElement('span'); e.className = 'tag ' + c; e.textContent = s; f.append(e); });
    if (m.flagged && m.flagged.length) { const d = document.createElement('details'), s = document.createElement('summary'); s.textContent = '⚠ ' + t('flagged') + ' (' + m.flagged.length + ')'; d.append(s); const u = document.createElement('ul'); u.className = 'fl'; m.flagged.forEach(x => { const li = document.createElement('li'); li.textContent = x; u.append(li); }); d.append(u); f.append(d); }
    const r = refsEl(m.refs); if (r) f.append(r); b.append(f);
    if (fb && !m.demo) { const row = fbRow('tutor', kind); if (row) b.append(row); }
  }
  w.append(b); return w;
}
function demoRefs(tp, cs) {
  if (!cs || !cs.length) return [];
  if (mat.kind === 'own' && !aiOn()) { const out = []; cs.forEach(c => { const j = (mat.chunks || []).findIndex(x => tp.fc[c].re.test(x.text.toLowerCase())); if (j >= 0) out.push({ ref: mat.chunks[j].id }); }); return out; }
  return [...new Set(cs.flatMap(c => tp.fc[c].src))].map(id => ({ ref: id }));
}

function modeChat(box, kind) {
  const tp = demoTopic(), S = { msgs: [], step: 0, busy: false, done: false, answered: false, caseText: '', caseDemo: false, caseIdx: Math.floor(Math.random() * tp.cases.length) };
  box.innerHTML = (kind === 'case' ? '<div class="case frame"><div class="case-h"><b>' + esc(t('caseLbl')) + '</b><span class="tag d" id="cDemo" hidden>' + esc(t('demoBadge')) + '</span></div><p id="caseTxt"></p></div>' : '') +
    '<div class="chat" id="chat" aria-live="polite"></div><form class="comp" id="comp"><label class="sr" for="msg">' + esc(t(kind === 'case' ? 'casePh' : 'msgPh')) + '</label><textarea id="msg" rows="1" placeholder="' + esc(t(kind === 'case' ? 'casePh' : 'msgPh')) + '"></textarea><button class="btn" id="sendB">' + esc(t('send')) + '</button></form>' +
    '<div class="sact"><button type="button" class="btn2" id="finB"></button>' + (kind === 'case' ? '<button type="button" class="btn3" id="ncB">' + esc(t('newCase')) + '</button>' : '') + '</div>';
  const chat = $('#chat', box), ta = $('#msg', box);
  const busy = () => { $('#sendB', box).disabled = S.busy; ta.disabled = S.busy; const f = $('#finB', box); f.textContent = S.done ? t('finished') : t('finish'); f.disabled = S.done || S.busy; const n = $('#ncB', box); if (n) n.disabled = S.busy; };
  const draw = () => { chat.textContent = ''; S.msgs.forEach((m, i) => chat.append(msgEl(m, kind, i === S.msgs.length - 1))); const l = chat.lastElementChild; if (l && S.msgs.length > 1) l.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); };
  const demoTurn = () => kind === 'case' ? { text: tx(CASEQ[Math.min(S.step++, CASEQ.length - 1)]), refs: [], demo: true }
    : (s => ({ text: tx(s.q), refs: demoRefs(tp, s.c), demo: true }))(tp.soc[Math.min(S.step++, tp.soc.length - 1)]);
  async function tutor(opening) {
    S.busy = true; busy(); const chk = checker(chat); let m = null;
    if (aiOn()) { try { m = await aiRun('tutor', { mode: kind, lang: L, material: matPayload(), msgs: S.msgs, caseText: S.caseText, opening }, chk); } catch (e) { aiFail(e); m = null; } }
    if (!box.isConnected) return;
    if (!m) { await chk.demo(); m = demoTurn(); await chk.done('demo'); } else await chk.done(m.verified ? 'ok' : 'plain');
    if (!box.isConnected) return;
    S.msgs.push(Object.assign({ who: 'ai' }, m)); S.busy = false; draw(); busy();
  }
  async function newCase() {
    if (S.busy) return; S.msgs = []; S.step = 0; S.answered = false; S.done = false; S.caseText = ''; S.caseDemo = false; draw();
    const ct = $('#caseTxt', box); ct.innerHTML = '<span class="spin"></span> ' + esc(t('loading')); S.busy = true; busy();
    if (aiOn()) { try { const r = await aiRun('caseGen', { lang: L, material: matPayload() }, null); S.caseText = r.case; } catch (e) { aiFail(e); } }
    if (!box.isConnected) return;
    if (!S.caseText) { S.caseText = tx(tp.cases[S.caseIdx++ % tp.cases.length]); S.caseDemo = true; }
    ct.textContent = S.caseText; $('#cDemo', box).hidden = !S.caseDemo; S.busy = false; busy(); ta.focus();
  }
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#comp', box).requestSubmit(); } });
  $('#comp', box).addEventListener('submit', e => { e.preventDefault(); const v = ta.value.trim(); if (!v || S.busy) return; ta.value = ''; ta.style.height = 'auto'; S.msgs.push({ who: 'me', text: v }); S.answered = true; draw(); tutor(false); });
  $('#finB', box).addEventListener('click', () => { if (!S.answered) { toast(t('needAnswer')); return; } S.done = true; completeDay(kind); busy(); showSession(box, { kind, n: S.msgs.filter(m => m.who === 'me').length, c: 0 }); });
  if (kind === 'case') { $('#ncB', box).addEventListener('click', newCase); newCase(); } else { busy(); tutor(true); }
}

/* ----- Diagnostic & Quiz share one question pool ----- */
function demoPool(tp) { return tp.pool.map(p => ({ q: tx(p.q), options: Array.isArray(p.o) ? p.o : tx(p.o), answer: p.a, sid: p.s, sub: tx(tp.subs[p.s]), level: p.l, why: tx(p.w), ref: p.r, demo: true })); }
async function loadGen(task, box, payloadExtra) {
  const tp = demoTopic();
  if (!aiOn()) return { demo: true, data: null, tp };
  const key = 'gen:' + matKey() + ':' + task + ':' + L, c = Store.get(key, null);
  if (c) return { demo: false, data: c, tp };
  const chk = checker(box);
  try { const r = await aiRun(task, Object.assign({ lang: L, material: matPayload() }, payloadExtra || {}), chk); await chk.done(r.verified ? 'ok' : 'plain'); chk.remove(); Store.set(key, r); return { demo: false, data: r, tp }; }
  catch (e) { chk.remove(); aiFail(e); return { demo: true, data: null, tp }; }
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function optsHTML(q) { return '<div class="opts">' + q.options.map((o, i) => '<button type="button" class="opt" data-o="' + i + '"><span class="k">' + String.fromCharCode(65 + i) + '</span><span>' + esc(o) + '</span></button>').join('') + '</div>'; }

function modeTest(box, kind) {
  const isDiag = kind === 'diag';
  const maxN = () => aiOn() ? 20 : demoTopic().pool.length;       // ready topics hold 9 questions; with the AI server up to 20
  let N = cntClamp(cntGet(kind, recCount(kind)), maxN()), hinted = false;
  let pool = [], qs = [], answers = [], i = 0, lvl = 2, used = new Set();
  const intro = () => {
    N = cntClamp(cntGet(kind, recCount(kind)), maxN());
    box.innerHTML = '<div class="card frame"><div id="cb"></div><p class="lead" style="margin:0 0 1rem"></p><div class="row"><button type="button" class="btn big" id="go">' + esc(t('start')) + icon('ir') + '</button>' + (aiOn() ? '<button type="button" class="btn3" id="regen">' + esc(t('newQs')) + '</button>' : '') + '</div></div>';
    const drawCnt = () => { $('#cb', box).innerHTML = cntBar(kind, N, maxN(), recCount(kind)); $('.lead', box).textContent = isDiag ? t('dIntro', { n: N }) : t('qIntro', { n: N }); };
    $('#cb', box).onclick = e => { const b = e.target.closest('[data-n]'); if (!b || b.disabled) return; N = +b.dataset.n; cntSet(kind, N); drawCnt(); };
    drawCnt(); $('#go', box).onclick = start;
    const rg = $('#regen', box); if (rg) rg.onclick = () => { Store.set('gen:' + matKey() + ':pool:' + L, null); toast(t('loading')); start(); };
  };
  async function start() {
    box.innerHTML = '<div id="ld"></div>';
    const g = await growGen('pool', 'questions', isDiag ? N + 2 : N, $('#ld', box), 8); if (!box.isConnected) return;
    pool = g.demo ? demoPool(g.tp) : g.items.map(q => Object.assign({}, q));
    if (pool.length < 3) pool = demoPool(g.tp);
    answers = []; i = 0; lvl = 2; used = new Set();
    qs = isDiag ? [] : (() => { const sh = shuffle(pool), bySub = {}, out = []; sh.forEach(q => { (bySub[q.sid || q.sub] = bySub[q.sid || q.sub] || []).push(q); }); const groups = Object.values(bySub); for (let r = 0; out.length < Math.min(N, sh.length); r++) groups.forEach(gq => { if (gq[r] && out.length < N) out.push(gq[r]); }); return out; })();
    ask();
  }
  const pickDiag = () => { for (const d of [0, 1, -1, 2, -2]) { const c = pool.filter((q, k) => !used.has(k) && q.level === lvl + d); if (c.length) { const q = c[Math.floor(Math.random() * c.length)]; used.add(pool.indexOf(q)); return q; } } return null; };
  function ask() {
    const q = isDiag ? pickDiag() : qs[i]; const total = isDiag ? Math.min(N, pool.length) : qs.length; hinted = false;
    if (!q || i >= total) return result();
    const dots = isDiag ? '<span class="lvl" title="' + esc(t('dLevel')) + '">' + esc(t('dLevel')) + ': ' + [1, 2, 3].map(k => '<i class="' + (k <= q.level ? 'on' : '') + '"></i>').join('') + '</span>' : '';
    box.innerHTML = '<div class="card qbox"><div class="qtop"><span>' + esc(isDiag ? t('dQ', { i: i + 1, n: total }) : (i + 1) + ' / ' + total) + '</span><span class="pbar"><i style="width:' + (i / total * 100) + '%"></i></span>' + dots + '</div><p class="qq"></p>' + (q.hint ? '<button type="button" class="hintb" id="hb">💡 ' + esc(t('hintBtn')) + '</button><p class="hintt" id="ht" hidden></p>' : '') + optsHTML(q) + '<div id="fb"></div></div>';
    $('.qq', box).textContent = q.q;
    const hb = $('#hb', box); if (hb) hb.onclick = () => { const h = $('#ht', box); h.textContent = q.hint; h.hidden = false; hb.disabled = true; hinted = true; };
    $$('.opt', box).forEach(b => b.onclick = () => answer(q, +b.dataset.o));
    $('.opt', box).focus();
  }
  function answer(q, k) {
    const ok = k === q.answer; answers.push({ q, k, ok, level: q.level, hinted }); const was = lvl;
    $$('.opt', box).forEach(b => { b.disabled = true; const o = +b.dataset.o; if (o === q.answer) b.classList.add('right'); else if (o === k) b.classList.add('bad'); });
    addSub(q, ok); if (!ok) addMistake(q, k, kind);
    const fb = $('#fb', box); fb.innerHTML = '<div class="fbk"><p><b class="' + (ok ? 'ok' : 'no') + '">' + esc(ok ? t('correct') : t('wrong')) + '</b> ' + (ok ? '' : esc(t('rightIs')) + ' <b>' + esc(q.options[q.answer]) + '</b>') + '</p><p class="note" style="margin-top:.3rem"></p><div class="meta"></div></div><div class="sact"><button type="button" class="btn" id="nx">' + esc(t('next')) + icon('ir') + '</button></div>';
    $('.fbk .note', fb).textContent = q.why || ''; const r = refsEl([q.ref]); if (r) $('.fbk .meta', fb).append(r);
    // why my choice was tempting but wrong; a hint note; what happens to the next question (diagnostic)
    const after = (cls, parts) => { const p = document.createElement('p'); p.className = cls; parts.forEach(x => p.append(x)); $('.fbk .note', fb).after(p); return p; };
    if (isDiag) { lvl = ok ? Math.min(3, lvl + 1) : Math.max(1, lvl - 1); if (lvl !== was) after('note dnote', [document.createTextNode('→ ' + t(ok ? 'dUp' : 'dDown'))]); }
    if (ok && hinted) after('note', [document.createTextNode('💡 ' + t('hintOk'))]);
    if (!ok && q.wrongWhy && q.wrongWhy[k]) { const b = document.createElement('b'); b.textContent = t('whyNot') + ': '; after('wnote', [b, document.createTextNode(q.wrongWhy[k])]); }
    i++; $('#nx', box).onclick = ask; $('#nx', box).focus();
  }
  function result() {
    const c = answers.filter(a => a.ok).length, n = answers.length, subs = {};
    answers.forEach(a => { const k = a.q.sid || a.q.sub; const x = subs[k] = subs[k] || { name: a.q.sub, c: 0, t: 0 }; x.t++; if (a.ok) x.c++; });
    const list = Object.values(subs).sort((a, b) => a.c / a.t - b.c / b.t), weak = list.find(s => s.c / s.t < 0.67);
    const bars = '<div class="bars">' + list.map(s => { const p = Math.round(s.c / s.t * 100); return '<div class="bar ' + (p < 50 ? 'weak' : p < 80 ? 'mid' : '') + '"><span>' + esc(s.name) + '</span><span class="tr"><i data-w="' + p + '"></i></span><b>' + p + '%</b></div>'; }).join('') + '</div>';
    let head;
    if (isDiag) {
      const level = answers.length ? lvl : 1; prog.diag[contentKey()] = { level, date: Date.now() }; saveProg();
      head = '<div class="score"><div><p class="note">' + esc(t('dResLvl')) + '</p><p class="lvlb">' + esc(t('lv' + level)) + ' <span class="lvl">' + [1, 2, 3].map(k => '<i class="' + (k <= level ? 'on' : '') + '"></i>').join('') + '</span></p><p class="note">' + esc(t('qRes', { c, n })) + '</p></div></div>' +
        '<div><h3 style="font-size:1.05rem;margin-bottom:.4rem">' + esc(t('dPath')) + '</h3><div class="path">' + answers.map((a, k) => '<span class="pt ' + (a.ok ? '' : 'no') + '"><i style="height:' + (a.level * 1.3) + 'rem"></i>' + (k + 1) + '</span>').join('') + '</div></div>';
    } else head = '<div class="score"><span class="ring" style="--p:' + Math.round(c / Math.max(n, 1) * 100) + '"><span>' + c + '/' + n + '</span></span><div><h3>' + esc(t('qRes', { c, n })) + '</h3><p class="note">' + esc(weak ? t('qWeak', { s: weak.name }) : t('qAllGood')) + '</p></div></div>';
    const wrongs = prog.mistakes.filter(m => m.key === contentKey() && !m.carded && Date.now() - m.date < 3600000 && m.mode === kind);
    box.innerHTML = '<div class="card frame res">' + head + '<div><h3 style="font-size:1.05rem;margin-bottom:.6rem">' + esc(isDiag ? t('dResT') : t('qScale')) + '</h3>' + bars + '</div>' +
      '<div><h3 style="font-size:1.05rem;margin-bottom:.4rem">' + esc(t('dRec')) + '</h3><p>' + esc(weak ? t('recWeak', { s: weak.name }) : t('recGood')) + '</p><div class="sact"><a class="btn2" href="' + (weak ? '#/mode/flash' : '#/mode/socratic') + '">' + esc(tx(MODES[weak ? 'flash' : 'socratic'].t)) + icon('ir') + '</a>' +
      (wrongs.length ? '<button type="button" class="btn2" id="toC">' + esc(t('qToCards')) + ' (' + wrongs.length + ')</button>' : '') + '<button type="button" class="btn3" id="again">' + esc(t('again')) + '</button></div></div></div>';
    requestAnimationFrame(() => $$('.tr i', box).forEach(x => { x.style.width = x.dataset.w + '%'; }));
    const tc = $('#toC', box); if (tc) tc.onclick = () => { let k = 0; wrongs.forEach(m => { if (mistakeToCard(m)) k++; }); toast(t('qCarded', { n: k })); tc.disabled = true; };
    $('#again', box).onclick = intro;
    completeDay(kind); showSession(box, { kind, n, c, lv: isDiag ? (answers.length ? lvl : 1) : 0 });
  }
  intro();
}

/* ----- v2.8: Kazakh games (Run, Asyk, Langi) on the quiz questions ----- */
function modeGame(box) {
  const G = window.AIQAP_GAMES; let pool = null;
  const menu = () => G.menu(box, { lang: L, pick: go });
  async function go(id) {
    if (!pool) {
      box.innerHTML = '<div id="ld"></div>';
      const g = await growGen('pool', 'questions', 8, $('#ld', box), 8); if (!box.isConnected) return;
      let p = g.demo ? demoPool(g.tp) : g.items.map(q => Object.assign({}, q));
      if (p.length < 3) p = demoPool(g.tp);
      pool = p.filter(q => q && Array.isArray(q.options) && q.options.length >= 2);
    }
    const qs = shuffle(pool).slice(0, 8);
    G.play(box, { game: id, lang: L, qs, again: () => go(id), menu,
      onDone: res => {
        res.answers.forEach(a => { addSub(a.q, a.ok); if (!a.ok && a.k >= 0) addMistake(a.q, a.k, 'game'); });
        completeDay('game'); showSession(box, { kind: 'game', n: res.n, c: res.c, key: contentKey() + '|' + id });
      } });
  }
  menu();
}

/* ----- Peer Instruction ----- */
function modePeer(box) {
  const tp = demoTopic(); let q = null, demo = true, P = {};
  const steps = n => '<div class="psteps">' + ['pS1', 'pS2', 'pS3'].map((k, i) => '<span class="' + (i + 1 === n ? 'on' : i + 1 < n ? 'done' : '') + '">' + (i + 1 < n ? '✓ ' : (i + 1) + '. ') + esc(t(k)) + '</span>').join('') + '</div>';
  async function load() {
    box.innerHTML = '<div id="ld"></div>';
    const g = await loadGen('peerQ', $('#ld', box)); if (!box.isConnected) return;
    if (g.demo) { const p = g.tp.peer; q = { q: tx(p.q), options: tx(p.o), answer: p.a, why: tx(p.why), ref: p.r, ctr: p.ctr }; demo = true; } else { q = g.data; demo = false; }
    P = { choice1: -1, reason1: '', counter: '', choice2: -1, reason2: '' }; step1();
  }
  const pick = (cur, sel) => { $$('.opt', box).forEach(b => { b.setAttribute('aria-pressed', +b.dataset.o === sel); }); return sel; };
  function step1() {
    box.innerHTML = steps(1) + '<div class="card qbox"><p class="qq"></p>' + optsHTML(q) + '<label class="note" for="r1" style="display:block;margin:1rem 0 .4rem">' + esc(t('pReason')) + '</label><textarea class="field" id="r1" rows="3"></textarea><div class="sact"><button type="button" class="btn" id="s1">' + esc(t('pSend')) + '</button></div></div><div class="chat" id="pc"></div>';
    $('.qq', box).textContent = q.q;
    $$('.opt', box).forEach(b => b.onclick = () => { P.choice1 = pick(P.choice1, +b.dataset.o); });
    $('#s1', box).onclick = async () => {
      if (P.choice1 < 0) { toast(t('pickOne')); return; }
      P.reason1 = $('#r1', box).value.trim(); $('#s1', box).disabled = true; $$('.opt', box).forEach(b => { b.disabled = true; });
      const chat = $('#pc', box); chat.append(msgEl({ who: 'me', text: String.fromCharCode(65 + P.choice1) + ') ' + q.options[P.choice1] + (P.reason1 ? '\n' + P.reason1 : '') }));
      const chk = checker(chat); let m = null;
      if (!demo && aiOn()) { try { m = await aiRun('peerCounter', { lang: L, material: matPayload(), peer: Object.assign({ q: q.q, options: q.options, answer: q.answer }, P) }, chk); } catch (e) { aiFail(e); } }
      if (!box.isConnected) return;
      if (!m) { await chk.demo(); m = { text: tx((q.ctr || tp.peer.ctr)[P.choice1] || tp.peer.ctr[0]), refs: [], demo: true }; await chk.done('demo'); } else await chk.done(m.verified ? 'ok' : 'plain');
      chk.remove(); P.counter = m.text; chat.append(msgEl(Object.assign({ who: 'ai' }, m), 'peer', false)); step2(chat);
    };
  }
  function step2(chat) {
    $('.psteps', box).outerHTML = steps(2);
    const card = document.createElement('div'); card.className = 'card qbox'; card.style.marginTop = '1rem';
    card.innerHTML = '<p style="font-weight:600;margin-bottom:.8rem"></p>' + optsHTML(q) + '<label class="note" for="r2" style="display:block;margin:1rem 0 .4rem">' + esc(t('pReason')) + '</label><textarea class="field" id="r2" rows="3"></textarea><div class="sact"><button type="button" class="btn" id="s2">' + esc(t('pFinal')) + '</button></div>';
    $('p', card).textContent = t('pRe'); chat.after(card);
    P.choice2 = P.choice1; $$('.opt', card).forEach(b => { b.setAttribute('aria-pressed', +b.dataset.o === P.choice2); b.onclick = () => { P.choice2 = +b.dataset.o; $$('.opt', card).forEach(x => x.setAttribute('aria-pressed', +x.dataset.o === P.choice2)); }; });
    card.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    $('#s2', card).onclick = async () => {
      P.reason2 = $('#r2', card).value.trim(); $('#s2', card).disabled = true; $$('.opt', card).forEach(b => { b.disabled = true; });
      const ok = P.choice2 === q.answer, kept = P.choice2 === P.choice1;
      const chk = checker(card); let m = null;
      if (!demo && aiOn()) { try { m = await aiRun('peerFinal', { lang: L, material: matPayload(), peer: Object.assign({ q: q.q, options: q.options, answer: q.answer }, P) }, chk); } catch (e) { aiFail(e); } }
      if (!box.isConnected) return;
      if (!m) { await chk.demo(); m = { text: q.why, refs: [{ ref: q.ref }], demo: true }; await chk.done('demo'); } else await chk.done(m.verified ? 'ok' : 'plain');
      chk.remove();
      $$('.opt', card).forEach(b => { const o = +b.dataset.o; if (o === q.answer) b.classList.add('right'); else if (o === P.choice2) b.classList.add('bad'); });
      if (!ok) addMistake(q, P.choice2, 'peer');
      $('.psteps', box).outerHTML = steps(3);
      const res = document.createElement('div'); res.className = 'fbk'; res.innerHTML = '<p><b class="' + (ok ? 'ok' : 'no') + '"></b> · <span></span></p><div class="chat"></div><div class="sact"><button type="button" class="btn2" id="pn">' + esc(t('pNew')) + '</button></div>';
      $('b', res).textContent = ok ? t('pRight') : t('pWrongF'); $('p span', res).textContent = kept ? t('pKept') : t('pChanged');
      $('.chat', res).append(msgEl(Object.assign({ who: 'ai' }, m), 'peer', true)); card.append(res);
      $('#pn', res).onclick = () => { if (!demo) Store.set('gen:' + matKey() + ':peerQ:' + L, null); load(); };
      completeDay('peer'); showSession(card, { kind: 'peer', n: 1, c: ok ? 1 : 0 });
    };
  }
  load();
}

/* ----- Flashcards with spaced repetition ----- */
function modeFlash(box) {
  let deck = [], queue = [], cur = null, reviewed = 0, counted = false;
  const bar = document.createElement('div'), area = document.createElement('div'); box.append(bar, area);   // the number of cards, then the cards
  const maxN = () => aiOn() ? 20 : demoTopic().cards.length;
  let N = cntClamp(cntGet('flash', recCount('flash')), maxN());
  const drawBar = () => { N = cntClamp(N, maxN()); bar.innerHTML = cntBar('flash', N, maxN(), recCount('flash')); };
  bar.onclick = e => { const b = e.target.closest('[data-n]'); if (!b || b.disabled) return; N = +b.dataset.n; cntSet('flash', N); drawBar(); reviewed = 0; counted = false; load(); };
  const IV = { h: 60e3, m: 864e5, e: 4 * 864e5 };
  function nextDue() { const ds = deck.map(c => (prog.srs[c.id] || {}).due || 0).filter(d => d > Date.now()); return ds.length ? Math.min(...ds) : 0; }
  const fmt = ms => { const d = new Date(ms), now = new Date(); const sameDay = d.toDateString() === now.toDateString(); return (sameDay ? '' : d.toLocaleDateString(L === 'kk' ? 'kk-KZ' : L === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' }) + ', ') + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  async function load() {
    area.innerHTML = '<div id="ld"></div>';
    const g = await growGen('cards', 'cards', N, $('#ld', area), 10); if (!box.isConnected) return;
    const key = contentKey();
    const base = g.demo ? g.tp.cards.map((c, i) => ({ id: 'd:' + g.tp.id + ':' + i, f: tx(c.f), b: tx(c.b), ref: c.r })) : g.items.slice(0, N).map((c, i) => ({ id: 'g:' + matKey() + ':' + i, f: c.front, b: c.back, ref: c.ref }));
    deck = base.concat(prog.ucards.filter(u => u.key === key).map(u => ({ id: u.id, f: u.f, b: u.b, ref: u.ref, mine: true })));
    queue = deck.filter(c => !prog.srs[c.id] || prog.srs[c.id].due <= Date.now()); show();
  }
  function show() {
    cur = queue.shift();
    if (!cur) {
      const nd = nextDue();
      area.innerHTML = '<div class="card frame" style="text-align:center"><p class="qq">' + esc(reviewed ? t('fcDone', { n: reviewed }) : t('fcEmpty')) + '</p><p class="note">' + esc(t('fcDeck', { n: deck.length })) + (nd ? ' · ' + esc(t('fcNext', { t: fmt(nd) })) : '') + '</p><div class="sact" style="justify-content:center"><button type="button" class="btn2" id="all">' + esc(t('fcAll')) + '</button><a class="btn3" href="#/progress">' + esc(t('schedT')) + '</a></div></div>';
      $('#all', box).onclick = () => { queue = shuffle(deck); show(); };
      if (reviewed && !counted) { counted = true; completeDay('flash'); showSession(area, { kind: 'flash', n: reviewed, c: 0 }); }
      return;
    }
    area.innerHTML = '<div class="qtop"><span>' + esc(t('fcDue', { n: queue.length + 1 })) + '</span><span class="note">' + esc(t('fcFlip')) + '</span></div>' +
      '<div class="fcwrap"><button type="button" class="fcard" id="fc" aria-pressed="false"><span class="face fr"><span class="k">' + esc(cur.mine ? t('fcMine') : t('fcQ')) + '</span><span class="tx"></span></span><span class="face bk"><span class="k">' + esc(t('fcA')) + '</span><span class="tx"></span><span class="src"></span></span></button></div>' +
      '<div class="srs" id="srs" hidden><button type="button" class="btn3 h" data-r="h">' + esc(t('fcHard')) + '</button><button type="button" class="btn3 m" data-r="m">' + esc(t('fcMid')) + '</button><button type="button" class="btn3 e" data-r="e">' + esc(t('fcEasy')) + '</button></div>';
    $('.fr .tx', box).textContent = cur.f; $('.bk .tx', box).textContent = cur.b;
    const rr = resolveRef(cur.ref); if (rr) $('.bk .src', box).textContent = rr.lab + ' · ' + cut(rr.title, 50);
    const fc = $('#fc', box);
    const flip = () => { fc.classList.toggle('flip'); fc.setAttribute('aria-pressed', fc.classList.contains('flip')); $('#srs', box).hidden = false; };
    fc.onclick = flip; fc.focus();
    $$('#srs button', box).forEach(b => b.onclick = () => rate(b.dataset.r));
  }
  function rate(r) {
    const s = prog.srs[cur.id] || { iv: 0 };
    s.iv = r === 'h' ? IV.h : r === 'm' ? IV.m : Math.max(IV.e, s.iv >= IV.e ? s.iv * 2 : IV.e);
    s.due = Date.now() + s.iv; prog.srs[cur.id] = s; saveProg(); reviewed++;
    if (r === 'h') queue.push(cur);
    show();
  }
  drawBar(); load();
}

/* ----- Recall / Feynman (with microphone) ----- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let micOn = false, micKind = '', rec = null, micBase = '', dFin = '';
function setFT(v) { const ta = $('#ftext'); if (ta) ta.value = v; }
function wireDict() { try { DICT.onPartial(({ text }) => { if (micOn && micKind === 'd') setFT(micBase + dFin + text); }); DICT.onFinal(({ text }) => { if (micOn && micKind === 'd') { dFin += text + ' '; setFT(micBase + dFin); } }); DICT.onState(({ state }) => { if (state !== 'listening' && micKind === 'd' && micOn) { micOn = false; renderMic(); } }); } catch (e) {} renderMic(); }
function renderMic() { const b = $('#micB'); if (!b) return; const ok = !!DICT || !!SR; b.hidden = !ok; $('#micNote').textContent = ok ? '' : t('micNA'); $('span', b).textContent = micOn ? t('micStop') : t('mic'); b.classList.toggle('rec', micOn); b.setAttribute('aria-pressed', micOn); }
function stopMic() { if (!micOn) return; micOn = false; try { if (micKind === 'd' && DICT) DICT.stop().catch(() => {}); else if (rec) rec.stop(); } catch (e) {} renderMic(); }
function toggleMic() {
  if (micOn) { stopMic(); return; }
  const ta = $('#ftext'); micBase = ta && ta.value.trim() ? ta.value.trimEnd() + ' ' : ''; dFin = '';
  if (DICT) { let p; try { p = DICT.start(); } catch (e) { p = Promise.reject(e); } micOn = true; micKind = 'd'; renderMic(); Promise.resolve(p).catch(e => { micOn = false; if (e && e.code === 'not_granted') DICT = null; renderMic(); if (!SR) toast(t('micNA')); }); return; }
  if (SR) { try { rec = new SR(); rec.lang = { kk: 'kk-KZ', ru: 'ru-RU', en: 'en-US' }[L]; rec.interimResults = true; rec.continuous = true;
    rec.onresult = e => { let f = '', i = ''; for (let k = 0; k < e.results.length; k++) { const r = e.results[k]; if (r.isFinal) f += r[0].transcript + ' '; else i += r[0].transcript; } setFT(micBase + f + i); };
    rec.onerror = () => { micOn = false; renderMic(); toast(t('micNA')); }; rec.onend = () => { micOn = false; renderMic(); }; rec.start(); micOn = true; micKind = 'w'; renderMic(); } catch (e) { micOn = false; toast(t('micNA')); } return; }
  toast(t('micNA'));
}
function modeFeynman(box) {
  const tp = demoTopic(), pre = !aiOn() || mat.kind === 'demo';
  const F = { asp: pre ? tp.asp[0].id : null, cust: '', text: '', res: null };
  const aspName = () => F.cust.trim() || (F.asp ? tx(tp.asp.find(a => a.id === F.asp).t) : t('fGeneral'));
  function form() {
    box.innerHTML = '<h3 style="margin:.4rem 0 .7rem">' + esc(t('fStep1')) + '</h3>' + (pre ? '<div class="chips" style="margin-bottom:.7rem">' + tp.asp.map(a => '<button type="button" class="chip" data-asp="' + a.id + '" aria-pressed="' + (F.asp === a.id && !F.cust.trim()) + '">' + esc(tx(a.t)) + '</button>').join('') + '</div>' : '') +
      '<label class="sr" for="fcust">' + esc(t('fCustomPh')) + '</label><input class="field" id="fcust" type="text" placeholder="' + esc(t('fCustomPh')) + '">' +
      '<h3 style="margin:1.4rem 0 .6rem">' + esc(t('fStep2')) + '</h3><p class="hn">' + icon('ie') + esc(t('fHide')) + '</p><label class="sr" for="ftext">' + esc(t('fPh')) + '</label><textarea class="field" id="ftext" rows="7" placeholder="' + esc(t('fPh')) + '"></textarea>' +
      '<div class="row" style="margin-top:.7rem"><button type="button" class="btn2 mic" id="micB" hidden>' + icon('i7') + '<span></span></button><span class="note" id="micNote" style="flex:1 1 12rem"></span><button type="button" class="btn" id="fChk">' + esc(t('check')) + '</button></div><div id="fst"></div>';
    $('#fcust', box).value = F.cust; $('#ftext', box).value = F.text;
    $$('[data-asp]', box).forEach(c => c.onclick = () => { F.asp = c.dataset.asp; F.cust = ''; $('#fcust', box).value = ''; $$('[data-asp]', box).forEach(x => x.setAttribute('aria-pressed', x === c)); });
    $('#fcust', box).oninput = e => { F.cust = e.target.value; $$('[data-asp]', box).forEach(x => x.setAttribute('aria-pressed', !F.cust.trim() && x.dataset.asp === F.asp)); };
    $('#ftext', box).oninput = e => { F.text = e.target.value; };
    $('#micB', box).onclick = toggleMic; $('#fChk', box).onclick = check; renderMic();
  }
  function demoFeyn(txt) {
    const low = txt.toLowerCase(), a = F.cust.trim() ? null : tp.asp.find(x => x.id === F.asp), cs = a ? a.c : Object.keys(tp.fc), good = [], miss = [];
    cs.forEach(c => (tp.fc[c].re.test(low) ? good : miss).push(c));
    const wrong = (tp.wrongs || []).filter(w => w.re.test(low) && !(w.no && w.no.test(low))).map(w => ({ text: tx(w.t), refs: w.c ? demoRefs(tp, [w.c]) : [] }));
    const imp = [];
    if (txt.split(/\s+/).length < 25) imp.push(tx(FT.short)); if (!CAUSE.test(low)) imp.push(tx(FT.cause));
    if (miss.length) { const x = tx(tp.fc[miss[0]].t); imp.push(tx(FT.add).replace('{x}', x.charAt(0).toLowerCase() + x.slice(1))); }
    if (!imp.length) imp.push(tx(FT.great));
    const mp = c => ({ text: tx(tp.fc[c].t), refs: demoRefs(tp, [c]) });
    return { demo: true, good: good.map(mp), miss: miss.map(mp), wrong, imp, q: tx(tp.fq) };
  }
  async function check() {
    const txt = ($('#ftext', box).value || '').trim(); if (txt.split(/\s+/).filter(Boolean).length < 4) { toast(t('fEmpty')); return; }
    stopMic(); F.text = txt; $('#fChk', box).disabled = true;
    const chk = checker($('#fst', box)); let r = null;
    if (aiOn()) { try { r = await aiRun('feynman', { lang: L, material: matPayload(), aspect: aspName(), text: txt }, chk); } catch (e) { aiFail(e); r = null; } }
    if (!box.isConnected) return;
    if (!r) { await chk.demo(); r = demoFeyn(txt); await chk.done('demo'); } else await chk.done(r.verified ? 'ok' : 'plain');
    F.res = r; completeDay('feynman'); result(); showSession(box, { kind: 'feynman', n: 1, c: (r.good || []).length });
  }
  const items = arr => arr.length ? '<ul>' + arr.map(i => '<li>' + esc(i.text) + refChips(i.refs) + '</li>').join('') + '</ul>' : '<ul><li>' + esc(t('fNone')) + '</li></ul>';
  function result() {
    const r = F.res, tag = r.demo ? '<span class="tag d">' + esc(t('demoBadge')) + '</span>' : r.verified ? '<span class="tag v">✓ ' + esc(t('verified')) + '</span>' : '<span class="tag u">' + esc(t('unverified')) + '</span>';
    box.innerHTML = '<h3 style="margin:.4rem 0 .5rem">' + esc(aspName()) + '</h3><div class="meta" style="margin:0 0 .8rem">' + tag + '</div><details class="fb"><summary>' + esc(t('fYour')) + '</summary><p style="white-space:pre-wrap;margin-top:.4rem" id="yt"></p></details>' +
      '<div class="fres"><div class="fb g"><h4>✓ ' + esc(t('fGood')) + '</h4>' + items(r.good) + '</div><div class="fb m"><h4>' + esc(t('fMiss')) + '</h4>' + items(r.miss) + '</div>' + (r.wrong && r.wrong.length ? '<div class="fb w"><h4>' + esc(t('fWrong')) + '</h4>' + items(r.wrong) + '</div>' : '') +
      '<div class="fb"><h4>' + esc(t('fImp')) + '</h4><ul>' + r.imp.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' + (r.q ? '<div class="fb"><h4>' + esc(t('fNext')) + '</h4><p style="font-weight:600" id="fq"></p></div>' : '') +
      (r.flagged && r.flagged.length ? '<div class="fb w"><h4>⚠ ' + esc(t('flagged')) + '</h4><ul>' + r.flagged.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') + '</div><div class="meta" id="fr"></div>' +
      '<div class="sact"><button type="button" class="btn2" id="fa">' + esc(t('fAgain')) + '</button><button type="button" class="btn3" disabled>' + esc(t('finished')) + '</button></div>';
    $('#yt', box).textContent = F.text; const q = $('#fq', box); if (q) q.textContent = r.q;
    const all = [].concat(r.good, r.miss, r.wrong || []).flatMap(i => i.refs || []).concat(r.refs || []); const re = refsEl(all); if (re) $('#fr', box).append(re);
    $('#fa', box).onclick = () => { F.res = null; form(); };
  }
  form();
}

/* ===================== AI-DOS: question counts, advice, points, ranks and rating ===================== */
const Score = { me: null };      // the signed-in user's score from the server: {xp (this scope), total, wxp, lvl, pct, left, hide, streak, dayXp}
async function refreshScore() {
  if (!Auth.server || !Auth.user) { Score.me = null; renderHeader(); return; }
  try { const r = await fetch('api/leaderboard?scope=week&me=1', { cache: 'no-store' }); if (r.ok) Score.me = (await r.json()).me; } catch (e) { /* offline */ }
  renderHeader();
}
const lvName = i => tx(Ranks.LEVELS[Math.max(0, Math.min(Ranks.LEVELS.length - 1, i | 0))].name);

/* --- profile frame: an ornament ring that gets richer with each rank (viewBox 100×100, the avatar fills the middle) --- */
function frameInner(i) {
  const F = Ranks.LEVELS[i].frame, TEAL = '#4FB3AA', DEEP = '#0B4F4C', GOLD = '#D9B26F', SIL = 'url(#gSil)', GLD = 'url(#gGold)';
  const ring = (r, stroke, w, extra) => '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '"' + (extra || '') + '/>';
  const motifs = (d, n, r, sc, cx, cy, o) => { o = o || {}; let out = ''; for (let k = 0; k < n; k++) out += '<path transform="rotate(' + (k * 360 / n + (o.off || 0)) + ' 50 50) translate(50 ' + (50 - r) + ') scale(' + sc + ') translate(' + (-cx) + ' ' + (-cy) + ')" d="' + d + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.stroke || 'none') + '" stroke-width="' + (o.sw || 1.4) + '" stroke-linecap="round" stroke-linejoin="round"/>'; return out; };
  if (F === 'felt') return ring(42, TEAL, 7) + ring(42, '#fff', 1.1, ' stroke-dasharray="2.4 3.2"') + ring(47, TEAL, 0.8, ' opacity=".6"');
  if (F === 'horn') return ring(40.5, TEAL, 3.6) + ring(47.2, GOLD, 0.9) + motifs(QM, 8, 44, 0.42, 20, 8.5, { stroke: DEEP, sw: 2.6 });
  if (F === 'camel') return ring(40.5, DEEP, 3) + ring(48.4, TEAL, 0.8) + motifs(TT, 10, 44.6, 0.3, 12, 12, { fill: GOLD }) + motifs('M-1.4 0a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0', 10, 44.6, 1, 0, 0, { fill: TEAL, off: 18 });
  if (F === 'silver') return ring(40, SIL, 4.4) + ring(47.4, SIL, 1.4) + motifs(QM, 6, 44, 0.4, 20, 8.5, { stroke: SIL, sw: 3.2 }) + motifs(TT, 6, 44, 0.25, 12, 12, { fill: TEAL, off: 30 });
  if (F === 'gold') return ring(40, GLD, 4.6) + ring(47.6, GLD, 1.3) + motifs(QM, 8, 44, 0.4, 20, 8.5, { stroke: GLD, sw: 3.2 }) + motifs(TT, 8, 44, 0.22, 12, 12, { fill: DEEP, off: 22.5 });
  /* shanyrak: gold ring + the crown of the yurt on top */
  const spokes = [0, 60, 120].map(a => '<path d="M0 -4.6V4.6" transform="rotate(' + a + ')" stroke="' + GLD + '" stroke-width="1.2" stroke-linecap="round"/>').join('');
  return ring(36.6, GLD, 0.8) + ring(40, GLD, 4.6) + ring(47.6, GLD, 1.3) + motifs(QM, 6, 44, 0.4, 20, 8.5, { stroke: GLD, sw: 3.2, off: 30 }) + motifs(TT, 6, 44, 0.22, 12, 12, { fill: DEEP, off: 60 }) +
    '<g transform="translate(50 6)"><circle r="6.4" fill="#FFF8EE" stroke="' + GLD + '" stroke-width="1.5"/><circle r="4.6" fill="none" stroke="' + GLD + '" stroke-width="1"/>' + spokes + '</g>';
}
const avInitial = u => esc((((u && u.name) || '?') + '').trim().charAt(0).toUpperCase() || '?');
function avHTML(u, lvl, size) {
  const a = AV[((u && u.av) | 0) % AV.length] || AV[0], i = Math.max(0, Math.min(Ranks.LEVELS.length - 1, lvl | 0));
  return '<span class="avf' + (size ? ' ' + size : '') + '" data-f="' + Ranks.LEVELS[i].frame + '"><svg class="fr" viewBox="0 0 100 100" aria-hidden="true">' + frameInner(i) + '</svg><span class="av" style="background:' + a[0] + ';color:' + a[1] + '">' + avInitial(u) + '</span></span>';
}

/* --- how many questions / cards: 5 · 10 · 15 · 20 (Ai-Dos marks the number it recommends) --- */
const COUNTS = [5, 10, 15, 20];
const cntGet = (kind, def) => { const c = Store.get('cnt', null) || {}; return COUNTS.includes(c[kind]) ? c[kind] : def; };
const cntSet = (kind, n) => { Store.set('cnt', Object.assign({}, Store.get('cnt', null) || {}, { [kind]: n })); };
const cntClamp = (n, max) => { const ok = COUNTS.filter(x => x <= max); return ok.length ? (ok.includes(n) ? n : ok[ok.length - 1]) : Math.max(3, max); };
function recCount(kind) {
  if (kind === 'diag') return 5;
  const e = prog.subs[contentKey()]; let c = 0, n = 0;
  if (e) for (const sid in e.s) { c += e.s[sid].c; n += e.s[sid].t; }
  const acc = n >= 6 ? c / n : null;      // how well this material has gone so far decides the size of the next session
  if (kind === 'flash') return acc !== null && acc < 0.6 ? 5 : acc !== null && acc >= 0.85 ? 15 : 10;
  return acc === null ? 5 : acc < 0.6 ? 5 : acc < 0.85 ? 10 : 15;
}
function cntBar(kind, cur, max, rec) {
  const ok = COUNTS.filter(x => x <= max); if (ok.length && rec > max) rec = ok[ok.length - 1];   // the star never sits on a button that is switched off
  return '<div class="cnt"><span class="cl">' + esc(t(kind === 'flash' ? 'cntFlash' : 'cntQ')) + '</span><div class="cb" role="radiogroup" aria-label="' + esc(t(kind === 'flash' ? 'cntFlash' : 'cntQ')) + '">' +
    COUNTS.map(n => '<button type="button" role="radio" data-n="' + n + '" aria-checked="' + (n === cur) + '"' + (n > max ? ' disabled' : '') + '>' + n + (n === rec ? '<i title="' + esc(t('cntRec')) + '">★</i>' : '') + '</button>').join('') +
    '</div><span class="note">' + (max < 20 ? esc(t('cntDemoMax', { n: max })) : '★ ' + esc(t('cntRec'))) + '</span></div>';
}
const normQ = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 60);
/* Make sure the saved set holds at least `need` items; missing ones are written in small parallel batches and appended
   (what already exists never changes, so progress on old cards stays valid). */
async function growGen(task, listKey, need, box, batch) {
  const tp = demoTopic();
  if (!aiOn()) return { demo: true, tp };
  const key = 'gen:' + matKey() + ':' + task + ':' + L, cached = Store.get(key, null);
  const have = cached && Array.isArray(cached[listKey]) ? cached[listKey] : [];
  if (have.length >= need) return { demo: false, items: have, data: cached, tp };
  const chk = checker(box);
  try {
    const missing = need - have.length, parts = Math.ceil(missing / batch), per = Math.ceil(missing / parts);
    const avoid = have.map(x => cut(x.q || x.front, 140)), subs = [...new Set(have.map(x => x.sub).filter(Boolean))].slice(0, 8);
    const jobs = Array.from({ length: parts }, (_, k) => aiRun(task, { lang: L, material: matPayload(), n: Math.min(per, missing - k * per), part: k + 1, parts, avoid, subs }, k === 0 ? chk : null));
    const res = await Promise.allSettled(jobs), got = res.filter(r => r.status === 'fulfilled').map(r => r.value);
    if (!got.length) throw res[0].reason;
    const seen = new Set(have.map(x => normQ(x.q || x.front))), add = [];
    got.forEach(r => (r[listKey] || []).forEach(x => { const k = normQ(x.q || x.front); if (!seen.has(k)) { seen.add(k); add.push(x); } }));
    const data = Object.assign({}, cached || {}, { [listKey]: have.concat(add), verified: got.every(r => r.verified) && (!cached || cached.verified !== false) });
    await chk.done(data.verified ? 'ok' : 'plain'); chk.remove();
    Store.set(key, data);
    return { demo: false, items: data[listKey], data, tp };
  } catch (e) { chk.remove(); aiFail(e); return { demo: true, tp }; }
}

/* --- Ai-Dos advice: simple rules over what the learner has done (no AI call, works in demo mode too) --- */
function advice() {
  const key = contentKey(), now = Date.now(), out = [];
  const e = prog.subs[key], rows = [];
  if (e) for (const sid in e.s) { const x = e.s[sid]; if (x.t >= 2) rows.push({ name: subName(key, sid, x), p: x.c / x.t }); }
  rows.sort((a, b) => a.p - b.p);
  const due = Object.values(prog.srs).filter(s => s.due <= now).length, mist = prog.mistakes.filter(m => m.key === key && !m.carded).length, c = calc();
  if (!prog.diag[key]) out.push({ txt: t('advDiag'), href: '#/mode/diag', cnt: ['diag', 5] });
  if (due) out.push({ txt: t('advDue', { n: due }), href: '#/mode/flash' });
  if (rows[0] && rows[0].p < 0.67) out.push({ txt: t('advWeak', { s: rows[0].name, n: recCount('flash') }), href: '#/mode/flash', cnt: ['flash', recCount('flash')] });
  if (mist) out.push({ txt: t('advMist', { n: mist }), href: '#/progress' });
  if (c.risk) out.push({ txt: t('advRisk'), href: '#/mode/quiz', cnt: ['quiz', 5] });
  if (!out.length) out.push({ txt: t('advGood', { n: recCount('quiz') }), href: '#/mode/quiz', cnt: ['quiz', recCount('quiz')] });
  return out.slice(0, 3);
}
const adviceHTML = list => '<ul class="adv">' + list.map(a => '<li><span>' + esc(a.txt) + '</span><a class="btn2" href="' + a.href + '"' + (a.cnt ? ' data-setcnt="' + a.cnt[0] + ':' + a.cnt[1] + '"' : '') + '>' + esc(t('advGo')) + icon('ir') + '</a></li>').join('') + '</ul>';

/* --- 👍 / 👎 on feedback: the votes are saved on the server (data/feedback.jsonl) --- */
function fbRow(kind, mode) {
  if (!Auth.server) return null;
  const d = document.createElement('div'); d.className = 'fbr';
  d.innerHTML = '<span>' + esc(t('fbQ')) + '</span><button type="button" data-r="1" aria-label="' + esc(t('fbUp')) + '">👍</button><button type="button" data-r="-1" aria-label="' + esc(t('fbDown')) + '">👎</button>';
  d.onclick = e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    fetch('api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, mode, lang: L, r: +b.dataset.r }) }).catch(() => {});
    d.innerHTML = '<span class="okk">✓ ' + esc(t('fbThanks')) + '</span>';
  };
  return d;
}

/* --- after a session: points, level, comparison with everybody and with the bots --- */
async function postSession(info) {
  if (!Auth.server) return null;                  // static copy of the site: no server, no points
  try {
    const r = await fetch('api/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ key: contentKey() }, info)) });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j.guest) { Score.me = Object.assign({}, Score.me || {}, { total: j.xp, wxp: j.wxp, lvl: j.level, pct: Ranks.levelOf(j.xp).pct, left: Ranks.levelOf(j.xp).left, streak: j.streak }); renderHeader(); }
    return j;
  } catch (e) { return null; }
}
const bonusText = b => b.id === 'streak' ? t('bStreak', { x: b.x }) : b.id === 'repeat' ? t('bRepeat', { x: b.x }) : b.id === 'firstDiag' ? t('bFirst', { p: b.pts }) : b.id === 'levelUp' ? t('bLevel', { p: b.pts }) : b.id === 'dayCap' ? t('bCap', { n: b.pts }) : '';
const tile = (label, big, sub) => '<div class="tl"><small>' + esc(label) + '</small><b>' + esc(big) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
function cmpHTML(j) {
  const scored = j.kind === 'quiz' || j.kind === 'diag';
  let h = '<h3 class="cmph"><span class="ta">' + icon('lg-icon') + '</span>' + esc(t('cmpH')) + '</h3>';
  if (!j.guest) {
    h += '<p class="pts"><b>' + esc(j.pts ? t('pts', { n: j.pts }) : t('cmpNoPts')) + '</b>' + (j.bonus || []).map(b => '<span class="tag">' + esc(bonusText(b)) + '</span>').join('') + '</p>';
    if (j.leveledUp) h += '<div class="lvup">' + avHTML(Auth.user, j.level, 'sm') + '<div><b>' + esc(t('lvlUp', { name: lvName(j.level) })) + '</b><p class="note">' + esc(tx(Ranks.LEVELS[j.level].note)) + '</p></div></div>';
  }
  let tiles = '';
  if (scored) {
    tiles += tile(t('cmpYou'), j.pct + '%');
    if (j.cmp) tiles += tile(t(j.cmp.scope === 'topic' ? 'cmpAvg' : 'cmpAvgAll', { n: j.cmp.n }), j.cmp.avg + '%', t('cmpBetter', { p: j.cmp.pctile }));
    else tiles += '<div class="tl"><small>' + esc(t('cmpAvgT')) + '</small><span>' + esc(t('cmpFew')) + '</span></div>';
    if (j.botsTotal) tiles += tile(t('cmpBots'), j.botsBeat + ' / ' + j.botsTotal, t('cmpBotsV', { a: j.botsBeat, b: j.botsTotal }));
  }
  if (!j.guest) { const d = j.rankWeekBefore - j.rankWeek; tiles += tile(t('cmpWeek'), j.rankWeek + ' / ' + j.ofWeek, d > 0 ? '↑' + d : ''); }
  if (tiles) h += '<div class="tiles">' + tiles + '</div>';
  if (!j.guest && j.ofWeek) h += '<div class="ailine"><span class="ta">' + icon('lg-icon') + '</span><p><b>Ai-Dos:</b> ' + esc(t(coachTier(j.rankWeek, j.ofWeek, 1), { rank: j.rankWeek, of: j.ofWeek }) + (j.toNext > 0 ? ' ' + t('cmpAidGap', { n: j.toNext }) : '')) + '</p></div>';
  h += '<div class="sact">' + (j.guest ? '<button type="button" class="btn" data-acc>' + esc(t('cmpSignIn')) + '</button>' : '') + (Auth.user ? '<a class="btn2" href="#/progress/rating">' + esc(t('cmpOpen')) + icon('ir') + '</a>' : '') + '</div>';
  return h;
}
async function showSession(box, info) {
  const slot = document.createElement('div'); slot.className = 'card frame cmp'; slot.hidden = true; box.append(slot);
  const j = await postSession(info); if (!j || !slot.isConnected) { slot.remove(); return; }
  slot.innerHTML = cmpHTML(j); const f = fbRow('result', info.kind); if (f) slot.append(f); slot.hidden = false;
}

/* Source of the guide: config.js may give a string or a list. A path to an own mp4/webm is preferred; a YouTube id/link stays as the fallback
   (if the file is not uploaded yet, or the browser cannot play it, the player swaps to YouTube by itself). */
function vidSrc() {
  const v = window.AIQAP_VIDEOS || {}, pick = v[L] || v.kk || v.ru || v.en || '';
  let file = null, yt = null;
  for (const x of (Array.isArray(pick) ? pick : [pick])) {
    const raw = String(x || '').trim(); if (!raw) continue;
    if (!file && /^(\/|https:\/\/)[^\s"'<>]+\.(mp4|webm)(\?[^\s"'<>]*)?$/i.test(raw)) file = raw;
    else if (!yt) { const m = /(?:youtu\.be\/|[?&]v=|embed\/)([\w-]{6,20})/.exec(raw) || (/^[\w-]{6,20}$/.test(raw) ? [0, raw] : null); if (m) yt = m[1]; }
  }
  return file || yt ? { file, yt } : null;
}
const vidTag = (src, auto) => '<video controls ' + (auto ? 'autoplay ' : 'preload="metadata" ') + 'playsinline src="' + esc(src.file) + (auto ? '' : '#t=0.1') + '"' + (src.yt ? ' data-yt="' + esc(src.yt) + '"' : '') + '></video>';
const vidThumb = yt => '<button type="button" class="vplay" data-yt="' + esc(yt) + '" aria-label="' + esc(t('vidPlay')) + '"><img src="https://i.ytimg.com/vi/' + esc(yt) + '/hqdefault.jpg" alt=""><span aria-hidden="true">▶</span></button>';
/* a missing or unplayable own file → YouTube (the error event does not bubble, so it is caught on the capture phase) */
document.addEventListener('error', e => {
  const v = e.target; if (!(v && v.tagName === 'VIDEO' && v.dataset.yt)) return;
  const yt = v.dataset.yt, box = v.closest('.vf-vid');
  if (box) { v.outerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt) + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="' + esc(t('vfT')) + '"></iframe>'; }
  else v.outerHTML = vidThumb(yt);
}, true);

/* --- video guide on the home page (settings in config.js) --- */
function videoSlot() {
  const src = vidSrc(); if (!src) return '';
  const body = src.file ? vidTag(src, false) : vidThumb(src.yt);
  return '<section class="band" id="vid"><div class="wrap">' + sh(t('vidH'), 0) + '<p class="lead">' + esc(t('vidP')) + '</p><div class="vid card frame rv">' + body + '</div></div></section>';
}

/* --- the progress page: my rank, the ladder and the leaderboard --- */
const fmtLeft = ms => { const m = Math.max(0, Math.round(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? d + ' ' + t('unitD') + ' ' + h + ' ' + t('unitH') : (h || 1) + ' ' + t('unitH'); };
function ladderHTML(cur) {
  return '<ol class="ladder">' + Ranks.LEVELS.map((lv, i) => '<li class="' + (i < cur ? 'done' : i === cur ? 'now' : 'lock') + '">' + avHTML(Auth.user || { name: '★', av: 0 }, i, 'sm') + '<b>' + esc(tx(lv.name)) + '</b><small>' + lv.xp + ' ' + esc(t('xpUnit')) + '</small></li>').join('') + '</ol>';
}
function drawLevel(el) {
  const box = $('#lvc', el); if (!box) return;
  const m = Score.me, head = '<h2>' + esc(t('lvlH')) + '</h2>';
  if (!Auth.server) { box.innerHTML = head + '<p class="note">' + esc(t('lvlOffline')) + '</p>' + ladderHTML(-1); return; }
  if (!Auth.user || !m) { box.innerHTML = head + '<p>' + esc(t('lvlGuest')) + '</p><div class="sact"><button type="button" class="btn" data-acc>' + esc(t('login')) + '</button></div>' + ladderHTML(-1); return; }
  const lv = Ranks.levelOf(m.total), nxt = lv.next;
  box.innerHTML = '<div class="lvh">' + avHTML(Auth.user, lv.i, 'big') + '<div class="lvt">' + head + '<p class="lvn">' + esc(tx(lv.cur.name)) + '</p><p class="note">' + esc(tx(lv.cur.note)) + '</p>' +
    '<div class="xpb" role="progressbar" aria-valuenow="' + lv.pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + lv.pct + '%"></i></div>' +
    '<p class="note"><b>' + m.total + '</b> ' + esc(t('xpUnit')) + ' · ' + esc(nxt ? t('lvlNext', { n: lv.left, name: tx(nxt.name) }) : t('lvlMax')) + '</p></div></div><h3 class="lvp">' + esc(t('lvlPath')) + '</h3>' + ladderHTML(lv.i);
}
let ratingScope = 'week';
/* --- Ai-Dos on the rating: warm words by place + the steps that move you up. Rule-based on the server's numbers, so it works without the AI. --- */
function coachTier(rank, of, xp) {
  if (!xp) return 'coZero';
  if (rank === 1) return 'coFirst'; if (rank <= 3) return 'coTop3';
  if (rank <= Math.ceil(of / 4)) return 'coTop'; if (rank <= Math.ceil(of / 2)) return 'coMid';
  return 'coStart';
}
function coachSteps(m) {
  const s = [];
  if (m.toNext > 0) { s.push(t('coGap', { n: m.toNext, k: Math.max(1, Math.ceil(m.toNext / 100)) })); if (m.toTop > m.toNext) s.push(t('coTopN', { n: m.toTop })); }
  else if (m.xp > 0) s.push(t('coLead'));
  s.push(m.streak >= 11 ? t('coStreakMax', { s: m.streak }) : m.streak ? t('coStreak', { s: m.streak }) : t('coStreak0'));
  s.push(m.wsess >= 5 && m.wdays >= m.welapsed ? t('coActiveOk', { a: m.wsess }) : t('coMore', { a: m.wsess, b: m.wdays, c: m.welapsed }));
  s.push(t('coDiag'), t('coCount'), t('coRepeat'));
  if (m.dayLeft === 0) s.push(t('coCapHit')); else if (m.dayXp >= 500) s.push(t('coCapNear', { x: m.dayXp, n: m.dayLeft }));
  if (s.length < 7) s.push(t('coMist'));
  return s;
}
function myPlaceHTML(j) {
  const m = j.me; if (!m) return '';
  const tiles = tile(t('myPlace'), m.rank + ' / ' + j.of, j.scope === 'week' ? t('rankWeek') : t('rankAll')) + tile(t('myPts'), String(m.xp), lvName(m.lvl)) +
    tile(t('myTasks'), String(m.wsess || 0), t('myTasksSub', { n: m.sess || 0 })) + tile(t('myDays'), (m.wdays || 0) + '/' + (m.welapsed || 1), t('myDaysSub')) +
    tile(t('myStreak'), String(m.streak || 0), t('myStreakSub')) + tile(t('myToday'), String(m.dayXp || 0), t('myTodaySub', { n: m.dayLeft == null ? 800 : m.dayLeft }));
  return '<h3 class="coh">' + esc(t('myH')) + '</h3><div class="tiles my">' + tiles + '</div>' +
    '<div class="coach"><div class="msg ai"><span class="ta">' + icon('lg-icon') + '</span><div class="bub"><b class="who">Ai-Dos</b><p>' + esc(t(coachTier(m.rank, j.of, m.xp), { rank: m.rank, of: j.of })) + '</p></div></div>' +
    '<h3 class="coh">' + esc(t('coachH')) + '</h3><ol class="cosl">' + coachSteps(m).map(x => '<li>' + esc(x) + '</li>').join('') + '</ol><p class="note">' + esc(t('coFormula')) + '</p>' +
    '<div class="sact"><a class="btn" href="#/modes">' + esc(t('coGo')) + icon('ir') + '</a><button type="button" class="btn2" data-aidask="top">' + esc(t('coAsk')) + '</button></div></div>';
}
async function drawRating(el) {
  const box = $('#rating', el); if (!box) return;
  const head = '<h2>' + esc(t('rankH')) + '</h2>';
  if (!Auth.server) { box.innerHTML = head + '<p class="note">' + esc(t('lvlOffline')) + '</p>'; return; }
  box.innerHTML = head + '<p class="note"><span class="spin"></span></p>';
  // two tries (a server that is just waking up answers on the second one); then say honestly what went wrong
  let j = null, why = '';
  for (let k = 0; k < 2 && !j; k++) {
    try { const r = await fetch('api/leaderboard?scope=' + ratingScope, { cache: 'no-store' }); if (!r.ok) { why = String(r.status); if (r.status === 404) break; throw 0; } j = await r.json(); }
    catch (e) { if (!why) why = 'net'; if (k === 0 && why !== '404') await wait(2500); }
    if (!box.isConnected) return;
  }
  if (!j) {
    // a 404 on the leaderboard while the site itself works means the host still runs an old server.js: say exactly what to replace
    let old = false;
    if (why === '404') { try { const h = await fetch('api/health', { cache: 'no-store' }); old = !h.ok || !(await h.json()).board; } catch (e) { old = true; } if (!box.isConnected) return; }
    box.innerHTML = head + '<p class="note">' + esc(old ? t('rankErrOld') : t('rankErr')) + ' <small>(' + esc(why) + ')</small></p><div class="sact"><button type="button" class="btn2" data-retry>' + esc(t('rankRetry')) + '</button></div>';
    $('[data-retry]', box).onclick = () => drawRating(el); return;
  }
  const row = e => '<li class="lbr' + (e.me ? ' me' : '') + (e.bot ? ' bot' : '') + '"><span class="rk">' + e.rank + '</span>' + avHTML({ name: e.anon ? '?' : e.name, av: e.av }, e.lvl, 'sm') +
    '<span class="nm"><b>' + esc(e.anon ? t('anon') : e.name) + '</b>' + (e.me ? ' <span class="tag v">' + esc(t('rankYou')) + '</span>' : '') + (e.bot ? ' <span class="tag d">' + esc(t('botTag')) + '</span>' : '') + '<small>' + esc(lvName(e.lvl)) + '</small></span><b class="xp">' + e.xp + '</b></li>';
  let rows = ''; j.entries.forEach((e, i) => { if (i > 0 && e.rank !== j.entries[i - 1].rank + 1) rows += '<li class="gap" aria-hidden="true">⋯</li>'; rows += row(e); });
  // your own place needs an account: a guest sees the top of the board and a clear way in
  const mine = Auth.user ? myPlaceHTML(j) : '<div class="rlock"><span class="ta" aria-hidden="true">' + icon('iu') + '</span><div><h3>' + esc(t('rankLockH')) + '</h3><p>' + esc(t('rankLockP')) + '</p><div class="sact"><button type="button" class="btn" data-acc>' + esc(t('rankLogin')) + '</button></div></div></div>';
  box.innerHTML = head + '<div class="tabs" role="tablist"><button type="button" role="tab" data-rs="week" aria-selected="' + (j.scope === 'week') + '">' + esc(t('rankWeek')) + '</button><button type="button" role="tab" data-rs="all" aria-selected="' + (j.scope === 'all') + '">' + esc(t('rankAll')) + '</button></div>' + mine +
    '<h3 class="coh">' + esc(t('rankPublic')) + '</h3>' + (j.scope === 'week' ? '<p class="note">' + esc(t('rankReset', { t: fmtLeft(j.resetsIn) })) + '</p>' : '') +
    (rows ? '<ol class="lb">' + rows + '</ol>' : '<p class="note">' + esc(t('rankEmpty')) + '</p>') + '<p class="note">' + esc(t('rankBotNote')) + '</p>' +
    (Auth.user ? '<label class="chk"><input type="checkbox" id="hideN"' + (Auth.user.hide ? ' checked' : '') + '> ' + esc(t('rankHide')) + '</label><p class="note">' + esc(t('rankHideNote')) + '</p>' : '');
  $$('[data-rs]', box).forEach(b => b.onclick = () => { ratingScope = b.dataset.rs; drawRating(el); });
  const hn = $('#hideN', box); if (hn) hn.onchange = async () => { try { await Auth.update({ hide: hn.checked }); toast(t('saved')); } catch (e) { toast(t('errNet')); } drawRating(el); };
}
async function initScore(el) {
  drawLevel(el); drawRating(el);
  if (Auth.user) { await refreshScore(); if (!el.isConnected) return; drawLevel(el); }
  if (/\/rating$/.test(location.hash)) setTimeout(() => { const r = $('#rating', el); if (r) r.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }, 450);
}

/* ===================== PROGRESS PAGE ===================== */
let calY = new Date().getFullYear(), calMo = new Date().getMonth();
function pageProgress(el) {
  const accBar = Auth.server ? (Auth.user ? '<p class="note rv" style="margin:-.4rem 0 1.2rem">✓ ' + esc(t('syncOn')) + '</p>' : '<div class="riskb rv" style="background:var(--tq3);border-color:var(--tq2);margin:0 0 1.2rem">' + icon('iu') + '<p>' + esc(t('saveProg')) + '</p><button type="button" class="btn" data-acc>' + esc(t('login')) + '</button></div>') : '';
  el.innerHTML = '<div class="wrap"><div class="ph rv">' + sh(t('prT'), 0, 'h1') + '<p class="lead">' + esc(t('prP')) + '</p></div>' + accBar + '<div class="pgrid">' +
    '<section class="card frame rv lvc" id="lvc" style="--i:0;grid-column:1/-1"></section>' +
    '<section class="card rv" id="rating" style="--i:0;grid-column:1/-1"></section>' +
    '<section class="card frame rv" style="--i:1">' + sh(t('streakT'), 100, 'h2') + '<div class="bigs"><span class="bigf" id="bigF">' + icon('fl') + '</span><div><b id="bigN"></b><span id="bigL"></span></div></div><p id="tdy" style="font-weight:500"></p><div id="rk"></div><div class="kv"><div><small>' + esc(t('best')) + '</small><b id="bestV"></b></div></div></section>' +
    '<section class="card rv" style="--i:2"><div class="calh"><button type="button" id="cp" aria-label="' + esc(t('prevM')) + '">' + icon('ia') + '</button><b id="calT"></b><button type="button" id="cn" aria-label="' + esc(t('nextM')) + '"><svg aria-hidden="true" style="transform:scaleX(-1)"><use href="#ia"/></svg></button></div><div class="cal" id="cal"></div><p class="note" style="margin-top:.6rem">' + esc(t('calNote')) + '</p></section>' +
    '<section class="card rv" style="--i:3">' + sh(t('weakT'), 200, 'h2') + '<div id="weak"></div></section>' +
    '<section class="card rv" style="--i:4">' + sh(t('schedT'), 300, 'h2') + '<div id="sched"></div></section>' +
    '<section class="card rv" style="--i:5;grid-column:1/-1">' + sh(t('mistT'), 400, 'h2') + '<div id="mist"></div></section>' +
    '<section class="card rv" style="--i:6;grid-column:1/-1">' + sh(t('statsT'), 500, 'h2') + '<div class="stats" id="stats"></div></section></div></div>';
  const streak = () => {
    const c = calc(); $('#bigN', el).textContent = c.cur; $('#bigL', el).textContent = ' ' + rowL(c.cur); $('#bigF', el).classList.toggle('lit', c.done); $('#bestV', el).textContent = dw(c.best);
    $('#tdy', el).textContent = c.done ? t('todayDone') : t('todayNot'); $('#rk', el).innerHTML = riskBanner(); renderStreakChip(); cal();
  };
  const cal = () => {
    $('#calT', el).textContent = MON[L][calMo] + ' ' + calY;
    const s = new Set(st.days), td = today(), off = (new Date(calY, calMo, 1).getDay() + 6) % 7, n = new Date(calY, calMo + 1, 0).getDate();
    let h = WD[L].map(w => '<b>' + w + '</b>').join(''); for (let i = 0; i < off; i++) h += '<span></span>';
    for (let d = 1; d <= n; d++) { const k = calY + '-' + pad(calMo + 1) + '-' + pad(d); h += '<span class="' + (s.has(k) ? 'on' : '') + (k === td ? ' td' : '') + '">' + d + '</span>'; }
    $('#cal', el).innerHTML = h;
  };
  const weak = () => {
    const rows = []; for (const key in prog.subs) { const e = prog.subs[key]; for (const sid in e.s) { const x = e.s[sid]; rows.push({ topic: e.name, name: subName(key, sid, x), p: Math.round(x.c / x.t * 100), t: x.t }); } }
    rows.sort((a, b) => a.p - b.p);
    $('#weak', el).innerHTML = rows.length ? '<div class="bars">' + rows.slice(0, 8).map(r => '<div class="bar ' + (r.p < 50 ? 'weak' : r.p < 80 ? 'mid' : '') + '"><span title="' + esc(r.topic) + '">' + esc(r.name) + '</span><span class="tr"><i data-w="' + r.p + '"></i></span><b>' + r.p + '%</b></div>').join('') + '</div>' : '<p class="note">' + esc(t('weakEmpty')) + '</p>';
    requestAnimationFrame(() => $$('#weak .tr i', el).forEach(x => { x.style.width = x.dataset.w + '%'; }));
  };
  const sched = () => {
    const now = Date.now(), eod = new Date(); eod.setHours(23, 59, 59, 999); const g = {};
    Object.values(prog.srs).forEach(s => { let k; if (s.due <= now) k = 'now'; else if (s.due <= +eod) k = 'today'; else { const d = Math.ceil((s.due - +eod) / 864e5); k = d <= 1 ? 'tom' : 'd' + d; } g[k] = (g[k] || 0) + 1; });
    const keys = Object.keys(g).sort((a, b) => (a === 'now' ? -2 : a === 'today' ? -1 : a === 'tom' ? 0 : +a.slice(1)) - (b === 'now' ? -2 : b === 'today' ? -1 : b === 'tom' ? 0 : +b.slice(1)));
    $('#sched', el).innerHTML = keys.length ? '<ul class="sched">' + keys.map(k => '<li class="' + (k === 'now' ? 'now' : '') + '"><span><span class="dot"></span>' + esc(k === 'now' ? t('sNow') : k === 'today' ? t('sToday') : k === 'tom' ? t('sTomorrow') : t('sLater', { d: +k.slice(1) + 1 })) + '</span><b>' + esc(t('cardsN', { n: g[k] })) + '</b></li>').join('') + '</ul><div class="sact"><a class="btn2" href="#/mode/flash">' + esc(tx(MODES.flash.t)) + icon('ir') + '</a></div>' : '<p class="note">' + esc(t('schedEmpty')) + '</p>';
  };
  const mist = () => {
    const box = $('#mist', el);
    if (!prog.mistakes.length) { box.innerHTML = '<p class="note">' + esc(t('mistEmpty')) + '</p>'; return; }
    box.innerHTML = '<ul class="mist">' + prog.mistakes.slice(0, 40).map(m => '<li data-id="' + esc(m.id) + '"><span class="note">' + esc(m.topic) + ' · ' + esc(tx((MODES[m.mode] || {}).t)) + '</span><span class="q"></span><span class="a">' + esc(t('yourAns')) + ': <s></s> · ' + esc(t('rightIs')) + ' <b></b></span><span class="ac"><button type="button" class="btn2" data-c>' + esc(m.carded ? t('carded') : t('toCard')) + '</button><button type="button" class="btn3" data-x>' + esc(t('del')) + '</button></span></li>').join('') + '</ul>';
    $$('.mist li', box).forEach(li => { const m = prog.mistakes.find(x => x.id === li.dataset.id); $('.q', li).textContent = m.q; $('s', li).textContent = m.your; $('.a b', li).textContent = m.right; const b = $('[data-c]', li); b.disabled = m.carded;
      b.onclick = () => { if (mistakeToCard(m)) { b.textContent = t('carded'); b.disabled = true; toast(t('qCarded', { n: 1 })); } };
      $('[data-x]', li).onclick = () => { prog.mistakes = prog.mistakes.filter(x => x.id !== m.id); saveProg(); mist(); }; });
  };
  const stats = () => { $('#stats', el).innerHTML = ORDER.filter(id => id !== 'progress').map(id => '<div><b>' + (prog.done[id] || 0) + '</b><small>' + esc(tx(MODES[id].t)) + '</small></div>').join(''); };
  $('#cp', el).onclick = () => { if (--calMo < 0) { calMo = 11; calY--; } cal(); };
  $('#cn', el).onclick = () => { if (++calMo > 11) { calMo = 0; calY++; } cal(); };
  streak(); weak(); sched(); mist(); stats(); initScore(el);
}


/* ===================== AI-DOS: the chat assistant on the right side of every page ===================== */
const GOHREF = { material: '#/material', modes: '#/modes', progress: '#/progress', rating: '#/progress/rating', quiz: '#/mode/quiz', game: '#/mode/game', diag: '#/mode/diag', flash: '#/mode/flash', socratic: '#/mode/socratic', case: '#/mode/case', feynman: '#/mode/feynman', peer: '#/mode/peer' };
const goLabel = k => k === 'material' ? t('navMaterial') : k === 'modes' ? t('navModes') : k === 'progress' ? t('navProgress') : k === 'rating' ? t('rankH') : tx((MODES[k] || {}).t);
const Aid = { open: false, busy: false, tray: true, msgs: [] };
try { Aid.msgs = JSON.parse(sessionStorage.getItem('aqp:aid') || '[]').slice(-30); } catch (e) { /* private mode */ }
const aidSave = () => { try { sessionStorage.setItem('aqp:aid', JSON.stringify(Aid.msgs.slice(-30))); } catch (e) {} };
const FAQ = window.AIQAP_FAQ || [];
/* which ready answer fits a typed question: the longest keyword match wins */
function faqMatch(q) {
  let best = null, bs = 0;
  for (const f of FAQ) { let sc = 0; try { (q.match(new RegExp(f.kw, 'giu')) || []).forEach(m => { sc += m.length; }); } catch (e) {} if (sc > bs) { bs = sc; best = f; } }
  return bs >= 3 ? { f: best, sc: bs } : null;
}
/* without the AI server: find the ready card of the demo topic that shares most words with the question */
function demoCardFor(q) {
  const tp = curTopic(); if (!tp) return null;
  const words = (q.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []); if (!words.length) return null;
  let best = null, bs = 0;
  tp.cards.forEach(c => { const hay = (tx(c.f) + ' ' + tx(c.b)).toLowerCase(), sc = words.reduce((n, w) => n + (hay.includes(w.slice(0, Math.max(4, w.length - 2))) ? 1 : 0), 0); if (sc > bs) { bs = sc; best = c; } });
  return bs >= 2 ? best : null;
}
/* the pieces of the learner's own material that are closest to the question (a long file is not sent whole) */
function helpMat(q) {
  if (mat.kind !== 'own') return matPayload();
  const words = (String(q).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
  const rows = (mat.chunks || []).map((c, i) => { const low = c.text.toLowerCase(); return { c, i, s: words.reduce((n, w) => n + (low.includes(w.slice(0, Math.max(3, w.length - 2))) ? 1 : 0), 0) }; });
  const top = rows.slice().sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 14).sort((a, b) => a.i - b.i);
  return { kind: 'own', topic: mat.name, chunks: top.map(x => ({ id: x.c.id, label: Parse.label(x.c.loc, L), text: x.c.text.slice(0, 1800) })) };
}
/* questions "about this topic": ready cards for a ready topic; otherwise cards the AI already wrote for this material, or three general ones */
function aidTopicChips() {
  const tp = mat.kind === 'demo' ? curTopic() : null;
  if (tp) return tp.cards.slice(0, 3).map((c, i) => ({ text: tx(c.f), card: i }));
  if (!aiOn()) return [];
  const g = Store.get('gen:' + matKey() + ':cards:' + L, null), fr = g && Array.isArray(g.cards) ? g.cards.map(c => c.front).filter(Boolean).slice(0, 3) : [];
  return (fr.length ? fr : [t('aiT1'), t('aiT2'), t('aiT3')]).map(x => ({ text: x, ask: x }));
}
const aidEl = id => document.getElementById(id);
function aidMsgEl(m) {
  const w = msgEl(m, 'help', m.who === 'ai' && Auth.server);
  if (m.who === 'ai' && m.go && m.go.length) {
    const d = document.createElement('div'); d.className = 'aigo';
    m.go.forEach(k => { if (!GOHREF[k]) return; const a = document.createElement('a'); a.className = 'btn2'; a.href = GOHREF[k]; a.textContent = goLabel(k); a.dataset.aigo = k; d.append(a); });
    const bub = $('.bub', w), meta = $('.meta', bub); if (d.children.length) bub.insertBefore(d, meta || null);
  }
  return w;
}
function aidDraw() {
  const box = aidEl('aiMsgs'); if (!box) return;
  box.textContent = '';
  const hello = document.createElement('div'); hello.className = 'msg ai'; hello.innerHTML = '<span class="ta">' + icon('lg-icon') + '</span><div class="bub"><b class="who">Ai-Dos</b><p></p></div>';
  $('p', hello).textContent = t('aiHello'); box.append(hello);
  Aid.msgs.forEach(m => box.append(aidMsgEl(m)));
  box.scrollTop = box.scrollHeight;
}
function aidTrayDraw() {
  const tray = aidEl('aiTray'); if (!tray) return;
  const chips = aidTopicChips();
  tray.innerHTML = '<h4>' + esc(t('aiFaqH')) + '</h4>' + FAQ.map(f => '<button type="button" class="q" data-faq="' + f.id + '">' + esc(tx(f.q)) + '</button>').join('') +
    '<h4>' + esc(t('aiTopicH')) + (mat.kind === 'demo' || chips.length ? ' · ' + esc(cut(matName(), 36)) : '') + '</h4>' +
    (chips.length ? chips.map((c, i) => '<button type="button" class="q" data-chip="' + i + '"></button>').join('') : '<p class="note">' + esc(t('aiTopicNone')) + '</p>');
  $$('[data-chip]', tray).forEach(b => { b.textContent = chips[+b.dataset.chip].text; b._chip = chips[+b.dataset.chip]; });
}
function aidTrayShow() {
  const tray = aidEl('aiTray'), b = aidEl('aiTrayBtn'); if (!tray) return;
  tray.hidden = !Aid.tray; b.setAttribute('aria-expanded', String(Aid.tray)); if (Aid.tray) aidTrayDraw();
}
function aidLabels() {
  const fab = aidEl('aiFab'); if (!fab) return;
  $('.fl', fab).textContent = 'Ai-Dos'; fab.setAttribute('aria-label', t('aiOpen'));
  aidEl('aiSub').textContent = aiOn() ? t('aiSub') : t('aiSubDemo');
  aidEl('aiText').placeholder = t('aiPh'); aidEl('aiText').setAttribute('aria-label', t('aiPh'));
  aidEl('aiSend').setAttribute('aria-label', t('aiSend')); aidEl('aiTrayBtn').setAttribute('aria-label', t('aiTray')); aidEl('aiTrayBtn').title = t('aiTray');
  aidEl('aiNew').setAttribute('aria-label', t('aiNew')); aidEl('aiNew').title = t('aiNew'); aidEl('aiX').setAttribute('aria-label', t('aiClose'));
  aidEl('aiPanel').setAttribute('aria-label', 'Ai-Dos · ' + t('aiSub'));
  aidDraw(); aidTrayShow();
}
function aidToggle(on) {
  Aid.open = on; const pan = aidEl('aiPanel'), fab = aidEl('aiFab');
  pan.hidden = !on; fab.classList.toggle('hide', on); fab.setAttribute('aria-expanded', String(on)); fab.classList.remove('nudge');
  if (on) { aidTrayShow(); const b = aidEl('aiMsgs'); b.scrollTop = b.scrollHeight; if (matchMedia('(hover:hover)').matches) aidEl('aiText').focus(); } else fab.focus({ preventScroll: true });
}
function aidAdd(m) {
  Aid.msgs.push(m); aidSave(); const box = aidEl('aiMsgs'); box.append(aidMsgEl(m)); box.scrollTop = box.scrollHeight;
}
const aidFaqReply = f => ({ who: 'ai', text: tx(f.a), plain: true, go: f.go ? [f.go] : [] });
async function aidAsk(q, how) {
  q = String(q || '').trim().slice(0, 500); if (!q || Aid.busy) return;
  aidAdd({ who: 'me', text: q }); Aid.tray = false; aidTrayShow();
  if (how && how.faq) { aidAdd(aidFaqReply(how.faq)); return; }
  if (how && how.card != null && curTopic()) { const c = curTopic().cards[how.card]; if (c) { aidAdd({ who: 'ai', text: tx(c.b), refs: [c.r], verified: true, scope: 'topic', go: ['socratic'] }); return; } }
  if (!aiOn()) {
    const fm = faqMatch(q), c = demoCardFor(q), f = fm && !(c && fm.sc < 8) ? fm.f : null;     // a question that fits the ready topic's card better than a weak site keyword goes to the card
    aidAdd(f ? aidFaqReply(f) : c ? { who: 'ai', text: tx(c.b), refs: [c.r], verified: true, scope: 'topic', go: ['socratic'] } : { who: 'ai', text: t('aiNoAns'), plain: true });
    if (!f && !c) { Aid.tray = true; aidTrayShow(); }
    return;
  }
  Aid.busy = true; aidEl('aiSend').disabled = true;
  const box = aidEl('aiMsgs'), typ = document.createElement('div'); typ.className = 'msg ai';
  typ.innerHTML = '<span class="ta">' + icon('lg-icon') + '</span><div class="bub"><p class="typing" role="status" aria-label="' + esc(t('aiThink')) + '"><i></i><i></i><i></i></p></div>'; box.append(typ); box.scrollTop = box.scrollHeight;
  try {
    const r = await aiRun('help', { lang: L, text: q, page: route ? route.name : 'home', msgs: Aid.msgs.slice(-7, -1).map(m => ({ who: m.who, text: m.text })), material: helpMat(q) }, null);
    typ.remove(); aidAdd({ who: 'ai', text: r.text, refs: r.refs, flagged: r.flagged, notIn: r.notIn, verified: r.verified, scope: r.scope, go: r.go });
  } catch (e) {
    typ.remove(); const fm = faqMatch(q), f = fm && fm.f;
    if (e && (e.code === 'rate_limited' || e.code === 'not_granted')) aiFail(e);
    aidAdd(f ? aidFaqReply(f) : { who: 'ai', text: t('aiChatErr'), plain: true });
  }
  Aid.busy = false; aidEl('aiSend').disabled = false;
}
function initAidos() {
  const fab = document.createElement('button'); fab.id = 'aiFab'; fab.type = 'button'; fab.className = 'aifab nudge'; fab.setAttribute('aria-haspopup', 'dialog'); fab.setAttribute('aria-expanded', 'false');
  fab.innerHTML = '<span class="fi">' + icon('lg-icon') + '</span><span class="fl"></span>';
  const pan = document.createElement('aside'); pan.id = 'aiPanel'; pan.className = 'aip'; pan.hidden = true; pan.setAttribute('role', 'dialog');
  pan.innerHTML = '<header class="aip-h"><span class="ta">' + icon('lg-icon') + '</span><div><b>Ai-Dos</b><small id="aiSub"></small></div><span class="sp"></span>' +
    '<button type="button" id="aiNew"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
    '<button type="button" id="aiX"><svg aria-hidden="true" style="width:1rem;height:1rem"><use href="#ix"/></svg></button></header>' +
    '<div class="aim" id="aiMsgs" aria-live="polite"></div><div class="aitray" id="aiTray"></div>' +
    '<form class="aiin" id="aiForm"><button type="button" class="aitb" id="aiTrayBtn" aria-controls="aiTray">?</button><textarea id="aiText" rows="1" maxlength="500" autocomplete="off"></textarea>' +
    '<button type="submit" class="aisend" id="aiSend"><svg aria-hidden="true" viewBox="0 0 24 24" style="width:1.2rem;height:1.2rem"><path d="M4 12l16-8-6 17-3-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></button></form>';
  document.body.append(fab, pan);
  fab.onclick = () => aidToggle(true); aidEl('aiX').onclick = () => aidToggle(false);
  aidEl('aiNew').onclick = () => { Aid.msgs = []; aidSave(); Aid.tray = true; aidDraw(); aidTrayShow(); };
  aidEl('aiTrayBtn').onclick = () => { Aid.tray = !Aid.tray; aidTrayShow(); };
  const ta = aidEl('aiText');
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 104) + 'px'; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); aidEl('aiForm').requestSubmit(); } });
  aidEl('aiForm').addEventListener('submit', e => { e.preventDefault(); const q = ta.value; ta.value = ''; ta.style.height = 'auto'; aidAsk(q); });
  aidEl('aiTray').addEventListener('click', e => {
    const f = e.target.closest('[data-faq]'); if (f) { const it = FAQ.find(x => x.id === f.dataset.faq); if (it) aidAsk(tx(it.q), { faq: it }); return; }
    const c = e.target.closest('[data-chip]'); if (c && c._chip) aidAsk(c._chip.text, c._chip.card != null ? { card: c._chip.card } : null);
  });
  aidEl('aiMsgs').addEventListener('click', e => { if (e.target.closest('[data-aigo]') && matchMedia('(max-width:960px)').matches) aidToggle(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && Aid.open && $('#ov').hidden) aidToggle(false); });
  window.addEventListener('hashchange', () => { if (Aid.open && Aid.tray) aidTrayShow(); });
  window.__aid = { labels: aidLabels, ask: id => { const it = FAQ.find(x => x.id === id); if (!it) return; aidToggle(true); aidAsk(tx(it.q), { faq: it }); } };
  aidLabels(); setTimeout(() => fab.classList.remove('nudge'), 6000);
}
initAidos();

/* ===================== VIDEO GUIDE (home page): a quiet card at the bottom-left that opens a small player. Source: window.AIQAP_VIDEOS in config.js ===================== */
const vfSource = vidSrc;
const VF = { el: null, open: false };
function vfPlayer(src) {
  if (src.file) return vidTag(src, true);
  return '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(src.yt) + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="' + esc(t('vfT')) + '"></iframe>';
}
function vfDraw() {
  const el = VF.el; if (!el) return;
  const src = vfSource();
  if (!(route && route.name === 'home' && src)) { el.hidden = true; el.innerHTML = ''; VF.open = false; return; }
  el.hidden = false;
  const x = '<svg aria-hidden="true"><use href="#ix"/></svg>';
  if (VF.open) {
    el.innerHTML = '<div class="vf-pan" role="dialog" aria-label="' + esc(t('vfT')) + '"><header><b>' + esc(t('vfT')) + '</b><button type="button" class="vf-x" data-vf="close" aria-label="' + esc(t('vfClose')) + '">' + x + '</button></header>' +
      '<div class="vf-vid">' + vfPlayer(src) + '</div><footer><a class="btn" href="#/material" data-vf="close">' + esc(t('vfStart')) + icon('ir') + '</a></footer></div>';
  } else if (Store.get('vf', 'new') === 'min') {
    el.innerHTML = '<button type="button" class="vf-mini" data-vf="open" aria-label="' + esc(t('vfOpen')) + '" title="' + esc(t('vfT')) + '"><span aria-hidden="true">▶</span></button>';
  } else {
    const th = src.file ? '<video muted preload="metadata" playsinline src="' + esc(src.file) + '#t=2"></video>' : '<img alt="" src="https://i.ytimg.com/vi/' + esc(src.yt) + '/hqdefault.jpg">';
    el.innerHTML = '<div class="vf-card"><button type="button" class="vf-main" data-vf="open" aria-label="' + esc(t('vfOpen')) + '"><span class="vf-th">' + th + '<span class="vf-pl"><i>▶</i></span></span><span class="vf-tx"><b>' + esc(t('vfT')) + '</b><small>' + esc(t('vfS')) + '</small></span></button>' +
      '<button type="button" class="vf-x" data-vf="dismiss" aria-label="' + esc(t('vfClose')) + '">' + x + '</button></div>';
  }
}
function initVideoFloat() {
  const el = document.createElement('aside'); el.id = 'vfBox'; el.className = 'vf'; el.hidden = true; document.body.append(el); VF.el = el;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-vf]'); if (!b) return;
    const a = b.dataset.vf;
    if (a === 'open') { VF.open = true; Store.set('vf', 'min'); vfDraw(); }
    else { VF.open = false; if (a === 'dismiss') Store.set('vf', 'min'); vfDraw(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && VF.open) { VF.open = false; vfDraw(); } });
}
initVideoFloat();

/* ===================== GLOBAL WIRING ===================== */
document.addEventListener('click', e => {
  const fsb = e.target.closest('[data-fs]'); if (fsb) { fsToggle(fsb.closest('.wrap')); return; }
  const i = e.target.closest('[data-info]'); if (i) { infoModal(i.dataset.info); return; }
  const l = e.target.closest('.langs button'); if (l) { L = l.dataset.l; Store.set('lang', L); applyI18n(); renderHeader(); renderFooter(); renderStreakChip(); setAIStatus(); if (window.__aid) window.__aid.labels(); navigate(true); return; }
  if (e.target.closest('[data-close]')) { closeModal(); return; }
  if (e.target.closest('[data-rvopen]')) { reviewModal(); return; }
  if (e.target.closest('[data-aq]')) { aiqapModal(); return; }
  { const fc = e.target.closest('[data-fcat]'); if (fc) { figManual(); FG.cat = fc.dataset.fcat; FG.id = null; figRender(); return; }
    const fi = e.target.closest('[data-fid]'); if (fi) { figManual(); FG.id = fi.dataset.fid; figRender(); return; }
    const fn = e.target.closest('[data-fnav]'); if (fn && figData()) { figManual(); const D = figData(), ls = D.LIST.filter(f => f.c === FG.cat), i = ls.findIndex(f => f.id === FG.id); FG.id = ls[(i + (+fn.dataset.fnav) + ls.length) % ls.length].id; figRender(); return; }
    if (e.target.closest('[data-fauto]')) { figAuto(!FG.auto); return; }
    if (e.target.closest('[data-fgo]')) { if (scrollToId('figures')) setTimeout(() => figAuto(true), reduceMotion() ? 0 : 450); return; }
    if (e.target.closest('[data-fkgo]')) { scrollToId('facts'); return; }
    const kc = e.target.closest('[data-kcat]'); if (kc) { FK.cat = kc.dataset.kcat; FK.i = 0; factsRender(); factsAuto(); return; }
    const kn = e.target.closest('[data-knav]'); if (kn) { FK.i += +kn.dataset.knav; factsRender(); factsAuto(); return; }
    if (e.target.closest('[data-krnd]')) { FK.i = Math.floor(Math.random() * Math.max(1, factList().length)); factsRender(); factsAuto(); return; } }
  if (e.target.closest('[data-acc]')) { accountModal(); return; }
  const ak = e.target.closest('[data-aidask]'); if (ak && window.__aid) { window.__aid.ask(ak.dataset.aidask); return; }   // e.g. the rating page: «ask Ai-Dos how to climb»
  const sc = e.target.closest('[data-setcnt]'); if (sc) { const [k, n] = sc.dataset.setcnt.split(':'); cntSet(k, +n); return; }   // Ai-Dos link: open the mode with the suggested number of questions
  const vp = e.target.closest('.vplay'); if (vp) { const f = document.createElement('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vp.dataset.yt) + '?autoplay=1&rel=0'; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.title = t('vidH'); vp.replaceWith(f); return; }
  if (e.target === $('#ov')) closeModal();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ov').hidden) closeModal(); });
$('#loginBtn').addEventListener('click', accountModal);
$('#stBtn').addEventListener('click', () => { location.hash = '#/progress'; });
$('#pitchBtn').addEventListener('click', () => { const on = document.documentElement.classList.toggle('pitch'); Store.set('pitch', on); renderHeader(); });
if (Store.get('pitch', false)) document.documentElement.classList.add('pitch');
window.addEventListener('hashchange', () => navigate());
applyI18n(); renderHeader(); renderFooter(); renderStreakChip();
navigate();
initAI();
Auth.init().then(async () => { renderHeader(); await refreshScore(); if (route && route.name === 'progress') navigate(true); });
})();
