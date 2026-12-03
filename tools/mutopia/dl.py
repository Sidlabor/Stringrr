import json, urllib.request, os, zipfile, io, sys
d=json.load(open('mut/catalog.json',encoding='utf8'))
for i,x in enumerate(d):
    for u in x['mid']:
        fn='mut/mid/%03d_'%i+os.path.basename(u)
        if os.path.exists(fn): continue
        try:
            b=urllib.request.urlopen(u,timeout=60).read()
            open(fn,'wb').write(b)
        except Exception as e: print('ERR',u,e,file=sys.stderr)
print('done')
