import json, urllib.request, os, sys, zipfile, io
from concurrent.futures import ThreadPoolExecutor
ROOT = sys.argv[1] if len(sys.argv) > 1 else 'mut2'
os.makedirs(os.path.join(ROOT, 'mid'), exist_ok=True)
d = json.load(open(os.path.join(ROOT, 'catalog.json'), encoding='utf8'))
jobs = []
for i, x in enumerate(d):
    for u in x['mid']: jobs.append((i, u))
def get(j):
    i, u = j
    fn = os.path.join(ROOT, 'mid', '%04d_' % i + os.path.basename(u))
    if os.path.exists(fn): return
    try:
        b = urllib.request.urlopen(u, timeout=60).read()
        open(fn, 'wb').write(b)
        if fn.endswith('.zip'):
            dd = fn[:-4]; os.makedirs(dd, exist_ok=True)
            zipfile.ZipFile(io.BytesIO(b)).extractall(dd)
    except Exception as e: print('ERR', u, e, file=sys.stderr)
with ThreadPoolExecutor(6) as ex: list(ex.map(get, jobs))
print('done', len(jobs))
