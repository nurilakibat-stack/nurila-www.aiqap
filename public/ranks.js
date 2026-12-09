/* AIQAP — ranks ("Шәкірттен Ұстазға дейін") shared by the server and the browser.
   XP thresholds, names in three languages and the frame style of the profile ring (drawn in app.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AIQAP_RANKS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LEVELS = [
    { xp: 0,    frame: 'felt',     name: { kk: 'Шәкірт',   ru: 'Шәкірт (ученик)',    en: 'Shakirt (pupil)' },    note: { kk: 'Жол басталды: киіз жиек.',                     ru: 'Путь начался: войлочная кайма.',            en: 'The journey begins: a felt border.' } },
    { xp: 200,  frame: 'horn',     name: { kk: 'Ізденуші', ru: 'Ізденуші (искатель)', en: 'Izdenushi (seeker)' }, note: { kk: 'Қошқар мүйіз өрнегі ашылды.',                  ru: 'Открыт орнамент «қошқар мүйіз» (бараний рог).', en: 'The “qoshqar müiiz” (ram’s horn) ornament is unlocked.' } },
    { xp: 600,  frame: 'camel',    name: { kk: 'Білімпаз', ru: 'Білімпаз (знаток)',   en: 'Bilimpaz (scholar)' }, note: { kk: 'Түйе табан мен құс қанаты өрнегі.',            ru: 'Орнаменты «түйе табан» и «құс қанаты».',     en: 'The “camel track” and “bird wing” ornaments.' } },
    { xp: 1500, frame: 'silver',   name: { kk: 'Шешен',    ru: 'Шешен (златоуст)',    en: 'Sheshen (orator)' },  note: { kk: 'Күміс кестелі жиек, шешендік сөз өнері.',      ru: 'Серебряная вышивка — искусство красноречия.', en: 'A silver-embroidered border, for the art of eloquence.' } },
    { xp: 3000, frame: 'gold',     name: { kk: 'Дана',     ru: 'Дана (мудрец)',       en: 'Dana (sage)' },        note: { kk: 'Алтын жиек.',                                  ru: 'Золотая кайма.',                              en: 'A golden border.' } },
    { xp: 6000, frame: 'shanyrak', name: { kk: 'Ұстаз',    ru: 'Ұстаз (наставник)',   en: 'Ustaz (mentor)' },     note: { kk: 'Шаңырақ белгісі — ең жоғары дәреже.',           ru: 'Знак шанырака — высшая ступень.',            en: 'The shanyrak mark, the highest rank.' } }
  ];
  /* index of the level for a given XP, plus progress towards the next one */
  function levelOf(xp) {
    xp = Math.max(0, xp | 0);
    let i = 0; for (let k = 0; k < LEVELS.length; k++) if (xp >= LEVELS[k].xp) i = k;
    const cur = LEVELS[i], next = LEVELS[i + 1] || null;
    return { i, xp, cur, next, pct: next ? Math.round((xp - cur.xp) / (next.xp - cur.xp) * 100) : 100, left: next ? next.xp - xp : 0 };
  }
  return { LEVELS, levelOf };
});
