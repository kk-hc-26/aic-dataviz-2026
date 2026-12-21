# Builds the page's data files from the 139,752-record November extract (Tableau workbook)
# plus longer per-work fields from the December full data dump. Files are .js so the page
# also works when index.html is opened straight from disk.
import json, os, re, sys, collections
nov, dump, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out+'/detail', exist_ok=True)
d=json.load(open(nov)); C=d['cols']; rows=[dict(zip(C,r)) for r in d['rows']]
clean=lambda v:'' if v is None or v=='nan' else str(v).strip()
dec={}
for fn in os.listdir(dump):
    if fn.endswith('.json'):
        try: r=json.load(open(os.path.join(dump,fn)))
        except Exception: continue
        dec[r['id']]=r
print('nov',len(rows),'dec',len(dec),'overlap',sum(1 for r in rows if r['id'] in dec))
def rank(r):
    x=dec.get(r['id'],{}); b=x.get('boost_rank')
    return (b is None, b or 0, clean(r['image_id'])=='', r['id'])
rows.sort(key=rank)
def vocab(key):
    c=collections.Counter(clean(r[key]) for r in rows); v=[k for k,_ in c.most_common()]
    return v,{k:i for i,k in enumerate(v)}
V={k:vocab(k) for k in ['artwork_type_title','place_of_origin','department_title','gallery_title','artist_title']}
def year(r):
    y=r['date_start']
    return None if y is None or y>2026 else int(y)
def num(v): return -1 if v is None else int(round(v))
core={'n':len(rows),'vocab':{'type':V['artwork_type_title'][0],'place':V['place_of_origin'][0],'dept':V['department_title'][0],'gallery':V['gallery_title'][0]},
 'id':[r['id'] for r in rows],
 'type':[V['artwork_type_title'][1][clean(r['artwork_type_title'])] for r in rows],
 'place':[V['place_of_origin'][1][clean(r['place_of_origin'])] for r in rows],
 'dept':[V['department_title'][1][clean(r['department_title'])] for r in rows],
 'gallery':[V['gallery_title'][1][clean(r['gallery_title'])] for r in rows],
 'onview':[1 if r['is_on_view']=='True' else 0 for r in rows],
 'pd':[1 if r['is_public_domain'] in (True,'True') else 0 for r in rows],
 'year':[year(r) for r in rows],
 'h':[num(r['color.h']) for r in rows],'s':[num(r['color.s']) if r['color.h'] is not None else 0 for r in rows],'l':[num(r['color.l']) if r['color.h'] is not None else 0 for r in rows]}
text={'artistV':V['artist_title'][0],
 'title':[clean(r['title']) for r in rows],
 'artist':[V['artist_title'][1][clean(r['artist_title'])] for r in rows],
 'date':[clean(r['date_display']) for r in rows],
 'img':[clean(r['image_id']).replace('-','') for r in rows]}
J=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
open(out+'/core.js','w').write('window.AIC_CORE='+J(core)+';\n')
open(out+'/text.js','w').write('window.AIC_TEXT='+J(text)+';\n')
NB=128; det=[{} for _ in range(NB)]
for r in rows:
    x=dec.get(r['id'],{}); th=x.get('thumbnail') or {}
    det[r['id']%NB][r['id']]=[clean(r['artist_display']) or (x.get('artist_display') or ''), clean(r['medium_display']) or (x.get('medium_display') or ''),
      x.get('dimensions') or '', x.get('credit_line') or '', x.get('main_reference_number') or '',
      re.sub(r'<[^>]+>','',x.get('short_description') or ''), th.get('alt_text') or '', clean(r['style_title']) or (x.get('style_title') or '')]
for i,b in enumerate(det): open(f'{out}/detail/{i}.js','w').write(f'AIC_DETAIL({i},'+J(b)+');\n')
