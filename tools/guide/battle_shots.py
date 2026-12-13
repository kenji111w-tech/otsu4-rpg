# 攻略サイト用：各ボスの戦いの画面（あらわれた直後）を撮る → guide/img/battle/<敵id>.jpg
# 使い方：python3 tools/guide/battle_shots.py PORT   （ゲームのフォルダで http.server を自動で立てる）
import json, os, sys, subprocess, time
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8801
W = json.load(open(os.path.join(ROOT, 'data', 'world.json')))
OUT = os.path.join(ROOT, 'guide', 'img', 'battle'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True); time.sleep(1)
SM = {ev['id']: (mid, ev['x'], ev['y']) for mid, m in W['maps'].items() for ev in m['events'] if ev['type'] == 'stage'}
bosses = [(sid, s['enemy']) for sid, s in W['stages'].items() if s.get('boss') and s.get('enemy')]
n = 0
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 390, 'height': 844})
        pg.route('https://kenji111w-tech.github.io/**', lambda r: r.abort())
        for sid, en in bosses:
            pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(1200)
            pg.evaluate("""([sid,en,loc]) => { document.querySelectorAll('.titlemenu, #title, .title, .tsc').forEach(e=>e.remove()); const g=window.__game; g.state=g.newState('ユウ'); g.enterWorld(); if (loc) try { g.field.load(loc[0], loc[1], loc[2]); } catch (e) {}
              Object.keys(g.state.flags).length; ['answer','boss','tele','call'].forEach(k=>g.state.flags['tut_'+k]=true); (g.state.zukan[en]=g.state.zukan[en]||{}).identified=true;
              const ms=Object.keys(g.state.members); g.state.party=ms.slice(0,4); setTimeout(()=>g.battle(en,{stage:true,stageId:sid,noFlee:true}),200); }""", [sid, en, list(SM.get(sid)) if SM.get(sid) else None])
            ok = False
            for _ in range(20):
                pg.wait_for_timeout(300)
                if 'あらわれた' in pg.locator('#ui').inner_text(): ok = True; break
            pg.wait_for_timeout(900)
            if not ok: continue
            path = f'{OUT}/{en}.png'; pg.screenshot(path=path, clip={'x': 0, 'y': 0, 'width': 390, 'height': 470})
            im = Image.open(path).convert('RGB'); im.save(f'{OUT}/{en}.jpg', quality=72, optimize=True); os.remove(path); n += 1
        b.close()
finally:
    os.killpg(srv.pid, 15)
print('battle shots', n, '/', len(bosses))
