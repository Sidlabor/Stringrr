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

  // Karplus–Strong drnknutí
  A.pluckBuf = function (midi) {
    if (this.cache.has(midi)) return this.cache.get(midi);
    const sr = this.ctx.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
    const len = Math.floor(sr * 2.4), N = Math.max(2, Math.round(sr / f));
    const b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 1; i < N; i++) d[i] = 0.6 * d[i] + 0.4 * d[i - 1];
    const decay = midi > 64 ? 0.994 : 0.997;
    for (let i = N; i < len; i++) d[i] = decay * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
    const fade = Math.floor(sr * 0.05);
    for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
    this.cache.set(midi, b);
    return b;
  };

  // dest = vlastní výstup (ukázka skladby), dur = po kolika sekundách tón ztlumit
  A.note = function (midi, delay = 0, gain = 0.5, dest = null, dur = 0) {
    const ctx = this.ensure();
    const src = ctx.createBufferSource();
    src.buffer = this.pluckBuf(midi);
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(dest || this.out);
    const t0 = ctx.currentTime + Math.max(0, delay);
    src.start(t0);
    if (dur > 0 && dur < 2.3) { g.gain.setValueAtTime(gain, t0 + dur); g.gain.setTargetAtTime(0, t0 + dur, 0.06); src.stop(t0 + dur + 0.4); }
    return src;
  };
  A.bus = function () { const ctx = this.ensure(); const g = ctx.createGain(); g.connect(this.out); return g; };

  A.chord = function (frets, open, gain = 0.32) {
    let k = 0;
    frets.forEach((f, s) => { if (f >= 0) { this.note(open[s] + f, k * 0.028, gain); k++; } });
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
