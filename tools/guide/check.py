# 攻略サイトの点検：リンク切れ（ページ・#の行き先・画像）、360px で横にはみ出さないか、文字と背景のコントラスト
# 使い方：python3 tools/guide/check.py   （ゲームのフォルダで http.server 8792 を自動で立てる）
import os, re, subprocess, time, sys, html
from urllib.parse import urljoin, urlparse
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
G = os.path.join(ROOT, 'guide'); PORT = 8792; BASE = f'http://127.0.0.1:{PORT}/'
pages = sorted(os.path.relpath(os.path.join(d, f), ROOT) for d, _, fs in os.walk(G) for f in fs if f.endswith('.html'))
# 1) リンク（静的に）
bad_links = []; ids = {}
for p in pages:
    t = open(os.path.join(ROOT, p)).read()
    ids[p] = set(re.findall(r'id="([^"]+)"', t))
for p in pages:
    t = open(os.path.join(ROOT, p)).read()
    for href in re.findall(r'(?:href|src)="([^"]+)"', t):
        href = html.unescape(href)
        if href.startswith(('http', 'mailto')): continue
        u = urlparse(urljoin('/' + p, href)); path = u.path.lstrip('/')
        if path == '' or path.endswith('/'): path += 'index.html'
        if not os.path.exists(os.path.join(ROOT, path)): bad_links.append((p, href)); continue
        if u.fragment and path in ids and u.fragment not in ids[path]: bad_links.append((p, href))
print('pages', len(pages), 'bad links', len(bad_links), bad_links[:10])
# 2) 画面
CON = r"""()=>{const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const a=m.length>3?+m[3]:1;if(a<.5)return null;const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(+m[0])+.7152*f(+m[1])+.0722*f(+m[2])};
const bg=e=>{while(e){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l!==null)return l;e=e.parentElement}return 1};
const out=[];for(const e of document.querySelectorAll('body *')){if(!e.childNodes.length)continue;let tx=false;for(const n of e.childNodes)if(n.nodeType===3&&n.textContent.trim())tx=true;if(!tx)continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
const st=getComputedStyle(e);if(st.visibility==='hidden'||st.display==='none')continue;const fg=lum(st.color),b=bg(e);if(fg===null)continue;const ratio=(Math.max(fg,b)+.05)/(Math.min(fg,b)+.05);const big=parseFloat(st.fontSize)>=24||(parseFloat(st.fontSize)>=18.6&&+st.fontWeight>=700);
if(ratio<(big?3:4.5))out.push(e.tagName+'.'+e.className+' '+ratio.toFixed(2)+' '+e.textContent.trim().slice(0,20))}return out.slice(0,5)}"""
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True); time.sleep(1)
over = []; con = []; errs = []
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 360, 'height': 740})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        for p in pages:
            pg.goto(BASE + p); pg.wait_for_load_state('load')
            w = pg.evaluate('document.documentElement.scrollWidth')
            if w > 360: over.append((p, w))
            c = pg.evaluate(CON)
            if c: con.append((p, c))
        b.close()
finally:
    os.killpg(srv.pid, 15)
print('overflow', len(over), over[:5]); print('contrast', len(con), con[:5]); print('errs', errs[:5])
sys.exit(1 if bad_links or over or con or errs else 0)
