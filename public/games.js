/* AIQAP v2.8 — Қазақ ойындары: Жүгіру, Асық, Ләңгі.
   Stand-alone engine (no dependencies): window.AIQAP_GAMES = { menu(box, cfg), play(box, cfg) }.
   The questions come from the app (the same pool as the Quiz); points for the account are computed by the server. */
(function () {
  'use strict';
  var W = window, TAU = Math.PI * 2;

  /* ---------- the "Game" mode joins the modes list (before app.js reads it) ---------- */
  if (W.AIQAP_MODES && !W.AIQAP_MODES.game) {
    W.AIQAP_MODES.game = {
      ic: 'i9',
      t: { kk: 'Ойын', ru: 'Игра', en: 'Game' },
      d: { kk: 'Жүгіріп, асық пен ләңгі ойнап сұраққа жауап бер', ru: 'Отвечайте на вопросы, бегая и играя в асык и лянги', en: 'Answer questions while running or playing asyk and langi' },
      i: { kk: 'Квиздегі сұрақтар ойынға айналады. «Жүгіру»: жолда жүгіріп, дұрыс жауап жазылған қақпадан өтесің. «Асық»: сақаны лақтырып, дұрыс жауап тұрған асыққа тигізесің. «Ләңгі»: ләңгіні дұрыс жауапқа тептіресің. Дұрыс жауап қатар келсе, ұпай еселенеді.', ru: 'Вопросы квиза превращаются в игру. «Бег»: бежите по дороге и проходите через ворота с верным ответом. «Асык»: бросаете сака в асык с правильным ответом. «Лянги»: направляете лянги к верному ответу. Серия верных ответов подряд умножает очки.', en: 'The quiz questions turn into a game. "Run": race down the road and pass through the gate with the right answer. "Asyk": throw the saka at the knucklebone that carries the right answer. "Langi": kick the langi towards the right answer. A streak of right answers multiplies your points.' },
      b: { kk: 'Геймификация: ойын элементтері ынтаны арттырады, ал сұраққа жауап беру (retrieval practice) білімді бекітеді.', ru: 'Геймификация повышает вовлечённость, а ответы на вопросы (retrieval practice) закрепляют знания.', en: 'Gamification raises engagement, and answering questions (retrieval practice) strengthens memory.' }
    };
    var ord = W.AIQAP_MODE_ORDER;
    if (ord && ord.indexOf('game') < 0) ord.splice(Math.max(0, ord.indexOf('quiz')) + 1, 0, 'game');
  }

  /* ---------- texts (index 0 = kk, 1 = ru, 2 = en) ---------- */
  var S = {
    menuT: ['Қазақ ойындары', 'Казахские игры', 'Kazakh games'],
    menuP: ['Квиздегі сұрақтарға ойнап жауап бер. Дұрыс жауап қатар келсе, ұпай ×1-ден ×5-ке дейін еселенеді.', 'Отвечайте на вопросы квиза в игре. Серия верных ответов подряд умножает очки от ×1 до ×5.', 'Answer the quiz questions in a game. A streak of right answers multiplies the points from ×1 up to ×5.'],
    play: ['Ойнау', 'Играть', 'Play'],
    nRun: ['Жүгіру', 'Бег', 'Run'], dRun: ['Жолда жүгіріп, дұрыс жауап жазылған қақпадан өт', 'Бегите по дороге и проходите через ворота с верным ответом', 'Race down the road and pass through the gate with the right answer'],
    nAsyk: ['Асық', 'Асык', 'Asyk'], dAsyk: ['Сақаны лақтырып, дұрыс жауап тұрған асыққа тигіз', 'Бросьте сака в асык с правильным ответом', 'Throw the saka at the knucklebone with the right answer'],
    nLangi: ['Ләңгі', 'Лянги', 'Langi'], dLangi: ['Ләңгіні дұрыс жауапқа тептір, жылдам болса ұпай көп', 'Направьте лянги к верному ответу, чем быстрее, тем больше очков', 'Kick the langi to the right answer, the faster the more points'],
    hRun: ['← → пернелері, 1·2·3, батырмалар немесе сырғыту арқылы жолақты ауыстыр.', 'Меняйте полосу стрелками ← →, клавишами 1·2·3, кнопками или свайпом.', 'Change lanes with ← →, keys 1·2·3, the buttons or a swipe.'],
    hAsyk: ['Нысана жүгіріп тұрады. Дұрыс сәтте «Лақтыру» (бос орын немесе басу) бас. Дәлірек тисең, ұпай көп.', 'Прицел движется. В нужный момент нажмите «Бросить» (пробел или касание). Чем точнее, тем больше очков.', 'The aim sweeps from side to side. Press "Throw" (space or tap) at the right moment. The closer to the centre, the more points.'],
    hLangi: ['Жауапты бас немесе 1–4 пернесін бас: ләңгі соған ұшады. Қатар дұрыс болса, ұпай көп.', 'Нажмите на ответ или клавишу 1–4: лянги полетит к нему. Серия верных ответов даёт больше очков.', 'Tap an answer or press 1–4: the langi flies to it. A streak of right answers earns more.'],
    score: ['Ұпай', 'Очки', 'Score'], combo: ['Комбо', 'Серия', 'Streak'], q: ['Сұрақ', 'Вопрос', 'Question'],
    pause: ['Кідірту', 'Пауза', 'Pause'], resume: ['Жалғастыру үшін бас', 'Нажмите, чтобы продолжить', 'Tap to continue'],
    left: ['Солға', 'Влево', 'Left'], right: ['Оңға', 'Вправо', 'Right'], lane: ['Жолақ', 'Полоса', 'Lane'],
    throwB: ['Лақтыру', 'Бросить', 'Throw'], kickH: ['1–4 пернесі немесе жауапты бас', 'Клавиши 1–4 или нажмите на ответ', 'Keys 1–4 or tap an answer'],
    ok: ['Дұрыс!', 'Верно!', 'Right!'], no: ['Қате.', 'Неверно.', 'Not quite.'], answerIs: ['Дұрыс жауап', 'Верный ответ', 'The right answer is'],
    perfect: ['Дәл тиді!', 'Точно в цель!', 'Bullseye!'], fast: ['Жылдам!', 'Быстро!', 'Fast!'],
    endT: ['Ойын аяқталды', 'Игра окончена', 'Game over'], endScore: ['ұпай', 'очков', 'points'],
    endC: ['Дұрыс жауап', 'Верных ответов', 'Right answers'], endB: ['Ең ұзын комбо', 'Лучшая серия', 'Best streak'],
    again: ['Қайта ойнау', 'Играть ещё', 'Play again'], other: ['Басқа ойын', 'Другая игра', 'Another game'], toQuiz: ['Квизге өту', 'К квизу', 'Go to the quiz'],
    r3: ['Керемет! Материалды жақсы білесің.', 'Отлично! Материал вам хорошо знаком.', 'Excellent! You know this material well.'],
    r2: ['Жақсы! Қателерді «Прогресс» бөлімінен қара.', 'Хорошо! Разберите ошибки в разделе «Прогресс».', 'Good! Review the mistakes in the Progress section.'],
    r1: ['Материалды қайталап, қайта ойна.', 'Повторите материал и сыграйте ещё раз.', 'Review the material and play again.'],
    motion: ['Қозғалыс көп болса, «Квиз» режимін қолдан: сұрақтар сол.', 'Если движения слишком много, используйте режим «Квиз»: вопросы те же.', 'If this is too much motion, use the Quiz mode: same questions.']
  };
  var LANGS = ['kk', 'ru', 'en'];

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var easeOut = function (k) { return 1 - Math.pow(1 - k, 3); };
  var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var clip = function (s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
  var reduced = function () { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  var PAL = { deep: '#0B4F4C', tq: '#4FB3AA', tq2: '#A8DED8', au: '#D9B26F', aud: '#7A5A1C', co: '#F2A99A', cod: '#B8513C', ok: '#2E7D6B', cream: '#FFF8EE' };
  var LANE_C = ['#C5543F', '#D9A441', '#2A9188'];
  var FEATH = ['#F2A99A', '#D9B26F', '#4FB3AA', '#FFFDF9', '#B8513C', '#0B4F4C'];

  function tr(lang) { var li = Math.max(0, LANGS.indexOf(lang)); return function (k, p) { var v = (S[k] && (S[k][li] || S[k][0])) || k; if (p) for (var x in p) v = v.replace('{' + x + '}', p[x]); return v; }; }
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function wrap(c, text, maxW, maxLines) {
    var words = String(text).split(/\s+/), lines = [], cur = '', i;
    for (i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (c.measureText(test).width > maxW && cur) { lines.push(cur); cur = words[i]; if (lines.length === maxLines) { cur = ''; break; } } else cur = test;
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (i < words.length && lines.length) { var l = lines[lines.length - 1]; lines[lines.length - 1] = l.replace(/[\s.,;:!?]+$/, '') + '…'; }
    return lines;
  }

  /* ---------- drawings ---------- */
  function boneAsyk(c, x, y, s, rot, tone) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.beginPath();
    c.moveTo(-.34, -.5); c.quadraticCurveTo(0, -.6, .34, -.5);
    c.bezierCurveTo(.46, -.4, .40, -.18, .28, -.08); c.bezierCurveTo(.18, 0, .18, .06, .28, .16);
    c.bezierCurveTo(.42, .30, .46, .44, .34, .5); c.quadraticCurveTo(0, .6, -.34, .5);
    c.bezierCurveTo(-.46, .44, -.42, .30, -.28, .16); c.bezierCurveTo(-.18, .06, -.18, 0, -.28, -.08);
    c.bezierCurveTo(-.40, -.18, -.46, -.40, -.34, -.5); c.closePath();
    var g = c.createLinearGradient(-.4, -.5, .4, .5);
    if (tone === 'gold') { g.addColorStop(0, '#F6DD94'); g.addColorStop(.55, '#D9A441'); g.addColorStop(1, '#9C6B14'); }
    else { g.addColorStop(0, '#FFFBEF'); g.addColorStop(.6, '#EBDDB6'); g.addColorStop(1, '#C9B27C'); }
    c.fillStyle = g; c.fill(); c.lineWidth = 1.6 / s; c.strokeStyle = tone === 'gold' ? '#7A5A1C' : '#A8884A'; c.stroke();
    c.beginPath(); c.moveTo(-.18, -.3); c.quadraticCurveTo(-.05, -.18, -.12, -.02); c.lineWidth = 1.4 / s; c.strokeStyle = 'rgba(255,255,255,.65)'; c.stroke();
    c.restore();
  }
  function langiDraw(c, x, y, s, t, level, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    if (level > 0) { var gl = c.createRadialGradient(0, 0, 2 * s, 0, 0, (22 + level * 6) * s); gl.addColorStop(0, 'rgba(255,224,130,' + (0.35 + level * .06) + ')'); gl.addColorStop(1, 'rgba(255,224,130,0)'); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, (22 + level * 6) * s, 0, TAU); c.fill(); }
    var n = 4 + Math.min(level, 5) * 1;
    for (var k = 0; k < n; k++) {
      var a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.28, sw = Math.sin(t * 9 + k * 1.3) * 3 * s, len = (20 + (k % 3) * 5 + level * 1.5) * s;
      c.beginPath(); c.moveTo(0, -4 * s); c.quadraticCurveTo(Math.cos(a) * len * .6 + sw, -4 * s + Math.sin(a) * len * .6, Math.cos(a) * len + sw * 1.6, -4 * s + Math.sin(a) * len);
      c.lineWidth = 2.6 * s; c.lineCap = 'round'; c.strokeStyle = FEATH[k % FEATH.length]; c.stroke();
    }
    c.fillStyle = '#FFF1D2'; c.beginPath(); c.arc(0, -2 * s, 8 * s, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(122,90,28,.35)'; c.lineWidth = 1; for (var j = 0; j < 7; j++) { var b = j / 7 * TAU; c.beginPath(); c.moveTo(Math.cos(b) * 6 * s, -2 * s + Math.sin(b) * 6 * s); c.lineTo(Math.cos(b) * 10 * s, -2 * s + Math.sin(b) * 10 * s); c.stroke(); }
    var lg = c.createLinearGradient(-6 * s, 4 * s, 6 * s, 9 * s); lg.addColorStop(0, '#E7ECEB'); lg.addColorStop(1, '#8C9A99');
    c.fillStyle = lg; rr(c, -6 * s, 4 * s, 12 * s, 5 * s, 2 * s); c.fill();
    c.restore();
  }
  function person(c, x, y, s, o) {            // o: { ph (run phase), kick (0..1), face (1 | -1), arms }
    var f = o.face || 1, ph = o.ph || 0, sw = Math.sin(ph) * 15 * s;
    c.save(); c.translate(x, y); c.scale(f, 1);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 2 * s, 24 * s, 6 * s, 0, 0, TAU); c.fill();
    c.lineCap = 'round';
    var legA = o.kick != null ? -0.1 : 0, legB = 0;
    if (o.kick != null) { var k = o.kick; legB = k < .35 ? lerp(-.25, -1.0, k / .35) : lerp(-1.0, 1.15, Math.min(1, (k - .35) / .25)); if (k > .6) legB = lerp(1.15, 0, (k - .6) / .4); }
    c.strokeStyle = '#2B3A55'; c.lineWidth = 9 * s;
    if (o.kick != null) {
      c.beginPath(); c.moveTo(-3 * s, -30 * s); c.lineTo(-4 * s, -1 * s); c.stroke();
      c.beginPath(); c.moveTo(3 * s, -30 * s); c.lineTo(3 * s + Math.sin(legB) * 28 * s, -30 * s + Math.cos(legB) * 28 * s); c.stroke();
    } else {
      c.beginPath(); c.moveTo(-5 * s, -30 * s); c.lineTo(-5 * s + sw, -2 * s); c.stroke();
      c.beginPath(); c.moveTo(5 * s, -30 * s); c.lineTo(5 * s - sw, -2 * s); c.stroke();
    }
    c.strokeStyle = '#E8C9A0'; c.lineWidth = 7 * s;
    var asw = o.kick != null ? 8 * s : sw * .8;
    c.beginPath(); c.moveTo(-12 * s, -58 * s); c.lineTo(-12 * s - asw, -38 * s); c.stroke();
    c.beginPath(); c.moveTo(12 * s, -58 * s); c.lineTo(12 * s + asw, -38 * s); c.stroke();
    c.fillStyle = PAL.deep; rr(c, -14 * s, -66 * s, 28 * s, 38 * s, 8 * s); c.fill();
    c.strokeStyle = PAL.au; c.lineWidth = 2.2 * s; c.beginPath(); c.moveTo(-14 * s, -34 * s); c.lineTo(14 * s, -34 * s); c.stroke();
    c.beginPath(); c.moveTo(0, -66 * s); c.lineTo(0, -34 * s); c.stroke();
    c.fillStyle = '#F0C9A0'; c.beginPath(); c.arc(0, -77 * s, 11 * s, 0, TAU); c.fill();
    c.fillStyle = PAL.au; c.beginPath(); c.arc(0, -80 * s, 11.5 * s, Math.PI, TAU); c.closePath(); c.fill();
    c.strokeStyle = PAL.aud; c.lineWidth = 1.4 * s; c.beginPath(); c.moveTo(-11 * s, -80 * s); c.lineTo(11 * s, -80 * s); c.stroke();
    c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(4 * s, -77 * s, 1.5 * s, 0, TAU); c.fill();
    c.restore();
  }

  /* ---------- shared engine ---------- */
  function make(box, cfg, game) {
    var tt = tr(cfg.lang), G = { box: box, cfg: cfg, game: game, tt: tt, qs: cfg.qs, qi: 0, score: 0, combo: 0, best: 0, correct: 0, answered: 0, wrong: [], answers: [], parts: [], floats: [], timers: [], shake: 0, t: 0, paused: false, rm: reduced(), cleanups: [], q: null, qt: 0, stopped: false };
    box.innerHTML = '<div class="gm card frame gm-' + game + '"><div class="gm-hud">' +
      '<span class="gm-st"><small>' + esc(tt('score')) + '</small><b data-sc>0</b></span><span class="gm-st gm-cbs"><small>' + esc(tt('combo')) + '</small><b data-cb>×1</b></span><span class="gm-st"><small>' + esc(tt('q')) + '</small><b data-pg></b></span>' +
      '<button type="button" class="gm-pz" data-pz aria-label="' + esc(tt('pause')) + '" title="' + esc(tt('pause')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg></button></div>' +
      '<p class="gm-q" data-q></p><div class="gm-stage" tabindex="0"><canvas></canvas><div class="gm-ov"></div></div><div class="gm-ctl"></div><p class="gm-fb" data-fb aria-live="polite"></p>' +
      '<p class="note gm-how">' + esc(tt(game === 'run' ? 'hRun' : game === 'asyk' ? 'hAsyk' : 'hLangi')) + '</p></div>';
    G.el = box.firstChild; G.stage = G.el.querySelector('.gm-stage'); G.cv = G.stage.querySelector('canvas'); G.ov = G.stage.querySelector('.gm-ov'); G.ctl = G.el.querySelector('.gm-ctl');
    G.ctx = G.cv.getContext('2d'); G.cw = ''; G.onFit = null;
    G.fit = function () {
      var w = Math.max(280, G.stage.clientWidth), fs = !!document.querySelector('.fs-on'), key = w + (fs ? ':' + W.innerHeight : '');
      if (key === G.cw && G.dpr === (W.devicePixelRatio || 1)) return;
      var h = fs ? Math.round(clamp(W.innerHeight - (w < 520 ? 340 : 310), 300, 760)) : w < 520 ? 370 : Math.round(clamp(w * 0.56, 340, 460)), d = Math.min(2, W.devicePixelRatio || 1);
      G.cw = key; G.dpr = W.devicePixelRatio || 1; G.w = w; G.h = h; G.stage.style.height = h + 'px';
      G.cv.width = Math.round(w * d); G.cv.height = Math.round(h * d); G.cv.style.width = w + 'px'; G.cv.style.height = h + 'px'; G.ctx.setTransform(d, 0, 0, d, 0, 0);
      if (G.onFit) G.onFit();
    };
    G.hud = function () { G.el.querySelector('[data-sc]').textContent = G.score; var m = Math.min(5, G.combo + 1); G.el.querySelector('[data-cb]').textContent = '×' + m; G.el.querySelector('.gm-cbs').classList.toggle('hot', G.combo > 0); G.el.querySelector('[data-pg]').textContent = Math.min(G.qi + 1, G.qs.length) + '/' + G.qs.length; };
    G.setQ = function (txt) { G.el.querySelector('[data-q]').textContent = txt; };
    G.prep = function (i, nOpt) {
      var q0 = G.qs[i], all = q0.options.map(function (t, k) { return { t: String(t), i: k }; }), right = all[q0.answer];
      var others = shuffle(all.filter(function (o) { return o.i !== q0.answer; })).slice(0, nOpt - 1), list = shuffle([right].concat(others));
      G.q = { q0: q0, text: q0.q, opts: list, ci: list.indexOf(right) }; G.qt = 0; return G.q;
    };
    G.after = function (sec, fn) { G.timers.push({ t: sec, fn: fn }); };
    G.judge = function (ok, chosen, base) {
      var mult = Math.min(5, G.combo + 1), pts = 0; G.answered++;
      if (ok) { pts = Math.round(base * mult); G.score += pts; G.combo++; G.best = Math.max(G.best, G.combo); G.correct++; } else { G.combo = 0; G.wrong.push({ q: G.q.q0, k: G.q.opts[chosen] ? G.q.opts[chosen].i : -1 }); }
      G.answers.push({ q: G.q.q0, ok: ok, k: G.q.opts[chosen] ? G.q.opts[chosen].i : -1 });
      G.hud(); return pts;
    };
    G.say = function (ok, pts, extra) {
      var fb = G.el.querySelector('[data-fb]'); fb.textContent = ''; fb.className = 'gm-fb ' + (ok ? 'ok' : 'no');
      var b = document.createElement('b'); b.textContent = ok ? tt('ok') + (pts ? ' +' + pts : '') : tt('no'); fb.appendChild(b);
      if (extra) { var e = document.createElement('span'); e.textContent = ' ' + extra; fb.appendChild(e); }
      if (!ok) { var s = document.createElement('span'); s.textContent = ' ' + tt('answerIs') + ': ' + G.q.opts[G.q.ci].t + '.'; fb.appendChild(s); }
      if (G.q.q0.why) { var w = document.createElement('span'); w.className = 'gm-why'; w.textContent = ' ' + G.q.q0.why; fb.appendChild(w); }
    };
    G.clearSay = function () { var fb = G.el.querySelector('[data-fb]'); fb.textContent = ''; fb.className = 'gm-fb'; };
    G.burst = function (x, y, n, cols, o) {
      o = o || {}; n = Math.round(n * (G.rm ? .35 : 1));
      for (var i = 0; i < n; i++) { var a = o.up ? -Math.PI / 2 + rnd(-1, 1) : rnd(0, TAU), sp = rnd(40, o.speed || 190); G.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.lift || 40), g: o.g == null ? 340 : o.g, life: 0, max: rnd(.5, 1.1), r: rnd(2, o.r || 5), c: cols[i % cols.length], k: o.shape || (i % 3 ? 'c' : 's') }); }
    };
    G.float = function (x, y, txt, col, big) { G.floats.push({ x: x, y: y, txt: txt, c: col, life: 0, big: !!big }); };
    G.addShake = function (v) { if (!G.rm) G.shake = Math.max(G.shake, v); };
    G.togglePause = function (v) { G.paused = v == null ? !G.paused : v; var b = G.el.querySelector('[data-pz]'); b.classList.toggle('on', G.paused); };
    G.el.querySelector('[data-pz]').onclick = function () { G.togglePause(); };
    G.stage.addEventListener('click', function () { if (G.paused) G.togglePause(false); }, true);
    var vis = function () { if (document.hidden && !G.stopped) G.togglePause(true); };
    document.addEventListener('visibilitychange', vis); G.cleanups.push(function () { document.removeEventListener('visibilitychange', vis); });
    G.fit(); G.hud();
    return G;
  }

  function runLoop(G, update, draw) {
    var last = performance.now(), raf = 0;
    function tick(now) {
      if (G.stopped) return;
      if (!G.box.isConnected) { G.stop(); return; }
      raf = requestAnimationFrame(tick);
      var dt = Math.min(.05, (now - last) / 1000); last = now; G.fit();
      var c = G.ctx;
      if (!G.paused) {
        G.t += dt; G.qt += dt; G.shake = Math.max(0, G.shake - dt * 24);
        for (var i = G.timers.length - 1; i >= 0; i--) { var tm = G.timers[i]; tm.t -= dt; if (tm.t <= 0) { G.timers.splice(i, 1); tm.fn(); } }
        for (var p = G.parts.length - 1; p >= 0; p--) { var q = G.parts[p]; q.life += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.life > q.max) G.parts.splice(p, 1); }
        for (var f = G.floats.length - 1; f >= 0; f--) { var fl = G.floats[f]; fl.life += dt; fl.y -= 36 * dt; if (fl.life > 1.3) G.floats.splice(f, 1); }
        update(dt);
      }
      c.save(); c.clearRect(0, 0, G.w, G.h);
      if (G.shake > .2) c.translate(rnd(-G.shake, G.shake) * .5, rnd(-G.shake, G.shake) * .5);
      draw(c);
      G.parts.forEach(function (q) {
        var a = 1 - q.life / q.max; c.globalAlpha = clamp(a, 0, 1); c.fillStyle = q.c;
        if (q.k === 's') { c.save(); c.translate(q.x, q.y); c.rotate(q.life * 7); c.fillRect(-q.r, -q.r * .5, q.r * 2, q.r); c.restore(); }
        else if (q.k === 'f') { c.save(); c.translate(q.x, q.y); c.rotate(q.life * 4 + q.x); c.beginPath(); c.ellipse(0, 0, q.r * 1.6, q.r * .6, 0, 0, TAU); c.fill(); c.restore(); }
        else { c.beginPath(); c.arc(q.x, q.y, q.r * (.6 + a * .6), 0, TAU); c.fill(); }
      });
      c.globalAlpha = 1;
      G.floats.forEach(function (fl) {
        var a = clamp(1.3 - fl.life, 0, 1); c.globalAlpha = Math.min(1, a * 1.4); c.font = '800 ' + (fl.big ? 26 : 18) + 'px Montserrat, system-ui, sans-serif'; c.textAlign = 'center';
        c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText(fl.txt, fl.x, fl.y); c.fillStyle = fl.c; c.fillText(fl.txt, fl.x, fl.y);
      });
      c.globalAlpha = 1; c.restore();
      if (G.paused) {
        c.fillStyle = 'rgba(11,79,76,.62)'; c.fillRect(0, 0, G.w, G.h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 22px Montserrat, system-ui, sans-serif';
        c.fillText('❚❚', G.w / 2, G.h / 2 - 12); c.font = '600 14px Noto Sans, system-ui, sans-serif'; c.fillText(G.tt('resume'), G.w / 2, G.h / 2 + 18);
      }
    }
    G.stop = function () { G.stopped = true; cancelAnimationFrame(raf); G.cleanups.forEach(function (f) { f(); }); G.cleanups = []; };
    var onKey = function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return; var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { G.togglePause(); return; }
      if (G.paused) { if (e.key === ' ' || e.key === 'Enter') { if (tg !== 'BUTTON') { G.togglePause(false); e.preventDefault(); } } return; }
      if (G.onKey && G.onKey(e, tg)) e.preventDefault();
    };
    document.addEventListener('keydown', onKey); G.cleanups.push(function () { document.removeEventListener('keydown', onKey); });
    raf = requestAnimationFrame(tick);
  }

  function finish(G) {
    G.stop(); var tt = G.tt, n = G.answered, c = G.correct, pct = n ? c / n : 0, lang = G.cfg;
    var rate = pct >= .9 ? 'r3' : pct >= .6 ? 'r2' : 'r1', stars = pct >= .9 ? 3 : pct >= .6 ? 2 : pct > 0 ? 1 : 0;
    G.box.innerHTML = '<div class="gm card frame gm-end"><h2>' + esc(tt('endT')) + '</h2><div class="gm-stars" aria-hidden="true">' + [1, 2, 3].map(function (k) { return '<i class="' + (k <= stars ? 'on' : '') + '" style="--d:' + k * .18 + 's">★</i>'; }).join('') + '</div>' +
      '<p class="gm-big"><b data-cnt="' + G.score + '">0</b> ' + esc(tt('endScore')) + '</p><div class="gm-tls"><div><small>' + esc(tt('endC')) + '</small><b>' + c + ' / ' + n + '</b></div><div><small>' + esc(tt('endB')) + '</small><b>×' + Math.min(5, Math.max(1, G.best)) + ' · ' + G.best + '</b></div></div>' +
      '<p class="note">' + esc(tt(rate)) + '</p><div class="sact"><button type="button" class="btn big" data-ag>' + esc(tt('again')) + '</button><button type="button" class="btn2" data-ot>' + esc(tt('other')) + '</button><a class="btn3" href="#/mode/quiz">' + esc(tt('toQuiz')) + '</a></div></div>';
    var cnt = G.box.querySelector('[data-cnt]'), t0 = performance.now(), dur = G.rm ? 1 : 900;
    (function up(now) { var k = clamp((now - t0) / dur, 0, 1); cnt.textContent = Math.round(G.score * easeOut(k)); if (k < 1 && G.box.isConnected) requestAnimationFrame(up); })(t0);
    G.box.querySelector('[data-ag]').onclick = function () { G.cfg.again(); };
    G.box.querySelector('[data-ot]').onclick = function () { G.cfg.menu(); };
    if (G.cfg.onDone) G.cfg.onDone({ n: n, c: c, score: G.score, best: G.best, wrong: G.wrong, answers: G.answers, game: G.game });
  }

  /* ===================== 1. RUN ===================== */
  function gameRun(G) {
    var D1 = 6, DG = 30, laneX = 1, laneT = 1, gate = null, coins = [], props = [], trav = 0, ph = 0, mt1 = [], mt2 = [], phase = 'gap', gapT = .9, v = 5, legBtns = [], k;
    for (k = 0; k < 30; k++) { mt1.push(rnd(.3, 1)); mt2.push(rnd(.2, .8)); }
    function newProp(d) { var r = Math.random(); return { d: d, side: Math.random() < .5 ? -1 : 1, k: r < .3 ? 'yurt' : r < .65 ? 'tree' : 'grass', off: rnd(.4, 2.6) }; }
    for (k = 0; k < 16; k++) props.push(newProp(k * 4 + rnd(0, 3)));
    G.ctl.innerHTML = '<div class="gm-pad"><button type="button" class="gm-b" data-mv="-1" aria-label="' + esc(G.tt('left')) + '">◀</button><button type="button" class="gm-b" data-mv="1" aria-label="' + esc(G.tt('right')) + '">▶</button></div><div class="gm-leg"></div>';
    var leg = G.ctl.querySelector('.gm-leg');
    var proj = function (d) { return 1 / (1 + Math.max(-.6, d) / D1); };
    var geo = function () { return { vx: G.w / 2, y0: G.h * .30, yP: G.h * .86, LW: Math.min(G.w * .27, 150), sc: G.h / 420 }; };
    var move = function (dx) { laneT = clamp(laneT + dx, 0, 2); };
    G.ctl.addEventListener('click', function (e) { var b = e.target.closest('[data-mv]'); if (b) move(+b.dataset.mv); var l = e.target.closest('[data-ln]'); if (l) laneT = +l.dataset.ln; });
    G.onKey = function (e) {
      var kk = e.key;
      if (kk === 'ArrowLeft' || kk === 'a' || kk === 'A') { move(-1); return true; } if (kk === 'ArrowRight' || kk === 'd' || kk === 'D') { move(1); return true; }
      if (kk === '1' || kk === '2' || kk === '3') { laneT = +kk - 1; return true; } return false;
    };
    var px = 0, pt = 0;
    G.stage.addEventListener('pointerdown', function (e) { px = e.clientX; pt = performance.now(); });
    G.stage.addEventListener('pointerup', function (e) {
      if (G.paused) return; var dx = e.clientX - px;
      if (Math.abs(dx) > 28) move(dx > 0 ? 1 : -1); else { var r = G.stage.getBoundingClientRect(); move(e.clientX - r.left < r.width / 2 ? -1 : 1); }
    });
    function spawnGate() {
      var q = G.prep(G.qi, 3); gate = { d: DG, q: q, done: false, hit: -1 }; G.setQ(q.text); G.clearSay(); G.hud();
      leg.innerHTML = ''; q.opts.forEach(function (o, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gm-lg'; b.dataset.ln = i; b.style.setProperty('--c', LANE_C[i]); var s = document.createElement('b'); s.textContent = 'ABC'[i]; var sp = document.createElement('span'); sp.textContent = o.t; b.append(s, sp); leg.appendChild(b); });
      phase = 'gate';
    }
    function evalGate() {
      var g = geo(), lane = Math.round(laneX), ok = lane === gate.q.ci; gate.done = true; gate.hit = lane;
      var pts = G.judge(ok, lane, 100), x = g.vx + (laneX - 1) * g.LW, y = g.yP - 40 * g.sc;
      if (ok) { G.burst(x, y, 36, [PAL.au, '#fff', PAL.tq, PAL.co], { up: true, speed: 260 }); G.float(x, y - 40, '+' + pts + (G.combo > 1 ? ' ×' + Math.min(5, G.combo) : ''), PAL.ok, true); }
      else { G.burst(x, y, 22, [PAL.cod, '#888', PAL.co], { speed: 200 }); G.addShake(10); G.float(x, y - 40, '✕', PAL.cod, true); }
      G.say(ok, pts); gapT = ok ? 1.5 : 2.8; phase = 'after';
      Array.prototype.forEach.call(leg.children, function (b, i) { b.classList.toggle('right', i === gate.q.ci); b.classList.toggle('bad', !ok && i === lane); });
      var cl = Math.floor(Math.random() * 3); for (var c = 0; c < 6; c++) coins.push({ d: 12 + c * 2.2, l: cl, got: false });
    }
    function update(dt) {
      var g = geo(); v = 4.8 + Math.min(G.qi, 9) * .28 + Math.min(G.combo, 5) * .15; ph += dt * (9 + v);
      laneX = lerp(laneX, laneT, 1 - Math.pow(.0005, dt)); trav += v * dt;
      props.forEach(function (p) { p.d -= v * dt; if (p.d < -2) Object.assign(p, newProp(p.d + 64)); });
      coins.forEach(function (c) { c.d -= v * dt; if (!c.got && c.d <= 0 && c.d > -1) { if (Math.round(laneX) === c.l) { c.got = true; G.score += 10; G.hud(); G.burst(g.vx + (c.l - 1) * g.LW, g.yP - 50 * g.sc, 8, [PAL.au, '#fff'], { up: true, speed: 140, g: 260, r: 3 }); G.float(g.vx + (c.l - 1) * g.LW, g.yP - 70 * g.sc, '+10', PAL.aud, false); } } });
      coins = coins.filter(function (c) { return c.d > -1.2; });
      if (gate) { gate.d -= v * dt; if (!gate.done && gate.d <= 0) evalGate(); if (gate.d < -.5) gate = null; }
      if (phase === 'after' || phase === 'gap') { gapT -= dt; if (gapT <= 0) { if (G.qi + (phase === 'after' ? 1 : 0) >= G.qs.length) { finish(G); return; } if (phase === 'after') G.qi++; spawnGate(); } }
    }
    function draw(c) {
      var g = geo(), w = G.w, h = G.h, y0 = g.y0, vx = g.vx, LW = g.LW, sc = g.sc, i;
      var sky = c.createLinearGradient(0, 0, 0, y0 + 10); sky.addColorStop(0, '#0B4F4C'); sky.addColorStop(.55, '#3A9D94'); sky.addColorStop(1, '#F7D9A4'); c.fillStyle = sky; c.fillRect(0, 0, w, y0 + 10);
      var sx = w * .72 - (laneX - 1) * 10, gl = c.createRadialGradient(sx, y0 - 16, 4, sx, y0 - 16, 80); gl.addColorStop(0, 'rgba(255,236,170,.95)'); gl.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = gl; c.fillRect(sx - 90, y0 - 110, 180, 170);
      c.fillStyle = '#FFE9A8'; c.beginPath(); c.arc(sx, y0 - 16, 22, 0, TAU); c.fill();
      function mount(col, step, hs, speed, hm) { c.fillStyle = col; c.beginPath(); c.moveTo(-step, y0 + 2); var off = trav * speed - (laneX - 1) * 14, base = Math.floor(off / step), fr = off - base * step, n = Math.ceil(w / step) + 3; for (var m = -1; m < n; m++) c.lineTo(m * step - fr, y0 - hs[((base + m) % hs.length + hs.length) % hs.length] * hm); c.lineTo(w + step * 2, y0 + 2); c.closePath(); c.fill(); }
      mount('rgba(14,92,88,.55)', 70, mt1, .6, 70 * sc); mount('rgba(11,79,76,.8)', 54, mt2, 1.4, 44 * sc);
      var gr = c.createLinearGradient(0, y0, 0, h); gr.addColorStop(0, '#F1E3B1'); gr.addColorStop(1, '#A9B968'); c.fillStyle = gr; c.fillRect(0, y0, w, h - y0);
      var pb = (h - y0) / (g.yP - y0);
      c.beginPath(); c.moveTo(vx, y0); c.lineTo(vx + 1.5 * LW * pb, h); c.lineTo(vx - 1.5 * LW * pb, h); c.closePath();
      var rd = c.createLinearGradient(0, y0, 0, h); rd.addColorStop(0, '#6C8683'); rd.addColorStop(1, '#2F4F4C'); c.fillStyle = rd; c.fill();
      c.strokeStyle = PAL.au; c.lineWidth = 3; c.beginPath(); c.moveTo(vx, y0); c.lineTo(vx + 1.5 * LW * pb, h); c.moveTo(vx, y0); c.lineTo(vx - 1.5 * LW * pb, h); c.stroke();
      c.fillStyle = 'rgba(255,248,238,.8)';
      for (var dv = 0; dv < 2; dv++) { var lc = dv + .5; for (i = 0; i < 16; i++) { var d1 = i * 4.4 - (trav % 4.4), d2 = d1 + 2.2; if (d2 < -.5) continue; var p1 = proj(d1), p2 = proj(d2), wd = .05 * LW; c.beginPath(); c.moveTo(vx + (lc - 1) * LW * p1 - wd * p1, y0 + (g.yP - y0) * p1); c.lineTo(vx + (lc - 1) * LW * p1 + wd * p1, y0 + (g.yP - y0) * p1); c.lineTo(vx + (lc - 1) * LW * p2 + wd * p2, y0 + (g.yP - y0) * p2); c.lineTo(vx + (lc - 1) * LW * p2 - wd * p2, y0 + (g.yP - y0) * p2); c.closePath(); c.fill(); } }
      var items = [];
      props.forEach(function (p) { if (p.d > -1) items.push({ d: p.d, fn: function () { drawProp(c, p, g); } }); });
      coins.forEach(function (cn) { if (!cn.got) items.push({ d: cn.d, fn: function () { drawCoin(c, cn, g); } }); });
      if (gate) items.push({ d: gate.d, fn: function () { drawGate(c, gate, g); } });
      items.sort(function (a, b) { return b.d - a.d; }).forEach(function (it) { it.fn(); });
      var bob = Math.abs(Math.sin(ph)) * 3 * sc, pxx = vx + (laneX - 1) * LW;
      person(c, pxx, g.yP - bob, 1.05 * sc, { ph: ph, face: 1 });
      for (i = 0; i < 3 && !G.rm; i++) { c.strokeStyle = 'rgba(255,255,255,' + (.10 + i * .03) + ')'; c.lineWidth = 2; var lx = rnd(0, w), ly = rnd(y0 + 20, h); c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + (lx - vx) * .06, ly + 26); c.stroke(); }
    }
    function drawProp(c, p, g) {
      var pp = proj(p.d); if (pp < .03) return; var x = g.vx + p.side * (1.5 + p.off) * g.LW * pp, y = g.y0 + (g.yP - g.y0) * pp, s = pp * g.sc * 1.3;
      if (p.k === 'yurt') { c.fillStyle = '#FFF8EE'; c.beginPath(); c.moveTo(x - 44 * s, y); c.lineTo(x - 44 * s, y - 26 * s); c.quadraticCurveTo(x, y - 74 * s, x + 44 * s, y - 26 * s); c.lineTo(x + 44 * s, y); c.closePath(); c.fill(); c.strokeStyle = PAL.au; c.lineWidth = Math.max(1, 2.4 * s); c.stroke(); c.fillStyle = PAL.cod; c.beginPath(); c.moveTo(x - 9 * s, y); c.lineTo(x - 9 * s, y - 20 * s); c.lineTo(x + 9 * s, y - 20 * s); c.lineTo(x + 9 * s, y); c.fill(); }
      else if (p.k === 'tree') { c.fillStyle = '#6B4B2A'; c.fillRect(x - 3 * s, y - 28 * s, 6 * s, 28 * s); c.fillStyle = '#2C7A4B'; c.beginPath(); c.arc(x, y - 38 * s, 17 * s, 0, TAU); c.arc(x - 10 * s, y - 30 * s, 12 * s, 0, TAU); c.arc(x + 10 * s, y - 30 * s, 12 * s, 0, TAU); c.fill(); }
      else { c.strokeStyle = '#7B8F3F'; c.lineWidth = Math.max(1, 2.2 * s); for (var q = -2; q <= 2; q++) { c.beginPath(); c.moveTo(x + q * 5 * s, y); c.lineTo(x + q * 8 * s, y - 16 * s); c.stroke(); } }
    }
    function drawCoin(c, cn, g) {
      var pp = proj(cn.d); if (pp < .05) return; var x = g.vx + (cn.l - 1) * g.LW * pp, y = g.y0 + (g.yP - g.y0) * pp - 22 * pp * g.sc, r = 11 * pp * g.sc * 1.2, sq = Math.abs(Math.cos(G.t * 4 + cn.d));
      c.fillStyle = PAL.au; c.beginPath(); c.ellipse(x, y, Math.max(1, r * sq), r, 0, 0, TAU); c.fill(); c.strokeStyle = PAL.aud; c.lineWidth = Math.max(1, r * .15); c.stroke();
    }
    function drawGate(c, gt, g) {
      var d = Math.max(gt.d, -.45), pp = proj(d), alpha = gt.d < 0 ? clamp(1 + gt.d / .45, 0, 1) : 1; if (pp < .04) return;
      var gy = g.y0 + (g.yP - g.y0) * pp, hp = g.sc * 168 * pp, pw = g.LW * pp * .92, x, i;
      c.globalAlpha = alpha;
      c.fillStyle = PAL.au; c.fillRect(g.vx - 1.5 * g.LW * pp - 4 * pp, gy - hp - 10 * pp, 3 * g.LW * pp + 8 * pp, 8 * pp);
      for (i = 0; i < 3; i++) {
        x = g.vx + (i - 1) * g.LW * pp; var top = gy - hp, hit = gt.done && gt.hit === i, right = gt.done && gt.q.ci === i;
        c.save(); rr(c, x - pw / 2, top, pw, hp - 6 * pp, 10 * pp); c.fillStyle = LANE_C[i]; c.fill(); var sh = c.createLinearGradient(0, top, 0, top + hp); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = sh; c.fill();
        c.lineWidth = Math.max(1.5, 4 * pp); c.strokeStyle = right ? '#7CF2A5' : hit ? '#fff' : 'rgba(255,255,255,.85)'; c.stroke();
        if (right) { c.shadowColor = '#7CF2A5'; c.shadowBlur = 18 * pp; c.stroke(); c.shadowBlur = 0; }
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        if (pp > .16) { c.font = '800 ' + Math.round(hp * .30) + 'px Montserrat, system-ui, sans-serif'; c.fillText('ABC'[i], x, top + hp * .22); }
        if (pp > .42) { var fs = Math.max(9, Math.round(15 * pp * g.sc)); c.font = '700 ' + fs + 'px Noto Sans, system-ui, sans-serif'; var ls = wrap(c, gt.q.opts[i].t, pw - 10 * pp, 3); ls.forEach(function (ln, li) { c.fillText(ln, x, top + hp * .44 + li * (fs + 2)); }); }
        if (gt.done && !right && hit) { c.font = '800 ' + Math.round(hp * .4) + 'px system-ui'; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText('✕', x, top + hp * .45); }
        c.restore();
      }
      c.textBaseline = 'alphabetic'; c.globalAlpha = 1;
    }
    G.onFit = null; runLoop(G, update, draw);
  }

  /* ===================== 2. ASYK ===================== */
  function gameAsyk(G) {
    var st = 'in', slots = [], aimT = 0, ax = 0, thrown = null, pendingIdx = -1, btn, plaq = [], lastAim = -1, hitInfo = null;
    G.ctl.innerHTML = '<button type="button" class="btn big gm-throw">' + esc(G.tt('throwB')) + '</button>'; btn = G.ctl.querySelector('.gm-throw');
    var geom = function () { var n = slots.length || 4, pad = G.w * .03, sw = (G.w - 2 * pad) / n; return { n: n, pad: pad, sw: sw, xs: slots.map(function (s, i) { return pad + sw * (i + .5); }), gy: G.h * .58, sz: Math.min(sw * .6, 70) * (G.h / 420 > .9 ? 1 : .92), sx: G.w / 2, sy: G.h * .9, ss: Math.min(G.w * .13, 58) }; };
    function layout() { var g = geom(); plaq.forEach(function (p, i) { p.style.left = (g.pad + g.sw * i + 3) + 'px'; p.style.width = (g.sw - 6) + 'px'; }); }
    G.onFit = layout;
    function next() {
      var q = G.prep(G.qi, 4); G.setQ(q.text); G.clearSay(); G.hud(); G.ov.innerHTML = ''; plaq = [];
      slots = q.opts.map(function (o, i) { var p = document.createElement('div'); p.className = 'gm-pl'; var b = document.createElement('b'); b.textContent = 'ABCD'[i]; var s = document.createElement('span'); s.textContent = o.t; p.append(b, s); G.ov.appendChild(p); plaq.push(p); return { sc: 0, rot: 0, fall: 0, vy: 0, dy: 0, dx: 0, glow: 0, wob: 0, delay: i * .1 }; });
      layout(); st = 'in'; aimT = Math.random() * 3; thrown = null; hitInfo = null; lastAim = -1; btn.disabled = true;
      G.after(.55 + slots.length * .1, function () { st = 'aim'; btn.disabled = false; });
    }
    function throwIt() {
      if (st !== 'aim' || G.paused) return; var g = geom(); st = 'fly'; btn.disabled = true; thrown = { t: 0, x0: g.sx, y0: g.sy, x1: ax, y1: g.gy + g.sz * .1 };
      plaq.forEach(function (p) { p.classList.remove('gm-aim'); });
    }
    btn.addEventListener('click', throwIt);
    G.stage.addEventListener('pointerup', function (e) { if (e.target.closest('.gm-pl')) return; throwIt(); });
    G.onKey = function (e, tg) { if (e.key === ' ' || e.key === 'Enter') { if (tg === 'BUTTON') return false; throwIt(); return true; } return false; };
    function impact() {
      var g = geom(), best = 0, bd = 1e9; g.xs.forEach(function (x, i) { var d = Math.abs(ax - x); if (d < bd) { bd = d; best = i; } });
      var prec = 1 - Math.min(1, bd / (g.sw / 2)), perfect = prec > .72, ok = best === G.q.ci, pts = G.judge(ok, best, 100 + Math.round(50 * prec)), x = g.xs[best], y = g.gy;
      slots.forEach(function (s, i) { if (i === best) { s.fall = 1; s.vy = -260; s.vx = (ax < x ? 1 : -1) * rnd(60, 120); s.gone = true; } else s.wob = .7; });
      if (ok) { G.burst(x, y, 44, [PAL.au, '#fff', PAL.tq, PAL.co], { up: true, speed: 300 }); G.float(x, y - g.sz, '+' + pts + (G.combo > 1 ? ' ×' + Math.min(5, G.combo) : ''), PAL.ok, true); if (perfect) G.float(x, y - g.sz - 26, G.tt('perfect'), PAL.aud, false); plaq[best].classList.add('right'); }
      else { G.burst(x, y, 24, ['#B9A57A', PAL.cod, '#888'], { speed: 220 }); G.addShake(9); G.float(x, y - g.sz, '✕', PAL.cod, true); plaq[best].classList.add('bad'); plaq[G.q.ci].classList.add('right'); slots[G.q.ci].glow = 1; }
      G.say(ok, pts, ok && perfect ? G.tt('perfect') : ''); st = 'hit'; hitInfo = { best: best, ok: ok };
      G.after(ok ? 1.7 : 3, function () { G.qi++; if (G.qi >= G.qs.length) finish(G); else next(); });
    }
    function update(dt) {
      var g = geom();
      slots.forEach(function (s) { if (s.delay > 0) { s.delay -= dt; return; } s.sc = Math.min(1, s.sc + dt * 3.2); if (s.wob > 0) s.wob = Math.max(0, s.wob - dt); if (s.fall) { s.rot += dt * 9; s.vy += 520 * dt; s.dy += s.vy * dt; s.dx += (s.vx || 0) * dt; s.fall = Math.max(0, s.fall - dt * .45); } });
      if (st === 'aim') {
        aimT += dt; ax = G.w / 2 + Math.sin(aimT * (1.7 + .14 * Math.min(G.qi, 8))) * (G.w / 2 - g.pad - 6);
        var near = 0, bd = 1e9; g.xs.forEach(function (x, i) { var d = Math.abs(ax - x); if (d < bd) { bd = d; near = i; } }); if (near !== lastAim) { lastAim = near; plaq.forEach(function (p, i) { p.classList.toggle('gm-aim', i === near); }); }
      }
      if (st === 'fly') { thrown.t += dt / .62; if (thrown.t >= 1) { thrown.t = 1; impact(); } }
    }
    function bg(c) {
      var sky = c.createLinearGradient(0, 0, 0, G.h * .5); sky.addColorStop(0, '#CFEFEA'); sky.addColorStop(1, '#FFF1D6'); c.fillStyle = sky; c.fillRect(0, 0, G.w, G.h);
      var y0 = G.h * .44; c.fillStyle = 'rgba(79,179,170,.28)'; c.beginPath(); c.moveTo(0, y0); for (var x = 0; x <= G.w + 40; x += 40) c.lineTo(x, y0 - 18 - 14 * Math.sin(x * .02 + 1)); c.lineTo(G.w, y0); c.fill();
      [.18, .5, .82].forEach(function (k, i) { var yx = G.w * k, ys = Math.min(G.w, 700) / 700 * (i === 1 ? 1.05 : .8), yb = y0 + 4; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(yx - 40 * ys, yb); c.lineTo(yx - 40 * ys, yb - 22 * ys); c.quadraticCurveTo(yx, yb - 66 * ys, yx + 40 * ys, yb - 22 * ys); c.lineTo(yx + 40 * ys, yb); c.fill(); c.strokeStyle = PAL.au; c.lineWidth = 2; c.stroke(); });
      var gr = c.createLinearGradient(0, y0, 0, G.h); gr.addColorStop(0, '#E8D49A'); gr.addColorStop(1, '#C8A866'); c.fillStyle = gr; c.fillRect(0, y0, G.w, G.h - y0);
      c.strokeStyle = 'rgba(122,90,28,.35)'; c.lineWidth = 2; c.setLineDash([8, 7]); c.beginPath(); c.moveTo(G.w * .03, G.h * .7); c.lineTo(G.w * .97, G.h * .7); c.stroke(); c.setLineDash([]);
    }
    function draw(c) {
      bg(c); var g = geom(), i;
      for (i = 0; i < slots.length; i++) {
        var s = slots[i], x = g.xs[i] + s.dx, y = g.gy + s.dy, sz = g.sz * (s.sc < 1 ? easeOut(s.sc) * 1.06 : 1), wob = s.wob ? Math.sin(G.t * 40) * .12 * s.wob : 0;
        if (s.delay > 0 || s.sc <= 0) continue;
        c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(g.xs[i], g.gy + g.sz * .55, sz * .42, sz * .12, 0, 0, TAU); c.fill();
        if (s.glow || (hitInfo && !hitInfo.ok && i === G.q.ci)) { var gl = c.createRadialGradient(x, y, 4, x, y, sz); gl.addColorStop(0, 'rgba(124,242,165,.65)'); gl.addColorStop(1, 'rgba(124,242,165,0)'); c.fillStyle = gl; c.fillRect(x - sz, y - sz, sz * 2, sz * 2); }
        c.globalAlpha = s.gone ? clamp(s.fall * 1.6, 0, 1) : 1; boneAsyk(c, x, y, sz, s.rot + wob, 'ivory'); c.globalAlpha = 1;
      }
      if (st === 'aim' || st === 'fly') {
        c.strokeStyle = 'rgba(11,79,76,.45)'; c.lineWidth = 2.5; c.setLineDash([2, 9]); c.lineCap = 'round'; c.beginPath(); c.moveTo(g.sx, g.sy - 10); c.quadraticCurveTo((g.sx + ax) / 2, g.gy - G.h * .28, ax, g.gy + g.sz * .1); c.stroke(); c.setLineDash([]);
        var pulse = 1 + Math.sin(G.t * 8) * .08, rr0 = 22 * pulse; c.strokeStyle = PAL.cod; c.lineWidth = 3; c.beginPath(); c.arc(ax, g.gy + g.sz * .1, rr0, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(ax - rr0 - 6, g.gy + g.sz * .1); c.lineTo(ax + rr0 + 6, g.gy + g.sz * .1); c.moveTo(ax, g.gy + g.sz * .1 - rr0 - 6); c.lineTo(ax, g.gy + g.sz * .1 + rr0 + 6); c.stroke();
      }
      if (st === 'fly' && thrown) {
        var k = thrown.t, e = easeOut(k), xx = lerp(thrown.x0, thrown.x1, e), yy = lerp(thrown.y0, thrown.y1, k) - Math.sin(Math.PI * k) * G.h * .3, s2 = lerp(g.ss, g.sz * .85, k);
        for (var tI = 1; tI <= 4; tI++) { var kk = Math.max(0, k - tI * .035), ee = easeOut(kk); c.globalAlpha = .18 / tI; boneAsyk(c, lerp(thrown.x0, thrown.x1, ee), lerp(thrown.y0, thrown.y1, kk) - Math.sin(Math.PI * kk) * G.h * .3, lerp(g.ss, g.sz * .85, kk), kk * 22, 'gold'); } c.globalAlpha = 1;
        boneAsyk(c, xx, yy, s2, k * 22, 'gold');
      } else if (st !== 'hit') { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(g.sx, g.sy + g.ss * .5, g.ss * .5, g.ss * .13, 0, 0, TAU); c.fill(); boneAsyk(c, g.sx, g.sy + Math.sin(G.t * 3) * 3, g.ss, Math.sin(G.t * 2) * .08, 'gold'); }
      else { boneAsyk(c, g.sx, g.sy, g.ss, 0, 'gold'); }
    }
    runLoop(G, update, draw); next();
  }

  /* ===================== 3. LANGI ===================== */
  function gameLangi(G) {
    var st = 'idle', plaq = [], fly = null, kickT = -1, lg = { x: 0, y: 0, rot: 0, vy: 0, mode: 'hop' }, ground = 0, hint;
    G.ctl.innerHTML = '<p class="note gm-kh">' + esc(G.tt('kickH')) + '</p>';
    var gm = function () { var s = G.h / 420; return { s: s, gy: G.h * .9, kx: Math.max(60, G.w * .18), foot: { x: Math.max(60, G.w * .18) + 20 * s, y: G.h * .9 - 12 * s } }; };
    var level = function () { return Math.min(5, G.combo); };
    function next() {
      var q = G.prep(G.qi, 4); G.setQ(q.text); G.clearSay(); G.hud(); G.ov.innerHTML = ''; plaq = [];
      var row = document.createElement('div'); row.className = 'gm-row'; G.ov.appendChild(row);
      q.opts.forEach(function (o, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gm-pl gm-pb'; b.style.animationDelay = (i * .08) + 's'; var n = document.createElement('b'); n.textContent = i + 1; var s = document.createElement('span'); s.textContent = o.t; b.append(n, s); b.onclick = function () { choose(i); }; row.appendChild(b); plaq.push(b); });
      st = 'idle'; fly = null; kickT = -1; lg.mode = 'hop'; var g = gm(); lg.x = g.foot.x; lg.y = g.foot.y - 30 * g.s; lg.rot = 0;
    }
    function choose(i) {
      if (st !== 'idle' || G.paused) return; st = 'kick'; kickT = 0; fly = { i: i, t: 0 }; plaq.forEach(function (p) { p.disabled = true; });
    }
    G.onKey = function (e) { if (e.key >= '1' && e.key <= '4') { var i = +e.key - 1; if (i < plaq.length) { choose(i); return true; } } return false; };
    function target(i) { var a = plaq[i].getBoundingClientRect(), b = G.stage.getBoundingClientRect(); return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height + 6 }; }
    function land() {
      var i = fly.i, ok = i === G.q.ci, secs = G.qt, bonus = ok ? Math.round(clamp(1 - secs / 14, 0, 1) * 50) : 0, pts = G.judge(ok, i, 100 + bonus), tp = target(i);
      if (ok) { G.burst(tp.x, tp.y, 46, [PAL.au, '#fff', PAL.tq, PAL.co, PAL.cod], { speed: 300, shape: 'f', r: 5 }); G.burst(tp.x, tp.y, 20, [PAL.au, '#fff'], { up: true, speed: 240 }); G.float(tp.x, tp.y + 40, '+' + pts + (G.combo > 1 ? ' ×' + Math.min(5, G.combo) : ''), PAL.ok, true); if (bonus > 30) G.float(tp.x, tp.y + 66, G.tt('fast'), PAL.aud, false); plaq[i].classList.add('right'); lg.mode = 'back'; fly = { back: true, t: 0, x0: tp.x, y0: tp.y }; }
      else { G.burst(tp.x, tp.y, 20, [PAL.cod, PAL.co, '#999'], { speed: 200 }); G.addShake(8); plaq[i].classList.add('bad'); plaq[G.q.ci].classList.add('right'); lg.mode = 'drop'; lg.vy = 0; lg.x = tp.x; lg.y = tp.y; fly = null; }
      G.say(ok, pts, ok && bonus > 30 ? G.tt('fast') : ''); st = 'fb';
      G.after(ok ? 1.5 : 3, function () { G.qi++; if (G.qi >= G.qs.length) finish(G); else next(); });
    }
    function update(dt) {
      var g = gm();
      plaq.forEach(function (p, i) { p.style.transform = 'translateY(' + (Math.sin(G.t * 1.5 + i * 1.7) * 5).toFixed(1) + 'px)'; });
      if (kickT >= 0) { kickT += dt / .42; if (kickT >= 1) kickT = -1; }
      if (st === 'kick' && kickT >= .5) { st = 'fly'; var tp = target(fly.i); fly.x0 = g.foot.x; fly.y0 = g.foot.y - 8 * g.s; fly.x1 = tp.x; fly.y1 = tp.y; fly.t = 0; G.burst(g.foot.x + 8, g.foot.y - 6, 10, ['#fff', PAL.au], { speed: 120, g: 120, r: 3 }); }
      if (st === 'fly' && fly && !fly.back) { fly.t += dt / .6; if (fly.t >= 1) { fly.t = 1; land(); } }
      if (st === 'idle') { lg.x = g.foot.x + Math.sin(G.t * 2.3) * 6 * g.s; lg.y = g.foot.y - (34 + Math.abs(Math.sin(G.t * 4.2)) * (30 + level() * 9)) * g.s; lg.rot = Math.sin(G.t * 3) * .25; }
      if (st === 'fb' && fly && fly.back) { fly.t += dt / .7; var k = clamp(fly.t, 0, 1); lg.x = lerp(fly.x0, g.foot.x, easeOut(k)); lg.y = lerp(fly.y0, g.foot.y - 40 * g.s, k) - Math.sin(Math.PI * k) * 40; lg.rot = k * 6; }
      if (st === 'fb' && lg.mode === 'drop') { lg.vy += 900 * dt; lg.y += lg.vy * dt; if (lg.y > g.gy - 8 * g.s) { lg.y = g.gy - 8 * g.s; lg.vy *= -.35; if (Math.abs(lg.vy) < 30) lg.vy = 0; else G.burst(lg.x, lg.y, 4, ['#B9A57A'], { speed: 60, g: 200, r: 3 }); } lg.rot += dt * 3; }
      if (st === 'fly' && fly && !fly.back) { var e = fly.t; lg.x = lerp(fly.x0, fly.x1, e); lg.y = lerp(fly.y0, fly.y1, e) - Math.sin(Math.PI * e) * G.h * .22; lg.rot = e * 8; if (!G.rm && Math.random() < .8) G.parts.push({ x: lg.x, y: lg.y, vx: rnd(-20, 20), vy: rnd(-20, 20), g: 60, life: 0, max: .5, r: rnd(2, 4), c: FEATH[Math.floor(Math.random() * FEATH.length)], k: 'c' }); }
    }
    function draw(c) {
      var g = gm(), s = g.s, sky = c.createLinearGradient(0, 0, 0, G.h); sky.addColorStop(0, '#CFEFEA'); sky.addColorStop(.55, '#FFF1D6'); sky.addColorStop(1, '#E8D49A'); c.fillStyle = sky; c.fillRect(0, 0, G.w, G.h);
      var hy = G.h * .56; c.fillStyle = 'rgba(79,179,170,.26)'; c.beginPath(); c.moveTo(0, hy); for (var x = 0; x <= G.w + 40; x += 40) c.lineTo(x, hy - 20 - 16 * Math.sin(x * .017 + 2)); c.lineTo(G.w, hy); c.fill();
      [.62, .84].forEach(function (k, i) { var yx = G.w * k, ys = s * (i ? .8 : 1.05), yb = hy + 6; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(yx - 40 * ys, yb); c.lineTo(yx - 40 * ys, yb - 22 * ys); c.quadraticCurveTo(yx, yb - 66 * ys, yx + 40 * ys, yb - 22 * ys); c.lineTo(yx + 40 * ys, yb); c.fill(); c.strokeStyle = PAL.au; c.lineWidth = 2; c.stroke(); });
      var gr = c.createLinearGradient(0, hy, 0, G.h); gr.addColorStop(0, '#DCC783'); gr.addColorStop(1, '#BF9F5C'); c.fillStyle = gr; c.fillRect(0, hy, G.w, G.h - hy);
      var lv = level(); if (lv) { c.fillStyle = 'rgba(255,224,130,' + (.07 + lv * .02) + ')'; c.fillRect(0, 0, G.w, G.h); }
      person(c, g.kx, g.gy, 1.05 * s, { kick: kickT >= 0 ? kickT : (st === 'idle' ? .02 + Math.max(0, Math.sin(G.t * 4.2 + 1.6)) * .1 : null), face: 1 });
      c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(lg.x, g.gy + 2, 10 * s * clamp((g.gy - lg.y) / 160, .3, 1), 3 * s, 0, 0, TAU); c.fill();
      langiDraw(c, lg.x, lg.y, 1.3 * s, G.t, lv, lg.rot);
    }
    runLoop(G, update, draw); next();
  }

  /* ---------- menu + entry ---------- */
  var ICONS = {
    run: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="30" cy="9" r="4.5" fill="#D9B26F"/><path d="M27 15l-7 5 3 7-8 8M27 15l4 8 7 3M23 27l8 6v8M20 20l-7-1" fill="none" stroke="#0B4F4C" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    asyk: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 6q9-3 18 0c4 3 2 9-2 12-3 2-3 4 0 6 4 3 6 9 2 13q-9 4-18 0c-4-4-2-10 2-13 3-2 3-4 0-6-4-3-6-9-2-12z" fill="#FFF4DA" stroke="#7A5A1C" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    langi: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 26C17 20 12 14 11 8M24 26C22 18 22 12 24 5M24 26C27 18 32 12 38 9M24 26c8-3 12-8 12-14" fill="none" stroke="#F2A99A" stroke-width="3.4" stroke-linecap="round"/><circle cx="24" cy="30" r="8" fill="#FFF1D2" stroke="#7A5A1C" stroke-width="2.4"/><rect x="18" y="36" width="12" height="6" rx="2.5" fill="#B9C4C3" stroke="#5a6b6a" stroke-width="2"/></svg>'
  };
  function menu(box, cfg) {
    var tt = tr(cfg.lang);
    box.innerHTML = '<div class="gm-menu"><p class="lead">' + esc(tt('menuP')) + '</p><div class="gm-cards">' +
      [['run', 'nRun', 'dRun'], ['asyk', 'nAsyk', 'dAsyk'], ['langi', 'nLangi', 'dLangi']].map(function (g, i) {
        return '<article class="card gm-c rv in" style="--i:' + i + '"><span class="gm-ic">' + ICONS[g[0]] + '</span><h3>' + esc(tt(g[1])) + '</h3><p>' + esc(tt(g[2])) + '</p><button type="button" class="btn" data-g="' + g[0] + '">' + esc(tt('play')) + '</button></article>'; }).join('') +
      '</div><p class="note">' + esc(tt('motion')) + '</p></div>';
    box.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { cfg.pick(b.dataset.g); }; });
  }
  function play(box, cfg) {
    var G = make(box, cfg, cfg.game);
    if (cfg.game === 'run') gameRun(G); else if (cfg.game === 'asyk') gameAsyk(G); else gameLangi(G);
    var f = G.stage; try { f.focus({ preventScroll: true }); } catch (e) {}
    return G;
  }
  W.AIQAP_GAMES = { menu: menu, play: play };
})();
