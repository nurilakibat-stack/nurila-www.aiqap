/* AIQAP v3.0 — Қазақ ойындары: Жүгіру, Асық, Ләңгі.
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
    prov: ['халық мақалы', 'народная пословица', 'folk proverb'],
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
  /* ---------- Kazakh decor and the boy in a shapan ---------- */
  var SKIN = '#F0C9A0', SKIN_D = '#E2B58A', ROBE = '#12706A', ROBE_D = '#0B4F4C', TRIM = '#E0B866', SASH = '#B8513C', BOOT = '#4A2E1B', PANT = '#33231E', HAIR = '#2A1E1A', CAP = '#FFF4DA';
  var PKH = [.62, .95, .7, 1, .66, .88, .58, .92, .72];
  var blob = function (c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
  function cloud(c, x, y, s, a) { c.fillStyle = 'rgba(255,255,255,' + a + ')'; blob(c, x, y, 34 * s, 10 * s); blob(c, x - 20 * s, y + 3 * s, 22 * s, 8 * s); blob(c, x + 22 * s, y + 3 * s, 24 * s, 8 * s); blob(c, x + 4 * s, y - 7 * s, 19 * s, 9 * s); }
  function peaks(c, w, yb, hm, col, ox) {
    var n = PKH.length, step = (w + 40) / (n - 1), pts = [], i;
    c.fillStyle = col; c.beginPath(); c.moveTo(-30, yb);
    for (i = 0; i < n; i++) { var px = i * step - 20 + (ox || 0), py = yb - PKH[i] * hm, vx = px + step / 2, vy = yb - hm * .16; c.lineTo(px, py); c.lineTo(vx, vy); pts.push([px, py, vx, vy]); }
    c.lineTo(w + 30, yb); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.93)';
    for (i = 0; i < n; i++) if (PKH[i] > .85) {
      var a = pts[i], pv = i ? pts[i - 1] : [a[0] - step / 2, a[1], a[0] - step / 2, a[3]];
      var lx = a[0] + (pv[2] - a[0]) * .34, ly = a[1] + (pv[3] - a[1]) * .34, rx = a[0] + (a[2] - a[0]) * .34, ry = a[1] + (a[3] - a[1]) * .34;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(lx, ly); c.lineTo(lx + (a[0] - lx) * .35, ly + 5); c.lineTo(a[0], ly + 1 + (ly - a[1]) * .1); c.lineTo(a[0] + (rx - a[0]) * .65, ry + 5); c.lineTo(rx, ry); c.closePath(); c.fill();
    }
  }
  function eagle(c, x, y, s, t) {
    var fl = Math.sin(t * 2.4);
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = 'rgba(21,56,53,.82)';
    c.beginPath(); c.moveTo(0, -2);
    c.quadraticCurveTo(-13, -10 - fl * 7, -38, -4 + fl * 13); c.quadraticCurveTo(-34, fl * 9, -24, fl * 5); c.quadraticCurveTo(-14, 1, -7, 5);
    c.quadraticCurveTo(-3, 10, 0, 12); c.quadraticCurveTo(3, 10, 7, 5); c.quadraticCurveTo(14, 1, 24, fl * 5); c.quadraticCurveTo(34, fl * 9, 38, -4 + fl * 13); c.quadraticCurveTo(13, -10 - fl * 7, 0, -2); c.fill();
    c.beginPath(); c.moveTo(-3, 10); c.lineTo(0, 22); c.lineTo(3, 10); c.fill();
    c.fillStyle = '#D9B26F'; c.beginPath(); c.moveTo(-1.6, -2); c.lineTo(0, -7); c.lineTo(1.6, -2); c.fill();
    c.restore();
  }
  function horse(c, x, y, s, t, col, face) {
    var a = Math.sin(t * 3.2) * .22;
    c.save(); c.translate(x, y); c.scale((face || 1) * s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
    c.lineWidth = 2.8; [[-10, -a], [-7, a], [8, a], [11, -a]].forEach(function (L) { c.beginPath(); c.moveTo(L[0], -14); c.lineTo(L[0] + Math.sin(L[1]) * 9, -1); c.stroke(); });
    blob(c, 0, -17, 16, 7.2);
    c.beginPath(); c.moveTo(9, -21); c.quadraticCurveTo(13, -29, 18, -33); c.lineTo(25, -31); c.lineTo(26, -27); c.lineTo(20, -26); c.quadraticCurveTo(17, -20, 14, -12); c.closePath(); c.fill();
    c.lineWidth = 3.2; c.beginPath(); c.moveTo(-15, -20); c.quadraticCurveTo(-24, -17 + a * 6, -22, -6); c.stroke();
    c.restore();
  }
  function yurt(c, x, yb, s, t, smoke) {
    c.save(); c.translate(x, yb); c.scale(s, s);
    var body = function () { c.beginPath(); c.moveTo(-42, 0); c.lineTo(-42, -25); c.bezierCurveTo(-42, -42, -22, -64, -9, -69); c.lineTo(9, -69); c.bezierCurveTo(22, -64, 42, -42, 42, -25); c.lineTo(42, 0); c.closePath(); }, i;
    body(); var g = c.createLinearGradient(-42, 0, 42, 0); g.addColorStop(0, '#FFFDF6'); g.addColorStop(.6, '#FFF3DC'); g.addColorStop(1, '#E9D6AE'); c.fillStyle = g; c.fill();
    c.save(); body(); c.clip();
    c.strokeStyle = 'rgba(122,90,28,.38)'; c.lineWidth = 1.1; [-33, -17].forEach(function (yy) { c.beginPath(); c.moveTo(-44, yy); c.quadraticCurveTo(0, yy + 5, 44, yy); c.stroke(); });
    c.strokeStyle = 'rgba(122,90,28,.18)'; c.lineWidth = .9; [-26, -13, 0, 13, 26].forEach(function (xx) { c.beginPath(); c.moveTo(xx * 1.5, -25); c.quadraticCurveTo(xx * .8, -50, xx * .22, -69); c.stroke(); });
    c.fillStyle = '#0F6F69'; c.fillRect(-44, -29, 88, 4.6);
    c.fillStyle = TRIM; for (i = -7; i <= 7; i++) { c.beginPath(); c.moveTo(i * 6 - 2, -29); c.lineTo(i * 6, -26.4); c.lineTo(i * 6 + 2, -29); c.fill(); }
    c.fillStyle = '#B8513C'; c.fillRect(-44, -8, 88, 8); c.fillStyle = '#FFF1D2';
    for (i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(i * 6.6, -7); c.lineTo(i * 6.6 + 2.4, -4); c.lineTo(i * 6.6, -1); c.lineTo(i * 6.6 - 2.4, -4); c.closePath(); c.fill(); }
    c.restore();
    body(); c.lineWidth = 1.6; c.strokeStyle = '#B58C3E'; c.stroke();
    c.fillStyle = '#6E4515'; blob(c, 0, -69, 10, 3.2); c.fillStyle = '#F7E6BF'; blob(c, 0, -69.6, 6.4, 1.7);
    c.fillStyle = '#8E2F24'; c.beginPath(); c.moveTo(-9, 0); c.lineTo(-9, -17); c.quadraticCurveTo(0, -25, 9, -17); c.lineTo(9, 0); c.closePath(); c.fill(); c.lineWidth = 1.3; c.strokeStyle = TRIM; c.stroke();
    c.fillStyle = TRIM; c.beginPath(); c.moveTo(0, -17); c.lineTo(3.2, -11); c.lineTo(0, -5); c.lineTo(-3.2, -11); c.closePath(); c.fill();
    if (smoke) for (i = 0; i < 5; i++) { var u = (t * .35 + i / 5) % 1; c.fillStyle = 'rgba(244,244,240,' + ((1 - u) * .5) + ')'; blob(c, Math.sin(u * 5 + i * 2) * 5 + u * 14, -72 - u * 40, 3 + u * 8, 3 + u * 7); }
    c.restore();
  }
  function altybakan(c, x, yb, s, t) {
    var ang = Math.sin(t * 1.6) * .6, L = 60;
    c.save(); c.translate(x, yb); c.scale(s, s); c.lineCap = 'round'; c.strokeStyle = '#7B4B22'; c.lineWidth = 3.2;
    [[-48, 1], [-40, 3], [-32, 5], [48, -1], [40, -3], [32, -5]].forEach(function (p) { c.beginPath(); c.moveTo(p[0], 0); c.lineTo(p[1], -96); c.stroke(); });
    c.strokeStyle = '#B58C3E'; c.lineWidth = 4.2; c.beginPath(); c.moveTo(-7, -91); c.lineTo(7, -91); c.stroke();
    var sx = Math.sin(ang) * L, sy = -93 + Math.cos(ang) * L;
    c.strokeStyle = '#E8D3A2'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-3, -93); c.lineTo(sx - 9, sy); c.moveTo(3, -93); c.lineTo(sx + 9, sy); c.stroke();
    c.save(); c.translate(sx, sy); c.rotate(ang);
    c.fillStyle = '#B8513C'; rr(c, -12, 0, 24, 3.6, 1.6); c.fill();
    c.fillStyle = ROBE; c.beginPath(); c.moveTo(-5, 0); c.lineTo(-4, -11); c.lineTo(4, -11); c.lineTo(5, 0); c.closePath(); c.fill();
    c.fillStyle = SKIN; blob(c, 0, -15.5, 4.4, 4.6); c.fillStyle = CAP; c.beginPath(); c.arc(0, -17, 4.6, Math.PI, TAU); c.closePath(); c.fill(); c.strokeStyle = '#B58C3E'; c.lineWidth = .7; c.stroke();
    c.restore(); c.restore();
  }
  function dombyra(c, x, yb, s, rot) {
    c.save(); c.translate(x, yb); c.rotate(rot || -.12); c.scale(s, s);
    c.fillStyle = '#6E4515'; c.fillRect(-2, -84, 4, 62); rr(c, -3.4, -90, 6.8, 8, 2); c.fill();
    c.fillStyle = '#B57A3A'; c.strokeStyle = '#6E4515'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(0, -13, 10, 13, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#4A2E1B'; blob(c, 0, -13, 3.6, 3.6);
    c.strokeStyle = '#F5E9C8'; c.lineWidth = .7; c.beginPath(); c.moveTo(-.8, -86); c.lineTo(-.8, -8); c.moveTo(.8, -86); c.lineTo(.8, -8); c.stroke();
    c.restore();
  }
  function rug(c, cx, yT, wT, wB, h) {
    var xl0 = cx - wT / 2, xr0 = cx + wT / 2, xl1 = cx - wB / 2, xr1 = cx + wB / 2;
    var P = function (u, v) { return [lerp(lerp(xl0, xl1, v), lerp(xr0, xr1, v), u), yT + h * v]; };
    var poly = function (a) { c.beginPath(); a.forEach(function (p, i) { var q = P(p[0], p[1]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); };
    poly([[0, 0], [1, 0], [1, 1], [0, 1]]); c.fillStyle = '#8E2F24'; c.fill(); c.lineWidth = 2; c.strokeStyle = PAL.au; c.stroke();
    poly([[.03, .1], [.97, .1], [.97, .9], [.03, .9]]); c.lineWidth = 1.4; c.strokeStyle = '#E7C77F'; c.stroke();
    poly([[.05, .16], [.95, .16], [.95, .3], [.05, .3]]); c.fillStyle = 'rgba(15,111,105,.75)'; c.fill();
    poly([[.05, .7], [.95, .7], [.95, .84], [.05, .84]]); c.fill();
    var N = 9, i; c.fillStyle = TRIM;
    for (i = 0; i < N; i++) { var u = (i + .5) / N; poly([[u, .34], [u + .028, .5], [u, .66], [u - .028, .5]]); c.fill(); }
    c.fillStyle = '#FFF1D2'; for (i = 0; i < N; i++) { var u2 = (i + .5) / N; poly([[u2, .43], [u2 + .011, .5], [u2, .57], [u2 - .011, .5]]); c.fill(); }
  }
  function tulip(c, x, y, s, col, t, ph) {
    var sw = Math.sin(t * 1.6 + ph) * 1.6 * s, cx = x + sw, cy = y - 16 * s;
    c.strokeStyle = '#3E8A4E'; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sw * .5, y - 8 * s, cx, cy); c.stroke();
    c.fillStyle = '#4FA05C'; c.beginPath(); c.moveTo(x, y - 2 * s); c.quadraticCurveTo(x - 7 * s, y - 9 * s, x - 5 * s, y - 14 * s); c.quadraticCurveTo(x - 2 * s, y - 8 * s, x, y - 2 * s); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(cx - 4 * s, cy - 6 * s); c.quadraticCurveTo(cx - 5 * s, cy + s, cx, cy + 2 * s); c.quadraticCurveTo(cx + 5 * s, cy + s, cx + 4 * s, cy - 6 * s); c.lineTo(cx + 2 * s, cy - 3 * s); c.lineTo(cx, cy - 7 * s); c.lineTo(cx - 2 * s, cy - 3 * s); c.closePath(); c.fill();
  }

  /* the boy (a 12-14 year-old): takiya without a plume, shapan, sash and boots; body slimmer and shorter, head relatively bigger */
  var KX = .88, KY = .82, HS = 1.12;
  function headT(c) { c.translate(0, -69); c.scale(HS / KX, HS / KY); c.translate(0, 69); }
  /* old note: takiya, shapan, sash and boots. view 'back' = running away from us, 'side' = standing / kicking */
  function limb(ax, ay, a1, l1, bend, l2) { var kx = ax + Math.sin(a1) * l1, ky = ay + Math.cos(a1) * l1, a2 = a1 + bend; return { kx: kx, ky: ky, a2: a2, ex: kx + Math.sin(a2) * l2, ey: ky + Math.cos(a2) * l2 }; }
  function takiya(c, sway, tilt) {
    c.save(); if (tilt) { c.translate(0, -80); c.rotate(tilt); c.translate(0, 80); }
    c.strokeStyle = '#FFFDF5'; c.fillStyle = '#FFFDF5'; c.lineWidth = 1.3; c.lineCap = 'round';
    var g = c.createLinearGradient(-13, 0, 13, 0); g.addColorStop(0, '#F3E2B8'); g.addColorStop(.5, CAP); g.addColorStop(1, '#EAD3A0');
    c.beginPath(); c.moveTo(-12.8, -81); c.bezierCurveTo(-13.2, -92, -6.5, -96.5, 0, -96.5); c.bezierCurveTo(6.5, -96.5, 13.2, -92, 12.8, -81); c.closePath(); c.fillStyle = g; c.fill(); c.lineWidth = 1; c.strokeStyle = '#B58C3E'; c.stroke();
    c.strokeStyle = TRIM; c.lineWidth = 1; c.beginPath(); c.moveTo(-6.5, -82); c.quadraticCurveTo(-5.5, -91, 0, -95.5); c.moveTo(6.5, -82); c.quadraticCurveTo(5.5, -91, 0, -95.5); c.moveTo(0, -82); c.lineTo(0, -95.5); c.stroke();
    c.fillStyle = ROBE_D; rr(c, -13.2, -84.6, 26.4, 4.8, 2); c.fill();
    c.fillStyle = TRIM; for (var k = -4; k <= 4; k++) { c.beginPath(); c.arc(k * 3, -82.2, .9, 0, TAU); c.fill(); }
    c.restore();
  }
  function sideLeg(c, hx, hy, th, bend, tone) {
    var p = limb(hx, hy, th, 15, -bend, 15), a2 = p.a2;
    c.strokeStyle = tone; c.lineWidth = 8.6; c.beginPath(); c.moveTo(hx, hy); c.lineTo(p.kx, p.ky); c.lineTo(p.ex, p.ey); c.stroke();
    c.strokeStyle = BOOT; c.lineWidth = 9; c.beginPath(); c.moveTo(p.kx + Math.sin(a2) * 7, p.ky + Math.cos(a2) * 7); c.lineTo(p.ex, p.ey); c.stroke();
    c.fillStyle = BOOT; c.beginPath(); c.ellipse(p.ex + Math.cos(a2) * 3.6, p.ey - Math.sin(a2) * 3.6 + .5, 7.4, 3.8, -a2, 0, TAU); c.fill();
  }
  function sideArm(c, sx, sy, th, bend, tone) {
    var p = limb(sx, sy, th, 12, bend, 11);
    c.strokeStyle = tone; c.lineWidth = 8.2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(p.kx, p.ky); c.lineTo(p.ex, p.ey); c.stroke();
    c.strokeStyle = TRIM; c.lineWidth = 8.6; c.beginPath(); c.moveTo(p.ex - Math.sin(p.a2) * 3.4, p.ey - Math.cos(p.a2) * 3.4); c.lineTo(p.ex, p.ey); c.stroke();
    c.fillStyle = SKIN; c.beginPath(); c.arc(p.ex + Math.sin(p.a2) * 3, p.ey + Math.cos(p.a2) * 3, 3.3, 0, TAU); c.fill();
  }
  function drawSide(c, o, t, bob) {
    var kl = o.kl || { th: .2, bend: .3 }, sl = o.sl || { th: .03, bend: .04 }, ak = kl.th, lift = Math.max(0, kl.th - .2) * 6.5, sw = Math.sin(t * 2) * .6;
    sideLeg(c, 2, -30, sl.th, sl.bend, '#241713');
    sideLeg(c, 4, -30, kl.th, kl.bend, PANT);
    c.save(); c.translate(0, -bob);
    sideArm(c, 0, -61, .3 * ak + .1, .55, ROBE_D);
    var rg = c.createLinearGradient(-17, 0, 18, 0); rg.addColorStop(0, ROBE_D); rg.addColorStop(.5, ROBE); rg.addColorStop(1, '#0E5C57');
    var path = function () { c.beginPath(); c.moveTo(-9.5, -64); c.lineTo(10.5, -64); c.quadraticCurveTo(12, -50, 14, -38); c.lineTo(18.5 + lift * .6, -17 - lift); c.quadraticCurveTo(7, -13 - lift * .3, -6, -15.5); c.quadraticCurveTo(-13, -14.5, -17 + sw, -17); c.lineTo(-13.4, -38); c.quadraticCurveTo(-12, -50, -9.5, -64); c.closePath(); };
    path(); c.fillStyle = rg; c.fill();
    c.save(); path(); c.clip();
    c.fillStyle = TRIM; c.fillRect(-24, -23.4, 48, 2); c.fillStyle = SASH; c.fillRect(-24, -21.4, 48, 4.2 + lift);
    c.fillStyle = TRIM; for (var k = -3; k <= 3; k++) { var dx = k * 5.6 + 1; c.beginPath(); c.moveTo(dx, -22); c.lineTo(dx + 2, -19.3); c.lineTo(dx, -16.6); c.lineTo(dx - 2, -19.3); c.closePath(); c.fill(); }
    c.restore();
    c.strokeStyle = TRIM; c.lineWidth = 2; c.beginPath(); c.moveTo(10.5, -64); c.quadraticCurveTo(12, -50, 14, -38); c.lineTo(18.5 + lift * .6, -17 - lift); c.stroke();
    c.fillStyle = SASH; c.beginPath(); c.moveTo(-13.2, -44); c.lineTo(14.2, -44); c.lineTo(14.4, -38.4); c.lineTo(-13.4, -38.4); c.closePath(); c.fill();
    c.fillStyle = TRIM; c.fillRect(-13.2, -44, 27.4, 1.1); c.fillRect(-13.4, -39.5, 27.8, 1.1);
    c.fillStyle = SASH; c.beginPath(); c.moveTo(-11, -38.4); c.lineTo(-17 + sw, -28); c.lineTo(-12.6, -27); c.lineTo(-8, -38.4); c.closePath(); c.fill();
    sideArm(c, 1, -61, -.45 * ak - .05, .7, ROBE);
    c.save(); headT(c);
    c.fillStyle = SKIN_D; rr(c, -2.4, -69, 6.6, 6, 2); c.fill();
    c.fillStyle = SKIN; c.beginPath(); c.arc(1, -77, 11.6, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(1, -77, 11.6, 0, TAU); c.clip(); c.fillStyle = HAIR; c.beginPath(); c.ellipse(-8.2, -77.5, 8.2, 11, 0, 0, TAU); c.fill(); c.restore();
    c.fillStyle = SKIN; c.beginPath(); c.arc(12.1, -76.2, 2.3, 0, TAU); c.fill();
    c.fillStyle = SKIN_D; blob(c, -1.2, -76.3, 2.3, 3.1);
    c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(6.2, -78.4, 2, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(6.9, -79.1, .7, 0, TAU); c.fill();
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 1; c.beginPath(); c.moveTo(3.6, -81.6); c.quadraticCurveTo(6, -82.6, 8.4, -81.4); c.stroke();
    c.fillStyle = 'rgba(224,120,100,.45)'; blob(c, 6.2, -73, 3.4, 2.3); c.strokeStyle = '#8A4B3A'; c.lineWidth = 1; c.beginPath(); c.arc(8, -73.2, 2.4, .25, 1.5); c.stroke();
    takiya(c, Math.sin(t * 2.2) * 1.2, 0);
    c.restore();
    c.restore();
  }
  function drawBack(c, o, ph, bob, t) {
    var run = o.ph != null, hold = o.hold || 0, sw = (run ? Math.sin(ph) : Math.sin(t * 2) * .25) * 2.6, hnd = null;
    [-1, 1].forEach(function (i) {
      var phi = ph + (i < 0 ? 0 : Math.PI), lift = run ? Math.max(0, Math.sin(phi)) * 9 : 0, kn = i * lift * .14, fx = i * 6.4 + kn, fy = -lift;
      c.strokeStyle = PANT; c.lineWidth = 8.8; c.beginPath(); c.moveTo(i * 5.4, -30); c.lineTo(i * 6 + kn * .6, -17 - lift * .5); c.lineTo(fx, fy - 7); c.stroke();
      c.fillStyle = BOOT; rr(c, fx - 5.5, fy - 9, 11, 9, 3.2); c.fill(); c.fillStyle = '#2A190E'; rr(c, fx - 5.7, fy - 2.6, 11.4, 3, 1.4); c.fill();
    });
    c.save(); c.translate(0, -bob);
    var hx = sw, rg = c.createLinearGradient(-19, 0, 19, 0); rg.addColorStop(0, ROBE_D); rg.addColorStop(.45, ROBE); rg.addColorStop(1, ROBE_D);
    var path = function () { c.beginPath(); c.moveTo(-14, -64); c.quadraticCurveTo(-17, -50, -13.6, -38); c.lineTo(-19.5 + hx, -17); c.quadraticCurveTo(-10 + hx * .7, -12.5, hx * .5, -16); c.quadraticCurveTo(10 + hx * .7, -12.5, 19.5 + hx, -17); c.lineTo(13.6, -38); c.quadraticCurveTo(17, -50, 14, -64); c.quadraticCurveTo(0, -68, -14, -64); c.closePath(); };
    path(); c.fillStyle = rg; c.fill();
    c.save(); path(); c.clip();
    c.fillStyle = TRIM; c.fillRect(-24, -23.4, 48, 2); c.fillStyle = SASH; c.fillRect(-24, -21.4, 48, 4.2);
    c.fillStyle = TRIM; for (var k = -3; k <= 3; k++) { var dx = k * 6 + hx * .8; c.beginPath(); c.moveTo(dx, -22); c.lineTo(dx + 2.1, -19.3); c.lineTo(dx, -16.6); c.lineTo(dx - 2.1, -19.3); c.closePath(); c.fill(); }
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -66); c.lineTo(hx * .45, -16); c.stroke();
    c.strokeStyle = TRIM; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-13, -61); c.quadraticCurveTo(0, -55, 13, -61); c.stroke();
    c.strokeStyle = 'rgba(224,184,102,.5)'; c.lineWidth = .9; [-5, 5].forEach(function (xx) { c.beginPath(); c.moveTo(xx, -50); c.lineTo(xx + hx * .4, -26); c.stroke(); });
    c.restore();
    c.fillStyle = SASH; c.beginPath(); c.moveTo(-13.4, -44); c.lineTo(13.4, -44); c.lineTo(13.7, -38.4); c.lineTo(-13.7, -38.4); c.closePath(); c.fill();
    c.fillStyle = TRIM; c.fillRect(-13.6, -44, 27.2, 1.2); c.fillRect(-13.8, -39.6, 27.6, 1.2); rr(c, 6.5, -43.4, 5, 3.8, 1); c.fill();
    c.fillStyle = SASH; c.beginPath(); c.moveTo(-5, -38.4); c.lineTo(-8.5 + hx * .3, -28); c.lineTo(-4.6 + hx * .3, -27); c.lineTo(-2.5, -38.4); c.closePath(); c.fill();
    [-1, 1].forEach(function (side) {
      var swing = run ? Math.sin(ph + (side < 0 ? 0 : Math.PI)) : Math.sin(t * 2 + side) * .3, h = side > 0 ? hold : 0;
      var ex = lerp(side * 18.5, side * 24, h), ey = lerp(-47 + swing * 2.2, -69, h), hx2 = lerp(side * 17.5, side * 20.5, h), hy2 = lerp(-37 + swing * 3.5, -85, h);
      c.strokeStyle = ROBE; c.lineWidth = 8.4; c.beginPath(); c.moveTo(side * 14, -60.5); c.lineTo(ex, ey); c.lineTo(hx2, hy2 + 3); c.stroke();
      c.strokeStyle = TRIM; c.lineWidth = 8.8; c.beginPath(); c.moveTo(lerp(ex, hx2, .72), lerp(ey, hy2 + 3, .72)); c.lineTo(hx2, hy2 + 3); c.stroke();
      c.fillStyle = SKIN; c.beginPath(); c.arc(hx2, hy2, 3.3, 0, TAU); c.fill();
      if (side > 0) hnd = [hx2, hy2 - bob];
    });
    c.save(); headT(c);
    c.fillStyle = SKIN_D; rr(c, -4.4, -70, 8.8, 8, 2); c.fill();
    c.fillStyle = SKIN; blob(c, -11.6, -76, 2.6, 3.6); blob(c, 11.6, -76, 2.6, 3.6);
    c.fillStyle = SKIN; blob(c, 0, -72, 9.4, 6);
    c.fillStyle = HAIR; c.beginPath(); c.moveTo(-11.2, -82); c.bezierCurveTo(-12.4, -76, -10.6, -72.4, -8, -71.6); c.quadraticCurveTo(0, -70.2, 8, -71.6); c.bezierCurveTo(10.6, -72.4, 12.4, -76, 11.2, -82); c.closePath(); c.fill();
    takiya(c, run ? Math.sin(ph) * 1.6 : Math.sin(t * 2.2) * 1.2, run ? Math.sin(ph) * .04 : 0);
    c.restore();
    c.restore();
    return hnd;
  }
  function person(c, x, y, s, o) {            // o: { view: 'back'|'side', ph (run phase), hold (raised right arm), kl (kick leg {th,bend}), lean, face, t, out }
    o = o || {}; var back = o.view === 'back', f = o.face || 1, t = o.t || 0, run = o.ph != null, ph = o.ph || 0;
    var bob = run ? Math.abs(Math.sin(ph)) * 2.6 : Math.sin(t * 2.4) * .6 + .6;
    c.save(); c.translate(x, y); c.scale(f * s, s);
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 1.5, 21, 5.2, 0, 0, TAU); c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.scale(KX, KY);
    if (o.lean) { c.translate(0, -30); c.rotate(o.lean); c.translate(0, 30); }
    var hnd = back ? drawBack(c, o, ph, bob, t) : (drawSide(c, o, t, bob), null);
    c.restore();
    if (hnd && o.out) { o.out.x = x + f * hnd[0] * s * KX; o.out.y = y + hnd[1] * s * KY; }
  }
  function footAt(th, bend, kx, gy, S, K) {       // where the langi touches the kicking foot
    var k0x = 4 + Math.sin(th) * 15, k0y = -30 + Math.cos(th) * 15, a2 = th - bend, fx = k0x + Math.sin(a2) * 15, fy = k0y + Math.cos(a2) * 15;
    return { x: kx + (fx + Math.cos(a2) * 3) * S * KX, y: gy + (fy - Math.sin(a2) * 3) * S * KY - 14 * K };
  }

  /* folk proverbs shown on a banner in each game (kk, ru, en) */
  var PV = [
    ['Көш жүре түзеледі.', 'Караван в пути выравнивается.', 'The caravan straightens itself out on the road.'],
    ['Оқу — инемен құдық қазғандай.', 'Учение — как копать колодец иглой.', 'Learning is like digging a well with a needle.'],
    ['Жеті рет өлшеп, бір рет кес.', 'Семь раз отмерь, один раз отрежь.', 'Measure seven times, cut once.'],
    ['Білекті бірді жығады, білімді мыңды жығады.', 'Сильный одолеет одного, знающий — тысячу.', 'The strong beat one, the learned beat a thousand.'],
    ['Өнерлі өрге жүзер.', 'Умелый поднимется вверх.', 'The skilled rise higher.'],
    ['Жігітке жеті өнер де аз.', 'Для джигита и семи умений мало.', 'Even seven skills are too few for a young man.'],
    ['Бірлік бар жерде тірлік бар.', 'Где единство, там и жизнь.', 'Where there is unity, there is life.'],
    ['Сабыр түбі — сары алтын.', 'Корень терпения — жёлтое золото.', 'At the root of patience lies pure gold.'],
    ['Еңбек түбі — береке.', 'Корень труда — достаток.', 'Hard work is the root of plenty.'],
    ['Ұяда не көрсең, ұшқанда соны ілерсің.', 'Что видишь в гнезде, то и подхватишь в полёте.', 'What you see in the nest, you carry when you fly.'],
    ['Жақсы сөз — жарым ырыс.', 'Доброе слово — половина счастья.', 'A kind word is half of good fortune.'],
    ['Ат — ер қанаты.', 'Конь — крылья джигита.', 'The horse is the rider\u2019s wings.'],
    ['Оқусыз білім жоқ, білімсіз күнің жоқ.', 'Без учения нет знаний, без знаний нет жизни.', 'No knowledge without study, no future without knowledge.']
  ];

  /* ---------- shared engine ---------- */
  function make(box, cfg, game) {
    var tt = tr(cfg.lang), G = { box: box, cfg: cfg, game: game, tt: tt, qs: cfg.qs, qi: 0, score: 0, combo: 0, best: 0, correct: 0, answered: 0, wrong: [], answers: [], parts: [], floats: [], timers: [], shake: 0, t: 0, paused: false, rm: reduced(), cleanups: [], q: null, qt: 0, stopped: false };
    box.innerHTML = '<div class="gm card frame gm-' + game + '"><div class="gm-hud">' +
      '<span class="gm-st"><small>' + esc(tt('score')) + '</small><b data-sc>0</b></span><span class="gm-st gm-cbs"><small>' + esc(tt('combo')) + '</small><b data-cb>×1</b></span><span class="gm-st"><small>' + esc(tt('q')) + '</small><b data-pg></b></span>' +
      '<button type="button" class="gm-pz" data-pz aria-label="' + esc(tt('pause')) + '" title="' + esc(tt('pause')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg></button></div>' +
      '<p class="gm-q" data-q></p><div class="gm-stage" tabindex="0"><canvas></canvas><div class="gm-ov"></div><div class="gm-nk" aria-hidden="true"><p></p><small></small></div></div><div class="gm-ctl"></div><p class="gm-fb" data-fb aria-live="polite"></p>' +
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
    G.pv = shuffle(PV.map(function (x, i) { return i; })); G.pvn = 0;
    G.nk = function () {
      var el = G.stage.querySelector('.gm-nk'), i = G.pv[G.pvn++ % G.pv.length], li = Math.max(0, LANGS.indexOf(cfg.lang));
      el.querySelector('p').textContent = '\u00AB' + PV[i][li] + '\u00BB'; el.querySelector('small').textContent = tt('prov');
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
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
      '<p class="note">' + esc(tt(rate)) + '</p><p class="gm-nkend">\u00AB' + esc(PV[Math.floor(Math.random() * PV.length)][Math.max(0, LANGS.indexOf(G.cfg.lang))]) + '\u00BB<small>' + esc(tt('prov')) + '</small></p><div class="sact"><button type="button" class="btn big" data-ag>' + esc(tt('again')) + '</button><button type="button" class="btn2" data-ot>' + esc(tt('other')) + '</button><a class="btn3" href="#/mode/quiz">' + esc(tt('toQuiz')) + '</a></div></div>';
    var cnt = G.box.querySelector('[data-cnt]'), t0 = performance.now(), dur = G.rm ? 1 : 900;
    (function up(now) { var k = clamp((now - t0) / dur, 0, 1); cnt.textContent = Math.round(G.score * easeOut(k)); if (k < 1 && G.box.isConnected) requestAnimationFrame(up); })(t0);
    G.box.querySelector('[data-ag]').onclick = function () { G.cfg.again(); };
    G.box.querySelector('[data-ot]').onclick = function () { G.cfg.menu(); };
    if (G.cfg.onDone) G.cfg.onDone({ n: n, c: c, score: G.score, best: G.best, wrong: G.wrong, answers: G.answers, game: G.game });
  }

  /* ===================== 1. RUN ===================== */
  function gameRun(G) {
    var D1 = 6, DG = 30, laneX = 1, laneT = 1, gate = null, coins = [], props = [], trav = 0, ph = 0, phase = 'gap', gapT = .9, v = 5, k, clouds = [], egT = rnd(0, 8);
    for (k = 0; k < 5; k++) clouds.push({ x: rnd(0, 1), y: rnd(.03, .2), s: rnd(.7, 1.3), v: rnd(.004, .011) });
    function newProp(d) { var r = Math.random(); return { d: d, side: Math.random() < .5 ? -1 : 1, k: r < .26 ? 'yurt' : r < .36 ? 'swing' : r < .48 ? 'horse' : r < .62 ? 'tree' : r < .8 ? 'tulip' : 'grass', off: rnd(.4, 2.6), col: ['#5A3A24', '#8B5A2B', '#2E2A27', '#A8793F'][Math.floor(rnd(0, 4))], tc: ['#D8402F', '#F2B134', '#E0527A'][Math.floor(rnd(0, 3))] }; }
    for (k = 0; k < 16; k++) props.push(newProp(k * 4 + rnd(0, 3)));
    G.ctl.innerHTML = '<div class="gm-pad"><button type="button" class="gm-b" data-mv="-1" aria-label="' + esc(G.tt('left')) + '">◀</button><button type="button" class="gm-b" data-mv="1" aria-label="' + esc(G.tt('right')) + '">▶</button></div><div class="gm-leg"></div>';
    var leg = G.ctl.querySelector('.gm-leg');
    var proj = function (d) { return 1 / (1 + Math.max(-.6, d) / D1); };
    var geo = function () { return { vx: G.w / 2, y0: G.h * .30, yP: G.h * .86, LW: Math.min(G.w * .27, 185), sc: G.h / 420 }; };
    var move = function (dx) { laneT = clamp(laneT + dx, 0, 2); };
    G.ctl.addEventListener('click', function (e) { var b = e.target.closest('[data-mv]'); if (b) move(+b.dataset.mv); var l = e.target.closest('[data-ln]'); if (l) laneT = +l.dataset.ln; });
    G.onKey = function (e) {
      var kk = e.key;
      if (kk === 'ArrowLeft' || kk === 'a' || kk === 'A') { move(-1); return true; } if (kk === 'ArrowRight' || kk === 'd' || kk === 'D') { move(1); return true; }
      if (kk === '1' || kk === '2' || kk === '3') { laneT = +kk - 1; return true; } return false;
    };
    var px = 0;
    G.stage.addEventListener('pointerdown', function (e) { px = e.clientX; });
    G.stage.addEventListener('pointerup', function (e) {
      if (G.paused) return; var dx = e.clientX - px;
      if (Math.abs(dx) > 28) move(dx > 0 ? 1 : -1); else { var r = G.stage.getBoundingClientRect(); move(e.clientX - r.left < r.width / 2 ? -1 : 1); }
    });
    function spawnGate() {
      var q = G.prep(G.qi, 3); gate = { d: DG, q: q, done: false, hit: -1 }; G.setQ(q.text); G.clearSay(); G.hud(); G.nk();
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
      var g = geo(); v = 4.8 + Math.min(G.qi, 9) * .28 + Math.min(G.combo, 5) * .15; ph += dt * (9 + v); egT += dt;
      laneX = lerp(laneX, laneT, 1 - Math.pow(.0005, dt)); trav += v * dt;
      clouds.forEach(function (cl) { cl.x += cl.v * dt; if (cl.x > 1.15) cl.x = -.15; });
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
      clouds.forEach(function (cl) { cloud(c, cl.x * (w + 160) - 80 - (laneX - 1) * 6, cl.y * y0 * 2.2, cl.s * sc, .55); });
      peaks(c, w, y0 + 2, 105 * sc, 'rgba(150,205,200,.55)', -(laneX - 1) * 7);
      function mount(col, step, hs, speed, hm) { c.fillStyle = col; c.beginPath(); c.moveTo(-step, y0 + 2); var off = trav * speed - (laneX - 1) * 14, base = Math.floor(off / step), fr = off - base * step, n = Math.ceil(w / step) + 3; for (var m = -1; m < n; m++) c.lineTo(m * step - fr, y0 - hs[((base + m) % hs.length + hs.length) % hs.length] * hm); c.lineTo(w + step * 2, y0 + 2); c.closePath(); c.fill(); }
      mount('rgba(11,79,76,.8)', 54, mt2, 1.4, 38 * sc);
      eagle(c, ((egT * 34) % (w + 200)) - 100, y0 * .5 + Math.sin(egT * .9) * 8, .8 * sc, egT);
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
      person(c, vx + (laneX - 1) * LW, g.yP, 1.0 * sc, { view: 'back', ph: ph, t: G.t, lean: clamp((laneT - laneX) * .1, -.15, .15) });
      for (i = 0; i < 3 && !G.rm; i++) { c.strokeStyle = 'rgba(255,255,255,' + (.10 + i * .03) + ')'; c.lineWidth = 2; var lx = rnd(0, w), ly = rnd(y0 + 20, h); c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + (lx - vx) * .06, ly + 26); c.stroke(); }
    }
    function drawProp(c, p, g) {
      var pp = proj(p.d); if (pp < .03) return; var x = g.vx + p.side * (1.5 + p.off) * g.LW * pp, y = g.y0 + (g.yP - g.y0) * pp, s = pp * g.sc * 1.25;
      if (p.k === 'yurt') yurt(c, x, y, s, G.t + p.off * 3, pp > .1);
      else if (p.k === 'swing') altybakan(c, x, y, s * .95, G.t + p.off * 2);
      else if (p.k === 'horse') horse(c, x, y, s * 1.15, G.t + p.off * 4, p.col, -p.side);
      else if (p.k === 'tree') { c.fillStyle = '#6B4B2A'; c.fillRect(x - 3 * s, y - 28 * s, 6 * s, 28 * s); c.fillStyle = '#2C7A4B'; c.beginPath(); c.arc(x, y - 38 * s, 17 * s, 0, TAU); c.arc(x - 10 * s, y - 30 * s, 12 * s, 0, TAU); c.arc(x + 10 * s, y - 30 * s, 12 * s, 0, TAU); c.fill(); }
      else if (p.k === 'tulip') { for (var q = -2; q <= 2; q++) tulip(c, x + q * 9 * s, y - Math.abs(q) * 2 * s, s * 1.25, q % 2 ? p.tc : '#D8402F', G.t, q + p.off); }
      else { c.strokeStyle = '#7B8F3F'; c.lineWidth = Math.max(1, 2.2 * s); for (var q2 = -2; q2 <= 2; q2++) { c.beginPath(); c.moveTo(x + q2 * 5 * s, y); c.lineTo(x + q2 * 8 * s, y - 16 * s); c.stroke(); } }
    }
    function drawCoin(c, cn, g) {
      var pp = proj(cn.d); if (pp < .05) return; var x = g.vx + (cn.l - 1) * g.LW * pp, y = g.y0 + (g.yP - g.y0) * pp - 22 * pp * g.sc, r = 11 * pp * g.sc * 1.2, sq = Math.abs(Math.cos(G.t * 4 + cn.d));
      c.fillStyle = PAL.au; c.beginPath(); c.ellipse(x, y, Math.max(1, r * sq), r, 0, 0, TAU); c.fill(); c.strokeStyle = PAL.aud; c.lineWidth = Math.max(1, r * .15); c.stroke();
    }
    function drawGate(c, gt, g) {
      var d = Math.max(gt.d, -.45), pp = proj(d), alpha = gt.d < 0 ? clamp(1 + gt.d / .45, 0, 1) : 1; if (pp < .04) return;
      var gy = g.y0 + (g.yP - g.y0) * pp, hp = g.sc * 190 * pp, pw = g.LW * pp * .96, x, i;
      c.globalAlpha = alpha;
      c.fillStyle = PAL.au; c.fillRect(g.vx - 1.5 * g.LW * pp - 4 * pp, gy - hp - 10 * pp, 3 * g.LW * pp + 8 * pp, 8 * pp);
      for (i = 0; i < 3; i++) {
        x = g.vx + (i - 1) * g.LW * pp; var top = gy - hp, hit = gt.done && gt.hit === i, right = gt.done && gt.q.ci === i;
        c.save(); rr(c, x - pw / 2, top, pw, hp - 6 * pp, 12 * pp); c.fillStyle = LANE_C[i]; c.fill(); var sh = c.createLinearGradient(0, top, 0, top + hp); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = sh; c.fill();
        c.lineWidth = Math.max(1.5, 4 * pp); c.strokeStyle = right ? '#7CF2A5' : hit ? '#fff' : 'rgba(255,255,255,.85)'; c.stroke();
        if (right) { c.shadowColor = '#7CF2A5'; c.shadowBlur = 18 * pp; c.stroke(); c.shadowBlur = 0; }
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        if (pp > .16) { c.font = '800 ' + Math.round(hp * .24) + 'px Montserrat, system-ui, sans-serif'; c.fillText('ABC'[i], x, top + hp * .16); }
        if (pp > .36) { var fs = Math.max(10, Math.round(17 * pp * g.sc)); c.font = '700 ' + fs + 'px Noto Sans, system-ui, sans-serif'; var ls = wrap(c, gt.q.opts[i].t, pw - 14 * pp, 5); ls.forEach(function (ln, li) { c.fillText(ln, x, top + hp * .36 + li * (fs + 3)); }); }
        if (gt.done && !right && hit) { c.font = '800 ' + Math.round(hp * .4) + 'px system-ui'; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText('✕', x, top + hp * .55); }
        c.restore();
      }
      c.textBaseline = 'alphabetic'; c.globalAlpha = 1;
    }
    var mt2 = []; for (k = 0; k < 30; k++) mt2.push(rnd(.2, .8));
    G.onFit = null; runLoop(G, update, draw);
  }

  /* ===================== 2. ASYK ===================== */
  var TUL = [[.05, .62, '#D8402F'], [.12, .8, '#F2B134'], [.3, .93, '#D8402F'], [.46, .97, '#E0527A'], [.62, .94, '#F2B134'], [.78, .86, '#D8402F'], [.93, .7, '#E0527A'], [.97, .9, '#F2B134']];
  function gameAsyk(G) {
    var st = 'in', slots = [], aimT = 0, ax = 0, thrown = null, btn, plaq = [], lastAim = -1, hitInfo = null, hold = 0, inT = 0, hand = { x: G.w / 2, y: G.h * .8 }, clouds = [], k;
    for (k = 0; k < 4; k++) clouds.push({ x: rnd(0, 1), y: rnd(.05, .3), s: rnd(.8, 1.4), v: rnd(.004, .01) });
    G.ctl.innerHTML = '<button type="button" class="btn big gm-throw">' + esc(G.tt('throwB')) + '</button>'; btn = G.ctl.querySelector('.gm-throw');
    var K = function () { return clamp(G.h / 420, .75, 1.25); };
    var geom = function () { var n = slots.length || 4, pad = G.w * .03, sw = (G.w - 2 * pad) / n, kk = K(); return { n: n, pad: pad, sw: sw, xs: slots.map(function (s, i) { return pad + sw * (i + .5); }), gy: G.h * .58, sz: Math.min(sw * .6, 74) * (G.h / 420 > .9 ? 1 : .92), bx: G.w / 2, by: G.h * .985, bs: .95 * kk, held: 30 * kk, K: kk }; };
    function layout() {
      var g = geom(), nar = G.w < 640; G.el.classList.toggle('gm-nar', nar);
      plaq.forEach(function (p, i) {
        if (!nar) { p.style.left = (g.pad + g.sw * i + 3) + 'px'; p.style.width = (g.sw - 6) + 'px'; p.style.top = ''; }
        else { var W = Math.min(g.sw * 1.9, 240), l = clamp(g.xs[i] - W / 2, 3, G.w - W - 3); p.style.left = l + 'px'; p.style.width = W + 'px'; p.style.top = i % 2 ? 'calc(3% + 4.6rem)' : ''; }
      });
    }
    G.onFit = layout;
    function next() {
      var q = G.prep(G.qi, 4); G.setQ(q.text); G.clearSay(); G.hud(); G.nk(); G.ov.innerHTML = ''; plaq = [];
      slots = q.opts.map(function (o, i) { var p = document.createElement('div'); p.className = 'gm-pl'; var b = document.createElement('b'); b.textContent = 'ABCD'[i]; var s = document.createElement('span'); s.textContent = o.t; p.append(b, s); G.ov.appendChild(p); plaq.push(p); return { sc: 0, rot: 0, fall: 0, vy: 0, dy: 0, dx: 0, glow: 0, wob: 0, delay: i * .1 }; });
      layout(); st = 'in'; aimT = Math.random() * 3; thrown = null; hitInfo = null; lastAim = -1; btn.disabled = true; inT = 0;
      G.after(.55 + slots.length * .1, function () { st = 'aim'; btn.disabled = false; });
    }
    function throwIt() {
      if (st !== 'aim' || G.paused) return; var g = geom(); st = 'fly'; btn.disabled = true; thrown = { t: 0, x0: hand.x, y0: hand.y, x1: ax, y1: g.gy + g.sz * .1 };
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
      clouds.forEach(function (cl) { cl.x += cl.v * dt; if (cl.x > 1.15) cl.x = -.15; });
      slots.forEach(function (s) { if (s.delay > 0) { s.delay -= dt; return; } s.sc = Math.min(1, s.sc + dt * 3.2); if (s.wob > 0) s.wob = Math.max(0, s.wob - dt); if (s.fall) { s.rot += dt * 9; s.vy += 520 * dt; s.dy += s.vy * dt; s.dx += (s.vx || 0) * dt; s.fall = Math.max(0, s.fall - dt * .45); } });
      if (st === 'in' || st === 'aim') { inT += dt; hold = easeOut(clamp(inT / .6, 0, 1)) + Math.sin(G.t * 3) * .02; }
      else if (st === 'fly') { var a = thrown.t; hold = a < .12 ? 1 + .35 * (a / .12) : lerp(1.35, .1, clamp((a - .12) / .6, 0, 1)); }
      else hold = lerp(hold, .1, 1 - Math.pow(.02, dt));
      if (st === 'aim') {
        aimT += dt; ax = G.w / 2 + Math.sin(aimT * (1.7 + .14 * Math.min(G.qi, 8))) * (G.w / 2 - g.pad - 6);
        var near = 0, bd = 1e9; g.xs.forEach(function (x, i) { var d = Math.abs(ax - x); if (d < bd) { bd = d; near = i; } }); if (near !== lastAim) { lastAim = near; plaq.forEach(function (p, i) { p.classList.toggle('gm-aim', i === near); }); }
      }
      if (st === 'fly') { thrown.t += dt / .62; if (thrown.t >= 1) { thrown.t = 1; impact(); } }
    }
    function bg(c, g) {
      var w = G.w, h = G.h, K0 = g.K, y0 = h * .44, i;
      var sky = c.createLinearGradient(0, 0, 0, h * .5); sky.addColorStop(0, '#BFE9E4'); sky.addColorStop(1, '#FFF1D6'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
      clouds.forEach(function (cl) { cloud(c, cl.x * (w + 160) - 80, cl.y * h, cl.s * K0, .8); });
      peaks(c, w, y0 + 2, 74 * K0 + h * .05, 'rgba(120,184,182,.5)');
      eagle(c, ((G.t * 28) % (w + 200)) - 100, h * .335 + Math.sin(G.t * .8) * 7, .85 * K0, G.t);
      c.fillStyle = 'rgba(79,179,170,.28)'; c.beginPath(); c.moveTo(0, y0); for (var x = 0; x <= w + 40; x += 40) c.lineTo(x, y0 - 12 - 10 * Math.sin(x * .02 + 1)); c.lineTo(w, y0); c.fill();
      horse(c, w * .33, y0 + 2, .5 * K0, G.t, '#6B4A2E', 1); horse(c, w * .38, y0 + 4, .42 * K0, G.t + 1, '#2E2A27', -1); horse(c, w * .7, y0 + 3, .46 * K0, G.t + 2, '#A8793F', 1);
      yurt(c, w * .11, y0 + 8, 1.05 * K0, G.t, true); yurt(c, w * .56, y0 + 5, .62 * K0, G.t + 1.3, true); altybakan(c, w * .9, y0 + 9, .82 * K0, G.t);
      var gr = c.createLinearGradient(0, y0 + 10, 0, h); gr.addColorStop(0, '#E8D49A'); gr.addColorStop(1, '#C8A866'); c.fillStyle = gr; c.fillRect(0, y0 + 10, w, h - y0 - 10);
      rug(c, w / 2, h * .47, w * .8, w * .93, h * .27);
      TUL.forEach(function (tp, i2) { tulip(c, w * tp[0], h * tp[1], 1.1 * K0, tp[2], G.t, i2 * 1.7); });
    }
    function draw(c) {
      var g = geom(), i; bg(c, g);
      for (i = 0; i < slots.length; i++) {
        var s = slots[i], x = g.xs[i] + s.dx, y = g.gy + s.dy, sz = g.sz * (s.sc < 1 ? easeOut(s.sc) * 1.06 : 1), wob = s.wob ? Math.sin(G.t * 40) * .12 * s.wob : 0;
        if (s.delay > 0 || s.sc <= 0) continue;
        c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(g.xs[i], g.gy + g.sz * .55, sz * .42, sz * .12, 0, 0, TAU); c.fill();
        if (s.glow || (hitInfo && !hitInfo.ok && i === G.q.ci)) { var gl = c.createRadialGradient(x, y, 4, x, y, sz); gl.addColorStop(0, 'rgba(124,242,165,.65)'); gl.addColorStop(1, 'rgba(124,242,165,0)'); c.fillStyle = gl; c.fillRect(x - sz, y - sz, sz * 2, sz * 2); }
        c.globalAlpha = s.gone ? clamp(s.fall * 1.6, 0, 1) : 1; boneAsyk(c, x, y, sz, s.rot + wob, 'ivory'); c.globalAlpha = 1;
      }
      person(c, g.bx, g.by, g.bs, { view: 'back', hold: hold, t: G.t, out: hand });
      if (st === 'aim' || st === 'fly') {
        c.strokeStyle = 'rgba(11,79,76,.5)'; c.lineWidth = 2.5; c.setLineDash([2, 9]); c.lineCap = 'round'; c.beginPath(); c.moveTo(hand.x, hand.y - 10); c.quadraticCurveTo((hand.x + ax) / 2, g.gy - G.h * .2, ax, g.gy + g.sz * .1); c.stroke(); c.setLineDash([]);
        var pulse = 1 + Math.sin(G.t * 8) * .08, rr0 = 22 * pulse; c.strokeStyle = PAL.cod; c.lineWidth = 3; c.beginPath(); c.arc(ax, g.gy + g.sz * .1, rr0, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(ax - rr0 - 6, g.gy + g.sz * .1); c.lineTo(ax + rr0 + 6, g.gy + g.sz * .1); c.moveTo(ax, g.gy + g.sz * .1 - rr0 - 6); c.lineTo(ax, g.gy + g.sz * .1 + rr0 + 6); c.stroke();
      }
      if (st === 'fly' && thrown) {
        var k2 = thrown.t, e = easeOut(k2), xx = lerp(thrown.x0, thrown.x1, e), yy = lerp(thrown.y0, thrown.y1, k2) - Math.sin(Math.PI * k2) * G.h * .3, s2 = lerp(g.held, g.sz * .85, k2);
        for (var tI = 1; tI <= 4; tI++) { var kk = Math.max(0, k2 - tI * .035), ee = easeOut(kk); c.globalAlpha = .18 / tI; boneAsyk(c, lerp(thrown.x0, thrown.x1, ee), lerp(thrown.y0, thrown.y1, kk) - Math.sin(Math.PI * kk) * G.h * .3, lerp(g.held, g.sz * .85, kk), kk * 22, 'gold'); } c.globalAlpha = 1;
        boneAsyk(c, xx, yy, s2, k2 * 22, 'gold');
      } else if (st === 'in' || st === 'aim') { boneAsyk(c, hand.x, hand.y - g.held * .35, g.held * easeOut(clamp(inT / .5, 0, 1)), Math.sin(G.t * 2) * .08, 'gold'); }
    }
    runLoop(G, update, draw); next();
  }

  /* ===================== 3. LANGI ===================== */
  function kickPose(k) {
    if (k < .40) { var u = easeOut(k / .40); return { th: lerp(.45, -.95, u), bend: lerp(.7, 1.35, u) }; }
    if (k < .62) { var u2 = (k - .40) / .22; u2 = u2 * u2; return { th: lerp(-.95, 1.2, u2), bend: lerp(1.35, .2, u2) }; }
    var u3 = easeOut((k - .62) / .38); return { th: lerp(1.2, .22, u3), bend: lerp(.2, .3, u3) };
  }
  function gameLangi(G) {
    var st = 'idle', plaq = [], fly = null, kt = -1, kick0 = null, lg = { x: 0, y: 0, rot: 0, vy: 0, mode: 'hop' }, clouds = [], k;
    for (k = 0; k < 4; k++) clouds.push({ x: rnd(0, 1), y: rnd(.04, .25), s: rnd(.8, 1.4), v: rnd(.004, .01) });
    G.ctl.innerHTML = '<p class="note gm-kh">' + esc(G.tt('kickH')) + '</p>';
    var gm = function () { var K = clamp(G.h / 420, .75, 1.25), S = .95 * K, kx = Math.max(72, G.w * .16), gy = G.h * .9; return { s: K, S: S, gy: gy, kx: kx, tap: footAt(.95, 1.35, kx, gy, S, K), hit: footAt(1.2, .2, kx, gy, S, K) }; };
    var level = function () { return Math.min(5, G.combo); };
    G.onFit = function () { G.el.classList.toggle('gm-nar', G.w < 640); }; G.onFit();
    function next() {
      var q = G.prep(G.qi, 4); G.setQ(q.text); G.clearSay(); G.hud(); G.nk(); G.ov.innerHTML = ''; plaq = [];
      var row = document.createElement('div'); row.className = 'gm-row'; G.ov.appendChild(row);
      q.opts.forEach(function (o, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gm-pl gm-pb'; b.style.animationDelay = (i * .08) + 's'; var n = document.createElement('b'); n.textContent = i + 1; var s = document.createElement('span'); s.textContent = o.t; b.append(n, s); b.onclick = function () { choose(i); }; row.appendChild(b); plaq.push(b); });
      st = 'idle'; fly = null; kt = -1; lg.mode = 'hop'; var g = gm(); lg.x = g.tap.x; lg.y = g.tap.y; lg.rot = 0;
    }
    function choose(i) {
      if (st !== 'idle' || G.paused) return; st = 'kick'; kt = 0; kick0 = { x: lg.x, y: lg.y }; fly = { i: i, t: 0 }; plaq.forEach(function (p) { p.disabled = true; });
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
      var g = gm(), S = g.S;
      clouds.forEach(function (cl) { cl.x += cl.v * dt; if (cl.x > 1.15) cl.x = -.15; });
      plaq.forEach(function (p, i) { p.style.transform = 'translateY(' + (Math.sin(G.t * 1.5 + i * 1.7) * 4).toFixed(1) + 'px)'; });
      if (st === 'kick') {
        kt += dt / .66; var e = clamp(kt / .62, 0, 1); e = e * e * (3 - 2 * e);
        lg.x = lerp(kick0.x, g.hit.x, e); lg.y = lerp(kick0.y, g.hit.y, e) - Math.sin(Math.PI * e) * 46 * S; lg.rot = e * .9;
        if (kt >= .62) { st = 'fly'; var tp = target(fly.i); fly.x0 = g.hit.x; fly.y0 = g.hit.y; fly.x1 = tp.x; fly.y1 = tp.y; fly.t = 0; G.burst(g.hit.x, g.hit.y + 8 * S, 12, ['#fff', PAL.au], { speed: 130, g: 120, r: 3 }); G.addShake(3); }
      } else if (kt >= 0) { kt += dt / .66; if (kt >= 1) kt = -1; }
      if (st === 'fly' && fly && !fly.back) { fly.t += dt / .6; if (fly.t >= 1) { fly.t = 1; land(); } }
      if (st === 'idle') {
        var T = .62, u = (G.t % T) / T, hb = (30 + level() * 8) * S * Math.abs(Math.sin(Math.PI * u));
        lg.x = g.tap.x + Math.sin(G.t * 2.3) * 3 * S; lg.y = g.tap.y - hb; lg.rot = Math.sin(G.t * 5) * .22;
      }
      if (st === 'fb' && fly && fly.back) { fly.t += dt / .7; var k = clamp(fly.t, 0, 1); lg.x = lerp(fly.x0, g.tap.x, easeOut(k)); lg.y = lerp(fly.y0, g.tap.y - 40 * S, k) - Math.sin(Math.PI * k) * 40; lg.rot = k * 6; }
      if (st === 'fb' && lg.mode === 'drop') { lg.vy += 900 * dt; lg.y += lg.vy * dt; if (lg.y > g.gy - 8 * S) { lg.y = g.gy - 8 * S; lg.vy *= -.35; if (Math.abs(lg.vy) < 30) lg.vy = 0; else G.burst(lg.x, lg.y, 4, ['#B9A57A'], { speed: 60, g: 200, r: 3 }); } lg.rot += dt * 3; }
      if (st === 'fly' && fly && !fly.back) { var e2 = fly.t; lg.x = lerp(fly.x0, fly.x1, e2); lg.y = lerp(fly.y0, fly.y1, e2) - Math.sin(Math.PI * e2) * G.h * .22; lg.rot = e2 * 8; if (!G.rm && Math.random() < .8) G.parts.push({ x: lg.x, y: lg.y, vx: rnd(-20, 20), vy: rnd(-20, 20), g: 60, life: 0, max: .5, r: rnd(2, 4), c: FEATH[Math.floor(Math.random() * FEATH.length)], k: 'c' }); }
    }
    function bg(c, g) {
      var w = G.w, h = G.h, K0 = g.s, hy = h * .56;
      var sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#BFE9E4'); sky.addColorStop(.55, '#FFF1D6'); sky.addColorStop(1, '#E8D49A'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
      clouds.forEach(function (cl) { cloud(c, cl.x * (w + 160) - 80, cl.y * h, cl.s * K0, .8); });
      peaks(c, w, hy + 2, 88 * K0 + h * .05, 'rgba(120,184,182,.5)');
      eagle(c, ((G.t * 30) % (w + 200)) - 100, h * .4 + Math.sin(G.t * .8) * 7, .85 * K0, G.t);
      c.fillStyle = 'rgba(79,179,170,.26)'; c.beginPath(); c.moveTo(0, hy); for (var x = 0; x <= w + 40; x += 40) c.lineTo(x, hy - 14 - 10 * Math.sin(x * .017 + 2)); c.lineTo(w, hy); c.fill();
      horse(c, w * .3, hy + 2, .5 * K0, G.t, '#6B4A2E', 1); horse(c, w * .36, hy + 4, .42 * K0, G.t + 1, '#2E2A27', -1);
      yurt(c, w * .66, hy + 8, 1.15 * K0, G.t, true); dombyra(c, w * .66 - 58 * K0, hy + 12, .8 * K0, -.16); altybakan(c, w * .92, hy + 9, .8 * K0, G.t);
      var gr = c.createLinearGradient(0, hy + 10, 0, h); gr.addColorStop(0, '#DCC783'); gr.addColorStop(1, '#BF9F5C'); c.fillStyle = gr; c.fillRect(0, hy + 10, w, h - hy - 10);
      rug(c, g.kx + 20 * K0, g.gy - 16 * g.S, 215 * K0, 265 * K0, 40 * K0);
      TUL.forEach(function (tp, i2) { if (tp[0] > .25 && tp[0] < .9) tulip(c, w * tp[0], hy + 20 + (h - hy - 30) * (tp[1] - .5) * 1.4, 1.1 * K0, tp[2], G.t, i2 * 1.7); });
    }
    function draw(c) {
      var g = gm(), S = g.S; bg(c, g);
      var lv = level(); if (lv) { c.fillStyle = 'rgba(255,224,130,' + (.07 + lv * .02) + ')'; c.fillRect(0, 0, G.w, G.h); }
      var kl;
      if (kt >= 0) kl = kickPose(kt);
      else if (st === 'idle') { var hb = Math.max(0, g.tap.y - lg.y), e = clamp(1 - hb / (18 * S), 0, 1); kl = { th: lerp(.22, .95, e), bend: lerp(.3, 1.35, e) }; }
      else kl = { th: .22, bend: .3 };
      person(c, g.kx, g.gy, S, { view: 'side', kl: kl, t: G.t });
      c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(lg.x, g.gy + 2, 10 * S * clamp((g.gy - lg.y) / 160, .3, 1), 3 * S, 0, 0, TAU); c.fill();
      langiDraw(c, lg.x, lg.y, 1.3 * g.s, G.t, lv, lg.rot);
    }
    runLoop(G, update, draw); next();
  }

  /* ---------- menu + entry ---------- */
  var ICONS = {
    run: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 15q7-11 14 0z" fill="#FFF4DA" stroke="#7A5A1C" stroke-width="1.8"/><circle cx="24" cy="18" r="5.4" fill="#F0C9A0"/><path d="M17 15h14" stroke="#0B4F4C" stroke-width="2.4"/><path d="M16 25h16l4 15H12z" fill="#12706A" stroke="#0B4F4C" stroke-width="1.6" stroke-linejoin="round"/><rect x="16" y="31" width="16" height="3.2" fill="#B8513C"/><path d="M12 38h24" stroke="#E0B866" stroke-width="2"/><rect x="16" y="40" width="6" height="5" rx="1.5" fill="#4A2E1B"/><rect x="26" y="40" width="6" height="5" rx="1.5" fill="#4A2E1B"/></svg>',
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
