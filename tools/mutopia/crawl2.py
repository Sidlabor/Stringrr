"""Katalog Mutopie pro vybrané skladatele (všechny nástroje)."""
import re, json, urllib.request, html, sys, os
OUT = sys.argv[1]
COMPOSERS = sys.argv[2].split(',')
out = []
for comp in COMPOSERS:
    start = 0
    while True:
        url = f"https://www.mutopiaproject.org/cgibin/make-table.cgi?startat={start}&Composer={comp}"
        for k in range(3):
            try: s = urllib.request.urlopen(url, timeout=60).read().decode('utf8', 'replace'); break
            except Exception as e: print('retry', url, e, file=sys.stderr)
        else: break
        blocks = re.split(r'<table class="table-bordered result-table"', s)[1:]
        if not blocks: break
        for b in blocks:
            t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '|', b)))
            cells = [c.strip() for c in t.split('|') if c.strip()]
            out.append(dict(key=comp, cells=cells[:12],
                            mid=re.findall(r'href="([^"]+\.(?:mid|zip))"', b),
                            ly=re.findall(r'href="([^"]+\.ly)"', b),
                            info=re.findall(r'href="([^"]*piece-info[^"]+)"', b)))
        print(comp, start, len(blocks), file=sys.stderr)
        if 'startat=%d' % (start + 10) not in s: break
        start += 10
json.dump(out, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print(len(out))
