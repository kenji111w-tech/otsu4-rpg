# 「絵で見る」の絵（data/shisetsu.json）の文字が、絵の外にはみ出していないか・文字どうしが重なっていないかを調べる
import json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = json.loads((ROOT / 'data' / 'shisetsu.json').read_text())
html = '<html><body>' + ''.join(f'<div id="{f["id"]}" style="width:480px">{f["svg"]}</div>' for f in P) + '</body></html>'
JS = """() => [...document.querySelectorAll('body > div')].map(d => {
  const svg = d.querySelector('svg'); const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
  const bs = [...svg.querySelectorAll('text')].map(t => { const b = t.getBBox(); return { t: t.textContent, x: b.x, y: b.y, w: b.width, h: b.height }; });
  const out = bs.filter(b => b.x < vx - 0.5 || b.y < vy - 0.5 || b.x + b.w > vx + vw + 0.5 || b.y + b.h > vy + vh + 0.5).map(b => b.t);
  const ov = []; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j];
    const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ix > 1 && iy > 2) ov.push(a.t + ' × ' + b.t); }
  return { id: d.id, out, ov }; })"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.set_content(html); pg.wait_for_timeout(300)
    bad = [r for r in pg.evaluate(JS) if r['out'] or r['ov']]
    b.close()
for r in bad: print(r['id'], 'はみ出し:', r['out'], '重なり:', r['ov'])
print('絵', len(P), '枚 / 問題あり', len(bad), '枚')
if bad or not P: raise SystemExit(1)   # はみ出し・重なりがあるか、絵が0枚なら失敗
