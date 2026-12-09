/* AIQAP — reads learner files in the browser and splits them into numbered pieces
   so the AI can cite an exact place: [3-слайд, 2-абзац], [2-бет, 1-абзац], [1-бөлім, 4-абзац].
   .txt/.md natively, .docx and .pptx with JSZip, .pdf with PDF.js (both shipped in /vendor). */
window.AIQAPParse = (function () {
  'use strict';
  const MAX = 30 * 1024 * 1024, MAX_CHUNKS = 600;
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const fail = code => Object.assign(new Error(code), { code });
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

  function label(loc, L) {
    const f = loc.f ? '«' + loc.f + '» · ' : '', x = place(loc, L);   // several files: say which file the piece is from
    return f + x;
  }
  function place(loc, L) {
    const n = loc.n, p = loc.p;
    if (loc.t === 'slide') return L === 'kk' ? n + '-слайд, ' + p + '-абзац' : L === 'ru' ? 'слайд ' + n + ', абзац ' + p : 'slide ' + n + ', para ' + p;
    if (loc.t === 'page') return L === 'kk' ? n + '-бет, ' + p + '-абзац' : L === 'ru' ? 'стр. ' + n + ', абзац ' + p : 'page ' + n + ', para ' + p;
    if (loc.t === 'sec') return L === 'kk' ? n + '-бөлім, ' + p + '-абзац' : L === 'ru' ? 'раздел ' + n + ', абзац ' + p : 'section ' + n + ', para ' + p;
    return L === 'kk' ? p + '-абзац' : L === 'ru' ? 'абзац ' + p : 'para ' + p;
  }
  const finish = (chunks, kind) => {
    const out = chunks.filter(c => c.text).slice(0, MAX_CHUNKS).map((c, i) => ({ id: 'c' + (i + 1), loc: c.loc, text: c.text.slice(0, 2500) }));
    if (!out.length) throw fail('empty');
    return { kind, chunks: out };
  };

  function fromText(s) {
    s = String(s || '').replace(/\r\n?/g, '\n');
    let paras = s.split(/\n\s*\n/).map(clean).filter(Boolean);
    if (paras.length < 2) paras = s.split('\n').map(clean).filter(Boolean);
    if (paras.length === 1 && paras[0].length > 1200) {
      const sent = paras[0].match(/[^.!?…]+[.!?…]+|\S[^.!?…]*$/g) || [paras[0]];
      paras = []; let buf = '';
      for (const x of sent) { if ((buf + x).length > 600 && buf) { paras.push(buf.trim()); buf = ''; } buf += x + ' '; }
      if (buf.trim()) paras.push(buf.trim());
    }
    return finish(paras.map((t, i) => ({ loc: { t: 'para', p: i + 1 }, text: t })), 'text');
  }

  async function zip(buf) {
    if (!window.JSZip) throw fail('lib');
    try { return await window.JSZip.loadAsync(buf); } catch (e) { throw fail('format'); }
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');

  async function docx(buf) {
    const z = await zip(buf);
    const f = z.file('word/document.xml');
    if (!f) throw fail('format');
    const doc = xml(await f.async('string'));
    const ps = [...doc.getElementsByTagNameNS(W, 'p')];
    const items = [];
    let hasHead = false;
    for (const p of ps) {
      let text = '';
      for (const n of p.getElementsByTagNameNS(W, '*')) {
        if (n.localName === 't') text += n.textContent;
        else if (n.localName === 'tab' || n.localName === 'br') text += ' ';
      }
      text = clean(text);
      if (!text) continue;
      const st = p.getElementsByTagNameNS(W, 'pStyle')[0];
      const style = st ? (st.getAttributeNS(W, 'val') || st.getAttribute('w:val') || '') : '';
      const head = /^(heading|title|заголовок|тақырып|berschrift|titre)/i.test(style) || p.getElementsByTagNameNS(W, 'outlineLvl').length > 0;
      if (head) hasHead = true;
      items.push({ text, head });
    }
    const chunks = []; let sec = 0, para = 0;
    for (const it of items) {
      if (hasHead && it.head) { sec++; para = 0; }
      para++;
      chunks.push({ loc: hasHead ? { t: 'sec', n: Math.max(sec, 1), p: para } : { t: 'para', p: para }, text: it.text });
    }
    return finish(chunks, 'docx');
  }

  async function pptx(buf) {
    const z = await zip(buf);
    const files = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
      .sort((a, b) => (+a.match(/(\d+)\.xml$/)[1]) - (+b.match(/(\d+)\.xml$/)[1]));
    if (!files.length) throw fail('format');
    const chunks = [];
    for (const name of files) {
      const n = +name.match(/(\d+)\.xml$/)[1];
      const doc = xml(await z.file(name).async('string'));
      let p = 0;
      for (const para of doc.getElementsByTagNameNS(A, 'p')) {
        const text = clean([...para.getElementsByTagNameNS(A, 't')].map(x => x.textContent).join(''));
        if (!text) continue;
        chunks.push({ loc: { t: 'slide', n, p: ++p }, text });
      }
    }
    return finish(chunks, 'pptx');
  }

  let pdfLib = null;
  const OCR_PAGES = 12;
  /* a photo or a scan → a JPEG data URL that is small enough to send (longest side ≤ 1800 px) */
  async function shrink(src, w, h, q) {
    const k = Math.min(1, 1800 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q || 0.82);
  }
  async function imageURL(file) {
    let bmp; try { bmp = await createImageBitmap(file); } catch (e) { throw fail('format'); }
    const url = await shrink(bmp, bmp.width, bmp.height); if (bmp.close) bmp.close();
    return url;
  }
  async function image(f, opts) {
    if (!opts || !opts.ocr) throw fail('ocr_off');
    const text = String(await opts.ocr(await imageURL(f)) || '');
    if (text.replace(/\s/g, '').length < 3) throw fail('ocr_fail');
    return Object.assign(fromText(text), { ocr: true });
  }
  async function ocrPages(doc, opts) {
    const total = Math.min(doc.numPages, OCR_PAGES), chunks = [];
    for (let n = 1; n <= total; n++) {
      if (opts.progress) opts.progress({ i: n, n: total });
      const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.min(3, 1700 / Math.max(v1.width, v1.height)) });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      const text = String(await opts.ocr(c.toDataURL('image/jpeg', 0.82)) || '');
      let p = 0; text.split(/\n\s*\n/).map(clean).filter(Boolean).forEach(para => chunks.push({ loc: { t: 'page', n, p: ++p }, text: para }));
    }
    return chunks;
  }
  async function pdf(buf, opts) {
    if (!pdfLib) {
      const emb = document.getElementById('pdfjs-main'), embW = document.getElementById('pdfjs-worker');
      if (emb && embW) { // single-file build: PDF.js is embedded in the page as base64
        const url = id => URL.createObjectURL(new Blob([Uint8Array.from(atob(document.getElementById(id).textContent.trim()), c => c.charCodeAt(0))], { type: 'text/javascript' }));
        pdfLib = await import(url('pdfjs-main'));
        pdfLib.GlobalWorkerOptions.workerSrc = url('pdfjs-worker');
      } else {
        const base = new URL('vendor/', document.baseURI).href;
        pdfLib = await import(base + 'pdf.min.js');
        pdfLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
      }
    }
    let doc;
    try { doc = await pdfLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise; } catch (e) { throw fail(e && e.name === 'PasswordException' ? 'pwd' : 'format'); }
    const chunks = [];
    for (let n = 1; n <= doc.numPages && chunks.length < MAX_CHUNKS; n++) {
      const page = await doc.getPage(n);
      const tc = await page.getTextContent();
      const lines = []; let cur = null;
      for (const it of tc.items) {
        if (!('str' in it)) continue;
        const y = it.transform ? it.transform[5] : 0, h = Math.abs(it.height || (it.transform ? it.transform[3] : 10)) || 10;
        if (!cur || Math.abs(cur.y - y) > h * 0.5) { cur = { y, h, s: '' }; lines.push(cur); }
        cur.s += it.str;
        if (it.hasEOL) cur = null;
      }
      const ls = lines.map(l => ({ y: l.y, h: l.h, s: clean(l.s) })).filter(l => l.s);
      const gaps = []; for (let i = 1; i < ls.length; i++) gaps.push(Math.abs(ls[i - 1].y - ls[i].y));
      const med = gaps.length ? gaps.slice().sort((a, b) => a - b)[gaps.length >> 1] : 12;
      let p = 0, buf2 = '';
      const push = () => { if (clean(buf2)) chunks.push({ loc: { t: 'page', n, p: ++p }, text: clean(buf2) }); buf2 = ''; };
      ls.forEach((l, i) => {
        if (i > 0 && Math.abs(ls[i - 1].y - l.y) > Math.max(med * 1.6, l.h * 1.9)) push();
        buf2 += (buf2 && !/-$/.test(buf2) ? ' ' : '') + l.s.replace(/-$/, '');
        if (buf2.length > 900) push();
      });
      push();
    }
    if (!chunks.length) {   // no text layer: it is a scan
      if (!opts || !opts.ocr) throw Object.assign(fail('empty'), { scan: true });
      const got = await ocrPages(doc, opts);
      if (!got.length) throw fail('ocr_fail');
      return Object.assign(finish(got, 'pdf'), { ocr: true });
    }
    return finish(chunks, 'pdf');
  }

  /* opts (all optional): ocr(dataURL) → Promise<text> reads photos and scanned PDFs; progress({i, n}) reports the page being read */
  async function file(f, opts) {
    if (f.size > MAX) throw fail('big');
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (ext === 'txt' || ext === 'md' || (f.type || '').startsWith('text/')) return fromText(await f.text());
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) || /^image\/(png|jpe?g|webp)$/.test(f.type || '')) return image(f, opts);
    const buf = await f.arrayBuffer();
    if (ext === 'docx') return docx(buf);
    if (ext === 'pptx') return pptx(buf);
    if (ext === 'pdf') return pdf(buf, opts);
    throw fail('format');
  }
  return { file, text: fromText, label, OCR_PAGES };
})();
