"""Bundle the built website for private review in one HTML file."""
from pathlib import Path
import base64,json,re,mimetypes,html,sys
preview=Path(__file__).resolve().parent/'preview'
dist=preview.parents[1]/'dist'
if not (dist/'index.html').is_file():
 raise SystemExit('Run python build.py first.')
designs=dist/'assets'
base=dist/'assets'
def data(path):
 mime={'.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp'}.get(path.suffix) or mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
 return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
def styles(p):
 return re.sub(r'url\(((?:type|fonts)/[^)]+)\)',lambda m:'url('+data(p.parent/m[1])+')',p.read_text())
def route(s):
 return s.replace("const local=location.protocol==='file:'","const local=false").replace("const hosted=location.protocol==='https:'||location.protocol==='http:'","const hosted=false").replace('history.replaceState(','window.setRoute(').replace('location.href','window.localRoute.href').replace('location.search','window.localRoute.search').replace('location.hash','window.localRoute.hash')
r={'styles':{},'scripts':{},'pages':{},'names':{},'licenses':{}}
for p in base.glob('*.css'):r['styles'][p.name]=styles(p)
for p in [*base.glob('*.txt'),*(base/'fonts').glob('*.txt'),*(designs/'type').glob('*.txt')]:r['licenses'][p.name]=p.read_text()
for p in base.glob('*.js'):
 if p.name!='orbit.js':r['scripts'][p.name]=route(p.read_text())
for style,folder in [('fieldwork','')]:
 root=dist/folder
 pages=r['pages'][style]={}
 for p in [root/'index.html',*sorted(root.glob('*/index.html'))]:
  raw=p.read_text()
  slug='' if p.parent==root else p.parent.name+'/'
  r['names'][slug]=html.unescape(re.search(r'<title>(.*?)</title>',raw)[1].split(' · ')[0])
  raw=re.sub(r'<link rel="(?:icon|preload)"[^>]*>|<link [^>]*rel="canonical"[^>]*>|<script defer src="[^"]+"></script>','',raw)
  raw=re.sub(r'<link rel="stylesheet" href="[^"]*/([\w.-]+)(?:\?v=[0-9a-f]+)?">',lambda m:'@@STYLE:'+m[1]+'@@',raw)
  assert '<link rel="stylesheet"' not in raw, "Unresolved styles in "+str(p)
  raw=re.sub(r'<img ([^>]*)src="([^"]+)"',lambda m:'<img '+m[1]+'src="'+data(p.parent/m[2])+'"',raw)
  raw=re.sub(r'(<a [^>]*?)href="(?:\.\.?/)+assets/([^"]+)"',lambda m:m[1].replace('download ','')+'download="'+Path(m[2]).name+'" href="'+data(base/m[2])+'"',raw)
  raw=raw.replace('<header class="mast">','@@START@@<header class="mast">').replace('</body>',"@@END@@</body>")
  assert raw.count('@@START@@')==1 and raw.count('@@END@@')==1
  assert not re.findall(r'<(?:script|img) [^>]*src="(?!data:)',raw)
  pages[slug]=raw
 expected=json.loads((preview.parents[1]/'content'/'pages.json').read_text())
 assert set(pages)=={k+'/' if k else '' for k in expected if k!='404'}, "Preview and public routes differ"
viewer=(preview/'review-header.html').read_text()
viewer+='<script id="release" type="application/json">'+json.dumps(r,sort_keys=True,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+'</script>\n'
# Recognize links copied from the Composer in the local website viewer.
viewer_script=(preview/'local.js').read_text()
if len(sys.argv)>2 and sys.argv[2]=='--composer':
 viewer_script=viewer_script.replace('go(here);', "go(new URL('/design-patterns/'+(location.hash||'#M1'),here),false);")
viewer+='<script>\n'+viewer_script+'\n</script></body></html>'
out=Path(sys.argv[1]) if len(sys.argv)>1 else Path('CCO-Fieldwork.html')
out.write_text(viewer)
print(out,out.stat().st_size,'bytes',len(r['names']),'pages')
