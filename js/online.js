/* STRINGRR – přidání písně podle názvu.
   1. iTunes Search (Apple): najde nahrávky podle názvu, délku a 30s ukázku
   2. ListenBrainz: k nahrávce najde její Spotify ID
   3. Chordonomicon (Hugging Face, CC BY-NC 4.0): akordy a stavba písně podle toho ID
   Když tam píseň není, akordy se odhadnou z ukázky (js/listen.js).
   Vše běží z prohlížeče bez klíče. Posílá se jen hledaný název a interpret. */
(() => {
  'use strict';
  const D = window.STRINGRR;
  const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const clean = t => String(t).replace(/\s*[([][^)\]]*(remaster|version|deluxe|edit|live|mix|feat|mono|stereo|bonus|anniversary|explicit|from )[^)\]]*[)\]]/ig, '').replace(/\s+-\s+.*(remaster|version|edit|mix|live).*$/i, '').trim();
  async function getJson(url, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return await r.json(); }
    finally { clearTimeout(t); }
  }

  async function search(q) {
    // bez media=music: s ním Apple na iPhonu a iPadu přesměruje do aplikace Hudba (musics://) a hledání selže
    const j = await getJson('https://itunes.apple.com/search?entity=song&limit=40&country=cz&term=' + encodeURIComponent(q), 12000);
    const seen = new Set(), out = [];
    // napřed výsledky, které obsahují všechna hledaná slova; akustické, živé a remixy až za studiovou verzí (pokud je uživatel sám nehledá)
    const ALT = /acoustic|akustick|\blive\b|živě|remix|\brmx\b|instrumental|\bdemo\b|\bcover\b/i, toks = norm(q).split(/[^a-z0-9]+/).filter(t => t.length > 1);
    const rank = r => { const k = norm(r.trackName + ' ' + r.artistName); return (toks.every(t => k.includes(t)) ? 0 : 2) + (!ALT.test(q) && ALT.test(r.trackName) ? 1 : 0); };
    const res = (j.results || []).filter(r => r.trackName && r.artistName && !/sped up|slowed|nightcore/i.test(r.trackName)).sort((a, b) => rank(a) - rank(b));
    for (const r of res) {
      const title = clean(r.trackName), k = norm(title) + '|' + norm(r.artistName);
      if (/karaoke|tribute|originally performed|made famous/i.test(r.artistName + r.trackName + (r.collectionName || '')) || seen.has(k)) continue;
      seen.add(k);
      out.push({ title, artist: r.artistName, album: r.collectionName || '', year: (r.releaseDate || '').slice(0, 4), dur: (r.trackTimeMillis || 0) / 1000, art: r.artworkUrl60 || '', preview: r.previewUrl || '' });
      if (out.length >= 8) break;
    }
    return out;
  }

  const DS = ['Musictheory94/Chordonomicon', 'avgtrash/Chordonomicon'];
  async function fetchRows(ids) {
    const where = ids.slice(0, 50).map(i => `"spotify_song_id"='${i}'`).join(' OR ');
    let err;
    // server si index občas teprve načítá (503) – zkus zrcadlo a pak ještě jednou
    for (let k = 0; k < 4; k++) {
      try {
        const j = await getJson(`https://datasets-server.huggingface.co/filter?dataset=${encodeURIComponent(DS[k % 2])}&config=default&split=train&length=10&where=${encodeURIComponent(where)}`, 35000);
        return j.rows.map(r => r.row);
      } catch (e) { err = e; await new Promise(r => setTimeout(r, 1200)); }
    }
    throw err;
  }
  async function idsFor(song) {
    const ask = async (t, a) => (await getJson('https://labs.api.listenbrainz.org/spotify-id-from-metadata/json?' + new URLSearchParams({ artist_name: a, release_name: '', track_name: t }), 15000)).flatMap(x => x.spotify_track_ids || []);
    let ids = await ask(song.title, song.artist);
    const a1 = song.artist.split(/\s*(?:,|&| feat\.? | ft\.? )\s*/i)[0];
    if (!ids.length && a1 !== song.artist) ids = await ask(song.title, a1);
    return [...new Set(ids)].filter(i => /^[A-Za-z0-9]{10,30}$/.test(i));
  }
  // vrátí zápisy akordů; když přesná nahrávka chybí, zkusí stejnojmenné písně od jiných interpretů (others = výsledky hledání); nemusí jít o coververzi
  async function chordsFor(song, others = []) {
    const uniq = rows => { const seen = new Set(); return rows.filter(r => r.chords && !seen.has(r.chords) && seen.add(r.chords)).slice(0, 3); };
    const ids = await idsFor(song);
    if (ids.length) { const r = uniq(await fetchRows(ids)); if (r.length) return r; }
    const cov = others.filter(o => o !== song && norm(o.title) === norm(song.title)).slice(0, 6);
    if (!cov.length) return [];
    const by = {};
    (await Promise.all(cov.map(o => idsFor(o).catch(() => [])))).forEach((l, i) => l.forEach(id => { by[id] = cov[i].artist; }));
    if (!Object.keys(by).length) return [];
    return uniq((await fetchRows(Object.keys(by))).map(r => Object.assign({}, r, { cover: by[r.spotify_song_id] })));
  }

  /* ---------- převod na varianty ---------- */
  const SEC = { intro: 'Předehra', verse: 'Sloka', chorus: 'Refrén', prechorus: 'Před refrénem', bridge: 'Most', solo: 'Sólo', interlude: 'Mezihra', outro: 'Závěr', instrumental: 'Mezihra' };
  function parseRow(txt) { // -> [{name, ch: [názvy]}]
    const secs = []; let cur = null, lost = 0;
    for (const tok of txt.split(/\s+/)) {
      const m = /^<([a-z-]+?)_?(\d*)>$/i.exec(tok);
      if (m) { const b = m[1].toLowerCase().replace(/[^a-z]/g, ''); cur = { name: (SEC[b] || m[1]) + (m[2] && m[2] !== '1' ? ' ' + m[2] : ''), ch: [] }; secs.push(cur); continue; }
      const c = D.findChord(tok); if (!c) { if (tok) lost++; continue; }
      if (!cur) { cur = { name: 'Píseň', ch: [] }; secs.push(cur); }
      cur.ch.push(c.name);
    }
    return { secs: secs.filter(s => s.ch.length), lost };
  }
  const basic = n => { const p = D.parseChord(n); return D.chordId(p.pc, /^(m|m7|dim)$/.test(p.q) ? 'm' : ''); };
  const hard = n => { const f = D.CHORDS[n].frets, g = D.CHORDS[n].fingers; return n === 'F' ? 0.6 : D.CHORDS[n].grp === 4 ? 0.4 : g.filter((x, i) => x === 1 && f[i] > 0).length > 1 ? 1 : g.some(x => x === 4) ? 0.25 : 0; };
  function bestCapo(all) {
    let b = { n: 0, c: 1e9 };
    for (let n = 0; n <= 7; n++) { const c = all.reduce((a, x) => a + hard(D.transposeChord(x, -n)), 0) / all.length + n * 0.012; if (c < b.c - 1e-9) b = { n, c }; }
    return b;
  }
  function toSong(secs, song, bpm, opt) {
    const map = c => D.transposeChord(opt.basic ? basic(c) : c, -(opt.capo || 0));
    const list = secs.map(s => ({ name: s.name, ch: s.ch.map(map) }));
    const n = list.reduce((a, s) => a + s.ch.length, 0), beats = song.dur ? song.dur * bpm / 60 : n * 4;
    const per = beats / n < 2.9 ? 2 : 4; // jak dlouho trvá akord: podle délky nahrávky
    let bar = 0; const marks = [], toks = [];
    list.forEach((s, i) => {
      const a = Math.floor(bar) + 1;
      s.ch.forEach(c => { toks.push(c + ':' + per); bar += per / 4; });
      if (bar % 1) { toks[toks.length - 1] = s.ch[s.ch.length - 1] + ':' + (per + 2); bar += 0.5; } // sekce začíná na začátku taktu
      if (!marks.some(m => m.name.replace(/ \d+$/, '') === s.name.replace(/ \d+$/, '')) && list.length > 1) marks.push({ name: s.name, a, b: bar });
    });
    const chs = [...new Set(list.flatMap(s => s.ch))], h = chs.reduce((a, c) => a + hard(c), 0);
    return { title: song.title, composer: song.artist, kind: 'chords', bpm, sig: 4, seq: toks.join(' '), capo: opt.capo || 0, chs, marks, vname: opt.name, vdesc: opt.desc, level: Math.min(5, 1 + Math.round(h * 0.9 + Math.max(0, chs.length - 4) * 0.25)), online: 'chordonomicon' };
  }
  function variants(rows, song, bpm) {
    const out = [], seen = new Set();
    const add = v => { const k = v.seq + v.capo; if (!seen.has(k)) { seen.add(k); out.push(v); } };
    rows.forEach((r, i) => {
      const { secs } = parseRow(r.chords); const all = secs.flatMap(s => s.ch);
      if (all.length < 3) return;
      const sfx = (r.cover ? ` – ${r.cover}` : '') + (rows.length > 1 ? ` (zápis ${i + 1})` : '');
      add(toSong(secs, song, bpm, { name: 'Původní akordy' + sfx, desc: r.cover ? `Stejnojmenná píseň od ${r.cover}: může to být coververze v jiné tónině, nebo úplně jiná píseň.` : 'Se všemi barvami akordů, bez zjednodušení.' }));
      const c1 = bestCapo(all);
      if (c1.n) add(toSong(secs, song, bpm, { capo: c1.n, name: `Lehčí hmaty, kapodastr na ${c1.n}. pražci` + sfx, desc: 'Zní jako originál, ale hraješ jednodušší tvary.' }));
      const bas = all.map(basic), c2 = bestCapo(bas);
      add(toSong(secs, song, bpm, { basic: true, capo: c2.n, name: (c2.n ? `Nejjednodušší, kapodastr na ${c2.n}. pražci` : 'Nejjednodušší') + sfx, desc: 'Jen základní durové a mollové akordy.' }));
    });
    return out;
  }
  // akordy odhadnuté z ukázky: bars = [[akord] nebo [půl taktu, půl taktu], …]
  function fromClip(bars, song, bpm) {
    const all = bars.flat(), cp = bestCapo(all), make = (capo, name, desc) => {
      const b = bars.map(x => x.map(c => D.transposeChord(c, -capo))), chs = [...new Set(b.flat())], h = chs.reduce((a, c) => a + hard(c), 0);
      return { title: song.title, composer: song.artist, kind: 'chords', bpm, sig: 4, seq: b.map(x => x.map(c => c + ':' + 4 / x.length).join(' ')).join(' '), capo, chs, marks: [], vname: name, vdesc: desc, level: Math.min(5, 1 + Math.round(h * 0.9 + Math.max(0, chs.length - 4) * 0.25)), online: 'clip', tip: `Akordy jsou odhad z 30s ukázky nahrávky, hraj je dokola.${capo ? ` Dej kapodastr na ${capo}. pražec.` : ''}` };
    };
    const out = [make(0, 'Odhad z nahrávky', 'Akordy, které slyším ve 30s ukázce. Jen úsek písně, hraj ho dokola.')];
    if (cp.n) out.push(make(cp.n, `Odhad z nahrávky, kapodastr na ${cp.n}. pražci`, 'Totéž s jednoduššími hmaty.'));
    return out;
  }
  window.SOnline = { search, chordsFor, variants, fromClip, norm, parseRow };
})();
