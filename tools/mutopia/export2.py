"""Výběr skladeb velkých skladatelů + rock/blues -> db/index.js a db/p/*.txt.

python export2.py <pracovní složka s catalog.json a arranged.json> <složka aplikace>
"""
import json, os, re, sys, unicodedata, collections, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'songs'))
from convert import segments
from chords import relabel, parse as parse_seq
import songs as SONGS

WORK, OUT = sys.argv[1], sys.argv[2]

COMP = {
    'BachJS': ('J. S. Bach', '1685–1750', 70), 'MozartWA': ('W. A. Mozart', '1756–1791', 45), 'BeethovenLv': ('L. van Beethoven', '1770–1827', 35),
    'ChopinFF': ('F. Chopin', '1810–1849', 20), 'HandelGF': ('G. F. Händel', '1685–1759', 25), 'VivaldiA': ('A. Vivaldi', '1678–1741', 14),
    'SchubertF': ('F. Schubert', '1797–1828', 20), 'SchumannR': ('R. Schumann', '1810–1856', 20), 'GriegE': ('E. Grieg', '1843–1907', 15),
    'TchaikovskyPI': ('P. I. Čajkovskij', '1840–1893', 10), 'DvorakA': ('A. Dvořák', '1841–1904', 12), 'BrahmsJ': ('J. Brahms', '1833–1897', 12),
    'SatieE': ('E. Satie', '1866–1925', 10), 'DebussyC': ('C. Debussy', '1862–1918', 10), 'HaydnFJ': ('J. Haydn', '1732–1809', 15),
    'Mendelssohn': ('F. Mendelssohn', '1809–1847', 10), 'LisztF': ('F. Liszt', '1811–1886', 5), 'PachelbelJ': ('J. Pachelbel', '1653–1706', 6),
    'TelemannGP': ('G. P. Telemann', '1681–1767', 8), 'PurcellH': ('H. Purcell', '1659–1695', 5), 'CorelliA': ('A. Corelli', '1653–1713', 4),
    'ScarlattiD': ('D. Scarlatti', '1685–1757', 4), 'AlbenizIMF': ('I. Albéniz', '1860–1909', 4), 'GranadosE': ('E. Granados', '1867–1916', 4),
    'BizetG': ('G. Bizet', '1838–1875', 5), 'RossiniG': ('G. Rossini', '1792–1868', 4), 'ElgarE': ('E. Elgar', '1857–1934', 9),
    'JoplinS': ('S. Joplin', '1868–1917', 10), 'StraussJJ': ('J. Strauss ml.', '1825–1899', 4), 'MussorgskyM': ('M. P. Musorgskij', '1839–1881', 8),
    'RachmaninoffS': ('S. Rachmaninov', '1873–1943', 3), 'GershwinG': ('G. Gershwin', '1898–1937', 4), 'FaureG': ('G. Fauré', '1845–1924', 8),
    'GruberFX': ('F. X. Gruber', '1787–1863', 3), 'PaganiniN': ('N. Paganini', '1782–1840', 3), 'VerdiG': ('G. Verdi', '1813–1901', 6),
    'GounodC': ('C. Gounod', '1818–1893', 2), 'Traditional': ('lidová', '', 12),
}
FAME = ['elise', 'woo 59', 'moonlight', 'mondschein', 'op. 27, no. 2', 'pathetique', 'pathétique', 'ode to joy', 'an die freude', 'alla turca', 'k. 331', 'k331', 'eine kleine', 'k. 525', 'k525',
        'zauberfl', 'magic flute', 'figaro', 'lacrimosa', 'ave verum', 'ah, vous dirai', 'k. 265', 'k. 545', 'k545', 'symphony no. 40', 'air', 'jesus bleibet', 'wohl mir', 'joy of man', 'toccata',
        'bwv 846', 'bwv 996', 'bwv 999', 'bwv 1007', 'bwv 1006', 'minuet in g', 'menuet in g', 'anh. 114', 'anh 114', 'anna magdalena', 'musette', 'invention', 'badinerie',
        'brandenburg', 'goldberg', 'wachet', 'bwv 147', 'chaconne', 'nocturne', 'raindrop', 'minute', 'op. 64', 'op. 28', 'funeral', 'messiah', 'hallelujah', 'water music',
        'sarabande', 'ombra mai', 'serse', 'xerxes', 'fireworks', 'harmonious', 'lascia', 'spring', 'primavera', 'winter', 'inverno', 'four seasons', 'ave maria', 'ständchen',
        'standchen', 'serenade', 'moment', 'impromptu', 'forelle', 'lindenbaum', 'heidenr', 'träumerei', 'traumerei', 'kinderszenen', 'jugend', 'wilder reiter', 'landmann',
        'morning', 'morgen', 'mountain', 'dovregubben', 'peer gynt', 'anitra', 'solveig', 'humoresk', 'largo', 'new world', 'slavonic', 'swan', 'nutcracker', 'sugar',
        'album for the young', 'gymnop', 'gnossienne', 'entertainer', 'maple leaf', 'canon', 'lullaby', 'wiegenlied', 'hungarian', 'salut', 'pomp', 'nimrod', 'enigma',
        'promenade', 'old castle', 'la donna', 'rigoletto', 'traviata', 'brindisi', 'nabucco', 'stille nacht', 'blue danube', 'donau', 'habanera', 'toreador', 'carmen',
        'greensleeves', 'scarborough', 'londonderry', 'danny boy', 'amazing grace', 'auld lang', 'romance', 'el noi', 'folia', 'cielito', 'clair de lune', 'arabesque',
        'rêverie', 'reverie', 'liebestraum', 'consolation', 'pavane', 'sicilienne', 'après un rêve', 'apres un reve', 'william tell', 'barber', 'rondo', 'sonatina', 'bagatelle',
        'ecossaise', 'écossaise', 'waltz', 'valse', 'walzer', 'prelude', 'präludium']
PARTFILE = re.compile(r'(violin|viola|violon|cello|bass|continuo|corn[oi]|horn|flute|flauto|oboe|clarinet|fagott|bassoon|trump|tromb|timpani|voix|part_|soprano|alto|tenor|solo_|organo|cembalo|harpsichord|piano-?(?:left|right)|guitar[12])', re.I)

KEYS = {'C': 'C', 'C-sharp': 'Cis', 'C#': 'Cis', 'D-flat': 'Des', 'Db': 'Des', 'D': 'D', 'D-sharp': 'Dis', 'E-flat': 'Es', 'Eb': 'Es', 'E': 'E', 'F': 'F',
        'F-sharp': 'Fis', 'F#': 'Fis', 'G-flat': 'Ges', 'G': 'G', 'G-sharp': 'Gis', 'A-flat': 'As', 'Ab': 'As', 'A': 'A', 'A-sharp': 'Ais', 'B-flat': 'B', 'Bb': 'B', 'B': 'H'}
WORDS = [('Die Zauberflöte (The Magic Flute)', 'Kouzelná flétna'), ("Für Elise", 'Pro Elišku'), ('Moonlight Sonata', 'Měsíční sonáta'), ('Ode to Joy', 'Óda na radost'), ("Jesu, Joy of Man's Desiring", 'Ježíš, má radost'),
         ('The Four Seasons', 'Čtvero ročních dob'), ('Four Seasons', 'Čtvero ročních dob'), ('Water Music', 'Vodní hudba'), ('Magic Flute', 'Kouzelná flétna'),
         ('In the Hall of the Mountain King', 'V jeskyni krále hor'), ('Morning Mood', 'Ráno'), ('Swan Lake', 'Labutí jezero'), ('Nutcracker', 'Louskáček'),
         ('Album for the Young', 'Album pro mládež'), ('Album für die Jugend', 'Album pro mládež'), ('Kinderszenen', 'Dětské scény'),
         ('Pictures at an Exhibition', 'Obrázky z výstavy'), ('Blue Danube', 'Na krásném modrém Dunaji'), ('Well-Tempered Clavier', 'Dobře temperovaný klavír'),
         ('Hungarian Dance', 'Uherský tanec'), ('Slavonic Dance', 'Slovanský tanec'), ('String Quartet', 'Smyčcový kvartet'), ('Two-Part Invention', 'Dvojhlasá invence'),
         ('Three-Part Invention', 'Trojhlasá invence'), ('Cello Suite', 'Violoncellová suita'), ('Lute Suite', 'Loutnová suita'), ('Little Prelude', 'Malé preludium'),
         ('Symphony', 'Symfonie'), ('Concerto', 'Koncert'), ('Sonatina', 'Sonatina'), ('Sonata', 'Sonáta'), ('Preludes', 'Preludia'), ('Prelude', 'Preludium'), ('Fugues', 'Fugy'), ('Fugue', 'Fuga'),
         ('Minuet', 'Menuet'), ('Waltz', 'Valčík'), ('Nocturne', 'Nokturno'), ('Invention', 'Invence'), ('Suite', 'Suita'), ('Variations', 'Variace'),
         ('Lullaby', 'Ukolébavka'), ('March', 'Pochod'), ('Sarabande', 'Sarabanda'), ('Allemande', 'Allemanda'), ('Dance', 'Tanec'), ('Song', 'Píseň'),
         ('Movement', 'věta'), ('Mvt.', 'věta'), ('Op.', 'op.'), ('Opus', 'op.'), (' No.', ' č.'), (' Nr.', ' č.'), (' nr.', ' č.'), ('Book', 'kniha')]


def czt(t):
    for a, b in WORDS: t = t.replace(a, b)
    t = re.sub(r'\bin ([A-G])(-sharp|-flat|#|b)?[ -](major|minor|Major|Minor|Dur|dur|moll|Moll)\b',
               lambda m: (KEYS.get(m.group(1) + (m.group(2) or ''), m.group(1)) if m.group(3).lower() in ('major', 'dur') else KEYS.get(m.group(1) + (m.group(2) or ''), m.group(1)).lower()) + (' dur' if m.group(3).lower() in ('major', 'dur') else ' moll'), t)
    t = re.sub(r'\bin ([A-G])(-sharp|-flat)?(?=$|[ ,;:)])', lambda m: KEYS.get(m.group(1) + (m.group(2) or ''), m.group(1)) + ' dur', t)
    t = t.replace(' - ', ' – ')
    return re.sub(r'\s+', ' ', t).strip(' .')


def strip(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()


def fame(text):
    lt = strip(text)
    return sum(1 for k in FAME if strip(k) in lt)


def main():
    cat = json.load(open(os.path.join(WORK, 'catalog.json'), encoding='utf8'))
    arr = json.load(open(os.path.join(WORK, 'arranged.json'), encoding='utf8'))
    for x in cat:
        if x['cells'] and x['cells'][0] == '>': x['cells'] = x['cells'][1:]
    by = collections.defaultdict(list)
    for r in arr: by[r['idx']].append(r)
    cands = []
    for idx, rs in by.items():
        x = cat[idx]; c = x['cells']
        if x['key'] not in COMP: continue
        title, op, inst = c[0], (c[2] if len(c) > 2 else ''), (c[3] if len(c) > 3 else '')
        if re.search(r'Cantata|Kantate|Passion|Mass\b|Messe|Act ?\d|Giulio|Oratorio|Equali|Chorale|Choral|Hymn', title + ' ' + inst, re.I) and not fame(title): continue
        names = [r['f'].split('/')[-1] for r in rs]
        rs = [r for r, n in zip(rs, names) if not PARTFILE.search(n) or 'score' in n.lower()]
        if any('score' in r['f'].lower() for r in rs): rs = [r for r in rs if 'score' in r['f'].lower()]
        seen = set(); uniq = []
        for r in sorted(rs, key=lambda r: [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', r['f'])]):
            if r['seq'] in seen: continue
            seen.add(r['seq']); uniq.append(r)
        if not uniq: continue
        # celé dílo i jednotlivé věty: když existuje soubor bez -N, je to často „vše dohromady“ – nech ho jen u jedné věty
        if len(uniq) > 1:
            num = [r for r in uniq if re.search(r'-\d+\.mid$', r['f'])]
            if num: uniq = num
        lic = next((cc for cc in c if 'Creative' in cc or 'Public Domain' in cc), '')
        iid = re.search(r'id=(\d+)', x['info'][0]).group(1) if x['info'] else str(idx)
        f0 = fame(title + ' ' + op)
        for k, r in enumerate(uniq[:8]):
            if r['sec'] < 25 or r['sec'] > 360 or r['diff'] > 13: continue
            cands.append(dict(r=r, key=x['key'], title=title, op=op, inst=inst, lic=lic, iid=iid, part=k + 1, nparts=len(uniq[:8]), fame=f0,
                              src='https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=' + iid))
    # výběr: slavné napřed, pak rovnoměrně přes obtížnost; z jednoho díla nejvýš 4 věty (kromě slavných)
    chosen = []
    for key, (cname, years, cap) in COMP.items():
        cs = [c for c in cands if c['key'] == key]
        if key == 'Traditional': cs = [c for c in cs if c['fame']]
        fam = sorted([c for c in cs if c['fame']], key=lambda c: (-c['fame'], c['r']['diff']))
        rest = sorted([c for c in cs if not c['fame']], key=lambda c: c['r']['diff'])
        pick, per = [], collections.Counter()
        for c in fam:
            if len(pick) >= cap: break
            if per[c['iid']] >= 6: continue
            pick.append(c); per[c['iid']] += 1
        need = cap - len(pick)
        if need > 0 and rest:
            step = max(1, len(rest) / need)
            i = 0.0
            while len(pick) < cap and int(i) < len(rest):
                c = rest[int(i)]
                if per[c['iid']] < 3: pick.append(c); per[c['iid']] += 1
                i += step
                if int(i) >= len(rest) and len(pick) < cap and step > 1: step = 1; i = 0.5
                if step == 1 and all(c in pick or per[c['iid']] >= 3 for c in rest): break
        # stejná skladba víckrát (kytarová úprava i klavír): nech kytarovou, jinak lehčí
        best = {}
        for c in pick:
            k = (czt(c['title']).lower(), c['part'], c['nparts'])
            o = best.get(k)
            if o is None or ('mode' in o['r'], o['r']['diff']) > ('mode' in c['r'], c['r']['diff']): best[k] = c
        chosen += [c for c in pick if best[(czt(c['title']).lower(), c['part'], c['nparts'])] is c]
    # úrovně podle pořadí obtížnosti
    ds = sorted(c['r']['diff'] for c in chosen)
    q = lambda p: ds[int(p * (len(ds) - 1))]
    cuts = [q(.2), q(.45), q(.7), q(.9)]
    level = lambda d: 1 + sum(d > ct for ct in cuts)
    pdir = os.path.join(OUT, 'db', 'p')
    os.makedirs(pdir, exist_ok=True)
    for f in os.listdir(pdir): os.remove(os.path.join(pdir, f))
    idx, used, total = [], collections.Counter(), 0
    nch = 0
    for c in chosen:
        r = c['r']
        pid = 'mu' + c['iid'] + ('_%d' % c['part'] if c['nparts'] > 1 else '')
        used[pid] += 1
        if used[pid] > 1: pid += '_%d' % used[pid]
        cname, years, _ = COMP[c['key']]
        title = czt(c['title'])
        if c['nparts'] > 1: title += ' (%d/%d)' % (c['part'], c['nparts'])
        seq, n = relabel(r['seq'], r['sig'], r.get('tune', ''))
        nch += 1 if n else 0
        e = dict(id=pid, t=title, c=cname, y=years, op='' if c['op'] in ('n/a', '') or c['op'].startswith('for ') else c['op'], cat='klasika',
                 lv=level(r['diff']), d=round(r['diff'], 2), bpm=r['bpm'], sig=r['sig'], bars=r['bars'], sec=r['sec'],
                 segs=segments(r['bars'], r['sig'], r['bpm'], r['lead']), n=r['n'], ch=n, lic=c['lic'].replace('Creative Commons ', 'CC '), src=c['src'])
        if c['fame']: e['f'] = c['fame']
        if 'mode' in r:
            e['ar'] = 2 if r['mode'] == 'beat' else 1
            if r['transp'] % 12: e['tr'] = r['transp']
            e['orig'] = c['inst']
        if r.get('irregular'): e['bt'] = r['bt']
        if r.get('tune'): e['tune'] = r['tune']
        if round(r['bpm'] * r['unit']) == 60 and r['bpm'] in (60, 120): e['nt'] = 1
        e['k'] = strip(' '.join([title, c['title'], cname, c['op'], 'klasika']))
        idx.append(e)
        open(os.path.join(pdir, pid + '.txt'), 'w', encoding='utf8', newline='\n').write(seq)
        total += len(seq)
    # Mozart – Petite Pièce (ruční přepis z tabulatury classclef.com)
    pp = open(os.path.join(HERE, 'petite_piece.txt'), encoding='utf8').read().strip()
    seq, n = relabel(pp, 2)
    beats = sum(it[1] if it[0] == 'r' else (it[2] if it[2] is not None else min(p[2] for p in it[1])) for it in parse_seq(pp))
    bars = int(math.ceil(beats / 2 - 1e-6))
    e = dict(id='mz10', f=1, t='Petite Pièce C dur', c='W. A. Mozart', y='1756–1791', op='', cat='klasika', lv=2, d=5.0, bpm=120, sig=2, bars=bars, sec=round(bars * 2 * 0.5),
             segs=segments(bars, 2, 120, 1.5), n=0, ch=n, lic='', src='https://www.classclef.com/', k=strip('petite piece c dur mozart mala skladba klasika'),
             tip='Melodie i basy podle tabulatury (classclef.com), s opakováním.')
    idx.append(e)
    open(os.path.join(pdir, 'mz10.txt'), 'w', encoding='utf8', newline='\n').write(seq)
    # rock a blues
    for e, seq, k in SONGS.all_songs():
        e['k'] = strip(k)
        idx.append(e)
        open(os.path.join(pdir, e['id'] + '.txt'), 'w', encoding='utf8', newline='\n').write(seq)
    order = {'klasika': 0, 'rock': 1, 'blues': 2}
    idx.sort(key=lambda e: (order[e['cat']], e['lv'], -min(e.get('f', 0), 1), e['d']))
    with open(os.path.join(OUT, 'db', 'index.js'), 'w', encoding='utf8', newline='\n') as f:
        f.write('/* STRINGRR – databáze skladeb (Mutopia Project, volné licence) a písní (akordy). Vygenerováno skriptem tools/mutopia/export2.py, neupravovat ručně. */\n')
        f.write('window.STRINGRR_DB = ' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(idx), 'položek; klasika', sum(1 for e in idx if e['cat'] == 'klasika'), 's akordy', nch, '; zápis', total // 1024, 'kB; cuts', cuts)
    print(collections.Counter(e['c'] for e in idx if e['cat'] == 'klasika').most_common())
    print(collections.Counter(e['lv'] for e in idx if e['cat'] == 'klasika'))


if __name__ == '__main__':
    main()
