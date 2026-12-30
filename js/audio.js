/* STRINGRR – audio: mikrofon, detekce výšky tónu, chroma pro akordy, syntéza kytary, metronom */
(() => {
  'use strict';
  const A = {
    ctx: null, out: null, micOn: false, an: null, anF: null, buf: null, fbuf: null,
    info: { rms: 0, freq: 0, midi: null, clarity: 0, stable: false, onset: 0, chroma: null },
    hist: [], midiHist: [], cache: new Map(), nsdf: null, chr: new Float32Array(12),
  };

  A.ensure = function () {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      this.ctx = new C({ latencyHint: 'interactive' });
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.9;
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  };

  // opts: { deviceId, boost }
  A.opts = { deviceId: '', boost: 3 };
  A.startMic = async function () {
    this.ensure();
    if (this.micOn) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const e = new Error('nosupport'); e.name = 'NoSupport'; throw e;
    }
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* iOS 17+ only */ }
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    if (this.opts.deviceId) audio.deviceId = { exact: this.opts.deviceId };
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio }); }
    catch (e) {
      // uložený mikrofon už neexistuje → zkus výchozí
      if (this.opts.deviceId && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) {
        delete audio.deviceId; st = await navigator.mediaDevices.getUserMedia({ audio });
      } else throw e;
    }
    this.stream = st;
    const tr = st.getAudioTracks()[0];
    this.label = tr ? tr.label : '';
    this.track = tr; // tr.muted = Windows/hardware ztlumení (posílá nuly)
    this.src = this.ctx.createMediaStreamSource(st);
    this.gain = this.ctx.createGain(); this.gain.gain.value = this.opts.boost;
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0;
    this.anF = this.ctx.createAnalyser(); this.anF.fftSize = 8192; this.anF.smoothingTimeConstant = 0;
    this.mute = this.ctx.createGain(); this.mute.gain.value = 0;
    this.src.connect(this.gain); this.gain.connect(this.an); this.gain.connect(this.anF);
    this.an.connect(this.mute); this.mute.connect(this.ctx.destination); // Safari zpracovává jen připojený graf
    this.buf = new Float32Array(this.an.fftSize);
    this.fbuf = new Float32Array(this.anF.frequencyBinCount);
    this.nsdf = new Float32Array(this.an.fftSize);
    this.micOn = true; this.startedAt = performance.now(); this.peak = 0;
    if (this.ctx.state !== 'running') await this.ctx.resume();
    return true;
  };
  A.stopMic = function () {
    if (!this.micOn) return;
    try { this.stream.getTracks().forEach(t => t.stop()); this.src.disconnect(); this.gain.disconnect(); this.an.disconnect(); this.mute.disconnect(); } catch (e) { /* */ }
    this.micOn = false;
  };
  A.setBoost = function (v) { this.opts.boost = v; if (this.gain) this.gain.gain.value = v; };
  A.devices = async function () {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'); } catch (e) { return []; }
  };

  // McLeod Pitch Method (NSDF)
  function detect(buf, sr, nsdf) {
    const N = buf.length;
    let rms = 0;
    for (let i = 0; i < N; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / N);
    const minT = Math.floor(sr / 1400), maxT = Math.min(Math.floor(sr / 70), N >> 1);
    const W = N - maxT;
    for (let t = 0; t <= maxT; t++) {
      let ac = 0, m = 0;
      for (let i = 0; i < W; i++) { const a = buf[i], b = buf[i + t]; ac += a * b; m += a * a + b * b; }
      nsdf[t] = m > 0 ? (2 * ac) / m : 0;
    }
    let t0 = 1;
    while (t0 < maxT && nsdf[t0] > 0) t0++;
    const peaks = [];
    let best = -1;
    for (let t = t0; t < maxT; t++) {
      if (nsdf[t] > 0) {
        let pk = t;
        while (t < maxT && nsdf[t] > 0) { if (nsdf[t] > nsdf[pk]) pk = t; t++; }
        if (pk >= minT) { peaks.push(pk); if (nsdf[pk] > best) best = nsdf[pk]; }
      }
    }
    if (!peaks.length || best < 0.5) return { rms, freq: 0, clarity: Math.max(0, best) };
    const thr = 0.88 * best;
    const p = peaks.find(k => nsdf[k] >= thr);
    const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1];
    const den = a - 2 * b + c;
    const sh = den ? (0.5 * (a - c)) / den : 0;
    return { rms, freq: sr / (p + sh), clarity: b };
  }

  A.frame = function (wantChroma, gate, pitchGate) {
    if (pitchGate == null) pitchGate = gate * 0.6;
    const I = this.info;
    if (!this.micOn) return I;
    this.an.getFloatTimeDomainData(this.buf);
    const r = detect(this.buf, this.ctx.sampleRate, this.nsdf);
    const now = performance.now();
    I.rms = r.rms; if (r.rms > this.peak) this.peak = r.rms;
    const h = this.hist;
    const past = h.length >= 4 ? h[h.length - 4] : 0;
    if (r.rms > gate && r.rms > past * 1.45 + gate * 0.3 && now - I.onset > 100) { I.onset = now; this.newOnset = true; }
    h.push(r.rms); if (h.length > 8) h.shift();
    if (r.rms > pitchGate && r.freq > 60 && r.freq < 1500 && r.clarity > 0.82) {
      I.freq = r.freq; I.midi = 69 + 12 * Math.log2(r.freq / 440); I.clarity = r.clarity;
    } else { I.freq = 0; I.midi = null; I.clarity = r.clarity; }
    const mh = this.midiHist;
    mh.push(I.midi == null ? null : Math.round(I.midi)); if (mh.length > 3) mh.shift();
    I.stable = I.midi != null && mh.length >= 2 && mh[mh.length - 1] === mh[mh.length - 2];
    I.chroma = wantChroma ? this.chroma() : null;
    return I;
  };

  A.chroma = function () {
    const f = this.fbuf;
    this.anF.getFloatFrequencyData(f);
    const n = f.length, bw = this.ctx.sampleRate / (2 * n);
    const c = new Float32Array(12);
    const lo = Math.max(1, Math.floor(75 / bw)), hi = Math.min(n - 2, Math.ceil(1600 / bw));
    // lineární spektrum + historie, abychom po úderu znali „co nově přibylo“ i podle frekvence
    const lh = this.linHist || (this.linHist = []);
    const lin = lh.length >= 5 ? lh.shift() : new Float32Array(n);
    for (let i = lo; i <= hi; i++) lin[i] = Math.pow(10, f[i] / 20);
    if (this.newOnset) this.baseLin = lh.length ? lh[0].slice() : null;
    lh.push(lin); this.curLin = lin; this.bw = bw;
    let fmx = 0;
    for (let i = lo; i <= hi; i++) { const v = lin[i] - (this.baseLin ? this.baseLin[i] * 1.1 : 0); if (v > fmx) fmx = v; }
    this.freshMax = fmx;
    for (let i = lo; i <= hi; i++) {
      const v = f[i];
      if (v > f[i - 1] && v >= f[i + 1] && v > -80) {
        const a = f[i - 1], cc = f[i + 1], d = a - 2 * v + cc;
        const sh = d ? (0.5 * (a - cc)) / d : 0;
        const fr = (i + sh) * bw;
        const m = 69 + 12 * Math.log2(fr / 440);
        const pc = ((Math.round(m) % 12) + 12) % 12;
        c[pc] += Math.pow(10, v / 20);
      }
    }
    // „Čerstvé“ spektrum: co přibylo od posledního úderu (bez doznívajících tónů).
    const rh = this.rawHist || (this.rawHist = []);
    if (this.newOnset) { this.base = rh.length ? rh[0] : new Float32Array(12); this.newOnset = false; }
    rh.push(c); if (rh.length > 5) rh.shift();
    const fr = this.info.fresh || (this.info.fresh = new Float32Array(12));
    let fm = 0;
    for (let k = 0; k < 12; k++) { fr[k] = Math.max(0, c[k] - (this.base ? this.base[k] * 1.1 : 0)); if (fr[k] > fm) fm = fr[k]; }
    for (let k = 0; k < 12; k++) fr[k] = fm > 0 ? fr[k] / fm : 0;
    let s = 0; for (let k = 0; k < 12; k++) s += c[k] * c[k];
    s = Math.sqrt(s);
    const p = this.chr;
    for (let k = 0; k < 12; k++) p[k] = p[k] * 0.3 + (s > 0 ? c[k] / s : 0) * 0.7;
    return p;
  };

  // Kolik nově zaznělo přímo na základní frekvenci tónu (0–1 vůči nejsilnějšímu novému vrcholu).
  // Alikvóty melodie leží vždy výš, takže basový tón se tím pozná spolehlivě.
  A.freshAt = function (midi) {
    if (!this.curLin || !this.freshMax) return 0;
    const f0 = 440 * Math.pow(2, (midi - 69) / 12), bw = this.bw, cur = this.curLin, base = this.baseLin;
    const fr = i => Math.max(0, cur[i] - (base ? base[i] * 1.1 : 0));
    const a = Math.floor((f0 * Math.pow(2, -0.5 / 12)) / bw), b = Math.max(a, Math.ceil((f0 * Math.pow(2, 0.5 / 12)) / bw));
    let v = 0;
    for (let i = a; i <= b; i++) v = Math.max(v, fr(i));
    // tónový vrchol: musí výrazně převyšovat okolí (úder trsátka je plochý šum přes celé spektrum)
    let nb = 0, k = 0;
    for (let i = Math.max(1, a - 9); i <= a - 3; i++) { nb += fr(i); k++; }
    for (let i = b + 3; i <= b + 9; i++) { nb += fr(i); k++; }
    nb = k ? nb / k : 0;
    if (v < nb * 3) return 0;
    return v / this.freshMax;
  };

  // Zní tón právě teď (bez ohledu na to, kdy začal)? Tónový vrchol na základní frekvenci.
  A.presentAt = function (midi) {
    const cur = this.curLin; if (!cur) return false;
    const f0 = 440 * Math.pow(2, (midi - 69) / 12), bw = this.bw;
    const a = Math.floor((f0 * Math.pow(2, -0.5 / 12)) / bw), b = Math.max(a, Math.ceil((f0 * Math.pow(2, 0.5 / 12)) / bw));
    let v = 0, mx = 0, nb = 0, k = 0;
    for (let i = a; i <= b; i++) v = Math.max(v, cur[i]);
    for (let i = Math.max(1, a - 9); i <= a - 3; i++) { nb += cur[i]; k++; }
    for (let i = b + 3; i <= b + 9; i++) { nb += cur[i]; k++; }
    for (let i = 1; i < cur.length; i++) if (cur[i] > mx) mx = cur[i];
    return v >= (k ? nb / k : 0) * 3 && v >= mx * 0.05;
  };

  /* ---------- syntéza ---------- */
  // Společný dozvuk a „tělo“ nástroje – bez nich zní struny suše a strojově.
  A.fx = function () {
    if (this._fx) return this._fx;
    const ctx = this.ctx, inp = ctx.createGain(), sr = ctx.sampleRate;
    const pk = (f, q, g) => { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
    const b1 = pk(110, 1.2, 4), b2 = pk(220, 1.4, 2.5), b3 = pk(2600, 0.8, 2);
    inp.connect(b1); b1.connect(b2); b2.connect(b3); b3.connect(this.out);
    const len = Math.floor(sr * 0.9), ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += 0.35 * ((Math.random() * 2 - 1) - lp); d[i] = lp * Math.pow(1 - i / len, 3.2); } }
    const cv = ctx.createConvolver(); cv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.16;
    b3.connect(cv); cv.connect(wet); wet.connect(this.out);
    return (this._fx = inp);
  };
  // Karplus–Strong s přesným laděním (zlomkové zpoždění), místem drnknutí a jasem podle síly úderu
  A.pluckBuf = function (midi, bright = 1) {
    const vr = this.rr = ((this.rr || 0) + 1) % 3, key = midi + ':' + bright + ':' + vr;
    if (this.cache.has(key)) return this.cache.get(key);
    const sr = this.ctx.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
    const len = Math.floor(sr * 2.6), per = sr / f - 0.5, N = Math.max(2, Math.floor(per - 0.1)), fr = per - N;
    const C = (1 - fr) / (1 + fr); // všepropustný článek dorovná zlomek vzorku
    const b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    const ex = new Float32Array(N), k = [0.25, 0.42, 0.7][bright]; let lp = 0;
    for (let i = 0; i < N; i++) { lp += k * ((Math.random() * 2 - 1) - lp); ex[i] = lp; }
    const pick = Math.max(1, Math.floor(N * (0.17 + 0.03 * vr))); let mx = 0, mean = 0;
    for (let i = 0; i < N; i++) { d[i] = ex[i] - 0.85 * ex[(i - pick + N) % N]; mean += d[i]; }
    mean /= N; for (let i = 0; i < N; i++) { d[i] -= mean; mx = Math.max(mx, Math.abs(d[i])); }
    for (let i = 0; i < N; i++) d[i] /= mx || 1;
    const t60 = midi < 50 ? 4.2 : midi < 60 ? 3.4 : midi < 70 ? 2.4 : 1.6, decay = Math.pow(10, -3 / (t60 * f));
    let x1 = 0, y1 = 0, prev = 0;
    for (let i = N; i < len; i++) {
      const cur = d[i - N], x = decay * 0.5 * (cur + prev); prev = cur;
      const y = C * x + x1 - C * y1; x1 = x; y1 = y; d[i] = y;
    }
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    this.cache.set(key, b);
    return b;
  };
  // klavír: sčítané harmonické s mírnou neharmonicitou, dvoufázový dozvuk a úder kladívka
  A.pianoBuf = function (midi) {
    const key = 'p' + midi; if (this.cache.has(key)) return this.cache.get(key);
    const sr = this.ctx.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12), len = Math.floor(sr * 3), b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    const B = 0.0004, H = Math.min(14, Math.floor(sr * 0.42 / f)), T = Math.max(0.5, 3.2 - (midi - 36) * 0.035);
    for (let h = 1; h <= H; h++) {
      const fh = f * h * Math.sqrt(1 + B * h * h), amp = Math.pow(h, -1.35) * (h % 7 ? 1 : 0.3), ph = Math.random() * 6.28, w = 2 * Math.PI * fh / sr;
      const e1 = Math.exp(-1 / (sr * T * 0.22 / Math.sqrt(h))), e2 = Math.exp(-1 / (sr * T / Math.sqrt(h))); let a1 = 0.65 * amp, a2 = 0.35 * amp;
      for (let i = 0; i < len; i++) { d[i] += (a1 + a2) * Math.sin(w * i + ph); a1 *= e1; a2 *= e2; }
    }
    let lp = 0; for (let i = 0; i < sr * 0.03; i++) { lp += 0.2 * ((Math.random() * 2 - 1) - lp); d[i] += lp * 0.5 * (1 - i / (sr * 0.03)); }
    let mx = 0; for (let i = 0; i < len; i++) { if (i < 90) d[i] *= i / 90; mx = Math.max(mx, Math.abs(d[i])); }
    const fade = Math.floor(sr * 0.2); for (let i = 0; i < len; i++) { d[i] /= mx; if (i > len - fade) d[i] *= (len - i) / fade; }
    this.cache.set(key, b); return b;
  };

  // o: { delay, gain, dest, dur (po kolika s ztlumit), inst, bright }
  A.tone = function (midi, o = {}) {
    const ctx = this.ensure(), src = ctx.createBufferSource(), piano = o.inst === 'piano';
    src.buffer = piano ? this.pianoBuf(midi) : this.pluckBuf(midi, o.bright == null ? 1 : o.bright);
    const g = ctx.createGain(), gain = o.gain == null ? 0.5 : o.gain; g.gain.value = gain;
    src.connect(g); g.connect(o.dest || this.fx());
    const t0 = ctx.currentTime + Math.max(0, o.delay || 0);
    src.start(t0);
    if (o.dur > 0 && o.dur < 2.5) { g.gain.setValueAtTime(gain, t0 + o.dur); g.gain.setTargetAtTime(0, t0 + o.dur, piano ? 0.09 : 0.05); src.stop(t0 + o.dur + 0.5); }
    return src;
  };
  A.note = function (midi, delay = 0, gain = 0.5, dest = null, dur = 0) { return this.tone(midi, { delay, gain, dest, dur }); };
  // výstup, který jde naráz ztlumit (ukázka, zastavení)
  A.bus = function () { const ctx = this.ensure(); const g = ctx.createGain(); g.connect(this.fx()); return g; };

  /* Úder přes struny. dir 'd' = shora dolů (od tlusté struny k tenké), 'u' = zpátky nahoru (hlavně tenké struny).
     acc 0 lehce / 1 normálně / 2 důraz. Každý úder má trochu jiné načasování a sílu, jako ruka. */
  A.strum = function (frets, open, o = {}) {
    const up = o.dir === 'u', acc = o.acc == null ? 1 : o.acc, base = o.gain == null ? 0.3 : o.gain;
    let st = frets.map((f, s) => (f >= 0 ? { s, m: open[s] + f + (o.capo || 0) } : null)).filter(Boolean);
    if (up) st = st.slice(-(acc === 2 ? 5 : 4)).reverse();
    else if (acc === 0 && st.length > 4) st = st.slice(0, 5); // lehký úder nedojede až na nejtenčí strunu
    const gap = (up ? 0.007 : 0.011) * (acc === 2 ? 0.75 : acc === 0 ? 1.25 : 1) * (0.85 + Math.random() * 0.3);
    const vol = base * [0.5, 0.78, 1.18][acc] * (up ? 0.82 : 1) * (0.93 + Math.random() * 0.14);
    let t = Math.max(0, (o.delay || 0) + (Math.random() - 0.5) * 0.008);
    st.forEach((q, i) => {
      const lean = up ? 1 - i * 0.09 : acc === 2 ? 1 : 1 - i * 0.05;
      this.tone(q.m, { delay: t, gain: vol * lean * (0.92 + Math.random() * 0.16), dest: o.dest, dur: o.dur, bright: acc });
      t += gap * (0.85 + Math.random() * 0.3);
    });
  };
  A.chord = function (frets, open, gain = 0.32) { this.strum(frets, open, { gain, acc: 1 }); };

  // rozbor nahrávky (30s ukázka): nástupy → autokorelace → tempo; vrací i zvuk pro odhad akordů
  A.analyzeClip = async function (url) {
    const ab = await (await fetch(url)).arrayBuffer();
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, au = await new C(1, 44100, 44100).decodeAudioData(ab);
    // nástupy v pěti pásmech (basy až činely), po 10 ms
    const x = au.getChannelData(0), hop = Math.round(au.sampleRate / 100), n = Math.floor(x.length / hop), on = new Float32Array(n);
    const cut = [0.01, 0.05, 0.2, 0.6], lp = [0, 0, 0, 0]; let prevL = null, mean = 0;
    for (let i = 0; i < n; i++) {
      const e = [0, 0, 0, 0, 0];
      for (let k = i * hop; k < (i + 1) * hop; k++) {
        let q = 0;
        for (let j = 0; j < 4; j++) { lp[j] += cut[j] * (x[k] - lp[j]); const d = lp[j] - q; e[j] += d * d; q = lp[j]; }
        const d = x[k] - q; e[4] += d * d;
      }
      const l = e.map(v => Math.log(1e-5 + v / hop));
      if (prevL) l.forEach((v, j) => { on[i] += Math.max(0, v - prevL[j]); });
      prevL = l; mean += on[i] / n;
    }
    for (let i = 0; i < n; i++) on[i] -= mean;
    const M = Math.min(n - 1, 410), acf = new Float32Array(M);
    for (let L = 0; L < M; L++) { let s = 0; for (let i = 0; i + L < n; i++) s += on[i] * on[i + L]; acf[L] = s / (n - L); }
    const ac = lag => { const a = Math.floor(lag), w = lag - a; return a + 1 < M ? acf[a] * (1 - w) + acf[a + 1] * w : 0; };
    // šestnáctiny dobu potvrzují, třetiny ji zpochybňují (jinak se plete 87 a 116 BPM)
    let best = 0, bs = -1e9;
    for (let bpm = 60; bpm <= 180; bpm += 0.5) {
      const L = 6000 / bpm, sc = (ac(L) + 0.6 * ac(2 * L) + 0.5 * ac(4 * L) + 0.3 * ac(L / 4) - 0.3 * (ac(L / 3) + ac(2 * L / 3))) * Math.exp(-0.5 * Math.pow(Math.log2(bpm / 100) / 0.75, 2));
      if (sc > bs) { bs = sc; best = bpm; }
    }
    return { bpm: Math.round(best), on, x, sr: au.sampleRate };
  };

  A.click = function (accent, vol = 0.6) {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = accent ? 1760 : 1180;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * vol + 0.0001, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + 0.06);
  };

  window.SAudio = A;
})();
