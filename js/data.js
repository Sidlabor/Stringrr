/* STRINGRR – data: akordy, kurzy, písně a parser zápisu */
(() => {
  'use strict';
  const OPEN = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4 (index 0 = tlustá E)
  const PCI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, H: 11 };

  // frets: od tlusté E po tenkou e, -1 = nehraje se; fingers: 0 = prázdná / nic
  const CHORD_LIST = [
    ['Em', [0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0]],
    ['E', [0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0]],
    ['Am', [-1, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0]],
    ['A', [-1, 0, 2, 2, 2, 0], [0, 0, 1, 2, 3, 0]],
    ['D', [-1, -1, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2]],
    ['Dm', [-1, -1, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1]],
    ['G', [3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]],
    ['C', [-1, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0]],
    ['F', [-1, -1, 3, 2, 1, 1], [0, 0, 3, 2, 1, 1]],
    ['E7', [0, 2, 0, 1, 0, 0], [0, 2, 0, 1, 0, 0]],
    ['A7', [-1, 0, 2, 0, 2, 0], [0, 0, 2, 0, 3, 0]],
    ['D7', [-1, -1, 0, 2, 1, 2], [0, 0, 0, 2, 1, 3]],
    ['G7', [3, 2, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1]],
    ['B7', [-1, 2, 1, 2, 0, 2], [0, 2, 1, 3, 0, 4]],
    ['Em7', [0, 2, 0, 0, 0, 0], [0, 2, 0, 0, 0, 0]],
    ['Am7', [-1, 0, 2, 0, 1, 0], [0, 0, 2, 0, 1, 0], 2],
    ['Dm7', [-1, -1, 0, 2, 1, 1], [0, 0, 0, 2, 1, 1], 2],
    ['Cmaj7', [-1, 3, 2, 0, 0, 0], [0, 3, 2, 0, 0, 0], 2],
    ['Fmaj7', [-1, -1, 3, 2, 1, 0], [0, 0, 3, 2, 1, 0], 2],
    ['C7', [-1, 3, 2, 3, 1, 0], [0, 3, 2, 4, 1, 0], 2],
    ['Asus2', [-1, 0, 2, 2, 0, 0], [0, 0, 1, 2, 0, 0], 2],
    ['Asus4', [-1, 0, 2, 2, 3, 0], [0, 0, 1, 2, 3, 0], 2],
    ['Dsus2', [-1, -1, 0, 2, 3, 0], [0, 0, 0, 1, 3, 0], 2],
    ['Dsus4', [-1, -1, 0, 2, 3, 3], [0, 0, 0, 1, 3, 4], 2],
    ['Esus4', [0, 2, 2, 2, 0, 0], [0, 2, 3, 4, 0, 0], 2],
    ['A7sus4', [-1, 0, 2, 0, 3, 0], [0, 0, 2, 0, 3, 0], 2],
    ['Cadd9', [-1, 3, 2, 0, 3, 3], [0, 2, 1, 0, 3, 4], 2],
    ['Bm7', [-1, 2, 0, 2, 0, 2], [0, 1, 0, 2, 0, 3], 2],
    ['Bm', [-1, 2, 4, 4, 3, 2], [0, 1, 3, 4, 2, 1], 3],
    ['F#m', [2, 4, 4, 2, 2, 2], [1, 3, 4, 1, 1, 1], 3],
    ['F#', [2, 4, 4, 3, 2, 2], [1, 3, 4, 2, 1, 1], 3],
    ['F#7', [2, 4, 2, 3, 2, 2], [1, 3, 1, 2, 1, 1], 3],
    ['B', [-1, 2, 4, 4, 4, 2], [0, 1, 2, 3, 4, 1], 3],
    ['Bb', [-1, 1, 3, 3, 3, 1], [0, 1, 2, 3, 4, 1], 3],
    ['Gm', [3, 5, 5, 3, 3, 3], [1, 3, 4, 1, 1, 1], 3],
    ['Cm', [-1, 3, 5, 5, 4, 3], [0, 1, 3, 4, 2, 1], 3],
    ['E5', [0, 2, 2, -1, -1, -1], [0, 1, 2, 0, 0, 0], 4],
    ['A5', [-1, 0, 2, 2, -1, -1], [0, 0, 1, 2, 0, 0], 4],
    ['D5', [-1, -1, 0, 2, 3, -1], [0, 0, 0, 1, 2, 0], 4],
    ['G5', [3, 5, 5, -1, -1, -1], [1, 3, 4, 0, 0, 0], 4],
    ['C5', [-1, 3, 5, 5, -1, -1], [0, 1, 3, 4, 0, 0], 4],
    ['F5', [1, 3, 3, -1, -1, -1], [1, 3, 4, 0, 0, 0], 4],
    ['B5', [-1, 2, 4, 4, -1, -1], [0, 1, 3, 4, 0, 0], 4],
    ['F#5', [2, 4, 4, -1, -1, -1], [1, 3, 4, 0, 0, 0], 4],
    ['Bb5', [-1, 1, 3, 3, -1, -1], [0, 1, 3, 4, 0, 0], 4],
    ['Ab5', [4, 6, 6, -1, -1, -1], [1, 3, 4, 0, 0, 0], 4],
    ['Db5', [-1, 4, 6, 6, -1, -1], [0, 1, 3, 4, 0, 0], 4],
  ];
  // skupiny akordů (4. položka): 1 základní, 2 septakordy a další, 3 barré, 4 power akordy
  const CHORD_GROUPS = ['', 'Základní akordy', 'Septakordy a další', 'Barré akordy', 'Power akordy'];
  CHORD_LIST.forEach(c => { if (!c[3]) c[3] = 1; });

  /* Ostatní akordy se dopočítají z posuvných barré tvarů (E-tvar a A-tvar), aby šly přidat libovolné písně.
     n = pražec barré. Dur a moll se ukazují v Akordech, zbytek (skupina 0) jen v písních. */
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], add9: [0, 2, 4, 7], 5: [0, 7], dim: [0, 3, 6] };
  const X = null;
  const SHAPE_E = {
    '': [[0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1]], m: [[0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1]], 7: [[0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1]],
    m7: [[0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1]], maj7: [[0, X, 1, 1, 0, X], [1, 0, 3, 4, 2, 0]], sus4: [[0, 2, 2, 2, 0, 0], [1, 2, 3, 4, 1, 1]],
    '7sus4': [[0, 2, 0, 2, 0, 0], [1, 3, 1, 4, 1, 1]], 5: [[0, 2, 2, X, X, X], [1, 3, 4, 0, 0, 0]],
  };
  const SHAPE_A = {
    '': [[X, 0, 2, 2, 2, 0], [0, 1, 2, 3, 4, 1]], m: [[X, 0, 2, 2, 1, 0], [0, 1, 3, 4, 2, 1]], 7: [[X, 0, 2, 0, 2, 0], [0, 1, 3, 1, 4, 1]],
    m7: [[X, 0, 2, 0, 1, 0], [0, 1, 3, 1, 2, 1]], maj7: [[X, 0, 2, 1, 2, 0], [0, 1, 3, 2, 4, 1]], sus2: [[X, 0, 2, 2, 0, 0], [0, 1, 3, 4, 1, 1]],
    sus4: [[X, 0, 2, 2, 3, 0], [0, 1, 2, 3, 4, 1]], '7sus4': [[X, 0, 2, 0, 3, 0], [0, 1, 3, 1, 4, 1]], 5: [[X, 0, 2, 2, X, X], [0, 1, 3, 4, 0, 0]],
    dim: [[X, 0, 1, 2, 1, X], [0, 1, 2, 4, 3, 0]],
  };
  const R_MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], R_MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const chordId = (pc, q) => (/^(m|m7|dim)$/.test(q) ? R_MIN : R_MAJ)[((pc % 12) + 12) % 12] + q;
  {
    const have = new Set(CHORD_LIST.map(c => c[0]));
    for (const q of Object.keys(QUAL)) for (let pc = 0; pc < 12; pc++) {
      const name = chordId(pc, q);
      if (have.has(name)) continue;
      const nE = (pc - 4 + 12) % 12 || 12, nA = (pc - 9 + 12) % 12 || 12;
      const E = SHAPE_E[q], A = SHAPE_A[q];
      if (!E && !A) continue;
      const useE = E && (!A || nE <= nA), sh = useE ? E : A, n = useE ? nE : nA;
      CHORD_LIST.push([name, sh[0].map(f => (f == null ? -1 : f + n)), sh[1].slice(), q === '' || q === 'm' ? 3 : 0]);
    }
  }
  // libovolný zápis akordu („Hm7“, „F#min7“, „Cs“, „Dmaj9/F#“) → název tvaru, který aplikace zná
  function parseChord(tok) {
    const m = /^([A-Ha-h])(#|♯|s(?!us)|b|♭)?([^/]*)/.exec(String(tok).trim());
    if (!m) return null;
    let pc = PCI[m[1].toUpperCase()];
    if (m[2]) pc += /[b♭]/.test(m[2]) ? -1 : 1;
    let q = m[3].replace(/[()\s]/g, '').replace(/^(minor|min|mi|-)/, 'm').replace(/^(major|maj|ma(?!j)|M)(?=$|[^0-9])/, '').replace(/^(maj|ma|M)(7|9|11|13)/, 'maj$2');
    let r;
    if (/^maj(7|9|11|13)/.test(q)) r = 'maj7';
    else if (/^(dim|o|°|m7b5|ø)/.test(q)) r = 'dim';
    else if (/^m(7|9|11|13)/.test(q)) r = 'm7';
    else if (/^m/.test(q)) r = 'm';
    else if (/^(7|9|11|13)sus|^(7|9)sus4/.test(q)) r = '7sus4';
    else if (/^(7|9|11|13)/.test(q)) r = '7';
    else if (/^sus2/.test(q)) r = 'sus2';
    else if (/^sus/.test(q)) r = 'sus4';
    else if (/^(5|no3)/.test(q)) r = '5';
    else if (/^(add9|add2|2)/.test(q)) r = 'add9';
    else if (q === '' || /^(6|add|aug|\+|b5|#5|maj)/.test(q)) r = '';
    else return null;
    return { pc: ((pc % 12) + 12) % 12, q: r };
  }
  const CHORDS = {};
  for (const [name, frets, fingers, grp] of CHORD_LIST) {
    const tpl = new Float32Array(12);
    const pcs = new Set();
    frets.forEach((f, s) => { if (f >= 0) { const pc = (OPEN[s] + f) % 12; tpl[pc] += 1; pcs.add(pc); } });
    let n = 0; for (let i = 0; i < 12; i++) n += tpl[i] * tpl[i]; n = Math.sqrt(n);
    for (let i = 0; i < 12; i++) tpl[i] /= n;
    CHORDS[name] = { name, frets, fingers, grp, tpl, pcs: [...pcs] };
  }

  const findChord = tok => {
    if (CHORDS[tok]) return CHORDS[tok];
    const p = parseChord(tok); if (!p) return null;
    return CHORDS[chordId(p.pc, p.q)] || (p.q === 'add9' ? CHORDS[chordId(p.pc, '')] : null);
  };
  const transposeChord = (name, n) => { const p = parseChord(name); const c = p && (CHORDS[chordId(p.pc + n, p.q)] || CHORDS[chordId(p.pc + n, '')]); return c ? c.name : name; };

  function noteToMidi(tok) {
    const m = /^([A-Ha-h])(#|b)?(-?\d)$/.exec(tok);
    if (!m) return null;
    const pc = PCI[m[1].toUpperCase() + (m[2] || '')];
    if (pc == null) return null;
    return 12 * (parseInt(m[3], 10) + 1) + pc;
  }
  function midiToPos(midi) {
    for (let s = 5; s >= 0; s--) { const f = midi - OPEN[s]; if (f >= 0 && f <= 4) return { s, f }; }
    let best = null;
    for (let s = 5; s >= 0; s--) { const f = midi - OPEN[s]; if (f >= 0 && f <= 15 && (!best || f < best.f)) best = { s, f }; }
    return best;
  }

  /* Zápis:
     tóny:   "E4 G4:2 r:1 2/3:0.5"  (2/3 = struna 2 [1 = tenká e … 6 = tlustá E], pražec 3; :2 = délka v dobách)
     akordy: "Am:4 C:4 G*4"          (G*4 = čtyři údery po jedné době) */
  // ladění: '' = standardní, 'D' = drop D (6. struna D2), pole = šest prázdných strun od nejtlustší (MIDI)
  const tuning = l => (l && Array.isArray(l.tune) ? l.tune : l && l.tune === 'D' ? [38, 45, 50, 55, 59, 64] : OPEN);

  // dopočítá opakování a doznívání; volá se i po úpravě obtížnosti
  function finalize(ev) {
    for (let i = 0; i < ev.length; i++) {
      const p = ev[i - 1], e = ev[i];
      const key = x => x.kind === 'c' ? 'c' + x.chord : x.kind === 'g' ? 'g' + x.parts.map(q => q.m).join(',') : 'n' + x.m;
      e.same = !!p && key(p) === key(e);
      // tón souzvuku, který ještě doznívá (stejný tón v posledních 2 dobách) – spektrum ho nepozná jako nový
      if (e.parts) for (const q of e.parts) {
        q.ring = ev.slice(Math.max(0, i - 8), i).some(o => (o.parts || [o]).some(x => x.m === q.m && (o.t + (x.d || o.d) > e.t - 1e-6 || e.t - o.t <= 2)));
      }
      e.st = 0;
    }
    return ev;
  }

  function build(lesson) {
    const ev = [];
    let t = 0;
    const errs = [];
    const op = tuning(lesson);
    let lab = null, cl = null; // značka akordového tvaru [C] … [-]
    const toks = String(lesson.seq || '').replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean);
    const piano = lesson && lesson.inst === 'piano';
    const notePos = tok => {
      if (piano) { const m = noteToMidi(tok); return m == null ? null : { s: m, f: 0, m }; }
      const sf = /^([1-6])\/(\d{1,2})$/.exec(tok);
      if (sf) { const s = 6 - parseInt(sf[1], 10), f = parseInt(sf[2], 10); return { s, f, m: op[s] + f }; }
      const m = noteToMidi(tok); const p = m != null && midiToPos(m);
      return p ? { s: p.s, f: p.f, m } : null;
    };
    const push = e => { if (lab) { e.lab = lab; lab = null; } if (cl) e.cl = cl; ev.push(e); };
    for (let raw of toks) {
      const ml = /^\[(.*)\]$/.exec(raw);
      if (ml) { const n = ml[1]; if (n === '-' || !CHORDS[n]) { cl = null; lab = null; } else { cl = n; lab = n; } continue; }
      // ~0.5 = další tón začne o 0,5 doby později (tóny můžou znít přes sebe)
      let adv = null;
      const ma = /~([\d.]+)$/.exec(raw); if (ma) { adv = parseFloat(ma[1]); raw = raw.slice(0, ma.index); }
      // souzvuk (melodie + bas): 1/0:.5+5/3:1 – každá část má svou délku, čas se posune o nejkratší
      if (lesson.kind !== 'chords' && raw.includes('+')) {
        const parts = [];
        for (const pt of raw.split('+')) {
          const md = /:([\d.]+)$/.exec(pt);
          const pos = notePos(md ? pt.slice(0, md.index) : pt);
          if (!pos || parts.some(q => q.s === pos.s)) { parts.length = 0; break; }
          pos.d = md ? parseFloat(md[1]) || 1 : 1; parts.push(pos);
        }
        if (!parts.length) { errs.push(raw); continue; }
        parts.sort((a, b) => b.m - a.m); // melodie (nejvyšší tón) první
        const d = Math.min(...parts.map(q => q.d));
        push({ kind: 'g', parts, s: parts[0].s, f: parts[0].f, m: parts[0].m, t, d });
        t += adv != null ? adv : d; continue;
      }
      let tok = raw, d = 1, rep = 1;
      const mr = /\*(\d+)/.exec(tok); if (mr) { rep = parseInt(mr[1], 10); tok = tok.replace(mr[0], ''); }
      const md = /:([\d.]+)$/.exec(tok); if (md) { d = parseFloat(md[1]) || 1; tok = tok.slice(0, md.index); }
      if (tok === 'r' || tok === '-') { t += d * rep; continue; }
      for (let k = 0; k < rep; k++) {
        if (lesson.kind === 'chords') {
          const ch = findChord(tok);
          if (!ch) { errs.push(raw); break; }
          push({ kind: 'c', chord: ch.name, t, d });
        } else {
          const pos = notePos(tok);
          if (!pos) { errs.push(raw); break; }
          push({ kind: 'n', s: pos.s, f: pos.f, m: pos.m, t, d });
        }
        t += adv != null && rep === 1 ? adv : d;
      }
    }
    finalize(ev);
    for (let i = 0; i < ev.length; i++) {
      if (!ev[i].lab) continue;
      let j = i; while (j + 1 < ev.length && ev[j + 1].cl === ev[i].cl && !ev[j + 1].lab) j++;
      ev[i].labEnd = j + 1 < ev.length ? ev[j + 1].t : ev[j].t + ev[j].d;
    }
    ev.errors = errs;
    ev.len = Math.max(t, ...ev.map(e => e.t + (e.parts ? Math.max(...e.parts.map(q => q.d)) : e.d)));
    return ev;
  }

  const rep = (s, n) => Array(n).fill(s).join(' ');

  const COURSES = [
    {
      id: 'zaklady', title: 'Základy', desc: 'Prázdné struny, ladění ucha a první kontakt s mikrofonem.',
      lessons: [
        { id: 'z1', title: 'Struny E a A', kind: 'notes', bpm: 60, sig: 4, seq: '6/0:2 6/0:2 5/0:2 5/0:2 6/0 6/0 5/0 5/0 6/0 5/0 6/0 5/0 6/0:2 5/0:2', tip: 'Brnkni jen na jednu strunu. Tlustá struna E je nejvýš u tvé brady, ve „dálnici“ je dole.' },
        { id: 'z2', title: 'Struny D a G', kind: 'notes', bpm: 60, sig: 4, seq: '4/0:2 4/0:2 3/0:2 3/0:2 4/0 4/0 3/0 3/0 4/0 3/0 4/0 3/0 4/0:2 3/0:2', tip: 'Ztlum ostatní struny dlaní, ať mikrofon slyší jen tu správnou.' },
        { id: 'z3', title: 'Struny H a e', kind: 'notes', bpm: 60, sig: 4, seq: '2/0:2 2/0:2 1/0:2 1/0:2 2/0 2/0 1/0 1/0 2/0 1/0 2/0 1/0 2/0:2 1/0:2', tip: 'Tenké struny jsou tišší – brnkni o něco důrazněji.' },
        { id: 'z4', title: 'Všech šest strun', kind: 'notes', bpm: 70, sig: 4, seq: '6/0 5/0 4/0 3/0 2/0 1/0:2 r:2 1/0 2/0 3/0 4/0 5/0 6/0:2 r:2 6/0 5/0 4/0 3/0 2/0 1/0 2/0 3/0 4/0 5/0 6/0:2', tip: 'Pomalu shora dolů a zpátky. Sleduj barvy strun.' },
      ],
    },
    {
      id: 'prvni-tony', title: 'První tóny', desc: 'Prsty levé ruky na pražcích. Pražec = číslo v kolečku.',
      lessons: [
        { id: 't1', title: 'Struna e: 0, 1, 3', kind: 'notes', bpm: 60, sig: 4, seq: '1/0 1/1 1/3:2 1/3 1/1 1/0:2 1/0 1/1 1/3 1/1 1/0:4 1/3 1/3 1/1 1/1 1/0:2 1/0:2', tip: '1. pražec ukazovákem, 3. pražec prsteníčkem. Tiskni těsně za pražcem.' },
        { id: 't2', title: 'Struna H: 0, 1, 3', kind: 'notes', bpm: 60, sig: 4, seq: '2/0 2/1 2/3:2 2/3 2/1 2/0:2 2/0 2/1 2/3 2/1 2/0:4 2/1 2/3 1/0 1/1 1/3:2 1/0:2', tip: 'Na konci přejdeš na strunu e – stejné prsty, jiná struna.' },
        { id: 't3', title: 'Struny G a D', kind: 'notes', bpm: 65, sig: 4, seq: '4/0 4/2 4/3:2 3/0 3/2:2 r:1 4/0 4/2 4/3 3/0 3/2 3/0 4/3 4/2 4/0:4', tip: '2. pražec prostředníčkem, 3. pražec prsteníčkem.' },
        { id: 't4', title: 'Stupnice C dur', kind: 'notes', bpm: 70, sig: 4, seq: '5/3 4/0 4/2 4/3 3/0 3/2 2/0 2/1:2 r:2 2/1 2/0 3/2 3/0 4/3 4/2 4/0 5/3:4', tip: 'Do re mi fa sol la si do. Začni prsteníčkem na struně A, 3. pražec.' },
        { id: 't5', title: 'Stupnice G dur', kind: 'notes', bpm: 70, sig: 4, seq: '6/3 5/0 5/2 5/3 4/0 4/2 4/4 3/0:2 r:2 3/0 4/4 4/2 4/0 5/3 5/2 5/0 6/3:4', tip: '4. pražec malíčkem – je to fuška, ale vyplatí se.' },
        { id: 't6', title: 'Pavouk: prstová rozcvička', kind: 'notes', bpm: 70, sig: 4, seq: '6/1 6/2 6/3 6/4 5/1 5/2 5/3 5/4 4/1 4/2 4/3 4/4 3/1 3/2 3/3 3/4 2/1 2/2 2/3 2/4 1/1 1/2 1/3 1/4:4', tip: 'Každý prst má svůj pražec: ukazovák 1, prostředníček 2, prsteníček 3, malíček 4.' },
      ],
    },
    {
      id: 'melodie', title: 'Melodie', desc: 'Známé melodie na prvních pražcích.',
      lessons: [
        { id: 'm1', song: true, title: 'Bratře Kubo', kind: 'notes', bpm: 90, sig: 4, level: 1, seq: 'G3 A3 B3 G3 G3 A3 B3 G3 B3 C4 D4:2 B3 C4 D4:2 D4:.5 E4:.5 D4:.5 C4:.5 B3 G3 D4:.5 E4:.5 D4:.5 C4:.5 B3 G3 G3 D3 G3:2 G3 D3 G3:2', tip: 'Lidová. Většina tónů leží na strunách G a H.' },
        { id: 'm2', song: true, title: 'Hvězdička (Twinkle Twinkle)', kind: 'notes', bpm: 90, sig: 4, level: 1, seq: 'G3 G3 D4 D4 E4 E4 D4:2 C4 C4 B3 B3 A3 A3 G3:2 D4 D4 C4 C4 B3 B3 A3:2 D4 D4 C4 C4 B3 B3 A3:2 G3 G3 D4 D4 E4 E4 D4:2 C4 C4 B3 B3 A3 A3 G3:2', tip: 'Lidová. Opakující se tóny – vždy znovu brnkni.' },
        { id: 'm3', song: true, title: 'Óda na radost', kind: 'notes', bpm: 90, sig: 4, level: 2, seq: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2 D4 D4 E4 C4 D4 E4:.5 F4:.5 E4 C4 D4 E4:.5 F4:.5 E4 D4 C4 D4 G3:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2', tip: 'Beethoven. Celá melodie na strunách H a e.' },
        { id: 'm4', song: true, title: 'Hodně štěstí', kind: 'notes', bpm: 100, sig: 3, level: 2, seq: 'D3:.75 D3:.25 E3 D3 G3 F#3:2 D3:.75 D3:.25 E3 D3 A3 G3:2 D3:.75 D3:.25 D4 B3 G3 F#3 E3:2 C4:.75 C4:.25 B3 G3 A3 G3:2', tip: 'Ve třech čtvrtích. Začíná na prázdné struně D.' },
        { id: 'm5', song: true, title: 'Rolničky', kind: 'notes', bpm: 110, sig: 4, level: 2, seq: 'B3 B3 B3:2 B3 B3 B3:2 B3 D4 G3:1.5 A3:.5 B3:4 C4 C4 C4:1.5 C4:.5 C4 B3 B3 B3:.5 B3:.5 B3 A3 A3 B3 A3:2 D4:2 B3 B3 B3:2 B3 B3 B3:2 B3 D4 G3:1.5 A3:.5 B3:4 C4 C4 C4:1.5 C4:.5 C4 B3 B3 B3:.5 B3:.5 D4 D4 C4 A3 G3:4', tip: 'Hodně opakovaných tónů – každý zvlášť brnkni, aplikace čeká na úder.' },
      ],
    },
    {
      id: 'akordy', title: 'První akordy', desc: 'Drž tvar, brnkni přes všechny znějící struny.',
      lessons: [
        { id: 'a1', title: 'Akord Em', kind: 'chords', bpm: 60, sig: 4, seq: rep('Em:4', 6), tip: 'Dva prsty na 2. pražci strun A a D. Brnkni přes všech šest strun.' },
        { id: 'a2', title: 'Akord Am', kind: 'chords', bpm: 60, sig: 4, seq: rep('Am:4', 6), tip: 'Tlustou E nehraj (×). Tvar je stejný jako E dur, jen o strunu níž.' },
        { id: 'a3', title: 'Em ↔ Am', kind: 'chords', bpm: 60, sig: 4, seq: rep('Em:4 Am:4', 4), tip: 'Při přechodu nech prsty co nejblíž hmatníku.' },
        { id: 'a4', title: 'Akordy D a A', kind: 'chords', bpm: 60, sig: 4, seq: rep('D:4', 2) + ' ' + rep('A:4', 2) + ' ' + rep('D:4 A:4', 3), tip: 'U D hraj jen čtyři tenké struny.' },
        { id: 'a5', title: 'Akordy G a C', kind: 'chords', bpm: 60, sig: 4, seq: rep('G:4', 2) + ' ' + rep('C:4', 2) + ' ' + rep('G:4 C:4', 3), tip: 'G je široký akord – malíček na tenké e, 3. pražec.' },
        { id: 'a6', song: true, title: 'Tři akordy: G – C – D', kind: 'chords', bpm: 70, sig: 4, level: 2, seq: rep('G:4 C:4 G:4 D:4 G:4 C:4 D:4 G:4', 2), tip: 'Na těchhle třech akordech stojí stovky písní.' },
        { id: 'a7', song: true, title: 'Pop progrese C – G – Am – F', kind: 'chords', bpm: 72, sig: 4, level: 3, seq: rep('C:4 G:4 Am:4 F:4', 4), tip: 'F je tu ve zjednodušené podobě na čtyřech tenkých strunách.' },
        { id: 'a8', song: true, title: 'Dům U vycházejícího slunce', kind: 'chords', bpm: 80, sig: 3, level: 3, seq: rep('Am:3 C:3 D:3 F:3 Am:3 C:3 E:3 E:3', 2) + ' ' + rep('Am:3 C:3 D:3 F:3 Am:3 E:3 Am:3 E:3', 2), tip: 'Tradicionál ve 3/4. Jeden úder na začátku každého taktu.' },
      ],
    },
    {
      id: 'rytmus', title: 'Rytmus', desc: 'Údery v tempu. Aplikace pozná každý nový úder.',
      lessons: [
        { id: 'r1', title: 'Čtvrťové údery na Em', kind: 'chords', bpm: 70, sig: 4, seq: 'Em*16', tip: 'Jeden úder dolů na každou dobu. Ruka se hýbe pořád, i když zrovna nehraješ.' },
        { id: 'r2', title: 'G – Em – C – D po dobách', kind: 'chords', bpm: 70, sig: 4, seq: rep('G*4 Em*4 C*4 D*4', 2), tip: 'Akord měň během poslední doby – přesně na „raz“ už má znít nový.' },
        { id: 'r3', song: true, title: 'Blues v E (12 taktů)', kind: 'chords', bpm: 80, sig: 4, level: 3, seq: 'E7*4 E7*4 E7*4 E7*4 A7*4 A7*4 E7*4 E7*4 B7*4 A7*4 E7*4 B7*4', tip: 'Klasické dvanáctitaktové blues. H7 (B7) je nejtěžší – nacvič si ho zvlášť v Akordech.' },
        { id: 'r4', song: true, title: 'Power akordy E5 – A5 – D5', kind: 'chords', bpm: 90, sig: 4, level: 2, seq: rep('E5*2 A5*2 D5*2 A5*2', 3) + ' E5:4', tip: 'Jen dvě až tři struny. Ostatní ztlum.' },
      ],
    },
  ];

  /* ---------- klávesy ---------- */
  const P = o => Object.assign({ inst: 'piano', kind: 'notes', sig: 4, bpm: 70 }, o);
  COURSES.forEach(c => { c.inst = c.id === 'melodie' ? '' : 'guitar'; c.lessons.forEach(l => { if (c.inst) l.inst = c.inst; }); });
  COURSES.push(
    {
      id: 'k-prvni', inst: 'piano', title: 'První tóny', desc: 'Pět prstů, pět kláves. Každý prst má svou barvu a číslo.',
      lessons: [
        P({ id: 'k1', title: 'Pravá ruka: C D E', bpm: 60, seq: 'C4:2 D4:2 E4:2 r:2 E4:2 D4:2 C4:2 r:2 C4 D4 E4 D4 C4 E4 C4:2', tip: 'Palec (1) polož na C uprostřed klaviatury. Ukazovák hraje D, prostředníček E.' }),
        P({ id: 'k2', title: 'Pravá ruka: C až G', bpm: 65, seq: 'C4 D4 E4 F4 G4:2 r:2 G4 F4 E4 D4 C4:2 r:2 C4 E4 G4 E4 D4 F4 E4 D4 C4:4', tip: 'Celá ruka v poloze C: palec na C, malíček na G. Prsty nech zakulacené.' }),
        P({ id: 'k3', title: 'Levá ruka: C až G', bpm: 60, seq: 'C3 D3 E3 F3 G3:2 r:2 G3 F3 E3 D3 C3:2 r:2 C3 G3 E3 G3 F3 D3 C3:2', tip: 'V levé ruce je to zrcadlově: malíček (5) na C, palec (1) na G.' }),
        P({ id: 'k4', title: 'Stupnice C dur', bpm: 70, seq: 'C4 D4 E4 F4 G4 A4 B4 C5:2 r:1 C5 B4 A4 G4 F4 E4 D4 C4:4', tip: 'Po E podlož palec pod prsty na F. Cestou dolů přelož prostředníček přes palec.' }),
        P({ id: 'k5', title: 'Černé klávesy: G dur', bpm: 70, seq: 'G4 A4 B4 C5 D5 E5 F#5 G5:2 r:1 G5 F#5 E5 D5 C5 B4 A4 G4:4', tip: 'Fis je černá klávesa vpravo od F.' }),
      ],
    },
    {
      id: 'k-ruce', inst: 'piano', title: 'Obě ruce', desc: 'Pravá hraje melodii, levá drží basy.',
      lessons: [
        P({ id: 'k6', title: 'Ruce se střídají', bpm: 60, seq: 'C4 D4 E4:2 C3 D3 E3:2 G4 F4 E4:2 G3 F3 E3:2 C4 E4 G4:2 C3:4', tip: 'Melodii si ruce předávají. Druhá ruka zatím leží připravená na klávesách.' }),
        P({ id: 'k7', title: 'Dlouhý bas pod melodií', bpm: 60, seq: 'C4:1+C3:4 D4 E4 C4 D4:1+G3:4 E4 F4 D4 E4:1+C3:4 F4 G4 E4 D4:2+G3:2 C4:2+C3:2', tip: 'Levá zmáčkne klávesu a drží ji celý takt. Levá ruka má v notách jen obrys.' }),
        P({ id: 'k8', song: true, title: 'Óda na radost oběma rukama', bpm: 80, level: 2, composer: 'L. van Beethoven', seq: 'E4:1+C3:4 E4 F4 G4 G4:1+G3:4 F4 E4 D4 C4:1+C3:4 C4 D4 E4 E4:1.5+G3:4 D4:.5 D4:2 E4:1+C3:4 E4 F4 G4 G4:1+G3:4 F4 E4 D4 C4:1+C3:4 C4 D4 E4 D4:1.5+G3:2 C4:.5 C4:2+C3:2', tip: 'Nejdřív každou ruku zvlášť, pak spolu.' }),
      ],
    },
    {
      id: 'k-akordy', inst: 'piano', title: 'Akordy na klávesách', desc: 'Tři tóny najednou, levá ruka přidá základní tón.',
      lessons: [
        { id: 'k9', inst: 'piano', title: 'C a G', kind: 'chords', bpm: 60, sig: 4, seq: rep('C:4 G:4', 4), tip: 'Zmáčkni všechny klávesy naráz a drž.' },
        { id: 'k10', inst: 'piano', title: 'C – Am – F – G', kind: 'chords', bpm: 60, sig: 4, seq: rep('C:4 Am:4 F:4 G:4', 3), tip: 'Obraty jsou zvolené tak, aby se ruka skoro nehýbala.' },
        { id: 'k11', inst: 'piano', song: true, title: 'Pop progrese v rytmu', kind: 'chords', bpm: 76, sig: 4, level: 3, seq: rep('C:4 G:4 Am:4 F:4', 4), tip: 'V nastavení skladby si zvol obtížnost: jen akordy, s basem, nebo celý rytmus.' },
      ],
    },
  );

  window.STRINGRR = { finalize, findChord, parseChord, transposeChord, chordId, QUAL, OPEN, CHORDS, CHORD_LIST, CHORD_GROUPS, COURSES, build, noteToMidi, midiToPos, tuning };
})();
