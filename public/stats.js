/* AIQAP statistics page (owner only). The numbers come from /api/stats; everything is drawn with textContent, so nothing a visitor typed can run here. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const KEY = 'aiqap-admin';
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const MODE = { diag: 'Диагностика', socratic: 'Сократ диалогы', case: 'Кейс', peer: 'Peer Instruction', flash: 'Флэш-карточкалар', quiz: 'Квиз', feynman: 'Recall / Фейнман', game: 'Ойын' };
const PAGE = { home: 'Басты бет', material: 'Материал', modes: 'Режимдер', progress: 'Прогресс', facts: 'Білесіз бе?', figures: 'Қазақ тұлғалары' };
async function load(tok) {
  const r = await fetch('api/stats', { headers: { 'x-admin-token': tok } });
  if (r.status === 404) throw new Error('Серверде ADMIN_TOKEN орнатылмаған: Render → Environment ішіне қосып, қайта іске қос.');
  if (r.status === 401) throw new Error('Токен дұрыс емес.');
  if (!r.ok) throw new Error('Қате: ' + r.status);
  return r.json();
}
function group(total, prefix) { const o = {}; for (const k in total) if (k.startsWith(prefix)) o[k.slice(prefix.length)] = total[k]; return o; }
function bars(rows, max, fmt) {
  const box = el('div'); const m = max || Math.max(1, ...rows.map(r => r[1]));
  for (const [label, v, extra] of rows) { const b = el('div', 'bar'); b.append(el('span', 'l', label)); const t = el('span', 't'), i = el('i'); i.style.width = Math.max(0, Math.min(100, 100 * v / m)) + '%'; t.append(i); b.append(t, el('span', 'v', fmt ? fmt(v, extra) : String(v))); box.append(b); }
  return box;
}
function table(head, rows) {
  const t = el('table'), h = el('tr'); head.forEach((x, i) => { const th = el('th', i ? 'n' : '', x); h.append(th); }); t.append(h);
  for (const r of rows) { const tr = el('tr'); r.forEach((x, i) => tr.append(el('td', i ? 'n' : '', String(x)))); t.append(tr); }
  return t;
}
function section(title, ...kids) { const s = el('section'); s.append(el('h2', '', title)); const c = el('div', 'card'); kids.forEach(k => c.append(k)); s.append(c); return s; }
function render(d) {
  const app = $('#app'); app.textContent = '';
  const days = d.days, last = days[days.length - 1] || { visitors: 0, fresh: 0, returning: 0 };
  const w = days.slice(-7), sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  const kp = el('div', 'kpis');
  const k = (s, b, sub) => { const c = el('div', 'card kpi'); c.append(el('small', '', s), el('b', '', b), el('span', '', sub || '')); kp.append(c); };
  k('Бүгін кірген браузер', last.visitors, 'жаңа ' + last.fresh + ', қайта келген ' + last.returning);
  k('Соңғы 7 күнде', d.unique7, 'әртүрлі браузер');
  k('Соңғы 60 күнде', d.unique60, 'әртүрлі браузер');
  k('Ертеңіне қайтып келді', d.d1 ? pct(d.d1.back, d.d1.n) : '-', d.d1 ? d.d1.back + ' / ' + d.d1.n + ' жаңа келушіден' : 'деректер жеткіліксіз');
  k('7 күн ішінде қайтып келді', d.d7 ? pct(d.d7.back, d.d7.n) : '-', d.d7 ? d.d7.back + ' / ' + d.d7.n : 'деректер жеткіліксіз');
  app.append(kp);
  // visitors per day: one series, no legend; a table view below
  const byDay = {}; days.forEach(x => { byDay[x.day] = x; });
  const last30 = []; for (let i = 29; i >= 0; i--) { const k = new Date(Date.parse(d.today + 'T12:00:00Z') - i * 864e5).toISOString().slice(0, 10); last30.push(byDay[k] || { day: k, visitors: 0, fresh: 0, returning: 0 }); }
  const mx = Math.max(1, ...last30.map(x => x.visitors)), ch = el('div', 'chart'), ax = el('div', 'axis');
  last30.forEach((x, i) => { const b = el('i', x.visitors ? '' : 'z'); b.style.height = Math.max(2, 100 * x.visitors / mx) + '%'; b.title = x.day + ': ' + x.visitors; ch.append(b); ax.append(el('span', '', i % 5 === 0 ? x.day.slice(5) : '')); });
  const tv = el('details'); tv.append(el('summary', '', 'Кесте түрінде'), table(['Күн', 'Барлығы', 'Жаңа', 'Қайта келген'], last30.slice().reverse().map(x => [x.day, x.visitors, x.fresh, x.returning])));
  app.append(section('Күніне неше браузер кірді (соңғы 30 күн, ең көбі ' + mx + ')', ch, ax, tv));
  // tour funnel
  const t = d.total, wel = t['welcome:shown'] || 0, f = [['Қош келдің картасы көрсетілді', wel], ['Картадағы «Бастау» басылды', t['welcome:start'] || 0], ['Экскурсия басталды (қайта бастау да)', t['tour:start'] || 0]];
  for (let i = 2; i <= 8; i++) f.push(['Экскурсия: ' + i + '-қадамға жетті', t['tour:step' + i] || 0]);
  f.push(['Экскурсия соңына дейін өтті', t['tour:done'] || 0]);
  const fb = bars(f, Math.max(1, ...f.map(x => x[1])), v => v + (wel ? ' · ' + pct(v, wel) : ''));
  app.append(section('Экскурсия', fb, el('p', 'note', '«Кейін» басқандар: ' + (t['welcome:later'] || 0) + '. Проценттер «Қош келдің» картасын көргендерге қатысты, ал экскурсияны қайта бастаған адам қайта есептеледі.')));
  // pages and modes
  const pg = group(t, 'page:'), modes = Object.keys(MODE), runs = group(t, 'run:'), fails = group(t, 'runfail:'), done = group(t, 'done:'), fbk = {};
  for (const k2 in t) if (k2.startsWith('fb:')) { const [, m, r] = k2.split(':'); (fbk[m] = fbk[m] || { up: 0, down: 0 })[r] = t[k2]; }
  const mrows = modes.map(m => [MODE[m], pg['mode.' + m] || 0, done[m] || 0, (fbk[m] || {}).up || 0, (fbk[m] || {}).down || 0]);
  app.append(section('Режимдер', table(['Режим', 'Ашылды', 'Аяқталды', '👍', '👎'], mrows), el('p', 'note', '«Аяқталды» дегеніміз сервер санаған аяқталған сессия (тым қысқасы санала бермейді).')));
  const prow = Object.keys(pg).filter(k2 => !k2.startsWith('mode.')).sort((a, b) => pg[b] - pg[a]).map(k2 => [PAGE[k2] || k2, pg[k2]]);
  app.append(section('Беттер', table(['Бет', 'Ашылды'], prow)));
  const ai = Object.keys(runs).concat(Object.keys(fails).filter(x => !(x in runs))).sort().map(x => [x, runs[x] || 0, fails[x] || 0]);
  app.append(section('ЖИ тапсырмалары', ai.length ? table(['Тапсырма', 'Сәтті', 'Қате'], ai) : el('p', 'note', 'Әзірге жоқ.')));
  // languages, install
  const lg = group(t, 'visit:'), inst = group(t, 'pwa:');
  const lr = ['kk', 'ru', 'en'].map(x => [({ kk: 'Қазақша', ru: 'Орысша', en: 'Ағылшынша' })[x], lg[x] || 0]);
  app.append(section('Тіл және орнату', bars(lr, 0, (v) => v + ' · ' + pct(v, lr.reduce((n, r) => n + r[1], 0))), el('p', 'note', 'Орнату ұсынысы: ' + (inst.prompt || 0) + ', орнатылды: ' + (inst.installed || 0) + ', қолданба ретінде ашылды: ' + (inst.standalone || 0))));
  // last comments
  const fl = el('div', 'fb'); const notes = (d.feedback || []).slice().reverse();
  notes.forEach(n => { const row = el('div'); row.append(el('span', '', (n.r > 0 ? '👍 ' : n.r < 0 ? '👎 ' : '') + (n.mode || n.kind || '') + ' ' + (n.lang || '')), el('br'), el('small', '', new Date(n.t).toLocaleString('kk-KZ') + (n.note ? ' · ' + n.note : ''))); fl.append(row); });
  app.append(section('Соңғы пікірлер', notes.length ? fl : el('p', 'note', 'Әзірге жоқ.')));
  $('#store').textContent = d.store === 'remote' ? 'сақтау: Upstash' : d.store === 'remote-down' ? 'Upstash қолжетімсіз!' : 'сақтау: файл (Free-де өшеді)'; $('#out').hidden = false;
}
async function open(tok) {
  const msg = $('#msg'); msg.textContent = '';
  try { const d = await load(tok); sessionStorage.setItem(KEY, tok); $('#gate').hidden = true; $('#app').hidden = false; render(d); }
  catch (e) { sessionStorage.removeItem(KEY); $('#gate').hidden = false; $('#app').hidden = true; msg.textContent = e.message; }
}
$('#go').onclick = () => open($('#tok').value.trim());
$('#tok').addEventListener('keydown', e => { if (e.key === 'Enter') open($('#tok').value.trim()); });
$('#out').onclick = () => { sessionStorage.removeItem(KEY); location.reload(); };
const saved = sessionStorage.getItem(KEY); if (saved) open(saved);
})();
