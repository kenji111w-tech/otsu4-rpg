# sw.js の FILES（オフラインで持つファイル）に、ゲームが読むファイルが入っているかを突き合わせる。抜けがあれば rc=1
import re, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
m = re.search(r"const FILES = \[(.*?)\];", sw, re.S); FILES = set(re.findall(r"'([^']+)'", m.group(1)))
need = {}
def add(path, src):
    path = path.split('?')[0].split('#')[0]
    if not path or path.startswith(('http', 'data:', 'blob:', '//')) or '${' in path: return
    p = (ROOT / path).resolve()
    try: rel = str(p.relative_to(ROOT))
    except ValueError: return
    if p.is_file(): need.setdefault(rel, set()).add(src)
html = (ROOT / 'index.html').read_text(encoding='utf-8')
for u in re.findall(r'(?:src|href)="([^"]+)"', html): add(u, 'index.html')
for js in sorted((ROOT / 'js').glob('*.js')):
    s = js.read_text(encoding='utf-8'); rel = 'js/' + js.name
    for u in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""", s): add(str((js.parent / u).resolve().relative_to(ROOT)), rel)
    for u in re.findall(r"""fetch\(\s*['"`]([^'"`]+)['"`]""", s): add(u, rel)
    for u in re.findall(r"""['"`]((?:data|vendor|assets|icons|css)/[^'"`\s]+\.(?:json|js|png|jpg|webp|svg|css|mp3|m4a|ogg|wav))['"`]""", s): add(u, rel)
for css in (ROOT / 'css').glob('*.css'):
    for u in re.findall(r"url\(['\"]?([^)'\"]+)", css.read_text(encoding='utf-8')): add(str((css.parent / u).resolve().relative_to(ROOT)) if (css.parent / u).exists() else u, 'css/' + css.name)
# data/assets.json に書いた絵（js/art.js が assets/<種類>/<名前>.png を組み立てて読む）
try:
    for kind, ids in __import__('json').loads((ROOT / 'data' / 'assets.json').read_text(encoding='utf-8')).items():
        for i in ids or []: add(f'assets/{kind}/{i}.png', 'data/assets.json')
except FileNotFoundError: pass
miss = {k: sorted(v) for k, v in need.items() if k not in FILES}
extra = sorted(f for f in FILES if f not in ('./',) and not (ROOT / f).is_file())
print('FILES', len(FILES), '読むファイル', len(need))
for k, v in sorted(miss.items()): print('抜け', k, '←', ', '.join(v))
for f in extra: print('FILES にあるが無いファイル', f)
raise SystemExit(1 if miss or extra else 0)
