"""Mutopia MIDI (klavír, varhany, smyčce, zpěv…) -> kytarové aranžmá: melodie + basy.

Melodie = horní hlas (skyline), bas = nejnižší hlas. Transpozice do kytarové tóniny
(C G D A E dur, a e d h moll), oktávy tak, aby melodie ležela do 15. pražce a bas nešel pod E2.
Bas buď celý (polyfonie, Bach), nebo zjednodušený na jeden tón za dobu – vybere se hratelnější.
Pak stejný převod jako u kytarových skladeb (convert.convert_m): prstoklad, obtížnost.
Výstup: mut2/arranged.json
"""
import json, os, sys, glob, collections, traceback
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
from midi import parse
import convert

ROOT = sys.argv[1] if len(sys.argv) > 1 else 'mut2'
GOOD_MAJ = {0, 7, 2, 9, 4}      # C G D A E
GOOD_MIN = {9, 4, 2, 11}        # a e d h
MEL_TOP, MEL_MAX, BASS_MIN = 76, 81, 40
NATIVE = ('for Guitar', 'for Lute, Guitar', 'for Lute', 'for Guitar solo', 'for Baroque Lute')


def notes_of(m):
    trs = [tr for tr in m['tracks'] if tr['notes']]
    keep = []
    for tr in trs:
        on = {n[0] for n in tr['notes']}
        if any(len(on & k) > 0.9 * max(len(on), len(k)) for k in [{n[0] for n in x['notes']} for x in keep]): continue
        keep.append(tr)
    return [(s, d, p) for tr in keep for s, d, p, ch in tr['notes'] if ch != 9 and d > 0]


def voices(ns, div):
    """-> melodie [(s,d,p)], bas [(s,d,p)] v tick."""
    by = collections.defaultdict(list)
    for s, d, p in ns: by[s].append((d, p))
    onsets = sorted(by)
    sounding = []  # (end, p, start)
    mel, bass = [], []
    eps = div // 32 or 1
    for t in onsets:
        sounding = [x for x in sounding if x[0] > t + eps]
        cur = by[t]
        hi = max(p for d, p in cur); lo = min(p for d, p in cur)
        hi_d = max(d for d, p in cur if p == hi); lo_d = max(d for d, p in cur if p == lo)
        top_s = max([x[1] for x in sounding], default=-1)
        bot_s = min([x[1] for x in sounding], default=999)
        is_mel = hi >= top_s
        if is_mel: mel.append((t, hi_d, hi))
        if lo != hi or not is_mel:
            if lo <= bot_s: bass.append((t, lo_d, lo))
        for d, p in cur: sounding.append((t + d, p, t))
    return mel, bass


def legato(v, maxlen):
    out = []
    for i, (s, d, p) in enumerate(v):
        nx = v[i + 1][0] if i + 1 < len(v) else s + d
        out.append((s, max(1, min(d, nx - s, maxlen)), p))
    return out


def simplify_bass(bass, div, step):
    """Jeden basový tón na každou dobu (nejnižší v okně), drží do dalšího."""
    out, i = [], 0
    w = step * div
    while i < len(bass):
        s0 = bass[i][0]
        win = [b for b in bass[i:] if b[0] < s0 + w]
        lo = min(win, key=lambda b: b[2])
        out.append((s0, None, lo[2]))
        i += len(win)
    res = []
    for k, (s, _, p) in enumerate(out):
        nx = out[k + 1][0] if k + 1 < len(out) else s + w
        res.append((s, nx - s, p))
    return res


def tonic(m, ns):
    if m['keys']:
        sf, mi = m['keys'][0][1], m['keys'][0][2]
        maj = (sf * 7) % 12
        return ((maj + 9) % 12, True) if mi else (maj, False)
    # odhad: poslední basový tón, terc podle četnosti
    last = min((x for x in ns if x[0] == max(y[0] for y in ns)), key=lambda x: x[2])[2] % 12
    h = collections.Counter(p % 12 for s, d, p in ns)
    return last, h[(last + 3) % 12] > h[(last + 4) % 12]


def candidates(mel, bass, ton, minor):
    good = GOOD_MIN if minor else GOOD_MAJ
    res = []
    mp = sorted(p for s, d, p in mel)
    bp = [p for s, d, p in bass]
    for tgt in good:
        base = (tgt - ton) % 12
        for sh in (base - 36, base - 24, base - 12, base, base + 12):
            mx = mp[-1] + sh
            hi_cnt = sum(1 for p in mp if p + sh > MEL_TOP)
            fold = sum(1 for p in mp if p + sh > MEL_MAX)
            low = sum(1 for p in mp if p + sh < 50)
            bfold = sum(1 for p in bp if p + sh < BASS_MIN)
            pen = 3 * fold + 1.0 * hi_cnt + 1.5 * low + 0.3 * bfold + 0.15 * abs(sh % 12 if sh % 12 <= 6 else 12 - sh % 12)
            res.append((pen / max(1, len(mp)), sh))
    res.sort()
    return [sh for pen, sh in res[:3]], res[0][0]


def place(mel, bass, sh, squeeze=False):
    """Transpozice o sh. squeeze: melodii vtěsná po oktávách do 52–79 (skladby s velkým rozsahem)."""
    lo_m, hi_m = (52, 79) if squeeze else (BASS_MIN + 5, MEL_MAX)
    M = []
    folded = 0
    for s, d, p in mel:
        q = p + sh
        while q > hi_m: q -= 12; folded += 1
        while q < lo_m: q += 12; folded += 1
        M.append((s, d, q))
    mel_at = {s: q for s, d, q in M}
    B = []
    for s, d, p in bass:
        q = p + sh
        while q < BASS_MIN: q += 12
        while squeeze and q > 59: q -= 12
        if s in mel_at and q >= mel_at[s]:
            q -= 12
            if q < BASS_MIN: continue
        B.append((s, d, q))
    return M, B, folded


def run(m, M, B, partial=None):
    tr = [(s, d, p, 0) for s, d, p in M + B]
    mm = dict(div=m['div'], tracks=[dict(name='', notes=sorted(tr))], tempos=m['tempos'], sigs=m['sigs'], keys=m['keys'], arranged=True)
    return convert.convert_m(mm, partial)


def arrange_file(path):
    m = parse(path)
    div = m['div']
    ns = notes_of(m)
    if len(ns) < 16: return None, 'málo tónů'
    end = max(s + d for s, d, p in ns) / div
    qbpm = 60e6 / m['tempos'][0][1] if m['tempos'] else 120
    if end * 60 / qbpm > 480: return None, 'dlouhé'
    mel, bass = voices(ns, div)
    ton, minor = tonic(m, ns)
    shs, pen = candidates(mel, bass, ton, minor)
    best = None
    good = GOOD_MIN if minor else GOOD_MAJ
    allsh = [((t - ton) % 12) + o for t in good for o in (-36, -24, -12, 0, 12)]
    mp = [p for s, d, p in mel]
    sq_sh = sorted(allsh, key=lambda sh: sum(1 for p in mp if not 52 <= p + sh <= 79))[:2]
    for squeeze in (False, True):
        if squeeze and best: break
        if not squeeze and pen > 0.5: continue
        for sh in (sq_sh if squeeze else shs):
            for mode in ('full', 'beat'):
                if mode == 'full':
                    b = legato(bass, 8 * div)
                else:
                    b = simplify_bass(bass, div, 1.0 if qbpm < 100 else 2.0)
                M, B, folded = place(legato(mel, 8 * div), b, sh, squeeze)
                if not squeeze and folded > 0.03 * len(M): continue
                res, err = run(m, M, B)
                if err: continue
                seq, info = res
                sc = info['diff'] + (0.6 if mode == 'beat' else 0) + 0.02 * folded
                if best is None or sc < best[0]:
                    info.update(mode=mode, transp=sh, folded=folded, squeeze=squeeze)
                    best = (sc, seq, info)
    if not best: return None, 'nehratelné'
    return (best[1], best[2]), None


def native_file(path):
    m = parse(path)
    return convert.convert_m(m, None)


def job(a):
    idx, f, native = a
    try:
        res, err = native_file(f) if native else arrange_file(f)
        if err and native:
            res, err = arrange_file(f)
    except Exception as e:
        return idx, f, None, 'chyba ' + repr(e)[:80]
    return idx, f, res, err


if __name__ == '__main__':
    cat = json.load(open(os.path.join(ROOT, 'catalog.json'), encoding='utf8'))
    jobs = []
    for i, x in enumerate(cat):
        c = x['cells']
        if c and c[0] == '>': c = c[1:]; x['cells'] = c
        inst = c[3] if len(c) > 3 else ''
        native = any(inst.startswith(n) for n in NATIVE) and 'Flute' not in inst and 'Voice' not in inst
        fs = sorted(glob.glob(os.path.join(ROOT, 'mid', '%04d_*.mid' % i)) + glob.glob(os.path.join(ROOT, 'mid', '%04d_*' % i, '**', '*.mid'), recursive=True))
        for f in fs: jobs.append((i, f.replace('\\', '/'), native))
    if len(sys.argv) > 2: jobs = [j for j in jobs if sys.argv[2] in j[1]]
    print(len(jobs), 'souborů', file=sys.stderr)
    out, skipped = [], collections.Counter()
    with Pool(14) as pool:
        for k, (idx, f, res, err) in enumerate(pool.imap_unordered(job, jobs, chunksize=2)):
            if err: skipped[err.split(' (')[0][:30]] += 1; continue
            seq, info = res
            out.append(dict(idx=idx, f=f, seq=seq, **info))
            if k % 100 == 0: print(k, len(out), file=sys.stderr)
    print('OK', len(out), dict(skipped), file=sys.stderr)
    json.dump(out, open(os.path.join(ROOT, 'arranged.json'), 'w', encoding='utf8'), ensure_ascii=False)
