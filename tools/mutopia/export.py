import json, os, re, sys, unicodedata, collections, math, glob
def tempo_given(idx):
    fs = glob.glob(os.path.join(os.path.dirname(__file__), 'ly', '%03d_*.ly' % idx))
    if not fs: return True
    t = re.sub(r'%.*', '', open(fs[0], encoding='utf8', errors='replace').read())
    return bool(re.search(r'tempo[^\n]*=\s*\d', t)) or 'tempoWholesPerMinute' in t
sys.path.insert(0, os.path.dirname(__file__))
from convert import segments
SCR = os.path.dirname(__file__)
OUT = sys.argv[1]
r = json.load(open(os.path.join(SCR, 'converted.json'), encoding='utf8'))
cat = json.load(open(os.path.join(SCR, 'catalog.json'), encoding='utf8'))
# úrovně podle pořadí obtížnosti
ds = sorted(x['diff'] for x in r)
q = lambda p: ds[int(p * (len(ds) - 1))]
cuts = [q(.2), q(.45), q(.7), q(.9)]
def level(d): return 1 + sum(d > c for c in cuts)
def strip(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()
PRE = [('25 Progressive Studies', '25 progresivních etud'), ('25 Leçons Progressives', '25 progresivních lekcí'), ('18 Progressive Lessons', '18 progresivních lekcí'),
       ('Six Progressive Studies', '6 progresivních etud'), ('24 Studies for the Guitar', '24 etud pro kytaru'), ('16 Studies for the Guitar', '16 etud pro kytaru'),
       ('25 Studies', '25 etud'), ('12 Etudes', '12 etud'), ('Six Petites Pièces', '6 malých skladeb'), ('8 Petites Pièces for Guitar', '8 malých skladeb'),
       ('Trois Sonatines', '3 sonatiny'), ('Twelve Monferrine', '12 monferrin'), ('Six Caprices', '6 caprices'), ('14 Canons -', '14 kánonů,'),
       ('Six divertissements pour la guitare', '6 divertiment'), ('Divertissements pour la guitare', 'Divertimenta'), ('Divertissements', 'Divertimenta'),
       ('Preludes in Progressive Keys from Méthode complète', 'Preludia ve všech tóninách (Méthode complète)'), ('Two Minor Preludes from Méthode complète pour Guitare', '2 preludia v moll (Méthode complète)'),
       ('Lute Suite', 'Loutnová suita'), ('Suite E-Dur', 'Suita E dur'), ('Prelude in D Minor', 'Preludium d moll'), ('Prelude to Suite in C Major', 'Preludium ze suity C dur'),
       ('Menuet in G', 'Menuet G dur'), ('Study in A Minor', 'Etuda a moll'), ('Etude in A minor', 'Etuda a moll'), ('Allegro in G Major', 'Allegro G dur'), ('Spanish Romance', 'Španělská romance'),
       ('Six Variations for Guitar', '6 variací'), ('Air varié', 'Air varié (variace)')]
def czt(t):
    for a, b in PRE:
        if t.startswith(a): t = b + t[len(a):]; break
    t = t.replace('Nº.', 'č.').replace('n°', 'č. ').replace(' - ', ' – ')
    t = re.sub(r'\b[Nn]o\.?\s*(?=[0-9IVX])', 'č. ', t)
    t = re.sub(r'\bStudy\b', 'Etuda', t); t = re.sub(r'\bEtude\b', 'Etuda', t)
    t = re.sub(r'\bStudies\b', 'etud', t); t = re.sub(r'\bEtudes\b', 'etud', t)
    t = re.sub(r'^č\. (\d+)\. ', r'\1. ', t)
    t = t.replace(' : ', ': ').replace('Guitar-Skole č.', 'Kytarová škola č.').replace('Opus', 'Op.').rstrip('. ')
    return re.sub(r'\s+', ' ', t).strip()
os.makedirs(os.path.join(OUT, 'db', 'p'), exist_ok=True)
idx, total = [], 0
used = collections.Counter()
for x in r:
    iid = re.search(r'id=(\d+)', x['info_url']).group(1) if x['info_url'] else str(x['idx'])
    pid = 'mu' + iid + ('_%d' % x['part'] if x['nparts'] > 1 else '')
    used[pid] += 1
    if used[pid] > 1: pid += '_%d' % used[pid]
    comp = re.sub(r'^by ', '', x['comp']); comp_short = re.sub(r'\s*\(.*', '', comp)
    if comp_short == 'Anonymous': comp_short = 'anonym'
    if comp_short == 'Traditional': comp_short = 'lidová'
    title = czt(x['title'])
    if x['nparts'] > 1: title += ' (%d/%d)' % (x['part'], x['nparts'])
    segs = segments(x['bars'], x['sig'], x['bpm'], x['lead'])
    years = re.search(r'\((.*)\)', comp)
    e = dict(id=pid, t=title, c=comp_short, y=years.group(1) if years else '', op=x['op'] if not x['op'].startswith('for ') else '',
             lv=level(x['diff']), d=round(x['diff'], 2), bpm=x['bpm'], sig=x['sig'], bars=x['bars'], sec=x['sec'],
             segs=segs, n=x['n'], ch=x['chords'], lic=x['lic'].replace('Creative Commons ', 'CC '), src=x['info_url'])
    if x['irregular']: e['bt'] = x['bt']
    if x['tune']: e['tune'] = x['tune']
    if not tempo_given(x['idx']) and round(x['bpm'] * x['unit']) == 60: e['nt'] = 1
    e['k'] = strip(' '.join([title, x['title'], comp, x['op']]))
    idx.append(e)
    open(os.path.join(OUT, 'db', 'p', pid + '.txt'), 'w', encoding='utf8', newline='\n').write(x['seq'])
    total += len(x['seq'])
idx.sort(key=lambda e: (e['lv'], e['d']))
with open(os.path.join(OUT, 'db', 'index.js'), 'w', encoding='utf8', newline='\n') as f:
    f.write('/* Struna – databáze skladeb (Mutopia Project, volná licence). Vygenerováno skriptem, neupravovat ručně. */\n')
    f.write('window.STRUNA_DB = ' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(idx), 'skladeb, notový zápis', total // 1024, 'kB', collections.Counter(e['lv'] for e in idx), cuts)
