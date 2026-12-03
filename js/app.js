/* STRINGRR – aplikace */
(() => {
  'use strict';
  const D = window.STRINGRR, AU = window.SAudio;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SC = ['#ff5a5f', '#ff9f1c', '#ffd23f', '#3ddc97', '#3fa7ff', '#c27bff'];

  /* ================= stav ================= */
  const KEY = 'stringrr.v1', OLD_KEY = 'struna.v1'; // postup ze staré verze (Struna) se načte
  const DEF_SET = { latency: 80, gate: 0.005, boost: 3, micId: '', apiKey: '', strict: false, czech: true, goal: 15, metro: true, wait: false, speed: 1, clickVol: 0.6 };
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY) || '{}'); } catch (e) { S = {}; }
  const EMPTY = () => ({ stars: {}, best: {}, xp: 0, days: {}, custom: [], fav: {}, hist: [] });
  S = Object.assign(EMPTY(), S);
  S.set = Object.assign({}, DEF_SET, S.set || {});
  if (!S.set.v2) { S.set.gate = Math.min(S.set.gate, 0.005); S.set.v2 = true; } // starý práh byl na tiché mikrofony moc vysoký
  AU.opts.deviceId = S.set.micId; AU.opts.boost = S.set.boost;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* plné úložiště */ } };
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
  const findLesson = id => ALL.find(l => l.id === id) || S.custom.find(l => l.id === id) || TEMP[id] || dbLesson(id);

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
    const out = ev.filter(e => e.t >= ta - 1e-6 && e.t < tb - 1e-6).map(e => Object.assign({}, e, { t: e.t - ta, labEnd: e.labEnd != null ? e.labEnd - ta : undefined }));
    out.forEach((e, i) => {
      if (e.cl && !e.lab && (i === 0 || out[i - 1].cl !== e.cl)) {
        e.lab = e.cl; let j = i; while (j + 1 < out.length && out[j + 1].cl === e.cl && !out[j + 1].lab) j++;
        e.labEnd = j + 1 < out.length ? out[j + 1].t : out[j].t + out[j].d;
      }
    });
    out.errors = []; out.len = Math.min(tb - ta, Math.max(0, ...out.map(e => e.t + e.d)));
    return out;
  }
  async function lessonEvents(L) {
    if (!L.db) return D.build(L);
    const seq = await loadSeq(L.pid);
    if (!L.db.full) L.db.full = D.build({ seq, kind: L.db.kind || 'notes', tune: L.tune });
    return sliceEv(L.db.full, barStart(L.db, L.a), barStart(L.db, L.b + 1));
  }
  // čáry taktů pro přehrávač: [{t, n}]
  function barLines(L, end) {
    const out = [];
    if (L.db) { for (let b = L.a; b <= L.b + 1; b++) out.push({ t: barStart(L.db, b) - barStart(L.db, L.a), n: b <= L.b ? b : 0 }); }
    else { const sig = L.sig || 4; for (let k = 0; k * sig <= end + sig; k++) out.push({ t: k * sig, n: k + 1 }); }
    return out;
  }

  /* ================= ukázka skladby (šipka v seznamu) ================= */
  const PV = { id: null, bus: null, timer: 0, ev: null, i: 0, t0: 0, spb: 0, end: 0 };
  async function startPreview(id) {
    stopPreview();
    const L = findLesson(id); if (!L) return;
    AU.ensure();
    PV.id = id; markPv();
    let ev;
    try { ev = await lessonEvents(L); } catch (e) { toast('Ukázku se nepodařilo načíst' + (navigator.onLine ? '.' : ' – jsi offline.')); stopPreview(); return; }
    if (PV.id !== id || !ev.length) return;
    PV.ev = ev; PV.i = 0; PV.spb = 60 / L.bpm; PV.bus = AU.bus();
    PV.t0 = AU.ctx.currentTime + 0.12; PV.end = (ev.len || Math.max(...ev.map(e => e.t + e.d))) * PV.spb;
    PV.timer = setInterval(pvTick, 100); pvTick();
  }
  function pvTick() {
    if (!PV.id || !PV.ev) return;
    const now = AU.ctx.currentTime, horizon = now + 0.45;
    while (PV.i < PV.ev.length && PV.t0 + PV.ev[PV.i].t * PV.spb < horizon) {
      const e = PV.ev[PV.i++], at = PV.t0 + e.t * PV.spb - now;
      if (e.kind === 'c') { let k = 0; D.CHORDS[e.chord].frets.forEach((f, s) => { if (f >= 0) AU.note(D.OPEN[s] + f, at + 0.028 * k++, 0.3, PV.bus, e.d * PV.spb); }); }
      else (e.parts || [e]).forEach((q, k) => AU.note(q.m, at + k * 0.004, k ? 0.36 : 0.5, PV.bus, (q.d || e.d) * PV.spb + 0.05));
    }
    const pct = clamp((now - PV.t0) / PV.end, 0, 1) * 100;
    document.querySelectorAll('[data-pvbar]').forEach(b => { b.style.width = (b.dataset.pvbar === PV.id ? pct : 0) + '%'; });
    if (PV.i >= PV.ev.length && now > PV.t0 + PV.end + 0.8) stopPreview();
  }
  function stopPreview() {
    clearInterval(PV.timer); PV.timer = 0;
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
  const nextLesson = () => ALL.find(l => !(S.stars[l.id] > 0)) || ALL[ALL.length - 1];
  const kindLabel = l => (l.song ? 'Píseň' : l.kind === 'chords' ? 'Akordy' : 'Tóny');
  const kindColor = l => (l.song ? 'var(--s2)' : l.kind === 'chords' ? 'var(--acc)' : 'var(--s4)');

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
  const stars = (n, cls = 'stars') => `<span class="${cls}" aria-label="${n} ze 3 hvězd">${[0, 1, 2].map(i => `<svg viewBox="0 0 24 24" fill="${i < n ? 'var(--s2)' : 'var(--line)'}">${STAR}</svg>`).join('')}</span>`;

  function chordSVG(name) {
    const ch = D.CHORDS[name];
    const x = s => 20 + s * 16, top = 28, fs = 22;
    const pos = ch.frets.filter(f => f > 0), maxF = Math.max(0, ...pos);
    const base = maxF > 5 ? Math.min(...pos) : 1;
    let o = `<svg class="diagram" viewBox="0 0 120 150" role="img" aria-label="Akord ${esc(chordName(name))}">`;
    for (let f = 0; f <= 5; f++) o += `<line x1="20" x2="100" y1="${top + f * fs}" y2="${top + f * fs}" stroke="#7d6a62" stroke-width="${f === 0 && base === 1 ? 5 : 1.4}"/>`;
    for (let s = 0; s < 6; s++) o += `<line x1="${x(s)}" x2="${x(s)}" y1="${top}" y2="${top + 5 * fs}" stroke="#cdbdb4" stroke-width="${1.8 - s * 0.18}"/>`;
    if (base > 1) o += `<text x="4" y="${top + fs * 0.7}" fill="#b9a79e" font-size="12">${base}.</text>`;
    ch.frets.forEach((f, s) => {
      if (f < 0) o += `<text x="${x(s)}" y="18" fill="#ff5468" font-size="14" font-weight="700" text-anchor="middle">×</text>`;
      else if (f === 0) o += `<circle cx="${x(s)}" cy="13" r="4.5" fill="none" stroke="#cdbdb4" stroke-width="1.6"/>`;
      else {
        const y = top + (f - base + 0.5) * fs;
        o += `<circle cx="${x(s)}" cy="${y}" r="7.4" fill="${SC[s]}"/>`;
        if (ch.fingers[s]) o += `<text x="${x(s)}" y="${y + 4}" fill="#1b0f0a" font-size="11" font-weight="800" text-anchor="middle">${ch.fingers[s]}</text>`;
      }
    });
    return o + '</svg>';
  }

  // fretSVG(s, f) pro jeden tón, nebo fretSVG([{s, f}, …]) pro souzvuk
  function fretSVG(s, f) {
    const list = Array.isArray(s) ? s : [{ s, f }], on = new Set(list.map(q => q.s));
    const y = i => 12 + (5 - i) * 12, fx = n => 26 + n * 34;
    let o = '<svg viewBox="0 0 204 92" role="img" aria-label="Poloha na hmatníku">';
    o += `<rect x="26" y="8" width="170" height="68" rx="4" fill="#3a2620"/>`;
    for (let n = 0; n <= 5; n++) o += `<line x1="${fx(n)}" x2="${fx(n)}" y1="8" y2="76" stroke="#a48b80" stroke-width="${n ? 1.5 : 4}"/>`;
    [3, 5].forEach(n => { o += `<circle cx="${fx(n - 0.5)}" cy="42" r="3" fill="#6b5148"/>`; });
    for (let i = 0; i < 6; i++) o += `<line x1="26" x2="196" y1="${y(i)}" y2="${y(i)}" stroke="${SC[i]}" stroke-opacity="${on.has(i) ? 1 : 0.35}" stroke-width="${2.2 - i * 0.25}"/>`;
    strNames().forEach((n, i) => { o += `<text x="10" y="${y(i) + 4}" fill="${SC[i]}" font-size="10" font-weight="700" text-anchor="middle">${n}</text>`; });
    for (let n = 1; n <= 5; n++) o += `<text x="${fx(n - 0.5)}" y="89" fill="#8f7b72" font-size="9" text-anchor="middle">${n}</text>`;
    for (const { s: st, f: fr } of list) {
      if (fr === 0) o += `<circle cx="18" cy="${y(st)}" r="7" fill="none" stroke="${SC[st]}" stroke-width="2.5"/>`;
      else if (fr <= 5) o += `<circle cx="${fx(fr - 0.5)}" cy="${y(st)}" r="8" fill="${SC[st]}"/><text x="${fx(fr - 0.5)}" y="${y(st) + 4}" fill="#1b0f0a" font-size="11" font-weight="800" text-anchor="middle">${fr}</text>`;
      else o += `<text x="186" y="${y(st) + 4}" fill="${SC[st]}" font-size="11" font-weight="800">${fr}</text>`;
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
  function closeModal() { if (!modal.hidden && sheet.querySelector('[data-pv].on')) stopPreview(); modal.hidden = true; sheet.innerHTML = ''; live = null; }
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
    for (const n in D.CHORDS) { const t = D.CHORDS[n].tpl; let s = 0; for (let k = 0; k < 12; k++) s += t[k] * chroma[k]; if (s > bs) { bs = s; best = n; } }
    return { name: best, sim: bs };
  }
  function chordRank(name, chroma) {
    const dot = t => { let s = 0; for (let k = 0; k < 12; k++) s += t[k] * chroma[k]; return s; };
    const sim = dot(D.CHORDS[name].tpl);
    let other = 0;
    for (const n in D.CHORDS) if (n !== name) other = Math.max(other, dot(D.CHORDS[n].tpl));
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
    const totalStars = ALL.reduce((a, l) => a + (S.stars[l.id] || 0), 0);
    const hr = new Date().getHours();
    const hi = hr < 10 ? 'Dobré ráno' : hr < 18 ? 'Ahoj' : 'Dobrý večer';
    const C = 2 * Math.PI * 38;
    const strings = `<svg class="strings" viewBox="0 0 600 260" preserveAspectRatio="none" aria-hidden="true">${SC.map((c, i) => `<line x1="0" x2="600" y1="${40 + i * 36}" y2="${40 + i * 36}" stroke="${c}" stroke-width="${3.2 - i * 0.4}" stroke-opacity=".5"/>`).join('')}<circle cx="470" cy="${40 + 2 * 36}" r="18" fill="${SC[3]}"/><circle cx="540" cy="${40 + 4 * 36}" r="18" fill="${SC[1]}"/><circle cx="400" cy="${40 + 1 * 36}" r="18" fill="${SC[4]}"/></svg>`;
    return `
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
        <div class="stat"><b>${totalStars}</b><small>z ${ALL.length * 3} hvězd</small></div>
      </div>
    </section>
    ${D.COURSES.map(c => `
      <section class="course">
        <div class="course-head"><h2>${esc(c.title)}</h2><p>${esc(c.desc)}</p></div>
        <div class="path">${c.lessons.map((l, i) => tile(l, i, nx)).join('')}</div>
      </section>`).join('')}`;
  };
  function tile(l, i, nx) {
    const st = S.stars[l.id] || 0, b = S.best[l.id];
    return `<button class="tile${st ? ' done' : ''}${l === nx ? ' next' : ''}" data-play="${l.id}">
      <span class="k"><i style="background:${kindColor(l)}"></i>${i + 1}. ${kindLabel(l)} · ${l.bpm} BPM</span>
      <h3>${esc(l.title)}</h3>
      <span class="inline">${stars(st)}${b != null ? `<span class="best">${Math.round(b * 100)} %</span>` : ''}</span>
    </button>`;
  }

  const lvDots = lv => `<span class="lv lv${lv}" title="${LVL[lv]}">${'<i></i>'.repeat(lv)}${'<i class="o"></i>'.repeat(5 - lv)}<span>${LVL[lv]}</span></span>`;
  // postup ve skladbě: kolik učebních celků má aspoň 1 hvězdu
  function pieceProgress(p) { const u = unitsOf(p); return { done: u.filter(x => (S.stars[x.id] || 0) > 0).length, all: u.length, whole: S.stars[u[u.length - 1].id] || 0 }; }
  const lessonRow = (l, custom) => {
    const lv = l.level || 1;
    return `<div class="row">
      ${pvBtn(l.id, l.title)}
      <button class="rmain" data-play="${esc(l.id)}">
        <h3>${esc(l.title)}</h3>
        <span class="meta">${l.composer ? esc(l.composer) + ' · ' : ''}${kindLabel(l)} · ${esc(l.bpm)} BPM · ${'●'.repeat(lv)}${'○'.repeat(3 - lv)}</span>
      </button>
      <span class="acts">${stars(S.stars[l.id] || 0)}${favBtn(l.id, l.title)}${custom ? `<button class="ibtn" data-edit="${esc(l.id)}" aria-label="Upravit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>` : ''}</span>
      <i class="pvbar" data-pvbar="${esc(l.id)}"></i>
    </div>`;
  };
  const HEART = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="${on ? 'var(--s0)' : 'none'}" stroke="${on ? 'var(--s0)' : 'currentColor'}" stroke-width="2" stroke-linejoin="round"/></svg>`;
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
    const id = L.db ? L.pid : L.id;
    if (!id || id.startsWith('ch-')) return;
    S.hist = [{ id, at: Date.now() }].concat((S.hist || []).filter(h => h.id !== id)).slice(0, 10);
    save();
  }
  const favList = () => Object.keys(S.fav).filter(id => DBI.has(id) || findLesson(id)).sort((a, b) => S.fav[b] - S.fav[a]);
  const lessonOf = id => (DBI.has(id) ? null : findLesson(id));
  const pieceRow = p => {
    const pr = pieceProgress(p), wid = unitsOf(p).slice(-1)[0].id;
    const extra = p.kind === 'chords' ? ` · ${(p.chs || []).map(chordName).join(' ')}` : `${p.ch ? ' · akordy' : ''}${p.tune ? ' · drop D' : ''}`;
    return `<div class="row">
      ${pvBtn(wid, p.t)}
      <button class="rmain" data-piece="${esc(p.id)}">
        <h3>${esc(p.t)}</h3>
        <span class="meta">${esc(p.c)} · ${lvDots(p.lv)} · ${p.ta ? '≈ ' : ''}${p.bpm} BPM · ${fmtTime(p.sec)}${extra}</span>
      </button>
      <span class="acts">${pr.done ? `<span class="prog" title="Naučené celky">${pr.done}/${pr.all}</span>` : ''}${stars(pr.whole)}${favBtn(p.id, p.t)}</span>
      <i class="pvbar" data-pvbar="${esc(wid)}"></i>
    </div>`;
  };
  const anyRow = id => { const p = DBI.get(id); if (p) return pieceRow(p); const l = lessonOf(id); return l ? lessonRow(l, !!l.custom) : ''; };
  const CATS = [
    ['klasika', 'Klasika', 'Bach, Mozart, Beethoven, Chopin, Händel, Vivaldi a další. Celé skladby upravené pro kytaru (melodie + basy), tempo originální.'],
    ['rock', 'Rock', 'Klasiky rocku: akordy a stavba písně (sloka, refrén…). Melodie a text kvůli autorským právům nejsou.'],
    ['blues', 'Blues', 'Bluesové standardy (12 a 8 taktů) a shuffle doprovod.'],
    ['fav', 'Oblíbené', 'Skladby označené srdíčkem.'],
    ['hist', 'Historie', 'Posledních 10 hraných skladeb.'],
  ];
  const DBF = { cat: 'klasika', q: '', lv: 0, comp: '', n: 40 };
  const inCat = c => DB.filter(p => (p.cat || 'klasika') === c);
  const catCount = c => (c === 'fav' ? favList().length : c === 'hist' ? (S.hist || []).length : inCat(c).length);
  const composersOf = c => { const l = inCat(c), n = {}; l.forEach(p => { n[p.c] = (n[p.c] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b)); };
  function dbFiltered() {
    const toks = norm(DBF.q).split(/[^a-z0-9]+/).filter(Boolean);
    return inCat(DBF.cat).filter(p => (!DBF.lv || p.lv === DBF.lv) && (!DBF.comp || p.c === DBF.comp) && toks.every(t => p.k.includes(t.length > 5 ? t.slice(0, -2) : t)));
  }
  function dbListHTML() {
    if (DBF.cat === 'fav') {
      const l = favList();
      return l.length ? `<div class="list">${l.map(anyRow).join('')}</div>` : '<p class="empty">Zatím nic. Klikni na srdíčko u skladby a objeví se tady.</p>';
    }
    if (DBF.cat === 'hist') {
      const l = (S.hist || []).filter(h => DBI.has(h.id) || lessonOf(h.id));
      return l.length ? `<div class="list">${l.map(h => anyRow(h.id)).join('')}</div>` : '<p class="empty">Zatím jsi nic nehrál. Tady uvidíš posledních 10 skladeb.</p>';
    }
    const list = dbFiltered();
    if (!list.length) return '<p class="empty">Nic takového tu není. Zkus jiné slovo nebo jinou obtížnost.</p>';
    return `<div class="list">${list.slice(0, DBF.n).map(pieceRow).join('')}</div>
      ${list.length > DBF.n ? `<button class="btn ghost more" id="dbMore">Zobrazit další (${list.length - DBF.n})</button>` : ''}`;
  }
  function filtersHTML() {
    if (DBF.cat === 'fav' || DBF.cat === 'hist') return '';
    const comps = composersOf(DBF.cat), who = DBF.cat === 'klasika' ? 'skladatelé' : 'interpreti';
    return `<input type="search" id="dbQ" value="${esc(DBF.q)}" placeholder="${DBF.cat === 'klasika' ? 'Hledat skladbu nebo skladatele…' : 'Hledat píseň nebo interpreta…'}" aria-label="Hledat">
      <select id="dbComp" aria-label="${who}"><option value="">Všichni ${who}</option>${comps.map(c => `<option value="${esc(c)}"${c === DBF.comp ? ' selected' : ''}>${esc(c)} (${inCat(DBF.cat).filter(p => p.c === c).length})</option>`).join('')}</select>
      <div class="seg" id="dbLv" role="group" aria-label="Obtížnost">${[0, 1, 2, 3, 4, 5].map(v => `<button data-lv="${v}" aria-pressed="${DBF.lv === v}">${v ? v + ' · ' + LVL[v] : 'Vše'}</button>`).join('')}</div>`;
  }
  function updList() { const el = $('#dbList'); if (el) el.innerHTML = dbListHTML(); }
  R.songs = () => {
    const cat = CATS.find(c => c[0] === DBF.cat);
    return `
      <div class="section-head"><div><h1>Písně a skladby</h1><p>Šipka pustí ukázku, název otevře skladbu, srdíčko ji přidá do oblíbených.</p></div>
      <button class="btn primary" id="newSong">+ Vlastní píseň</button></div>
      <section class="dbsec">
        <div class="seg cats" id="dbCat" role="tablist" aria-label="Kategorie">${CATS.map(([k, t]) => `<button role="tab" data-cat="${k}" aria-selected="${DBF.cat === k}" aria-pressed="${DBF.cat === k}">${k === 'fav' ? HEART(DBF.cat === k) : ''}${t} <span class="n">${catCount(k)}</span></button>`).join('')}</div>
        <p class="hint" id="dbHint">${esc(cat[2])}</p>
        <div class="filters" id="dbFilters">${filtersHTML()}</div>
        <div id="dbList">${dbListHTML()}</div>
      </section>
      <section class="card chat">
        <div class="head"><h2>Najdi skladbu</h2><span class="hint">${S.set.apiKey ? 'Claude AI zapnuto' : 'hledá v knihovně · AI se zapíná v Nastavení'}</span></div>
        <div id="chatLog" class="chat-log" aria-live="polite">${chatHTML()}</div>
        <form id="chatForm" class="chat-form"><input type="text" id="chatIn" autocomplete="off" placeholder="Např. Bach, Pro Elišku, Pink Floyd, lehké blues…" aria-label="Zpráva"><button class="btn primary">Poslat</button></form>
      </section>
      <h2 style="margin:32px 0 14px">Moje písně</h2>
      ${S.custom.length ? `<div class="list">${S.custom.map(l => lessonRow(l, true)).join('')}</div>` : '<p class="empty">Zatím žádné. Klikni na „Vlastní píseň“ a zapiš tóny nebo akordy.</p>'}`;
  };
  M.songs = () => {
    $('#newSong').onclick = () => editor(null);
    const log = $('#chatLog'); log.scrollTop = log.scrollHeight;
    $('#chatForm').onsubmit = e => { e.preventDefault(); const i = $('#chatIn'); chatSend(i.value); i.value = ''; };
    const bindFilters = () => {
      if (!$('#dbQ')) return;
      let qt = 0;
      $('#dbQ').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { DBF.q = e.target.value; DBF.n = 40; updList(); }, 150); };
      $('#dbComp').onchange = e => { DBF.comp = e.target.value; DBF.n = 40; updList(); };
      $('#dbLv').onclick = e => { const b = e.target.closest('[data-lv]'); if (!b) return; DBF.lv = +b.dataset.lv; DBF.n = 40; $('#dbLv').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); updList(); };
    };
    bindFilters();
    $('#dbCat').onclick = e => {
      const b = e.target.closest('[data-cat]'); if (!b || b.dataset.cat === DBF.cat) return;
      stopPreview();
      Object.assign(DBF, { cat: b.dataset.cat, q: '', comp: '', lv: 0, n: 40 });
      $('#dbCat').querySelectorAll('button').forEach(x => { const on = x === b; x.setAttribute('aria-selected', on); x.setAttribute('aria-pressed', on); });
      $('#dbHint').textContent = CATS.find(c => c[0] === DBF.cat)[2];
      $('#dbFilters').innerHTML = filtersHTML(); bindFilters(); updList();
    };
    $('#dbList').addEventListener('click', e => { if (e.target.closest('#dbMore')) { DBF.n += 60; updList(); } });
  };

  /* ---------- detail skladby: části a spojené celky ---------- */
  function pieceModal(pid) {
    const p = DBI.get(pid); if (!p) return;
    const u = unitsOf(p), nx = u.find(x => !(S.stars[x.id] > 0));
    const spb = 60 / p.bpm;
    const urow = x => {
      const sec = (barStart(p, x.b + 1) - barStart(p, x.a)) * spb;
      return `<div class="urow${x === nx ? ' next' : ''}${x.kind === 'whole' ? ' whole' : ''}">
        ${pvBtn(x.id, p.t + ' – ' + x.name, 'sm')}
        <div class="uinfo"><b>${esc(x.name)}</b><small>takty ${x.a}–${x.b} · ${fmtTime(sec)}${x === nx ? ' · <span class="acc">na řadě</span>' : ''}</small></div>
        ${stars(S.stars[x.id] || 0)}
        <button class="btn${x === nx ? ' primary' : ''}" data-play="${esc(x.id)}">Hrát</button>
        <i class="pvbar" data-pvbar="${esc(x.id)}"></i>
      </div>`;
    };
    const grp = (kinds, title, hint) => { const l = u.filter(x => kinds.includes(x.kind)); return l.length ? `<h3 class="ugrp">${title}</h3>${hint ? `<p class="hint">${hint}</p>` : ''}<div class="ulist">${l.map(urow).join('')}</div>` : ''; };
    const song = isSong(p), chordSong = p.kind === 'chords';
    const intro = chordSong
      ? 'Nejdřív si v diagramech níže nacvič akordy, pak hraj sekce písně zvlášť a nakonec celou píseň. Údery se počítají – brnkni, když akord dojede k čáře.'
      : `Nejdřív se nauč každou část zvlášť (klidně na 50 % a se zapnutým „Čekat na mě“), pak je spojuj do delších celků a nakonec zahraj celou skladbu.${p.tune === 'D' ? ' 6. strunu přelaď z E dolů na D.' : ''}`;
    const chs = chordSong ? `<h3 class="ugrp">Akordy v písni</h3><div class="chlist">${p.chs.map(n => `<button class="ccard mini" data-chordplay="${esc(n)}" aria-label="Přehrát akord ${esc(chordName(n))}"><b>${esc(chordName(n))}</b>${chordSVG(n)}</button>`).join('')}</div>` : '';
    const arr = p.ar ? ` Úprava pro kytaru (melodie + ${p.ar === 2 ? 'zjednodušený bas' : 'bas'}) a prstoklad: aplikace${p.orig ? ', originál ' + esc(p.orig.replace(/^for /, 'pro ')) : ''}${p.tr ? ', transponováno o ' + Math.abs(p.tr) + ' půltónů ' + (p.tr > 0 ? 'nahoru' : 'dolů') : ''}.` : ' Prstoklad navrhla aplikace.';
    const src = song
      ? `Akordy a stavba písně podle běžně publikovaných akordových zápisů, místy zjednodušené. Melodie ani text nejsou součástí (autorská práva). Tempo je přibližné podle nahrávky.${p.tip ? ' ' + esc(p.tip) : ''}`
      : p.src && p.src.includes('mutopia') ? `Zdroj: <a href="${esc(p.src)}" target="_blank" rel="noopener">Mutopia Project</a> · ${esc(p.lic || 'volná licence')}.${arr}` : esc(p.tip || '');
    openModal(`<div class="head"><div><h2>${esc(p.t)}</h2><p class="mute">${esc(p.c)}${p.y ? ' (' + esc(p.y) + ')' : ''}${p.op ? ' · ' + esc(p.op) : ''}</p></div><span class="inline">${favBtn(p.id, p.t)}<button class="ibtn" data-close aria-label="Zavřít">✕</button></span></div>
      <div class="pmeta">${lvDots(p.lv)}<span>${tempoTxt(p)}</span><span>${p.bars} taktů</span><span>${fmtTime(p.sec)}</span>${p.ch ? '<span>s akordovými tvary</span>' : ''}${p.tune ? '<span class="warn">ladění drop D</span>' : ''}</div>
      <p class="hint">${intro}</p>
      ${chs}
      ${grp(['part'], chordSong ? 'Sekce písně' : 'Části', '')}
      ${grp(['join', 'half'], 'Spojené celky', 'Hraj delší úseky vcelku, ať navazují.')}
      ${grp(['whole'], chordSong ? 'Celá píseň' : 'Celá skladba', '')}
      <p class="hint src">${src}</p>`);
  }

  function editor(id) {
    const l = id ? S.custom.find(x => x.id === id) : { title: '', kind: 'chords', bpm: 80, sig: 4, seq: '' };
    let kind = l.kind;
    openModal(`
      <div class="head"><h2>${id ? 'Upravit píseň' : 'Vlastní píseň'}</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      <label class="field">Název<input type="text" id="eTitle" value="${esc(l.title)}" placeholder="Moje píseň"></label>
      <div class="inline"><span class="seg" id="eKind"><button data-k="chords">Akordy</button><button data-k="notes">Tóny</button></span>
        <label class="sel">Tempo <input type="number" id="eBpm" min="30" max="220" value="${esc(l.bpm)}" style="width:84px"></label>
        <label class="sel">Takt <select id="eSig"><option value="4">4/4</option><option value="3">3/4</option><option value="2">2/4</option></select></label></div>
      <label class="field">Zápis<textarea id="eSeq" spellcheck="false" placeholder="G:4 C:4 D:4 G:4">${esc(l.seq)}</textarea></label>
      <p class="hint" id="eHelp"></p>
      <p class="hint" id="eErr" style="color:var(--bad)"></p>
      <div class="acts"><button class="btn primary" id="eTry">${PLAY_I}Uložit a hrát</button><button class="btn" id="eSave">Uložit</button>
      ${id ? '<button class="btn danger" id="eDel">Smazat</button>' : ''}</div>`);
    $('#eSig').value = String(l.sig || 4);
    const help = () => {
      document.querySelectorAll('#eKind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind));
      $('#eHelp').innerHTML = kind === 'chords'
        ? `Akordy oddělené mezerou. <code>Am:4</code> = jeden úder, akord trvá 4 doby. <code>G*4</code> = čtyři údery po jedné době. Dostupné: ${Object.keys(D.CHORDS).map(chordName).join(', ')}.`
        : `Tóny jménem <code>E4 G3 F#3</code> nebo polohou <code>2/3</code> (struna 2, pražec 3; struna 1 = tenká e, 6 = tlustá E). Délka v dobách: <code>C4:2</code>, <code>D4:.5</code>. Pauza: <code>r:1</code>. Melodie s basem najednou: <code>1/0:.5+5/3:1</code> (každý tón svou délku). ${S.set.czech ? 'Tón H piš jako B nebo H.' : ''}`;
    };
    help();
    $('#eKind').onclick = e => { const b = e.target.closest('button'); if (b) { kind = b.dataset.k; help(); } };
    const doSave = () => {
      const obj = { id: id || 'c' + Date.now(), title: $('#eTitle').value.trim() || 'Bez názvu', kind, bpm: clamp(parseInt($('#eBpm').value, 10) || 80, 30, 220), sig: parseInt($('#eSig').value, 10), seq: $('#eSeq').value.trim(), song: true, level: 1, custom: true, tip: 'Vlastní píseň.' };
      const ev = D.build(obj);
      if (ev.errors.length) { $('#eErr').textContent = 'Nerozumím: ' + ev.errors.slice(0, 6).join(', '); return null; }
      if (!ev.length) { $('#eErr').textContent = 'Zápis je prázdný.'; return null; }
      const i = S.custom.findIndex(x => x.id === obj.id);
      if (i >= 0) S.custom[i] = obj; else S.custom.push(obj);
      save(); closeModal(); if (view === 'songs') render();
      return obj;
    };
    $('#eSave').onclick = doSave;
    $('#eTry').onclick = () => { const o = doSave(); if (o) openLesson(o.id); };
    if (id) $('#eDel').onclick = () => confirmBox('Smazat píseň „' + l.title + '“?', 'Smazat', () => { S.custom = S.custom.filter(x => x.id !== id); save(); render(); });
  }

  R.chords = () => `
    <div class="section-head"><div><h1>Akordy</h1><p>Klikni na akord: poslechneš si ho, zkusíš ho zahrát do mikrofonu nebo spustíš cvičení.</p></div></div>
    ${D.CHORD_GROUPS.map((g, gi) => gi ? `<h2 class="cgrp">${g}</h2>
    <div class="cgrid">${D.CHORD_LIST.filter(c => c[3] === gi).map(([n]) => `<button class="ccard" data-chord="${n}"><b>${esc(chordName(n))}</b>${chordSVG(n)}<span class="stars-mini">${stars(S.stars['ch-' + n] || 0)}</span></button>`).join('')}</div>` : '').join('')}`;

  function chordModal(n) {
    openModal(`
      <div class="head"><h2>Akord ${esc(chordName(n))}</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
      <div class="big-diagram">${chordSVG(n)}
        <div class="match" style="flex:1;min-width:200px">
          <p class="hint">Čísla = prsty: 1 ukazovák, 2 prostředníček, 3 prsteníček, 4 malíček. × = strunu nehraj.</p>
          <div class="bar" id="mBar"><i></i></div>
          <p id="mTxt" class="mute">Zapni poslech a zahraj akord.</p>
        </div></div>
      <div class="acts"><button class="btn" id="mPlay">Přehrát</button><button class="btn" id="mLive">Poslouchat mě</button><button class="btn primary" id="mPractice">${PLAY_I}Procvičit</button></div>`);
    $('#mPlay').onclick = () => { AU.ensure(); AU.chord(D.CHORDS[n].frets, D.OPEN); };
    $('#mLive').onclick = async () => { if (await needMic()) { live = { name: n, sim: 0 }; $('#mLive').disabled = true; $('#mTxt').textContent = 'Poslouchám…'; } };
    $('#mPractice').onclick = () => {
      const id = 'ch-' + n;
      TEMP[id] = { id, title: 'Akord ' + chordName(n), kind: 'chords', bpm: 60, sig: 4, seq: Array(8).fill(n + ':4').join(' '), tip: 'Drž tvar akordu a na každý takt jednou brnkni.' };
      closeModal(); openLesson(id);
    };
  }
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
      ticks += `<line x1="${200 + r1 * Math.sin(a)}" y1="${210 - r1 * Math.cos(a)}" x2="${200 + r2 * Math.sin(a)}" y2="${210 - r2 * Math.cos(a)}" stroke="${Math.abs(c) <= 5 ? 'var(--ok)' : '#7d6a62'}" stroke-width="${big ? 3 : 1.6}"/>`;
    }
    return `
    <section class="tuner">
      <div><h1>Ladička</h1><p class="mute" style="margin-top:8px">Brnkni na jednu strunu a dolaď ji, až ručička zezelená.</p></div>
      <div class="dial"><svg viewBox="0 0 400 230" aria-hidden="true">
        <path d="M ${200 - 170 * Math.sin(0.873)} ${210 - 170 * Math.cos(0.873)} A 170 170 0 0 1 ${200 + 170 * Math.sin(0.873)} ${210 - 170 * Math.cos(0.873)}" fill="none" stroke="var(--panel2)" stroke-width="22" stroke-linecap="round"/>
        ${ticks}
        <text x="40" y="226" fill="#8f7b72" font-size="14">−50</text><text x="345" y="226" fill="#8f7b72" font-size="14">+50</text>
        <g id="tNeedle"><line x1="200" y1="210" x2="200" y2="52" stroke="var(--acc)" stroke-width="5" stroke-linecap="round"/></g>
        <circle cx="200" cy="210" r="10" fill="var(--ink)"/>
      </svg></div>
      <div class="t-note" id="tNote">–</div>
      <div class="t-read" id="tRead">${AU.micOn ? 'Poslouchám…' : ''}</div>
      <div class="lvl" style="width:min(100%,360px)" aria-hidden="true"><i id="tLvl"></i><b id="tGate"></b></div>
      <p class="hint" id="tDiag">${AU.micOn ? esc(AU.label || '') : ''}</p>
      ${AU.micOn ? '' : '<button class="btn primary" id="tMic">Zapnout mikrofon</button>'}
      <div class="t-strings">${TUNE.map((m, i) => `<button data-tone="${m}" style="--c:${SC[i]}">${strNames()[i]}<small>${noteName(m)}</small></button>`).join('')}</div>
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
    const lv = $('#tLvl'); lv.style.width = lvlPct(I.rms) + '%'; lv.style.background = I.rms > S.set.gate ? 'var(--s3)' : '#6b5148';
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
        <h3>Mikrofon</h3>
        <div class="lvl" aria-hidden="true"><i id="sLvl"></i><b id="sGateMark"></b></div>
        <div class="inline"><button class="btn" id="sMic">${AU.micOn ? 'Mikrofon běží' : 'Otestovat mikrofon'}</button><button class="btn" id="sAuto">Automaticky nastavit</button><span class="hint" id="sHeard">${AU.micOn ? '' : 'Zelený pruh ukazuje hlasitost, oranžová čárka je práh.'}</span></div>
        <label class="field">Vstup (mikrofon)<select id="sDev"><option value="">Výchozí mikrofon systému</option></select></label>
        <label class="field">Zesílení: <span id="sBoostV">${S.set.boost}×</span>
          <input type="range" id="sBoost" min="1" max="30" value="${S.set.boost}"></label>
        <p class="hint">Postup: zapni mikrofon, zahraj na strunu a sleduj zelený pruh. Má při hraní sahat přes oranžovou čárku, v tichu pod ni. Když je pruh pořád u nuly, vyber jiný vstup nebo zvyš zesílení. „Automaticky nastavit“ změří 2 s ticha a práh nastaví sám.</p>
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
        <p class="hint">Volitelné. S klíčem ti chat v Písních zapíše i skladby, které v knihovně nejsou. Klíč získáš na console.anthropic.com → API Keys (platí se podle spotřeby, jedna skladba stojí řádově jednotky korun). Klíč zůstává jen v tomhle zařízení a do exportu se neukládá.</p>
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
    $('#sExp').onclick = () => {
      const json = JSON.stringify(Object.assign({}, S, { set: Object.assign({}, S.set, { apiKey: '' }) }));
      openModal(`<div class="head"><h2>Export postupu</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
        <p class="hint">Zkopíruj text a vlož ho v druhém zařízení přes Import. Nebo si stáhni soubor.</p>
        <textarea id="xTxt" readonly>${esc(json)}</textarea>
        <div class="acts"><button class="btn primary" id="xCopy">Kopírovat</button><button class="btn" id="xDl">Stáhnout soubor</button></div>`);
      $('#xCopy').onclick = async () => { try { await navigator.clipboard.writeText(json); toast('Zkopírováno'); } catch (e) { $('#xTxt').select(); toast('Označeno – zkopíruj ručně'); } };
      $('#xDl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = 'stringrr-postup-' + dkey(new Date()) + '.json'; document.body.appendChild(a); a.click(); a.remove(); };
    };
    $('#sImp').onclick = () => {
      openModal(`<div class="head"><h2>Import postupu</h2><button class="ibtn" data-close aria-label="Zavřít">✕</button></div>
        <p class="hint">Vlož exportovaný text nebo vyber soubor. Současný postup se přepíše.</p>
        <textarea id="iTxt" placeholder="{&quot;stars&quot;: …}"></textarea>
        <input type="file" id="iFile" accept=".json,application/json">
        <div class="acts"><button class="btn primary" id="iGo">Načíst</button></div>`);
      $('#iFile').onchange = async e => { const f = e.target.files[0]; if (f) $('#iTxt').value = await f.text(); };
      $('#iGo').onclick = () => {
        try {
          const o = JSON.parse($('#iTxt').value);
          if (!o || typeof o !== 'object' || !o.stars) throw new Error();
          S = Object.assign(EMPTY(), o); const key = S.set.apiKey; S.set = Object.assign({}, DEF_SET, o.set || {}); S.set.apiKey = key;
          save(); closeModal(); toast('Postup načten'); render();
        } catch (err) { toast('Tohle nevypadá jako export ze STRINGRR.'); }
      };
    };
    $('#sReset').onclick = () => confirmBox('Smažou se hvězdy, XP, statistiky, historie i vlastní písně. Nastavení a oblíbené zůstanou.', 'Vymazat', () => { S = Object.assign(EMPTY(), { fav: S.fav, set: S.set }); save(); render(); toast('Postup vymazán'); });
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
    l.style.background = I.rms > S.set.gate ? 'var(--s3)' : '#6b5148';
    $('#sHeard').textContent = I.midi != null ? 'Slyším ' + noteName(Math.round(I.midi)) : I.rms > S.set.gate ? 'Slyším zvuk' : 'Ticho';
  }

  /* ================= chat: hledání a přidávání skladeb ================= */
  const CHAT = [{ who: 'bot', text: 'Ahoj! Napiš, co by sis chtěl zahrát – třeba „Bach“, „Pro Elišku“, „Pink Floyd“, „blues“ nebo „lehká klasika“. Najdu to v knihovně' + (S.set.apiKey ? ', a když tam není, zapíšu ti to.' : '. S klíčem Claude AI (Nastavení) ti umím zapsat i skladby, které v knihovně nejsou.'), songs: [] }];
  let chatBusy = false;
  const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const STOP = ['neco', 'chci', 'chtel', 'zahrat', 'pisen', 'pisnicku', 'skladbu', 'skladby', 'skladba', 'nejakou', 'nejaky', 'prosim', 'mam', 'hrat', 'lehkou', 'lehka', 'lehke', 'lehky', 'jednoduchou', 'jednoducha', 'jednoduche', 'snadnou', 'snadna', 'tezkou', 'tezka', 'tezke', 'tezsi', 'pokrocile', 'pokrocilou', 'kytaru', 'kytara', 'pro', 'ktera', 'kterou', 'dej', 'najdi', 'doporuc'];
  const dbItem = p => ({ dbid: p.id, title: p.t, composer: p.c, lv: p.lv, bpm: p.bpm, sec: p.sec });
  function localSearch(q) {
    const n = norm(q);
    const easy = /lehk|snadn|jednoduch|zacat/.test(n), hard = /tezk|pokroc|narocn/.test(n);
    const lvOk = p => (easy ? p.lv <= 2 : hard ? p.lv >= 4 : true);
    const pool = ALL.concat(S.custom);
    const toks = n.split(/[^a-z0-9]+/).filter(t => t.length >= 3 && !STOP.includes(t));
    const stem = t => (t.length > 5 ? t.slice(0, t.length - 2) : t); // „Mozarta“ → „mozar“
    // obecný dotaz („lehká klasika“, „těžká etuda“) → výběr z databáze podle obtížnosti
    if (toks.length && toks.every(t => /^(rock|blues)/.test(t))) {
      const c = toks[0].startsWith('rock') ? 'rock' : 'blues';
      return DB.filter(p => p.cat === c && lvOk(p)).sort((a, b) => a.d - b.d).slice(0, 10).map(dbItem);
    }
    if (toks.every(t => /klasik|klasic|vazn|etud/.test(t))) {
      if (!easy && !hard && !toks.length) return [];
      const et = toks.some(t => t.startsWith('etud'));
      const l = DB.filter(p => p.cat === 'klasika' && lvOk(p) && (!et || p.k.includes('etud')));
      return l.sort((a, b) => (b.f ? 1 : 0) - (a.f ? 1 : 0) || (hard ? b.d - a.d : a.d - b.d)).slice(0, 8).map(dbItem);
    }
    const les = pool.map(l => {
      const hay = norm([l.title, l.composer || '', l.keys || '', l.course ? l.course.title : ''].join(' '));
      return { l, sc: toks.reduce((a, t) => a + (hay.includes(stem(t)) ? 1 : 0), 0) };
    }).filter(x => x.sc > 0);
    const dbs = DB.filter(lvOk).map(p => ({ l: dbItem(p), d: p.d, sc: toks.reduce((a, t) => a + (p.k.includes(stem(t)) ? 1 : 0), 0) })).filter(x => x.sc > 0);
    dbs.sort((a, b) => b.sc - a.sc || a.d - b.d);
    les.sort((a, b) => b.sc - a.sc);
    return les.slice(0, 4).concat(dbs.slice(0, 10)).sort((a, b) => b.sc - a.sc).slice(0, 10).map(x => x.l);
  }
  function chatHTML() {
    return CHAT.map((m, mi) => `<div class="msg ${m.who}">${m.text ? `<p>${esc(m.text)}</p>` : ''}${m.songs.length ? `<div class="msg-songs">${m.songs.map((s, si) => `
      <div class="msong"><div><b>${esc(s.title)}</b><span class="meta">${esc(s.composer || '')}${s.composer ? ' · ' : ''}${s.dbid ? LVL[s.lv] + ' · ' + fmtTime(s.sec) : s.kind === 'chords' ? 'Akordy' : 'Tóny'} · ${esc(s.bpm)} BPM</span></div>
      ${s.dbid ? `<span class="inline">${pvBtn(unitsOf(DBI.get(s.dbid)).slice(-1)[0].id, s.title, 'sm')}<button class="btn" data-piece="${esc(s.dbid)}">Otevřít</button></span>` : s.id ? `<button class="btn" data-play="${esc(s.id)}">${PLAY_I}Hrát</button>` : `<button class="btn primary" data-add="${mi}:${si}">+ Přidat a hrát</button>`}</div>`).join('')}</div>` : ''}</div>`).join('') + (chatBusy ? '<div class="msg bot"><p class="mute">Zapisuji noty…</p></div>' : '');
  }
  function chatRender() { const log = $('#chatLog'); if (log) { log.innerHTML = chatHTML(); log.scrollTop = log.scrollHeight; } }

  let sdkP = null;
  const loadSDK = () => (sdkP = sdkP || import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk/+esm').then(m => m.default || m.Anthropic));
  const SONG_SCHEMA = {
    type: 'object', additionalProperties: false, required: ['reply', 'existing', 'songs'],
    properties: {
      reply: { type: 'string' },
      existing: { type: 'array', items: { type: 'string' } },
      songs: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['title', 'composer', 'kind', 'bpm', 'sig', 'seq', 'tip'],
        properties: { title: { type: 'string' }, composer: { type: 'string' }, kind: { type: 'string', enum: ['notes', 'chords'] }, bpm: { type: 'integer' }, sig: { type: 'integer' }, seq: { type: 'string' }, tip: { type: 'string' } } } },
    },
  };
  const SYSTEM = `Jsi učitel kytary v aplikaci STRINGRR pro samouka-začátečníka. Odpovídáš česky, krátce a přátelsky.
Uživatel hledá skladby ke cvičení. Když skladba už je v knihovně (seznam níže), dej její id do "existing". Když tam není, zapiš ji do "songs" (nejvýš 3 skladby).
Zapisuj jen díla volná autorsky (klasická hudba, lidové a tradiční písně). U skladeb chráněných autorským právem melodii nezapisuj – vysvětli to v "reply" a nabídni podobnou volnou skladbu.
Notový zápis pro "seq" (kind "notes"): tóny mezinárodně s oktávou, oddělené mezerou: C4 D#4 Bb3 F#3 (B = h, Bb = b). Délka v dobách za dvojtečkou: E4:2 D4:.5 (bez dvojtečky = 1 doba). Pauza: r:1. Rozsah kytary v 1. poloze E2 až C5, ideálně E3–G4; transponuj nebo posuň o oktávu, aby se to dalo hrát na prvních pražcích. Nejdřív zapiš jen hlavní téma nebo první frázi (16–60 tónů), zjednoduš ozdoby.
Basy: pokud skladba má basový hlas, VŽDY ho zapiš taky. Tóny hrané najednou spoj znakem + a každému dej vlastní délku, např. 1/0:.5+5/3:1 (melodie e struna prázdná osminu, bas C3 na struně A čtvrtku). Čas se posune o nejkratší délku ve skupině. Pro souzvuky používej zápis struna/pražec (struna 1 = tenká e, 6 = tlustá E), dva tóny nesmí být na stejné struně.
Akordový zápis (kind "chords"): Am:4 C:4 (jeden úder, akord trvá 4 doby) nebo G*4 (4 údery po jedné době). Povolené akordy: ${Object.keys(D.CHORDS).join(', ')}.
bpm = originální tempo skladby (uživatel si ho zpomalí sám), sig 2, 3 nebo 4. "tip" = jedna věta, jak skladbu cvičit. Noty piš pečlivě a správně – raději kratší úryvek bez chyb.
Knihovna obsahuje stovky celých skladeb velkých skladatelů upravených pro kytaru (obtížnost 1–5) a rockové a bluesové písně (akordy a stavba písně). Když se hodí, doporuč nejdřív je – přes "existing".`;
  async function askClaude(text) {
    const Anthropic = await loadSDK();
    const client = new Anthropic({ apiKey: S.set.apiKey, dangerouslyAllowBrowser: true });
    const lib = ALL.concat(S.custom).filter(l => l.song).map(l => `${l.id}: ${l.composer ? l.composer + ' – ' : ''}${l.title}`)
      .concat(DB.map(p => `${p.id}: ${p.c} – ${p.t} (${p.cat}, obtížnost ${p.lv}/5)`)).join('\n');
    const hist = CHAT.slice(1).slice(-8).filter(m => m.text).map(m => ({ role: m.who === 'me' ? 'user' : 'assistant', content: m.text }));
    if (!hist.length || hist[hist.length - 1].role !== 'user') hist.push({ role: 'user', content: text });
    const messages = [{ role: 'user', content: `Knihovna aplikace (id: název):\n${lib}` }, { role: 'assistant', content: 'Rozumím, knihovnu znám.' }].concat(hist);
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await client.beta.messages.create({
        model: 'claude-opus-5-5', max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SONG_SCHEMA } },
        system: SYSTEM, messages,
      });
      if (res.stop_reason === 'refusal') return { reply: 'Tohle bohužel zapsat nemůžu. Zkus jinou skladbu.', existing: [], songs: [] };
      const tb = res.content.find(b => b.type === 'text');
      if (!tb) throw new Error('prázdná odpověď');
      const out = JSON.parse(tb.text);
      const bad = [];
      out.songs = (out.songs || []).filter(s => {
        const ev = D.build(s);
        if (ev.errors.length || !ev.length) { bad.push(`${s.title}: ${ev.errors.slice(0, 5).join(', ') || 'prázdný zápis'}`); return false; }
        return true;
      });
      if (!bad.length || attempt === 1) {
        if (bad.length) out.reply += ' (Některý zápis se nepovedl, zkus se zeptat znovu.)';
        return out;
      }
      messages.push({ role: 'assistant', content: tb.text }, { role: 'user', content: 'Tyhle zápisy aplikace nepřečetla, oprav je a vrať celou odpověď znovu: ' + bad.join('; ') });
    }
  }
  async function chatSend(text) {
    text = text.trim(); if (!text || chatBusy) return;
    CHAT.push({ who: 'me', text, songs: [] });
    const found = localSearch(text);
    if (!S.set.apiKey) {
      CHAT.push(found.length
        ? { who: 'bot', text: 'Tohle mám v knihovně:', songs: found }
        : { who: 'bot', text: 'V knihovně jsem nic takového nenašel. Abych ti skladbu zapsal, vlož v Nastavení klíč Claude AI. Mezitím zkus třeba „Mozart“, „Beethoven“, „rock“ nebo „blues“.', songs: [] });
      chatRender(); return;
    }
    chatBusy = true; chatRender();
    try {
      const out = await askClaude(text);
      const ex = (out.existing || []).map(id => (DBI.has(id) ? dbItem(DBI.get(id)) : findLesson(id))).filter(Boolean);
      CHAT.push({ who: 'bot', text: out.reply, songs: ex.concat(out.songs || []) });
    } catch (e) {
      const st = e && e.status;
      CHAT.push({ who: 'bot', text: st === 401 ? 'Klíč Claude AI nefunguje – zkontroluj ho v Nastavení.' : st === 429 ? 'Moc požadavků najednou, zkus to za chvíli.' : !navigator.onLine ? 'Jsi offline. AI potřebuje internet.' : 'Nepovedlo se spojit s Claude AI (' + ((e && e.message) || 'chyba') + ').', songs: found });
    }
    chatBusy = false; chatRender();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    const [mi, si] = b.dataset.add.split(':').map(Number);
    const s = CHAT[mi] && CHAT[mi].songs[si]; if (!s) return;
    const obj = { id: 'c' + Date.now(), title: s.title, composer: s.composer, kind: s.kind, bpm: clamp(s.bpm, 30, 220), sig: s.sig || 4, seq: s.seq, tip: s.tip, song: true, custom: true, level: 2 };
    S.custom.push(obj); save();
    CHAT[mi].songs[si] = obj; chatRender();
    openLesson(obj.id);
  });

  /* ================= přehrávač ================= */
  const player = $('#player'), cv = $('#hw'), g = cv.getContext('2d');
  let CW = 0, CH = 0, P = null, wake = null;
  function sizeCanvas() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    CW = r.width; CH = r.height;
    cv.width = Math.max(1, Math.round(CW * dpr)); cv.height = Math.max(1, Math.round(CH * dpr));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const cvObs = new ResizeObserver(sizeCanvas); cvObs.observe(cv);
  const lockOn = async () => { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; } };
  const lockOff = () => { try { if (wake) wake.release(); } catch (e) { /* */ } wake = null; };

  function setChip(id, on) { $(id).setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function syncCtrl() {
    setChip('#pWait', S.set.wait); setChip('#pMetro', S.set.metro); setChip('#pDemo', P && P.demo);
    $('#pSpeed').value = String(S.set.speed);
    $('#pPlay').innerHTML = P && P.playing ? PAUSE_I : PLAY_I;
  }

  let opening = 0;
  async function openLesson(id) {
    stopPreview();
    const L = findLesson(id); if (!L) return;
    const tok = ++opening;
    let ev;
    try { ev = await lessonEvents(L); } catch (e) { toast('Skladbu se nepodařilo načíst' + (navigator.onLine ? '.' : ' – jsi offline a tahle skladba ještě není uložená.')); return; }
    if (tok !== opening) return;
    if (!ev.length) { toast('Lekce je prázdná.'); return; }
    closeModal(); pushHist(L);
    const end = Math.max(...ev.map(e => e.t + e.d));
    P = { L, ev, hasGroups: ev.some(e => e.kind === 'g'), hasLabs: ev.some(e => e.lab), end, bars: barLines(L, end), demo: false, practice: 0, fx: [], parts: [] };
    $('#pTitle').textContent = L.title;
    $('#pSub').textContent = L.db ? `${L.db.c} · ${LVL[L.db.lv]} · ${L.bpm} BPM` : (L.course ? L.course.title + ' · ' : '') + kindLabel(L) + ' · ' + L.bpm + ' BPM';
    player.hidden = false; document.body.style.overflow = 'hidden';
    sizeCanvas(); resetRun(); syncCtrl(); startCard();
  }
  function resetRun() {
    const sig = P.L.sig || 4;
    Object.assign(P, { beat: -sig, nextClick: -sig, playing: false, started: false, done: false, waiting: false, score: 0, hits: 0, miss: 0, perfect: 0, combo: 0, maxCombo: 0, usedOnset: 0, fx: [], parts: [], asideKey: '', usedWait: S.set.wait });
    P.ev.forEach(e => { e.st = 0; e.openAt = 0; e.hitAt = 0; });
  }
  function center(html) { $('#pCenter').innerHTML = html; }
  function startCard(err) {
    const L = P.L;
    center(`<div class="p-card">
      <h2>${esc(L.title)}</h2>
      <p>${esc(L.tip || '')}</p>
      <p class="hint">${L.kind === 'chords' ? 'Barevný blok = akord. Brnkni ve chvíli, kdy dojede k čáře.' : 'Kolečko = tón. Číslo je pražec, barva a řádek je struna. Brnkni, když kolečko dojede k čáře.'}</p>
      ${err ? `<p style="color:var(--bad)">${esc(err)}</p>` : ''}
      <div class="acts"><button class="btn primary" data-act="go">${PLAY_I}Začít</button><button class="btn" data-act="demo">Poslechnout ukázku</button></div>
    </div>`);
  }
  async function go(demo) {
    AU.ensure();
    P.demo = !!demo;
    if (!P.demo && !(await AU.startMic().then(() => true, e => { startCard(micMessage(e)); return false; }))) return;
    resetRun(); P.demo = !!demo; center(''); P.playing = true; P.started = true; lockOn(); syncCtrl();
  }
  function pause() {
    if (!P || !P.playing) return;
    P.playing = false; lockOff(); flushPractice(); syncCtrl();
    center(`<div class="p-card"><h2>Pauza</h2><div class="acts"><button class="btn primary" data-act="resume">${PLAY_I}Pokračovat</button><button class="btn" data-act="restart">Od začátku</button></div></div>`);
  }
  function resume() { AU.ensure(); center(''); P.playing = true; lockOn(); syncCtrl(); }
  function togglePlay() {
    if (!P) return;
    if (!P.started || P.done) go(P.demo); else if (P.playing) pause(); else resume();
  }
  function restart() { const d = P.demo; flushPractice(); resetRun(); P.demo = d; center(''); go(d); }
  function flushPractice() { if (P && P.practice > 1) { addPractice(Math.round(P.practice)); P.practice = 0; } }
  function closePlayer() {
    if (!P) return;
    P.playing = false; flushPractice(); lockOff();
    player.hidden = true; document.body.style.overflow = ''; P = null; render();
  }

  player.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'go') go(false);
    else if (a === 'demo') go(true);
    else if (a === 'resume') resume();
    else if (a === 'restart') restart();
    else if (a === 'slower') { S.set.speed = Math.max(0.25, +(S.set.speed - 0.15).toFixed(2)); const o = [...$('#pSpeed').options].map(x => +x.value).filter(v => v <= S.set.speed); S.set.speed = o.length ? o[o.length - 1] : 0.25; save(); syncCtrl(); restart(); }
    else if (a === 'next') { const n = nextOf(P.L); closePlayer(); if (n) openLesson(n); }
    else if (a === 'back') closePlayer();
  });
  $('#pBack').onclick = closePlayer;
  $('#pPlay').onclick = togglePlay;
  $('#pRestart').onclick = () => { if (P) restart(); };
  $('#pSpeed').onchange = e => { S.set.speed = +e.target.value; save(); };
  $('#pWait').onclick = () => { S.set.wait = !S.set.wait; if (S.set.wait && P) P.usedWait = true; save(); syncCtrl(); toast(S.set.wait ? 'Hra počká, až zahraješ správně' : 'Hra jede v tempu'); };
  $('#pMetro').onclick = () => { S.set.metro = !S.set.metro; save(); syncCtrl(); };
  $('#pDemo').onclick = () => {
    if (!P) return;
    const d = !P.demo; flushPractice(); resetRun(); P.demo = d; syncCtrl();
    if (d) go(true); else startCard();
  };
  document.addEventListener('keydown', e => {
    if (!modal.hidden && e.key === 'Escape') { closeModal(); return; }
    if (!P || player.hidden) return;
    if (e.target.closest('select, input, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'Escape') closePlayer();
    else if (e.key === 'r' || e.key === 'R') restart();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  function playEv(e) {
    if (e.kind === 'g') e.parts.forEach((q, i) => AU.note(q.m, i * 0.01, i ? 0.4 : 0.55));
    else if (e.kind === 'n') AU.note(e.m, 0, 0.55);
    else AU.chord(D.CHORDS[e.chord].frets, D.OPEN);
  }

  // Souzvuk: musí přijít nový úder a ve spektru musí znít všechny tóny (melodie i bas).
  let BASS_THR = 0.08;
  function groupOk(e, I) {
    if (!(I.onset > P.usedOnset && I.onset >= e.openAt - 150)) { if (P.dbg) e.dbg = 'onset'; return false; }
    if (!I.fresh || I.rms < S.set.gate * 0.7) { if (P.dbg) e.dbg = 'quiet'; return false; }
    const st = S.set.strict, top = e.parts[0];
    // melodie: nově zazněla její tónina (chroma); opakovaně udeřený znějící tón stačí udeřit
    const heard = I.midi != null && ((Math.round(I.midi) - top.m) % 12 === 0);
    if (!top.ring && !heard && I.fresh[top.m % 12] < (st ? 0.35 : 0.22)) { if (P.dbg) e.dbg = 'mel' + I.fresh[top.m % 12].toFixed(2); return false; }
    // basy a vnitřní hlasy: nová energie přímo na jejich základní frekvenci
    const lows = e.parts.slice(1).map(q => (q.ring ? (AU.presentAt(q.m) ? 1 : 0) : AU.freshAt(q.m)));
    if (P.dbg) e.dbg = lows.map(v => v.toFixed(2)).join('/');
    return lows.every(v => v >= (st ? 0.15 : BASS_THR));
  }
  function matches(e, I) {
    if (!I || !AU.micOn) return false;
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
    return chordOk(e.chord, I.chroma);
  }

  function laneY(s) { const top = Math.max(P && P.hasLabs ? 66 : 48, CH * 0.14), bot = Math.max(34, CH * 0.1); return top + (5 - s) * ((CH - top - bot) / 5); }
  function hitX() { return Math.round(clamp(CW * 0.2, 64, 190)); }

  function hit(e, I, dtSec, now) {
    e.st = 1; e.hitAt = now; P.usedOnset = I.onset;
    const perfect = !P.waiting && Math.abs(dtSec) < 0.1;
    P.hits++; if (perfect) P.perfect++;
    P.combo++; P.maxCombo = Math.max(P.maxCombo, P.combo);
    P.score += Math.round((perfect ? 100 : 70) * (1 + Math.min(P.combo, 20) * 0.05));
    const y = e.kind === 'n' ? laneY(e.s) : CH / 2, col = e.kind === 'n' ? SC[e.s] : '#ff6b4a';
    P.fx.push({ txt: perfect ? 'Perfektní!' : dtSec < 0 ? 'Brzy' : 'Dobře', col: perfect ? '#4ee59a' : '#ffd23f', y, t: now });
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160; P.parts.push({ x: hitX(), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col }); }
  }
  function miss(e, now) {
    e.st = 2; P.miss++; P.combo = 0;
    P.fx.push({ txt: 'Vedle', col: '#ff5468', y: e.kind === 'n' ? laneY(e.s) : CH / 2, t: now });
  }

  function step(dt, I, now) {
    const L = P.L, sig = L.sig || 4, bps = (L.bpm * S.set.speed) / 60;
    const slow = L.kind === 'chords' || P.hasGroups;
    const winB = (slow ? 0.32 : 0.24) * bps;
    const latB = (S.set.latency / 1000) * bps;
    const lateB = (slow ? 0.3 : 0.06) * bps; // rozpoznání akordu / souzvuku potřebuje delší okno
    let nb = P.beat + dt * bps;
    P.waiting = false;
    if (S.set.wait && !P.demo) {
      const nx = P.ev.find(e => e.st === 0);
      if (nx && nb >= nx.t) { nb = Math.max(P.beat, nx.t); P.waiting = true; }
    }
    if (nb >= P.nextClick) {
      let k = P.nextClick; while (nb >= P.nextClick) { k = P.nextClick; P.nextClick++; }
      if (S.set.metro || k < 0) AU.click(((k % sig) + sig) % sig === 0, S.set.clickVol);
    }
    if (P.demo) {
      for (const e of P.ev) { if (e.st === 0 && e.t <= nb) { playEv(e); e.st = 3; e.hitAt = now; } }
    } else {
      const lb = nb - latB;
      for (const e of P.ev) {
        if (e.st !== 0) continue;
        const ref = S.set.wait ? nb : lb;
        if (ref < e.t - winB) break;
        if (!e.openAt) e.openAt = now;
        if (matches(e, I)) {
          // čas úderu měříme od nástupu tónu (onset), ne od okamžiku rozpoznání
          const ago = now - I.onset < 600 ? (now - I.onset) / 1000 : 0;
          hit(e, I, (lb - e.t) / bps - ago, now); continue;
        }
        if (!S.set.wait && lb > e.t + winB + lateB) miss(e, now);
      }
    }
    P.beat = nb;
    if (P.beat > P.end + 0.6 && P.ev.every(e => e.st !== 0)) finish();
  }

  function nextOf(L) {
    if (L.db) { const u = unitsOf(L.db), i = u.findIndex(x => x.id === L.id); return i >= 0 && i + 1 < u.length ? u[i + 1].id : null; }
    const i = ALL.indexOf(L); return i >= 0 && i < ALL.length - 1 ? ALL[i + 1].id : null;
  }
  function finish() {
    P.done = true; P.playing = false; lockOff(); flushPractice(); syncCtrl();
    if (P.demo) {
      center(`<div class="p-card"><h2>Ukázka skončila</h2><p>Teď ty. Zkus to klidně pomaleji nebo se zapnutým „Čekat na mě“.</p>
        <div class="acts"><button class="btn primary" data-act="go">${PLAY_I}Hrát</button><button class="btn" data-act="demo">Znovu poslechnout</button></div></div>`);
      P.demo = false; syncCtrl();
      return;
    }
    const total = P.ev.length, acc = P.hits / total;
    const st = acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 ? 1 : 0;
    const id = P.L.id;
    const newBest = !(S.best[id] >= acc);
    S.best[id] = Math.max(S.best[id] || 0, acc);
    S.stars[id] = Math.max(S.stars[id] || 0, st);
    S.xp += Math.round(P.score / 10);
    save();
    const head = ['Zkus to znovu', 'Skoro!', 'Dobrá práce', 'Paráda!'][st];
    const hasNext = !!nextOf(P.L);
    center(`<div class="p-card" style="text-align:center">
      ${stars(st, 'big-stars')}
      <h2>${head}</h2>
      <div class="nums"><div><b>${Math.round(acc * 100)} %</b><small>přesnost</small></div><div><b>${P.score}</b><small>bodů</small></div><div><b>${P.maxCombo}</b><small>nejdelší série</small></div></div>
      <p class="hint">${P.hits} z ${total} trefeno · ${P.perfect} perfektně${P.usedWait ? ' · s čekáním' : ''}${newBest && acc > 0 ? ' · nový rekord' : ''}</p>
      <div class="acts" style="justify-content:center">
        <button class="btn primary" data-act="restart">Znovu</button>
        ${st < 2 && S.set.speed > 0.25 ? '<button class="btn" data-act="slower">Pomaleji</button>' : ''}
        ${hasNext && st > 0 ? `<button class="btn" data-act="next">${P.L.db ? 'Další část' : 'Další lekce'}</button>` : ''}
        <button class="btn ghost" data-act="back">Zpět</button>
      </div></div>`);
  }

  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function draw(now, dt) {
    const W = CW, H = CH; if (!W || !H) return;
    g.clearRect(0, 0, W, H);
    const hx = hitX(), ppb = clamp(W * 0.13, 70, 170), beat = P.beat, sig = P.L.sig || 4;
    const X = b => hx + (b - beat) * ppb;
    const yTop = laneY(5), yBot = laneY(0), gap = (yBot - yTop) / 5;
    const r = clamp(gap * 0.4, 10, 20);
    // minulost
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, hx, H);
    // doby a takty
    const b0 = Math.floor(beat - hx / ppb), b1 = Math.ceil(beat + (W - hx) / ppb);
    g.font = '600 11px Rubik, system-ui, sans-serif'; g.textAlign = 'center';
    g.strokeStyle = 'rgba(255,240,230,.07)'; g.lineWidth = 1;
    for (let b = b0; b <= b1; b++) { const x = X(b); g.beginPath(); g.moveTo(x, yTop - r - 4); g.lineTo(x, yBot + r + 4); g.stroke(); }
    g.strokeStyle = 'rgba(255,240,230,.22)'; g.lineWidth = 2; g.fillStyle = 'rgba(255,240,230,.35)';
    for (const bl of P.bars) {
      if (bl.t < b0 - 1 || bl.t > b1 + 1) continue;
      const x = X(bl.t);
      g.beginPath(); g.moveTo(x, yTop - r - 4); g.lineTo(x, yBot + r + 4); g.stroke();
      if (bl.n) g.fillText(String(bl.n), x, yBot + r + 16);
    }
    // akordové tvary: štítek nad strunami po dobu, kdy se dá hrát z tvaru
    if (P.hasLabs) {
      const yl = yTop - r - 16;
      g.font = `800 ${Math.round(clamp(r * 0.8, 12, 16))}px Rubik, system-ui, sans-serif`;
      for (const e of P.ev) {
        if (!e.lab || e.labEnd < b0 - 1 || e.t > b1 + 1) continue;
        const x = X(e.t), xe = Math.max(x + 30, X(e.labEnd) - 6), nm = chordName(e.lab), tw = g.measureText(nm).width + 16;
        g.strokeStyle = 'rgba(255,107,74,.55)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x + tw, yl); g.lineTo(xe, yl); g.lineTo(xe, yl + 6); g.stroke();
        g.fillStyle = '#ff6b4a'; rr(x - 2, yl - 10, tw, 20, 10); g.fill();
        g.fillStyle = '#2a0d05'; g.textAlign = 'center'; g.fillText(nm, x - 2 + tw / 2, yl + 1);
      }
      g.font = '600 11px Rubik, system-ui, sans-serif'; g.fillStyle = 'rgba(255,240,230,.35)';
    }
    // struny
    for (let s = 0; s < 6; s++) {
      const y = laneY(s);
      g.strokeStyle = SC[s]; g.globalAlpha = 0.5; g.lineWidth = 3.4 - s * 0.42;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.globalAlpha = 1;
    }
    // čára úderu
    const pulse = P.waiting ? 0.5 + 0.5 * Math.sin(now / 160) : 0;
    g.strokeStyle = P.waiting ? `rgba(255,107,74,${0.6 + pulse * 0.4})` : 'rgba(255,240,230,.85)';
    g.lineWidth = P.waiting ? 5 : 3;
    g.beginPath(); g.moveTo(hx, yTop - r - 8); g.lineTo(hx, yBot + r + 8); g.stroke();
    // události
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = P.ev.length - 1; i >= 0; i--) {
      const e = P.ev[i];
      if (e.t + e.d < b0 - 1 || e.t > b1 + 1) continue;
      const x = X(e.t), xe = X(e.t + e.d);
      const age = e.hitAt ? (now - e.hitAt) / 1000 : 0;
      const note = (s, f, xEnd) => {
        const y = laneY(s), col = SC[s];
        if (xEnd - x > r * 2.2) { g.fillStyle = e.st === 2 ? 'rgba(120,100,95,.25)' : col + '44'; rr(x, y - r * 0.32, xEnd - x - 6, r * 0.64, r * 0.32); g.fill(); }
        let rad = r;
        if (e.st === 1 || e.st === 3) rad = r * (1 + Math.max(0, 0.4 - age) * 1.2);
        g.fillStyle = e.st === 2 ? '#5a4a45' : col;
        if (e.st === 1 || e.st === 3) { g.shadowColor = col; g.shadowBlur = 18; }
        g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
        if (e.st === 1) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
        g.fillStyle = e.st === 2 ? '#b9a79e' : '#1b0f0a';
        g.font = `800 ${Math.round(r * 1.05)}px Rubik, system-ui, sans-serif`;
        g.fillText(String(f), x, y + 1);
      };
      if (e.kind === 'g') {
        // svislá spojnice = hraj najednou
        const ys = e.parts.map(q => laneY(q.s));
        g.strokeStyle = e.st === 2 ? '#5a4a45' : 'rgba(255,240,230,.55)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, Math.min(...ys)); g.lineTo(x, Math.max(...ys)); g.stroke();
        for (const q of e.parts) note(q.s, q.f, X(e.t + q.d));
      } else if (e.kind === 'n') {
        note(e.s, e.f, xe);
      } else {
        const w = clamp(r * 2.4, 30, 48), top = yTop - r, h = yBot - yTop + r * 2;
        if (xe - x > w + 8) { g.fillStyle = e.st === 2 ? 'rgba(120,100,95,.15)' : 'rgba(255,107,74,.13)'; rr(x, top, xe - x - 6, h, 10); g.fill(); }
        g.fillStyle = e.st === 2 ? '#5a4a45' : e.st === 1 || e.st === 3 ? '#ffd1c4' : '#ff6b4a';
        if (e.st === 1) { g.shadowColor = '#ff6b4a'; g.shadowBlur = 24; }
        rr(x - w / 2, top, w, h, 12); g.fill(); g.shadowBlur = 0;
        const ch = D.CHORDS[e.chord];
        ch.frets.forEach((f, s) => {
          const y = laneY(s);
          g.fillStyle = f < 0 ? 'rgba(27,15,10,.35)' : '#1b0f0a';
          g.font = `800 ${Math.round(r * 0.85)}px Rubik, system-ui, sans-serif`;
          g.fillText(f < 0 ? '×' : String(f), x, y + 1);
        });
        g.font = `800 ${Math.round(clamp(r * 1.1, 14, 22))}px Rubik, system-ui, sans-serif`;
        g.fillStyle = e.st === 2 ? '#8f7b72' : '#f7efe9';
        g.fillText(chordName(e.chord), x, top - 14);
      }
    }
    // jména strun
    g.font = '800 13px Rubik, system-ui, sans-serif';
    strNames().forEach((n, s) => {
      const y = laneY(s);
      g.fillStyle = '#17110f'; g.beginPath(); g.arc(18, y, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = SC[s]; g.fillText(n, 18, y + 1);
    });
    // částice a texty
    for (const p of P.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt * 1.6; }
    P.parts = P.parts.filter(p => p.life > 0);
    for (const p of P.parts) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 3, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    P.fx = P.fx.filter(f => now - f.t < 900);
    g.font = '800 18px Rubik, system-ui, sans-serif';
    for (const f of P.fx) {
      const a = (now - f.t) / 900;
      g.globalAlpha = 1 - a; g.fillStyle = f.col;
      g.fillText(f.txt, hx + 50, f.y - 26 - a * 30);
    }
    g.globalAlpha = 1;
    if (P.waiting) {
      g.font = '600 14px Rubik, system-ui, sans-serif'; g.fillStyle = '#ff6b4a';
      g.fillText('Čekám, až zahraješ…', hx + 90, yBot + r + 16);
    }
    // odpočet
    const cnt = $('#pCenter');
    if (P.playing && beat < 0) {
      const n = Math.ceil(-beat);
      if (cnt.dataset.n !== String(n)) { cnt.dataset.n = String(n); cnt.innerHTML = `<div class="count">${n}</div>`; }
    } else if (cnt.dataset.n) { delete cnt.dataset.n; if (P.playing) cnt.innerHTML = ''; }
  }

  function hud(I) {
    $('#pScore').textContent = P.score;
    $('#pCombo').textContent = P.combo >= 5 ? '×' + P.combo : '';
    $('#pProg').style.width = clamp(P.beat / P.end, 0, 1) * 100 + '%';
    if (I && AU.micOn) {
      $('#pLevel').style.width = lvlPct(I.rms) + '%';
      let txt = '—';
      if (P.L.kind === 'chords') { if (I.rms > S.set.gate && I.chroma) txt = chordName(chordGuess(I.chroma).name); }
      else if (I.midi != null) txt = noteName(Math.round(I.midi));
      $('#pHeard').textContent = txt;
    } else $('#pHeard').textContent = P.demo ? 'Ukázka' : '—';
    // panel vpravo dole
    const cur = P.ev.find(e => e.st === 0) || P.ev[P.ev.length - 1];
    const i = P.ev.indexOf(cur), nxt = P.ev.slice(i + 1).find(e => (e.kind === 'c' ? e.chord !== cur.chord : true));
    const key = i + (S.set.czech ? 'c' : 'e');
    if (key !== P.asideKey) {
      P.asideKey = key;
      const a = $('#pAside');
      if (cur.kind === 'c') a.innerHTML = `<div class="now">${chordSVG(cur.chord)}<div class="lab">${esc(chordName(cur.chord))}</div></div>${nxt ? `<div class="nx">${chordSVG(nxt.chord)}<div class="lab">pak ${esc(chordName(nxt.chord))}</div></div>` : ''}`;
      else {
        const shape = cur.cl && D.CHORDS[cur.cl] ? `<div class="now">${chordSVG(cur.cl)}<div class="lab">Tvar ${esc(chordName(cur.cl))}</div></div>` : '';
        if (cur.kind === 'g') a.innerHTML = shape + `<div class="fb">${fretSVG(cur.parts)}<div class="lab">Najednou: ${cur.parts.map(q => noteName(q.m)).join(' + ')}</div></div>`;
        else a.innerHTML = shape + `<div class="fb">${fretSVG(cur.s, cur.f)}<div class="lab">${noteName(cur.m)} · struna ${strNames()[cur.s]} · ${cur.f ? cur.f + '. pražec' : 'prázdná'}</div></div>`;
      }
    }
  }

  function playerFrame(dt, now) {
    const I = AU.micOn ? AU.frame(P.L.kind === 'chords' || P.hasGroups, S.set.gate) : null;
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
    const pc = e.target.closest('[data-piece]'); if (pc) { pieceModal(pc.dataset.piece); return; }
    const p = e.target.closest('[data-play]'); if (p) { openLesson(p.dataset.play); return; }
    const cp = e.target.closest('[data-chordplay]'); if (cp) { AU.ensure(); AU.chord(D.CHORDS[cp.dataset.chordplay].frets, D.OPEN); return; }
    const c = e.target.closest('[data-chord]'); if (c) { chordModal(c.dataset.chord); return; }
    const ed = e.target.closest('[data-edit]'); if (ed) { editor(ed.dataset.edit); return; }
    const t = e.target.closest('[data-tone]'); if (t) { AU.ensure(); AU.note(+t.dataset.tone, 0, 0.7); }
  });

  if (/debug/.test(location.search)) window.__stringrr = { get P() { return P; }, AU, setThr: v => { BASS_THR = v; } };
  route();
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {}));
    // nová verze aplikace převzala řízení → jednou obnov stránku, ať se hned použije
    let hadCtrl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded && !(P && P.playing)) { reloaded = true; location.reload(); } hadCtrl = true; });
  }
})();
