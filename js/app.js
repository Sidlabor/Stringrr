/* STRINGRR – aplikace */
(() => {
  'use strict';
  const D = window.STRINGRR, AU = window.SAudio, SArr = window.SArr, SOnline = window.SOnline, SGP = window.SGP;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SC = ['var(--fo)', 'var(--f0)', 'var(--f1)', 'var(--f2)', 'var(--f3)', 'var(--f4)']; // jen ozdoba na úvodní stránce

  /* ================= stav ================= */
  const KEY = 'stringrr.v1', OLD_KEY = 'struna.v1'; // postup ze staré verze (Struna) se načte
  const DEF_SET = { latency: 80, gate: 0.005, boost: 3, micId: '', apiKey: '', strict: false, czech: true, goal: 15, metro: true, wait: false, speed: 1, clickVol: 0.6, theme: 'dark', inst: 'guitar', lvl: 3, loop: false, midi: false, asideGuitar: true, asidePiano: false };
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY) || '{}'); } catch (e) { S = {}; }
  const EMPTY = () => ({ stars: {}, best: {}, xp: 0, days: {}, custom: [], fav: {}, hist: [], last: {}, lvl: {}, pat: {}, secs: {}, cats: [], catOf: {} });
  S = Object.assign(EMPTY(), S);
  S.set = Object.assign({}, DEF_SET, S.set || {});
  if (!S.set.v2) { S.set.gate = Math.min(S.set.gate, 0.005); S.set.v2 = true; } // starý práh byl na tiché mikrofony moc vysoký
  AU.opts.deviceId = S.set.micId; AU.opts.boost = S.set.boost;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; /* plné úložiště */ } };
  const dkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const addPractice = sec => { if (sec > 0) { const k = dkey(new Date()); S.days[k] = (S.days[k] || 0) + sec; save(); } };
  function streak() {
    const d = new Date(); let n = 0;
    if (!((S.days[dkey(d)] || 0) >= 60)) d.setDate(d.getDate() - 1);
    while ((S.days[dkey(d)] || 0) >= 60) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ================= názvy ================= */
  const PC_CZ = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B', 'H'];
  const PC_EN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const pcName = m => (S.set.czech ? PC_CZ : PC_EN)[((m % 12) + 12) % 12];
  const noteName = m => pcName(m) + (Math.floor(m / 12) - 1);
  // česky: B → H, Bb → B, Ab → As, Db → Des
  const chordName = n => (!S.set.czech ? n : n.startsWith('Bb') ? 'B' + n.slice(2) : n.startsWith('Ab') ? 'As' + n.slice(2) : n.startsWith('Db') ? 'Des' + n.slice(2) : n.replace(/^B/, 'H'));
  const strNames = () => (S.set.czech ? ['E', 'A', 'D', 'G', 'H', 'e'] : ['E', 'A', 'D', 'G', 'B', 'e']);

  /* ================= lekce ================= */
  const ALL = [];
  D.COURSES.forEach(c => c.lessons.forEach(l => { l.course = c; ALL.push(l); }));
  const TEMP = {};
  const ALLI = new Map(ALL.map(l => [l.id, l])), CIX = { a: null, n: 0, m: null }; // rejstřík vlastních písní: může jich být tisíc
  const customOf = id => { if (CIX.a !== S.custom || CIX.n !== S.custom.length) Object.assign(CIX, { a: S.custom, n: S.custom.length, m: new Map(S.custom.map(l => [l.id, l])) }); return CIX.m.get(id); };
  const findLesson = id => ALLI.get(id) || customOf(id) || TEMP[id] || dbLesson(id);

  /* Zápisy skladeb ze souborů Guitar Pro (seq, bt) jsou v IndexedDB, localStorage pojme jen pár MB.
     V S.custom má taková skladba ext: 1 a zápis se k ní připojí při prvním otevření (neukládá se s postupem). */
  const SEQS = (() => {
    let dbp = null;
    const open = () => (dbp = dbp || new Promise((ok, no) => {
      const r = indexedDB.open('stringrr', 1), no2 = e => { dbp = null; no(e || new Error('idb')); }; setTimeout(no2, 5000); // Safari občas neodpoví vůbec
      r.onupgradeneeded = () => r.result.createObjectStore('seq');
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; r.result.onclose = () => { dbp = null; }; ok(r.result); }; r.onerror = () => no2(r.error);
    }));
    // iPhone spojení s úložištěm po návratu z pozadí někdy zahodí: zkus to ještě jednou s novým
    const run = (mode, f) => once(mode, f).catch(() => { dbp = null; return once(mode, f); });
    const once = async (mode, f) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('seq', mode), q = f(t.objectStore('seq')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error('idb')); }); };
    return {
      get: id => run('readonly', s => s.get(id)),
      put: list => run('readwrite', s => { list.forEach(([id, x]) => s.put(x, id)); }),
      del: ids => run('readwrite', s => { ids.forEach(id => s.delete(id)); }),
      keys: () => run('readonly', s => s.getAllKeys()),
      async all() { const ids = await this.keys(), v = await run('readonly', s => s.getAll()); return Object.fromEntries(ids.map((k, i) => [k, v[i]])); },
    };
  })();
  const attach = (L, x) => { for (const k of ['seq', 'bt']) Object.defineProperty(L, k, { value: x[k], enumerable: false, writable: true, configurable: true }); return L; };
  async function hydrate(L) { if (!L.ext || L.seq) return L; const x = await SEQS.get(L.id); if (!x) throw Object.assign(new Error('chybí zápis'), { code: 'noseq' }); return attach(L, x); }
  const okSeq = x => !!x && typeof x.seq === 'string' && Array.isArray(x.bt);
  // když IndexedDB nefunguje, zápis zůstane u písně v localStorage
  const inline = (l, x) => { const y = Object.assign({}, l, { seq: x.seq, bt: x.bt }); delete y.ext; return y; };
  // starší verze aplikace načetla nový export tak, že zápisy nechala v postupu: přesuň je, kam patří
  if (S.seqs) {
    const q = Object.entries(S.seqs).filter(([, x]) => okSeq(x));
    S.custom.forEach(l => { if (l.ext && okSeq(S.seqs[l.id])) attach(l, S.seqs[l.id]); });
    SEQS.put(q).then(() => { delete S.seqs; save(); }, () => { S.custom = S.custom.map(l => (l.ext && l.seq ? inline(l, l) : l)); delete S.seqs; save(); });
  }
  // smaže vlastní písně i všechno, co k nim patří
  function dropSongs(ids) {
    const s = new Set(ids), ext = S.custom.filter(l => s.has(l.id) && l.ext).map(l => l.id);
    S.custom = S.custom.filter(l => !s.has(l.id));
    for (const k of ['fav', 'catOf', 'secs', 'lvl', 'pat', 'last']) ids.forEach(id => { delete S[k][id]; });
    save(); if (ext.length) SEQS.del(ext).catch(() => { /* zápis bez písně nevadí */ });
  }

  /* ================= databáze skladeb (db/index.js + db/p/<id>.txt) ================= */
  const DB = window.STRINGRR_DB || [];
  const DBI = new Map(DB.map(p => [p.id, p]));
  const LVL = ['', 'Začátečník', 'Mírně pokročilý', 'Středně pokročilý', 'Pokročilý', 'Mistrovský'];
  const seqCache = new Map();
  function loadSeq(pid) {
    if (!seqCache.has(pid)) {
      seqCache.set(pid, fetch('db/p/' + pid + '.txt').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .catch(e => { seqCache.delete(pid); throw e; }));
    }
    return seqCache.get(pid);
  }
  // začátek taktu b (od 1) v dobách; barStart(p, p.bars + 1) = konec skladby
  const barStart = (p, b) => (p.bt ? p.bt[clamp(b - 1, 0, p.bt.length - 1)] : (b - 1) * p.sig);
  const fmtTime = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  // učební celky skladby: jednotlivé části → dvojice → poloviny → celá skladba
  function unitsOf(p) {
    if (p._u) return p._u;
    // písně: každá odlišná sekce (sloka, refrén…) zvlášť a pak celá píseň
    if (p.su) {
      const u = p.su.filter(x => !(x[0] === 1 && x[1] === p.bars)).map(([a, b, name]) => ({ id: `${p.id}@${a}-${b}`, a, b, name, kind: 'part' }));
      u.push({ id: `${p.id}@1-${p.bars}`, a: 1, b: p.bars, name: 'Celá píseň', kind: 'whole' });
      return (p._u = u);
    }
    const sg = p.segs, n = sg.length, u = [];
    const add = (i, j, name, kind) => u.push({ id: `${p.id}@${sg[i][0]}-${sg[j][1]}`, a: sg[i][0], b: sg[j][1], name, kind });
    if (n > 1) {
      sg.forEach((s, i) => add(i, i, 'Část ' + (i + 1), 'part'));
      if (n >= 3) for (let i = 0; i + 1 < n; i += 2) add(i, i + 1, `Části ${i + 1}–${i + 2}`, 'join');
      if (n >= 6) { const h = Math.ceil(n / 2); add(0, h - 1, `1. polovina (části 1–${h})`, 'half'); add(h, n - 1, `2. polovina (části ${h + 1}–${n})`, 'half'); }
    }
    add(0, n - 1, 'Celá skladba', 'whole');
    return (p._u = u);
  }
  const isSong = p => p.cat === 'rock' || p.cat === 'blues';
  const tempoTxt = p => (p.ta ? `≈ ${p.bpm} BPM (podle nahrávky)` : `${p.bpm} BPM ${p.nt ? '(zdroj tempo neuvádí)' : '(originál)'}`);
  function dbLesson(id) {
    if (typeof id !== 'string') return null;
    const [pid, rng] = id.split('@'), p = DBI.get(pid);
    if (!p) return null;
    let [a, b] = rng ? rng.split('-').map(Number) : [1, p.bars];
    a = clamp(a || 1, 1, p.bars); b = clamp(b || p.bars, a, p.bars);
    const un = unitsOf(p).find(x => x.a === a && x.b === b);
    const whole = a === 1 && b === p.bars;
    return {
      id: `${pid}@${a}-${b}`, pid, db: p, a, b, kind: p.kind || 'notes', bpm: p.bpm, sig: p.sig, tune: p.tune, song: true, composer: p.c,
      title: p.t + (whole ? '' : ' · ' + (un ? un.name : `takty ${a}–${b}`)),
      tip: isSong(p) && p.kind === 'chords'
        ? `${p.c}${p.y ? ' (' + p.y + ')' : ''} · takty ${a}–${b} z ${p.bars} · tempo přibližně ${p.bpm} BPM jako na nahrávce. Akordy a stavba písně (bez melodie a textu) – brnkni akord, když blok dojede k čáře.${p.tip ? ' ' + p.tip : ''}`
        : `${p.c}${p.y ? ' (' + p.y + ')' : ''} · takty ${a}–${b} z ${p.bars} · ${p.ta ? 'tempo přibližně' : 'originální tempo'} ${p.bpm} BPM.${p.tune === 'D' ? ' Pozor: 6. struna se ladí dolů na D (drop D).' : ''}${p.tip ? ' ' + p.tip : ''} Tóny spojené svislou čarou hraj najednou – palec bas, prsty melodii. Když je nad strunami název akordu, chyť jeho tvar a hraj z něj.`,
    };
  }
  // vyřízne takty a..b a posune čas na začátek výřezu
  function sliceEv(ev, ta, tb) {
    const out = ev.filter(e => e.t >= ta - 1e-6 && e.t < tb - 1e-6).map(e => Object.assign({}, e, { t: e.t - ta, labEnd: e.labEnd != null ? e.labEnd - ta : undefined, end: e.end != null ? e.end - ta : undefined }));
    if (out[0] && out[0].kind === 'c') out[0].chg = true;
    out.forEach((e, i) => {
      if (e.cl && !e.lab && (i === 0 || out[i - 1].cl !== e.cl)) {
        e.lab = e.cl; let j = i; while (j + 1 < out.length && out[j + 1].cl === e.cl && !out[j + 1].lab) j++;
        e.labEnd = j + 1 < out.length ? out[j + 1].t : out[j].t + out[j].d;
      }
    });
    out.errors = []; out.len = Math.min(tb - ta, Math.max(0, ...out.map(e => e.t + e.d)));
    return out;
  }
  // nastavení skladby: nástroj, obtížnost 1–3 a rytmus akordů
  const songKey = L => L.pid || L.id;
  const instOf = L => L.inst || S.set.inst;
  const rhythmic = L => L.kind === 'chords' && !!(L.db || L.custom || L.song);
  const optsOf = L => { const k = songKey(L); return { inst: instOf(L), lvl: S.lvl[k] || S.set.lvl, pat: S.pat[k] || SArr.defaultPattern(L) }; };
  // hvězdy se počítají zvlášť pro nástroj a nižší obtížnosti; kytara v plné obtížnosti má původní klíč
  const starSfx = (inst, lvl) => (inst === 'piano' ? '|p' : '') + (lvl < 3 ? '|' + lvl : '');
  const mayLv = L => (L.kind === 'chords' ? rhythmic(L) : !!L.db || !!L.poly || String(L.seq || '').includes('+'));
  const starKey = L => L.id + starSfx(L.inst ? '' : S.set.inst, mayLv(L) ? S.lvl[songKey(L)] || S.set.lvl : 3);
  const starsOf = (x, p) => S.stars[p ? x + starSfx(S.set.inst, S.lvl[p.id] || S.set.lvl) : starKey(x)] || 0;
  async function lessonEvents(L) {
    await hydrate(L);
    const o = optsOf(L), sig = L.sig || 4; let raw, barT;
    if (L.db) {
      const seq = await loadSeq(L.pid);
      raw = L.db.full = L.db.full || D.build({ seq, kind: L.db.kind || 'notes', tune: L.tune });
      barT = Array.from({ length: L.db.bars }, (_, i) => barStart(L.db, i + 1));
    } else if (L.bt) { raw = D.build(L); barT = L.bt.slice(0, -1); }
    else { raw = D.build(L); barT = Array.from({ length: Math.ceil(raw.len / sig) + 1 }, (_, i) => i * sig); }
    const has = SArr.hasLevels(raw, L.kind, rhythmic(L));
    if (!has) { o.lvl = 3; if (L.db && (S.lvl[L.pid] || S.set.lvl) < 3) { S.lvl[L.pid] = 3; save(); } }
    const make = () => SArr.arrange(raw, L.kind, { inst: o.inst, lvl: o.lvl, pat: o.pat, sig, barT, rhythmic: rhythmic(L), native: L.inst === 'piano', capo: L.capo, off: L.off });
    let ev;
    if (L.db) {
      const k = o.inst + o.lvl + o.pat; if (!L.db._x || L.db._x.k !== k) L.db._x = { k, ev: make() };
      ev = sliceEv(L.db._x.ev, barStart(L.db, L.a), barStart(L.db, L.b + 1));
    } else ev = make();
    ev.o = o; ev.hasLv = has;
    return ev;
  }
  // čáry taktů pro přehrávač: [{t, n}]
  function barLines(L, end) {
    const out = [];
    if (L.db) { for (let b = L.a; b <= L.b + 1; b++) out.push({ t: barStart(L.db, b) - barStart(L.db, L.a), n: b <= L.b ? b : 0 }); }
    else if (L.bt) L.bt.forEach((t, i) => out.push({ t, n: i + 1 })); // takty ze souboru Guitar Pro můžou být různě dlouhé
    else { const sig = L.sig || 4; for (let k = 0; k * sig <= end + sig; k++) out.push({ t: k * sig, n: k + 1 }); }
    return out;
  }

  /* ================= ukázka skladby (šipka v seznamu) ================= */
  const PV = { id: null, bus: null, timer: 0, ev: null, i: 0, t0: 0, spb: 0, end: 0 };
  async function startPreview(id) {
    stopPreview();
    if (id.startsWith('hit-')) { playClip(id); return; }
    const L = findLesson(id); if (!L) return;
    AU.ensure();
    PV.id = id; markPv();
    let ev;
    try { ev = await lessonEvents(L); } catch (e) { toast('Ukázku se nepodařilo načíst' + (navigator.onLine ? '.' : ' – jsi offline.')); stopPreview(); return; }
    if (PV.id !== id || !ev.length) return;
    PV.ev = ev; PV.capo = L.capo; PV.i = 0; PV.spb = 60 / L.bpm; PV.bus = AU.bus();
    PV.t0 = AU.ctx.currentTime + 0.12 - (ev[0].t > (L.sig || 4) ? ev[0].t * PV.spb : 0); PV.end = (ev.len || Math.max(...ev.map(e => e.t + e.d))) * PV.spb;
    PV.timer = setInterval(pvTick, 100); pvTick();
  }
  // 30s ukázka skutečné nahrávky ve výsledcích hledání
  function playClip(id) {
    const h = ADD.hits && ADD.hits[+id.slice(4)]; if (!h || !h.preview) return;
    const a = PV.clip = new Audio(); a.crossOrigin = 'anonymous'; a.src = h.preview; // crossOrigin: stejnou ukázku pak čte i odhad tempa
    const fail = e => { if (PV.clip !== a || (e && e.name === 'AbortError')) return; stopPreview(); toast('Ukázku se nepodařilo přehrát' + (navigator.onLine ? '.' : ' – jsi offline.')); };
    a.ontimeupdate = () => { if (PV.clip === a && a.duration) document.querySelectorAll('[data-pvbar]').forEach(b => { b.style.width = (b.dataset.pvbar === id ? a.currentTime / a.duration * 100 : 0) + '%'; }); };
    a.onended = () => { if (PV.clip === a) stopPreview(); };
    PV.id = id; markPv();
    a.play().catch(fail);
  }
  function pvTick() {
    if (!PV.id || !PV.ev) return;
    const now = AU.ctx.currentTime, horizon = now + 0.45;
    while (PV.i < PV.ev.length && PV.t0 + PV.ev[PV.i].t * PV.spb < horizon) {
      const e = PV.ev[PV.i++], at = PV.t0 + e.t * PV.spb - now;
      soundEv(e, PV.ev.o.inst, PV.capo, at, PV.spb, PV.bus);
    }
    const pct = clamp((now - PV.t0) / PV.end, 0, 1) * 100;
    document.querySelectorAll('[data-pvbar]').forEach(b => { b.style.width = (b.dataset.pvbar === PV.id ? pct : 0) + '%'; });
    if (PV.i >= PV.ev.length && now > PV.t0 + PV.end + 0.8) stopPreview();
  }
  function stopPreview() {
    clearInterval(PV.timer); PV.timer = 0;
    if (PV.clip) { const a = PV.clip; PV.clip = null; a.pause(); }
    if (PV.bus) { const b = PV.bus; try { b.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.04); } catch (e) { /* */ } setTimeout(() => b.disconnect(), 400); }
    PV.bus = null; PV.ev = null;
    if (PV.id) { PV.id = null; markPv(); }
  }
  function markPv() {
    document.querySelectorAll('[data-pv]').forEach(b => {
      const on = b.dataset.pv === PV.id;
      b.classList.toggle('on', on);
      b.innerHTML = on ? STOP_I : PLAY_I;
      b.setAttribute('aria-label', (on ? 'Zastavit ukázku: ' : 'Poslechnout ukázku: ') + (b.dataset.name || ''));
    });
    document.querySelectorAll('[data-pvbar]').forEach(b => { if (b.dataset.pvbar !== PV.id) b.style.width = '0%'; });
  }
  const pvBtn = (id, name, cls = '') => `<button class="pv ${cls}${PV.id === id ? ' on' : ''}" data-pv="${esc(id)}" data-name="${esc(name)}" aria-label="${PV.id === id ? 'Zastavit' : 'Poslechnout'} ukázku: ${esc(name)}">${PV.id === id ? STOP_I : PLAY_I}</button>`;
  const curLessons = () => ALL.filter(l => !l.course.inst || l.course.inst === S.set.inst);
  const nextLesson = () => curLessons().find(l => !(starsOf(l) > 0)) || curLessons().pop();
  const kindLabel = l => (l.song ? 'Píseň' : l.kind === 'chords' ? 'Akordy' : 'Tóny');
  const kindColor = l => (l.song ? 'var(--star)' : l.kind === 'chords' ? 'var(--acc)' : 'var(--f1)');

  /* ================= SVG ================= */
  const ICON = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    songs: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    chords: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 8h14M5 13h14M10 3v18M14 3v18"/>',
    tuner: '<path d="M4 16a8 8 0 0 1 16 0"/><path d="M12 16l4-6"/><circle cx="12" cy="16" r="1.5"/>',
    settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
  const PLAY_I = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>';
  const PAUSE_I = '<svg viewBox="0 0 24 24"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" fill="currentColor"/></svg>';
  const STOP_I = '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';
  const STAR = '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.2 6.5L12 17.3 6.2 20.4l1.2-6.5L2.5 9.3l6.6-.8z"/>';
  const stars = (n, cls = 'stars') => `<span class="${cls}" aria-label="${n} ze 3 hvězd">${[0, 1, 2].map(i => `<svg viewBox="0 0 24 24" fill="${i < n ? 'var(--star)' : 'var(--line)'}">${STAR}</svg>`).join('')}</span>`;

  const curInst = () => (P ? P.o.inst : S.set.inst);
  // barva prstu: g = číslo prstu na daném nástroji, 0 = prázdná struna
  const fVar = (g, inst = 'guitar') => (g ? `var(--f${SArr.FING[inst][g][1]})` : 'var(--fo)');
  const fName = (g, inst) => (g ? SArr.FING[inst][g][0].toLowerCase() : 'prázdná struna');
  function keyLegend(inst) {
    return Object.entries(SArr.FING[inst]).map(([g, [n]]) => `<span class="fk" style="--c:${fVar(+g, inst)}"><i>${g}</i>${n}</span>`).join('') +
      (inst === 'guitar' ? '<span class="fk"><i class="o"></i>Prázdná</span>' : '<span class="fk"><i class="o"></i>Obrys = levá ruka</span>');
  }
  // miniatura ruky s obarvenými prsty (kytara: levá ruka, klávesy: pravá)
  function handSVG(inst) {
    const X = [[14, 62, 32, 84, -38], [34, 18, 38, 62, 0], [51, 9, 51, 60, 0], [68, 16, 65, 62, 0], [85, 32, 78, 68, 0]]; // palec … malík (pohled na hřbet pravé ruky)
    const flip = inst === 'guitar' ? ' transform="translate(100 0) scale(-1 1)"' : '';
    const tip = X.map(([x, y], i) => {
      const g = inst === 'guitar' ? i : i + 1, tx = inst === 'guitar' ? 100 - x : x;
      return g ? `<circle cx="${tx}" cy="${y}" r="10" fill="var(--f${i})"/><text x="${tx}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="800" fill="var(--note-ink)">${g}</text>` : '';
    }).join('');
    return `<svg class="hand" viewBox="0 0 100 116" role="img" aria-label="${inst === 'guitar' ? 'Levá' : 'Pravá'} ruka s čísly prstů"><g${flip} stroke="var(--line)" stroke-linecap="round" stroke-width="17">${X.map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('')}<rect x="32" y="62" width="47" height="44" rx="14" fill="var(--line)" stroke-width="4"/></g>${tip}</svg>`;
  }

  // klaviatura: parts = [{m, g, h}]
  function keysSVG(parts, label) {
    const lo = Math.floor(Math.min(...parts.map(q => q.m)) / 12) * 12, hi = Math.max(lo + 23, Math.ceil((Math.max(...parts.map(q => q.m)) + 1) / 12) * 12 - 1);
    const W = 14, H = 62; let wh = '', bl = '', dots = '', i = 0; const pos = {};
    for (let m = lo; m <= hi; m++) { if (!SArr.isBlack(m)) { pos[m] = i * W + W / 2; wh += `<rect x="${i * W}" y="0" width="${W}" height="${H}" rx="2" fill="#fbfbfd" stroke="#8b93a1"/>`; i++; } else { pos[m] = i * W; bl += `<rect x="${i * W - 4.5}" y="0" width="9" height="${H * 0.6}" rx="1.5" fill="#1b1e25"/>`; } }
    for (const q of parts) { const y = SArr.isBlack(q.m) ? H * 0.42 : H * 0.8; dots += `<circle cx="${pos[q.m]}" cy="${y}" r="6.6" fill="${fVar(q.g, 'piano')}" stroke="#0b0f16" stroke-width=".8"/><text x="${pos[q.m]}" y="${y + 3.6}" text-anchor="middle" font-size="10" font-weight="800" fill="var(--note-ink)">${q.g || ''}</text>`; }
    return `<svg class="diagram" viewBox="-1 -1 ${i * W + 2} ${H + 2}" role="img" aria-label="${esc(label || 'Klávesy')}">${wh}${bl}${dots}</svg>`;
  }
  const pianoChord = name => SArr.arrange([{ kind: 'c', chord: name, t: 0, d: 4 }], 'chords', { inst: 'piano', lvl: 2, barT: [0], sig: 4 })[0].parts;

  function chordSVG(name, inst = curInst()) {
    if (inst === 'piano') return keysSVG(pianoChord(name).filter(q => q.h === 'R'), 'Akord ' + chordName(name));
    const ch = D.CHORDS[name];
    const x = s => 20 + s * 16, top = 28, fs = 22;
    const pos = ch.frets.filter(f => f > 0), maxF = Math.max(0, ...pos);
    const base = maxF > 5 ? Math.min(...pos) : 1;
    let o = `<svg class="diagram" viewBox="0 0 120 150" role="img" aria-label="Akord ${esc(chordName(name))}">`;
    for (let f = 0; f <= 5; f++) o += `<line x1="20" x2="100" y1="${top + f * fs}" y2="${top + f * fs}" stroke="var(--mute)" stroke-opacity=".7" stroke-width="${f === 0 && base === 1 ? 5 : 1.4}"/>`;
    for (let s = 0; s < 6; s++) o += `<line x1="${x(s)}" x2="${x(s)}" y1="${top}" y2="${top + 5 * fs}" stroke="var(--mute)" stroke-width="${1.8 - s * 0.18}"/>`;
    if (base > 1) o += `<text x="2" y="${top + fs * 0.7}" fill="var(--ink)" font-size="12" font-weight="700">${base}.</text>`;
    ch.frets.forEach((f, s) => {
      if (f < 0) o += `<text x="${x(s)}" y="18" fill="var(--bad)" font-size="14" font-weight="700" text-anchor="middle">×</text>`;
      else if (f === 0) o += `<circle cx="${x(s)}" cy="13" r="4.5" fill="none" stroke="var(--fo)" stroke-width="2"/>`;
      else {
        const y = top + (f - base + 0.5) * fs;
        o += `<circle cx="${x(s)}" cy="${y}" r="7.6" fill="${fVar(ch.fingers[s])}"/>`;
        if (ch.fingers[s]) o += `<text x="${x(s)}" y="${y + 4}" fill="var(--note-ink)" font-size="11" font-weight="800" text-anchor="middle">${ch.fingers[s]}</text>`;
      }
    });
    return o + '</svg>';
  }

  // hmatník: list = [{s, f, g}], číslo v kolečku = prst
  function fretSVG(list) {
    const fr = list.map(q => q.f).filter(f => f > 0), base = Math.max(0, ...fr) > 5 ? Math.min(...fr) : 1;
    const on = new Set(list.map(q => q.s)), y = i => 12 + (5 - i) * 12, fx = n => 26 + n * 34;
    let o = '<svg viewBox="0 0 204 92" role="img" aria-label="Poloha na hmatníku">';
    o += '<rect x="26" y="8" width="170" height="68" rx="4" fill="var(--panel2)"/>';
    for (let n = 0; n <= 5; n++) o += `<line x1="${fx(n)}" x2="${fx(n)}" y1="8" y2="76" stroke="var(--mute)" stroke-opacity=".6" stroke-width="${n || base > 1 ? 1.5 : 4}"/>`;
    for (let i = 0; i < 6; i++) o += `<line x1="26" x2="196" y1="${y(i)}" y2="${y(i)}" stroke="var(--mute)" stroke-opacity="${on.has(i) ? 1 : 0.4}" stroke-width="${2.4 - i * 0.25}"/>`;
    strNames().forEach((n, i) => { o += `<text x="8" y="${y(i) + 4}" fill="var(--mute)" font-size="10" font-weight="700" text-anchor="middle">${n}</text>`; });
    for (let n = 1; n <= 5; n++) o += `<text x="${fx(n - 0.5)}" y="89" fill="var(--mute)" font-size="9" text-anchor="middle">${base + n - 1}</text>`;
    for (const q of list) {
      if (q.f === 0) { o += `<circle cx="19" cy="${y(q.s)}" r="5.5" fill="none" stroke="var(--fo)" stroke-width="2.5"/>`; continue; }
      const n = Math.min(5.4, q.f - base + 1);
      o += `<circle cx="${fx(n - 0.5)}" cy="${y(q.s)}" r="8" fill="${fVar(q.g)}"/><text x="${fx(n - 0.5)}" y="${y(q.s) + 4}" fill="var(--note-ink)" font-size="11" font-weight="800" text-anchor="middle">${q.g || ''}</text>`;
    }
    return o + '</svg>';
  }

  /* ================= toast / modal ================= */
  let toastT = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const modal = $('#modal'), sheet = $('.sheet', modal);
  let live = null; // živé rozpoznávání akordu v modalu
  function openModal(html) { sheet.innerHTML = html; modal.hidden = false; const f = sheet.querySelector('button, input, textarea, select'); if (f) f.focus(); }
  function closeModal() { if (!modal.hidden && sheet.querySelector('[data-pv].on')) stopPreview(); modal.hidden = true; sheet.innerHTML = ''; live = null; if (P && P.started && !P.playing && !P.done && !$('#pCenter').innerHTML) pauseCard(); }
  modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });
  function confirmBox(text, okLabel, onOk) {
    openModal(`<div class="head"><h2>Opravdu?</h2></div><p>${esc(text)}</p><div class="acts"><button class="btn danger" id="cOk">${esc(okLabel)}</button><button class="btn ghost" data-close>Zrušit</button></div>`);
    $('#cOk').onclick = () => { closeModal(); onOk(); };
  }

  /* ================= mikrofon ================= */
  function micMessage(e) {
    if (!window.isSecureContext) return 'Mikrofon funguje jen přes HTTPS nebo localhost. Otevři aplikaci přes zabezpečenou adresu (viz README).';
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) return 'Přístup k mikrofonu je zakázaný. Povol ho v prohlížeči (iPhone: Nastavení › Safari › Mikrofon).';
    if (e && e.name === 'NotFoundError') return 'Nenašel jsem žádný mikrofon.';
    if (e && e.name === 'NoSupport') return 'Tenhle prohlížeč nepodporuje mikrofon.';
    return 'Mikrofon se nepodařilo zapnout' + (e && e.message ? ': ' + e.message : '.');
  }
  async function needMic() {
    try { await AU.startMic(); return true; } catch (e) { toast(micMessage(e)); return false; }
  }
  function chordGuess(chroma) {
    let best = null, bs = -1;
    for (const n in D.CHORDS) { if (!D.CHORDS[n].grp) continue; const t = D.CHORDS[n].tpl; let s = 0; for (let k = 0; k < 12; k++) s += t[k] * chroma[k]; if (s > bs) { bs = s; best = n; } }
    return { name: best, sim: bs };
  }
  function chordRank(name, chroma) {
    const dot = t => { let s = 0; for (let k = 0; k < 12; k++) s += t[k] * chroma[k]; return s; };
    const sim = dot(D.CHORDS[name].tpl);
    let other = 0;
    for (const n in D.CHORDS) if (n !== name && D.CHORDS[n].grp) other = Math.max(other, dot(D.CHORDS[n].tpl));
    return { sim, other };
  }
  // Příbuzné akordy (Em / Em7 / E5) mají podobný otisk – stačí být blízko nejlepšímu.
  // Navíc musí znít každý tón akordu (rozliší dur/moll) a mimo akord smí být jen málo energie.
  function chordOk(name, chroma) {
    const r = chordRank(name, chroma), pcs = D.CHORDS[name].pcs, st = S.set.strict;
    if (r.sim < (st ? 0.8 : 0.7) || r.sim < r.other - (st ? 0.02 : 0.08)) return false;
    let tot = 0, out = 0;
    for (let k = 0; k < 12; k++) { const v = chroma[k] * chroma[k]; tot += v; if (!pcs.includes(k)) out += v; }
    if (!tot || out / tot > (st ? 0.2 : 0.3)) return false;
    const norm = Math.sqrt(tot), top = Math.max(...pcs.map(pc => chroma[pc]));
    return pcs.every(pc => chroma[pc] / norm >= (st ? 0.18 : 0.12) && chroma[pc] >= top * (st ? 0.3 : 0.22));
  }

  /* ================= navigace ================= */
  const VIEWS = { home: 'Domů', songs: 'Písně', chords: 'Akordy', tuner: 'Ladička', settings: 'Nastavení' };
  $('.tabs').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<a class="tab" href="#${k}" data-v="${k}">${icon(k)}<span>${v}</span></a>`).join('');
  const INST = { guitar: 'Kytara', piano: 'Klávesy' };
  const instSeg = id => `<span class="seg" id="${id}" role="group" aria-label="Nástroj">${Object.entries(INST).map(([k, v]) => `<button data-i="${k}" aria-pressed="${S.set.inst === k}">${v}</button>`).join('')}</span>`;
  function setInst(i) { S.set.inst = i; save(); navInst(); }
  function navInst() { $('#navInst').innerHTML = Object.entries(INST).map(([k, v]) => `<button data-inst="${k}" aria-pressed="${S.set.inst === k}">${v}</button>`).join(''); const t = $('.tab[data-v=tuner]'); if (t) t.hidden = S.set.inst === 'piano'; }
  navInst();
  let view = 'home';
  function route() {
    stopPreview();
    const h = location.hash.slice(1);
    view = VIEWS[h] ? h : 'home';
    document.querySelectorAll('.tab').forEach(t => { if (t.dataset.v === view) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    render();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  const main = $('#main');
  function render() { main.innerHTML = R[view](); if (M[view]) M[view](); }

  /* ================= obrazovky ================= */
  const R = {}, M = {};

  R.home = () => {
    const nx = nextLesson();
    const todayMin = Math.floor((S.days[dkey(new Date())] || 0) / 60);
    const pct = clamp(todayMin / S.set.goal, 0, 1);
    const less = curLessons(), totalStars = less.reduce((a, l) => a + starsOf(l), 0);
    const hr = new Date().getHours();
    const hi = hr < 10 ? 'Dobré ráno' : hr < 18 ? 'Ahoj' : 'Dobrý večer';
    const C = 2 * Math.PI * 38;
    const strings = `<svg class="strings" viewBox="0 0 600 260" preserveAspectRatio="none" aria-hidden="true">${SC.map((c, i) => `<line x1="0" x2="600" y1="${40 + i * 36}" y2="${40 + i * 36}" stroke="${c}" stroke-width="${3.2 - i * 0.4}" stroke-opacity=".5"/>`).join('')}<circle cx="470" cy="${40 + 2 * 36}" r="18" fill="${SC[3]}"/><circle cx="540" cy="${40 + 4 * 36}" r="18" fill="${SC[1]}"/><circle cx="400" cy="${40 + 1 * 36}" r="18" fill="${SC[4]}"/></svg>`;
    return `
    <div class="inline" style="margin-bottom:14px"><span class="seg" id="topInst" role="group" aria-label="Nástroj">${Object.entries(INST).map(([k, v]) => `<button data-inst="${k}" aria-pressed="${S.set.inst === k}">${v}</button>`).join('')}</span></div>
    <section class="hero">
      <div class="hero-main">${strings}
        <h1>${hi}, jdeme hrát.</h1>
        <p class="kicker">Další lekce · ${esc(nx.course.title)}</p>
        <p class="next">${esc(nx.title)}</p>
        <div><button class="btn primary" data-play="${nx.id}">${PLAY_I}Pokračovat</button></div>
      </div>
      <div class="stats">
        <div class="stat goal">
          <svg class="ring" viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="38" fill="none" stroke="var(--panel2)" stroke-width="10"/><circle cx="46" cy="46" r="38" fill="none" stroke="var(--acc)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C * pct} ${C}" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle" fill="var(--ink)" font-size="22" font-weight="800">${todayMin}</text></svg>
          <div><b>${todayMin} / ${S.set.goal} min</b><br><small>${pct >= 1 ? 'Denní cíl splněný.' : 'Dnešní cvičení'}</small></div>
        </div>
        <div class="stat"><b>${streak()}</b><small>dní v řadě</small></div>
        <div class="stat"><b>${S.xp}</b><small>bodů XP</small></div>
        <div class="stat"><b>${totalStars}</b><small>z ${less.length * 3} hvězd</small></div>
      </div>
    </section>
    ${D.COURSES.filter(c => !c.inst || c.inst === S.set.inst).sort((a, b) => (S.set.inst === 'piano' ? (b.inst ? 1 : 0) - (a.inst ? 1 : 0) : 0)).map(c => `
      <section class="course">
        <div class="course-head"><h2>${esc(c.title)}</h2><p>${esc(c.desc)}</p></div>
        <div class="path">${c.lessons.map((l, i) => tile(l, i, nx)).join('')}</div>
      </section>`).join('')}`;
  };
  function tile(l, i, nx) {
    const st = starsOf(l), b = S.best[starKey(l)];
    return `<button class="tile${st ? ' done' : ''}${l === nx ? ' next' : ''}" data-play="${l.id}">
      <span class="k"><i style="background:${kindColor(l)}"></i>${i + 1}. ${kindLabel(l)} · ${l.bpm} BPM</span>
      <h3>${esc(l.title)}</h3>
      <span class="inline">${stars(st)}${b != null ? `<span class="best">${Math.round(b * 100)} %</span>` : ''}</span>
    </button>`;
  }

  const lvDots = lv => `<span class="lv lv${lv}" title="${LVL[lv]}">${'<i></i>'.repeat(lv)}${'<i class="o"></i>'.repeat(5 - lv)}<span>${LVL[lv]}</span></span>`;
  // postup ve skladbě (pro zvolený nástroj a obtížnost): kolik učebních celků má aspoň 1 hvězdu
  function pieceProgress(p) { const u = unitsOf(p); return { done: u.filter(x => starsOf(x.id, p) > 0).length, all: u.length, whole: starsOf(u[u.length - 1].id, p) }; }
  const EDIT_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  const TAG_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/></svg>';
  const tagBtn = (id, name) => `<button class="ibtn fav" data-tag="${esc(id)}" aria-label="Zařadit do kategorie: ${esc(name)}" title="Zařadit do kategorie">${TAG_I}</button>`;
  const tagsHTML = id => { const l = (S.catOf[id] || []).map(c => S.cats.find(x => x.id === c)).filter(Boolean); return l.length ? `<span class="tags">${l.map(c => `<span class="tag">${esc(c.name)}</span>`).join('')}</span>` : ''; };
  const lessonRow = l => `<div class="row">
      ${pvBtn(l.id, l.title)}
      <button class="rmain" data-play="${esc(l.id)}">
        <h3>${esc(l.title)}</h3>
        <span class="meta">${l.composer ? esc(l.composer) + ' · ' : ''}${lvDots(clamp(l.level || 1, 1, 5))} · ${l.kind === 'chords' ? 'Akordy' : 'Tóny'} · ${esc(l.bpm)} BPM${l.capo ? ' · kapodastr ' + esc(l.capo) : ''}</span>${tagsHTML(l.id)}
      </button>
      <span class="acts">${stars(starsOf(l))}${favBtn(l.id, l.title)}${tagBtn(l.id, l.title)}${l.custom ? `<button class="ibtn" data-edit="${esc(l.id)}" aria-label="Upravit">${EDIT_I}</button>` : ''}</span>
      <i class="pvbar" data-pvbar="${esc(l.id)}"></i>
    </div>`;
  const HEART = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="${on ? 'var(--bad)' : 'none'}" stroke="${on ? 'var(--bad)' : 'currentColor'}" stroke-width="2" stroke-linejoin="round"/></svg>`;
  const favBtn = (id, name) => { const on = !!S.fav[id]; return `<button class="ibtn fav${on ? ' on' : ''}" data-fav="${esc(id)}" aria-pressed="${on}" aria-label="${on ? 'Odebrat z oblíbených' : 'Přidat do oblíbených'}: ${esc(name)}">${HEART(on)}</button>`; };
  function toggleFav(id) {
    if (S.fav[id]) delete S.fav[id]; else S.fav[id] = Date.now();
    save();
    document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach(b => { const on = !!S.fav[id]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.innerHTML = HEART(on); });
    const t = document.querySelector('#dbCat [data-cat="fav"] .n'); if (t) t.textContent = favList().length;
    if (view === 'songs' && DBF.cat === 'fav') updList();
  }
  // historie: posledních 10 hraných skladeb (u skladeb z databáze se pamatuje celá skladba, ne část)
  function pushHist(L) {
    const id = songKey(L);
    if (!id || id.startsWith('ch-')) return;
    S.last[id] = Date.now();
    S.hist = [{ id, at: Date.now() }].concat((S.hist || []).filter(h => h.id !== id)).slice(0, 10);
    save();
  }
  const exists = id => DBI.has(id) || !!lessonOf(id);
  const favList = () => Object.keys(S.fav).filter(exists).sort((a, b) => S.fav[b] - S.fav[a]);
  const lessonOf = id => (DBI.has(id) ? null : findLesson(id));
  const pieceRow = p => {
    const pr = pieceProgress(p), wid = unitsOf(p).slice(-1)[0].id;
    const extra = p.kind === 'chords' ? ` · ${(p.chs || []).map(chordName).join(' ')}` : `${p.ch && S.set.inst === 'guitar' ? ' · akordy' : ''}${p.tune && S.set.inst === 'guitar' ? ' · drop D' : ''}`;
    return `<div class="row">
      ${pvBtn(wid, p.t)}
      <button class="rmain" data-piece="${esc(p.id)}">
        <h3>${esc(p.t)}</h3>
        <span class="meta">${esc(p.c)} · ${lvDots(p.lv)} · ${p.ta ? '≈ ' : ''}${p.bpm} BPM · ${fmtTime(p.sec)}${extra}</span>${tagsHTML(p.id)}
      </button>
      <span class="acts">${pr.done ? `<span class="prog" title="Naučené celky">${pr.done}/${pr.all}</span>` : ''}${stars(pr.whole)}${favBtn(p.id, p.t)}${tagBtn(p.id, p.t)}</span>
      <i class="pvbar" data-pvbar="${esc(wid)}"></i>
    </div>`;
  };
  const anyRow = id => { const p = DBI.get(id); if (p) return pieceRow(p); const l = lessonOf(id); return l ? lessonRow(l) : ''; };
  const CATS = [
    ['klasika', 'Klasika', 'Bach, Mozart, Beethoven, Chopin, Händel, Vivaldi a další. Celé skladby s melodií a basy, tempo originální.'],
    ['rock', 'Rock', 'Klasiky rocku: akordy a stavba písně (sloka, refrén…). Melodie a text kvůli autorským právům nejsou.'],
    ['blues', 'Blues', 'Bluesové standardy (12 a 8 taktů) a shuffle doprovod.'],
    ['mine', 'Moje písně', 'Písně, které sis přidal nebo zapsal.'],
    ['fav', 'Oblíbené', 'Skladby označené srdíčkem.'],
    ['hist', 'Historie', 'Posledních 10 hraných skladeb.'],
  ];
  CATS[3][2] = 'Přidané a vlastní písně. Tužkou je upravíš.';
  const allCats = () => CATS.concat(S.cats.map(c => ['u:' + c.id, c.name, 'Tvoje kategorie. Skladby do ní zařadíš štítkem u kterékoli skladby.']));
  const DBF = { cat: 'klasika', q: '', lv: 0, comp: '', sort: '', n: 40 };
  const idsOf = c => (c === 'fav' ? favList() : c === 'hist' ? (S.hist || []).map(h => h.id).filter(exists) : c === 'mine' ? S.custom.map(l => l.id).reverse()
    : c.startsWith('u:') ? Object.keys(S.catOf).filter(id => S.catOf[id].includes(c.slice(2)) && exists(id)) : DB.filter(p => (p.cat || 'klasika') === c).map(p => p.id));
  const lessonSec = l => { if (l.sec) return l.sec; if (l.bt) return l.bt[l.bt.length - 1] * 60 / l.bpm; const m = String(l.seq || '').match(/:[\d.]+/g); return m ? m.reduce((a, x) => a + +x.slice(1), 0) * 60 / l.bpm : 30; };
  function itemOf(id) {
    const p = DBI.get(id); if (p) return { id, t: p.t, c: p.c, lv: p.lv, d: p.d, sec: p.sec, k: p.k };
    const l = lessonOf(id); return { id, t: l.title, c: l.composer || '', lv: clamp(l.level || 1, 1, 5), d: l.level || 1, sec: lessonSec(l), k: norm(l.title + ' ' + (l.composer || '')) };
  }
  const SORTS = { '': 'Výchozí pořadí', t: 'Podle názvu', c: 'Podle autora', d: 'Od nejlehčí', D: 'Od nejtěžší', s: 'Od nejkratší', l: 'Naposledy hrané' };
  const stem = t => (t.length > 5 ? t.slice(0, -2) : t); // „Mozarta“ → „mozar“
  const toksOf = q => norm(q).split(/[^a-z0-9]+/).filter(Boolean);
  function dbFiltered() {
    const toks = toksOf(DBF.q);
    const l = idsOf(DBF.cat).map(itemOf).filter(p => (!DBF.lv || p.lv === DBF.lv) && (!DBF.comp || p.c === DBF.comp) && toks.every(t => p.k.includes(stem(t))));
    const by = { t: (a, b) => a.t.localeCompare(b.t, 'cs'), c: (a, b) => a.c.localeCompare(b.c, 'cs') || a.t.localeCompare(b.t, 'cs'), d: (a, b) => a.d - b.d, D: (a, b) => b.d - a.d, s: (a, b) => a.sec - b.sec, l: (a, b) => (S.last[b.id] || 0) - (S.last[a.id] || 0) }[DBF.sort];
    return by ? l.sort(by) : l;
  }
  function dbListHTML() {
    const list = dbFiltered();
    if (!list.length) {
      const any = idsOf(DBF.cat).length;
      return `<p class="empty">${any ? 'Nic takového tu není. Zkus jiné slovo nebo jinou obtížnost.' : DBF.cat === 'fav' ? 'Zatím nic. Klikni na srdíčko u skladby a objeví se tady.' : DBF.cat === 'hist' ? 'Zatím jsi nic nehrál. Tady uvidíš posledních 10 skladeb.' : DBF.cat === 'mine' ? 'Zatím žádné. Napiš nahoře název písně a přidej ji.' : 'Kategorie je prázdná. Klikni na štítek u skladby a zařaď ji sem.'}</p>`;
    }
    return `<div class="list">${list.slice(0, DBF.n).map(x => anyRow(x.id)).join('')}</div>
      ${list.length > DBF.n ? `<button class="btn ghost more" id="dbMore">Zobrazit další (${list.length - DBF.n})</button>` : ''}`;
  }
  function filtersHTML() {
    const n = {}; idsOf(DBF.cat).map(itemOf).forEach(p => { if (p.c) n[p.c] = (n[p.c] || 0) + 1; });
    const comps = Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b, 'cs')), who = DBF.cat === 'klasika' ? 'skladatelé' : 'autoři';
    return `${DBF.cat.startsWith('u:') ? '<span class="catbar"><button class="btn ghost" id="catRen">Přejmenovat</button><button class="btn danger" id="catDel">Smazat kategorii</button></span>' : ''}
      <input type="search" id="dbQ" value="${esc(DBF.q)}" placeholder="Filtrovat v této kategorii…" aria-label="Filtrovat">
      <select id="dbComp" aria-label="${who}"><option value="">Všichni ${who}</option>${comps.map(c => `<option value="${esc(c)}"${c === DBF.comp ? ' selected' : ''}>${esc(c)} (${n[c]})</option>`).join('')}</select>
      <select id="dbSort" aria-label="Řazení">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${k === DBF.sort ? ' selected' : ''}>${v}</option>`).join('')}</select>
      <div class="seg" id="dbLv" role="group" aria-label="Obtížnost">${[0, 1, 2, 3, 4, 5].map(v => `<button data-lv="${v}" aria-pressed="${DBF.lv === v}">${v ? v + ' · ' + LVL[v] : 'Vše'}</button>`).join('')}</div>`;
  }
  const catsHTML = () => allCats().map(([k, t]) => `<button role="tab" data-cat="${esc(k)}" aria-selected="${DBF.cat === k}" aria-pressed="${DBF.cat === k}">${k === 'fav' ? HEART(DBF.cat === k) : ''}${esc(t)} <span class="n">${idsOf(k).length}</span></button>`).join('') + '<button data-newcat>+ Kategorie</button>';
  function updList() { const el = $('#dbList'); if (el) el.innerHTML = dbListHTML(); }
  R.songs = () => {
    if (!allCats().some(c => c[0] === DBF.cat)) DBF.cat = 'klasika';
    const cat = allCats().find(c => c[0] === DBF.cat);
    return `
      <div class="section-head"><h1>Písně a skladby</h1></div>
      <section class="card add">
        <h2>Přidat písničku</h2>
        <form id="addForm"><input type="search" id="addIn" value="${esc(ADD.q)}" autocomplete="off" placeholder="Napiš název, klidně i s interpretem…" aria-label="Název písně"><button class="btn primary">Najít</button></form>
        <div id="addRes" class="found" aria-live="polite">${addHTML()}</div>
        <div class="gpline"><button class="btn" data-gp>Nahrát Guitar Pro</button>${DIR_OK ? '<button class="btn" data-gpdir>Přidat celou složku</button>' : ''}<small class="mute">Ze souborů .gp, .gpx, .gp5, .gp4 a .gp3 udělám tabulatury s melodií a basy. Můžeš vybrat i víc souborů najednou.</small></div>
      </section>
      <section class="dbsec">
        <div class="seg cats" id="dbCat" role="tablist" aria-label="Kategorie">${catsHTML()}</div>
        <p class="hint" id="dbHint">${esc(cat[2])}</p>
        <div class="filters" id="dbFilters">${filtersHTML()}</div>
        <div id="dbList">${dbListHTML()}</div>
      </section>`;
  };
  M.songs = () => {
    $('#addForm').onsubmit = e => { e.preventDefault(); $('#addIn').blur(); addSearch($('#addIn').value); };
    const bindFilters = () => {
      let qt = 0;
      $('#dbQ').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { DBF.q = e.target.value; DBF.n = 40; updList(); }, 150); };
      $('#dbComp').onchange = e => { DBF.comp = e.target.value; DBF.n = 40; updList(); };
      $('#dbSort').onchange = e => { DBF.sort = e.target.value; DBF.n = 40; updList(); };
      $('#dbLv').onclick = e => { const b = e.target.closest('[data-lv]'); if (!b) return; DBF.lv = +b.dataset.lv; DBF.n = 40; $('#dbLv').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); updList(); };
      if ($('#catDel')) {
        const id = DBF.cat.slice(2), c = S.cats.find(x => x.id === id);
        $('#catRen').onclick = () => askName('Přejmenovat kategorii', c.name, v => { c.name = v; save(); render(); });
        $('#catDel').onclick = () => delCat(c, () => { S.cats = S.cats.filter(x => x.id !== id); for (const k in S.catOf) { S.catOf[k] = S.catOf[k].filter(x => x !== id); if (!S.catOf[k].length) delete S.catOf[k]; } DBF.cat = 'klasika'; save(); render(); });
      }
    };
    bindFilters();
    $('#dbCat').onclick = e => {
      if (e.target.closest('[data-newcat]')) { askName('Nová kategorie', '', v => { const c = newCat(v); DBF.cat = 'u:' + c.id; render(); }); return; }
      const b = e.target.closest('[data-cat]'); if (!b || b.dataset.cat === DBF.cat) return;
      stopPreview();
      Object.assign(DBF, { cat: b.dataset.cat, q: '', comp: '', lv: 0, n: 40 });
      $('#dbCat').innerHTML = catsHTML();
      $('#dbHint').textContent = allCats().find(c => c[0] === DBF.cat)[2];
      $('#dbFilters').innerHTML = filtersHTML(); bindFilters(); updList();
    };
    $('#dbList').addEventListener('click', e => { if (e.target.closest('#dbMore')) { DBF.n += 60; updList(); } });
  };

  /* ---------- vlastní kategorie ---------- */
  function delCat(c, ok) {
    const own = S.custom.filter(l => (S.catOf[l.id] || []).includes(c.id)).map(l => l.id);
    confirmBox(`Smazat kategorii „${c.name}“? Skladby zůstanou v knihovně.`, 'Smazat kategorii', ok);
    if (!own.length) return;
    $('#cOk').insertAdjacentHTML('afterend', `<button class="btn danger" id="cAll">Smazat i vlastní skladby v ní (${own.length})</button>`);
    $('#cAll').onclick = () => { closeModal(); dropSongs(own); ok(); toast(`Smazáno skladeb: ${own.length}`); };
  }
  function newCat(name) { const c = { id: Date.now().toString(36) + Math.floor(Math.random() * 99), name }; S.cats.push(c); save(); return c; }
  function askName(title, val, ok) {
    openModal(`<div class="head"><h2>${esc(title)}</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      <form id="nmF" class="form"><label class="field">Název<input type="text" id="nmV" maxlength="40" value="${esc(val)}" placeholder="Např. Táborák, Vánoce, Naučit se…"></label><div class="acts"><button class="btn primary">Uložit</button></div></form>`);
    $('#nmV').focus();
    $('#nmF').onsubmit = e => { e.preventDefault(); const v = $('#nmV').value.trim(); if (!v) return; closeModal(); ok(v); };
  }
  function catModal(id) {
    const it = itemOf(id), draw = () => {
      openModal(`<div class="head"><div><h2>Zařadit do kategorií</h2><p class="mute">${esc(it.t)}</p></div><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
        <div class="opt">${S.cats.map(c => `<label class="check"><input type="checkbox" data-c="${c.id}" ${(S.catOf[id] || []).includes(c.id) ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('') || '<p class="hint">Zatím nemáš žádnou vlastní kategorii. Založ první:</p>'}</div>
        <form id="ncF" class="inline"><input type="text" id="ncV" maxlength="40" placeholder="Nová kategorie" aria-label="Nová kategorie" style="flex:1"><button class="btn">+ Přidat</button></form>
        <div class="acts"><button class="btn primary" data-close>Hotovo</button></div>`);
      const set = (c, on) => { const s = new Set(S.catOf[id] || []); if (on) s.add(c); else s.delete(c); if (s.size) S.catOf[id] = [...s]; else delete S.catOf[id]; save(); if (view === 'songs') { $('#dbCat').innerHTML = catsHTML(); updList(); } };
      sheet.querySelectorAll('[data-c]').forEach(b => { b.onchange = () => set(b.dataset.c, b.checked); });
      $('#ncF').onsubmit = e => { e.preventDefault(); const v = $('#ncV').value.trim(); if (v) { set(newCat(v).id, true); draw(); } };
    };
    draw();
  }

  /* ---------- detail skladby: části a spojené celky ---------- */
  function pieceModal(pid) {
    const p = DBI.get(pid); if (!p) return;
    const u = unitsOf(p), nx = u.find(x => !(starsOf(x.id, p) > 0)), lv = S.lvl[p.id] || S.set.lvl, inst = S.set.inst;
    const spb = 60 / p.bpm;
    const urow = x => {
      const sec = (barStart(p, x.b + 1) - barStart(p, x.a)) * spb;
      return `<div class="urow${x === nx ? ' next' : ''}${x.kind === 'whole' ? ' whole' : ''}">
        ${pvBtn(x.id, p.t + ' – ' + x.name, 'sm')}
        <div class="uinfo"><b>${esc(x.name)}</b><small>takty ${x.a}–${x.b} · ${fmtTime(sec)}${x === nx ? ' · <span class="acc">na řadě</span>' : ''}</small></div>
        ${stars(starsOf(x.id, p))}
        <button class="btn${x === nx ? ' primary' : ''}" data-play="${esc(x.id)}">Hrát</button>
        <i class="pvbar" data-pvbar="${esc(x.id)}"></i>
      </div>`;
    };
    const grp = (kinds, title, hint) => { const l = u.filter(x => kinds.includes(x.kind)); return l.length ? `<h3 class="ugrp">${title}</h3>${hint ? `<p class="hint">${hint}</p>` : ''}<div class="ulist">${l.map(urow).join('')}</div>` : ''; };
    const song = isSong(p), chordSong = p.kind === 'chords';
    const intro = chordSong
      ? 'Nejdřív si v diagramech níže nacvič akordy, pak hraj sekce písně zvlášť a nakonec celou píseň. Údery se počítají – brnkni, když akord dojede k čáře.'
      : `Nejdřív se nauč každou část zvlášť (klidně na 50 % a se zapnutým „Čekat na mě“), pak je spojuj do delších celků a nakonec zahraj celou skladbu.${p.tune === 'D' && inst === 'guitar' ? ' 6. strunu přelaď z E dolů na D.' : ''}`;
    const chs = chordSong ? `<h3 class="ugrp">Akordy v písni</h3><div class="chlist">${p.chs.map(n => `<button class="ccard mini" data-chordplay="${esc(n)}" aria-label="Přehrát akord ${esc(chordName(n))}"><b>${esc(chordName(n))}</b>${chordSVG(n)}</button>`).join('')}</div>` : '';
    const arr = inst === 'piano' ? ' Rozdělení do rukou a prstoklad navrhla aplikace z kytarové úpravy.' : p.ar ? ` Úprava pro kytaru (melodie + ${p.ar === 2 ? 'zjednodušený bas' : 'bas'}) a prstoklad: aplikace${p.orig ? ', originál ' + esc(p.orig.replace(/^for /, 'pro ')) : ''}${p.tr ? ', transponováno o ' + Math.abs(p.tr) + ' půltónů ' + (p.tr > 0 ? 'nahoru' : 'dolů') : ''}.` : ' Prstoklad navrhla aplikace.';
    const src = song
      ? `Akordy a stavba písně podle běžně publikovaných akordových zápisů, místy zjednodušené. Melodie ani text nejsou součástí (autorská práva). Tempo je přibližné podle nahrávky.${p.tip ? ' ' + esc(p.tip) : ''}`
      : p.src && p.src.includes('mutopia') ? `Zdroj: <a href="${esc(p.src)}" target="_blank" rel="noopener">Mutopia Project</a> · ${esc(p.lic || 'volná licence')}.${arr}` : esc(p.tip || '');
    openModal(`<div class="head"><div><h2>${esc(p.t)}</h2><p class="mute">${esc(p.c)}${p.y ? ' (' + esc(p.y) + ')' : ''}${p.op ? ' · ' + esc(p.op) : ''}</p></div><span class="inline">${favBtn(p.id, p.t)}${tagBtn(p.id, p.t)}<button class="ibtn" data-close aria-label="Zavřít">✕</button></span></div>
      <div class="pmeta">${lvDots(p.lv)}<span>${tempoTxt(p)}</span><span>${p.bars} taktů</span><span>${fmtTime(p.sec)}</span>${p.ch && inst === 'guitar' ? '<span>s akordovými tvary</span>' : ''}${p.tune && inst === 'guitar' ? '<span class="warn">ladění drop D</span>' : ''}</div>
      <div class="inline"><span class="seg" id="pmLv" role="group" aria-label="Obtížnost">${LVLS[inst][chordSong ? 'chords' : 'notes'].map(([n], i) => `<button data-l="${i + 1}" aria-pressed="${lv === i + 1}">${n}</button>`).join('')}</span></div>
      <p class="hint">${intro}</p>
      ${(S.secs[p.id] || []).length ? `<h3 class="ugrp">Moje úseky</h3><div class="ulist">${S.secs[p.id].map(x => `<div class="secrow"><b>${esc(x.name)}</b><small class="mute">takty ${x.a}–${x.b}</small><button class="btn" data-secplay="${p.id}:${x.a}-${x.b}">Trénovat</button></div>`).join('')}</div>` : ''}
      ${chs}
      ${grp(['part'], chordSong ? 'Sekce písně' : 'Části', '')}
      ${grp(['join', 'half'], 'Spojené celky', 'Hraj delší úseky vcelku, ať navazují.')}
      ${grp(['whole'], chordSong ? 'Celá píseň' : 'Celá skladba', '')}
      <p class="hint src">${src}</p>`);
    $('#pmLv').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; stopPreview(); S.lvl[p.id] = +b.dataset.l; save(); pieceModal(pid); if (view === 'songs') updList(); };
  }

  function editor(id, pre) {
    const ex = id && customOf(id); if (ex && ex.ext && !ex.seq) { hydrate(ex).then(() => editor(id), () => toast('Zápis skladby se nepodařilo načíst.')); return; }
    const l = id ? ex : Object.assign({ title: '', composer: '', kind: 'chords', bpm: 80, sig: 4, seq: '' }, pre);
    let kind = l.kind;
    openModal(`
      <div class="head"><h2>${id ? 'Upravit píseň' : 'Vlastní píseň'}</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      <label class="field">Název<input type="text" id="eTitle" value="${esc(l.title)}" placeholder="Moje píseň"></label>
      <label class="field">Interpret nebo autor<input type="text" id="eComp" value="${esc(l.composer || '')}"></label>
      <div class="inline"><span class="seg" id="eKind"><button data-k="chords">Akordy</button><button data-k="notes">Tóny</button></span>
        <label class="sel">Tempo <input type="number" id="eBpm" min="30" max="220" value="${esc(l.bpm)}" style="width:84px"></label><button type="button" class="btn ghost" id="eTap">Vyťukat tempo</button>
        <label class="sel">Kapodastr <input type="number" id="eCapo" min="0" max="9" value="${esc(l.capo || 0)}" style="width:64px"></label>
        <label class="sel">Takt <select id="eSig"><option value="4">4/4</option><option value="3">3/4</option><option value="2">2/4</option>${[2, 3, 4].includes(l.sig || 4) ? '' : `<option value="${esc(l.sig)}">${esc(l.sig)} dob</option>`}</select></label></div>
      <label class="field">Zápis<textarea id="eSeq" spellcheck="false" placeholder="G:4 C:4 D:4 G:4">${esc(l.seq)}</textarea></label>
      <p class="hint" id="eHelp"></p>
      <p class="hint" id="eErr" style="color:var(--bad)"></p>
      <div class="acts"><button class="btn primary" id="eTry">${PLAY_I}Uložit a hrát</button><button class="btn" id="eSave">Uložit</button>
      ${id ? '<button class="btn danger" id="eDel">Smazat</button>' : ''}</div>`);
    $('#eSig').value = String(l.sig || 4);
    const help = () => {
      document.querySelectorAll('#eKind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind));
      $('#eHelp').innerHTML = kind === 'chords'
        ? `Akordy oddělené mezerou. <code>Am:4</code> = jeden úder, akord trvá 4 doby. <code>G*4</code> = čtyři údery po jedné době. Fungují durové a mollové akordy ve všech tóninách a typy 7, m7, maj7, sus2, sus4, add9, 5, dim. Směr úderů a důrazy doplní aplikace.`
        : `Tóny jménem <code>E4 G3 F#3</code> nebo polohou <code>2/3</code> (struna 2, pražec 3; struna 1 = tenká e, 6 = tlustá E). Délka v dobách: <code>C4:2</code>, <code>D4:.5</code>. Pauza: <code>r:1</code>. Melodie s basem najednou: <code>1/0:.5+5/3:1</code> (každý tón svou délku). ${S.set.czech ? 'Tón H piš jako B nebo H.' : ''}`;
    };
    help();
    $('#eKind').onclick = e => { const b = e.target.closest('button'); if (b) { kind = b.dataset.k; help(); } };
    const doSave = () => {
      const obj = Object.assign({}, id ? l : { level: 1, tip: 'Vlastní píseň.' }, { id: id || 'c' + Date.now(), composer: $('#eComp').value.trim(), capo: clamp(parseInt($('#eCapo').value, 10) || 0, 0, 9), title: $('#eTitle').value.trim() || 'Bez názvu', kind, bpm: clamp(parseInt($('#eBpm').value, 10) || 80, 30, 220), sig: parseInt($('#eSig').value, 10), seq: $('#eSeq').value.trim(), song: true, custom: true });
      const ev = D.build(obj);
      if (ev.errors.length) { $('#eErr').textContent = 'Nerozumím: ' + ev.errors.slice(0, 6).join(', '); return null; }
      if (!ev.length) { $('#eErr').textContent = 'Zápis je prázdný.'; return null; }
      if (l.ext) { const x = { seq: obj.seq, bt: l.bt }; delete obj.seq; attach(obj, x); obj.poly = x.seq.includes('+'); SEQS.put([[id, x]]).catch(() => toast('Zápis se nepodařilo uložit.')); }
      const i = S.custom.findIndex(x => x.id === obj.id); CIX.a = null;
      if (i >= 0) S.custom[i] = obj; else S.custom.push(obj);
      save(); closeModal(); if (view === 'songs') { DBF.cat = 'mine'; render(); }
      return obj;
    };
    const taps = [];
    $('#eTap').onclick = () => { const t = performance.now(); if (taps.length && t - taps[taps.length - 1] > 2500) taps.length = 0; taps.push(t); if (taps.length > 8) taps.shift(); if (taps.length > 2) $('#eBpm').value = Math.round(60000 * (taps.length - 1) / (t - taps[0])); };
    $('#eSave').onclick = doSave;
    $('#eTry').onclick = () => { const o = doSave(); if (o) openLesson(o.id); };
    if (id) $('#eDel').onclick = () => confirmBox('Smazat píseň „' + l.title + '“?', 'Smazat', () => { dropSongs([id]); render(); });
  }

  R.chords = () => `
    <div class="section-head"><div><h1>Akordy</h1><p>Klikni na akord: poslechneš si ho, zkusíš ho zahrát do mikrofonu nebo spustíš cvičení.</p></div><div class="keyrow">${handSVG(S.set.inst)}<div class="fks">${keyLegend(S.set.inst)}</div></div></div>
    ${D.CHORD_GROUPS.map((g, gi) => gi && !(S.set.inst === 'piano' && gi === 4) ? `<h2 class="cgrp">${S.set.inst === 'piano' && gi === 3 ? 'Další durové a mollové' : g}</h2>
    <div class="cgrid">${D.CHORD_LIST.filter(c => c[3] === gi).map(([n]) => `<button class="ccard" data-chord="${n}"><b>${esc(chordName(n))}</b>${chordSVG(n)}<span class="stars-mini">${stars(S.stars['ch-' + n + starSfx(S.set.inst, 3)] || 0)}</span></button>`).join('')}</div>` : '').join('')}`;

  function chordModal(n) {
    openModal(`
      <div class="head"><h2>Akord ${esc(chordName(n))}</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      <div class="big-diagram">${chordSVG(n)}
        <div class="match" style="flex:1;min-width:200px">
          <p class="hint">Barva a číslo = prst. ${S.set.inst === 'piano' ? 'Pravá ruka; levá přidá základní tón.' : '× = strunu nehraj.'}</p>
          <div class="bar" id="mBar"><i></i></div>
          <p id="mTxt" class="mute">Zapni poslech a zahraj akord.</p>
        </div></div>
      <div class="acts"><button class="btn" id="mPlay">Přehrát</button><button class="btn" id="mLive">Poslouchat mě</button><button class="btn primary" id="mPractice">${PLAY_I}Procvičit</button></div>`);
    $('#mPlay').onclick = () => playChord(n);
    $('#mLive').onclick = async () => { if (await needMic()) { live = { name: n, sim: 0 }; $('#mLive').disabled = true; $('#mTxt').textContent = 'Poslouchám…'; } };
    $('#mPractice').onclick = () => {
      const id = 'ch-' + n;
      TEMP[id] = { id, title: 'Akord ' + chordName(n), kind: 'chords', bpm: 60, sig: 4, seq: Array(8).fill(n + ':4').join(' '), tip: 'Drž tvar akordu a na každý takt jednou brnkni.' };
      closeModal(); openLesson(id);
    };
  }
  function playChord(n) { AU.ensure(); if (S.set.inst === 'piano') pianoChord(n).forEach(q => AU.tone(q.m, { inst: 'piano', gain: 0.3 })); else AU.chord(D.CHORDS[n].frets, D.OPEN); }
  function liveFrame() {
    const I = AU.frame(true, S.set.gate);
    const bar = $('#mBar'), txt = $('#mTxt');
    if (!bar) { live = null; return; }
    if (I.rms < S.set.gate) { live.sim *= 0.9; txt.textContent = 'Zahraj akord…'; }
    else {
      const r = chordRank(live.name, I.chroma), g = chordGuess(I.chroma);
      live.sim = live.sim * 0.6 + r.sim * 0.4;
      const ok = chordOk(live.name, I.chroma);
      txt.textContent = ok ? 'Výborně, zní to jako ' + chordName(live.name) + '!' : 'Slyším spíš ' + chordName(g.name) + '. Zkontroluj prsty.';
      bar.classList.toggle('good', ok);
    }
    $('i', bar).style.width = Math.round(clamp(live.sim, 0, 1) * 100) + '%';
  }

  // ---- ladička ----
  const TUNE = [40, 45, 50, 55, 59, 64];
  R.tuner = () => {
    let ticks = '';
    for (let c = -50; c <= 50; c += 5) {
      const a = (c * Math.PI) / 180, big = c % 25 === 0, r1 = 170, r2 = big ? 150 : 160;
      ticks += `<line x1="${200 + r1 * Math.sin(a)}" y1="${210 - r1 * Math.cos(a)}" x2="${200 + r2 * Math.sin(a)}" y2="${210 - r2 * Math.cos(a)}" stroke="${Math.abs(c) <= 5 ? 'var(--ok)' : 'var(--mute)'}" stroke-width="${big ? 3 : 1.6}"/>`;
    }
    return `
    <section class="tuner">
      <div><h1>Ladička</h1><p class="mute" style="margin-top:8px">Brnkni na jednu strunu a dolaď ji, až ručička zezelená.</p></div>
      <div class="dial"><svg viewBox="0 0 400 230" aria-hidden="true">
        <path d="M ${200 - 170 * Math.sin(0.873)} ${210 - 170 * Math.cos(0.873)} A 170 170 0 0 1 ${200 + 170 * Math.sin(0.873)} ${210 - 170 * Math.cos(0.873)}" fill="none" stroke="var(--panel2)" stroke-width="22" stroke-linecap="round"/>
        ${ticks}
        <text x="40" y="226" fill="var(--mute)" font-size="14">−50</text><text x="345" y="226" fill="var(--mute)" font-size="14">+50</text>
        <g id="tNeedle"><line x1="200" y1="210" x2="200" y2="52" stroke="var(--acc)" stroke-width="5" stroke-linecap="round"/></g>
        <circle cx="200" cy="210" r="10" fill="var(--ink)"/>
      </svg></div>
      <div class="t-note" id="tNote">–</div>
      <div class="t-read" id="tRead">${AU.micOn ? 'Poslouchám…' : ''}</div>
      <div class="lvl" style="width:min(100%,360px)" aria-hidden="true"><i id="tLvl"></i><b id="tGate"></b></div>
      <p class="hint" id="tDiag">${AU.micOn ? esc(AU.label || '') : ''}</p>
      ${AU.micOn ? '' : '<button class="btn primary" id="tMic">Zapnout mikrofon</button>'}
      <div class="t-strings">${TUNE.map((m, i) => `<button data-tone="${m}" style="--c:var(--acc)">${strNames()[i]}<small>${noteName(m)}</small></button>`).join('')}</div>
      <p class="hint">Klepnutím na strunu uslyšíš referenční tón. Standardní ladění: E A D G ${S.set.czech ? 'H' : 'B'} e.</p>
    </section>`;
  };
  M.tuner = () => {
    const b = $('#tMic');
    if (b) b.onclick = async () => { if (await needMic()) { b.remove(); $('#tRead').textContent = 'Poslouchám…'; $('#tDiag').textContent = AU.label || ''; } };
    $('#tGate').style.left = lvlPct(S.set.gate) + '%';
  };
  const TN = { cents: 0, note: null, last: 0 };
  function tunerFrame(now) {
    if (!AU.micOn) return;
    const I = AU.frame(false, S.set.gate, S.set.gate * 0.25);
    const nEl = $('#tNote'); if (!nEl) return;
    const lv = $('#tLvl'); lv.style.width = lvlPct(I.rms) + '%'; lv.style.background = I.rms > S.set.gate ? 'var(--ok)' : 'var(--mute)';
    if (I.midi == null && now - TN.last > 1200) $('#tRead').textContent = I.rms > S.set.gate ? 'Slyším zvuk, ale ne čistý tón – brnkni na jednu strunu' : 'Ticho – brnkni na strunu';
    if (I.midi != null && I.clarity > 0.85) {
      const n = Math.round(I.midi), c = (I.midi - n) * 100;
      TN.cents = TN.note === n ? TN.cents * 0.65 + c * 0.35 : c;
      TN.note = n; TN.last = now;
      const ok = Math.abs(TN.cents) < 5;
      nEl.innerHTML = `${pcName(n)}<sub>${Math.floor(n / 12) - 1}</sub>`;
      nEl.style.color = ok ? 'var(--ok)' : 'var(--ink)';
      $('#tRead').textContent = (TN.cents >= 0 ? '+' : '−') + Math.abs(TN.cents).toFixed(0) + ' centů · ' + I.freq.toFixed(1) + ' Hz' + (ok ? ' · naladěno' : TN.cents < 0 ? ' · přitáhni' : ' · povol');
      $('#tNeedle').style.transform = `rotate(${clamp(TN.cents, -50, 50)}deg)`;
      let bi = -1, bd = 99;
      TUNE.forEach((m, i) => { const d = Math.abs(I.midi - m); if (d < bd) { bd = d; bi = i; } });
      document.querySelectorAll('.t-strings button').forEach((el, i) => {
        el.classList.toggle('on', i === bi && bd < 2.5);
        el.classList.toggle('tuned', i === bi && Math.abs(I.midi - TUNE[i]) < 0.05);
      });
    } else if (now - TN.last > 1200 && TN.note != null) {
      TN.note = null; nEl.textContent = '–'; nEl.style.color = ''; $('#tNeedle').style.transform = 'rotate(0deg)';
      $('#tRead').textContent = 'Poslouchám…';
      document.querySelectorAll('.t-strings button').forEach(el => el.classList.remove('on', 'tuned'));
    }
  }

  // ---- nastavení ----
  R.settings = () => {
    const seg = (id, opts, cur) => `<span class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</span>`;
    return `
    <div class="section-head"><div><h1>Nastavení</h1><p>Všechno se ukládá v tomhle zařízení.</p></div></div>
    <div class="form">
      <div class="card">
        <h3>Vzhled</h3>
        <div class="themes" id="sTheme">${[['dark', '#0f1218', ['#45a6ff', '#3ed598', '#ffb02e', '#ff5f7e']], ['cyber', 'linear-gradient(120deg,#2a0f4d,#08060f)', ['#00e5ff', '#39ff88', '#fcee0a', '#ff2a8a']], ['minimal', '#ffffff', ['#4b9cf5', '#35b87c', '#f0a020', '#16181d']]].map(([k, bg, c]) => `<button class="theme" data-th="${k}" aria-pressed="${S.set.theme === k}"><span class="sw" style="background:${bg}">${c.map(x => `<i style="background:${x}"></i>`).join('')}</span>${THEMES[k]}</button>`).join('')}</div>
      </div>
      <div class="card">
        <h3>Nástroj a obtížnost</h3>
        <div class="toggle"><span>Nástroj</span>${instSeg('sInst')}</div>
        <div class="toggle"><span>Výchozí obtížnost<br><span class="hint">Platí pro skladby, u kterých sis nenastavil vlastní.</span></span>${seg('sLvl', [[1, 'Jen melodie / změny akordů'], [2, 'S hlavními basy / čtvrtě'], [3, 'Celá úprava']], S.set.lvl)}</div>
        ${S.set.inst === 'piano' ? '<div class="toggle"><span>Digitální klávesy přes USB<br><span class="hint">Přesnější než mikrofon. Funguje v Chromu a Edge, ne na iPhonu.</span></span><button class="btn" id="sMidi">Připojit MIDI</button></div>' : ''}
      </div>
      <div class="card">
        <h3>Mikrofon</h3>
        <div class="lvl" aria-hidden="true"><i id="sLvl"></i><b id="sGateMark"></b></div>
        <div class="inline"><button class="btn" id="sMic">${AU.micOn ? 'Mikrofon běží' : 'Otestovat mikrofon'}</button><button class="btn" id="sAuto">Automaticky nastavit</button><span class="hint" id="sHeard">${AU.micOn ? '' : 'Zelený pruh ukazuje hlasitost, svislá čárka je práh.'}</span></div>
        <label class="field">Vstup (mikrofon)<select id="sDev"><option value="">Výchozí mikrofon systému</option></select></label>
        <label class="field">Zesílení: <span id="sBoostV">${S.set.boost}×</span>
          <input type="range" id="sBoost" min="1" max="30" value="${S.set.boost}"></label>
        <p class="hint">Postup: zapni mikrofon, zahraj na strunu a sleduj zelený pruh. Má při hraní sahat přes svislou čárku, v tichu pod ni. Když je pruh pořád u nuly, vyber jiný vstup nebo zvyš zesílení. „Automaticky nastavit“ změří 2 s ticha a práh nastaví sám.</p>
        <label class="field">Práh hlasitosti: <span id="sGateV">${Math.round(S.set.gate * 1000)}</span>
          <input type="range" id="sGate" min="2" max="60" value="${Math.round(S.set.gate * 1000)}"></label>
        <p class="hint">Když aplikace reaguje na šum z okolí, posuň práh doprava. Když neslyší tiché tóny, posuň doleva.</p>
        <label class="field">Zpoždění mikrofonu: <span id="sLatV">${S.set.latency} ms</span>
          <input type="range" id="sLat" min="0" max="300" step="10" value="${S.set.latency}"></label>
        <p class="hint">Když ti hra hlásí „pozdě“, i když hraješ přesně, zvyš zpoždění. Bluetooth sluchátka potřebují 150–250 ms.</p>
      </div>
      <div class="card">
        <h3>Hodnocení a zobrazení</h3>
        <label class="toggle"><span>Přísné oktávy<br><span class="hint">Vypnuto: uzná i tón o oktávu vedle (mikrofony telefonů často slyší vyšší harmonické).</span></span><input type="checkbox" id="sStrict" ${S.set.strict ? 'checked' : ''}></label>
        <div class="toggle"><span>Názvy tónů</span>${seg('sNames', [[1, 'Česky (H)'], [0, 'Mezinárodně (B)']], S.set.czech ? 1 : 0)}</div>
      </div>
      <div class="card">
        <h3>Cvičení</h3>
        <div class="toggle"><span>Denní cíl</span>${seg('sGoal', [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30 min']], S.set.goal)}</div>
        <label class="field">Hlasitost metronomu<input type="range" id="sClick" min="0" max="100" value="${Math.round(S.set.clickVol * 100)}"></label>
      </div>
      <div class="card">
        <h3>Claude AI (zapisování skladeb)</h3>
        <label class="field">API klíč<input type="password" id="sKey" autocomplete="off" placeholder="sk-ant-…" value="${esc(S.set.apiKey)}"></label>
        <p class="hint">Volitelné. S klíčem ti Claude při přidávání písně zapíše i to, co v databázi akordů není. Klíč získáš na console.anthropic.com → API Keys (platí se podle spotřeby, jedna skladba stojí řádově jednotky korun). Klíč zůstává jen v tomhle zařízení a do exportu se neukládá.</p>
      </div>
      <div class="card">
        <h3>Postup</h3>
        <p class="hint">Postup se ukládá zvlášť v každém zařízení. Pro přenos mezi PC a iPhonem použij export a import.</p>
        <div class="inline"><button class="btn" id="sExp">Exportovat</button><button class="btn" id="sImp">Importovat</button><button class="btn danger" id="sReset">Vymazat postup</button></div>
      </div>
    </div>`;
  };
  M.settings = () => {
    const markGate = () => { $('#sGateMark').style.left = lvlPct(S.set.gate) + '%'; };
    markGate();
    const fillDevs = async () => {
      const list = await AU.devices(), sel = $('#sDev'); if (!sel) return;
      sel.innerHTML = '<option value="">Výchozí mikrofon systému</option>' + list.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Mikrofon ' + (i + 1))}</option>`).join('');
      sel.value = list.some(d => d.deviceId === S.set.micId) ? S.set.micId : '';
    };
    fillDevs();
    $('#sTheme').onclick = e => { const b = e.target.closest('[data-th]'); if (b) { S.set.theme = b.dataset.th; save(); applyTheme(); render(); } };
    $('#sInst').onclick = e => { const b = e.target.closest('button'); if (b) { setInst(b.dataset.i); render(); } };
    $('#sLvl').onclick = e => { const b = e.target.closest('button'); if (b) { S.set.lvl = +b.dataset.v; save(); render(); } };
    if ($('#sMidi')) $('#sMidi').onclick = initMidi;
    $('#sMic').onclick = async () => { if (await needMic()) { $('#sMic').textContent = 'Mikrofon běží'; fillDevs(); } };
    $('#sDev').onchange = async e => {
      S.set.micId = e.target.value; AU.opts.deviceId = S.set.micId; save();
      AU.stopMic(); if (await needMic()) { $('#sMic').textContent = 'Mikrofon běží'; toast('Vstup: ' + (AU.label || 'výchozí')); }
    };
    $('#sBoost').oninput = e => { S.set.boost = +e.target.value; AU.setBoost(S.set.boost); $('#sBoostV').textContent = S.set.boost + '×'; save(); };
    $('#sAuto').onclick = async () => {
      if (!(await needMic())) return;
      $('#sMic').textContent = 'Mikrofon běží'; fillDevs();
      toast('Buď 2 sekundy potichu…');
      calib = { until: performance.now() + 2000, max: 0, sum: 0, n: 0 };
    };
    $('#sGate').oninput = e => { S.set.gate = e.target.value / 1000; $('#sGateV').textContent = e.target.value; markGate(); save(); };
    $('#sLat').oninput = e => { S.set.latency = +e.target.value; $('#sLatV').textContent = e.target.value + ' ms'; save(); };
    $('#sKey').onchange = e => { S.set.apiKey = e.target.value.trim(); save(); toast(S.set.apiKey ? 'Claude AI zapnuto' : 'Claude AI vypnuto'); };
    $('#sStrict').onchange = e => { S.set.strict = e.target.checked; save(); };
    $('#sClick').oninput = e => { S.set.clickVol = e.target.value / 100; save(); };
    $('#sClick').onchange = () => AU.click(true, S.set.clickVol);
    $('#sNames').onclick = e => { const b = e.target.closest('button'); if (b) { S.set.czech = b.dataset.v === '1'; save(); render(); } };
    $('#sGoal').onclick = e => { const b = e.target.closest('button'); if (b) { S.set.goal = +b.dataset.v; save(); render(); } };
    $('#sExp').onclick = async () => {
      let seqs = {}; if (S.custom.some(l => l.ext)) try { seqs = await SEQS.all(); } catch (e) { toast('Nahrané skladby se nepodařilo načíst, export by nebyl úplný.'); return; }
      const json = JSON.stringify(Object.assign({}, S, { set: Object.assign({}, S.set, { apiKey: '' }), seqs })), big = json.length > 3e5;
      openModal(`<div class="head"><h2>Export postupu</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
        <p class="hint">${big ? `Stáhni si soubor (${(json.length / 1e6).toFixed(1).replace('.', ',')} MB), přenes ho do druhého zařízení a tam ho vyber přes Import. Jsou v něm i všechny nahrané skladby.` : 'Zkopíruj text a vlož ho v druhém zařízení přes Import. Nebo si stáhni soubor.'}</p>
        ${big ? '' : `<textarea id="xTxt" readonly>${esc(json)}</textarea>`}
        <div class="acts">${big ? '' : '<button class="btn primary" id="xCopy">Kopírovat</button>'}<button class="btn${big ? ' primary' : ''}" id="xDl">Stáhnout soubor</button></div>`);
      if (!big) $('#xCopy').onclick = async () => { try { await navigator.clipboard.writeText(json); toast('Zkopírováno'); } catch (e) { $('#xTxt').select(); toast('Označeno – zkopíruj ručně'); } };
      $('#xDl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'stringrr-postup-' + dkey(new Date()) + '.json'; document.body.appendChild(a); a.click(); a.remove(); };
    };
    $('#sImp').onclick = () => {
      openModal(`<div class="head"><h2>Import postupu</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
        <p class="hint">Vlož exportovaný text nebo vyber soubor. Současný postup se přepíše.</p>
        <textarea id="iTxt" placeholder="{&quot;stars&quot;: …}"></textarea>
        <input type="file" id="iFile" accept=".json,application/json">
        <div class="acts"><button class="btn primary" id="iGo">Načíst</button><button class="btn" id="iAdd">Přidat jen skladby</button></div>
        <p class="hint">Přidat jen skladby: vlastní písně a jejich kategorie se doplní k těm, které tu máš. Postup zůstane.</p>`);
      let raw = ''; // velký export se do textového pole nevypisuje
      $('#iFile').onchange = async e => { const f = e.target.files[0]; raw = ''; if (!f) return; const t = await f.text(); if (t.length > 3e5) { raw = t; $('#iTxt').value = ''; $('#iTxt').placeholder = 'Soubor je připravený, klikni na Načíst.'; } else $('#iTxt').value = t; };
      const parse = () => { const o = JSON.parse($('#iTxt').value.trim() || raw); if (!o || typeof o !== 'object' || !o.stars) throw new Error(); return o; };
      $('#iAdd').onclick = async () => { try { await addSongs(parse()); } catch (err) { toast('Tohle nevypadá jako export ze STRINGRR.'); } };
      $('#iGo').onclick = async () => {
        try {
          const o = parse();
          if (!o.xp && !Object.keys(o.stars).length && (o.custom || []).length) { await addSongs(o); return; } // soubor jen se skladbami nesmí smazat postup
          const seqs = Object.entries(o.seqs || {}).filter(([, x]) => okSeq(x)); delete o.seqs;
          if (seqs.length) try { await SEQS.put(seqs); } catch (e) { const m = new Map(seqs); o.custom = (o.custom || []).map(l => (l.ext && m.has(l.id) ? inline(l, m.get(l.id)) : l)); }
          const old = S;
          S = Object.assign(EMPTY(), o); const key = S.set.apiKey; S.set = Object.assign({}, DEF_SET, o.set || {}); S.set.apiKey = key;
          if (!save()) { S = old; save(); toast('Úložiště je plné. Nic se nezměnilo.'); return; }
          const keep = new Set(S.custom.map(l => l.id)); SEQS.keys().then(k => SEQS.del(k.filter(x => !keep.has(x)))).catch(() => { /* */ });
          applyTheme(); navInst(); closeModal(); toast('Postup načten'); render();
        } catch (err) { toast('Tohle nevypadá jako export ze STRINGRR.'); }
      };
    };
    $('#sReset').onclick = () => confirmBox('Smažou se hvězdy, XP, statistiky, historie i vlastní písně. Nastavení, kategorie a oblíbené zůstanou.', 'Vymazat', () => { S = Object.assign(EMPTY(), { fav: S.fav, set: S.set, cats: S.cats, catOf: S.catOf, lvl: S.lvl, pat: S.pat }); save(); SEQS.keys().then(k => SEQS.del(k)).catch(() => { /* */ }); render(); toast('Postup vymazán'); });
  };
  const lvlPct = r => clamp(((20 * Math.log10(Math.max(r, 1e-5)) + 60) / 60) * 100, 0, 100);
  let calib = null;
  function settingsFrame() {
    if (!AU.micOn) return;
    const I = AU.frame(false, S.set.gate), l = $('#sLvl'); if (!l) return;
    if (calib) {
      calib.max = Math.max(calib.max, I.rms); calib.sum += I.rms; calib.n++;
      if (performance.now() > calib.until) {
        const avg = calib.sum / Math.max(1, calib.n);
        S.set.gate = clamp(Math.max(avg * 3, calib.max * 1.5), 0.002, 0.03); save();
        $('#sGate').value = Math.round(S.set.gate * 1000); $('#sGateV').textContent = Math.round(S.set.gate * 1000);
        $('#sGateMark').style.left = lvlPct(S.set.gate) + '%';
        toast(calib.max < 0.0003 ? 'Mikrofon posílá úplné ticho – vyber jiný vstup.' : calib.max > 0.03 ? 'Kolem je hluk – zkus to v tichu.' : 'Hotovo. Teď zahraj – pruh má přeskočit čárku.');
        calib = null;
      }
    }
    l.style.width = lvlPct(I.rms) + '%';
    l.style.background = I.rms > S.set.gate ? 'var(--ok)' : 'var(--mute)';
    $('#sHeard').textContent = I.midi != null ? 'Slyším ' + noteName(Math.round(I.midi)) : I.rms > S.set.gate ? 'Slyším zvuk' : 'Ticho';
  }

  /* ================= přidání písně podle názvu ================= */
  const norm = window.SOnline.norm;
  const ADD = { q: '', local: [], hits: null, err: '', busy: false, sel: -1, vars: null, vbusy: '', verr: '' };
  let addTok = 0;
  const addRender = () => { const el = $('#addRes'); if (el) el.innerHTML = addHTML(); };
  function localSearch(q) {
    const toks = toksOf(q).filter(t => t.length > 1); if (!toks.length) return [];
    return DB.map(p => p.id).concat(ALL.filter(l => l.song).map(l => l.id), S.custom.map(l => l.id)).map(itemOf).filter(x => toks.every(t => x.k.includes(stem(t)) || norm(x.t + ' ' + x.c).includes(stem(t)))).sort((a, b) => a.d - b.d).slice(0, 5);
  }
  async function addSearch(q) {
    if (/^(hit|add)-/.test(PV.id || '')) stopPreview();
    q = q.trim(); const tok = ++addTok;
    Object.assign(ADD, { q, local: localSearch(q), hits: null, err: '', busy: !!q, sel: -1, vars: null, vbusy: '', verr: '' });
    addRender(); if (!q) return;
    try { const h = await SOnline.search(q); if (tok !== addTok) return; ADD.hits = h; }
    catch (e) { if (tok !== addTok) return; ADD.err = navigator.onLine ? 'Hledání na internetu teď neodpovídá. Zkus to za chvíli.' : 'Jsi offline. Hledat nové písně jde jen s internetem.'; }
    ADD.busy = false; addRender();
  }
  async function addPick(i) {
    if (ADD.sel === i) { if (/^add-/.test(PV.id || '')) stopPreview(); addTok++; ADD.sel = -1; addRender(); return; }
    stopPreview();
    const tok = ++addTok, h = ADD.hits[i];
    Object.assign(ADD, { sel: i, vars: [], bpm: 0, vbusy: 'Poslouchám ukázku a hledám akordy…', verr: '', busy: false }); addRender();
    const slow = setTimeout(() => { if (tok === addTok) { ADD.vbusy = 'Databáze akordů se probouzí, může to trvat až minutu…'; addRender(); } }, 8000);
    // 1. odhad z ukázky je hotový hned, 2. databáze akordů se mezitím dohledává
    let heard = [];
    const clip = (async () => {
      if (!h.preview) return;
      const c = await AU.analyzeClip(h.preview); h.bpm = c.bpm;
      const r = await SListen.chords(c); if (!r || !r.bars.length) return;
      h.bpm = r.bpm; heard = SOnline.fromClip(r.bars, h, ADD.bpm || clamp(r.bpm, 30, 220));
      if (tok !== addTok) return;
      setVars(heard); if (ADD.vbusy.startsWith('Poslouchám')) ADD.vbusy = 'Hledám ještě celou píseň v databázi akordů…'; addRender();
    })().catch(() => { /* bez ukázky zbývá databáze */ });
    let rows = [], err = '';
    try { rows = await SOnline.chordsFor(h, ADD.hits); } catch (e) { err = 'Databáze akordů teď neodpovídá.'; }
    await clip; clearTimeout(slow); if (tok !== addTok) return;
    const v = SOnline.variants(rows, h, ADD.bpm || h.bpm || 100), cover = v.length && rows[0].cover;
    heard = ADD.vars; // tempo mezitím mohl uživatel změnit
    setVars(cover ? heard.concat(v) : v.concat(heard));
    const est = heard.length ? ' Akordy jsem proto odhadl z ukázky: porovnej je s nahrávkou, občas se můžu splést.' : '';
    Object.assign(ADD, { vbusy: '', verr: err ? err + (est || ' Zkus to za chvíli.') : cover ? `Přesně tuhle nahrávku databáze nemá.${est} Našel jsem i stejnojmenné písně (${[...new Set(rows.map(r => r.cover))].join(', ')}), může ale jít o úplně jinou píseň.`
      : v.length ? '' : 'Tuhle nahrávku databáze akordů nemá.' + (est || ' Zkus jinou verzi v seznamu, nebo:') });
    addRender();
  }
  // varianty musí jít přehrát ještě před přidáním; každá má stálé číslo, aby ukázka hrála dál, i když přibudou další
  let varN = 0;
  function setVars(l) { ADD.vars = l; l.forEach(v => { if (v.vid == null) v.vid = varN++; }); regVars(); }
  function regVars() { ADD.vars.forEach(v => { TEMP['add-' + v.vid] = Object.assign({ id: 'add-' + v.vid, song: true }, v); }); }
  function addHTML() {
    if (!ADD.q) return '<p class="hint">Najdu píseň v knihovně i na internetu a pustím ti ukázky nahrávek. Vybereš tu svoji a já k ní nabídnu akordy, od nejjednodušších po původní. Funguje i pro moderní písně.</p>';
    let o = '';
    if (ADD.local.length) o += `<h3>Už máš v knihovně</h3>${ADD.local.map(x => anyRow(x.id)).join('')}`;
    if (ADD.busy) return o + '<p class="mute">Hledám na internetu…</p>';
    if (ADD.err) o += `<p class="hint">${esc(ADD.err)}</p>`;
    if (ADD.hits && ADD.hits.length) {
      o += `<h3>Pusť si ukázku a vyber píseň</h3>` + ADD.hits.map((h, i) => `<div class="hitrow${ADD.sel === i ? ' on' : ''}">${h.preview ? pvBtn('hit-' + i, h.title + ' – ' + h.artist, 'sm') : '<span class="nopv"></span>'}<button class="hit" data-hit="${i}" aria-expanded="${ADD.sel === i}">${h.art ? `<img src="${esc(h.art)}" alt="" loading="lazy">` : '<span class="noart"></span>'}<span><b>${esc(h.title)}</b><small>${esc(h.artist)}${h.year ? ' · ' + esc(h.year) : ''}${h.dur ? ' · ' + fmtTime(h.dur) : ''}</small></span><span class="go acc">${ADD.sel === i ? 'Zavřít' : 'Vybrat'}</span></button><i class="pvbar" data-pvbar="hit-${i}"></i></div>${ADD.sel === i ? varsHTML(h) : ''}`).join('');
    } else if (ADD.hits) o += `<p class="hint">Na internetu jsem „${esc(ADD.q)}“ nenašel. Zkus přidat interpreta, nebo si píseň <button class="chip" data-manual>zapiš ručně</button></p>`;
    return o;
  }
  function varsHTML(h) {
    const v = ADD.vars || [], db = v.some(x => x.online === 'chordonomicon');
    if (ADD.vbusy && !v.length) return `<div class="vars"><p class="mute">${esc(ADD.vbusy)}</p></div>`;
    return `<div class="vars">${v.map(x => `<div class="var">${pvBtn('add-' + x.vid, x.vname, 'sm')}<div><b>${esc(x.vname)}</b><span class="cs">${x.chs.slice(0, 9).map(c => esc(chordName(c))).join(' ')}${x.chs.length > 9 ? ' …' : ''}</span><small>${esc(x.vdesc)} · ≈ ${x.bpm} BPM</small></div><button class="btn primary" data-addvar="${x.vid}">+ Přidat</button><i class="pvbar" data-pvbar="add-${x.vid}"></i></div>`).join('')}
      ${ADD.vbusy ? `<p class="mute">${esc(ADD.vbusy)}</p>` : ''}
      ${v.length ? `<div class="inline"><label class="sel">Tempo <input type="number" id="addBpm" min="30" max="220" value="${v[0].bpm}" style="width:84px"> BPM</label><button class="btn ghost" data-tmul="0.5">½×</button><button class="btn ghost" data-tmul="2">2×</button><small class="mute">Pusť si ukázku. Když je proti nahrávce poloviční nebo dvojnásobná, oprav ji tady.</small></div>` : ''}
      ${ADD.verr ? `<p class="hint">${esc(ADD.verr)}</p>` : ''}
      <div class="inline">${S.set.apiKey && !ADD.vbusy ? `<button class="btn" data-ai>${v.length ? 'Další varianty od Claude AI' : 'Zapsat pomocí Claude AI'}</button>` : ''}<button class="btn ghost" data-gp>Nahrát Guitar Pro</button><button class="btn ghost" data-manual>Zapsat ručně</button></div>
      <p class="hint">${db ? `Akordy a stavba písně jsou z komunitní databáze Chordonomicon, tempo${h.bpm ? ' je odhad z nahrávky' : ' se nepodařilo odhadnout'}. ` : ''}${v.length ? 'Akordy i tempo pak můžeš upravit tužkou.' : ''}${S.set.apiKey ? '' : ' S klíčem Claude AI (Nastavení) umí aplikace zapsat i písně, které v databázi nejsou.'}</p></div>`;
  }
  function setAddBpm(b) { if (!(b >= 30 && b <= 220)) { toast('Tempo musí být mezi 30 a 220 BPM.'); return; } stopPreview(); ADD.bpm = Math.round(b); ADD.vars.forEach(v => { v.bpm = ADD.bpm; }); regVars(); addRender(); }
  document.addEventListener('change', e => { if (e.target.id === 'addBpm') setAddBpm(+e.target.value); });
  function addVariant(i) {
    const v = ADD.vars.find(x => x.vid === i), h = ADD.hits[ADD.sel], id = 'c' + Date.now();
    const obj = { id, title: v.title, composer: v.composer, kind: v.kind, bpm: clamp(v.bpm, 30, 220), sig: v.sig || 4, seq: v.seq, capo: v.capo || 0, level: v.level || 2, song: true, custom: true, ta: 1,
      tip: v.tip || `${v.vname}.${v.capo ? ` Dej kapodastr na ${v.capo}. pražec.` : ''} Akordy: ${v.chs.map(chordName).join(', ')}.` };
    if (v.marks && v.marks.length) S.secs[id] = v.marks.slice(0, 10);
    S.custom.push(obj); save(); stopPreview(); DBF.cat = 'mine';
    render(); addedModal(id, h.title);
  }
  function addedModal(id, title, extra = '') {
    openModal(`<div class="head"><h2>Přidáno</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div><p><b>${esc(title)}</b> najdeš v záložce Moje písně.</p>
      <div class="acts"><button class="btn primary" data-play="${id}">${PLAY_I}Hrát</button>${extra}<button class="btn" data-tag="${id}">Zařadit do kategorie</button><button class="btn ghost" data-close>Zavřít</button></div>`);
  }

  // z exportu ze STRINGRR doplní jen vlastní skladby a jejich kategorie, postup nechá být
  async function addSongs(o) {
    const miss = [], src = new Set(S.custom.map(l => l.src).filter(Boolean)), seqs = o.seqs || {};
    const add = (Array.isArray(o.custom) ? o.custom : []).filter(l => l && l.id && l.title && !customOf(l.id) && !(l.src && src.has(l.src)) && (!l.ext || okSeq(seqs[l.id])));
    // skladby, které tu jsou, ale chybí jim noty, oprav
    const have = new Set(await SEQS.keys().catch(() => []));
    S.custom.forEach(l => { if (!l.ext || l.seq || have.has(l.id)) return; const s = (o.custom || []).find(x => x && okSeq(seqs[x.id]) && (x.id === l.id || (x.src && x.src === l.src))); if (s) miss.push([l.id, seqs[s.id]]); });
    if (miss.length) {
      try { await SEQS.put(miss); miss.forEach(([id, x]) => attach(customOf(id), x)); } catch (e) { const m = new Map(miss); S.custom = S.custom.map(l => (m.has(l.id) ? inline(l, m.get(l.id)) : l)); save(); }
      if (!add.length) { closeModal(); render(); toast(`Opraveno: ${sklad(miss.length)}`); return; }
    }
    if (!add.length) { toast('Žádné nové skladby v souboru nejsou.'); return; }
    const ext = add.filter(l => l.ext).map(l => [l.id, seqs[l.id]]);
    if (ext.length) try { await SEQS.put(ext); } catch (e) { add.forEach((l, i) => { if (l.ext) add[i] = inline(l, seqs[l.id]); }); }
    const cats = S.cats.slice(), map = {};
    (o.cats || []).forEach(c => { const e = S.cats.find(x => x.id === c.id || norm(x.name) === norm(c.name)); map[c.id] = e ? e.id : c.id; if (!e && add.some(l => ((o.catOf || {})[l.id] || []).includes(c.id))) S.cats.push(c); });
    add.forEach(l => { S.custom.push(l); if ((o.secs || {})[l.id]) S.secs[l.id] = o.secs[l.id]; const c = ((o.catOf || {})[l.id] || []).map(x => map[x]).filter(Boolean); if (c.length) S.catOf[l.id] = c; });
    if (!save()) { S.cats = cats; dropSongs(add.map(l => l.id)); toast('Úložiště je plné. Nic se nezměnilo.'); return; }
    closeModal(); render(); toast(`Přidáno: ${sklad(add.length)}`);
  }

  /* ---------- soubor Guitar Pro (js/gp.js) ---------- */
  const GP = { file: null, pre: null, title: '', artist: '', vars: [] };
  const gpIn = Object.assign(document.createElement('input'), { type: 'file', multiple: true, hidden: true }); // bez „accept“: iPhone by neznámé přípony nedovolil vybrat
  gpIn.id = 'gpFile'; gpIn.setAttribute('aria-label', 'Soubor Guitar Pro'); document.body.appendChild(gpIn);
  gpIn.onchange = () => { const l = [...gpIn.files]; gpIn.value = ''; if (l.length > 1) bulkAsk(l); else if (l[0]) gpLoad(l[0]); };
  const gpHead = '<div class="head"><h2>Nahrát Guitar Pro</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>';
  async function gpLoad(f) {
    stopPreview();
    openModal(gpHead + `<p class="mute" id="gpWait">Čtu soubor ${esc(f.name)}…</p>`);
    const here = () => !!$('#gpWait'); // okno mezitím mohl uživatel zavřít
    if (/\.(json|txt)$/i.test(f.name) || (await f.slice(0, 1).text().catch(() => '')) === '{') { // export ze STRINGRR vybraný tady místo v Nastavení
      try { const o = JSON.parse(await f.text()); if (!o || !o.stars) throw new Error(); await addSongs(o); if (here()) closeModal(); }
      catch (e) { if (here()) openModal(gpHead + '<p>Tenhle soubor není export ze STRINGRR ani Guitar Pro, nebo se nepřenesl celý. Zkus ho do telefonu poslat znovu.</p><div class="acts"><button class="btn primary" data-gpagain>Vybrat jiný soubor</button></div>'); }
      return;
    }
    try {
      const song = await gpRead(f), vars = SGP.variants(song);
      if (!here()) return;
      if (!vars.length) throw Object.assign(new Error('empty'), { code: 'empty' });
      const nm = gpNames(song, f);
      Object.assign(GP, { title: (GP.pre && GP.pre.title) || nm.title, artist: (GP.pre && GP.pre.artist) || nm.artist, src: song.src, vars });
      gpModal();
    } catch (e) {
      if (!here()) return;
      openModal(gpHead + `<p>${gpMsg(e)}</p><div class="acts"><button class="btn primary" data-gpagain>Vybrat jiný soubor</button></div>`);
    }
  }
  const gpMsg = e => ({ midi: 'Tohle je soubor MIDI a ten zatím neumím. Vyber soubor Guitar Pro.', empty: 'V souboru nejsou žádné tóny, které by šly zahrát na kytaru nebo klávesy.', big: 'Soubor je moc velký na to, aby to byla tabulatura.', lib: 'Čtečku souborů se nepodařilo načíst. Napoprvé je potřeba internet.' }[e.code || e.message] || 'Tenhle soubor neumím přečíst. Fungují soubory Guitar Pro: .gp, .gpx, .gp5, .gp4 a .gp3.');
  async function gpRead(f, known) {
    if (f.size > 25e6) throw Object.assign(new Error('big'), { code: 'big' });
    const b = new Uint8Array(await f.arrayBuffer());
    let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
    const src = (h >>> 0).toString(36) + '-' + b.length; // otisk obsahu: stejný soubor se podruhé nepřidá
    if (known && known.has(src)) return { src, dup: 1 };
    return Object.assign(await SGP.read(b), { src });
  }
  // název a interpret: ze souboru, jinak z jeho jména („Interpret - Název“); údaje v souborech bývají zapsané všelijak
  function gpNames(song, f) {
    const tidy = x => String(x || '').replace(/\s+/g, ' ').trim(), dash = /\s+[-–—]+\s+|\s*--+\s*/;
    let title = tidy(song.title), artist = tidy(song.artist).replace(/\s*\(\d{4}\s*[-–]\s*\d{4}\)$/, '').replace(/^(.+?)(?:,\s*the|\s*\(the\))$/i, 'The $1');
    const base = tidy(f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ')), cut = base.match(/^(.+?)(?:\s+[-–—]\s+|-)(.+)$/);
    const cap = x => x.replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    const fa = cut ? cap(cut[1].replace(/^(.+) the$/i, 'The $1')) : '', key = x => norm(x).split(' ').filter(w => w !== 'the').sort().join(' ');
    if (!title) title = cut ? cap(cut[2]) : base;
    const p = title.split(dash).map(tidy).filter(Boolean);
    if (p.length === 2) { // „Název -- Interpret“ i „Interpret - Název“
      const k = artist || fa, i = k ? p.findIndex(x => key(x) === key(k)) : -1;
      if (i >= 0) { if (!artist) artist = p[i]; title = p[1 - i]; }
    }
    if (!artist) artist = fa;
    if (title.length > 3 && title === title.toUpperCase()) title = cap(title.toLowerCase());
    return { title: title.slice(0, 120), artist: artist.slice(0, 120) };
  }
  // uloží převedené skladby: zápis do IndexedDB, zbytek do S.custom; vrátí id, nebo null, když se nevejdou
  let gpN = 0;
  async function gpStore(items) {
    const ls = items.map(({ v, title, artist, src }) => {
      const { kind, bpm, sig, off, capo, level, tip } = v;
      return attach(Object.assign({ id: 'c' + Date.now() + 'x' + (gpN++).toString(36), title, composer: artist, kind, bpm, sig, off, capo, level, tip, src, sec: Math.round(lessonSec(v)), poly: v.seq.includes('+'), ext: 1, song: true, custom: true, gp: 1 }, v.tune ? { tune: v.tune } : null), { seq: v.seq, bt: v.bt });
    });
    let own = ls;
    try { await SEQS.put(ls.map(l => [l.id, { seq: l.seq, bt: l.bt }])); }
    catch (e) { own = ls.map(l => inline(l, l)); } // bez IndexedDB: všechno k postupu, dokud je místo
    own.forEach((l, i) => { S.custom.push(l); if (items[i].v.marks.length) S.secs[l.id] = items[i].v.marks; });
    if (!save()) { dropSongs(own.map(l => l.id)); return null; }
    return own.map(l => l.id);
  }
  function gpModal() {
    GP.vars.forEach((v, i) => { TEMP['gp-' + i] = Object.assign({ id: 'gp-' + i, song: true, title: GP.title, composer: GP.artist }, v); });
    openModal(gpHead + `
      <label class="field">Název<input type="text" id="gpT" maxlength="120" value="${esc(GP.title)}"></label>
      <label class="field">Interpret nebo autor<input type="text" id="gpA" maxlength="120" value="${esc(GP.artist)}"></label>
      <h3>Co chceš hrát?</h3>
      <div class="found">${GP.vars.map((v, i) => `<div class="var">${pvBtn('gp-' + i, v.vname, 'sm')}<div><b>${esc(v.vname)}</b><small>${esc(v.vdesc)}</small><span class="meta">${lvDots(v.level)} · ${v.bpm} BPM · ${v.bt.length - 1} taktů · ${fmtTime(lessonSec(v))}</span></div>${v.done ? '<span class="acc">Přidáno</span>' : `<button class="btn primary" data-gpadd="${i}">+ Přidat</button>`}<i class="pvbar" data-pvbar="gp-${i}"></i></div>`).join('')}</div>
      <p class="hint">Přírazy, bendy a tlumené údery tabulatura neukazuje. Obtížnost (jen melodie, hlavní basy, celá úprava) změníš v přehrávači.</p>`);
    $('#gpT').oninput = e => { GP.title = e.target.value; }; $('#gpA').oninput = e => { GP.artist = e.target.value; };
  }
  async function gpAdd(i) {
    const v = GP.vars[i]; if (v.busy || v.done) return; v.busy = true;
    const title = GP.title.trim() || 'Bez názvu', many = S.custom.some(x => x.gp && x.title === title), full = many ? `${title} (${v.vname})` : title;
    const ids = await gpStore([{ v, title: full, artist: GP.artist.trim(), src: GP.src }]); v.busy = false;
    if (!ids) { toast('Úložiště v prohlížeči je plné. Smaž nějakou starší vlastní píseň a zkus to znovu.'); return; }
    v.done = true; stopPreview(); DBF.cat = 'mine'; if (view === 'songs') render();
    addedModal(ids[0], full, GP.vars.length > 1 ? '<button class="btn" data-gpback>Přidat další stopu</button>' : '');
  }

  /* ---------- hromadně: celá složka nebo víc souborů Guitar Pro ---------- */
  const DIR_OK = 'webkitdirectory' in document.createElement('input') && !matchMedia('(pointer: coarse)').matches; // telefon složku vybrat neumí, umí víc souborů
  const dirIn = Object.assign(document.createElement('input'), { type: 'file', hidden: true, id: 'gpDir' });
  dirIn.webkitdirectory = true; dirIn.setAttribute('aria-label', 'Složka se soubory Guitar Pro'); document.body.appendChild(dirIn);
  dirIn.onchange = () => { const l = [...dirIn.files]; dirIn.value = ''; bulkAsk(l); };
  const BULK = { files: [], mode: 'best' };
  const sklad = n => `${n} ${n === 1 ? 'skladbu' : n > 1 && n < 5 ? 'skladby' : 'skladeb'}`, soubor = n => `${n} ${n === 1 ? 'soubor' : n > 1 && n < 5 ? 'soubory' : 'souborů'}`;
  const bulkHead = t => `<div class="head"><h2>${t}</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>`;
  function bulkAsk(all) {
    stopPreview();
    const files = all.filter(f => /\.(gp|gpx|gp[3-8])$/i.test(f.name) && !f.name.startsWith('.')).sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'cs'));
    if (!files.length) { openModal(bulkHead('Přidat složku') + `<p>${all.length ? 'Ve výběru není žádný soubor Guitar Pro (.gp, .gpx, .gp5, .gp4, .gp3).' : 'Složka je prázdná.'}</p><div class="acts">${DIR_OK ? '<button class="btn primary" data-gpdir>Vybrat jinou složku</button>' : ''}<button class="btn ghost" data-close>Zavřít</button></div>`); return; }
    BULK.files = files; const dir = (files[0].webkitRelativePath || '').split('/')[0] || '', rest = all.length - files.length;
    openModal(bulkHead(`Přidat ${sklad(files.length)}`) + `
      <p class="mute">${dir ? `Složka „${esc(dir)}“${files.some(f => f.webkitRelativePath.split('/').length > 2) ? ' i s podsložkami' : ''}.` : `Vybráno: ${soubor(files.length)}.`}${rest ? ` Ostatní soubory přeskočím (${rest}).` : ''}</p>
      <fieldset class="pick"><legend>Co z každého souboru vzít</legend>
        <label class="check"><input type="radio" name="bmode" value="best" ${BULK.mode === 'best' ? 'checked' : ''}><span>Melodie a basy<small class="mute">Když v souboru nejsou zvlášť, vezmu nejvhodnější stopu.</small></span></label>
        <label class="check"><input type="radio" name="bmode" value="guitar" ${BULK.mode === 'guitar' ? 'checked' : ''}><span>Hlavní kytara<small class="mute">Struny a pražce přesně podle souboru.</small></span></label></fieldset>
      <label class="field">Kategorie (nepovinné)<input type="text" id="bCat" maxlength="40" value="${esc(dir)}" placeholder="Jen do Moje písně"></label>
      <div class="acts"><button class="btn primary" id="bGo">Přidat</button><button class="btn ghost" data-close>Zrušit</button></div>`);
    sheet.querySelectorAll('[name="bmode"]').forEach(r => { r.onchange = () => { BULK.mode = r.value; }; });
    $('#bGo').onclick = () => bulkRun(BULK.files, BULK.mode, $('#bCat').value.trim());
    $('#bGo').focus();
  }
  const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); // na rozdíl od setTimeout jede i na pozadí
  async function bulkRun(files, mode, catName) {
    openModal(bulkHead('Přidávám skladby') + `<p id="bNow" class="ell">Připravuju čtečku…</p><progress id="bBar" max="${files.length}" value="0" aria-label="Průběh"></progress><p class="mute" id="bCnt" aria-live="off">0 z ${files.length}</p><div class="acts"><button class="btn" data-close>Zastavit</button></div>`);
    const bar = $('#bBar'), here = () => bar.isConnected; // zavřené okno = zastavit; co je přidané, zůstane
    try { await SGP.lib(); } catch (e) { if (here()) openModal(bulkHead('Přidat složku') + `<p>${gpMsg({ code: 'lib' })}</p><div class="acts"><button class="btn primary" id="bRe">Zkusit znovu</button></div>`), $('#bRe').onclick = () => bulkRun(files, mode, catName); return; }
    const known = new Set(S.custom.map(l => l.src).filter(Boolean)), names = new Set(S.custom.map(l => norm(l.title + ' ' + l.composer)));
    const added = [], bad = [], dup = []; let wait = [], full = false, i = 0;
    let cat = catName && S.cats.find(c => norm(c.name) === norm(catName));
    const flush = async () => {
      if (!wait.length) return true;
      const ids = await gpStore(wait); if (!ids) { full = true; return false; }
      wait = []; added.push(...ids);
      if (catName) { if (!cat) cat = newCat(catName); ids.forEach(id => { S.catOf[id] = [cat.id]; }); save(); }
      return true;
    };
    for (; i < files.length && here(); i++) {
      const f = files[i];
      $('#bNow').textContent = f.name; bar.value = i; $('#bCnt').textContent = `${i} z ${files.length}`;
      await breathe();
      try {
        const song = await gpRead(f, known); if (song.dup) { dup.push(f.name); continue; }
        const v = SGP.pick(song, mode); if (!v) throw Object.assign(new Error('empty'), { code: 'empty' });
        const nm = gpNames(song, f); let title = nm.title, k = 2;
        while (names.has(norm(title + ' ' + nm.artist))) title = `${nm.title} (${k++})`; // jiná verze stejné písně
        names.add(norm(title + ' ' + nm.artist)); known.add(song.src);
        wait.push({ v, title, artist: nm.artist, src: song.src });
      } catch (e) { bad.push([f.name, { midi: 'je to MIDI', empty: 'žádné tóny pro kytaru ani klávesy', big: 'moc velký' }[e.code] || 'nejde přečíst']); }
      if (wait.length >= 25 && !(await flush())) break;
    }
    if (!full) await flush();
    const open = here(), stop = i < files.length && !full;
    if (added.length) { DBF.cat = cat ? 'u:' + cat.id : 'mine'; DBF.q = ''; DBF.n = 40; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* */ }); if (view === 'songs' && !P) render(); }
    if (!open) { if (added.length || stop) toast(`Zastaveno. Přidáno: ${sklad(added.length)}.`); return; }
    const list = (t, l) => (l.length ? `<details class="blist"><summary>${t} (${l.length})</summary><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></details>` : '');
    openModal(bulkHead(added.length ? 'Hotovo' : 'Nic nového') + `
      <p>${added.length ? `Přidáno <b>${sklad(added.length)}</b>. Najdeš je v ${cat ? `kategorii „${esc(cat.name)}“ i v ` : ''}Moje písně.` : dup.length ? 'Všechny čitelné skladby už v aplikaci máš.' : 'Nepodařilo se přidat žádnou skladbu.'}</p>
      ${full ? '<p>Úložiště v prohlížeči je plné, zbytek se nevešel. Smaž nějaké starší písně a spusť složku znovu, už přidané skladby se přeskočí.</p>' : ''}
      ${list('Už v aplikaci jsou', dup.map(esc))}${list('Nepodařilo se přidat', bad.map(([n, w]) => `${esc(n)}: ${w}`))}
      ${added.length ? '<p class="hint">Do telefonu je dostaneš přes Nastavení → Exportovat a v telefonu Importovat → Přidat jen skladby.</p>' : ''}
      <div class="acts"><button class="btn primary" data-close>Zavřít</button></div>`);
  }
  document.addEventListener('click', e => {
    const c = s => e.target.closest(s); let b;
    if ((b = c('[data-gp]'))) { const h = b.closest('.vars') && ADD.hits && ADD.hits[ADD.sel]; GP.pre = h ? { title: h.title, artist: h.artist } : null; gpIn.click(); }
    else if (c('[data-gpdir]')) dirIn.click();
    else if (c('[data-gpagain]')) gpIn.click();
    else if (c('[data-gpback]')) gpModal();
    else if ((b = c('[data-gpadd]'))) gpAdd(+b.dataset.gpadd);
  });
  document.addEventListener('click', e => {
    const c = s => e.target.closest(s); let b;
    if ((b = c('[data-hit]'))) addPick(+b.dataset.hit);
    else if ((b = c('[data-tmul]'))) setAddBpm(ADD.vars[0].bpm * b.dataset.tmul);
    else if ((b = c('[data-addvar]'))) addVariant(+b.dataset.addvar);
    else if (c('[data-ai]')) addAI();
    else if (c('[data-manual]')) { const h = ADD.hits && ADD.hits[ADD.sel]; editor(null, h ? { title: h.title, composer: h.artist, bpm: h.bpm || 90 } : { title: ADD.q }); }
  });

  /* ---------- Claude AI (volitelné, s vlastním klíčem) ---------- */
  let sdkP = null;
  const loadSDK = () => (sdkP = sdkP || import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk/+esm').then(m => m.default || m.Anthropic).catch(e => { sdkP = null; throw e; }));
  const SONG_SCHEMA = {
    type: 'object', additionalProperties: false, required: ['reply', 'variants'],
    properties: {
      reply: { type: 'string' },
      variants: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'desc', 'kind', 'bpm', 'sig', 'capo', 'level', 'sections', 'tip'],
        properties: { name: { type: 'string' }, desc: { type: 'string' }, kind: { type: 'string', enum: ['notes', 'chords'] }, bpm: { type: 'integer' }, sig: { type: 'integer', enum: [2, 3, 4, 6] }, capo: { type: 'integer' }, level: { type: 'integer', enum: [1, 2, 3, 4, 5] }, tip: { type: 'string' },
          sections: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'seq'], properties: { name: { type: 'string' }, seq: { type: 'string' } } } } } } },
    },
  };
  const SYSTEM = `Jsi učitel kytary a klavíru v aplikaci STRINGRR. Uživatel si chce přidat konkrétní píseň. Připrav 2 až 3 varianty od nejlehčí po původní. Texty piš česky a krátce.
Písně chráněné autorským právem: jen akordy a stavba písně (kind "chords"), nikdy melodie ani text. Volná díla (klasika, lidové písně): i melodie s basem (kind "notes").
Skladbu rozděl do "sections" (Předehra, Sloka, Refrén…) v pořadí, jak jdou v písni; každá sekce má celé takty.
Zápis akordů v "seq": Am:4 = jeden akord na 4 doby, G:2 D:2 = dva akordy v taktu. Používej mezinárodní názvy (B = české h, Bb = české b) a typy: dur, m, 7, m7, maj7, sus2, sus4, 7sus4, add9, 5, dim. Rytmus úderů doplní aplikace.
Zápis tónů v "seq": C4 D#4 Bb3 s oktávou, délka v dobách za dvojtečkou (E4:2, D4:.5, bez dvojtečky 1 doba), pauza r:1, rozsah E2 až C5. Když má skladba bas, zapiš ho: tóny hrané najednou spoj +, polohou struna/pražec (1 = tenká e, 6 = tlustá E), např. 1/0:.5+5/3:1.
"capo" = pražec kapodastru (0 = bez), akordy pak piš jako hmaty s kapodastrem. "bpm" = originální tempo nahrávky. "level" = obtížnost 1 až 5.
Když si akordy písně nevybavuješ spolehlivě, vrať prázdné "variants" a v "reply" to řekni.`;
  async function askClaude(title, artist) {
    const Anthropic = await loadSDK();
    const client = new Anthropic({ apiKey: S.set.apiKey, dangerouslyAllowBrowser: true });
    const messages = [{ role: 'user', content: `Píseň: ${title}${artist ? '\nInterpret: ' + artist : ''}` }];
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await client.beta.messages.create({
        model: 'claude-opus-5-5', max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SONG_SCHEMA } },
        system: SYSTEM, messages,
      });
      if (res.stop_reason === 'refusal') return { reply: 'Tohle bohužel zapsat nemůžu. Zkus jinou píseň.', variants: [] };
      const tb = res.content.filter(b => b.type === 'text').pop();
      if (!tb || res.stop_reason !== 'end_turn') throw new Error('neúplná odpověď');
      const out = JSON.parse(tb.text), bad = [], good = [];
      for (const v of out.variants) {
        const sig = v.sig, marks = []; let beats = 0; const errs = [], chs = new Set();
        for (const s of v.sections) {
          const ev = D.build({ kind: v.kind, seq: s.seq }); errs.push(...ev.errors);
          ev.forEach(e => { if (e.chord) chs.add(e.chord); });
          if (ev.length) { const a = Math.floor(beats / sig) + 1; beats += ev.len; marks.push({ name: s.name, a, b: Math.max(a, Math.ceil(beats / sig - 1e-6)) }); }
        }
        if (errs.length || !marks.length) { bad.push(`${v.name}: ${errs.slice(0, 5).join(', ') || 'prázdný zápis'}`); continue; }
        const uniq = marks.filter((m, i) => marks.findIndex(x => x.name === m.name) === i);
        good.push({ title, composer: artist, kind: v.kind, bpm: v.bpm, sig, capo: clamp(v.capo, 0, 9), level: v.level, tip: v.tip, seq: v.sections.map(s => s.seq).join(' '), chs: [...chs], marks: uniq, vname: 'Claude AI: ' + v.name, vdesc: v.desc });
      }
      if (!bad.length || good.length || attempt === 1) return { reply: out.reply, variants: good };
      messages.push({ role: 'assistant', content: res.content }, { role: 'user', content: 'Tyhle zápisy aplikace nepřečetla, oprav je a vrať celou odpověď znovu: ' + bad.join('; ') });
    }
  }
  async function addAI() {
    const h = ADD.hits[ADD.sel], tok = ++addTok, prev = ADD.vars || [];
    ADD.vbusy = 'Claude zapisuje varianty, chvíli to potrvá…'; addRender();
    let verr = '';
    try { const r = await askClaude(h.title, h.artist); if (tok !== addTok) return; ADD.vars = prev.concat(r.variants); if (!r.variants.length) verr = r.reply || 'Claude píseň zapsat neuměl.'; }
    catch (e) {
      if (tok !== addTok) return; const st = e && e.status; ADD.vars = prev;
      verr = st === 401 ? 'Klíč Claude AI nefunguje, zkontroluj ho v Nastavení.' : st === 429 ? 'Moc požadavků najednou, zkus to za chvíli.' : 'Nepovedlo se spojit s Claude AI (' + ((e && e.message) || 'chyba') + ').';
    }
    ADD.vbusy = ''; ADD.verr = verr; setVars(ADD.vars); addRender();
  }

  /* ================= motiv a plátno ================= */
  const THEMES = { dark: 'Tmavý', cyber: 'Cyberpunk', minimal: 'Minimal' };
  let TH = {};
  function applyTheme() {
    const t = THEMES[S.set.theme] ? S.set.theme : 'dark';
    document.documentElement.dataset.theme = t;
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue('--' + n).trim();
    TH = { ink: v('ink'), mute: v('mute'), line: v('line'), bg: v('bg'), panel: v('panel'), panel2: v('panel2'), acc: v('acc'), accInk: v('acc-ink'), ok: v('ok'), bad: v('bad'), star: v('star'), stage: v('stage'), note: v('note-ink'), fo: v('fo'), f: [0, 1, 2, 3, 4].map(i => v('f' + i)), font: v('font') + ', system-ui, sans-serif', cyber: t === 'cyber' };
    $('meta[name=theme-color]').content = TH.bg;
  }
  applyTheme();
  const fCol = (g, inst) => (g ? TH.f[SArr.FING[inst][g][1]] : TH.fo);

  /* ================= klávesy: MIDI a klávesy na obrazovce ================= */
  const K = { down: new Map(), log: [], midi: null, touch: 0 };
  function keyOn(m, touch) {
    const t = performance.now();
    K.down.set(m, t); K.log.push({ m, t, used: false }); if (K.log.length > 60) K.log.shift();
    if (touch) { K.touch = t; AU.tone(m, { inst: 'piano', gain: 0.5 }); }
  }
  const keyOff = m => K.down.delete(m);
  async function initMidi() {
    if (!navigator.requestMIDIAccess) { toast('Tenhle prohlížeč MIDI nepodporuje (Safari na iPhonu ho nemá). Použij mikrofon.'); return false; }
    try {
      K.midi = K.midi || await navigator.requestMIDIAccess();
      const bind = () => K.midi.inputs.forEach(i => { i.onmidimessage = e => { const [st, m, v] = e.data, c = st & 0xf0; if (c === 0x90 && v) keyOn(m); else if (c === 0x80 || c === 0x90) keyOff(m); }; });
      bind(); K.midi.onstatechange = bind;
      S.set.midi = true; save();
      const n = [...K.midi.inputs.values()].map(i => i.name);
      toast(n.length ? 'Připojeno: ' + n.join(', ') : 'MIDI je zapnuté, ale žádné klávesy nevidím. Připoj je kabelem.');
      return n.length > 0;
    } catch (e) { toast('Přístup k MIDI je zakázaný. Povol ho v prohlížeči.'); return false; }
  }
  const midiReady = () => !!(K.midi && K.midi.inputs.size);
  function keysMatch(e) {
    const got = [];
    for (const q of e.parts || [e]) {
      const k = K.log.find(l => !l.used && !got.includes(l) && l.t >= e.openAt - 150 && (l.m === q.m || (!S.set.strict && (l.m - q.m) % 12 === 0)));
      if (!k) return 0; got.push(k);
    }
    got.forEach(k => { k.used = true; });
    return Math.max(...got.map(k => k.t));
  }

  /* ================= přehrávač ================= */
  const player = $('#player'), cv = $('#hw'), g = cv.getContext('2d'), tl = $('#tl'), tg = tl.getContext('2d');
  let CW = 0, CH = 0, TW = 0, THh = 0, P = null, wake = null;
  function sizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const fit = (c, x) => { const r = c.getBoundingClientRect(); c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr)); x.setTransform(dpr, 0, 0, dpr, 0, 0); return r; };
    let r = fit(cv, g); CW = r.width; CH = r.height; r = fit(tl, tg); TW = r.width; THh = r.height;
  }
  const cvObs = new ResizeObserver(sizeCanvas); cvObs.observe(cv); cvObs.observe(tl);
  const lockOn = async () => { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; } };
  const lockOff = () => { try { if (wake) wake.release(); } catch (e) { /* */ } wake = null; };

  // panel s hmatem jde schovat zvlášť pro kytaru a klávesy (u kláves je nápověda přímo na klaviatuře)
  const asideKey = () => (P.o.inst === 'piano' ? 'asidePiano' : 'asideGuitar');
  function toggleAside() { if (!P) return; S.set[asideKey()] = !S.set[asideKey()]; save(); P.asideKey = ''; syncCtrl(); }
  function setChip(id, on) { $(id).setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function setSpeed(v) { S.set.speed = clamp(+(+v).toFixed(3), 0.1, 2); save(); syncCtrl(); }
  function syncCtrl() {
    setChip('#pWait', S.set.wait); setChip('#pMetro', S.set.metro); setChip('#pDemo', P && P.demo); setChip('#pLoop', S.set.loop);
    if (P) { const on = S.set[asideKey()]; setChip('#pView', on); $('#pAside').hidden = !on; }
    const sp = S.set.speed, set = (id, v) => { const el = $(id); if (document.activeElement !== el || el.type === 'range') el.value = v; };
    set('#pSpeed', Math.round(sp * 100)); set('#pPct', Math.round(sp * 100)); if (P) set('#pBpm', Math.round(P.L.bpm * sp));
    if (P) {
      $('#pSec').textContent = P.sel ? `Takty ${P.bars[P.sel[0]].n}–${P.bars[P.sel[1]].n}` : 'Úsek'; setChip('#pSec', !!P.sel);
      $('#pSet').textContent = P.hasLv ? lvlName(P.o, P.L.kind, true) : 'Nástroj'; $('#pSet').hidden = !P.hasLv && !!P.L.inst;
    }
    $('#pPlay').innerHTML = P && P.playing ? PAUSE_I : PLAY_I;
  }

  const LVLS = {
    guitar: { notes: [['Jen melodie', 'Hraješ jednotlivé tóny bez basů.'], ['Melodie a hlavní basy', 'Basy jen na těžké doby.'], ['Celá úprava', 'Melodie se všemi basy a akordy.']],
      chords: [['Jen změny akordů', 'Jeden úder na začátku taktu.'], ['Čtvrťové údery', 'Pravidelně dolů, s důrazy.'], ['Celý rytmus', 'Údery dolů i nahoru s důrazy podle zvoleného rytmu.']] },
    piano: { notes: [['Jen pravá ruka', 'Melodie po jednom tónu.'], ['Pravá a jednoduchá levá', 'Basy jen na těžké doby.'], ['Obě ruce', 'Celá úprava.']],
      chords: [['Jen akordy', 'Pravá ruka, jeden akord na takt.'], ['Akordy s basem', 'Pravá ve čtvrtích, levá základní tón.'], ['Celý rytmus', 'Pravá v rytmu, levá bas a kvinta.']] },
  };
  const lvlName = (o, kind, short) => { const n = LVLS[o.inst][kind === 'chords' ? 'chords' : 'notes'][o.lvl - 1][0]; return short && n.length > 22 ? n.slice(0, 21) + '…' : n; };

  let opening = 0;
  // keep: { sel: [první, poslední takt] podle čísel taktů, loop }
  async function openLesson(id, keep = {}) {
    stopPreview();
    const L = findLesson(id); if (!L) return;
    const tok = ++opening;
    let ev;
    try { ev = await lessonEvents(L); } catch (e) { toast(e.code === 'noseq' ? 'Téhle skladbě chybí noty. V Nastavení → Importovat vyber soubor znovu a dej Přidat jen skladby.' : 'Skladbu se nepodařilo načíst' + (navigator.onLine ? '.' : ' – jsi offline a tahle skladba ještě není uložená.')); return; }
    if (tok !== opening) return;
    if (!ev.length) { toast('Lekce je prázdná.'); return; }
    closeModal(); pushHist(L); if (P) flushPractice();
    const end = Math.max(...ev.map(e => e.t + e.d));
    let bars = barLines(L, end); // poslední prvek = konec posledního taktu
    if (!L.db) { let n = bars.findIndex(b => b.t >= end - 0.01); if (n < 1) n = bars.length - 1; bars = bars.slice(0, n + 1); }
    P = { L, ev, act: ev, o: ev.o, hasLv: ev.hasLv, sel: null, from: 0, to: end, round: 0, hasGroups: ev.some(e => e.kind === 'g'), hasLabs: ev.some(e => e.lab), chords: L.kind === 'chords', end, bars, demo: false, practice: 0, fx: [], parts: [], missB: {}, dens: [] };
    P.nb = bars.length - 1;
    ev.forEach(e => { e.bar = barAt(e.t); P.dens[e.bar] = (P.dens[e.bar] || 0) + (e.parts ? e.parts.length : 1); });
    P.densMax = Math.max(1, ...P.dens.filter(Boolean));
    if (P.o.inst === 'piano') {
      const ms = ev.flatMap(e => (e.parts || [e]).map(q => q.m)); let lo = Math.min(...ms), hi = Math.max(...ms);
      while (hi - lo < 23) { lo--; hi++; } while (SArr.isBlack(lo) || lo % 12 === 5) lo--; while (SArr.isBlack(hi)) hi++; P.kr = [lo, hi];
    }
    $('#pTitle').textContent = L.title;
    $('#pSub').textContent = (L.db ? `${L.db.c} · ${LVL[L.db.lv]}` : L.course ? L.course.title : L.composer || kindLabel(L)) + ` · ${L.bpm} BPM` + (L.capo && P.o.inst === 'guitar' ? ` · kapodastr na ${L.capo}. pražci` : '');
    $('#pKey').innerHTML = keyLegend(P.o.inst);
    if (keep.sel) { const a = bars.findIndex(b => b.n === keep.sel[0]), b = bars.findIndex(x => x.n === keep.sel[1]); if (a >= 0 && b >= a) setSel(a, b, true); }
    player.hidden = false; document.body.style.overflow = 'hidden';
    sizeCanvas(); resetRun(); syncCtrl(); startCard();
  }
  function barAt(t) { let i = 0; while (i + 1 < P.nb && P.bars[i + 1].t <= t + 1e-6) i++; return i; }
  // výběr úseku: indexy taktů a..b včetně; null = celá skladba
  function setSel(a, b, quiet) {
    if (a == null || (a === 0 && b === P.nb - 1)) { P.sel = null; P.from = 0; P.to = P.end; }
    else { P.sel = [a, b]; P.from = P.bars[a].t; P.to = Math.min(P.bars[b + 1].t, P.end); }
    P.act = P.ev.filter(e => e.t >= P.from - 1e-6 && e.t < P.to - 1e-6);
    if (P.sel && !P.act.length) { setSel(null); if (!quiet) toast('V těchhle taktech nic není.'); }
  }
  function chooseSel(a, b) {
    const was = P.playing; flushPractice(); setSel(a, b);
    if (P.sel && !S.set.loop) { S.set.loop = true; save(); toast('Úsek vybraný. Hraje se dokola, dokud to nezastavíš.'); }
    const d = P.demo; P.round = 0; resetRun(); P.demo = d;
    if (was) { center(''); P.playing = true; P.started = true; } else startCard();
    syncCtrl();
  }
  function resetRun() {
    const sig = P.L.sig || 4;
    Object.assign(P, { beat: P.from - sig, nextClick: P.from - sig, playing: false, started: false, done: false, waiting: false, score: 0, hits: 0, miss: 0, perfect: 0, combo: 0, maxCombo: 0, usedOnset: 0, fx: P.fx || [], parts: [], asideKey: '', usedWait: S.set.wait });
    P.ev.forEach(e => { e.st = 9; e.openAt = 0; e.hitAt = 0; e.snd = false; }); P.act.forEach(e => { e.st = 0; });
    K.log = [];
  }
  function center(html) { $('#pCenter').innerHTML = html; }
  function startCard(err) {
    const L = P.L, pn = P.o.inst === 'piano';
    const how = pn ? 'Barevné sloupečky padají na klaviaturu. Zmáčkni klávesu, když sloupeček dopadne. Číslo a barva = prst. Na klaviatuře: celá barevná klávesa = hraj teď, štítek s číslem = co přijde (čím menší a světlejší, tím později).'
      : P.chords ? 'Blok = akord, barva u struny = prst. Šipky dole ukazují směr úderu: ↓ dolů (od tlusté struny), ↑ nahoru. Velká zvýrazněná šipka = důraz.'
        : 'Řádek = struna, číslo = pražec, barva = prst. Brnkni, když kolečko dojede k čáře.';
    center(`<div class="p-card">
      <h2>${esc(L.title)}</h2>
      <p>${esc(pn && L.db ? `${L.db.c} · obě ruce v úpravě aplikace, tónina jako u kytarové verze.` : L.tip || '')}</p>
      <div class="keyrow">${handSVG(P.o.inst)}<div class="fks">${keyLegend(P.o.inst)}</div></div>
      <p class="hint">${how}</p>
      ${pn ? `<p class="hint">${midiReady() ? 'Klávesy jsou připojené přes MIDI.' : 'Poslouchám přes mikrofon. Hrát můžeš i klepáním na klávesy na obrazovce.'}</p>` : ''}
      ${err ? `<p style="color:var(--bad)">${esc(err)}</p>` : ''}
      <div class="acts"><button class="btn primary" data-act="go">${PLAY_I}Začít</button><button class="btn" data-act="demo">Poslechnout ukázku</button>${pn && !midiReady() && navigator.requestMIDIAccess ? '<button class="btn ghost" data-act="midi">Připojit MIDI klávesy</button>' : ''}</div>
    </div>`);
  }
  async function go(demo) {
    AU.ensure();
    P.demo = !!demo;
    if (!P.demo) {
      const pn = P.o.inst === 'piano';
      if (pn && S.set.midi && !K.midi) await initMidi();
      if (!(pn && midiReady())) {
        const err = await AU.startMic().then(() => null, e => e);
        if (!P) return;
        if (err && !pn) { startCard(micMessage(err)); return; }
        if (err) toast('Bez mikrofonu: hraj na klávesy na obrazovce.');
      }
    }
    if (!P) return;
    resetRun(); P.demo = !!demo; P.round = 0; center(''); P.playing = true; P.started = true; lockOn(); syncCtrl();
  }
  function pause(quiet) {
    if (!P || !P.playing) return;
    P.playing = false; lockOff(); flushPractice(); syncCtrl();
    if (!quiet) pauseCard();
  }
  function pauseCard() {
    center(`<div class="p-card"><h2>Pauza</h2><div class="acts"><button class="btn primary" data-act="resume">${PLAY_I}Pokračovat</button><button class="btn" data-act="restart">${P.sel ? 'Úsek od začátku' : 'Od začátku'}</button></div></div>`);
  }
  function resume() { AU.ensure(); center(''); P.playing = true; lockOn(); syncCtrl(); }
  function togglePlay() {
    if (!P) return;
    if (!P.started || P.done) go(P.demo); else if (P.playing) pause(); else resume();
  }
  function restart() { flushPractice(); go(P.demo); }
  function flushPractice() { if (P && P.practice > 1) { addPractice(Math.round(P.practice)); P.practice = 0; } }
  function closePlayer() {
    if (!P) return;
    P.playing = false; flushPractice(); lockOff();
    player.hidden = true; document.body.style.overflow = ''; P = null; render();
  }

  /* ---------- úseky k tréninku ---------- */
  const secsOf = L => S.secs[songKey(L)] || [];
  function secModal() {
    pause(true); const ns = P.bars.slice(0, P.nb).map(b => b.n), lo = ns[0], hi = ns[ns.length - 1];
    const cur = P.sel ? P.sel.map(i => P.bars[i].n) : [P.bars[barAt(clamp(P.beat, 0, P.end))].n, Math.min(hi, P.bars[barAt(clamp(P.beat, 0, P.end))].n + 3)];
    const list = secsOf(P.L).filter(s => s.a >= lo && s.b <= hi);
    openModal(`<div class="head"><h2>Trénovat úsek</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      <p class="hint">Úsek můžeš označit i tažením prstu nebo myši po časové ose nahoře. Červené takty na ose jsou ty, kde jsi chyboval.</p>
      <div class="inline"><label class="sel">Od taktu <input type="number" id="scA" min="${lo}" max="${hi}" value="${cur[0]}" style="width:84px"></label><label class="sel">do taktu <input type="number" id="scB" min="${lo}" max="${hi}" value="${cur[1]}" style="width:84px"></label></div>
      <div class="acts"><button class="btn primary" id="scGo">Trénovat dokola</button>${P.sel ? '<button class="btn" id="scOff">Zrušit úsek</button>' : ''}</div>
      <form id="scF" class="inline"><input type="text" id="scN" maxlength="40" placeholder="Název, např. Těžký přechod" aria-label="Název úseku" style="flex:1"><button class="btn">Uložit úsek</button></form>
      ${list.length ? `<h3>Uložené úseky</h3><div class="opt">${list.map(s => `<div class="secrow"><b>${esc(s.name)}</b><small class="mute">takty ${s.a}–${s.b}</small><button class="btn" data-sgo="${s.a}-${s.b}">Trénovat</button><button class="ibtn" data-sdel="${secsOf(P.L).indexOf(s)}" aria-label="Smazat úsek ${esc(s.name)}">✕</button></div>`).join('')}</div>` : ''}`);
    const read = () => { let a = clamp(parseInt($('#scA').value, 10) || lo, lo, hi), b = clamp(parseInt($('#scB').value, 10) || hi, lo, hi); if (b < a) [a, b] = [b, a]; return [a, b]; };
    const start = (a, b) => { closeModal(); chooseSel(ns.indexOf(a), ns.indexOf(b)); go(P.demo); };
    $('#scGo').onclick = () => start(...read());
    if ($('#scOff')) $('#scOff').onclick = () => { closeModal(); chooseSel(null); };
    $('#scF').onsubmit = e => { e.preventDefault(); const [a, b] = read(), k = songKey(P.L); (S.secs[k] = S.secs[k] || []).push({ name: $('#scN').value.trim() || `Takty ${a}–${b}`, a, b }); save(); secModal(); };
    sheet.querySelectorAll('[data-sgo]').forEach(x => { x.onclick = () => start(...x.dataset.sgo.split('-').map(Number)); });
    sheet.querySelectorAll('[data-sdel]').forEach(x => { x.onclick = () => { secsOf(P.L).splice(+x.dataset.sdel, 1); save(); secModal(); }; });
  }
  function optModal() {
    pause(true); const L = P.L, k = songKey(L), kind = L.kind === 'chords' ? 'chords' : 'notes', sig = L.sig || 4;
    const again = () => { save(); const sel = P.sel && P.sel.map(i => P.bars[i].n); openLesson(L.id, { sel }); };
    openModal(`<div class="head"><h2>Nastavení skladby</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      ${L.inst ? '' : `<div class="toggle"><span>Nástroj</span>${instSeg('opInst')}</div>`}
      ${P.hasLv ? `<h3>Obtížnost</h3><div class="opt">${LVLS[P.o.inst][kind].map(([n, d], i) => `<button class="optb" data-l="${i + 1}" aria-pressed="${P.o.lvl === i + 1}"><b>${i + 1}. ${n}</b><small>${d}</small></button>`).join('')}</div>` : '<p class="hint">Tahle skladba má jen jeden hlas, obtížnost se u ní nemění.</p>'}
      ${P.hasLv && kind === 'chords' ? `<label class="field">Rytmus (pro 3. obtížnost)<select id="opPat">${SArr.patternsFor(sig).map(p => `<option value="${p}"${p === P.o.pat ? ' selected' : ''}>${SArr.PATTERNS[p].name}</option>`).join('')}</select></label>` : ''}
      <p class="hint">Nastavení se pamatuje u každé skladby zvlášť. Hvězdy se počítají pro každou obtížnost.</p>`);
    sheet.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { S.lvl[k] = +b.dataset.l; again(); }; });
    if ($('#opPat')) $('#opPat').onchange = e => { S.pat[k] = e.target.value; S.lvl[k] = 3; again(); };
    if ($('#opInst')) $('#opInst').onclick = e => { const b = e.target.closest('button'); if (b) { setInst(b.dataset.i); again(); } };
  }

  player.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'go') go(false);
    else if (a === 'demo') go(true);
    else if (a === 'resume') resume();
    else if (a === 'restart') restart();
    else if (a === 'midi') initMidi().then(() => { if (P && !P.playing) startCard(); });
    else if (a === 'slower') { setSpeed(Math.max(0.2, S.set.speed - 0.15)); restart(); }
    else if (a === 'worst') { const [x, y] = b.dataset.r.split('-').map(Number); chooseSel(x, y); go(false); }
    else if (a === 'next') { const n = nextOf(P.L); closePlayer(); if (n) openLesson(n); }
    else if (a === 'back') closePlayer();
  });
  $('#pBack').onclick = closePlayer;
  $('#pPlay').onclick = togglePlay;
  $('#pRestart').onclick = () => { if (P) restart(); };
  $('#pSpeed').oninput = e => setSpeed(e.target.value / 100);
  // psaná hodnota platí hned, jakmile dává smysl; po opuštění pole se srovná do mezí
  const typed = (id, f) => { const el = $(id); el.oninput = () => { const v = parseFloat(el.value); if (v > 0 && f(v) >= 0.1 && f(v) <= 2) setSpeed(f(v)); }; el.onchange = () => { const v = parseFloat(el.value); if (v > 0) setSpeed(f(v)); el.blur(); syncCtrl(); }; el.onfocus = () => el.select(); el.onblur = () => syncCtrl(); };
  typed('#pPct', v => v / 100); typed('#pBpm', v => (P ? v / P.L.bpm : 1));
  $('#pLoop').onclick = () => { S.set.loop = !S.set.loop; save(); syncCtrl(); toast(S.set.loop ? 'Po dojetí na konec začne znovu' : 'Na konci se zastaví'); };
  $('#pSec').onclick = () => { if (P) secModal(); };
  $('#pSet').onclick = () => { if (P) optModal(); };
  $('#pWait').onclick = () => { S.set.wait = !S.set.wait; if (S.set.wait && P) P.usedWait = true; save(); syncCtrl(); toast(S.set.wait ? 'Hra počká, až zahraješ správně' : 'Hra jede v tempu'); };
  $('#pMetro').onclick = () => { S.set.metro = !S.set.metro; save(); syncCtrl(); };
  $('#pView').onclick = toggleAside;
  $('#pAside').onclick = e => { if (e.target.closest('.x')) toggleAside(); };
  $('#pDemo').onclick = () => {
    if (!P) return;
    const d = !P.demo; flushPractice(); resetRun(); P.demo = d; syncCtrl();
    if (d) go(true); else startCard();
  };
  document.addEventListener('keydown', e => {
    if (!modal.hidden) { if (e.key === 'Escape') closeModal(); return; }
    if (!P || player.hidden) return;
    if (e.target.closest('select, input, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'Escape') closePlayer();
    else if (e.key === 'r' || e.key === 'R') restart();
    else if (e.key === 'l' || e.key === 'L') $('#pLoop').click();
    else if (e.key === 'n' || e.key === 'N') toggleAside();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ---------- časová osa: tažení = označení úseku, klepnutí = přeskok ---------- */
  const TLP = 10;
  const tlX = i => TLP + (i / P.nb) * (TW - 2 * TLP);
  const tlBar = x => clamp(Math.floor(((x - TLP) / (TW - 2 * TLP)) * P.nb), 0, P.nb - 1);
  let drag = null;
  tl.addEventListener('pointerdown', e => {
    if (!P) return; const x = e.offsetX; tl.setPointerCapture(e.pointerId);
    drag = { x, moved: false, anchor: tlBar(x), a: tlBar(x), b: tlBar(x) };
    if (P.sel) { // chycení kraje výběru
      if (Math.abs(x - tlX(P.sel[0])) < 12) { drag.anchor = P.sel[1]; drag.edge = true; } else if (Math.abs(x - tlX(P.sel[1] + 1)) < 12) { drag.anchor = P.sel[0]; drag.edge = true; }
    }
  });
  tl.addEventListener('pointermove', e => { if (!drag || !P) return; if (Math.abs(e.offsetX - drag.x) > 6) drag.moved = true; const c = tlBar(e.offsetX); drag.a = Math.min(drag.anchor, c); drag.b = Math.max(drag.anchor, c); });
  tl.addEventListener('pointerup', e => {
    if (!drag || !P) { drag = null; return; } const d = drag; drag = null;
    if (d.moved) { chooseSel(d.a, d.b); return; }
    if (d.edge) return;
    const b = tlBar(e.offsetX);
    if (P.sel && (b < P.sel[0] || b > P.sel[1])) { chooseSel(null); toast('Úsek zrušený, hraje se celá skladba'); return; }
    seek(b);
  });
  tl.addEventListener('pointercancel', () => { drag = null; });
  // přeskok na takt: vynechané tóny se nepočítají
  function seek(b) {
    const t = P.bars[b].t; if (P.done || !P.started) { resetRun(); }
    P.act.forEach(e => { e.st = e.t < t - 1e-6 ? 9 : 0; e.openAt = 0; e.hitAt = 0; e.snd = false; });
    P.beat = t - 1; P.nextClick = t - 1; P.skipped = b > (P.sel ? P.sel[0] : 0); P.asideKey = ''; P.hits = P.miss = P.perfect = P.combo = 0; P.score = 0;
    if (!P.playing && P.started) center('');
    if (!P.started) { P.started = false; }
  }
  function drawTimeline() {
    const W = TW, H = THh; if (!W || !P) return; tg.clearRect(0, 0, W, H);
    const bw = (W - 2 * TLP) / P.nb, sel = drag && drag.moved ? [drag.a, drag.b] : P.sel;
    // uložené úseky
    tg.globalAlpha = 0.9;
    for (const s of secsOf(P.L)) { const a = P.bars.findIndex(b => b.n === s.a), b = P.bars.findIndex(x => x.n === s.b); if (a >= 0 && b >= 0) { tg.fillStyle = TH.f[3]; tg.fillRect(tlX(a) + 1, 2, tlX(b + 1) - tlX(a) - 2, 3); } }
    if (sel) { tg.globalAlpha = 0.22; tg.fillStyle = TH.acc; tg.fillRect(tlX(sel[0]), 0, tlX(sel[1] + 1) - tlX(sel[0]), H); }
    for (let i = 0; i < P.nb; i++) {
      const h = 5 + ((P.dens[i] || 0) / P.densMax) * (H - 16), inSel = !sel || (i >= sel[0] && i <= sel[1]);
      tg.globalAlpha = inSel ? 0.85 : 0.35; tg.fillStyle = P.missB[i] ? TH.bad : TH.mute;
      tg.fillRect(tlX(i) + (bw > 4 ? 1 : 0), H - 4 - h, Math.max(1, bw - (bw > 4 ? 2 : 0.4)), h);
    }
    tg.globalAlpha = 1;
    if (sel) { tg.fillStyle = TH.acc; for (const x of [tlX(sel[0]), tlX(sel[1] + 1)]) { tg.fillRect(x - 2, 0, 4, H); tg.fillRect(x - 5, H / 2 - 7, 10, 14); } }
    // ukazatel: poloha v taktu
    const i = barAt(Math.max(0, P.beat)), b0 = P.bars[i].t, b1 = P.bars[i + 1].t, x = tlX(i + clamp((P.beat - b0) / (b1 - b0), 0, 1));
    tg.fillStyle = TH.ink; tg.fillRect(x - 1, 0, 2.5, H);
  }

  // zvuk jedné události; bus = vlastní výstup, spb = sekund na dobu
  function soundEv(e, inst, capo, delay, spb, bus) {
    const dur = d => Math.max(0.12, d * spb);
    if (inst === 'piano') { const k = e.acc == null ? 1 : [0.7, 0.9, 1.15][e.acc]; (e.parts || [e]).forEach(q => AU.tone(q.m, { inst, delay, gain: (q.h === 'L' ? 0.3 : e.parts && e.parts.length > 2 ? 0.27 : 0.42) * k, dur: dur(q.d || e.d) + 0.04, dest: bus })); return; }
    if (e.kind === 'c') { AU.strum(D.CHORDS[e.chord].frets, D.OPEN, { delay, dir: e.dir, acc: e.acc, capo, dur: dur(e.d) + 0.03, dest: bus }); return; }
    (e.parts || [e]).forEach((q, i) => AU.tone(q.m, { delay: delay + i * 0.006, gain: i ? 0.36 : 0.5, dur: dur(q.d || e.d) + 0.05, dest: bus }));
  }

  // Souzvuk: musí přijít nový úder a ve spektru musí znít všechny tóny (melodie i bas).
  let BASS_THR = 0.08;
  function groupOk(e, I) {
    if (!(I.onset > P.usedOnset && I.onset >= e.openAt - 150)) return false;
    if (!I.fresh || I.rms < S.set.gate * 0.7) return false;
    const st = S.set.strict, top = e.parts[0];
    // melodie: nově zazněla její tónina (chroma); opakovaně udeřený znějící tón stačí udeřit
    const heard = I.midi != null && ((Math.round(I.midi) - top.m) % 12 === 0);
    if (!top.ring && !heard && I.fresh[top.m % 12] < (st ? 0.35 : 0.22)) return false;
    // basy a vnitřní hlasy: nová energie přímo na jejich základní frekvenci
    return e.parts.slice(1).every(q => (q.ring ? (AU.presentAt(q.m) ? 1 : 0) : AU.freshAt(q.m)) >= (st ? 0.15 : BASS_THR));
  }
  function matches(e, I) {
    if (!I || !AU.micOn || performance.now() - K.touch < 500) return false;
    if (e.kind === 'g') return groupOk(e, I);
    if (e.same && !(I.onset > P.usedOnset && I.onset >= e.openAt - 150)) return false;
    if (e.kind === 'n') {
      // ve skladbách s basy přehluší doznívající bas detektor výšky – pomůže čerstvé spektrum
      if (P.hasGroups && I.fresh && I.onset > P.usedOnset && I.onset >= e.openAt - 150 && I.fresh[e.m % 12] >= 0.8) return true;
      if (!I.stable || I.midi == null) return false;
      const d = I.midi - e.m;
      if (Math.abs(d) < 0.6) return true;
      if (S.set.strict) return false;
      const r = Math.round(d);
      return r % 12 === 0 && Math.abs(d - r) < 0.5 && Math.abs(r) <= 24;
    }
    if (I.rms < S.set.gate * 0.7 || !I.chroma) return false;
    // s kapodastrem zní akord výš, než jak se jmenuje hmat
    const cp = P.o.inst === 'guitar' ? P.L.capo || 0 : 0, ch = cp ? I.chroma.map((_, k) => I.chroma[(k + cp) % 12]) : I.chroma;
    // další úder téhož akordu (i lehký nahoru přes pár strun): stačí nový úder a zhruba stejná barva
    if (e.same) { const r = chordRank(e.chord, ch); return r.sim >= (S.set.strict ? 0.68 : 0.55); }
    return chordOk(e.chord, ch);
  }

  const isP = () => P.o.inst === 'piano';
  function laneY(s) { const top = Math.max(P && (P.hasLabs || P.chords) ? (CH > 330 ? 92 : CH < 240 ? 44 : 58) : 40, CH * 0.13), bot = P && P.chords ? clamp(CH * 0.2, 46, 84) : Math.max(34, CH * 0.1); return top + (5 - s) * ((CH - top - bot) / 5); }
  function hitX() { return Math.round(clamp(CW * 0.2, 64, 190)); }
  const kbH = () => clamp(CH * 0.32, 74, 180);
  function evPos(e) {
    if (isP()) return { x: keyRect(e.m).cx, y: CH - kbH() - 14 };
    return { x: hitX(), y: e.kind === 'n' ? laneY(e.s) : CH / 2 };
  }

  function hit(e, dtSec, now) {
    e.st = 1; e.hitAt = now;
    const perfect = !P.waiting && Math.abs(dtSec) < 0.1;
    P.hits++; if (perfect) P.perfect++;
    P.combo++; P.maxCombo = Math.max(P.maxCombo, P.combo);
    P.score += Math.round((perfect ? 100 : 70) * (1 + Math.min(P.combo, 20) * 0.05));
    const { x, y } = evPos(e), col = e.kind === 'c' && !isP() ? TH.acc : fCol((e.parts ? e.parts[0] : e).g, P.o.inst);
    P.fx.push({ txt: perfect ? 'Perfektní!' : dtSec < -0.1 && !P.waiting ? 'Brzy' : 'Dobře', col: perfect ? TH.ok : TH.star, x, y, t: now });
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160; P.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col }); }
  }
  function miss(e, now) {
    e.st = 2; P.miss++; P.combo = 0; P.missB[e.bar] = (P.missB[e.bar] || 0) + 1;
    P.fx.push(Object.assign({ txt: 'Vedle', col: TH.bad, t: now }, evPos(e)));
  }

  function step(dt, I, now) {
    const L = P.L, sig = L.sig || 4, bps = (L.bpm * S.set.speed) / 60;
    const slow = P.chords || P.hasGroups;
    const winB = (slow ? 0.32 : 0.24) * bps;
    const latB = (S.set.latency / 1000) * bps;
    const lateB = (slow ? 0.3 : 0.06) * bps; // rozpoznání akordu / souzvuku potřebuje delší okno
    let nb = P.beat + dt * bps;
    P.waiting = false;
    if (S.set.wait && !P.demo) {
      const nx = P.act.find(e => e.st === 0);
      if (nx && nb >= nx.t) { nb = Math.max(P.beat, nx.t); P.waiting = true; }
    }
    if (nb >= P.nextClick) {
      let k = P.nextClick; while (nb >= P.nextClick) { k = P.nextClick; P.nextClick++; }
      if ((S.set.metro || k < P.from) && k < P.to) AU.click(k < P.from ? (k - P.from) % sig === 0 : P.bars.some(b => Math.abs(b.t - k) < 0.01), S.set.clickVol);
    }
    if (P.demo) {
      // zvuk se plánuje s předstihem na přesný čas, ne podle snímků obrazovky
      for (const e of P.act) {
        if (e.t > nb + 0.15 * bps) break;
        if (!e.snd && e.st === 0) { e.snd = true; soundEv(e, P.o.inst, L.capo, Math.max(0, (e.t - nb) / bps), 1 / bps); }
        if (e.st === 0 && e.t <= nb) { e.st = 3; e.hitAt = now; }
      }
    } else {
      const lb = nb - latB;
      for (const e of P.act) {
        if (e.st !== 0) continue;
        const w = Math.min(winB, Math.max(0.1 * bps, e.gap * 0.6)), ref = S.set.wait || isP() ? nb : lb;
        if (ref < e.t - w) break;
        if (!e.openAt) e.openAt = now;
        if (isP()) { const kt = keysMatch(e); if (kt) { hit(e, (nb - e.t) / bps - (now - kt) / 1000, now); P.usedOnset = Math.max(P.usedOnset, now); continue; } }
        if (matches(e, I)) {
          // čas úderu měříme od nástupu tónu (onset), ne od okamžiku rozpoznání
          const ago = now - I.onset < 600 ? (now - I.onset) / 1000 : 0;
          P.usedOnset = I.onset; hit(e, (lb - e.t) / bps - ago, now); continue;
        }
        if (!S.set.wait && lb > e.t + w + Math.min(lateB, Math.max(0.12 * bps, e.gap * 0.8))) miss(e, now);
      }
    }
    P.beat = nb;
    if (P.beat > P.to + (S.set.loop ? 0.02 : 0.6) && P.act.every(e => e.st !== 0)) finish();
  }

  function nextOf(L) {
    if (L.db) { const u = unitsOf(L.db), i = u.findIndex(x => x.id === L.id); return i >= 0 && i + 1 < u.length ? u[i + 1].id : null; }
    const l = curLessons(), i = l.indexOf(L); return i >= 0 && i < l.length - 1 ? l[i + 1].id : null;
  }
  // nejhorší místo: dva takty vedle sebe s nejvíc chybami
  function worstSpot() {
    let b = null; for (let i = 0; i < P.nb; i++) { const j = Math.min(P.nb - 1, i + 1), n = (P.missB[i] || 0) + (j > i ? P.missB[j] || 0 : 0); if (n >= 3 && (!b || n > b.n)) b = { n, a: i, b: j }; }
    return b && P.nb > 3 ? b : null;
  }
  function finish() {
    const total = P.hits + P.miss, acc = total ? P.hits / total : 0, full = !P.sel && !P.skipped && !P.demo;
    P.skipped = false; flushPractice();
    let newBest = false; const st = acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0;
    if (!P.demo) S.xp += Math.round(P.score / 10);
    if (full) { const id = starKey(P.L); newBest = !(S.best[id] >= acc); S.best[id] = Math.max(S.best[id] || 0, acc); S.stars[id] = Math.max(S.stars[id] || 0, st); }
    save();
    if (S.set.loop) { // dokola: hned další kolo s odpočtem jednoho taktu
      const d = P.demo, n = (P.round || 0) + 1;
      if (!d) toast(`Kolo ${n}: ${Math.round(acc * 100)} % trefeno`);
      resetRun(); P.demo = d; P.round = n; P.playing = true; P.started = true; syncCtrl();
      return;
    }
    P.done = true; P.playing = false; lockOff(); syncCtrl();
    if (P.demo) {
      center(`<div class="p-card"><h2>Ukázka skončila</h2><p>Teď ty. Zkus to klidně pomaleji nebo se zapnutým „Čekat na mě“.</p>
        <div class="acts"><button class="btn primary" data-act="go">${PLAY_I}Hrát</button><button class="btn" data-act="demo">Znovu poslechnout</button></div></div>`);
      P.demo = false; syncCtrl();
      return;
    }
    const head = ['Zkus to znovu', 'Skoro!', 'Dobrá práce', 'Paráda!'][st], hasNext = !!nextOf(P.L), w = worstSpot();
    center(`<div class="p-card" style="text-align:center">
      ${stars(st, 'big-stars')}
      <h2>${head}</h2>
      <div class="nums"><div><b>${Math.round(acc * 100)} %</b><small>přesnost</small></div><div><b>${P.score}</b><small>bodů</small></div><div><b>${P.maxCombo}</b><small>nejdelší série</small></div></div>
      <p class="hint">${P.hits} z ${total} trefeno · ${P.perfect} perfektně${P.usedWait ? ' · s čekáním' : ''}${newBest && acc > 0 ? ' · nový rekord' : ''}</p>
      <div class="acts" style="justify-content:center">
        <button class="btn primary" data-act="restart">Znovu</button>
        ${w ? `<button class="btn" data-act="worst" data-r="${w.a}-${w.b}">Trénovat takty ${P.bars[w.a].n}–${P.bars[w.b].n}</button>` : ''}
        ${st < 2 && S.set.speed > 0.25 ? '<button class="btn" data-act="slower">Pomaleji</button>' : ''}
        ${hasNext && st > 0 ? `<button class="btn" data-act="next">${P.L.db ? 'Další část' : 'Další lekce'}</button>` : ''}
        <button class="btn ghost" data-act="back">Zpět</button>
      </div></div>`);
  }

  function rr(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const al = (a, f) => { const o = g.globalAlpha; g.globalAlpha = o * a; f(); g.globalAlpha = o; };
  const font = (w, px) => { g.font = `${w} ${Math.round(px)}px ${TH.font}`; };
  // vzhled podle stavu: mimo úsek šedě, minuté šedě, trefené svítí
  const dim = e => (e.st === 9 ? 0.22 : e.st === 2 ? 0.35 : 1);
  const won = e => e.st === 1 || e.st === 3;

  function draw(now, dt) {
    if (!CW || !CH) return;
    g.clearRect(0, 0, CW, CH); g.textBaseline = 'middle'; g.textAlign = 'center';
    if (isP()) drawPiano(now); else drawGuitar(now);
    // částice a texty
    for (const p of P.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt * 1.6; }
    P.parts = P.parts.filter(p => p.life > 0);
    for (const p of P.parts) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 3, 0, Math.PI * 2); g.fill(); }
    P.fx = P.fx.filter(f => now - f.t < 900); font(800, 18);
    for (const f of P.fx) { const a = (now - f.t) / 900; g.globalAlpha = 1 - a; g.fillStyle = f.col; g.fillText(f.txt, clamp(f.x + (isP() ? 0 : 50), 50, CW - 50), f.y - 26 - a * 30); }
    g.globalAlpha = 1;
    // odpočet
    const cnt = $('#pCenter');
    if (P.playing && P.beat < P.from) {
      const n = Math.ceil(P.from - P.beat);
      if (cnt.dataset.n !== String(n)) { cnt.dataset.n = String(n); cnt.innerHTML = `<div class="count">${n}</div>`; }
    } else if (cnt.dataset.n) { delete cnt.dataset.n; if (P.playing) cnt.innerHTML = ''; }
    drawTimeline();
  }

  function drawGuitar(now) {
    const W = CW, H = CH, hx = hitX(), ppb = P.chords ? clamp(W * 0.15, 84, 190) : clamp(W * 0.13, 70, 170), beat = P.beat;
    const X = b => hx + (b - beat) * ppb;
    const yTop = laneY(5), yBot = laneY(0), gap = (yBot - yTop) / 5, r = clamp(gap * 0.4, 9, 20);
    al(0.06, () => { g.fillStyle = TH.ink; g.fillRect(0, 0, hx, H); });
    const b0 = Math.floor(beat - hx / ppb), b1 = Math.ceil(beat + (W - hx) / ppb), vis = (a, b) => b >= b0 - 1 && a <= b1 + 1;
    if (P.sel) al(0.08, () => { g.fillStyle = TH.acc; g.fillRect(X(P.from), 0, X(P.to) - X(P.from), H); });
    g.strokeStyle = TH.ink; g.lineWidth = 1;
    al(0.08, () => { for (let b = b0; b <= b1; b++) { const x = X(b); g.beginPath(); g.moveTo(x, yTop - r - 4); g.lineTo(x, yBot + r + 4); g.stroke(); } });
    g.lineWidth = 2; font(600, 11); g.fillStyle = TH.mute;
    for (const bl of P.bars) {
      if (!vis(bl.t, bl.t)) continue; const x = X(bl.t);
      al(0.25, () => { g.beginPath(); g.moveTo(x, yTop - r - 4); g.lineTo(x, yBot + r + 4); g.stroke(); });
      if (bl.n) { g.textAlign = 'left'; g.fillText(String(bl.n), x + 3, P.chords ? H - 7 : yBot + r + 14); g.textAlign = 'center'; }
    }
    // akordové tvary: štítek nad strunami po dobu, kdy se dá hrát z tvaru
    if (P.hasLabs) {
      const yl = yTop - r - 14; font(800, clamp(r * 0.8, 12, 16));
      for (const e of P.ev) {
        if (!e.lab || !vis(e.t, e.labEnd)) continue;
        const x = X(e.t), xe = Math.max(x + 30, X(e.labEnd) - 6), nm = chordName(e.lab), tw = g.measureText(nm).width + 16;
        g.strokeStyle = TH.acc; g.lineWidth = 2;
        al(0.55, () => { g.beginPath(); g.moveTo(x + tw, yl); g.lineTo(xe, yl); g.lineTo(xe, yl + 6); g.stroke(); });
        g.fillStyle = TH.acc; rr(x - 2, yl - 10, tw, 20, 10); g.fill();
        g.fillStyle = TH.accInk; g.fillText(nm, x - 2 + tw / 2, yl + 1);
      }
    }
    // struny: neutrální, tlustší = hlubší
    g.strokeStyle = TH.mute;
    for (let s = 0; s < 6; s++) { const y = laneY(s); g.lineWidth = 3.4 - s * 0.42; al(0.6, () => { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }); }
    // čára úderu
    const pulse = P.waiting ? 0.5 + 0.5 * Math.sin(now / 160) : 0;
    g.strokeStyle = P.waiting ? TH.acc : TH.ink; g.lineWidth = P.waiting ? 5 : 3;
    al(P.waiting ? 0.6 + pulse * 0.4 : 0.85, () => { g.beginPath(); g.moveTo(hx, yTop - r - 8); g.lineTo(hx, yBot + r + 8); g.stroke(); });
    for (let i = P.ev.length - 1; i >= 0; i--) {
      const e = P.ev[i]; if (!vis(e.t, e.t + e.d)) continue;
      g.globalAlpha = dim(e);
      if (e.kind === 'c') drawStroke(e, now, X, r, yTop, yBot);
      else {
        const x = X(e.t), ps = e.parts || [e], age = e.hitAt ? (now - e.hitAt) / 1000 : 0;
        for (const q of ps) {
          const y = laneY(q.s), col = fCol(q.g, 'guitar'), w = X(e.t + q.d) - x;
          if (w > r * 2.2) al(0.3, () => { g.fillStyle = col; rr(x, y - r * 0.32, w - 6, r * 0.64, r * 0.32); g.fill(); });
          const rad = won(e) ? r * (1 + Math.max(0, 0.4 - age) * 1.2) : r;
          if (won(e) || (TH.cyber && e.st === 0)) { g.shadowColor = col; g.shadowBlur = won(e) ? 18 : 8; }
          g.fillStyle = q.g ? col : TH.stage; g.beginPath(); g.arc(x, y, q.g ? rad : rad - 1.5, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
          if (!q.g) { g.strokeStyle = TH.fo; g.lineWidth = 3; g.stroke(); }
          if (e.st === 1) { g.strokeStyle = TH.ink; g.lineWidth = 3; g.stroke(); }
          g.fillStyle = q.g ? TH.note : TH.ink; font(800, r * 1.05); g.fillText(String(q.f), x, y + 1);
        }
      }
      g.globalAlpha = 1;
    }
    font(800, Math.min(13, gap * 0.85));
    strNames().forEach((n, s) => { const y = laneY(s); g.fillStyle = TH.stage; g.beginPath(); g.arc(18, y, Math.min(12, gap / 2), 0, Math.PI * 2); g.fill(); g.fillStyle = TH.ink; g.fillText(n, 18, y + 1); });
    if (P.waiting) { font(600, 14); g.fillStyle = TH.acc; g.textAlign = 'left'; g.fillText('Čekám, až zahraješ…', hx + 14, 16); g.textAlign = 'center'; }
  }

  // úder akordu: při změně celý blok s hmatem, další údery tenčí sloupek; dole směr a důraz
  function drawStroke(e, now, X, r, yTop, yBot) {
    const x = X(e.t), top = yTop - r, h = yBot - yTop + r * 2, ch = D.CHORDS[e.chord], hot = won(e), big = e.acc === 2;
    if (e.chg) {
      const w = clamp(r * 2.3, 28, 44), xe = X(e.end != null ? e.end : e.t + e.d);
      al(0.1, () => { g.fillStyle = TH.acc; rr(x, top, Math.max(w, xe - x - 4), h, 10); g.fill(); });
      if (hot || big) { g.shadowColor = TH.acc; g.shadowBlur = hot ? 24 : 10; }
      g.fillStyle = TH.panel2; rr(x - w / 2, top, w, h, 12); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = hot ? TH.ok : TH.acc; g.lineWidth = big || hot ? 4 : 2; g.stroke();
      ch.frets.forEach((f, s) => {
        const y = laneY(s), rad = Math.min(r * 0.82, w / 2 - 3);
        if (f > 0) { g.fillStyle = fCol(ch.fingers[s], 'guitar'); g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); }
        else if (f === 0) { g.strokeStyle = TH.fo; g.lineWidth = 2; g.beginPath(); g.arc(x, y, rad - 1, 0, Math.PI * 2); g.stroke(); }
        g.fillStyle = f > 0 ? TH.note : f < 0 ? TH.mute : TH.ink; font(800, r * 0.9); g.fillText(f < 0 ? '×' : String(f), x, y + 1);
      });
      font(800, clamp(r * 1.2, 15, 23)); g.fillStyle = TH.ink; g.fillText(chordName(e.chord), x, top - 14);
    } else {
      // nahoru zní jen tenké struny, dolů všechny
      const w = big ? 12 : e.acc ? 9 : 6, lo = e.dir === 'u' ? laneY(2) : yBot + r * 0.6;
      if (hot) { g.shadowColor = TH.ok; g.shadowBlur = 18; }
      g.fillStyle = hot ? TH.ok : TH.acc; al(big ? 1 : e.acc ? 0.75 : 0.45, () => { rr(x - w / 2, yTop - r * 0.6, w, lo - yTop + r * 0.6, w / 2); g.fill(); }); g.shadowBlur = 0;
    }
    if (!e.dir) return;
    const len = big ? 27 : e.acc ? 21 : 15, cy = yBot + r + 22, d = e.dir === 'u' ? -1 : 1, a = big ? 7.5 : 5.5;
    g.strokeStyle = big ? TH.acc : TH.ink; g.lineWidth = big ? 5 : e.acc ? 3 : 2; g.lineCap = 'round'; g.lineJoin = 'round';
    al(big ? 1 : e.acc ? 0.85 : 0.55, () => {
      g.beginPath(); g.moveTo(x, cy - d * len / 2); g.lineTo(x, cy + d * len / 2);
      g.moveTo(x - a, cy + d * (len / 2 - a)); g.lineTo(x, cy + d * len / 2); g.lineTo(x + a, cy + d * (len / 2 - a)); g.stroke();
    });
    g.lineCap = 'butt';
  }

  /* ---------- klávesy: sloupečky padají na klaviaturu ---------- */
  function keyRect(m) {
    const [lo, hi] = P.kr; let n = 0; for (let k = lo; k <= hi; k++) if (!SArr.isBlack(k)) n++;
    const w = CW / n; let i = 0; for (let k = lo; k < m; k++) if (!SArr.isBlack(k)) i++;
    if (SArr.isBlack(m)) { const bw = w * 0.64; return { x: i * w - bw / 2, w: bw, cx: i * w, black: true }; }
    return { x: i * w, w, cx: i * w + w / 2, black: false };
  }
  // co přijde: nejbližší tři různé hmaty; stejný hmat zahraný víckrát za sebou se počítá jednou
  function keyHints(beat) {
    const out = new Map(), sets = [];
    for (const e of P.act) {
      if (e.st !== 0 || e.t <= beat) continue;
      const ps = e.parts || [e], id = ps.map(q => q.m).sort((a, b) => a - b).join();
      if (sets.includes(id)) continue;
      if (sets.length === 3) break;
      for (const q of ps) if (!out.has(q.m)) out.set(q.m, { q, rank: sets.length, t: e.t });
      sets.push(id);
    }
    return out;
  }
  // štítek s číslem prstu na klávese; obrys = levá ruka, stejně jako u sloupečků
  function keyTag(k, q, rank, kh) {
    const s = [1, 0.8, 0.66][rank], w = Math.min(k.w - 2, 34) * (k.w < 18 ? 1 : s), h = Math.max(w, 20 * s), y = CH - kh + kh * (k.black ? 0.42 : 0.76), col = fCol(q.g, 'piano'), left = q.h === 'L';
    al([1, 0.8, 0.5][rank], () => {
      g.fillStyle = left ? '#fff' : col; rr(k.cx - w / 2, y - h / 2, w, h, Math.min(w / 2, 9)); g.fill();
      g.strokeStyle = left ? col : '#0b0f16'; g.lineWidth = left ? Math.min(3, w / 5) : 1; g.stroke();
      g.fillStyle = left ? '#0b0f16' : TH.note; font(800, clamp(w * 0.72, 9, 18)); g.fillText(String(q.g || ''), k.cx, y + 1);
    });
  }
  function drawPiano(now) {
    const kh = kbH(), y0 = CH - kh, ppb = clamp(CH * 0.17, 46, 120), beat = P.beat, [lo, hi] = P.kr, Y = t => y0 - (t - beat) * ppb;
    const t1 = beat + y0 / ppb + 1;
    if (P.sel) al(0.08, () => { g.fillStyle = TH.acc; g.fillRect(0, Y(P.to), CW, Y(P.from) - Y(P.to)); });
    g.fillStyle = TH.ink;
    for (let m = lo; m <= hi; m++) { const k = keyRect(m); if (k.black) al(0.035, () => g.fillRect(k.x, 0, k.w, y0)); else if (m % 12 === 0) al(0.12, () => g.fillRect(k.x, 0, 1, y0)); }
    font(600, 11); g.textAlign = 'left';
    for (const b of P.bars) { if (b.t < beat - 1 || b.t > t1) continue; al(0.22, () => g.fillRect(0, Y(b.t), CW, 1.5)); if (b.n) { g.fillStyle = TH.mute; g.fillText(String(b.n), 5, Y(b.t) - 8); g.fillStyle = TH.ink; } }
    g.textAlign = 'center';
    const lit = new Map();
    for (const e of P.ev) {
      if (e.t > t1) break;
      for (const q of e.parts || [e]) {
        const end = e.t + (q.d || e.d); if (end < beat - 0.05) continue;
        const k = keyRect(q.m), col = fCol(q.g, 'piano'), yb = Math.min(y0, Y(e.t)), yt = Y(end) + 3, left = q.h === 'L', w = Math.min(k.w - 2, 58), x = k.cx - w / 2;
        if (e.t <= beat && (e.st === 0 || (won(e) && end > beat))) lit.set(q.m, { q, col, now: e.st === 0 });
        if (yb - yt < 1) continue;
        g.globalAlpha = dim(e);
        if (won(e) || TH.cyber) { g.shadowColor = col; g.shadowBlur = won(e) ? 16 : 7; }
        g.fillStyle = left ? TH.stage : col; rr(x, yt, w, yb - yt, Math.min(8, w / 3)); g.fill(); g.shadowBlur = 0;
        if (left) { g.strokeStyle = col; g.lineWidth = Math.min(4, w / 5); rr(x + 1.5, yt + 1.5, w - 3, Math.max(1, yb - yt - 3), Math.min(7, w / 3)); g.stroke(); }
        const fs = clamp(w * 0.8, 10, 17); if (yb - yt > fs * 0.8) { g.fillStyle = left ? TH.ink : TH.note; font(800, fs); g.fillText(String(q.g || ''), k.cx, yb - Math.min((yb - yt) / 2, fs * 0.75)); }
        g.globalAlpha = 1;
      }
    }
    g.fillStyle = P.waiting ? TH.acc : TH.ink; g.fillRect(0, y0 - 3, CW, 3);
    const hints = keyHints(beat);
    for (const pass of [false, true]) for (let m = lo; m <= hi; m++) {
      const k = keyRect(m); if (k.black !== pass) continue;
      const h = pass ? kh * 0.62 : kh, on = lit.get(m), hint = hints.get(m);
      g.fillStyle = on ? on.col : K.down.has(m) ? (pass ? '#667083' : '#b4bcc9') : pass ? '#15181f' : '#fafbfd';
      rr(k.x + 0.5, y0, k.w - 1, h, 3); g.fill();
      // nejbližší klávesa se vybarvuje, jak se blíží její čas
      if (!on && hint && hint.rank === 0) al(0.2 + 0.4 * clamp(1 - (hint.t - beat), 0, 1), () => { g.fillStyle = fCol(hint.q.g, 'piano'); g.fill(); });
      g.strokeStyle = '#7d8593'; g.lineWidth = 1; g.stroke();
      if (on) keyTag(k, on.q, 0, kh); else if (hint) keyTag(k, hint.q, hint.rank, kh);
      if (!pass && (k.w > 20 || m % 12 === 0) && (kh > 100 || !(on || hint))) { g.fillStyle = '#4a5160'; font(700, clamp(k.w * 0.42, 8, 13)); g.fillText(m % 12 === 0 && k.w > 24 ? noteName(m) : pcName(m), k.cx, CH - 10); }
    }
    if (P.waiting) { font(600, 14); g.fillStyle = TH.acc; g.fillText('Čekám, až zahraješ…', CW / 2, 16); }
  }
  const touchKeys = new Map();
  function keyAt(x, y) {
    if (!P || !isP() || y < CH - kbH()) return null;
    const hits = []; for (let m = P.kr[0]; m <= P.kr[1]; m++) { const k = keyRect(m); if (x >= k.x && x < k.x + k.w && (!k.black || y < CH - kbH() * 0.38)) hits.push([m, k.black]); }
    const b = hits.find(h => h[1]) || hits[0]; return b ? b[0] : null;
  }
  $('.p-stage').addEventListener('pointerdown', e => { if (e.target !== cv && e.target !== $('#pCenter')) return; const r = cv.getBoundingClientRect(), m = keyAt(e.clientX - r.left, e.clientY - r.top); if (m == null) return; e.preventDefault(); AU.ensure(); touchKeys.set(e.pointerId, m); keyOn(m, true); });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, e => { if (touchKeys.has(e.pointerId)) { keyOff(touchKeys.get(e.pointerId)); touchKeys.delete(e.pointerId); } });

  function hud(I) {
    $('#pScore').textContent = P.score;
    $('#pCombo').textContent = P.combo >= 5 ? '×' + P.combo : '';
    if (I && AU.micOn) {
      $('#pLevel').style.width = lvlPct(I.rms) + '%';
      let txt = '—';
      if (P.chords) { if (I.rms > S.set.gate && I.chroma) { const cp = P.o.inst === 'guitar' ? P.L.capo || 0 : 0; txt = chordName(chordGuess(cp ? I.chroma.map((_, k) => I.chroma[(k + cp) % 12]) : I.chroma).name); } }
      else if (I.midi != null) txt = noteName(Math.round(I.midi));
      $('#pHeard').textContent = txt;
    } else $('#pHeard').textContent = P.demo ? 'Ukázka' : '—';
    // panel s hmatem
    if (!S.set[asideKey()]) return;
    const cur = P.act.find(e => e.st === 0) || P.act[P.act.length - 1];
    const i = P.ev.indexOf(cur), nxt = P.ev.slice(i + 1).find(e => (e.kind === 'c' ? e.chord !== cur.chord : true));
    const key = (cur.kind === 'c' ? cur.chord + (nxt ? nxt.chord : '') : i) + (S.set.czech ? 'c' : 'e');
    if (key === P.asideKey) return;
    P.asideKey = key;
    const a = $('#pAside'), pn = isP();
    if (cur.kind === 'c') {
      const pic = c => (pn ? keysSVG((P.ev.find(e => e.chord === c && e.chg) || { parts: pianoChord(c) }).parts.filter(q => q.h === 'R'), chordName(c)) : chordSVG(c, 'guitar'));
      a.innerHTML = `<div class="now">${pic(cur.chord)}<div class="lab">${esc(chordName(cur.chord))}</div></div>${nxt ? `<div class="nx">${pic(nxt.chord)}<div class="lab">pak ${esc(chordName(nxt.chord))}</div></div>` : ''}`;
    } else if (pn) a.innerHTML = `<div class="fb"><div class="lab">${(cur.parts || [cur]).map(q => `${noteName(q.m)}: ${fName(q.g, 'piano')}${q.h === 'L' ? ' (levá)' : ''}`).join('<br>')}</div></div>`;
    else {
      const shape = cur.cl && D.CHORDS[cur.cl] ? `<div class="now">${chordSVG(cur.cl, 'guitar')}<div class="lab">Tvar ${esc(chordName(cur.cl))}</div></div>` : '';
      a.innerHTML = shape + `<div class="fb">${fretSVG(cur.parts || [cur])}<div class="lab">${cur.parts ? 'Najednou: ' + cur.parts.map(q => noteName(q.m)).join(' + ') : `${noteName(cur.m)} · struna ${strNames()[cur.s]} · ${cur.f ? cur.f + '. pražec, ' + fName(cur.g, 'guitar') : 'prázdná'}`}</div></div>`;
    }
    a.insertAdjacentHTML('beforeend', '<button class="x" aria-label="Schovat náhled" title="Schovat náhled">✕</button>');
  }

  function playerFrame(dt, now) {
    const I = AU.micOn ? AU.frame(P.chords || P.hasGroups, S.set.gate) : null;
    if (P.playing) { step(dt, I, now); if (P) P.practice += dt; }
    if (!P) return;
    hud(I);
    draw(now, dt);
  }

  /* ================= smyčka ================= */
  let lastNow = performance.now(), silentWarned = false;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    if (AU.micOn && !silentWarned && now - AU.startedAt > 1500 && (AU.track && AU.track.muted || (now - AU.startedAt > 4000 && AU.peak < 0.0003))) {
      silentWarned = true;
      toast(AU.track && AU.track.muted ? 'Mikrofon je ztlumený ve Windows – stiskni klávesu pro mikrofon (často F4) nebo ho zapni v Nastavení › Systém › Zvuk.' : 'Mikrofon posílá ticho. V Nastavení vyber jiný vstup nebo zkontroluj oprávnění Windows.');
    }
    if (P && !player.hidden) { playerFrame(dt, now); return; }
    if (live) { liveFrame(); return; }
    if (view === 'tuner') tunerFrame(now);
    else if (view === 'settings') settingsFrame();
  }

  /* ================= delegace kliknutí ================= */
  document.addEventListener('click', e => {
    const v = e.target.closest('[data-pv]'); if (v) { if (PV.id === v.dataset.pv) stopPreview(); else startPreview(v.dataset.pv); return; }
    const fv = e.target.closest('[data-fav]'); if (fv) { toggleFav(fv.dataset.fav); return; }
    const ni = e.target.closest('[data-inst]'); if (ni) { stopPreview(); setInst(ni.dataset.inst); if (view === 'tuner') location.hash = 'home'; else render(); return; }
    const tb = e.target.closest('[data-tag]'); if (tb) { catModal(tb.dataset.tag); return; }
    const sp = e.target.closest('[data-secplay]'); if (sp) { const [pid, r] = sp.dataset.secplay.split(':'), p = DBI.get(pid); S.set.loop = true; save(); openLesson(`${pid}@1-${p.bars}`, { sel: r.split('-').map(Number) }); return; }
    const pc = e.target.closest('[data-piece]'); if (pc) { pieceModal(pc.dataset.piece); return; }
    const p = e.target.closest('[data-play]'); if (p) { openLesson(p.dataset.play); return; }
    const cp = e.target.closest('[data-chordplay]'); if (cp) { playChord(cp.dataset.chordplay); return; }
    const c = e.target.closest('[data-chord]'); if (c) { chordModal(c.dataset.chord); return; }
    const ed = e.target.closest('[data-edit]'); if (ed) { editor(ed.dataset.edit); return; }
    const t = e.target.closest('[data-tone]'); if (t) { AU.ensure(); AU.note(+t.dataset.tone, 0, 0.7); }
  });

  if (/debug/.test(location.search)) window.__stringrr = { get P() { return P; }, get S() { return S; }, AU, K, keyOn, step, openLesson, ADD, setThr: v => { BASS_THR = v; } };
  route();
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
    // nová verze aplikace převzala řízení → jednou obnov stránku, ať se hned použije
    let hadCtrl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded && !(P && P.playing)) { reloaded = true; location.reload(); } hadCtrl = true; });
  }
})();
