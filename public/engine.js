/* AIQAP engine — the tutor's prompts and the two-pass (draft → verify) pipeline.
   One file, used in two places:
   - on the server (server.js requires it and calls Claude with the API key kept on the server);
   - in the browser, only when the page runs inside Claude (preview mode, no key in the page).
   run(task, payload, call, onStep) → result. `call({system, prompt, tier, max})` must return the model's text. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AIQAPEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LN = { kk: 'Kazakh (қазақ тілі)', ru: 'Russian', en: 'English' };
  const lim = (s, n) => String(s == null ? '' : s).slice(0, n);
  const arr = x => (Array.isArray(x) ? x : []);
  const err = (code, msg) => Object.assign(new Error(msg || code), { code });

  function parseJSON(s) {
    if (s && typeof s === 'object') return s;
    s = String(s || '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw err('bad_json');
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { const r = rescue(s.slice(a)); if (r) return r; throw err('bad_json'); }
  }
  /* If an answer was cut off, keep every complete item of its first list, e.g. 7 of 9 questions. */
  function rescue(s) {
    const m = /"(questions|cards|sources)"\s*:\s*\[/.exec(s); if (!m) return null;
    const items = []; let i = m.index + m[0].length, depth = 0, start = -1, str = false, esc = false;
    for (; i < s.length; i++) {
      const ch = s[i];
      if (str) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') str = false; continue; }
      if (ch === '"') str = true;
      else if (ch === '{') { if (!depth) start = i; depth++; }
      else if (ch === '}') { depth--; if (!depth && start >= 0) { try { items.push(JSON.parse(s.slice(start, i + 1))); } catch (e) {} start = -1; } }
      else if (ch === ']' && !depth) break;
    }
    return items.length ? { [m[1]]: items } : null;
  }

  /* ---------- input hygiene: everything from the browser is limited in size ---------- */
  function clean(p) {
    p = p && typeof p === 'object' ? p : {};
    const m = p.material && typeof p.material === 'object' ? p.material : {};
    const out = {
      lang: LN[p.lang] ? p.lang : 'kk',
      mode: lim(p.mode, 20),
      opening: !!p.opening,
      aspect: lim(p.aspect, 200),
      text: lim(p.text, 6000),
      caseText: lim(p.caseText, 1500),
      n: Math.max(3, Math.min(20, p.n | 0 || 8)),
      // big sets are written in several small batches (the browser sends part k of m and what already exists)
      part: Math.max(1, Math.min(6, p.part | 0 || 1)), parts: Math.max(1, Math.min(6, p.parts | 0 || 1)),
      avoid: arr(p.avoid).slice(0, 40).map(x => lim(x, 160)).filter(Boolean),
      subs: arr(p.subs).slice(0, 8).map(x => lim(x, 80)).filter(Boolean),
      msgs: arr(p.msgs).slice(-16).map(x => ({ who: x && x.who === 'ai' ? 'ai' : 'me', text: lim(x && x.text, 2000) })),
      peer: p.peer && typeof p.peer === 'object' ? {
        q: lim(p.peer.q, 600), options: arr(p.peer.options).slice(0, 5).map(o => lim(o, 300)), answer: p.peer.answer | 0,
        choice1: p.peer.choice1 | 0, reason1: lim(p.peer.reason1, 1500), counter: lim(p.peer.counter, 2000),
        choice2: p.peer.choice2 | 0, reason2: lim(p.peer.reason2, 1500)
      } : null,
      material: {
        kind: m.kind === 'own' ? 'own' : 'topic',
        topic: lim(m.topic, 200),
        sources: arr(m.sources).slice(0, 8).map((s, i) => ({ id: lim(s.id || 'S' + (i + 1), 8), title: lim(s.title, 200), url: lim(s.url, 400), text: lim(s.text, 1500) })),
        chunks: arr(m.chunks).slice(0, 600).map((c, i) => ({ id: lim(c.id || 'c' + (i + 1), 10), label: lim(c.label, 80), text: lim(c.text, 2500) }))
      }
    };
    let used = 0; // keep the prompt affordable even if a client sends a whole book
    out.material.chunks = out.material.chunks.filter(c => (used += c.text.length) <= 70000);
    return out;
  }

  function ctx(p) {
    const m = p.material;
    if (m.kind === 'own') {
      let s = '';
      for (const c of m.chunks) {
        const line = '[' + c.id + '] (' + c.label + ') ' + c.text + '\n';
        if (s.length + line.length > 45000) break;
        s += line;
      }
      return 'LEARNER MATERIAL — rely ONLY on this. Each piece has an id in square brackets and its location (slide / page / section / paragraph). Cite pieces by id, e.g. [c3].\n' + s;
    }
    return 'TOPIC: ' + m.topic + '\nSOURCES — cite by id, e.g. [S1]:\n' +
      m.sources.map(s => '[' + s.id + '] ' + s.title + ' — ' + s.url + '\n' + s.text).join('\n');
  }

  function rules(p) {
    const L = LN[p.lang];
    return 'You are Ai-Dos ("Дос" means "friend" in Kazakh), the AI tutor of the AIQAP platform, for school and university learners and future teachers in Kazakhstan. You teach thinking, not memorisation, using methods from leading universities: Socratic questioning, the case method, Peer Instruction (Eric Mazur, Harvard), retrieval practice and spaced repetition.\n' +
      'Rules — always:\n' +
      '1. Never give the final answer straight away; guide the learner with questions so they reach it themselves.\n' +
      '2. Ask exactly ONE question per message. Keep messages short (2–5 sentences).\n' +
      '3. Adapt to the learner: if they struggle, simplify and give a small hint; if they are confident, go deeper.\n' +
      '4. Warm, supportive tone; praise reasoning and effort; never shame mistakes.\n' +
      '5. Never invent facts, quotes, studies or statistics. State only facts supported by the SOURCES or MATERIAL; if unsure, say so.\n' +
      '6. Write ONLY in ' + L + '. Understand learner input in Kazakh (including informal spelling, Latin-script Kazakh and Kazakh–Russian mixing), Russian and English. In Kazakh use correct standard terminology (e.g. жасанды интеллект (ЖИ), оқушы, мұғалім, жағдаят, дереккөз, көмірқышқыл газы).' +
      (p.material.kind === 'own' ? '\n7. MATERIAL MODE: rely ONLY on the learner\'s material. If the answer is not in it, say honestly (in ' + L + ') that the material does not contain it — do not answer from general knowledge.' : '');
  }

  const MODE = {
    socratic: 'MODE: Socratic dialogue on the topic. Start from what the learner already thinks; ask "Why do you think so? Give an example." Lead step by step. Only after the learner has reasoned it through, confirm and briefly summarise.',
    case: 'MODE: Pedagogical case. The learner acts as the teacher and solves the CASE below — a school classroom situation. Analyse their proposed solution: ask "Why this particular approach?", then probe causes, concrete actions, how they would check it worked, and alternatives. Stay strictly within school and teaching situations, never everyday or household scenarios.',
    peerCounter: 'MODE: Peer Instruction, step 2. The learner chose an answer to the QUESTION and justified it. Play the thoughtful peer: give ONE strong counterargument or a challenging consideration against their choice (even if their choice is correct — then play devil\'s advocate), without revealing which option is correct. End with one question asking them to reconsider.',
    peerFinal: 'MODE: Peer Instruction, step 3. The learner has given a final answer after the counterargument. Now reveal whether it is correct, explain why in 2–4 sentences using the sources, and acknowledge how their reasoning changed (or held). End with one short reflection question.'
  };
  const CLAIMS = 'Return ONLY JSON: {"reply": string, "claims": [{"text": string, "ref": string|null}]} — "claims" lists every factual statement in "reply" with its source id ("S1" or "c3") or null.';
  const conv = p => p.msgs.map(m => (m.who === 'ai' ? 'TUTOR: ' : 'LEARNER: ') + m.text).join('\n') || '(none)';
  const peerBlock = p => p.peer ? 'QUESTION: ' + p.peer.q + '\nOPTIONS:\n' + p.peer.options.map((o, i) => String.fromCharCode(65 + i) + ') ' + o).join('\n') +
    '\nLEARNER FIRST CHOICE: ' + String.fromCharCode(65 + p.peer.choice1) + ' — reason: ' + (p.peer.reason1 || '(none)') +
    (p.peer.counter ? '\nCOUNTERARGUMENT GIVEN: ' + p.peer.counter : '') : '';

  function verifyPrompt(p, draft, kind) {
    const L = LN[p.lang];
    return {
      system: 'You are the verification pass (second pass) of AIQAP. You check a draft against the SOURCES/MATERIAL. You never add new facts.',
      prompt: [
        'Check the DRAFT against the SOURCES/MATERIAL below.',
        kind === 'msg'
          ? '- Keep questions, encouragement and pedagogical wording as they are.' + (p.mode === 'case' ? ' General pedagogical reasoning and questions are not factual claims; check only subject-matter facts, statistics and named research.' : '') +
            '\n- For each factual statement: if supported, keep it and record its reference; if it cannot be verified, remove it, or if essential keep it but prefix it with "⚠".' +
            (p.material.kind === 'own' ? '\n- If the draft answers something the MATERIAL does not contain, replace that part with an honest note (in ' + L + ') that the material does not contain it, and set "inMaterial" to false.' : '') +
            '\n- Keep the language (' + L + ') and keep exactly one question.' +
            '\nReturn ONLY JSON: {"reply": string, "refs": [{"ref": "S1" or "c3", "fragment": "supporting fragment from that source or piece, max 20 words"}], "flagged": [string], "inMaterial": boolean}'
          : '- Check every item (question, answer key, explanation, card) against the SOURCES/MATERIAL. For questions make sure the marked correct option is right; fix or remove a question otherwise.' +
            '\n- Keep supported items and set their "ref" to the supporting id. Remove items that cannot be supported; if essential keep them with the text prefixed by "⚠".' +
            '\n- Keep the language (' + L + ') and exactly the same JSON structure, plus "flagged": [short notes on what you removed or marked] and "refs": [{"ref": string, "fragment": string (max 20 words)}].' +
            '\nReturn ONLY JSON.',
        ctx(p),
        'DRAFT:\n' + JSON.stringify(draft)
      ].join('\n\n'),
      tier: 'quick', max: kind === 'msg' ? 2500 : 7000
    };
  }

  const msgFinal = (p, d, v) => {
    const draft = lim(d && d.reply, 4000).trim();
    if (!draft) throw err('empty');
    if (!v || !v.reply) return { text: draft, refs: arr(d.claims).filter(c => c && c.ref).map(c => ({ ref: String(c.ref) })), flagged: [], verified: false };
    return { text: lim(v.reply, 4000), refs: arr(v.refs).slice(0, 10).map(r => ({ ref: lim(r && r.ref, 12), fragment: lim(r && r.fragment, 300) })), flagged: arr(v.flagged).map(x => lim(x, 300)).slice(0, 8), notIn: p.material.kind === 'own' && v.inMaterial === false, verified: true };
  };
  const qNorm = q => q && typeof q === 'object' && q.q && Array.isArray(q.options) && q.options.length >= 2 ? {
    q: lim(q.q, 600), options: q.options.slice(0, 4).map(o => lim(o, 300)), answer: Math.max(0, Math.min(3, q.answer | 0)),
    sub: lim(q.sub, 80), level: Math.max(1, Math.min(3, q.level | 0 || 2)), why: lim(q.why, 700), ref: q.ref ? lim(q.ref, 12) : null,
    hint: lim(q.hint, 300),
    // why each wrong option is tempting but wrong ("" for the correct one): the heart of useful feedback
    wrongWhy: arr(q.wrongWhy).slice(0, 4).map(x => lim(x, 300))
  } : null;
  /* the same list of items, without repeats (compares the first words of the question or card) */
  const dedupe = (list, key) => { const seen = new Set(); return list.filter(x => { const k = String(key(x) || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 60); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
  const levelMix = k => { const a = Math.round(k / 3), c = Math.round(k / 3); return [a, Math.max(0, k - a - c), c]; };
  const batchHint = p => (p.parts > 1 ? '\nThis is batch ' + p.part + ' of ' + p.parts + ': split the material (or the topic) into ' + p.parts + ' parts in order and use ONLY the ' + p.part + (p.part === 1 ? 'st' : p.part === 2 ? 'nd' : p.part === 3 ? 'rd' : 'th') + ' part, so batches do not overlap.' : '') +
    (p.avoid.length ? '\nThese already exist — do NOT repeat or rephrase them:\n' + p.avoid.map(x => '- ' + x).join('\n') : '') +
    (p.subs.length ? '\nReuse these subtopic names whenever they fit: ' + p.subs.join(' | ') : '');
  const pick = (d, v, key) => (v && Array.isArray(v[key]) && v[key].length ? v : d);

  const TASKS = {
    tutor: {
      draft: p => ({ system: rules(p), prompt: [MODE[p.mode] || MODE.socratic, ctx(p), p.mode === 'case' ? 'CASE:\n' + p.caseText : '', 'CONVERSATION SO FAR:\n' + conv(p), p.opening ? 'TASK: Open the dialogue: greet in one short sentence and ask the first question.' : 'TASK: Write the next tutor message.', CLAIMS].filter(Boolean).join('\n\n'), max: 900 }),
      verify: (p, d) => verifyPrompt(p, d, 'msg'), final: msgFinal
    },
    caseGen: {
      draft: p => ({ system: rules(p), prompt: 'Create ONE short pedagogical case (3–5 sentences) in ' + LN[p.lang] + ': a realistic situation in a school lesson in Kazakhstan, connected if possible to the subject of the material below. Give grade, subject, what happens and the problem. Only school / classroom / teaching situations (e.g. low engagement, a mixed-ability class, copying from AI, conflict during group work, a student afraid to answer) — never everyday or household situations. End by asking the learner, as the teacher, what they would do. Do not suggest a solution.\n\n' + ctx(p) + '\n\nReturn ONLY JSON: {"case": string}', max: 700 }),
      final: (p, d) => { const c = lim(d && d.case, 1500).trim(); if (!c) throw err('empty'); return { case: c }; }
    },
    feynman: {
      draft: p => ({ system: rules(p), prompt: 'MODE: Recall / Feynman. Without looking at the material, the learner explained the aspect "' + p.aspect + '" of the topic. Compare their text with the SOURCES/MATERIAL.\n' +
        'Return ONLY JSON: {"correct":[{"text":string,"ref":string|null}],"missed":[{"text":string,"ref":string|null}],"wrong":[{"text":string,"ref":string|null}],"improve":[string],"question":string}\n' +
        '- correct: what they explained correctly; missed: important points of this aspect they left out (only points present in the SOURCES/MATERIAL); wrong: inaccurate statements, each with the correct version; improve: 1–3 concrete tips on the explanation itself (clarity, cause → effect, examples); question: ONE follow-up question. Everything in ' + LN[p.lang] + ', supportive tone.\n\n' + ctx(p) + '\n\nLEARNER TEXT:\n' + p.text, max: 1400 }),
      verify: (p, d) => verifyPrompt(p, d, 'json'),
      final: (p, d, v) => {
        const s = pick(d, v, 'correct');
        const items = x => arr(x).map(i => typeof i === 'string' ? { text: lim(i, 500), refs: [] } : { text: lim(i && i.text, 500), refs: i && i.ref ? [{ ref: lim(i.ref, 12) }] : [] }).filter(i => i.text).slice(0, 8);
        return { good: items(s.correct), miss: items(s.missed), wrong: items(s.wrong), imp: arr(s.improve).map(x => lim(x, 400)).slice(0, 4), q: lim(s.question, 500), refs: v ? arr(v.refs).slice(0, 10) : [], flagged: v ? arr(v.flagged).map(x => lim(x, 300)).slice(0, 8) : [], verified: !!(v && Array.isArray(v.correct)) };
      }
    },
    pool: {
      draft: p => { const k = Math.max(3, Math.min(10, p.n)), m = levelMix(k); return { system: rules(p), prompt: 'Write ' + k + ' multiple-choice questions on the material below for a diagnostic test and a quiz: ' + m[0] + ' at level 1 (basic recall), ' + m[1] + ' at level 2 (understanding / application), ' + m[2] + ' at level 3 (analysis). Each has 4 options, exactly one correct, and the wrong options must be plausible. Group them into 3–4 short subtopic names. Everything in ' + LN[p.lang] + '. Only facts supported by the SOURCES/MATERIAL.' + batchHint(p) + '\n' +
        'Return ONLY JSON: {"questions":[{"q":string,"options":[string,string,string,string],"answer":0-3,"level":1|2|3,"sub":string,"why":string (1–2 sentences explaining the correct answer),"hint":string (one short nudge toward the answer that does NOT reveal it),"wrongWhy":[string,string,string,string] (for every WRONG option one short sentence on why it is tempting but wrong; "" for the correct option),"ref":string}]}\n\n' + ctx(p), max: 8000 }; },
      verify: (p, d) => verifyPrompt(p, d, 'json'),
      final: (p, d, v) => { const s = pick(d, v, 'questions'); const qs = dedupe(arr(s.questions).map(qNorm).filter(Boolean), x => x.q); if (qs.length < Math.min(3, p.n)) throw err('empty'); return { questions: qs, flagged: v ? arr(v.flagged).map(x => lim(x, 300)).slice(0, 8) : [], verified: !!(v && Array.isArray(v.questions)) }; }
    },
    cards: {
      draft: p => ({ system: rules(p), prompt: 'Make ' + p.n + ' flashcards on the most important ideas of the material below: a short question on the front, a precise 1–2 sentence answer on the back. Everything in ' + LN[p.lang] + '. Only facts supported by the SOURCES/MATERIAL.' + batchHint(p) + '\nReturn ONLY JSON: {"cards":[{"front":string,"back":string,"ref":string}]}\n\n' + ctx(p), max: 6000 }),
      verify: (p, d) => verifyPrompt(p, d, 'json'),
      final: (p, d, v) => { const s = pick(d, v, 'cards'); const cs = dedupe(arr(s.cards).filter(c => c && c.front && c.back).map(c => ({ front: lim(c.front, 300), back: lim(c.back, 600), ref: c.ref ? lim(c.ref, 12) : null })), c => c.front).slice(0, 20); if (!cs.length) throw err('empty'); return { cards: cs, verified: !!(v && Array.isArray(v.cards)) }; }
    },
    peerQ: {
      draft: p => ({ system: rules(p), prompt: 'Write ONE conceptual question for Peer Instruction on the material below: a statement or situation where learners often disagree, with 3 options, exactly one correct. Everything in ' + LN[p.lang] + '. Only facts supported by the SOURCES/MATERIAL.\nReturn ONLY JSON: {"q":string,"options":[string,string,string],"answer":0-2,"why":string,"ref":string}\n\n' + ctx(p), max: 900 }),
      verify: (p, d) => verifyPrompt(p, d, 'json'),
      final: (p, d, v) => { const s = v && v.q ? v : d; const q = qNorm(s); if (!q) throw err('empty'); q.options = q.options.slice(0, 3); q.answer = Math.min(q.answer, q.options.length - 1); q.verified = !!(v && v.q); return q; }
    },
    peerCounter: {
      draft: p => ({ system: rules(p), prompt: [MODE.peerCounter, ctx(p), peerBlock(p), CLAIMS].join('\n\n'), max: 800 }),
      verify: (p, d) => verifyPrompt(p, d, 'msg'), final: msgFinal
    },
    peerFinal: {
      draft: p => ({ system: rules(p), prompt: [MODE.peerFinal, ctx(p), peerBlock(p), 'LEARNER FINAL CHOICE: ' + String.fromCharCode(65 + (p.peer ? p.peer.choice2 : 0)) + ' — reason: ' + (p.peer && p.peer.reason2 || '(none)'), 'CORRECT OPTION: ' + String.fromCharCode(65 + (p.peer ? p.peer.answer : 0)), CLAIMS].join('\n\n'), max: 900 }),
      verify: (p, d) => verifyPrompt(p, d, 'msg'), final: msgFinal
    }
  };

  async function run(task, payload, call, onStep) {
    const t = TASKS[task];
    if (!t) throw err('bad_task');
    const p = clean(payload);
    const step = n => { try { onStep && onStep(n); } catch (e) { /* ignore */ } };
    step(1);
    const d = parseJSON(await call(t.draft(p)));
    let v = null;
    if (t.verify) {
      step(2);
      try { v = parseJSON(await call(t.verify(p, d))); } catch (e) { if (e && (e.code === 'not_granted' || e.code === 'rate_limited')) throw e; v = null; }
    }
    step(3);
    return t.final(p, d, v);
  }

  /* Server only: a web-search request for sources on a topic. */
  function sourcesPrompt(topic, lang) {
    return {
      system: 'You find reliable learning sources. You only report pages you actually found with the web search tool.',
      prompt: 'Use web search to find 4 reliable sources about the topic "' + lim(topic, 200) + '" for learners (encyclopedias, open textbooks, universities, official education or documentation sites). Then return ONLY JSON: {"sources":[{"title":string,"url":string,"summary":string}]} — url exactly as found in the search results; summary: 1–2 sentences in ' + (LN[lang] || LN.kk) + ' on what the page says about the core of the topic.',
      max: 1500
    };
  }

  return { run, TASKS: Object.keys(TASKS), parseJSON, sourcesPrompt, LN };
});
