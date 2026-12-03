"""Akordové tvary nad hotovým zápisem STRINGRR (seq). Shodné tvary jsou v js/data.js.

relabel(seq, sig) projde zápis po úsecích (takt / půl taktu) a kde se tóny dají zahrát
z tvaru akordu, vloží [Akord] … [-] a přesune tóny akordu na struny/pražce toho tvaru.
Průchozí tóny mimo akord (nejvýš čtvrtina tónů úseku) zůstanou, jak byly.
"""
import re

OPEN = [40, 45, 50, 55, 59, 64]
# název, pražce od tlusté E (-1 = nehraje se)
SHAPES = [
    ('Em', [0, 2, 2, 0, 0, 0]), ('E', [0, 2, 2, 1, 0, 0]), ('Am', [-1, 0, 2, 2, 1, 0]), ('A', [-1, 0, 2, 2, 2, 0]),
    ('D', [-1, -1, 0, 2, 3, 2]), ('Dm', [-1, -1, 0, 2, 3, 1]), ('G', [3, 2, 0, 0, 0, 3]), ('C', [-1, 3, 2, 0, 1, 0]),
    ('F', [-1, -1, 3, 2, 1, 1]), ('E7', [0, 2, 0, 1, 0, 0]), ('A7', [-1, 0, 2, 0, 2, 0]), ('D7', [-1, -1, 0, 2, 1, 2]),
    ('G7', [3, 2, 0, 0, 0, 1]), ('B7', [-1, 2, 1, 2, 0, 2]), ('Em7', [0, 2, 0, 0, 0, 0]),
    ('Am7', [-1, 0, 2, 0, 1, 0]), ('Dm7', [-1, -1, 0, 2, 1, 1]), ('Cmaj7', [-1, 3, 2, 0, 0, 0]), ('Fmaj7', [-1, -1, 3, 2, 1, 0]),
    ('C7', [-1, 3, 2, 3, 1, 0]), ('Asus2', [-1, 0, 2, 2, 0, 0]), ('Asus4', [-1, 0, 2, 2, 3, 0]), ('Dsus2', [-1, -1, 0, 2, 3, 0]),
    ('Dsus4', [-1, -1, 0, 2, 3, 3]), ('Esus4', [0, 2, 2, 2, 0, 0]), ('A7sus4', [-1, 0, 2, 0, 3, 0]), ('Cadd9', [-1, 3, 2, 0, 3, 3]),
    ('Bm', [-1, 2, 4, 4, 3, 2]), ('Bm7', [-1, 2, 0, 2, 0, 2]), ('F#m', [2, 4, 4, 2, 2, 2]), ('F#', [2, 4, 4, 3, 2, 2]),
    ('F#7', [2, 4, 2, 3, 2, 2]), ('B', [-1, 2, 4, 4, 4, 2]), ('Bb', [-1, 1, 3, 3, 3, 1]), ('Gm', [3, 5, 5, 3, 3, 3]),
    ('Cm', [-1, 3, 5, 5, 4, 3]),
]
POWER = [('E5', [0, 2, 2, -1, -1, -1]), ('A5', [-1, 0, 2, 2, -1, -1]), ('D5', [-1, -1, 0, 2, 3, -1]), ('G5', [3, 5, 5, -1, -1, -1]),
         ('C5', [-1, 3, 5, 5, -1, -1]), ('F5', [1, 3, 3, -1, -1, -1]), ('B5', [-1, 2, 4, 4, -1, -1]), ('F#5', [2, 4, 4, -1, -1, -1]),
         ('Bb5', [-1, 1, 3, 3, -1, -1]), ('Ab5', [4, 6, 6, -1, -1, -1]), ('Db5', [-1, 4, 6, 6, -1, -1])]
ALL_NAMES = [n for n, f in SHAPES + POWER]
PCI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def root_pc(name):
    r = PCI[name[0]]
    if len(name) > 1 and name[1] == '#': r += 1
    if len(name) > 1 and name[1] == 'b': r -= 1
    return r % 12


def third_pc(name):
    r = root_pc(name)
    base = name[1:] if len(name) > 1 and name[1] not in '#b' else name[2:]
    if base.startswith('sus') or base.startswith('7sus') or base.startswith('5'): return None
    return (r + (3 if base.startswith('m') and not base.startswith('maj') else 4)) % 12


TOK = re.compile(r'^(\d)/(\d{1,2}):([\d.]+)$')


def fmt(x):
    s = ('%.3f' % x).rstrip('0').rstrip('.')
    return s[1:] if s.startswith('0.') else s or '0'


def parse(seq):
    """-> list položek: ('r', d) nebo ('g', [[str, fret, dur], …], adv|None)."""
    items = []
    for raw in seq.split():
        if raw == '|' or raw.startswith('['): continue
        if raw.startswith('r:'): items.append(('r', float(raw[2:]))); continue
        adv = None
        if '~' in raw: raw, a = raw.split('~'); adv = float(a)
        parts = []
        for pt in raw.split('+'):
            m = TOK.match(pt)
            if not m: raise ValueError('neznámý token ' + pt)
            parts.append([int(m.group(1)), int(m.group(2)), float(m.group(3))])
        items.append(('g', parts, adv))
    return items


def emit(items, labels):
    out = []
    gi = 0
    for it in items:
        if it[0] == 'r': out.append('r:' + fmt(it[1])); continue
        if gi in labels: out.append('[' + labels[gi] + ']')
        tok = '+'.join('%d/%d:%s' % (s, f, fmt(d)) for s, f, d in it[1])
        if it[2] is not None: tok += '~' + fmt(it[2])
        out.append(tok); gi += 1
    return ' '.join(out)


def relabel(seq, sig, tune='', shapes=None):
    op = [38] + OPEN[1:] if tune == 'D' else OPEN
    shapes = shapes or SHAPES
    items = parse(seq)
    groups = []  # (t, parts)
    t = 0.0
    for it in items:
        if it[0] == 'r': t += it[1]; continue
        parts = it[1]
        groups.append((t, parts))
        t += it[2] if it[2] is not None else min(p[2] for p in parts)
    win = sig / 2 if sig >= 4 and sig % 2 == 0 else sig
    labels = {}
    st = {'last': None}
    end = t
    pitch = lambda s, f: op[6 - s] + f

    def find(idx, last, strict=False):
        notes = [(k, j, pitch(s, f)) for k in idx for j, (s, f, d) in enumerate(groups[k][1])]
        best = None
        if len(notes) < 3: return None
        bass = min(p for _, _, p in notes)
        for name, fr in shapes:
            if tune == 'D' and fr[0] >= 0: continue  # tvar s 6. strunou v drop D nesedí
            rp, tp = root_pc(name), third_pc(name)
            fit, newpos, ok = 0, {}, True
            for k in idx:
                used, row = set(), {}
                parts = groups[k][1]
                for j in sorted(range(len(parts)), key=lambda j: -pitch(parts[j][0], parts[j][1])):
                    p = pitch(parts[j][0], parts[j][1])
                    opts = [s for s in range(6) if s not in used and ((fr[s] >= 0 and op[s] + fr[s] == p) or (fr[s] == -1 and p == op[s]))]
                    if opts: used.add(opts[0]); row[j] = (6 - opts[0], p - op[opts[0]]); fit += 1
                # tóny mimo tvar zůstávají na své struně – nesmí se srazit s tóny tvaru
                for j in range(len(parts)):
                    if j not in row and (6 - parts[j][0]) in used: ok = False
                newpos[k] = row
            if not ok: continue
            cov = fit / len(notes)
            if cov < 0.75 or fit < 3: continue
            fpcs = {pitch(*groups[k][1][j][:2]) % 12 for k in idx for j in newpos[k]}
            if rp not in fpcs: continue
            if tp is not None and tp not in fpcs and len(fpcs) < 3: continue
            if tp is None and len(fpcs) < 2: continue
            if strict and (bass % 12 != rp or tp not in fpcs or (len(fpcs) < 3 and any(c.isdigit() for c in name)) or (len(notes) < 4 and cov < 1)): continue
            fretted = {(s, f) for k in idx for s, f in newpos[k].values() if f > 0}
            if len(fretted) < 1 or (len(fretted) < 2 and cov < 1): continue
            outside = {p % 12 for _, _, p in notes} - {(op[s] + max(fr[s], 0)) % 12 for s in range(6) if fr[s] >= 0}
            sc = (round(cov, 2), bass % 12 == rp, name == last, -len(outside), -sum(1 for x in fr if x > 0))
            if best is None or sc > best[0]: best = (sc, name, newpos)
        return best

    def apply(idx, best):
        if not best:
            if st['last']: labels[idx[0]] = '-'
            st['last'] = None; return
        _, name, newpos = best
        for k, row in newpos.items():
            for j, (s, f) in row.items():
                groups[k][1][j][0], groups[k][1][j][1] = s, f
        if name != st['last']: labels[idx[0]] = name
        st['last'] = name

    w, gi = 0.0, 0
    while w < end - 1e-9:
        idx = []
        while gi < len(groups) and groups[gi][0] < w + win - 1e-6:
            idx.append(gi); gi += 1
        if idx:
            best = find(idx, st['last'])
            if best or win < 2: apply(idx, best)
            else:
                h = w + win / 2
                for sub in ([k for k in idx if groups[k][0] < h - 1e-6], [k for k in idx if groups[k][0] >= h - 1e-6]):
                    if sub: apply(sub, find(sub, st['last'], True))
        w += win
    return emit(items, labels), sum(1 for v in labels.values() if v != '-')


if __name__ == '__main__':
    import sys
    s = open(sys.argv[1], encoding='utf8').read()
    out, n = relabel(s, int(sys.argv[2]))
    print(n, out[:600])
