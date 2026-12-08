'use strict';
/* AIQAP server — no dependencies, Node 18+.
   Serves the site from ./public and the AI API:
     GET  /api/health   → is the AI connected?
     POST /api/run      → one tutor task with the two-pass check (streams progress as NDJSON)
     POST /api/sources  → real web search for sources on a topic
     /api/auth/*        → accounts: register, login, logout, profile, password
     GET|PUT /api/state → the signed-in user's saved progress (synced across devices)
   The Anthropic API key lives only here (environment variable), never in the page.
   Accounts are stored as JSON files in DATA_DIR (passwords hashed with scrypt, sessions in httpOnly cookies). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);
const Engine = require('./public/engine.js');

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
const SEARCH = env.AIQAP_WEB_SEARCH !== 'off';
const RATE = Number(env.RATE_LIMIT) || 60;          // AI requests per visitor per 10 minutes
const DAILY = Number(env.DAILY_LIMIT) || 3000;      // AI requests per day for the whole site
const PUBLIC = path.join(__dirname, 'public');
const DATA = path.resolve(env.DATA_DIR || path.join(__dirname, 'data'));

/* ---------- accounts storage (JSON files; swap for a database later without touching the routes) ---------- */
fs.mkdirSync(path.join(DATA, 'state'), { recursive: true });
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return d; } };
const writeJSON = (f, o) => { const p = path.join(DATA, f), tmp = p + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(o)); fs.renameSync(tmp, p); };
const DB = { users: readJSON('users.json', { users: {}, byEmail: {} }), sessions: readJSON('sessions.json', {}) };
const saveUsers = () => writeJSON('users.json', DB.users), saveSessions = () => writeJSON('sessions.json', DB.sessions);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPw = async (pw, salt) => (await scrypt(pw, salt, 64)).toString('hex');
const pubUser = u => ({ id: u.id, name: u.name, email: u.email, av: u.av | 0 });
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
async function claude({ system, prompt, tier, max, search }) {
  const body = { model: tier === 'quick' ? MODEL_FAST : MODEL, max_tokens: max || 1800, system, messages: [{ role: 'user', content: prompt }] };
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
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const SEC = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'"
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
    res.writeHead(200, Object.assign({ 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' }, SEC));
    fs.createReadStream(file).pipe(res);
  });
}
const norm = u => String(u || '').replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase();

/* ---------- routes ---------- */
const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/api/health') return send(res, 200, { ok: true, ai: !!KEY, search: !!KEY && SEARCH, model: KEY ? MODEL : null, accounts: true });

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
        clearInterval(beat);
        res.end(JSON.stringify({ result }) + '\n');
        console.log('[run]', body.task, 'ok', Math.round((Date.now() - t0) / 1000) + 's');
      } catch (e) {
        clearInterval(beat);
        console.error('[run]', body.task, 'failed after', Math.round((Date.now() - t0) / 1000) + 's:', e.message);
        res.end(JSON.stringify({ error: e.code || 'failed' }) + '\n');
      }
      return;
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
        const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(b.state)); fs.renameSync(tmp, file);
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
server.listen(PORT, () => console.log('AIQAP: http://localhost:' + PORT + (KEY ? ' (AI: ' + MODEL + ')' : ' (AI key missing: only the ready topics work)')));
