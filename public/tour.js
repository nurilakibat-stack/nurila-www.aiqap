/* AIQAP — guided tour (v3.4). No dependencies.
   1) A welcome card on the first visit, then an 8-step tour: dark page, a lit "hole" around the thing to look at, a blinking ring and a bobbing arrow.
   2) A short side panel the first time each mode (or the progress page) is opened; the (i) pill on the page opens it again.
   Everything is in kk / ru / en and follows the site language (<html lang>). Seen-flags live in localStorage: aiqap2:tour, aiqap2:minfo. */
(() => {
'use strict';
const W = window, D = document;
const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const lang = () => { const l = D.documentElement.lang; return l === 'ru' || l === 'en' ? l : 'kk'; };
const T = o => (o && (o[lang()] || o.kk)) || '';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem('aiqap2:' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('aiqap2:' + k, JSON.stringify(v)); } catch (e) {} }
};
const reduce = () => !!(W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ico = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const vis = e => { if (!e || !e.isConnected) return false; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
const firstVis = sel => $$(sel).find(vis) || null;
const unite = els => {
  const rs = els.filter(Boolean).map(e => e.getBoundingClientRect()); if (!rs.length) return null;
  const x1 = Math.min(...rs.map(r => r.left)), y1 = Math.min(...rs.map(r => r.top)), x2 = Math.max(...rs.map(r => r.right)), y2 = Math.max(...rs.map(r => r.bottom));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
};
const fixedish = e => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
const tk = (e, a) => { try { W.AIQAP_TRACK && W.AIQAP_TRACK(e, a); } catch (x) {} };
const authed = () => D.documentElement.dataset.auth === '1';

/* ---------- interface texts ---------- */
const UI = {
  next: { kk: 'Келесі', ru: 'Далее', en: 'Next' }, back: { kk: 'Артқа', ru: 'Назад', en: 'Back' },
  skip: { kk: 'Өткізіп жіберу', ru: 'Пропустить', en: 'Skip' }, close: { kk: 'Жабу', ru: 'Закрыть', en: 'Close' },
  replay: { kk: 'Экскурсия · 1 минут', ru: 'Экскурсия · 1 минута', en: 'Take the tour · 1 min' },
  replayD: { kk: 'Сайтпен қайта танысу', ru: 'Пройти знакомство заново', en: 'Take the tour again' },
  wEye: { kk: 'Қош келдің', ru: 'Добро пожаловать', en: 'Welcome' },
  wT: { kk: 'Сайтпен танысу: 1 минут', ru: 'Знакомство с сайтом: 1 минута', en: 'A one-minute tour' },
  wStart: { kk: 'Бастау', ru: 'Начать', en: 'Start' }, wLater: { kk: 'Кейін', ru: 'Позже', en: 'Later' },
  wNote: { kk: 'Кейін де басты беттегі «Экскурсия» сілтемесінен көруге болады.', ru: 'Позже её можно открыть по ссылке «Экскурсия» на главной.', en: 'You can open it later from the “Take the tour” link on the home page.' },
  mEye: { kk: 'Режим туралы', ru: 'О режиме', en: 'About this mode' }, mWhat: { kk: 'Бұл не?', ru: 'Что это?', en: 'What is it?' },
  mHow: { kk: 'Қалай жұмыс істейді', ru: 'Как это работает', en: 'How it works' }, mTip: { kk: 'Кеңес', ru: 'Совет', en: 'Tip' },
  mWhy: { kk: 'Неге тиімді', ru: 'Почему это работает', en: 'Why it works' }, mOk: { kk: 'Түсінікті, бастаймыз', ru: 'Понятно, начинаем', en: 'Got it, let’s go' },
  mPill: { kk: 'Қалай жұмыс істейді?', ru: 'Как это работает?', en: 'How it works' }
};
const wText = n => ({
  kk: n + ' қысқа қадамда көрсетеміз: Айқап дегеніміз не, қалай кіру, материал таңдау, Ai-Dos көмекшісі және оқу режимдері.',
  ru: 'Покажем за ' + n + ' коротких шагов: что такое Айқап, как войти, как выбрать материал, кто такой Ai-Dos и как работают режимы.',
  en: n + ' short steps: what AIQAP is, how to sign in, how to pick material, who Ai-Dos is, and how the learning modes work.'
});

/* ---------- the tour ---------- */
const firstRow = sel => { const c = $$(sel).filter(vis); if (!c.length) return []; const y = c[0].getBoundingClientRect().top; return c.filter(e => Math.abs(e.getBoundingClientRect().top - y) < 8); };
const STEPS = [
  { id: 'about', route: '#/', els: () => [firstVis('.hero h1'), firstVis('.hero .lead')],
    t: { kk: 'Айқап дегеніміз не?', ru: 'Что такое Айқап?', en: 'What is AIQAP?' },
    p: { kk: 'AIQAP — жауапты дайын беріп қоймай, ойлануды үйрететін ЖИ-репетитор. Атауы 1911 жылы шыққан алғашқы қазақ журналы «Айқаптан» алынған.', ru: 'AIQAP — ИИ-репетитор, который не выдаёт готовые ответы, а учит думать. Название — в честь первого казахского журнала «Айқап» (1911).', en: 'AIQAP is an AI tutor that teaches you to think instead of handing out answers. It is named after Aiqap, the first Kazakh magazine (1911).' },
    l: [{ kk: 'ЖИ сұрақ қояды, жауапты өзің табасың', ru: 'ИИ задаёт вопросы, ответ вы находите сами', en: 'The AI asks, you find the answer yourself' },
        { kk: 'Әр жауап екі қадамда тексеріледі: құрастыру, содан кейін дереккөзбен салыстыру', ru: 'Каждый ответ проверяется в два шага: составление, затем сверка с источниками', en: 'Every answer is checked in two steps: drafting, then comparing with sources' },
        { kk: 'Қазақша, орысша және ағылшынша', ru: 'На казахском, русском и английском', en: 'In Kazakh, Russian and English' }] },
  { id: 'lang', els: () => [firstVis('.hd .langs')],
    t: { kk: 'Тілді таңда', ru: 'Выберите язык', en: 'Pick a language' },
    p: { kk: 'Қаз / Рус / Eng батырмаларымен сайттың және ЖИ жауаптарының тілін ауыстырасың.', ru: 'Кнопками Қаз / Рус / Eng вы переключаете язык сайта и ответов ИИ.', en: 'The Қаз / Рус / Eng buttons switch the language of the site and of the AI’s answers.' } },
  { id: 'login', skip: authed, els: () => [firstVis('#loginBtn')],
    t: { kk: 'Кіру: прогресс жоғалмасын', ru: 'Вход: чтобы прогресс не терялся', en: 'Sign in to keep your progress' },
    p: { kk: 'Аккаунт ашсаң, прогресс, қатарынан оқыған күндерің мен деңгейің кез келген құрылғыда сақталады, рейтингке қосыласың.', ru: 'С аккаунтом прогресс, серия дней и уровень сохраняются на любом устройстве, а вы попадаете в рейтинг.', en: 'With an account your progress, daily streak and level are saved on any device, and you join the leaderboard.' },
    l: [{ kk: 'Тарих соңғы 30 күн сақталады', ru: 'История хранится последние 30 дней', en: 'History is kept for the last 30 days' },
        { kk: 'Кірмей де қолдана бересің, бірақ прогресс тек осы браузерде қалады', ru: 'Можно и без входа, но прогресс останется только в этом браузере', en: 'You can also use the site without signing in, but progress stays in this browser only' }] },
  { id: 'material', route: '#/material', els: () => firstRow('#tps .topic'),
    t: { kk: 'Материал таңда', ru: 'Выберите материал', en: 'Choose your material' },
    p: { kk: 'Дайын тақырыптардың бірін бас. Немесе «Өз материалым» қойындысында мәтін қойып, файл (Word, PDF, PowerPoint, сурет) жүктей аласың.', ru: 'Нажмите на одну из готовых тем. Или на вкладке «Свой материал» вставьте текст и загрузите файл (Word, PDF, PowerPoint, фото).', en: 'Tap one of the ready topics, or open “My material” to paste text and upload a file (Word, PDF, PowerPoint, photo).' },
    l: [{ kk: 'Сұрақтар таңдалған материал бойынша құрылады', ru: 'Вопросы строятся по выбранному материалу', en: 'Questions are built from the material you choose' },
        { kk: 'Тақырыпты төменнен іздеуге де болады', ru: 'Тему можно найти и через поиск ниже', en: 'You can also search for a topic below' }] },
  { id: 'aidos', els: () => [firstVis('#aiFab')],
    t: { kk: 'Ai-Dos — сенің көмекшің', ru: 'Ai-Dos — ваш помощник', en: 'Ai-Dos is your assistant' },
    p: { kk: 'Төменгі оң жақтағы осы батырма арқылы Ai-Dos-пен сөйлесесің. Сайт қалай жұмыс істейтінін сұра, ол келесі қадамды да ұсынады.', ru: 'Эта кнопка внизу справа открывает чат с Ai-Dos. Спросите, как работает сайт, — он подскажет и следующий шаг.', en: 'This button at the bottom right opens a chat with Ai-Dos. Ask how the site works; it also suggests your next step.' },
    l: [{ kk: 'Түсінбеген жерің болса, осы жерден сұра', ru: 'Что-то непонятно — спросите здесь', en: 'Stuck on something? Ask here' },
        { kk: 'Дайын сұрақтар тізімі чаттағы «?» батырмасында', ru: 'Готовые вопросы — под кнопкой «?» в чате', en: 'Ready-made questions sit under the “?” button in the chat' }] },
  { id: 'modes', route: '#/modes', els: () => [firstVis('.md-hero')],
    t: { kk: 'Режимдер: қайдан бастау керек?', ru: 'Режимы: с чего начать?', en: 'Modes: where to start?' },
    p: { kk: 'Қайсысын таңдарыңды білмесең, үлкен «Осыдан бастау» батырмасын бас: Ai-Dos өзі таңдайды. Төменде режимдер 3 топқа бөлінген.', ru: 'Не знаете, что выбрать, — нажмите большую кнопку «Начать отсюда»: Ai-Dos выберет сам. Ниже режимы разделены на 3 группы.', en: 'Not sure what to pick? Press the big “Start here” button and Ai-Dos chooses for you. The modes below come in 3 groups.' },
    l: [{ kk: 'Түсін: Сократ диалогы, кейс, Peer Instruction', ru: 'Пойми: сократовский диалог, кейс, Peer Instruction', en: 'Understand: Socratic dialogue, case, Peer Instruction' },
        { kk: 'Жатта: флэш-карточкалар, Recall / Фейнман', ru: 'Запомни: флэш-карточки, Recall / Фейнман', en: 'Memorise: flashcards, Recall / Feynman' },
        { kk: 'Тексер: диагностика, квиз, ойын', ru: 'Проверь: диагностика, квиз, игра', en: 'Check: diagnostic, quiz, game' },
        { kk: 'Әр режимді алғаш ашқанда қысқа түсіндірме шығады', ru: 'При первом открытии каждого режима появится краткая подсказка', en: 'A short explanation pops up the first time you open each mode' }] },
  { id: 'progress', els: () => [firstVis('#stBtn')],
    t: { kk: 'Прогресс пен рейтинг', ru: 'Прогресс и рейтинг', en: 'Progress and leaderboard' },
    p: { kk: 'Жалын — қатарынан неше күн оқығаның. Ұпай жинап, деңгейің өседі, апталық рейтингте басқалармен салыстырасың.', ru: 'Пламя — сколько дней подряд вы занимаетесь. Копите очки, растите в уровне и сравнивайте себя с другими в недельном рейтинге.', en: 'The flame counts the days in a row you study. Earn points, level up and compare yourself in the weekly leaderboard.' },
    l: [{ kk: 'Қателерің «Прогресс» бетінде журналға түсіп, қайталау карточкасына айналады', ru: 'Ошибки попадают в журнал на странице «Прогресс» и становятся карточками для повторения', en: 'Mistakes go into a log on the Progress page and turn into review cards' },
        { kk: 'Күн сайын аз-аздан оқу — сирек ұзақ оқудан тиімді', ru: 'Заниматься понемногу каждый день эффективнее, чем редко и подолгу', en: 'Studying a little every day beats rare long sessions' }] },
  { id: 'finish', els: null, fin: true,
    t: { kk: 'Дайынсың! Диагностикадан баста', ru: 'Готово! Начните с диагностики', en: 'You’re ready! Start with the diagnostic' },
    p: { kk: '5 сұрақ деңгейіңді көрсетеді, ал Ai-Dos келесі қадамды ұсынады. Экскурсияны кез келген уақытта басты беттегі «Экскурсия» сілтемесінен немесе «?» терезесінен қайта көруге болады.', ru: '5 вопросов покажут ваш уровень, а Ai-Dos предложит следующий шаг. Экскурсию можно пройти заново по ссылке «Экскурсия» на главной или в окне «?».', en: '5 questions show your level and Ai-Dos suggests the next step. You can replay the tour from the “Take the tour” link on the home page or from the “?” window.' },
    a: [{ id: 'diag', cls: 'btn big', go: '#/mode/diag', t: { kk: 'Диагностикадан бастау', ru: 'Начать с диагностики', en: 'Start the diagnostic' } },
        { id: 'mat', cls: 'btn3', go: '#/material', t: { kk: 'Материал таңдау', ru: 'Выбрать материал', en: 'Choose material' } }] }
];
const steps = () => STEPS.filter(s => !(s.skip && s.skip()));

const S = { on: false, i: 0, list: [], root: null, hole: null, arrow: null, card: null, step: null, prev: null, timers: [], token: 0 };

function build() {
  const r = D.createElement('div'); r.className = 'tr first'; r.id = 'tr';
  r.innerHTML = '<div class="tr-shield"></div><div class="tr-hole"></div>' +
    '<div class="tr-arrow" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M32 60V8M32 8L12 30M32 8l20 22" fill="none" stroke="#0B4F4C" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 60V8M32 8L12 30M32 8l20 22" fill="none" stroke="#F3C969" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
    '<div class="tr-card" role="dialog" aria-modal="true" aria-labelledby="trT" aria-describedby="trP" tabindex="-1"></div>';
  D.body.append(r);
  S.root = r; S.hole = $('.tr-hole', r); S.arrow = $('.tr-arrow', r); S.card = $('.tr-card', r);
}

function card() {
  const st = S.step, n = S.list.length, i = S.i;
  const dots = S.list.map((_, k) => '<i class="' + (k === i ? 'on' : k < i ? 'dn' : '') + '"></i>').join('');
  const lis = st.l ? '<ul class="tr-ul">' + st.l.map(x => '<li>' + esc(T(x)) + '</li>').join('') + '</ul>' : '';
  let act;
  if (st.fin) act = '<div class="tr-fin">' + st.a.map(a => '<button type="button" class="' + a.cls + '" data-tr="go" data-go="' + a.go + '">' + esc(T(a.t)) + '</button>').join('') + '</div>' +
    '<div class="tr-act"><button type="button" class="tr-skip" data-tr="back">' + esc(T(UI.back)) + '</button><span class="sp"></span><button type="button" class="tr-skip" data-tr="skip">' + esc(T(UI.close)) + '</button></div>';
  else act = '<div class="tr-act"><button type="button" class="tr-skip" data-tr="skip">' + esc(T(UI.skip)) + '</button><span class="sp"></span>' +
    (i > 0 ? '<button type="button" class="btn3" data-tr="back">' + esc(T(UI.back)) + '</button>' : '') + '<button type="button" class="btn" data-tr="next">' + esc(T(UI.next)) + ico('ir') + '</button></div>';
  S.card.innerHTML = '<div class="tr-top"><span class="tr-n">' + (i + 1) + ' / ' + n + '</span><span class="tr-dots" aria-hidden="true">' + dots + '</span>' +
    '<button type="button" class="tr-x" data-tr="skip" aria-label="' + esc(T(UI.close)) + '"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>' +
    '<h2 class="tr-t" id="trT">' + esc(T(st.t)) + '</h2><p class="tr-p" id="trP">' + esc(T(st.p)) + '</p>' + lis + act;
}

function layout(fit) {
  if (!S.on) return;
  const st = S.step, vw = innerWidth, vh = innerHeight, mob = vw < 640, c = S.card, root = S.root;
  const els = st.els ? st.els().filter(Boolean) : [];
  let b = els.length ? unite(els) : null;
  root.classList.toggle('nohole', !b); root.classList.toggle('mob', mob);
  c.style.left = c.style.top = ''; S.arrow.style.display = 'none';
  if (!b) { root.classList.remove('top'); return; }
  const ch = c.offsetHeight, cw = c.offsetWidth, pad = 8;
  if (mob) root.classList.toggle('top', b.y + b.h / 2 > vh * 0.55);
  const topSheet = mob && root.classList.contains('top');
  if (fit && !els.every(fixedish)) {                                   // bring the target into the free part of the screen
    const hd = $('.hd'), lo = (topSheet ? ch + 84 : (hd ? hd.getBoundingClientRect().bottom : 0) + 14), hi = topSheet ? vh - 20 : (mob ? vh - ch - 84 : vh - 24);
    let dy = 0;
    if (b.y < lo) dy = b.y - lo; else if (b.y + b.h > hi) dy = Math.min(b.y + b.h - hi, b.y - lo);
    if (Math.abs(dy) > 1) { scrollBy(0, dy); b = unite(els); }
  }
  if (fit && !mob && !els.every(fixedish)) {                           // nowhere beside the target for the card: lift the target to the top of the screen
    const q = unite(els), AR0 = 52, m0 = 14, p0 = 8, hdb = ($('.hd') ? $('.hd').getBoundingClientRect().bottom : 0) + 24;
    const ok = q.y + q.h + p0 + AR0 + 8 + ch + m0 <= vh || q.y - p0 - AR0 - 8 - ch - m0 >= 0 || q.x + q.w + p0 + AR0 + 8 + cw + m0 <= vw || q.x - p0 - AR0 - 8 - cw - m0 >= 0;
    if (!ok && q.y > hdb + 1) { scrollBy(0, q.y - hdb); b = unite(els); }
  }
  const hx = b.x - pad, hy = b.y - pad, hw = b.w + pad * 2, hh = b.h + pad * 2;
  const rad = Math.min(30, (parseFloat(getComputedStyle(els[0]).borderTopLeftRadius) || 12) + pad);
  Object.assign(S.hole.style, { left: hx + 'px', top: hy + 'px', width: hw + 'px', height: hh + 'px', borderRadius: (els.length > 1 ? 18 : rad) + 'px' });
  const AR = 52, cx = hx + hw / 2, cy = hy + hh / 2, m = 14, a = S.arrow;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const arrow = (x, y, rot) => { a.style.display = 'block'; a.style.left = x + 'px'; a.style.top = y + 'px'; a.style.setProperty('--rot', rot + 'deg'); };
  if (mob) {                                                          // the card is a sheet at the bottom (or the top) of the screen
    if (topSheet) { if (hy - AR - 6 > ch + 14) arrow(clamp(cx - AR / 2, 8, vw - AR - 8), hy - AR - 4, 180); }
    else if (hy + hh + AR + 8 < vh - ch - 8) arrow(clamp(cx - AR / 2, 8, vw - AR - 8), hy + hh + 4, 0);
    else if (hy - AR - 4 > 70) arrow(clamp(cx - AR / 2, 8, vw - AR - 8), hy - AR - 4, 180);
    return;
  }
  const fits = {
    b: hy + hh + AR + 8 + ch + m <= vh, t: hy - AR - 8 - ch - m >= 0,
    r: hx + hw + AR + 8 + cw + m <= vw, l: hx - AR - 8 - cw - m >= 0
  };
  const side = ['b', 't', 'r', 'l'].find(k => fits[k]);
  if (side === 'b') { arrow(clamp(cx - AR / 2, 8, vw - AR - 8), hy + hh + 4, 0); c.style.left = clamp(cx - cw / 2, m, vw - cw - m) + 'px'; c.style.top = (hy + hh + AR + 8) + 'px'; }
  else if (side === 't') { arrow(clamp(cx - AR / 2, 8, vw - AR - 8), hy - AR - 4, 180); c.style.left = clamp(cx - cw / 2, m, vw - cw - m) + 'px'; c.style.top = (hy - AR - 8 - ch) + 'px'; }
  else if (side === 'r') { arrow(hx + hw + 4, clamp(cy - AR / 2, 8, vh - AR - 8), -90); c.style.left = (hx + hw + AR + 8) + 'px'; c.style.top = clamp(cy - ch / 2, m, vh - ch - m) + 'px'; }
  else if (side === 'l') { arrow(hx - AR - 4, clamp(cy - AR / 2, 8, vh - AR - 8), 90); c.style.left = (hx - AR - 8 - cw) + 'px'; c.style.top = clamp(cy - ch / 2, m, vh - ch - m) + 'px'; }
  else { c.style.left = clamp(vw / 2 - cw / 2, m, vw - cw - m) + 'px'; c.style.top = (vh - ch - m) + 'px'; }     // the target is too big: the card sits at the bottom
}

const settle = fit => { S.timers.forEach(clearTimeout); S.timers = [260, 650, 1100].map(ms => setTimeout(() => layout(fit), ms)); };

async function show(i) {
  const my = ++S.token; S.i = Math.max(0, Math.min(i, S.list.length - 1)); S.step = S.list[S.i];
  const st = S.step; S.root.classList.add('busy'); card(); tk('tour', 'step' + (S.i + 1));
  if (st.route) {
    const cur = location.hash || '#/', same = (cur === '#/' || cur === '') && st.route === '#/' || cur === st.route;
    if (!same) {
      await new Promise(res => { const f = () => { D.removeEventListener('aiqap:page', f); res(); }; D.addEventListener('aiqap:page', f); setTimeout(res, 1600); location.hash = st.route; });
      if (my !== S.token || !S.on) return;
    }
    scrollTo(0, 0);
  }
  if (st.els) { for (let k = 0; k < 24 && !st.els().filter(Boolean).length; k++) { await sleep(80); if (my !== S.token || !S.on) return; } }
  S.root.classList.remove('busy'); layout(true); settle(true);
  requestAnimationFrame(() => { S.root.classList.remove('first'); const pb = $('[data-tr=next],[data-tr=go]', S.card); if (pb) pb.focus({ preventScroll: true }); });
}

function onKey(e) {
  if (!S.on) return;
  if (e.key === 'Escape') { e.preventDefault(); finish('skip'); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  else if (e.key === 'Tab') {
    const f = $$('button', S.card).filter(vis); if (!f.length) return;
    const k = f.indexOf(D.activeElement);
    if (e.shiftKey && (k <= 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (k === f.length - 1 || k < 0)) { e.preventDefault(); f[0].focus(); }
  }
}
const onResize = () => { if (S.on) layout(false); };
D.addEventListener('keydown', e => {                                     // welcome card: Esc = later, Tab stays inside
  const w = $('#tw'); if (!w || S.on) return;
  if (e.key === 'Escape') { e.preventDefault(); closeWelcome(); }
  else if (e.key === 'Tab') { const f = $$('button', w); const k = f.indexOf(D.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (k === f.length - 1 || k < 0)) { e.preventDefault(); f[0].focus(); } }
}, true);
function go(d) { const n = S.i + d; if (n < 0) return; if (n >= S.list.length) { finish('done'); return; } show(n); }

function start() {
  if ($('#tw')) tk('welcome', 'start');
  closeWelcome(true); closeMode(true);
  if (S.on) return;
  S.list = steps(); S.on = true; S.prev = D.activeElement; build();
  tk('tour', 'start');
  D.addEventListener('keydown', onKey, true); addEventListener('resize', onResize); addEventListener('scroll', onResize, { passive: true });
  show(0);
}
function finish(kind, dest) {
  if (!S.on) return;
  S.on = false; S.token++; S.timers.forEach(clearTimeout);
  D.removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize); removeEventListener('scroll', onResize);
  tk('tour', kind === 'done' ? 'done' : 'skip' + (S.i + 1));
  LS.set('tour', kind); if (S.root) S.root.remove(); S.root = null;
  if (dest) location.hash = dest; else if (S.prev && S.prev.focus) { try { S.prev.focus({ preventScroll: true }); } catch (e) {} }
}

/* ---------- the welcome card (first visit only) ---------- */
let welcomed = false;
function showWelcome() {
  if ($('#tw') || S.on) return; welcomed = true;
  const n = steps().length, r = D.createElement('div'); r.className = 'tw'; r.id = 'tw';
  r.innerHTML = '<div class="tw-dim"></div><div class="tw-card" role="dialog" aria-modal="true" aria-labelledby="twT" tabindex="-1"><span class="tw-ic">' + ico('lg-icon') + '</span>' +
    '<p class="tw-eye">' + esc(T(UI.wEye)) + '</p><h2 id="twT">' + esc(T(UI.wT)) + '</h2><p>' + esc(T(wText(n))) + '</p>' +
    '<div class="tw-act"><button type="button" class="btn big glowbtn" data-tw="start">' + esc(T(UI.wStart)) + ico('ir') + '</button><button type="button" class="btn3 big" data-tw="later">' + esc(T(UI.wLater)) + '</button></div>' +
    '<p class="tw-note">' + esc(T(UI.wNote)) + '</p></div>';
  tk('welcome', 'shown');
  D.body.append(r); S.prevW = D.activeElement; const b = $('[data-tw=start]', r); if (b) b.focus({ preventScroll: true });
}
function closeWelcome(keep) { const r = $('#tw'); if (!r) return; r.remove(); if (!keep) { if (!LS.get('tour')) tk('welcome', 'later'); LS.set('tour', LS.get('tour') || 'later'); } }

/* ---------- mode / page side panel ---------- */
const MI = {
  diag: { s: [{ kk: '«Бастау» батырмасын бас: ЖИ 5 қысқа сұрақ қояды.', ru: 'Нажмите «Начать»: ИИ задаст 5 коротких вопросов.', en: 'Press Start: the AI asks 5 short questions.' },
              { kk: 'Әр сұраққа бір жауап таңдайсың. Жауабыңа қарай келесі сұрақ оңайлайды немесе қиындайды.', ru: 'На каждый вопрос выберите один ответ. Следующий станет проще или сложнее — в зависимости от вашего ответа.', en: 'Pick one answer per question. The next one gets easier or harder depending on your answer.' },
              { kk: 'Соңында деңгейің мен әлсіз тақырыптарың шығады, Ai-Dos келесі қадамды ұсынады.', ru: 'В конце вы увидите уровень и слабые темы, а Ai-Dos предложит следующий шаг.', en: 'At the end you see your level and weak topics, and Ai-Dos suggests what to do next.' }],
          tip: { kk: 'Болжап белгілегеннен гөрі шынайы жауап бер: нәтиже сонда ғана дәл шығады.', ru: 'Отвечайте честно, а не наугад: только тогда результат будет точным.', en: 'Answer honestly rather than guessing; that is what makes the result accurate.' } },
  socratic: { s: [{ kk: 'ЖИ материал бойынша бірінші сұрағын қояды.', ru: 'ИИ задаёт первый вопрос по материалу.', en: 'The AI asks the first question about your material.' },
                  { kk: 'Өз сөзіңмен жауап жазасың.', ru: 'Вы отвечаете своими словами.', en: 'You answer in your own words.' },
                  { kk: 'ЖИ жауапты айтып қоймайды, келесі бағыттаушы сұрақты қояды, сөйтіп қатеңді өзің табасың.', ru: 'ИИ не подсказывает ответ, а задаёт наводящий вопрос — так вы сами находите ошибку.', en: 'The AI does not give the answer; it asks a guiding question so you spot the mistake yourself.' }],
              tip: { kk: 'Бір сөзбен емес, 1–2 сөйлеммен жауап бер: сонда ЖИ ойыңды дәлірек түсінеді.', ru: 'Отвечайте не одним словом, а 1–2 предложениями: так ИИ точнее поймёт вашу мысль.', en: 'Answer in 1–2 sentences, not one word, so the AI can follow your thinking.' } },
  case: { s: [{ kk: 'ЖИ мектептегі педагогикалық жағдаят ұсынады.', ru: 'ИИ предлагает педагогическую ситуацию из школы.', en: 'The AI presents a classroom situation.' },
              { kk: 'Сен өз шешіміңді жазасың.', ru: 'Вы пишете своё решение.', en: 'You write your solution.' },
              { kk: 'ЖИ шешімнің күшті және әлсіз жағын көрсетіп, қосымша сұрақ қояды.', ru: 'ИИ показывает сильные и слабые стороны решения и задаёт уточняющий вопрос.', en: 'The AI points out strengths and weaknesses and asks a follow-up question.' }],
          tip: { kk: 'Нақты жаз: не істейсің, неліктен және қандай нәтиже күтесің.', ru: 'Пишите конкретно: что вы сделаете, почему и какого результата ждёте.', en: 'Be specific: what you would do, why, and what result you expect.' } },
  peer: { s: [{ kk: 'Сұрақ шығады: өз жауабыңды таңдап, дәлелдейсің.', ru: 'Появляется вопрос: вы выбираете ответ и обосновываете его.', en: 'A question appears: you choose an answer and defend it.' },
              { kk: 'ЖИ қарсы пікір айтады.', ru: 'ИИ приводит контраргумент.', en: 'The AI raises a counter-argument.' },
              { kk: 'Қарсы уәжге жауап беріп, пікіріңді сақтайсың немесе өзгертесің.', ru: 'Вы отвечаете на контраргумент и сохраняете или меняете позицию.', en: 'You respond, then keep or change your position.' }],
          tip: { kk: 'Пікірді өзгерту әлсіздік емес: дәлел күшті болса, өзгерткенің дұрыс.', ru: 'Изменить мнение — не слабость: если довод сильный, это правильно.', en: 'Changing your mind is not weakness; if the argument is strong, it is the right call.' } },
  flash: { s: [{ kk: 'Карточканың бір жағында сұрақ тұрады.', ru: 'На одной стороне карточки — вопрос.', en: 'One side of the card shows a question.' },
               { kk: 'Алдымен жауапты есіңе түсір, содан кейін карточканы аудар.', ru: 'Сначала вспомните ответ, потом переверните карточку.', en: 'Recall the answer first, then flip the card.' },
               { kk: 'Қаншалықты білгеніңді белгілейсің: білмегенің жиі, білетінің сирек қайталанады.', ru: 'Отметьте, насколько вы знали ответ: незнакомое покажется чаще, знакомое — реже.', en: 'Mark how well you knew it: what you missed comes back sooner, what you know comes back later.' }],
           tip: { kk: 'Аударар алдында жауапты дауыстап айтып көр, сонда жақсы есте қалады.', ru: 'Скажите ответ вслух до переворота: так он лучше запоминается.', en: 'Say the answer out loud before flipping; it sticks better.' } },
  quiz: { s: [{ kk: '«Бастау» батырмасын бас: материал бойынша қысқа тест басталады.', ru: 'Нажмите «Начать»: начнётся короткий тест по материалу.', en: 'Press Start for a short test on your material.' },
              { kk: 'Әр сұраққа бір жауап таңдайсың.', ru: 'На каждый вопрос выберите один ответ.', en: 'Choose one answer for each question.' },
              { kk: 'Соңында нәтиже мен әлсіз тақырыптар шкаласы шығады, қателерің «Прогреске» түседі.', ru: 'В конце — результат и шкала слабых тем, а ошибки попадают в «Прогресс».', en: 'You get a score and a weak-topic scale, and mistakes go to Progress.' }],
          tip: { kk: 'Қате жауап — жаман емес: ол келесі қайталауға дайын карточкаға айналады.', ru: 'Ошибка — не беда: она превращается в карточку для следующего повторения.', en: 'A wrong answer is useful: it turns into a card for your next review.' } },
  game: { s: [{ kk: 'Үш ойынның бірін таңда: «Жүгіру», «Асық» немесе «Ләңгі».', ru: 'Выберите игру: «Бег», «Асык» или «Лянги».', en: 'Pick a game: Run, Asyk or Langi.' },
              { kk: 'Сұрақ шығады: дұрыс жауапты таңдап, жүгіріп, асық атып немесе ләңгі тебіп ұпай жинайсың.', ru: 'Появляется вопрос: выбирайте верный ответ — бегите, бейте по асыкам или пинайте лянги и копите очки.', en: 'A question appears: pick the right answer to run, hit the asyk or kick the langi and earn points.' },
              { kk: 'Соңында ұпайың мен нәтижең шығады; сұрақтар таңдаған материалыңнан алынады.', ru: 'В конце вы увидите очки и результат; вопросы берутся из вашего материала.', en: 'At the end you see your score; the questions come from your material.' }],
          tip: { kk: 'Асықпа: ұпайды жылдамдық емес, дұрыс жауап көбейтеді.', ru: 'Не спешите: очки приносит верный ответ, а не скорость.', en: 'No need to rush: points come from correct answers, not speed.' } },
  feynman: { s: [{ kk: 'Тақырыптың бір аспектісін таңдайсың.', ru: 'Выберите один аспект темы.', en: 'Choose one aspect of the topic.' },
                 { kk: 'Материалға қарамай, білгеніңді жазасың.', ru: 'Не подглядывая в материал, запишите всё, что помните.', en: 'Without looking at the material, write what you remember.' },
                 { kk: 'ЖИ нені дұрыс айтқаныңды және нені қалдырғаныңды көрсетеді.', ru: 'ИИ покажет, что вы сказали верно, а что упустили.', en: 'The AI shows what you got right and what you left out.' }],
             tip: { kk: 'Сыныптасыңа түсіндіріп тұрғандай, қарапайым сөзбен жаз.', ru: 'Пишите простыми словами, как будто объясняете однокласснику.', en: 'Use plain words, as if explaining it to a classmate.' } },
  progress: { s: [{ kk: 'Әлсіз тақырыптарың мен деңгейің көрінеді.', ru: 'Здесь видны слабые темы и ваш уровень.', en: 'You see your weak topics and your level.' },
                  { kk: 'Қателер журналында әр қате қайталау карточкасына айналады, кесте қашан қайталауды айтады.', ru: 'В журнале ошибок каждая ошибка становится карточкой, а график подскажет, когда повторять.', en: 'In the mistake log each mistake becomes a card, and the schedule says when to review it.' },
                  { kk: 'Қатарынан оқыған күндерің (жалын) мен апталық рейтинг те осы жерде.', ru: 'Здесь же серия дней (пламя) и недельный рейтинг.', en: 'Your daily streak (the flame) and the weekly leaderboard are here too.' }],
              tip: { kk: 'Күн сайын аз-аздан оқу — сирек ұзақ оқудан тиімді.', ru: 'Заниматься понемногу каждый день эффективнее, чем редко и подолгу.', en: 'A little every day beats rare long sessions.' } }
};
const modeData = id => (W.AIQAP_MODES || {})[id] || null;
function closeMode(quick) {
  const r = $('#mi'); if (!r) return; D.removeEventListener('keydown', miKey, true);
  const back = S.prevM; if (quick) r.remove(); else { r.classList.add('out'); setTimeout(() => r.remove(), 260); }
  if (back && back.focus && back.isConnected) { try { back.focus({ preventScroll: true }); } catch (e) {} }
}
function miKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMode(); } else if (e.key === 'Tab') { const f = $$('button', $('#mi')).filter(vis); if (!f.length) return; const k = f.indexOf(D.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (k === f.length - 1 || k < 0)) { e.preventDefault(); f[0].focus(); } } }
function openMode(id, auto) {
  const c = MI[id], m = modeData(id); if (!c || !m || S.on || $('#tw')) return;
  closeMode(true); S.prevM = D.activeElement;
  const seen = LS.get('minfo') || {}; seen[id] = 1; LS.set('minfo', seen);
  const r = D.createElement('div'); r.className = 'mi'; r.id = 'mi';
  r.innerHTML = '<div class="mi-dim" data-mi="x"></div><aside class="mi-pan" role="dialog" aria-modal="true" aria-labelledby="miT" tabindex="-1">' +
    '<header><span class="mi-ic">' + ico(m.ic) + '</span><div><small>' + esc(T(UI.mEye)) + '</small><h2 id="miT">' + esc(T(m.t)) + '</h2></div>' +
    '<button type="button" class="mi-x" data-mi="x" aria-label="' + esc(T(UI.close)) + '"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></header>' +
    '<section><h3>' + esc(T(UI.mWhat)) + '</h3><p>' + esc(T(m.i)) + '</p></section>' +
    '<section><h3>' + esc(T(UI.mHow)) + '</h3><ol>' + c.s.map(x => '<li>' + esc(T(x)) + '</li>').join('') + '</ol></section>' +
    '<section class="tip"><h3>' + esc(T(UI.mTip)) + '</h3><p>' + esc(T(c.tip)) + '</p></section>' +
    (m.b ? '<p class="why"><b>' + esc(T(UI.mWhy)) + ':</b> ' + esc(T(m.b)) + '</p>' : '') +
    '<button type="button" class="btn big" data-mi="x">' + esc(T(UI.mOk)) + '</button></aside>';
  D.body.append(r); D.addEventListener('keydown', miKey, true);
  const b = $('.btn', r); if (b) b.focus({ preventScroll: true });
}

/* ---------- small additions to pages ---------- */
function decorate(route) {
  if (!route) return;
  if (route.name === 'home') {
    const cta = $('.hero .cta'); if (cta && !$('.tr-link')) { const p = D.createElement('p'); p.className = 'tr-link'; p.innerHTML = '<button type="button" data-tour="start"><span class="pl" aria-hidden="true">▶</span>' + esc(T(UI.replay)) + '</button>'; cta.parentElement.append(p); }
  }
  const id = route.name === 'mode' ? route.id : route.name === 'progress' ? 'progress' : null;
  if (id && MI[id] && !$('.minfo')) {
    const host = $('.xmeta') || $('.ph .lead') || $('.ph');
    if (host) { const b = D.createElement('button'); b.type = 'button'; b.className = 'minfo'; b.dataset.minfo = id; b.innerHTML = '<span class="pl" aria-hidden="true">i</span>' + esc(T(UI.mPill)); if (host.classList.contains('lead')) host.after(b); else host.append(b); }
  }
}
function onPage(route) {
  decorate(route);
  const open = () => !S.on && !$('#tw') && !$('#mi') && $('#ov') && $('#ov').hidden;
  if (route.name === 'home' && !LS.get('tour') && !welcomed) setTimeout(() => { if (W.AIQAP_ROUTE && W.AIQAP_ROUTE.name === 'home' && !LS.get('tour') && open()) showWelcome(); }, 1500);
  const id = route.name === 'mode' ? route.id : route.name === 'progress' ? 'progress' : null;
  if (id && MI[id] && !(LS.get('minfo') || {})[id]) setTimeout(() => { const r = W.AIQAP_ROUTE; if (r && ((r.name === 'mode' && r.id === id) || (r.name === 'progress' && id === 'progress')) && open()) openMode(id, true); }, 650);
}

/* ---------- events ---------- */
D.addEventListener('click', e => {
  const t = e.target;
  const tr = t.closest && t.closest('[data-tr]');
  if (tr && S.on) { const a = tr.dataset.tr; if (a === 'next') go(1); else if (a === 'back') go(-1); else if (a === 'skip') finish('skip'); else if (a === 'go') finish('done', tr.dataset.go); return; }
  const tw = t.closest && t.closest('[data-tw]');
  if (tw) { if (tw.dataset.tw === 'start') { start(); } else { closeWelcome(); } return; }
  const mi = t.closest && t.closest('[data-mi]'); if (mi) { closeMode(); return; }
  const mf = t.closest && t.closest('[data-minfo]'); if (mf) { openMode(mf.dataset.minfo); return; }
  const ts = t.closest && t.closest('[data-tour]');
  if (ts) { const cl = $('#dlg [data-close]'); if (cl && !$('#ov').hidden) cl.click(); start(); }
});
new MutationObserver(() => { if (S.on && S.card) { card(); layout(false); } }).observe(D.documentElement, { attributes: true, attributeFilter: ['lang'] });
new MutationObserver(() => {                                           // the “?” (Айқап) window gets a replay button
  const m = $('#dlg .aqbox .mact'); if (m && !m.querySelector('[data-tour]')) m.insertAdjacentHTML('afterbegin', '<button type="button" class="btn2" data-tour="start">▶ ' + esc(T(UI.replayD)) + '</button>');
}).observe($('#dlg') || D.body, { childList: true });
D.addEventListener('aiqap:page', e => onPage(e.detail || {}));
W.AIQAP_TOUR = { start, openMode, reset() { try { localStorage.removeItem('aiqap2:tour'); localStorage.removeItem('aiqap2:minfo'); } catch (e) {} } };
if (W.AIQAP_ROUTE) onPage(W.AIQAP_ROUTE);
})();
