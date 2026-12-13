# 攻略サイト用の絵（マップ・魔物・人物）を、ゲームの描画コードで PNG にする
# 使い方：python3 tools/guide/shots.py   （ゲームのフォルダで http.server を自動で立てる）
import json, os, base64, subprocess, time, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'guide', 'img'); os.makedirs(OUT + '/map', exist_ok=True); os.makedirs(OUT + '/enemy', exist_ok=True); os.makedirs(OUT + '/person', exist_ok=True)
W = json.load(open(os.path.join(ROOT, 'data', 'world.json')))
PORT = 8791
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
time.sleep(1)
def fit(path, size):
    # まわりの空白を切り、はみ出さないように正方形に入れなおす
    from PIL import Image
    im = Image.open(path).convert('RGBA'); bb = im.getchannel('A').getbbox()
    if bb: im = im.crop(bb)
    w, h = im.size; k = (size * .9) / max(w, h); im = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0)); out.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im); out.save(path)
def save(path, url):
    open(path, 'wb').write(base64.b64decode(url.split(',', 1)[1]))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{PORT}/tools/guide/shots.html'); pg.wait_for_function('window.ready === true')
        for mid, m in W['maps'].items():
            save(f'{OUT}/map/{mid}.png', pg.evaluate('([t,s,i]) => drawMap(t, s, i)', [m['tiles'], 32, m.get('indoor')]))
        for eid in W['enemies']:
            save(f'{OUT}/enemy/{eid}.png', pg.evaluate('([i,s]) => drawEnemyPng(i, s)', [eid, 480]))
            fit(f'{OUT}/enemy/{eid}.png', 160)
        looks = pg.evaluate("Object.keys((window.__looks)||{})") or []
        for look in ['hero', 'roshi', 'hoan', 'kemi', 'sekiyu', 'villager', 'villager2', 'child', 'captain']:
            save(f'{OUT}/person/{look}.png', pg.evaluate('([l,s]) => drawPersonPng(l, s)', [look, 96]))
        print('maps', len(W['maps']), 'enemies', len(W['enemies']), 'errs', errs)
        b.close()
finally:
    os.killpg(srv.pid, 15)
