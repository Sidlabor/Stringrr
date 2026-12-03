import json,os,zipfile,glob,sys
sys.path.insert(0,'mut'); from midi import parse
d=json.load(open('mut/catalog.json',encoding='utf8'))
for z in glob.glob('mut/mid/*.zip'):
    dd=z[:-4]; os.makedirs(dd,exist_ok=True)
    try: zipfile.ZipFile(z).extractall(dd)
    except Exception as e: print('zip',z,e)
rows=[]
for f in sorted(glob.glob('mut/mid/*.mid')+glob.glob('mut/mid/*/**/*.mid',recursive=True)):
    f=f.replace(chr(92),'/'); idx=int(f.split('mid/')[1][:3])
    try: m=parse(f)
    except Exception as e: print('ERR',f,e); continue
    ns=[n for tr in m['tracks'] for n in tr['notes']]
    if not ns: continue
    lo=min(n[2] for n in ns); hi=max(n[2] for n in ns)
    end=max(n[0]+n[1] for n in ns)/m['div']
    tempo=60e6/m['tempos'][0][1] if m['tempos'] else 120
    sig=m['sigs'][0][1:] if m['sigs'] else (4,4)
    c=d[idx]['cells']
    rows.append(dict(f=f,idx=idx,title=c[1],comp=c[2],op=c[3],n=len(ns),beats=round(end,1),bpm=round(tempo),sig=sig,lo=lo,hi=hi,ntr=len([t for t in m['tracks'] if t['notes']]),lic=c[8]))
json.dump(rows,open('mut/survey.json','w',encoding='utf8'),ensure_ascii=False,indent=0)
print(len(rows))
for r in rows: print(r['idx'],r['title'][:50],'|',r['comp'][3:30],'|',r['n'],r['beats'],r['bpm'],r['sig'],r['lo'],r['hi'],r['ntr'])
