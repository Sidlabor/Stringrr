"""Mutopia MIDI -> Struna seq. Prstoklad (Viterbi), souzvuky, akordové tvary, části, obtížnost."""
import json, os, re, glob, sys, math, zipfile, io, itertools, collections
sys.path.insert(0, os.path.dirname(__file__))
from midi import parse

OPEN = [40, 45, 50, 55, 59, 64]
STD = list(OPEN)
MAXF = 20
CHORDS = [  # název, pražce od tlusté E (shodné s js/data.js)
    ('Em', [0, 2, 2, 0, 0, 0]), ('E', [0, 2, 2, 1, 0, 0]), ('Am', [-1, 0, 2, 2, 1, 0]), ('A', [-1, 0, 2, 2, 2, 0]),
    ('D', [-1, -1, 0, 2, 3, 2]), ('Dm', [-1, -1, 0, 2, 3, 1]), ('G', [3, 2, 0, 0, 0, 3]), ('C', [-1, 3, 2, 0, 1, 0]),
    ('F', [-1, -1, 3, 2, 1, 1]), ('E7', [0, 2, 0, 1, 0, 0]), ('A7', [-1, 0, 2, 0, 2, 0]), ('D7', [-1, -1, 0, 2, 1, 2]),
    ('G7', [3, 2, 0, 0, 0, 1]), ('B7', [-1, 2, 1, 2, 0, 2]), ('Em7', [0, 2, 0, 0, 0, 0]),
]
for i, (n, fr) in enumerate(CHORDS):
    CHORDS[i] = (n, fr, {(OPEN[s] + f) % 12 for s, f in enumerate(fr) if f >= 0})
ROOT = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

SCR = os.path.dirname(__file__)
EXCLUDE = {27, 46, 48, 290, 372, 373, 374}


def fmt(x):
    s = ('%.3f' % x).rstrip('0').rstrip('.')
    return s[1:] if s.startswith('0.') else s or '0'


def lily_partial(path):
    """Délka předtaktu ve čtvrťových dobách z .ly (\\partial 8 / 4. / 4*3)."""
    if not path or not os.path.exists(path): return None
    try:
        if path.endswith('.zip'):
            return None
        s = open(path, encoding='utf8', errors='replace').read()
    except Exception:
        return None
    s = re.sub(r'%.*', '', s)
    m = re.findall(r'\\partial\s+(\d+)(\.*)(?:\s*\*\s*(\d+)(?:/(\d+))?)?', s)
    if len(m) != 1: return 0.0 if not m else None
    d, dots, mul, div = m[0]
    v = 4.0 / int(d); add = v
    for _ in dots: add /= 2; v += add
    if mul: v *= int(mul) / (int(div) if div else 1)
    return v


def candidates(pitches):
    """Všechna rozložení tónů jednoho úderu na různé struny."""
    opts = []
    for p in pitches:
        o = [(s, p - OPEN[s]) for s in range(6) if 0 <= p - OPEN[s] <= MAXF]
        if not o: return None
        opts.append(o)
    res = []
    for combo in itertools.product(*opts):
        ss = [c[0] for c in combo]
        if len(set(ss)) < len(ss): continue
        # vyšší tón musí být na tenčí struně než nižší (jinak křížení – nepraktické)
        ok = True
        srt = sorted(zip(pitches, combo))
        for a, b in zip(srt, srt[1:]):
            if a[0] < b[0] and a[1][0] > b[1][0]: ok = False; break
        if not ok: continue
        fr = [c[1] for c in combo if c[1] > 0]
        if fr:
            span = max(fr) - min(fr)
            lo = min(fr)
            if span > (5 if lo >= 5 else 4): continue
            if len(fr) > 4:
                # barré: tóny na nejnižším pražci můžou být jedním prstem
                if sum(1 for f in fr if f > lo) > 3: continue
        res.append(tuple(combo))
    return res


def static_cost(combo):
    fr = [f for s, f in combo if f > 0]
    c = 0.0
    if fr:
        lo, hi = min(fr), max(fr)
        c += 0.35 * lo + 0.15 * max(0, hi - 5) + 0.25 * (hi - lo)
        if hi > 12: c += 1.5 * (hi - 12)
        c += 0.1 * len(fr)
    return c


def pos_of(combo):
    fr = [f for s, f in combo if f > 0]
    return (min(fr), max(fr)) if fr else None


def fingering(groups):
    """groups: [(t, [(pitch, dur)])]. Vrací pro každou skupinu tuple (s,f) v pořadí pitch."""
    cands = []
    for t, notes in groups:
        ps = [p for p, d in notes]
        cs = candidates(ps)
        if not cs: return None  # (řeší playable() předem)
        cs.sort(key=static_cost)
        cands.append(cs[:48])
    INF = 1e18
    prev_cost = [static_cost(c) for c in cands[0]]
    back = [[None] * len(cands[0])]
    for gi in range(1, len(groups)):
        t, notes = groups[gi]
        pt, pnotes = groups[gi - 1]
        held = [k for k, (p, d) in enumerate(pnotes) if pt + d > t + 1e-6]  # tóny předchozího úderu, které ještě znějí
        dtb = t - pt
        cur_cost, cur_back = [], []
        for c in cands[gi]:
            sc = static_cost(c)
            pc = pos_of(c)
            best, bi = INF, -1
            for j, pcomb in enumerate(cands[gi - 1]):
                v = prev_cost[j] + sc
                pp = pos_of(pcomb)
                if pc and pp:
                    # ruka pokrývá 4 pražce: posun = vzdálenost mezi možnými polohami ruky
                    a1, b1 = (max(1, pp[1] - 3), pp[0]) if pp[1] - 3 <= pp[0] else (pp[0], pp[0])
                    a2, b2 = (max(1, pc[1] - 3), pc[0]) if pc[1] - 3 <= pc[0] else (pc[0], pc[0])
                    sh = max(0, a2 - b1, a1 - b2)
                    if sh: v += (0.8 + 0.45 * sh) * (1.6 if dtb < 0.5 else 1.0)
                # držený tón na stejné struně by se utnul; prsty držených tónů musí dosáhnout
                if held:
                    used = {s for s, f in c}
                    for k in held:
                        hs, hf = pcomb[k]
                        if hs in used: v += 3.0
                        if hf > 0:
                            for s, f in c:
                                if f > 0 and abs(f - hf) > 4: v += 4.0
                if v < best: best, bi = v, j
            cur_cost.append(best); cur_back.append(bi)
        prev_cost = cur_cost; back.append(cur_back)
    # zpětný průchod
    j = min(range(len(prev_cost)), key=lambda k: prev_cost[k])
    out = []
    for gi in range(len(groups) - 1, -1, -1):
        out.append(cands[gi][j])
        j = back[gi][j] if gi else j
    out.reverse()
    return out


def chord_pass(groups, fing, bar, sig_units, off):
    """V úsecích (takt / půl taktu) zkusí tóny rozložit do tvaru otevřeného akordu. Vrací {index skupiny: název}."""
    win = bar / 2 if sig_units >= 4 and sig_units % 2 == 0 else bar
    labels = {}
    if not groups: return labels
    end = groups[-1][0] + 1
    w0 = off - bar * math.ceil(off / bar) if off > 0 else 0.0
    w = w0
    gi = 0
    last = None
    while w < end:
        idx = []
        while gi < len(groups) and groups[gi][0] < w + win - 1e-6:
            if groups[gi][0] >= w - 1e-6: idx.append(gi)
            gi += 1
        w += win
        if not idx: continue
        notes = [(k, j, p) for k in idx for j, (p, d) in enumerate(groups[k][1])]
        pcs = {p % 12 for _, _, p in notes}
        if len(notes) < 3 or len(pcs) < 2:
            if last: labels[idx[0]] = '-'
            last = None; continue
        bestc = None
        for name, fr, cp in CHORDS:
            if not pcs <= cp: continue
            if ROOT[name[0]] not in pcs: continue
            assign = {}
            ok = True
            for k in idx:
                used = set(); row = []
                for j, (p, d) in sorted(enumerate(groups[k][1]), key=lambda x: -x[1][0]):
                    opts = [s for s in range(6) if s not in used and ((fr[s] >= 0 and OPEN[s] + fr[s] == p) or (fr[s] == -1 and p == OPEN[s]))]
                    if not opts: ok = False; break
                    s = opts[0]; used.add(s); row.append((j, (s, p - OPEN[s])))
                if not ok: break
                assign[k] = row
            if not ok: continue
            fretted = {(s, f) for row in assign.values() for j, (s, f) in row if f > 0}
            if len(fretted) < 2: continue
            extra = len(cp - pcs)
            if bestc is None or extra < bestc[0]: bestc = (extra, name, assign)
        if not bestc:
            if last: labels[idx[0]] = '-'
            last = None; continue
        _, name, assign = bestc
        for k, row in assign.items():
            lst = list(fing[k])
            for j, sf in row: lst[j] = sf
            fing[k] = tuple(lst)
        if name != last: labels[idx[0]] = name
        last = name
    return labels


def convert(path, partial):
    return convert_m(parse(path), partial)


def convert_m(m, partial):
    div = m['div']
    raw = []
    trs = [tr for tr in m['tracks'] if tr['notes']]
    keep = []
    for tr in trs:  # notový zápis + tabulatura = stejné tóny dvakrát
        on = {n[0] for n in tr['notes']}
        if any(len(on & k) > 0.9 * max(len(on), len(k)) for k in [{n[0] for n in x['notes']} for x in keep]): continue
        keep.append(tr)
    for tr in keep:
        for s, d, p, ch in tr['notes']:
            if ch == 9: continue
            raw.append((s / div, max(d / div, 1 / 16), p))
    if not raw: return None, 'prázdné'
    sigs = sorted(set((a, b) for t, a, b in m['sigs'])) or [(4, 4)]
    num, den = (m['sigs'][0][1], m['sigs'][0][2]) if m['sigs'] else (4, 4)
    sigev = sorted((t / div, a * 4 / b) for t, a, b in m['sigs']) or [(0.0, num * 4 / den)]
    irregular = any(abs(q - sigev[0][1]) > 1e-6 for t, q in sigev)
    tempos = m['tempos']
    qbpm = 60e6 / tempos[0][1] if tempos else 120
    if len({round(60e6 / x[1]) for x in tempos}) > 1:
        # zachovej převládající tempo (vážené délkou)
        tl = tempos + [(max(s + d for s, d, p in raw) * div, None)]
        acc = collections.Counter()
        for (t0, us), (t1, _) in zip(tl, tl[1:]):
            acc[round(60e6 / us)] += t1 - t0
        qbpm = acc.most_common(1)[0][0]
    unit = 0.5 if den == 8 else 1.0           # délka jedné „doby“ ve čtvrťových
    sig = num if den == 8 else int(round(num * 4 / den))
    bpm = round(qbpm / unit)
    bar_q = sig * unit
    lo = min(p for s, d, p in raw)
    shift = 0
    if lo >= 50 and not m.get('arranged'):   # kytara se píše o oktávu výš, než zní
        shift = -12; raw = [(s, d, p - 12) for s, d, p in raw]; lo -= 12
    global OPEN
    OPEN = list(STD)
    tune = ''
    if lo in (38, 39):
        OPEN[0] = 38; tune = 'D'
    elif lo < 38: return None, 'ladění (tón pod D2)'
    if max(p for s, d, p in raw) > OPEN[5] + MAXF: return None, 'příliš vysoko'
    # skupiny úderů
    raw.sort()
    by = collections.OrderedDict()
    for s, d, p in raw:
        k = round(s * 96) / 96
        dd = by.setdefault(k, {})
        dd[p] = max(dd.get(p, 0), d)
    groups = [(t, sorted(v.items(), key=lambda x: -x[0])) for t, v in by.items()]
    groups = [(t, ns[:6]) for t, ns in groups]
    # předtakt
    if partial is None:
        best, bo = -1, 0.0
        step = 0.25
        for k in range(int(bar_q / step)):
            o = k * step
            sc = 0
            for t, ns in groups:
                if abs(((t - o) / bar_q) - round((t - o) / bar_q)) < 1e-6:
                    sc += 1 + sum(min(d, bar_q) for p, d in ns) + (2 if ns[-1][0] < 52 else 0)
            if sc > best: best, bo = sc, o
        off = bo
    else:
        off = partial % bar_q
    lead = (bar_q - off) % bar_q   # pauza na začátku, aby takty začínaly na násobcích
    dropped = 0
    for gi, (t, ns) in enumerate(groups):
        ns = list(ns)
        while ns and not candidates([p for p, d in ns]):
            if len(ns) <= 1: ns = []; break
            # vynech vnitřní hlas (nebo zdvojený tón), melodii a bas nech
            k = len(ns) // 2 if len(ns) > 2 else len(ns) - 1
            ns.pop(k); dropped += 1
        groups[gi] = (t, ns)
    groups = [g for g in groups if g[1]]
    if dropped > 0.06 * sum(len(ns) for t, ns in groups): return None, 'nehratelné (%d)' % dropped
    fing = fingering(groups)
    if fing is None: return None, 'nehratelné'
    gq = [(t + lead, ns) for t, ns in groups]
    end_q = max(t + min(d, 2 * bar_q) for t, ns in gq for p, d in ns)
    # začátky taktů (ve čtvrťových, po posunu o předtakt)
    barq = [0.0] if lead > 1e-6 else []
    t = (bar_q - lead) % bar_q if lead > 1e-6 else 0.0
    while t + lead < end_q - 1e-6:
        barq.append(t + lead)
        ln = [q for tt, q in sigev if tt <= t + 1e-6][-1] if irregular else bar_q
        nx = t + ln
        if irregular:
            mid = [tt for tt, q in sigev if t + 1e-6 < tt < nx - 1e-6]
            if mid: nx = mid[0]
        t = nx
    labels = chord_pass(gq, fing, bar_q, sig, 0.0)
    # sestav zápis (v dobách)
    toks = []
    if lead + groups[0][0] > 1e-6: toks.append('r:' + fmt((lead + groups[0][0]) / unit))
    for gi, (t, ns) in enumerate(gq):
        if gi in labels: toks.append('[' + labels[gi] + ']')
        nxt = gq[gi + 1][0] if gi + 1 < len(gq) else None
        parts = []
        for (p, d), (s, f) in zip(ns, fing[gi]):
            dd = min(d, 2 * bar_q)
            parts.append(((6 - s), f, dd / unit, p))
        parts.sort(key=lambda x: -x[3])
        tok = '+'.join('%d/%d:%s' % (st, f, fmt(d)) for st, f, d, p in parts)
        mind = min(x[2] for x in parts)
        adv = (nxt - t) / unit if nxt is not None else mind
        if abs(adv - mind) > 1e-3: tok += '~' + fmt(adv)
        toks.append(tok)
    bars = len(barq)
    # obtížnost
    sec_per_q = 60 / qbpm
    on = [t for t, ns in gq]
    dur_s = (on[-1] - on[0]) * sec_per_q + 0.5
    nps = len(on) / max(dur_s, 1)
    # nejhustší místa: 90. percentil hustoty přes 2 takty
    wl = 2 * bar_q
    dens = []
    j = 0
    for i, t in enumerate(on):
        while on[j] < t - wl: j += 1
        dens.append((i - j + 1) / (wl * sec_per_q))
    dens.sort(); peak = dens[int(0.9 * (len(dens) - 1))]
    poly = sum(len(ns) for t, ns in gq) / len(gq)
    frets = [f for c in fing for s, f in c if f > 0]
    hi_share = sum(1 for f in frets if f > 5) / max(1, len(frets))
    posl = [pos_of(c)[0] for c in fing if pos_of(c)]
    shifts = sum(1 for a, b in zip(posl, posl[1:]) if abs(a - b) > 2) / max(dur_s, 1)
    stretch = sum(1 for c in fing if pos_of(c) and pos_of(c)[1] - pos_of(c)[0] >= 4) / len(fing)
    barre = sum(1 for c in fing if len([1 for s, f in c if f > 0]) >= 4) / len(fing)
    diff = 2.4 * math.log2(1 + peak) + 1.3 * (poly - 1) + 2.2 * hi_share + 1.2 * shifts + 3 * stretch + 3 * barre
    info = dict(sig=sig, bpm=bpm, unit=unit, bars=bars, lead=lead / unit, n=len(gq), notes=sum(len(ns) for t, ns in gq),
                sec=round(bars * bar_q * sec_per_q), nps=round(nps, 2), peak=round(peak, 2), poly=round(poly, 2),
                hi=round(hi_share, 2), shifts=round(shifts, 2), stretch=round(stretch, 3), barre=round(barre, 3),
                diff=round(diff, 3), chords=sum(1 for v in labels.values() if v != '-'), tune=tune, bt=[round(x / unit, 3) for x in barq] + [round(end_q / unit, 3)], irregular=irregular, dropped=dropped, shift=shift)
    return (' '.join(toks), info), None


def segments(bars, sig, bpm, lead_beats):
    """Rozdělení na části po taktech (násobky 4), cca 15–35 s."""
    spb = sig * 60 / bpm
    pick = 1 if lead_beats > 0 else 0  # 1. takt je jen předtakt
    full = bars - pick
    L = 4
    for cand in (4, 8, 12, 16):
        if cand * spb <= 24: L = cand
    if full <= L * 1.5: return [[1, bars]]
    segs = []
    a = 1
    b = pick + L
    while a <= bars:
        segs.append([a, min(b, bars)])
        a = b + 1; b = a + L - 1
    if len(segs) > 1 and segs[-1][1] - segs[-1][0] + 1 < L / 2:
        segs[-2][1] = segs[-1][1]; segs.pop()
    return segs


if __name__ == '__main__':
    survey = json.load(open(os.path.join(SCR, 'survey.json'), encoding='utf8'))
    cat = json.load(open(os.path.join(SCR, 'catalog.json'), encoding='utf8'))
    out, skipped = [], collections.Counter()
    per_idx = collections.Counter(r['idx'] for r in survey)
    seen = collections.Counter()
    for r in survey:
        f = r['f']
        idx = r['idx']
        seen[idx] += 1
        base = os.path.basename(f)
        lyp = None
        if per_idx[idx] == 1:
            c = glob.glob(os.path.join(SCR, 'ly', '%03d_*.ly' % idx))
            lyp = c[0] if c else None
        partial = lily_partial(lyp) if lyp else None
        try:
            res, err = convert(os.path.join(SCR, '..', f) if not os.path.exists(f) else f, partial)
        except Exception as e:
            res, err = None, 'chyba ' + repr(e)[:60]
        if err:
            skipped[err] += 1; print('SKIP', idx, r['title'][:40], err); continue
        seq, info = res
        if idx in EXCLUDE: skipped['jiný nástroj'] += 1; continue
        cells = cat[idx]['cells']
        lic = next((c for c in cells if 'Creative' in c or 'Public Domain' in c), '')
        out.append(dict(idx=idx, part=seen[idx], nparts=per_idx[idx], title=r['title'], comp=r['comp'], op=r['op'], file=base,
                        lic=lic, info_url=('https://www.mutopiaproject.org/cgibin/' + cat[idx]['info'][0]) if cat[idx]['info'] else '',
                        seq=seq, **info))
    print('OK', len(out), dict(skipped))
    json.dump(out, open(os.path.join(SCR, 'converted.json'), 'w', encoding='utf8'), ensure_ascii=False)
