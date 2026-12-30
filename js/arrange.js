/* STRINGRR – úprava skladeb: prstoklad, obtížnosti, rytmy akordů, klávesy */
(() => {
  'use strict';
  const D = window.STRINGRR;
  const clone = e => Object.assign({}, e, e.parts ? { parts: e.parts.map(q => Object.assign({}, q)) } : null);
  const partsOf = e => e.parts || [e];

  /* ================= hlasy: melodie (m), vnitřní (i), bas (b) ================= */
  function markVoices(ev) {
    const poly = ev.some(e => e.parts);
    let melEnd = -1, melM = 0, avg = null;
    for (const e of ev) {
      const ps = partsOf(e);
      ps.forEach(q => { q.v = 'm'; });
      if (!poly) continue;
      if (e.parts) ps.forEach((q, i) => { q.v = i === 0 ? 'm' : i === ps.length - 1 ? 'b' : 'i'; });
      else {
        const sounding = melEnd > e.t + 0.01 && melM - e.m >= 4;
        const lone = e.m <= 52 && avg != null && avg - e.m >= 9;
        if (sounding || lone) e.v = 'b';
      }
      const top = ps[0];
      if (top.v === 'm') { melM = top.m; melEnd = e.t + top.d; avg = avg == null ? top.m : avg * 0.8 + top.m * 0.2; }
    }
    return poly;
  }
  // složí událost z vybraných hlasů
  function regroup(e, ps) {
    const o = Object.assign({}, e); delete o.parts;
    if (ps.length > 1) return Object.assign(o, { kind: 'g', parts: ps, s: ps[0].s, f: ps[0].f, m: ps[0].m, d: Math.min(...ps.map(q => q.d)), v: undefined });
    return Object.assign(o, { kind: 'n' }, ps[0]);
  }
  /* obtížnost: 1 = jen melodie, 2 = melodie + hlavní basy (těžké doby), 3 = celá úprava */
  function simplify(ev, lvl, sig, barT) {
    if (lvl >= 3) return ev;
    const strong = t => {
      let b = 0; for (const x of barT) { if (x <= t + 1e-6) b = x; else break; }
      const p = t - b; return p < 0.01 || (sig === 4 && Math.abs(p - 2) < 0.01) || (sig === 6 && Math.abs(p - 3) < 0.01);
    };
    const out = [];
    for (const e of ev) {
      const ps = partsOf(e).filter(q => q.v === 'm' || (lvl === 2 && q.v === 'b' && strong(e.t))).map(q => Object.assign({}, q));
      if (!ps.length) continue;
      const o = regroup(e, ps);
      if (lvl === 1) { delete o.lab; delete o.cl; delete o.labEnd; }
      out.push(o);
    }
    // popisky akordů, jejichž první tón vypadl, přesuň na další tón téhož tvaru
    if (lvl === 2) relabel(out);
    return out;
  }
  function relabel(ev) {
    ev.forEach((e, i) => { delete e.lab; delete e.labEnd; if (e.cl && (i === 0 || ev[i - 1].cl !== e.cl)) e.lab = e.cl; });
    ev.forEach((e, i) => {
      if (!e.lab) return;
      let j = i; while (j + 1 < ev.length && ev[j + 1].cl === e.cl) j++;
      e.labEnd = j + 1 < ev.length ? ev[j + 1].t : ev[j].t + ev[j].d;
    });
  }

  /* ================= prstoklad levé ruky na kytaře (1 ukazovák … 4 malíček, 0 prázdná) =================
     Paprskové hledání: drží polohu ruky, respektuje doznívající tóny a tvar akordu. */
  function assignments(ns) {
    const res = [];
    const go = (i, acc, cost) => {
      if (i === ns.length) { res.push({ g: acc.slice(), c: cost }); return; }
      const n = ns[i];
      for (let g = n.fix || 1; g <= (n.fix || 4); g++) {
        let c = cost, ok = true;
        for (let j = 0; j < i && ok; j++) {
          const o = ns[j], og = acc[j];
          if (o.f < n.f && og >= g) { if (n.fix && o.fix) continue; ok = false; }
          else if (o.f === n.f && og >= g) { if (og === g) c += n.fix ? 0 : g === 1 ? 0.8 : 3; else if (!(n.fix && o.fix)) ok = false; }
        }
        if (ok) { acc.push(g); go(i + 1, acc, c); acc.pop(); }
      }
    };
    go(0, [], 0);
    return res;
  }
  function fingerGuitar(ev) {
    let beam = [{ cost: 0, pos: 1, held: [], last: [], prev: null, set: null, free: true }];
    for (const e of ev) {
      const shape = e.cl && D.CHORDS[e.cl];
      const ns = [];
      for (const q of partsOf(e)) {
        q.g = 0;
        if (q.f > 0) ns.push({ q, s: q.s, f: q.f, fix: shape && shape.frets[q.s] === q.f ? shape.fingers[q.s] : 0 });
      }
      if (!ns.length) { beam.forEach(b => { b.free = true; }); continue; }
      ns.sort((a, b) => a.f - b.f || a.s - b.s);
      let asg = assignments(ns);
      if (!asg.length) { ns.forEach(n => { n.fix = 0; }); asg = assignments(ns); }
      if (!asg.length) { const lo = ns[0].f; asg = [{ g: ns.map(n => Math.max(1, Math.min(4, n.f - lo + 1))), c: 0 }]; }
      const next = [];
      for (const st of beam) {
        const held = st.held.filter(h => h.end > e.t + 0.01 && !ns.some(n => n.s === h.s));
        for (const a of asg) {
          let c = st.cost + a.c, lo = 99, hi = -99;
          ns.forEach((n, i) => {
            const p = n.f - a.g[i] + 1; lo = Math.min(lo, p); hi = Math.max(hi, p);
            if (!n.fix) c += a.g[i] === 4 ? 0.35 : a.g[i] === 3 ? 0.08 : 0;
          });
          // krajní prsty se natahují snáz než prostřední
          c += (hi - lo) * 1.6;
          const pos = Math.max(1, ns.length > 1 ? Math.round((lo + hi) / 2) : lo);
          if (lo < 1) c += (1 - lo) * 2.5;
          const mv = Math.abs(pos - st.pos);
          c += mv ? (0.7 + mv * 0.55) * (st.free ? 0.6 : 1) : 0;
          ns.forEach((n, i) => {
            const g = a.g[i];
            for (const h of held) {
              if (h.g === g && !(h.f === n.f && g === 1)) c += 3.5;
              else if ((h.f - n.f) * (h.g - g) < 0) c += 2.5;
            }
            for (const l of st.last) {
              if (l.s === n.s && l.f === n.f) { if (l.g !== g) c += 1.6; }
              else if (l.g === g && l.f !== n.f) c += 1.2;
              else if (l.g === g && l.s !== n.s) c += 0.5;
            }
          });
          next.push({ st, a, c, pos, held });
        }
      }
      next.sort((x, y) => x.c - y.c);
      const seen = new Set(), nb = [];
      for (const n of next) {
        const k = n.pos + ':' + n.a.g.join(''); if (seen.has(k)) continue; seen.add(k);
        const last = ns.map((x, i) => ({ s: x.s, f: x.f, g: n.a.g[i], end: e.t + (x.q.d || e.d) }));
        nb.push({ cost: n.c, pos: n.pos, held: n.held.concat(last), last, prev: n.st, set: ns.map((x, i) => [x.q, n.a.g[i]]), free: false });
        if (nb.length >= 10) break;
      }
      beam = nb;
    }
    for (let b = beam[0]; b && b.set; b = b.prev) b.set.forEach(([q, g]) => { q.g = g; });
    return ev;
  }

  /* ================= prstoklad na klávesách (1 palec … 5 malíček) ================= */
  const BLACK = new Set([1, 3, 6, 8, 10]);
  const isBlack = m => BLACK.has(((m % 12) + 12) % 12);
  function chordFingers(ms, hand) { // ms vzestupně
    const n = ms.length, sp = ms[n - 1] - ms[0];
    let g;
    if (n === 1) return [hand === 'L' ? 5 : 1];
    if (n === 2) g = sp <= 2 ? [1, 2] : sp <= 4 ? [1, 3] : sp <= 6 ? [1, 4] : [1, 5];
    else if (n === 3) g = ms[1] - ms[0] >= 5 ? [1, 3, 5] : ms[2] - ms[1] >= 5 ? [1, 2, 5] : [1, 3, 5];
    else if (n === 4) g = [1, 2, 3, 5]; else g = [1, 2, 3, 4, 5];
    if (hand === 'L') { // zrcadlově
      const sm = ms.map(m => -m).reverse(); g = chordFingers(sm, 'R').slice().reverse();
    }
    return g.slice(0, n);
  }
  function fingerPiano(ev) {
    for (const hand of ['R', 'L']) {
      const dir = hand === 'R' ? 1 : -1, items = [];
      for (const e of ev) { const qs = partsOf(e).filter(q => q.h === hand).sort((a, b) => a.m - b.m); if (qs.length) items.push({ t: e.t, qs }); }
      if (!items.length) continue;
      let prev = null; const tab = [];
      for (const it of items) {
        const row = [];
        const cands = it.qs.length > 1 ? [chordFingers(it.qs.map(q => q.m), hand)] : [[1], [2], [3], [4], [5]];
        for (const g of cands) {
          // krajní klávesa, ze které se pokračuje: u souzvuku nejvyšší (P) / nejnižší (L)
          const idx = hand === 'R' ? g.length - 1 : 0, m = it.qs[idx].m * dir, f = g[idx];
          let own = 0;
          if (g.length === 1) own = (isBlack(it.qs[0].m) && (f === 1 || f === 5) ? 1.2 : 0) + (f === 4 ? 0.25 : f === 5 ? 0.2 : 0);
          let best = 0, bi = -1;
          if (prev) {
            best = 1e9;
            const rest = Math.min(1, Math.max(0.25, 1.4 / Math.max(0.5, it.t - prev.t)));
            prev.row.forEach((p, i) => {
              const d = m - p.m, df = f - p.f; let c;
              if (d === 0) c = df === 0 ? 0 : 1.2;
              else if (d > 0 && df > 0) c = Math.abs(d - df * 1.8) * 0.55;
              else if (d < 0 && df < 0) c = Math.abs(-d + df * 1.8) * 0.55;
              else if (d > 0 && f === 1 && p.f > 1 && p.f < 5 && d <= 5) c = 1.3 + Math.abs(d - 1.5) * 0.4;      // podložení palce
              else if (d < 0 && p.f === 1 && f > 1 && f < 5 && d >= -5) c = 1.3 + Math.abs(d + 1.5) * 0.4;       // překročení přes palec
              else c = 4 + Math.min(6, Math.abs(d) * 0.4);
              c = p.c + Math.min(c, 9) * (it.t - prev.t > 1.5 ? rest : 1);
              if (c < best) { best = c; bi = i; }
            });
          } else if (g.length === 1) {
            // začátek: kolik tónů leží nad/pod prvním v prvních osmi tónech
            const near = items.slice(0, 8).map(x => x.qs[0].m * dir), up = Math.max(...near) - m, dn = m - Math.min(...near);
            best = Math.abs((f - 1) * 1.8 - dn) * 0.4 + Math.max(0, up - (5 - f) * 1.8) * 0.2;
          }
          row.push({ m, f, g, c: best + own, bi });
        }
        prev = { t: it.t, row }; tab.push(row);
      }
      let i = tab[tab.length - 1].reduce((b, r, k, a) => (r.c < a[b].c ? k : b), 0);
      for (let k = tab.length - 1; k >= 0; k--) { const r = tab[k][i]; items[k].qs.forEach((q, j) => { q.g = r.g[j]; }); i = r.bi; }
    }
    return ev;
  }

  /* ================= rytmy akordů: [doba, směr, důraz 0–2] ================= */
  const PATTERNS = {
    whole: { name: '1 úder na takt', hits: { any: [[0, 'd', 2]] } },
    half: { name: 'Půlové ↓ ↓', sigs: [4], hits: { 4: [[0, 'd', 2], [2, 'd', 1]] } },
    quarter: { name: 'Čtvrťové ↓ ↓ ↓ ↓', hits: { 4: [[0, 'd', 1], [1, 'd', 2], [2, 'd', 1], [3, 'd', 2]], 3: [[0, 'd', 2], [1, 'd', 0], [2, 'd', 0]], 2: [[0, 'd', 2], [1, 'd', 1]], 6: [[0, 'd', 2], [2, 'd', 0], [3, 'd', 1], [5, 'd', 0]] } },
    ballad: { name: 'Balada ↓ ↓↑ ↓ ↓↑', hits: { 4: [[0, 'd', 2], [1, 'd', 0], [1.5, 'u', 0], [2, 'd', 1], [3, 'd', 0], [3.5, 'u', 0]], 3: [[0, 'd', 2], [1, 'd', 0], [2, 'd', 0], [2.5, 'u', 0]], 2: [[0, 'd', 2], [1, 'd', 0], [1.5, 'u', 0]], 6: [[0, 'd', 2], [2, 'u', 0], [3, 'd', 1], [4, 'd', 0], [5, 'u', 0]] } },
    folk: { name: 'Folk / pop ↓ ↓↑ ↑↓↑', hits: { 4: [[0, 'd', 1], [1, 'd', 2], [1.5, 'u', 0], [2.5, 'u', 1], [3, 'd', 2], [3.5, 'u', 0]], 3: [[0, 'd', 2], [1, 'd', 1], [1.5, 'u', 0], [2, 'd', 1], [2.5, 'u', 0]], 2: [[0, 'd', 2], [0.5, 'u', 0], [1, 'd', 1], [1.5, 'u', 0]], 6: [[0, 'd', 2], [1, 'u', 0], [2, 'd', 0], [3, 'd', 1], [4, 'u', 0], [5, 'd', 0]] } },
    rock8: { name: 'Rockové osminy ↓↓↓↓', sigs: [4, 2], hits: { 4: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map(t => [t, 'd', t === 1 || t === 3 ? 2 : t % 1 ? 0 : 1]), 2: [0, 0.5, 1, 1.5].map(t => [t, 'd', t === 1 ? 2 : t % 1 ? 0 : 1]) } },
    shuffle: { name: 'Bluesový shuffle ↓ ↑', sigs: [4], hits: { 4: [0, 1, 2, 3].flatMap(t => [[t, 'd', t % 2 ? 2 : 1], [t + 0.667, 'u', 0]]) } },
  };
  const SONG_PAT = { rk01: 'ballad', rk02: 'folk', rk03: 'ballad', rk04: 'ballad', rk05: 'folk', rk06: 'rock8', rk07: 'folk', rk08: 'rock8', rk09: 'ballad', rk10: 'folk', rk11: 'quarter', rk12: 'folk', rk13: 'folk', rk14: 'rock8', rk15: 'ballad', rk16: 'ballad', rk17: 'rock8', rk18: 'folk', rk19: 'rock8', bl03: 'quarter', bl10: 'ballad', bl11: 'ballad', bl12: 'folk', bl15: 'quarter' };
  function patternsFor(sig) { return Object.keys(PATTERNS).filter(k => { const h = PATTERNS[k].hits; return h.any || h[sig]; }); }
  function defaultPattern(L) {
    const id = L.pid || L.id, sig = L.sig || 4;
    let p = L.pat || SONG_PAT[id] || (L.db && L.db.cat === 'blues' ? 'shuffle' : L.bpm > 150 ? 'quarter' : L.bpm < 72 ? 'ballad' : 'folk');
    if (!patternsFor(sig).includes(p)) p = 'quarter';
    return PATTERNS[p].hits[sig] || PATTERNS[p].hits.any ? p : 'whole';
  }
  // souvislé plochy téhož akordu → údery podle rytmu; každá změna akordu má vždy svůj úder
  function strum(ev, { barT, sig, pat }) {
    const spans = [];
    for (const e of ev) {
      const l = spans[spans.length - 1];
      if (l && l.chord === e.chord && Math.abs(l.end - e.t) < 0.02) l.end = e.t + e.d; else spans.push({ chord: e.chord, t: e.t, end: e.t + e.d });
    }
    const pt = PATTERNS[pat], hits = pt.hits[sig] || pt.hits.any || [[0, 'd', 2]], raw = [];
    for (const b of barT) for (const [p, dir, acc] of hits) raw.push({ t: b + p, dir, acc, bar: b });
    const out = [];
    let ri = 0;
    for (const sp of spans) {
      while (ri < raw.length && raw[ri].t < sp.t - 0.02) ri++;
      if (!(ri < raw.length && Math.abs(raw[ri].t - sp.t) < 0.02)) out.push({ kind: 'c', chord: sp.chord, t: sp.t, dir: 'd', acc: 1, chg: true, end: sp.end });
      let first = true;
      while (ri < raw.length && raw[ri].t < sp.end - 0.02) {
        const r = raw[ri++], isFirst = first && Math.abs(r.t - sp.t) < 0.02;
        out.push({ kind: 'c', chord: sp.chord, t: r.t, dir: isFirst ? 'd' : r.dir, acc: r.acc, chg: isFirst, end: sp.end }); first = false;
      }
    }
    out.forEach((e, i) => { const n = out[i + 1]; e.d = Math.min(e.end, n ? n.t : e.end) - e.t; });
    return out;
  }
  // rytmus zapsaný v lekci: jen doplní směr a důraz podle doby v taktu
  function accentAsWritten(ev, barT, sig) {
    ev.forEach((e, i) => {
      let b = 0; for (const x of barT) { if (x <= e.t + 1e-6) b = x; else break; }
      const p = e.t - b, half = Math.abs(p % 1) > 0.05;
      e.dir = half ? 'u' : 'd'; e.acc = p < 0.02 ? 2 : sig === 4 && Math.abs(p - 2) < 0.02 ? 1 : 0;
      e.chg = i === 0 || ev[i - 1].chord !== e.chord;
    });
    return ev;
  }

  /* ================= klávesy ================= */
  function pianoNotes(ev, native) {
    if (native) { ev.forEach(e => partsOf(e).forEach(q => { q.h = q.m < 60 ? 'L' : 'R'; })); return ev; }
    const mel = [], bas = [];
    ev.forEach(e => partsOf(e).forEach(q => (q.v === 'b' ? bas : mel).push(q.m)));
    const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    // kytara zní níž než klavírní melodie – pravou ruku posuň o oktávu, ať se ruce nepletou
    const up = avg(mel) < 64 || (bas.length && avg(mel) - avg(bas) < 14 && avg(mel) < 72) ? 12 : 0;
    return ev.map(e => {
      const ps = partsOf(e).map(q => Object.assign({}, q));
      ps.forEach(q => { q.h = q.v === 'b' ? 'L' : 'R'; if (q.h === 'R') q.m += up; });
      // vnitřní hlasy mimo rozpětí pravé ruky vezme levá
      const top = Math.max(...ps.filter(q => q.h === 'R').map(q => q.m), -99);
      ps.forEach(q => { if (q.v === 'i' && top - q.m > 12) { q.h = 'L'; q.m -= up; } });
      const uniq = ps.filter((q, i) => ps.findIndex(x => x.m === q.m) === i).sort((a, b) => b.m - a.m);
      const o = regroup(e, uniq); delete o.lab; delete o.cl; delete o.labEnd; return o;
    });
  }
  function pianoChords(ev, lvl) {
    let prev = null;
    for (const e of ev) {
      const p = D.parseChord(e.chord), ints = D.QUAL[p.q] || [0, 4, 7];
      const pcs = ints.slice(0, lvl === 1 ? 3 : 4).map(i => (p.pc + i) % 12);
      let best = null;
      if (!e.chg && prev && prev.chord === e.chord) best = prev.rh;
      else {
        for (let inv = 0; inv < pcs.length; inv++) for (const base of [52, 60]) {
          let m = base + ((pcs[inv] - base % 12) + 12) % 12; const v = [m];
          for (let k = 1; k < pcs.length; k++) { const pc = pcs[(inv + k) % pcs.length]; m += ((pc - m % 12) + 12) % 12 || 12; v.push(m); }
          const c = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - 64) * 0.6 + (prev ? Math.abs(v[0] - prev.rh[0]) + Math.abs(v[v.length - 1] - prev.rh[prev.rh.length - 1]) : inv * 2) + (v[0] < 53 || v[v.length - 1] > 79 ? 20 : 0);
          if (!best || c < best.c) best = Object.assign(v, { c });
        }
      }
      const rh = best, gR = chordFingers(rh, 'R'), ps = rh.map((m, i) => ({ s: m, f: 0, m, d: e.d, h: 'R', g: gR[i] }));
      const root = 36 + ((p.pc - 0) + 12) % 12;
      if (lvl >= 2 && (e.chg || lvl === 3 && e.acc === 2)) {
        ps.push({ s: root, f: 0, m: root, d: e.d, h: 'L', g: 5 });
        if (lvl === 3 && e.chg) ps.push({ s: root + 7, f: 0, m: root + 7, d: e.d, h: 'L', g: 1 });
      }
      ps.sort((a, b) => b.m - a.m);
      prev = { chord: e.chord, rh };
      e.parts = ps; e.m = ps[0].m; e.piano = true;
    }
    return ev;
  }

  /* ================= hlavní vstup =================
     o: { inst, lvl, pat, sig, barT, rhythmic (píseň = lze měnit rytmus), native, capo, off } */
  function arrange(src, kind, o) {
    let ev = src.map(clone);
    if (kind === 'chords') {
      if (o.rhythmic) ev = strum(ev, { barT: o.barT, sig: o.sig, pat: o.lvl === 1 ? 'whole' : o.lvl === 2 ? 'quarter' : o.pat });
      else accentAsWritten(ev, o.barT, o.sig);
      if (o.inst === 'piano') { if (o.capo) ev.forEach(e => { e.chord = D.transposeChord(e.chord, o.capo); }); ev = pianoChords(ev, o.rhythmic ? o.lvl : 2); }
    } else {
      // kapodastr zvedne znějící výšku; na klávesách hraj skutečnou výšku originálu (off = podladěná kytara, basa…)
      const up = o.native ? 0 : (o.capo || 0) + (o.inst === 'piano' ? o.off || 0 : 0);
      if (up) ev.forEach(e => { if (e.parts) e.parts.forEach(q => { q.m += up; }); e.m += up; });
      markVoices(ev);
      ev = simplify(ev, o.lvl, o.sig, o.barT);
      if (o.inst === 'piano') { ev = pianoNotes(ev, o.native); fingerPiano(ev); } else fingerGuitar(ev);
    }
    D.finalize(ev);
    // nejmenší mezera k sousedním úderům – okno hodnocení nesmí přesáhnout do dalšího úderu
    ev.forEach((e, i) => { e.gap = Math.min(i ? e.t - ev[i - 1].t : 9, i + 1 < ev.length ? ev[i + 1].t - e.t : 9) || 9; });
    ev.errors = []; ev.len = src.len;
    return ev;
  }

  const FING = {
    guitar: { 1: ['Ukazovák', 1], 2: ['Prostředník', 2], 3: ['Prsteník', 3], 4: ['Malík', 4] },
    piano: { 1: ['Palec', 0], 2: ['Ukazovák', 1], 3: ['Prostředník', 2], 4: ['Prsteník', 3], 5: ['Malík', 4] },
  };
  window.SArr = { arrange, strum, PATTERNS, patternsFor, defaultPattern, FING, isBlack, hasLevels: (ev, kind, rhythmic) => (kind === 'chords' ? !!rhythmic : ev.some(e => e.parts)) };
})();
