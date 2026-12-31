/* STRINGRR – nahrání souboru Guitar Pro (.gp3 .gp4 .gp5 .gpx .gp, umí i MusicXML).
   Soubor čte knihovna alphaTab (MPL-2.0, vendor/alphatab), stahuje se až při prvním nahrání.
   Tady se z něj udělá zápis aplikace: struny a pražce podle souboru, repetice rozepsané, takty, úseky, basy.
   Všechno běží v zařízení, soubor se nikam neposílá. */
(() => {
  'use strict';
  const D = window.STRINGRR, OPEN = D.OPEN, Q = 960; // tiků na čtvrťovou notu

  let libP = null;
  function lib() {
    if (window.alphaTab) return Promise.resolve(window.alphaTab);
    return (libP = libP || new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'vendor/alphatab/alphaTab.min.js';
      s.onload = () => { if (window.alphaTab) ok(window.alphaTab); else { libP = null; no(new Error('lib')); } }; s.onerror = () => { libP = null; s.remove(); no(new Error('lib')); };
      document.head.appendChild(s);
    }));
  }
  const fail = code => Object.assign(new Error(code), { code });

  /* ---------- čtení souboru ---------- */
  async function read(bytes) {
    const at = await lib(), head = String.fromCharCode(...bytes.slice(0, 32));
    if (head.startsWith('MThd')) throw fail('midi');
    const set = new at.Settings();
    if (head.includes('FICHIER GUITAR PRO')) set.importer.encoding = 'windows-1250'; // staré verze: české názvy
    let score; try { score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, set); } catch (e) { throw fail('format'); }
    const tl = timeline(at, score, set), tracks = [];
    score.tracks.forEach((tr, i) => {
      const ev = collect(tr, tl); if (ev.length < 2) return;
      const staff = tr.staves[0], n = ev.reduce((a, e) => a + e.ns.length, 0), prog = tr.playbackInfo.program;
      const t = { i, name: (tr.name || '').trim() || 'Stopa ' + (i + 1), prog, ev, n, capo: Math.max(0, Math.min(9, staff.capo || 0)), low: staff.tuning.slice().reverse() };
      const tops = ev.map(e => Math.max(...e.ns.map(x => x.m))).sort((a, b) => a - b);
      t.mid = tops[tops.length >> 1]; t.mono = n / ev.length < 1.35;
      t.cover = tl.bars.filter(b => ev.some(e => e.t >= b.t && e.t < b.t + b.len)).length / tl.bars.length;
      t.kind = kindOf(t); tracks.push(t);
    });
    if (!tracks.length) throw fail('empty');
    // stopa pojmenovaná po zpěvákovi („Roy“ u Roye Orbisona) je zpěv, i když ji v souboru hraje saxofon
    const who = (score.artist || '').toLowerCase().split(/[^\p{L}]+/u).filter(x => x.length > 2 && x !== 'the');
    tracks.forEach(t => { if (t.kind === 'other' && t.name.toLowerCase().split(/[^\p{L}]+/u).some(x => who.includes(x))) t.kind = 'voice'; });
    return { title: (score.title || '').trim(), artist: (score.artist || score.words || score.music || '').trim(), tl, tracks };
  }
  function kindOf(t) {
    const nm = t.name.toLowerCase(), p = t.prog;
    if (/voc|voic|zp[eě]v|sing|vox|lyric|gesang|\bchant\b|ch[oœ]e?ur|sbor/.test(nm) || (p >= 52 && p <= 54)) return 'voice';
    if (/bass|basa|baskyt/.test(nm) || (p >= 32 && p <= 39) || (t.low.length && t.low.length <= 6 && t.low[0] <= 28 && t.mid < 50)) return 'bass';
    if (p >= 24 && p <= 31) return 'guitar';
    if (p <= 23) return 'keys';
    return 'other';
  }

  // takty v pořadí, jak se hrají (repetice, volty, codu rozepíše alphaTab), a tempo
  function timeline(at, score, set) {
    let bars = [], tempo = score.tempo || 120, vary = false;
    try {
      const g = new at.midi.MidiFileGenerator(score, set, new at.midi.AlphaSynthMidiFileHandler(new at.midi.MidiFile())); g.generate();
      const w = {}; let last = tempo;
      bars = g.tickLookup.masterBars.map(m => {
        const ch = m.tempoChanges || []; let t = m.start; // kolik času se hraje kterým tempem
        ch.forEach(c => { w[last] = (w[last] || 0) + Math.max(0, c.tick - t); t = Math.max(t, c.tick); last = c.tempo; });
        w[last] = (w[last] || 0) + m.end - t;
        return { mb: m.masterBar, t: m.start, len: m.end - m.start };
      });
      const top = Object.entries(w).sort((a, b) => b[1] - a[1]), sum = top.reduce((a, x) => a + x[1], 0);
      if (top.length) { tempo = +top[0][0]; vary = top.some(x => Math.abs(x[0] / tempo - 1) > 0.05 && x[1] / sum > 0.05); }
    } catch (e) { bars = []; }
    if (!bars.length) { let t = 0; bars = score.masterBars.map(mb => { const len = mb.calculateDuration(); const b = { mb, t, len }; t += len; return b; }); }
    // jednotka = čtvrtka, u osminových taktů (6/8, 12/8…) osmina
    const e8 = bars.filter(b => b.mb.timeSignatureDenominator >= 8).length > bars.length / 2 && tempo * 2 <= 220, unit = e8 ? Q / 2 : Q;
    const cnt = {}; bars.forEach(b => { const k = Math.max(1, Math.round(b.len / unit)); cnt[k] = (cnt[k] || 0) + 1; });
    return { bars, unit, bpm: Math.max(30, Math.min(220, Math.round(tempo * (e8 ? 2 : 1)))), sig: +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0], vary };
  }

  // tóny stopy jako události: [{ t, ns: [{ s (0 = nejtlustší), f, m, d }] }] v tikách
  function collect(tr, tl) {
    const at = new Map(), open = new Map(); // open: poslední tón na struně kvůli ligaturám
    tl.bars.forEach(({ mb, t: t0, len }) => tr.staves.forEach((st, si) => {
      if (st.isPercussion) return;
      const bar = st.bars[mb.index]; if (!bar) return;
      const str = st.tuning.length;
      bar.voices.forEach(v => v.beats.forEach(b => {
        if (b.isRest || b.graceType) return; // přírazy vynechává
        const rel = Math.max(0, b.playbackStart); if (rel >= len) return;
        const t = t0 + rel, d = Math.max(Q / 16, b.playbackDuration);
        b.notes.forEach(n => {
          if (n.isDead || n.isPercussion) return;
          const onStr = str && n.string > 0, m = onStr ? st.tuning[str - n.string] + n.fret : n.realValue, key = si + ':' + (onStr ? 's' + n.string : 'm' + m);
          const prev = open.get(key);
          if (n.isTieDestination && prev && prev.m === m && prev.end >= t - Q / 8) { prev.end = Math.max(prev.end, t + d); return; }
          const x = { s: onStr ? n.string - 1 : -1, f: n.fret, m, t, end: t + d }; open.set(key, x);
          const k = Math.round(t / 20); let e = at.get(k) || at.get(k - 1) || at.get(k + 1);
          if (!e) at.set(k, (e = { t, ns: [] }));
          if (!e.ns.some(y => y.m === m)) e.ns.push(x);
        });
      }));
    }));
    const ev = [...at.values()].sort((a, b) => a.t - b.t);
    ev.forEach(e => e.ns.forEach(x => { x.d = x.end - e.t; }));
    return ev;
  }

  /* ---------- převod na hmatník ---------- */
  const mode = a => { const c = {}; a.forEach(x => { c[x] = (c[x] || 0) + 1; }); return +Object.keys(c).sort((x, y) => c[y] - c[x])[0]; };
  /* Ladění souboru → ladění aplikace. off = o kolik půltónů zní originál jinak než zápis (Es ladění −1, basa −12).
     cut = kolik nejtlustších strun kytara nemá; null = jiný nástroj, prstoklad se musí vymyslet */
  function mapTuning(low) {
    for (const cut of [0, 1, 2]) {
      const l = low.slice(cut); if (l.length < 4 || l.length > 6) continue;
      const rel = l.map((m, i) => m - OPEN[i]), off = mode(rel.slice(1)), bad = rel.map((r, i) => (r === off ? 0 : i + 1)).filter(Boolean);
      if (!bad.length) return { off, tune: '', cut };
      if (bad.length === 1 && bad[0] === 1 && rel[0] === off - 2) return { off, tune: 'D', cut };
      if (!cut && l.length === 6 && Math.abs(off) <= 7) return { off, tune: rel.map((r, i) => OPEN[i] + r - off), cut };
    }
    return null;
  }
  function exact(t) {
    const mt = mapTuning(t.low); if (!mt || t.ev.some(e => e.ns.some(x => x.s < 0))) return null;
    const op = D.tuning({ tune: mt.tune }), top = op.length - 1;
    let lost = 0;
    const ev = t.ev.map(e => {
      const ns = [], used = new Set(), over = [];
      e.ns.forEach(x => { const s = x.s - mt.cut; if (s < 0) over.push(x); else if (s <= top && !used.has(s)) { used.add(s); ns.push({ s, f: x.f, m: op[s] + x.f, d: x.d }); } });
      // struny, které kytara nemá (sedmistrunná kytara, pětistrunná basa): o oktávu výš, co nejblíž ostatním prstům
      over.forEach(x => {
        const m = x.m - mt.off + 12, fr = ns.filter(n => n.f).map(n => n.f), near = fr.length ? Math.min(...fr) : 3; let b = null;
        for (let s = 0; s < 3; s++) { const f = m - op[s]; if (!used.has(s) && f >= 0 && f <= 17 && !ns.some(n => n.m === m)) { const c = Math.abs(f - near); if (!b || c < b.c) b = { s, f, c }; } }
        if (b) { used.add(b.s); ns.push({ s: b.s, f: b.f, m, d: x.d }); } else lost++;
      });
      return { t: e.t, ns };
    }).filter(e => e.ns.length);
    return { ev, off: mt.off, tune: mt.tune, lost };
  }

  /* Prstoklad pro tóny bez strun (zpěv, klavír, melodie + basy): paprskové hledání v nízkých polohách.
     Vyšší tón leží vždy na tenčí struně, rozpětí nejvýš 4 pražce. */
  function fit(src) {
    let beam = [{ c: 0, pos: 2, held: [], prev: null, ns: null }];
    const shapes = ms => { // ms od nejhlubšího
      const out = [], go = (i, from, acc) => {
        if (i === ms.length) {
          const fr = acc.map(x => x.f).filter(Boolean), lo = fr.length ? Math.min(...fr) : 0, sp = fr.length ? Math.max(...fr) - lo : 0;
          if (sp <= (lo < 5 ? 3 : 4)) out.push({ ns: acc.slice(), lo, c: sp * 0.5 + fr.reduce((a, f) => a + 0.1 * f + (f > 9 ? 0.4 : 0), 0) / ms.length + (fr.length > 4 ? 1.5 : 0) });
          return;
        }
        for (let s = from; s < 6; s++) { const f = ms[i].m - OPEN[s]; if (f < 0) break; if (f > 19) continue; acc.push({ s, f, m: ms[i].m, d: ms[i].d, bass: ms[i].bass }); go(i + 1, s + 1, acc); acc.pop(); }
      };
      go(0, 0, []); return out;
    };
    for (const e of src) {
      let ms = e.ns.slice().sort((a, b) => a.m - b.m);
      if (ms.length > 4) ms = [ms[0], ...ms.slice(-3)];
      let sh = shapes(ms);
      while (!sh.length && ms.length > 1) { // nejde zahrát: vynech vnitřní hlas, nakonec bas
        ms = ms.length > 2 ? [ms[0], ...ms.slice(2)] : [ms[1]]; sh = shapes(ms);
      }
      if (!sh.length) continue;
      const nx = [];
      for (const b of beam) {
        const held = b.held.filter(h => h.end > e.t + 60);
        for (const x of sh) {
          let c = b.c + x.c + (x.lo ? Math.abs(x.lo - b.pos) * 0.45 : 0);
          for (const h of held) for (const n of x.ns) if (n.s === h.s && n.m !== h.m) c += h.bass ? 2 : 0.4; // nepřeruš znějící bas
          nx.push({ c, pos: x.lo || b.pos, held: held.filter(h => !x.ns.some(n => n.s === h.s)).concat(x.ns.map(n => ({ s: n.s, m: n.m, bass: n.bass, end: e.t + n.d }))), prev: b, ns: x.ns, t: e.t });
        }
      }
      nx.sort((a, b) => a.c - b.c); const seen = new Set();
      beam = nx.filter(x => { const k = x.pos + ':' + x.ns.map(n => n.s).join(); return seen.has(k) ? false : seen.add(k); }).slice(0, 14);
    }
    const ev = []; for (let b = beam[0]; b && b.ns; b = b.prev) ev.unshift({ t: b.t, ns: b.ns });
    return ev;
  }
  // posune celou stopu o oktávy do rozsahu kytary, ojedinělé výstřelky zvlášť
  function octave(ev, lo, hi, aim) {
    const ms = ev.map(e => Math.max(...e.ns.map(x => x.m))).sort((a, b) => a - b), med = ms[ms.length >> 1];
    const k = Math.round((aim - med) / 12) * 12;
    return { k, ev: ev.map(e => ({ t: e.t, ns: e.ns.map(x => { let m = x.m + k; while (m < lo) m += 12; while (m > hi) m -= 12; return Object.assign({}, x, { m }); }).filter((x, i, a) => a.findIndex(y => y.m === x.m) === i) })) };
  }

  // melodie jedné stopy + hlavní basy druhé (těžké doby), v původní tónině
  function withBass(t, bass, tl) {
    const off = (mapTuning(t.low) || { off: 0 }).off, sh = t.kind === 'voice' || !t.low.length ? 0 : off === -12 ? 0 : off; // podladěná kytara: stejné hmaty jako ve standardu
    const o = octave(t.ev.map(e => ({ t: e.t, ns: [e.ns.reduce((a, x) => (x.m > a.m ? x : a))] })), 48, 81, 67 + sh), at = new Map();
    o.ev.forEach(e => at.set(e.t, { t: e.t, ns: [{ m: e.ns[0].m - sh, d: e.ns[0].d }] }));
    let j = 0;
    tl.bars.forEach(b => {
      const half = b.len >= 4 * Q || (tl.unit < Q && b.len >= 3 * Q) ? 2 : 1;
      for (let h = 0; h < half; h++) {
        const a = b.t + h * b.len / half, z = a + b.len / half;
        while (j < bass.ev.length && bass.ev[j].t < a - 30) j++;
        const x = bass.ev[j]; if (!x || x.t >= z - 30) continue;
        const nx = bass.ev.slice(j + 1).find(y => y.t < z - 30 && Math.min(...y.ns.map(n => n.m)) !== Math.min(...x.ns.map(n => n.m)));
        let m = Math.min(...x.ns.map(n => n.m)) - sh; while (m < 40) m += 12; while (m > 52) m -= 12;
        const near = o.ev.find(e => Math.abs(e.t - x.t) < 40), T = near ? near.t : x.t, e = at.get(T), d = Math.max(Q / 2, Math.min(z, nx ? Math.max(nx.t, x.t + Q) : z) - T);
        if (!e) at.set(T, { t: T, ns: [{ m, d, bass: true }] });
        else if (e.ns[0].m - m >= 3 && !e.ns.some(n => n.bass)) e.ns.push({ m, d, bass: true });
      }
    });
    return { ev: fit([...at.values()].sort((a, b) => a.t - b.t)), off: sh - o.k, tune: '', lost: 0 };
  }

  /* ---------- akordové tvary: kde pražce sedí na známý hmat, ukáže se jeho štítek ---------- */
  function labels(ev, tune, wins) {
    const lab = new Map(); if (Array.isArray(tune)) return lab;
    const shapes = Object.values(D.CHORDS).filter(c => !(tune === 'D' && c.frets[0] >= 0)).map(c => Object.assign({ root: D.parseChord(c.name).pc, power: /5$/.test(c.name) }, c));
    let i = 0, last = null;
    const find = idx => {
      const ns = idx.flatMap(k => ev[k].ns); if (ns.length < 3) return null;
      let best = null;
      for (const c of shapes) {
        const ok = ns.filter(n => c.frets[n.s] === n.f); if (ok.length < 3 || ok.length / ns.length < 0.75) continue;
        const pcs = new Set(ok.map(n => n.m % 12)), fret = new Set(ok.filter(n => n.f).map(n => n.s));
        if (!pcs.has(c.root) || pcs.size < (c.power ? 2 : 3) || fret.size < 2) continue;
        if (c.power && ns.some(n => !c.pcs.includes(n.m % 12))) continue;
        const low = ns.reduce((a, n) => (n.m < a.m ? n : a)).m % 12;
        const sc = ok.length / ns.length * 4 + (low === c.root ? 1 : 0) + (c.name === last ? 0.6 : 0) - c.pcs.filter(p => !pcs.has(p)).length * 0.5;
        if (!best || sc > best.sc) best = { sc, name: c.name };
      }
      return best && best.name;
    };
    for (const z of wins) {
      const idx = []; while (i < ev.length && ev[i].t < z - 10) idx.push(i++);
      if (!idx.length) continue;
      const n = find(idx); if (n !== last) lab.set(idx[0], n || '-'); last = n;
    }
    return lab;
  }

  /* ---------- zápis aplikace ---------- */
  const f3 = x => String(+x.toFixed(3)).replace(/^0\./, '.');
  function lesson(r, tl, meta) {
    const U = tl.unit, first = r.ev[0].t, b0 = Math.max(0, tl.bars.findIndex(b => first < b.t + b.len)); // prázdné takty na začátku vynech
    const last = r.ev[r.ev.length - 1].t; let b1 = tl.bars.length - 1; while (b1 > b0 && tl.bars[b1].t > last) b1--;
    const bars = tl.bars.slice(b0, b1 + 1), T0 = bars[0].t, end = bars[bars.length - 1].t + bars[bars.length - 1].len, rd = t => Math.round((t - T0) / U * 1000) / 1000;
    const wins = bars.flatMap(b => (b.len >= 4 * Q ? [b.t + b.len / 2, b.t + b.len] : [b.t + b.len])), lab = labels(r.ev, r.tune, wins);
    const out = []; if (rd(first) > 0) out.push('r:' + f3(rd(first)));
    r.ev.forEach((e, i) => {
      if (lab.has(i)) out.push('[' + lab.get(i) + ']');
      const adv = rd(i + 1 < r.ev.length ? r.ev[i + 1].t : end) - rd(e.t);
      const ns = e.ns.slice().sort((a, b) => b.m - a.m).map(n => `${6 - n.s}/${n.f}:${f3(Math.max(0.05, Math.min(n.d, end - e.t) / U))}`);
      const a = '~' + f3(Math.max(0.001, adv)); out.push(ns.join('+') + (ns.length === 1 && ns[0].endsWith(':' + a.slice(1)) ? '' : a));
    });
    const marks = []; // části skladby ze souboru (Intro, Verse…)
    bars.forEach((b, i) => { const s = b.mb.section, nm = s && (s.text || s.marker || '').trim(); if (nm) marks.push({ name: nm, a: i + 1, b: bars.length }); });
    marks.forEach((m, i) => { if (marks[i + 1]) m.b = marks[i + 1].a - 1; });
    const secs = marks.filter((m, i) => marks.findIndex(x => x.name === m.name && x.b - x.a === m.b - m.a) === i).slice(0, 24);
    const sec = (end - T0) / U * 60 / tl.bpm, n = r.ev.reduce((a, e) => a + e.ns.length, 0), hi = r.ev.reduce((a, e) => a + (Math.max(...e.ns.map(x => x.f)) > 7 ? 1 : 0), 0) / r.ev.length;
    const level = Math.max(1, Math.min(5, Math.round(0.6 + r.ev.length / sec * 0.55 + (n / r.ev.length - 1) * 0.5 + hi * 0.8)));
    return Object.assign({ kind: 'notes', bpm: tl.bpm, sig: tl.sig, bt: bars.map(b => rd(b.t)).concat(rd(end)), seq: out.join(' '), off: r.off || 0, capo: 0, level, marks: secs, labs: lab.size > 0, gp: 1 }, r.tune ? { tune: r.tune } : null, meta);
  }

  const NOTE = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
  const KIND = { voice: 'Zpěv', bass: 'Basa', guitar: 'Kytara', keys: 'Klávesy', other: 'Jiný nástroj' };
  // co jde ze souboru přidat, nejvhodnější první; run() teprve udělá zápis
  function offers(song) {
    const { tl, tracks } = song, out = [], bass = tracks.filter(t => t.kind === 'bass').sort((a, b) => b.n - a.n)[0];
    const vary = tl.vary ? ' Skladba v souboru mění tempo, tady hraje celá v tom hlavním.' : '';
    const add = (make, t, name, desc, tip, score, mix) => out.push({ score, tk: t.kind, n: t.n, mix: !!mix, run() { const r = make(); return r && r.ev.length > 1 ? lesson(r, tl, { vname: name, vdesc: desc, tip: tip + vary, capo: r.cap || 0 }) : null; } });
    const lead = t => (t.kind === 'voice' ? 3 : /melod|lead|solo|sólo/i.test(t.name) ? 2.5 : 0) - (/back|\bbk\b|bgv|choir|ch[oœ]e?ur|harmon|sbor/i.test(t.name) ? 2 : 0) + (t.mono ? 1 : 0) + t.cover;
    if (bass) tracks.filter(t => t !== bass && t.kind !== 'bass' && t.cover > 0.35 && (t.mono || t.kind === 'voice')).sort((a, b) => lead(b) - lead(a)).slice(0, 2).forEach((t, i) => {
      add(() => withBass(t, bass, tl), t, `Melodie a basy: ${t.name}`, `Melodie ze stopy „${t.name}“, hlavní basy ze stopy „${bass.name}“. Prstoklad navrhla aplikace.`, `Melodie: ${t.name}, basy: ${bass.name}. Prstoklad navrhla aplikace.`, 10 - i, true);
    });
    tracks.forEach(t => {
      const x = t.kind === 'guitar' || t.kind === 'bass' ? exact(t) : null; // zpěv a klávesy mají v souborech pražce jen naoko
      if (x) {
        const op = D.tuning({ tune: x.tune }).map(m => m + (t.kind === 'bass' ? 0 : x.off)), std = !(x.off % 12) && !x.tune, bs = x.off <= -12 || t.kind === 'bass';
        const tun = bs ? ' Basová linka je zapsaná na čtyřech tlustých strunách kytary, o oktávu výš.' : std ? '' : Array.isArray(x.tune) ? ` Nalaď struny od nejtlustší: ${op.map(m => NOTE[((m % 12) + 12) % 12]).join(' ')}.`
          : `${x.tune === 'D' ? ' Pozor: 6. struna se ladí dolů na D (drop D).' : ''}${x.off % 12 ? ` Originál je naladěný o ${Math.abs(x.off)} půltón${Math.abs(x.off) === 1 ? '' : Math.abs(x.off) < 5 ? 'y' : 'ů'} ${x.off < 0 ? 'níž' : 'výš'}, hmaty jsou stejné.` : ''}`;
        x.cap = t.capo; if (Array.isArray(x.tune) && t.kind !== 'bass') { x.tune = op; x.off = 0; }
        add(() => x, t, t.name, `${KIND[t.kind]} přesně podle souboru.${tun}`, `Stopa „${t.name}“, pražce podle souboru.${t.capo ? ` Dej kapodastr na ${t.capo}. pražec.` : ''}${tun}${x.lost ? ' Pár tónů, které se na šest strun nevejdou, chybí.' : ''}`, (t.kind === 'guitar' ? 5 : t.kind === 'bass' ? 1 : 3) + lead(t) * 0.5);
      } else {
        add(() => { const o = octave(t.ev, 40, 81, t.kind === 'bass' ? 46 : 67); return { ev: fit(o.ev), off: -o.k, tune: '' }; }, t, t.name, `${KIND[t.kind]}, prstoklad pro kytaru navrhla aplikace.`, `Stopa „${t.name}“, prstoklad navrhla aplikace.`, 2 + lead(t) * 0.5);
      }
    });
    return out.sort((a, b) => b.score - a.score);
  }
  const variants = song => offers(song).map(o => o.run()).filter(Boolean);
  // jedna varianta pro hromadné přidání: 'best' = melodie a basy (nebo to nejvhodnější), 'guitar' = hlavní kytara podle souboru
  function pick(song, mode) {
    const l = offers(song), g = l.filter(o => o.tk === 'guitar' && !o.mix).sort((a, b) => b.n - a.n);
    for (const o of mode === 'guitar' ? g.concat(l) : l) { const v = o.run(); if (v) return v; }
    return null;
  }
  window.SGP = { read, variants, pick, lib };
})();
