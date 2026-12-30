/* STRINGRR – odhad akordů z 30s ukázky nahrávky (když je databáze akordů nemá).
   Spektrum → 12 tónů na dobu → nejpravděpodobnější řada durových a mollových akordů (Viterbi).
   Počítá se přímo v zařízení, nic se neukládá ani neposílá. */
(() => {
  'use strict';
  const D = window.STRINGRR, N = 8192, HOP = 1024, SR = 11025;
  const pause = () => new Promise(r => setTimeout(r)); // ať mezitím nezamrzne obrazovka

  const cos = new Float32Array(N / 2), sin = new Float32Array(N / 2), win = new Float32Array(N);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); }
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  function fft(re, im) {
    for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let len = 2; len <= N; len <<= 1) {
      const h = len >> 1, st = N / len;
      for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
        const c = cos[k * st], s = sin[k * st], a = i + k, b = a + h, x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }

  // vrcholy spektra v každém okně: [výška v půltónech, síla]
  async function peaks(x, sr) {
    const q = Math.round(sr / SR), n = Math.floor(x.length / q) - 2, y = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 2 * q; k++) s += x[i * q + k]; y[i] = s / (2 * q); }
    const bw = sr / q / N, lo = Math.ceil(50 / bw), hi = Math.floor(2000 / bw), out = [], re = new Float32Array(N), im = new Float32Array(N), mag = new Float32Array(hi + 2);
    for (let t = 0; t * HOP < n; t++) { // okno je vystředěné na čas t * HOP
      for (let i = 0; i < N; i++) { const p = t * HOP - N / 2 + i; re[i] = p >= 0 && p < n ? y[p] * win[i] : 0; im[i] = 0; }
      fft(re, im);
      let mx = 1e-9; for (let i = lo - 1; i <= hi + 1; i++) { mag[i] = Math.hypot(re[i], im[i]); if (mag[i] > mx) mx = mag[i]; }
      const pk = [];
      for (let i = lo; i <= hi; i++) if (mag[i] > mag[i - 1] && mag[i] >= mag[i + 1] && mag[i] > mx * 0.01) {
        const d = mag[i - 1] - 2 * mag[i] + mag[i + 1], f = (i + (d ? 0.5 * (mag[i - 1] - mag[i + 1]) / d : 0)) * bw;
        pk.push([69 + 12 * Math.log2(f / 440), Math.sqrt(mag[i])]);
      }
      out.push(pk); if (t % 40 === 39) await pause();
    }
    return { fr: out, dt: HOP * q / sr };
  }

  // přesné tempo a fáze dob: mřížka, na které leží nejvíc nástupů
  function beatGrid(on, bpm) {
    let best = { s: -1e9 };
    for (let b = bpm * 0.975; b <= bpm * 1.025; b += bpm * 0.0008) {
      const p = 6000 / b;
      for (let o = 0; o < p; o += 1) { let s = 0, n = 0; for (let t = o; t < on.length - 1; t += p) { const i = Math.round(t); s += on[i] + 0.5 * ((on[i - 1] || 0) + (on[i + 1] || 0)); n++; } s /= n; if (s > best.s) best = { s, p: p / 100, o: o / 100 }; }
    }
    return best;
  }

  const unit = v => { const s = Math.sqrt(v.reduce((a, b) => a + b * b, 0)) || 1; return v.map(q => q / s); };
  // šablony: kořen, tercie, kvinta + slabší alikvóty
  const TPL = []; for (let m = 0; m < 2; m++) for (let r = 0; r < 12; r++) {
    const t = Array(12).fill(0);
    [[0, 1], [m ? 3 : 4, 0.9], [7, 0.95]].forEach(([iv, w]) => { [[0, 1], [7, 0.2], [4, 0.1]].forEach(([h, g]) => { t[(r + iv + h) % 12] += w * g; }); });
    TPL.push(unit(t));
  }
  // stupně v durové tónině: I ii iii IV V vi běžné, ostatní vzácné
  const inKey = (c, k) => { const d = ((c % 12) - k + 12) % 12, m = c >= 12; return m ? (d === 2 || d === 4 || d === 9 ? 1 : 0) : (d === 0 || d === 5 || d === 7 ? 1 : d === 10 ? 0.5 : 0); };

  async function chords({ x, sr, on, bpm }) {
    const { fr, dt } = await peaks(x, sr);
    // ladění nahrávky (některé jsou o kousek výš nebo níž než 440 Hz)
    let cs = 0, sn = 0; fr.forEach(f => f.forEach(([m, w]) => { const a = 2 * Math.PI * m; cs += w * Math.cos(a); sn += w * Math.sin(a); }));
    const tune = Math.atan2(sn, cs) / (2 * Math.PI);
    const g = beatGrid(on, bpm), nb = Math.floor((x.length / sr - g.o) / g.p); if (nb < 8) return null;
    const T = [], B = [];
    for (let b = 0; b < nb; b++) {
      const a = (g.o + b * g.p) / dt, z = (g.o + (b + 1) * g.p) / dt, t = Array(12).fill(0), bs = Array(12).fill(0);
      for (let i = Math.max(0, Math.round(a + 0.5)); i <= Math.min(fr.length - 1, Math.max(Math.round(a + 0.5), Math.round(z - 0.5))); i++) for (const [m0, w] of fr[i]) {
        const m = m0 - tune, r = Math.round(m), e = w * Math.exp(-Math.pow((m - r) / 0.25, 2)), pc = ((r % 12) + 12) % 12;
        if (m > 47) t[pc] += e * Math.exp(-0.5 * Math.pow((m - 64) / 13, 2));
        if (m < 53) bs[pc] += e;
      }
      T.push(unit(t)); B.push(unit(bs));
    }
    const emit = T.map((t, b) => TPL.map((p, c) => p.reduce((a, v, i) => a + v * t[i], 0) + 0.4 * B[b][c % 12] + 0.05 * B[b][(c + 7) % 12]));
    // tónina: ve které škále leží nejvíc
    let key = 0, ks = -1e9; for (let k = 0; k < 12; k++) { let s = 0; emit.forEach(e => { let m = -1; e.forEach((v, c) => { m = Math.max(m, v + 0.1 * inKey(c, k)); }); s += m; }); if (s > ks) { ks = s; key = k; } }
    // první doba taktu: změny akordů padají hlavně na ni, zkus všechny čtyři možnosti
    let best = null;
    for (let off = 0; off < 4; off++) {
      let sc = emit[0].map((v, c) => v + 0.07 * inKey(c, key)); const bk = [];
      for (let b = 1; b < nb; b++) {
        const ph = (b - off + 4) % 4, cost = ph === 0 ? 0.08 : ph === 2 ? 0.17 : 0.4, top = sc.indexOf(Math.max(...sc)), prev = [], nx = [];
        for (let c = 0; c < 24; c++) { const stay = sc[c], move = sc[top] - cost; prev[c] = stay >= move ? c : top; nx[c] = Math.max(stay, move) + emit[b][c] + 0.07 * inKey(c, key); }
        bk.push(prev); sc = nx;
      }
      const s = Math.max(...sc); if (best && s <= best.s) continue;
      const path = [sc.indexOf(s)]; for (let b = nb - 2; b >= 0; b--) path.unshift(bk[b][path[0]]);
      best = { s, off, path };
    }
    const name = c => D.chordId(c % 12, c >= 12 ? 'm' : ''), bars = [];
    for (let b = best.off; b + 4 <= nb; b += 4) { const p = best.path.slice(b, b + 4).map(name); bars.push(p[0] === p[1] && p[2] === p[3] ? (p[1] === p[2] ? [p[0]] : [p[0], p[2]]) : [p[1], p[2]].every(q => q === p[1]) ? [p[1]] : [p[0], p[2]]); }
    return { bpm: Math.round(60 / g.p), bars, start: g.o + best.off * g.p };
  }
  window.SListen = { chords };
})();
