import re, json, urllib.request, html, sys
out=[]; start=0
while True:
    url=f"https://www.mutopiaproject.org/cgibin/make-table.cgi?startat={start}&Instrument=Guitar&solo=1"
    s=urllib.request.urlopen(url,timeout=60).read().decode('utf8','replace')
    # split per piece table
    blocks=re.split(r'<table class="table-bordered result-table"',s)[1:]
    if not blocks: break
    for b in blocks:
        t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','|',b)))
        cells=[c.strip() for c in t.split('|') if c.strip()]
        mids=re.findall(r'href="([^"]+\.(?:mid|zip))"',b)
        pdf=re.findall(r'href="([^"]+a4\.pdf)"',b)
        info=re.findall(r'href="([^"]*piece-info[^"]+)"',b)
        out.append(dict(cells=cells[:12],mid=mids,pdf=pdf,info=info))
    print(start,len(blocks),file=sys.stderr)
    if 'startat=%d'%(start+10) not in s: break
    start+=10
json.dump(out,open('mut/catalog.json','w',encoding='utf8'),ensure_ascii=False,indent=0)
print(len(out))
