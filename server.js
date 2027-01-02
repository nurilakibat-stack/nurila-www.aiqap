'use strict';
/* AIQAP server — no dependencies, Node 18+.
   Serves the site from ./public and the AI API:
     GET  /api/health   → is the AI connected?
     POST /api/run      → one tutor task with the two-pass check (streams progress as NDJSON)
     POST /api/sources  → real web search for sources on a topic
     /api/auth/*        → accounts: register, login, logout, profile, password
     GET|PUT /api/state → the signed-in user's saved progress (synced across devices)
     POST /api/ev, GET /api/stats → anonymous counters and the owner's statistics page (needs ADMIN_TOKEN)
   The Anthropic API key lives only here (environment variable), never in the page.
   Accounts are stored as JSON files in DATA_DIR (passwords hashed with scrypt, sessions in httpOnly cookies). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);
const Engine = require('./public/engine.js');
const Ranks = require('./public/ranks.js');

/* ---------- configuration (.env is optional) ---------- */
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch (e) { /* no .env file */ }
const env = process.env;
const PORT = Number(env.PORT) || 3000;
const KEY = String(env.ANTHROPIC_API_KEY || '').trim().replace(/^["']|["']$/g, '');
const BASE = (env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const MODEL = env.AIQAP_MODEL || 'claude-sonnet-5-5';
const MODEL_FAST = env.AIQAP_MODEL_FAST || 'claude-haiku-5-5';
const MODEL_OCR = env.AIQAP_MODEL_OCR || MODEL;   // reads photos / scanned pages: Kazakh letters need the stronger model
const SEARCH = env.AIQAP_WEB_SEARCH !== 'off';
const RATE = Number(env.RATE_LIMIT) || 60;          // AI requests per visitor per 10 minutes
const DAILY = Number(env.DAILY_LIMIT) || 3000;      // AI requests per day for the whole site
const PUBLIC = path.join(__dirname, 'public');
const DATA = path.resolve(env.DATA_DIR || path.join(__dirname, 'data'));

/* ---------- accounts storage ----------
   Files in DATA_DIR are the working copy. If UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set (a free Upstash Redis database),
   every change is also mirrored there and everything is restored from there when the server starts. That is what keeps accounts and history
   on a host with a temporary disk (Render Free wipes its files on every deploy, restart and idle sleep). Without the two variables nothing changes. */
fs.mkdirSync(path.join(DATA, 'state'), { recursive: true });
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return d; } };
const RURL = String(env.UPSTASH_REDIS_REST_URL || '').trim().replace(/^["']|["']$/g, '').replace(/\/$/, ''), RTOK = String(env.UPSTASH_REDIS_REST_TOKEN || '').trim().replace(/^["']|["']$/g, '');
const REMOTE = !!(RURL && RTOK);
let remoteReady = false;           // true only after a successful restore: a failed start must never overwrite good remote data with an empty local copy
async function rcmd(args) {
  const r = await fetch(RURL, { method: 'POST', headers: { authorization: 'Bearer ' + RTOK, 'content-type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(8000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status);
  return j.result;
}
const RQ = new Map(); let rTimer = null, rBusy = false;      // pending remote writes, one per key (a newer value replaces an older one)
function rqueue(id, args) { if (!remoteReady) return; RQ.set(id, args); if (!rTimer) rTimer = setTimeout(rflush, 1500); }
async function rflush() {
  rTimer = null; if (rBusy) { rTimer = setTimeout(rflush, 1500); return; }
  rBusy = true; const items = [...RQ]; RQ.clear(); let failed = false;
  for (const [id, args] of items) { try { await rcmd(args); } catch (e) { failed = true; console.error('[remote] ' + id + ': ' + e.message); if (!RQ.has(id)) RQ.set(id, args); } }
  rBusy = false; if (RQ.size && !rTimer) rTimer = setTimeout(rflush, failed ? 15000 : 1500);
}
const writeJSON = (f, o) => {
  const p = path.join(DATA, f), tmp = p + '.' + process.pid + '.tmp', str = JSON.stringify(o);
  fs.writeFileSync(tmp, str); fs.renameSync(tmp, p); rqueue(f, ['SET', 'aiqap:' + f, str]);
};
const writeState = (uid, str) => { const file = path.join(DATA, 'state', uid + '.json'), tmp = file + '.tmp'; fs.writeFileSync(tmp, str); fs.renameSync(tmp, file); rqueue('state:' + uid, ['HSET', 'aiqap:state', uid, str]); };
async function restore() {
  if (!REMOTE) return;
  for (let k = 0; k < 3 && !remoteReady; k++) {
    try {
      for (const f of ['users.json', 'sessions.json', 'board.json', 'stats.json']) {
        const v = await rcmd(['GET', 'aiqap:' + f]);
        if (typeof v === 'string' && v) { JSON.parse(v); fs.writeFileSync(path.join(DATA, f), v); }
        else if (fs.existsSync(path.join(DATA, f))) RQ.set(f, ['SET', 'aiqap:' + f, fs.readFileSync(path.join(DATA, f), 'utf8')]);   // first run: send what is already here
      }
      const h = await rcmd(['HGETALL', 'aiqap:state']), pairs = Array.isArray(h) ? h : Object.entries(h || {}).flat();
      for (let i = 0; i + 1 < pairs.length; i += 2) if (/^[\w-]{8,64}$/.test(pairs[i])) fs.writeFileSync(path.join(DATA, 'state', pairs[i] + '.json'), String(pairs[i + 1]));
      remoteReady = true;
    } catch (e) { console.error('[remote] restore failed (' + (k + 1) + '/3): ' + e.message); await new Promise(r => setTimeout(r, 1000 * (k + 1))); }
  }
  console.log(remoteReady ? '[remote] storage connected: accounts and history are restored' : '[remote] storage NOT reachable: working with local files only, nothing is mirrored until the next start');
  if (remoteReady && RQ.size) rTimer = setTimeout(rflush, 500);
}
const DB = { users: { users: {}, byEmail: {} }, sessions: {} }, BOARD = {};
function loadAll() {
  DB.users = readJSON('users.json', { users: {}, byEmail: {} }); DB.sessions = readJSON('sessions.json', {});
  for (const k of Object.keys(BOARD)) delete BOARD[k];
  Object.assign(BOARD, readJSON('board.json', null) || {});
  if (!BOARD.users || typeof BOARD.users !== 'object') BOARD.users = {};      // a missing or odd file must never take the rating down
  if (!BOARD.stats || typeof BOARD.stats !== 'object') BOARD.stats = {};
}
loadAll();
const saveUsers = () => writeJSON('users.json', DB.users), saveSessions = () => writeJSON('sessions.json', DB.sessions);

/* ---------- anonymous statistics (v3.5) ----------
   Counts only: which page or mode was opened, how far the tour got, how many different browsers came and how many came back.
   A browser is a random id kept in that browser; only a short hash of it is stored here. No IP, no name, no e-mail, no text the learner typed.
   Read it at /stats.html with the ADMIN_TOKEN (environment variable); without that variable the page stays off. */
const STATS = { days: {}, first: {} };
function loadStats() {
  const s = readJSON('stats.json', null);
  STATS.days = s && s.days && typeof s.days === 'object' ? s.days : {}; STATS.first = s && s.first && typeof s.first === 'object' ? s.first : {};
}
loadStats();
let statsT = null;
function flushStats() {
  clearTimeout(statsT); statsT = null;
  const keep = Object.keys(STATS.days).sort().slice(-180), days = {}; for (const k of keep) days[k] = STATS.days[k];
  STATS.days = days;
  const fk = Object.keys(STATS.first); if (fk.length > 60000) for (const k of fk.slice(0, fk.length - 60000)) delete STATS.first[k];
  try { writeJSON('stats.json', STATS); } catch (e) { console.error('[stats]', e.message); }
}
const saveStats = () => { if (!statsT) statsT = setTimeout(flushStats, 60000); };     // at most one write a minute, so the free Upstash quota is never a worry
const EVENTS = new Set(['visit', 'page', 'welcome', 'tour', 'pwa', 'lang']);
function stat(name, cid) {
  const now = Date.now(), dk = dayKey(now), d = STATS.days[dk] || (STATS.days[dk] = { v: {}, ev: {} });
  if (Object.keys(d.ev).length < 400 || d.ev[name]) d.ev[name] = (d.ev[name] || 0) + 1;
  if (cid) {
    const h = crypto.createHash('sha256').update('aiqap:' + cid).digest('hex').slice(0, 10);
    if (Object.keys(d.v).length < 30000) d.v[h] = 1;
    if (!STATS.first[h]) STATS.first[h] = dk;
  }
  saveStats();
}
const evHits = new Map(), statHits = new Map();
function statsReport() {
  const days = Object.keys(STATS.days).sort().slice(-60), out = [], firstSeen = STATS.first;
  const vis = k => Object.keys((STATS.days[k] || {}).v || {});
  for (const k of days) {
    const v = vis(k), nw = v.filter(h => firstSeen[h] === k).length;
    out.push({ day: k, visitors: v.length, fresh: nw, returning: v.length - nw, ev: (STATS.days[k] || {}).ev || {} });
  }
  // D1 / D7: of the browsers first seen on a day, how many came again the next day / within 7 days (only days old enough to judge)
  const today = dayKey(Date.now()), addDays = (k, n) => new Date(Date.parse(k + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  let c1 = 0, r1 = 0, c7 = 0, r7 = 0;
  for (const k of Object.keys(STATS.days).sort()) {
    const cohort = vis(k).filter(h => firstSeen[h] === k); if (!cohort.length) continue;
    if (addDays(k, 1) < today) { c1 += cohort.length; const nx = new Set(vis(addDays(k, 1))); r1 += cohort.filter(h => nx.has(h)).length; }
    if (addDays(k, 7) < today) { c7 += cohort.length; const set = new Set(); for (let i = 1; i <= 7; i++) vis(addDays(k, i)).forEach(h => set.add(h)); r7 += cohort.filter(h => set.has(h)).length; }
  }
  const sum = (from, f) => days.filter(k => k >= from).reduce((n, k) => n + f(k), 0);
  const all = new Set(); days.forEach(k => vis(k).forEach(h => all.add(h)));
  const w0 = addDays(today, -6), w1 = new Set(); days.filter(k => k >= w0).forEach(k => vis(k).forEach(h => w1.add(h)));
  const total = {}; for (const k of days) for (const e in (STATS.days[k].ev || {})) total[e] = (total[e] || 0) + STATS.days[k].ev[e];
  return { today, days: out, unique60: all.size, unique7: w1.size, d1: c1 ? { n: c1, back: r1 } : null, d7: c7 ? { n: c7, back: r7 } : null, total, store: REMOTE ? (remoteReady ? 'remote' : 'remote-down') : 'files' };
}
async function recentFeedback(n) {
  try {
    if (remoteReady) { const l = await rcmd(['LRANGE', 'aiqap:feedback', -n, -1]); return (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean); }
    return fs.readFileSync(path.join(DATA, 'feedback.jsonl'), 'utf8').trim().split('\n').slice(-n).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
  } catch (e) { return []; }
}
const ADMIN = String(env.ADMIN_TOKEN || '').trim().replace(/^["']|["']$/g, '');
function isAdmin(req) {
  if (ADMIN.length < 8) return false;
  const given = String(req.headers['x-admin-token'] || '').trim(), a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(ADMIN).digest();
  return crypto.timingSafeEqual(a, b);
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPw = async (pw, salt) => (await scrypt(pw, salt, 64)).toString('hex');
const pubUser = u => ({ id: u.id, name: u.name, email: u.email, av: u.av | 0, hide: !!u.hide });
const cookieOf = req => { const m = /(?:^|;\s*)aiqap_sid=([^;]+)/.exec(String(req.headers.cookie || '')); return m ? decodeURIComponent(m[1]) : ''; };
function userOf(req) { const t = cookieOf(req); if (!t) return null; const s = DB.sessions[sha(t)]; if (!s || s.exp < Date.now()) return null; return DB.users.users[s.uid] || null; }
function setCookie(req, res, val, maxAge) {
  const secure = String(req.headers['x-forwarded-proto'] || '').includes('https') || !!req.socket.encrypted;
  res.setHeader('set-cookie', 'aiqap_sid=' + val + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + (secure ? '; Secure' : ''));
}
function startSession(req, res, uid) {
  const now = Date.now(), t = crypto.randomBytes(32).toString('base64url');
  for (const k in DB.sessions) if (DB.sessions[k].exp < now) delete DB.sessions[k];
  DB.sessions[sha(t)] = { uid, exp: now + 30 * 864e5 }; saveSessions(); setCookie(req, res, t, 30 * 86400);
}
const sameOrigin = req => { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === req.headers.host; } catch (e) { return false; } };
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const authHits = new Map();
function allowAuth(ip) { const now = Date.now(); let h = authHits.get(ip); if (!h || h.reset < now) { h = { n: 0, reset: now + 600000 }; authHits.set(ip, h); } return ++h.n <= 20; }


/* ---------- score, levels and rating (same JSON-file storage as the accounts) ----------
   A finished session sends {kind, n, c}; the server decides the points, so the page cannot invent a score.
   Besides real users the rating lists the virtual "Ai-Dos companions" (BOTS below) so it is never empty. */
const VERSION = '3.5.0';                                  // shown by /api/health, so a stale server.js on the host is easy to spot
const TZ = 5 * 3600e3;                                   // Kazakhstan, UTC+5
const dayKey = ts => new Date(ts + TZ).toISOString().slice(0, 10);
function weekStart(ts) { const d = new Date(ts + TZ), dow = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow) - TZ; }
const weekKey = ts => dayKey(weekStart(ts) + 3600e3);
let boardT = null;
function flushBoard() { clearTimeout(boardT); boardT = null; try { writeJSON('board.json', BOARD); } catch (e) { console.error('[board]', e.message); } }
const saveBoard = () => { clearTimeout(boardT); boardT = setTimeout(flushBoard, 1500); };
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  flushBoard(); flushStats(); clearTimeout(rTimer);
  Promise.race([rflush(), new Promise(r => setTimeout(r, 5000))]).finally(() => process.exit(0));   // a redeploy must not lose the last changes
});
/* ---------- history is kept for the last 30 days only ---------- */
const KEEP_DAYS = 30;
function pruneState(st, now) {
  const cut = now - KEEP_DAYS * 864e5, ck = new Date(cut).toISOString().slice(0, 10);
  if (st && st.prog && Array.isArray(st.prog.mistakes)) st.prog.mistakes = st.prog.mistakes.filter(m => m && +m.date >= cut);
  if (st && st.streak && Array.isArray(st.streak.days)) st.streak.days = st.streak.days.filter(k => typeof k !== 'string' || k >= ck);
  return st;
}
function sweepHistory() {
  const now = Date.now(); let n = 0;
  try {
    for (const f of fs.readdirSync(path.join(DATA, 'state'))) {
      if (!f.endsWith('.json')) continue; const file = path.join(DATA, 'state', f);
      try { const st = JSON.parse(fs.readFileSync(file, 'utf8')), before = JSON.stringify(st), after = JSON.stringify(pruneState(st, now)); if (before !== after) { writeState(f.slice(0, -5), after); n++; } } catch (e) {}
    }
    for (const uid in BOARD.users) { const d = BOARD.users[uid].days || {}, ks = Object.keys(d).sort(); while (ks.length > KEEP_DAYS) delete d[ks.shift()]; }
    saveBoard();
  } catch (e) { console.error('[sweep]', e.message); }
  if (n) console.log('[sweep] trimmed history of', n, 'accounts');
}
function boardUser(uid, now) {
  const b = BOARD.users[uid] || (BOARD.users[uid] = { xp: 0, wk: '', wxp: 0, days: {}, lastDiag: {}, sess: 0 });
  if (!b.days || typeof b.days !== 'object') b.days = {}; if (!b.lastDiag || typeof b.lastDiag !== 'object') b.lastDiag = {};
  b.xp = +b.xp || 0; b.wxp = +b.wxp || 0; b.sess = +b.sess || 0;
  const wk = weekKey(now); if (b.wk !== wk) { b.wk = wk; b.wxp = 0; }
  return b;
}
function streakOf(b, now) { let k = dayKey(now), n = 0; if (!b.days[k]) k = dayKey(now - 864e5); while (b.days[k]) { n++; k = dayKey(Date.parse(k + 'T12:00:00Z') - 864e5); } return n; }

const BOTS = ['Қобыз', 'Домбыра', 'Шаңырақ', 'Тұлпар', 'Бүркіт', 'Арқар', 'Сарыарқа', 'Жетісу', 'Ұлытау', 'Торғай', 'Айқап', 'Сырнай'];
const h32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function botStat(i, now) {
  const a = h32('b' + i), b = h32('w' + i + weekKey(now)), c = h32('s' + i);
  const frac = Math.min(1, Math.max(0, (now - weekStart(now)) / 6048e5));
  const wxp = Math.round((90 + b % 900) * Math.pow(frac, 0.85));
  return { bot: true, name: BOTS[i], av: i % 6, wxp, xp: 150 + a % 5200 + wxp, skill: 52 + c % 41 };   // skill = the bot's usual accuracy, %
}
const shortName = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return !p.length ? '' : p.length > 1 ? p[0] + ' ' + Array.from(p[1])[0].toUpperCase() + '.' : p[0]; };
/* everybody who is on the rating: real users with points + all bots */
function everyone(now) {
  const list = BOTS.map((_, i) => botStat(i, now));
  for (const uid in BOARD.users) {
    const b = boardUser(uid, now), u = DB.users.users[uid]; if (!u || !b.xp) continue;
    list.push({ bot: false, uid, name: u.hide ? '' : shortName(u.name), anon: !!u.hide, av: u.av | 0, wxp: b.wxp, xp: b.xp });
  }
  return list;
}
const rankIn = (list, uid, value, field) => 1 + list.filter(e => e.uid !== uid && e[field] > value).length;
const sorted = (list, field) => list.slice().sort((x, y) => y[field] - x[field] || String(x.name).localeCompare(String(y.name), 'kk'));

/* how many points are missing to pass the nearest person above me (toNext) and to reach the first place (toTop) */
function gapOf(list, uid, mine, field) {
  const above = list.filter(e => e.uid !== uid && e[field] > mine).map(e => e[field]).sort((x, y) => x - y);
  return { toNext: above.length ? above[0] - mine + 1 : 0, toTop: above.length ? above[above.length - 1] - mine + 1 : 0 };
}
/* this week's activity of one user: finished sessions and distinct active days (Monday = day 1) */
function weekActivity(bu, now) {
  const wk0 = dayKey(weekStart(now) + 3600e3); let sess = 0, days = 0;
  for (const k in bu.days) if (k >= wk0 && bu.days[k] && bu.days[k].n) { sess += bu.days[k].n; days++; }
  return { wsess: sess, wdays: days, welapsed: Math.min(7, Math.floor((now - weekStart(now)) / 864e5) + 1) };
}

const KINDS = new Set(['quiz', 'diag', 'flash', 'feynman', 'peer', 'socratic', 'case', 'game']);
const MIN_N = { quiz: 3, diag: 3, flash: 3, socratic: 2, case: 2, feynman: 1, peer: 1, game: 5 };
function basePoints(kind, n, c) {
  if (kind === 'quiz') return c * 10 + (n - c) * 2;
  if (kind === 'diag') return Math.round((c * 10 + (n - c) * 2) * 1.2);
  if (kind === 'flash') return Math.min(n, 30) * 3;
  if (kind === 'game') return Math.min(c, 20) * 8 + Math.min(n - c, 20);   // the Kazakh games: right answers count most
  if (kind === 'feynman') return 25 + Math.min(c, 8) * 5;
  if (kind === 'peer') return 30 + (c ? 15 : 0);
  return Math.min(n, 8) * 5;                                  // socratic, case: learner's messages
}
const REPEAT = [1, 0.6, 0.3, 0.1];                            // the same mode on the same material again and again earns less
const DAY_CAP = 800;
const intIn = (v, lo, hi) => Math.max(lo, Math.min(hi, v | 0));
/* percentile of a result among earlier results in a histogram of 10 buckets */
function compare(st, pct) {
  if (!st || st.n < 5) return null;
  const bk = Math.min(9, Math.floor(pct / 10)); let below = 0; for (let i = 0; i < bk; i++) below += st.hist[i];
  return { n: st.n, avg: Math.round(st.sum / st.n), pctile: Math.round(100 * (below + 0.5 * st.hist[bk]) / st.n) };
}
function addStat(key, pct) {
  const st = BOARD.stats[key] || (BOARD.stats[key] = { n: 0, sum: 0, hist: new Array(10).fill(0) });
  st.n++; st.sum += pct; st.hist[Math.min(9, Math.floor(pct / 10))]++;
}
function finishSession(me, b) {
  const now = Date.now(), kind = String(b.kind || ''); if (!KINDS.has(kind)) return { error: 'bad_kind' };
  const n = intIn(b.n, 0, 40), c = intIn(b.c, 0, n), lv = intIn(b.lv, 0, 3), key = String(b.key || '').slice(0, 120) || '-';
  if (n < MIN_N[kind]) return { error: 'too_short' };
  stat('done:' + kind);
  const pct = n ? Math.round(100 * c / n) : 0, scored = kind === 'quiz' || kind === 'diag';
  const out = { kind, pct, key }, sk = kind + ':' + key;
  // comparison with everybody who did the same before (real users only; asked before this result is added)
  const cmpTopic = scored ? compare(BOARD.stats[sk], pct) : null, cmpAll = scored ? compare(BOARD.stats[kind + ':*'], pct) : null;
  if (cmpTopic) out.cmp = Object.assign({ scope: 'topic' }, cmpTopic); else if (cmpAll) out.cmp = Object.assign({ scope: 'all' }, cmpAll);
  if (scored) { out.botsBeat = BOTS.map((_, i) => botStat(i, now).skill).filter(x => x < pct).length; out.botsTotal = BOTS.length; }
  if (!me) { out.guest = true; out.pts = 0; return out; }
  const bu = boardUser(me.id, now), dk = dayKey(now);
  const before = everyone(now), rankBefore = rankIn(before, me.id, bu.wxp, 'wxp'), lvBefore = Ranks.levelOf(bu.xp).i;
  const hadToday = !!bu.days[dk], streakNow = streakOf(bu, now) + (hadToday ? 0 : 1);
  const day = bu.days[dk] || (bu.days[dk] = { xp: 0, n: 0, keys: {} }), bonus = [], seen = day.keys[sk] || 0;
  let pts = basePoints(kind, n, c) * REPEAT[Math.min(seen, 3)];
  if (seen) bonus.push({ id: 'repeat', x: REPEAT[Math.min(seen, 3)] });
  if (streakNow >= 2) { const sm = 1 + Math.min(streakNow - 1, 10) * 0.05; pts *= sm; bonus.push({ id: 'streak', x: Math.round(sm * 100) / 100 }); }
  if (kind === 'diag' && lv) {
    const prev = bu.lastDiag[key] || 0;
    if (!prev) { pts += 15; bonus.push({ id: 'firstDiag', pts: 15 }); } else if (lv > prev) { pts += 25; bonus.push({ id: 'levelUp', pts: 25 }); }
    bu.lastDiag[key] = Math.max(prev, lv);
  }
  const raw = Math.round(pts); pts = Math.max(0, Math.min(raw, DAY_CAP - day.xp));
  if (pts < raw) bonus.push({ id: 'dayCap', pts: DAY_CAP });
  bu.xp += pts; bu.wxp += pts; bu.sess++; day.xp += pts; day.n++; day.keys[sk] = seen + 1;
  const dks = Object.keys(bu.days).sort(); while (dks.length > KEEP_DAYS) delete bu.days[dks.shift()];
  if (scored && seen < 3) { addStat(sk, pct); addStat(kind + ':*', pct); }
  saveBoard();
  const after = everyone(now), lvAfter = Ranks.levelOf(bu.xp);
  return Object.assign(out, {
    pts, bonus, xp: bu.xp, wxp: bu.wxp, level: lvAfter.i, leveledUp: lvAfter.i > lvBefore, streak: streakOf(bu, now),
    rankWeek: rankIn(after, me.id, bu.wxp, 'wxp'), rankWeekBefore: rankBefore, ofWeek: after.filter(e => e.wxp > 0 || e.uid === me.id).length,
    rankAll: rankIn(after, me.id, bu.xp, 'xp'), ofAll: after.length, dayLeft: Math.max(0, DAY_CAP - day.xp)
  }, gapOf(after, me.id, bu.wxp, 'wxp'));
}
function leaderboard(me, scope) {
  const now = Date.now(), field = scope === 'all' ? 'xp' : 'wxp', all = sorted(everyone(now), field);
  const active = all.filter(e => e[field] > 0 || (me && e.uid === me.id));
  const row = (e, i) => ({ rank: i + 1, name: e.name, anon: !!e.anon, av: e.av, xp: e[field], total: e.xp, lvl: Ranks.levelOf(e.xp).i, bot: !!e.bot, me: !!(me && e.uid === me.id) });
  const top = active.slice(0, 20).map(row);
  let mine = null;
  if (me) {
    const bu = boardUser(me.id, now), i = active.findIndex(e => e.uid === me.id), lv = Ranks.levelOf(bu.xp);
    const dayXp = (bu.days[dayKey(now)] || {}).xp || 0;
    mine = Object.assign({ rank: i >= 0 ? i + 1 : active.length + 1, xp: bu[field], total: bu.xp, wxp: bu.wxp, lvl: lv.i, pct: lv.pct, left: lv.left, hide: !!me.hide, streak: streakOf(bu, now), dayXp, dayLeft: Math.max(0, DAY_CAP - dayXp), sess: bu.sess }, weekActivity(bu, now), gapOf(all, me.id, bu[field], field));
    if (i >= 20) top.push(row(active[i], i));
  }
  return { scope: scope === 'all' ? 'all' : 'week', entries: top, me: mine, real: active.filter(e => !e.bot).length, of: active.length, resetsIn: weekStart(now) + 6048e5 - now };
}
const fbHits = new Map(), sessHits = new Map();
function limiter(map, ip, max) { const now = Date.now(); let h = map.get(ip); if (!h || h.reset < now) { h = { n: 0, reset: now + 600000 }; map.set(ip, h); } if (map.size > 5000) for (const [k, v] of map) if (v.reset < now) map.delete(k); return ++h.n <= max; }

/* ---------- limits ---------- */
const hits = new Map();
let day = new Date().toDateString(), dayCount = 0;
function allow(ip, cost) {
  const now = Date.now();
  if (new Date().toDateString() !== day) { day = new Date().toDateString(); dayCount = 0; }
  if (dayCount + cost > DAILY) return false;
  let h = hits.get(ip);
  if (!h || h.reset < now) { h = { n: 0, reset: now + 600000 }; hits.set(ip, h); }
  if (h.n + cost > RATE) return false;
  h.n += cost; dayCount += cost;
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  return true;
}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';

/* ---------- Claude ---------- */
async function claude({ system, prompt, content, tier, max, search }) {
  const body = { model: tier === 'quick' ? MODEL_FAST : tier === 'ocr' ? MODEL_OCR : MODEL, max_tokens: max || 1800, system, messages: [{ role: 'user', content: content || prompt }] };
  if (search) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4 }];
  const out = { text: '', results: [], citations: [] };
  let messages = body.messages;
  for (let round = 0; round < 3; round++) {
    const r = await fetch(BASE + '/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(Object.assign({}, body, { messages })),
      signal: AbortSignal.timeout(120000)
    });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      const e = new Error('Claude API ' + r.status + ': ' + t.slice(0, 300));
      e.code = r.status === 429 || r.status === 529 ? 'rate_limited' : 'upstream';
      throw e;
    }
    const j = await r.json();
    let text = '';
    for (const b of j.content || []) {
      if (b.type === 'text') {
        text += b.text;
        for (const c of b.citations || []) if (c && c.url) out.citations.push({ url: c.url, title: c.title || '', cited: c.cited_text || '' });
      } else if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
        for (const x of b.content) if (x && x.url) out.results.push({ url: x.url, title: x.title || '' });
      }
    }
    out.text = text;
    if (j.stop_reason === 'max_tokens') console.warn('[claude] answer cut at max_tokens (' + body.max_tokens + ')');
    if (j.stop_reason === 'pause_turn') { messages = messages.concat([{ role: 'assistant', content: j.content }]); continue; }
    break;
  }
  return out;
}

/* ---------- HTTP helpers ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const SEC = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://i.ytimg.com; media-src 'self' https:; frame-src https://www.youtube-nocookie.com; worker-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'"
};
function send(res, code, body, type) { res.writeHead(code, Object.assign({ 'content-type': type || 'application/json; charset=utf-8', 'cache-control': 'no-store' }, SEC)); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); }
function readBody(req, limit) {
  return new Promise((ok, bad) => {
    let size = 0; const parts = [];
    req.on('data', c => { size += c.length; if (size > limit) { bad(Object.assign(new Error('too large'), { code: 'too_large' })); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')); } catch (e) { bad(Object.assign(e, { code: 'bad_json' })); } });
    req.on('error', bad);
  });
}
function serveStatic(req, res) {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep) && file !== PUBLIC) return send(res, 403, 'Forbidden', 'text/plain');
  fs.stat(file, (e, s) => {
    if (e || !s.isFile()) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const ext = path.extname(file).toLowerCase();
    /* html/js/css are revalidated on every visit (ETag → 304 when unchanged), so an updated app.js or config.js shows up at once;
       images, fonts and vendor libraries keep the one-hour cache */
    const live = (ext === '.html' || ext === '.js' || ext === '.css') && !/^\/vendor\//.test(p);
    const etag = 'W/"' + s.size.toString(16) + '-' + Math.round(s.mtimeMs).toString(16) + '"';
    if (live && req.headers['if-none-match'] === etag) { res.writeHead(304, Object.assign({ etag, 'cache-control': 'no-cache' }, SEC)); return res.end(); }
    const head = Object.assign({ 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': live ? 'no-cache' : 'public, max-age=3600', 'accept-ranges': 'bytes' }, live ? { etag } : {}, SEC);
    /* Safari and iOS play a video only if the server answers Range requests (206 Partial Content); the same lets any browser seek */
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      let a = m[1] === '' ? Math.max(0, s.size - +m[2]) : +m[1], b = m[1] === '' || m[2] === '' ? s.size - 1 : Math.min(+m[2], s.size - 1);
      if (a > b || a >= s.size) { res.writeHead(416, Object.assign({ 'content-range': 'bytes */' + s.size }, SEC)); return res.end(); }
      res.writeHead(206, Object.assign(head, { 'content-range': 'bytes ' + a + '-' + b + '/' + s.size, 'content-length': b - a + 1 }));
      return req.method === 'HEAD' ? res.end() : fs.createReadStream(file, { start: a, end: b }).pipe(res);
    }
    res.writeHead(200, Object.assign(head, { 'content-length': s.size }));
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
const norm = u => String(u || '').replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase();

/* ---------- routes ---------- */
const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/api/health') return send(res, 200, { ok: true, ai: !!KEY, search: !!KEY && SEARCH, model: KEY ? MODEL : null, accounts: true, ocr: !!KEY, board: true, store: REMOTE ? (remoteReady ? 'remote' : 'remote-down') : 'files', v: VERSION });

    if (url === '/api/run' && req.method === 'POST') {
      if (!KEY) return send(res, 503, { error: 'no_key' });
      const body = await readBody(req, 3000000);
      if (!Engine.TASKS.includes(body.task)) return send(res, 400, { error: 'bad_task' });
      if (!allow(ipOf(req), 2)) return send(res, 429, { error: 'rate_limited' });
      res.writeHead(200, Object.assign({ 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }, SEC));
      const line = o => res.write(JSON.stringify(o) + '\n');
      const t0 = Date.now();
      // A quiz can take a minute to write and check. Send a blank line every 10 s so that proxies
      // (Render, Cloudflare, mobile networks) do not close a connection that looks idle.
      const beat = setInterval(() => { try { res.write('\n'); } catch (e) {} }, 10000);
      try {
        const result = await Engine.run(body.task, body.payload, r => claude(r).then(o => o.text), n => line({ step: n }));
        clearInterval(beat); stat('run:' + body.task);
        res.end(JSON.stringify({ result }) + '\n');
        console.log('[run]', body.task, 'ok', Math.round((Date.now() - t0) / 1000) + 's');
      } catch (e) {
        clearInterval(beat);
        stat('runfail:' + body.task);
        console.error('[run]', body.task, 'failed after', Math.round((Date.now() - t0) / 1000) + 's:', e.message);
        res.end(JSON.stringify({ error: e.code || 'failed' }) + '\n');
      }
      return;
    }

    if (url === '/api/ev' && req.method === 'POST') {
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      if (!limiter(evHits, ipOf(req), 200)) return send(res, 429, { error: 'too_many' });
      const b = await readBody(req, 1200), ev = String(b.e || ''), arg = String(b.a || '').slice(0, 40), cid = String(b.c || '');
      if (!EVENTS.has(ev) || !/^[\w:.-]{0,40}$/.test(arg) || !/^[a-z0-9]{12,40}$/.test(cid)) return send(res, 400, { error: 'bad' });
      stat(ev + (arg ? ':' + arg : ''), cid);
      return send(res, 204, '');
    }

    if (url === '/api/stats' && req.method === 'GET') {
      if (!ADMIN) return send(res, 404, { error: 'not_found' });
      if (!limiter(statHits, ipOf(req), 30) || !isAdmin(req)) return send(res, 401, { error: 'token' });
      return send(res, 200, Object.assign(statsReport(), { feedback: await recentFeedback(40), v: VERSION }));
    }

    if (url === '/api/leaderboard' && req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams, out = leaderboard(userOf(req), q.get('scope'));
      if (q.get('me')) out.entries = [];   // the header only needs my own score, not the table
      return send(res, 200, out);
    }

    if (url === '/api/session' && req.method === 'POST') {
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      if (!limiter(sessHits, ipOf(req), 60)) return send(res, 429, { error: 'too_many' });
      const out = finishSession(userOf(req), await readBody(req, 4000));
      return send(res, out.error ? 400 : 200, out);
    }

    if (url === '/api/feedback' && req.method === 'POST') {
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      if (!limiter(fbHits, ipOf(req), 40)) return send(res, 429, { error: 'too_many' });
      const b = await readBody(req, 4000), me = userOf(req), f = path.join(DATA, 'feedback.jsonl');
      const rec = { t: Date.now(), kind: String(b.kind || '').slice(0, 20), mode: String(b.mode || '').slice(0, 20), lang: String(b.lang || '').slice(0, 3), r: b.r > 0 ? 1 : b.r < 0 ? -1 : 0, note: String(b.note || '').slice(0, 300), uid: me ? me.id : null };
      stat('fb:' + (rec.mode || rec.kind || 'x').replace(/[^\w-]/g, '') + (rec.r > 0 ? ':up' : rec.r < 0 ? ':down' : ':none'));
      let size = 0; try { size = fs.statSync(f).size; } catch (e) {}
      if (size < 5e6) fs.appendFile(f, JSON.stringify(rec) + '\n', () => {});   // one line per vote; read it with any text editor
      if (remoteReady) rcmd(['RPUSH', 'aiqap:feedback', JSON.stringify(rec)]).catch(e => console.error('[remote] feedback: ' + e.message));
      return send(res, 200, { ok: true });
    }

    if (url === '/api/ocr' && req.method === 'POST') {
      // a photo or a scanned page → text (Claude reads the image; the key stays on the server)
      if (!KEY) return send(res, 503, { error: 'no_key' });
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      const body = await readBody(req, 8000000), img = String(body.image || ''), i = img.indexOf(';base64,');
      const type = img.slice(0, i).replace('data:', ''), data = img.slice(i + 8);
      if (!img.startsWith('data:image/') || i < 0 || !['image/jpeg', 'image/png', 'image/webp'].includes(type) || data.length < 100 || data.length > 7000000 || /[^A-Za-z0-9+/=]/.test(data.slice(0, 2000))) return send(res, 400, { error: 'bad_image' });
      if (!allow(ipOf(req), 3)) return send(res, 429, { error: 'rate_limited' });
      const o = await claude({
        system: 'You transcribe study materials from photos and scans (textbook pages, slides, lecture notes, handwriting). Output ONLY the text you can read, in the original language (Kazakh, Russian, English or German) and with its original spelling, including letters like ә ғ қ ң ө ұ ү һ і. Keep paragraph breaks as blank lines; write tables row by row. Never translate, summarise, explain or add anything. If nothing is readable, output nothing.',
        content: [{ type: 'image', source: { type: 'base64', media_type: type, data } }, { type: 'text', text: 'Transcribe this image.' }],
        tier: 'ocr', max: 3500
      });
      return send(res, 200, { text: String(o.text || '').trim().slice(0, 30000) });
    }

    if (url === '/api/sources' && req.method === 'POST') {
      if (!KEY || !SEARCH) return send(res, 503, { error: 'no_search' });
      const body = await readBody(req, 20000);
      const topic = String(body.topic || '').trim().slice(0, 200);
      if (!topic) return send(res, 400, { error: 'empty' });
      if (!allow(ipOf(req), 3)) return send(res, 429, { error: 'rate_limited' });
      const o = await claude(Object.assign({ search: true }, Engine.sourcesPrompt(topic, body.lang)));
      const found = new Map();
      for (const r of o.results) found.set(norm(r.url), r);
      for (const c of o.citations) if (!found.has(norm(c.url))) found.set(norm(c.url), { url: c.url, title: c.title });
      let list = [];
      try { list = (Engine.parseJSON(o.text).sources || []).filter(s => s && found.has(norm(s.url))); } catch (e) { list = []; }
      if (!list.length) list = o.citations.map(c => ({ title: c.title, url: c.url, summary: c.cited }));
      const seen = new Set(), sources = [];
      for (const s of list) {
        const k = norm(s.url); if (!/^https:\/\//i.test(s.url) || seen.has(k)) continue; seen.add(k);
        const cited = o.citations.find(c => norm(c.url) === k);
        sources.push({ id: 'S' + (sources.length + 1), title: String(s.title || (found.get(k) || {}).title || s.url).slice(0, 200), url: s.url, text: String(s.summary || (cited && cited.cited) || '').slice(0, 600), web: true });
        if (sources.length >= 5) break;
      }
      return send(res, 200, { sources });
    }

    if (url.startsWith('/api/auth/') || url === '/api/state') {
      if (req.method !== 'GET' && !sameOrigin(req)) return send(res, 403, { error: 'origin' });
      const me = userOf(req);
      if (url === '/api/auth/me') return send(res, 200, { user: me ? pubUser(me) : null });
      if (url === '/api/auth/register' && req.method === 'POST') {
        if (!allowAuth(ipOf(req))) return send(res, 429, { error: 'too_many' });
        const b = await readBody(req, 10000), name = String(b.name || '').trim().slice(0, 40), email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
        if (!name) return send(res, 400, { error: 'name' });
        if (!EMAIL.test(email)) return send(res, 400, { error: 'email' });
        if (pw.length < 8 || pw.length > 200) return send(res, 400, { error: 'password' });
        if (DB.users.byEmail[email]) return send(res, 409, { error: 'exists' });
        const id = crypto.randomUUID(), salt = crypto.randomBytes(16).toString('hex');
        const u = { id, name, email, salt, hash: await hashPw(pw, salt), av: crypto.randomInt(6), created: Date.now() };
        DB.users.users[id] = u; DB.users.byEmail[email] = id; saveUsers();
        startSession(req, res, id); return send(res, 200, { user: pubUser(u) });
      }
      if (url === '/api/auth/login' && req.method === 'POST') {
        if (!allowAuth(ipOf(req))) return send(res, 429, { error: 'too_many' });
        const b = await readBody(req, 10000), email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
        const u = DB.users.users[DB.users.byEmail[email]];
        const h = await hashPw(pw, u ? u.salt : 'no-user-salt');
        if (!u || !crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(u.hash, 'hex'))) return send(res, 401, { error: 'bad_login' });
        startSession(req, res, u.id); return send(res, 200, { user: pubUser(u) });
      }
      if (url === '/api/auth/logout' && req.method === 'POST') {
        const t = cookieOf(req); if (t) { delete DB.sessions[sha(t)]; saveSessions(); }
        setCookie(req, res, '', 0); return send(res, 200, { ok: true });
      }
      if (!me) return send(res, 401, { error: 'no_session' });
      if (url === '/api/auth/profile' && req.method === 'POST') {
        const b = await readBody(req, 10000), name = String(b.name || '').trim().slice(0, 40);
        if (name) me.name = name; if (b.av !== undefined) me.av = Math.max(0, Math.min(5, b.av | 0));
        if (b.hide !== undefined) me.hide = !!b.hide;   // hide my name in the rating
        saveUsers(); return send(res, 200, { user: pubUser(me) });
      }
      if (url === '/api/auth/password' && req.method === 'POST') {
        if (!allowAuth(ipOf(req))) return send(res, 429, { error: 'too_many' });
        const b = await readBody(req, 10000), oldPw = String(b.old || ''), pw = String(b.password || '');
        if (pw.length < 8 || pw.length > 200) return send(res, 400, { error: 'password' });
        if (!crypto.timingSafeEqual(Buffer.from(await hashPw(oldPw, me.salt), 'hex'), Buffer.from(me.hash, 'hex'))) return send(res, 401, { error: 'bad_login' });
        me.salt = crypto.randomBytes(16).toString('hex'); me.hash = await hashPw(pw, me.salt); saveUsers();
        const cur = sha(cookieOf(req)); for (const k in DB.sessions) if (DB.sessions[k].uid === me.id && k !== cur) delete DB.sessions[k]; saveSessions(); // sign out other devices
        return send(res, 200, { ok: true });
      }
      const file = path.join(DATA, 'state', me.id + '.json');
      if (url === '/api/state' && req.method === 'GET') { let st = null; try { st = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {} return send(res, 200, { state: st }); }
      if (url === '/api/state' && req.method === 'PUT') {
        const b = await readBody(req, 3000000);
        if (!b.state || typeof b.state !== 'object') return send(res, 400, { error: 'state' });
        writeState(me.id, JSON.stringify(pruneState(b.state, Date.now())));
        return send(res, 200, { ok: true });
      }
      return send(res, 404, { error: 'not_found' });
    }

    if (url.startsWith('/api/')) return send(res, 404, { error: 'not_found' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    return serveStatic(req, res);
  } catch (e) {
    console.error('[server]', req.method, url, e.message);
    if (!res.headersSent) send(res, e.code === 'too_large' ? 413 : e.code === 'bad_json' ? 400 : 500, { error: e.code || 'failed' });
    else res.end();
  }
});
restore().then(() => {
  loadAll(); loadStats(); sweepHistory(); setInterval(sweepHistory, 24 * 3600 * 1000).unref();
  server.listen(PORT, () => console.log('AIQAP: http://localhost:' + PORT + (KEY ? ' (AI: ' + MODEL + ')' : ' (AI key missing: only the ready topics work)')));
});
