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
  const CHORDS = {};
  for (const [name, frets, fingers, grp] of CHORD_LIST) {
    const tpl = new Float32Array(12);
    const pcs = new Set();
    frets.forEach((f, s) => { if (f >= 0) { const pc = (OPEN[s] + f) % 12; tpl[pc] += 1; pcs.add(pc); } });
    let n = 0; for (let i = 0; i < 12; i++) n += tpl[i] * tpl[i]; n = Math.sqrt(n);
    for (let i = 0; i < 12; i++) tpl[i] /= n;
    CHORDS[name] = { name, frets, fingers, grp, tpl, pcs: [...pcs] };
  }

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
  // ladění: '' = standardní, 'D' = drop D (6. struna D2)
  const tuning = l => (l && l.tune === 'D' ? [38, 45, 50, 55, 59, 64] : OPEN);

  function build(lesson) {
    const ev = [];
    let t = 0;
    const errs = [];
    const op = tuning(lesson);
    let lab = null, cl = null; // značka akordového tvaru [C] … [-]
    const toks = String(lesson.seq || '').replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean);
    const notePos = tok => {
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
          const ch = CHORDS[tok] || CHORDS[tok.replace(/^H/, 'B')];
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

  window.STRINGRR = { OPEN, CHORDS, CHORD_LIST, CHORD_GROUPS, COURSES, build, noteToMidi, midiToPos, tuning };
})();
