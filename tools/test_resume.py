# 届出（セーブ）→ページを読み直す→「つづきから」で、済んだステージ・場所・レベル・お金が同じかを見る（ページのエラー0）
import asyncio, sys
from playwright.async_api import async_playwright
R = {'otsu4': 8765, 'eisei': 8766, 'unkan': 8767, 'takken': 8768, 'fp3': 8769, 'dokugeki': 8770}
GL = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
SNAP = "(() => { const g = window.__game, s = g.state, f = g.field; return { cleared: Object.keys(s.cleared).filter(k => s.cleared[k]).sort(), map: f.mapId, x: f.x, y: f.y, lv: s.members.hero.lv, gold: s.gold, name: s.name }; })()"
async def one(b, r):
    pg = await b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    url = f'http://localhost:{R[r]}/index.html'
    await pg.goto(url); await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
    await pg.evaluate("""() => { localStorage.clear(); const g = window.__game, st = g.world.stages; document.querySelectorAll('.titlescr, .titlemenu').forEach(e => e.remove()); document.body.classList.remove('on-title');
      g.state = g.newState('セーブ確認'); g.enterWorld(); const s = g.state; const first = Object.keys(st)[0]; s.cleared[first] = true; s.members.hero.lv += 2; s.gold += 123;
      const S = g.world.start; g.field.load(S.map, S.x, S.y - 1); g.save(); }""")
    await pg.wait_for_timeout(300); before = await pg.evaluate(SNAP)
    await pg.reload(); await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
    ok = await pg.evaluate("(() => { const it = [...document.querySelectorAll('#ui .menu .item')].find(b => b.textContent.startsWith('つづきから')); if (it) { it.click(); return true; } return false; })()")
    for k in range(80):   # 会話を進めて、地図に立つまで
        if await pg.evaluate("!!(window.__game.state && window.__game.field && window.__game.field.mapId) && !document.querySelector('#ui .msg')"): break
        await pg.evaluate("document.querySelector('#ui .msg') && document.querySelector('#ui .msg').click()"); await pg.wait_for_timeout(150)
    await pg.wait_for_timeout(500); after = await pg.evaluate(SNAP) if ok else None
    bad = []
    if not ok: bad.append('「つづきから」が無い')
    elif before != after: bad.append('ちがう ' + str({k: (before[k], after[k]) for k in before if before[k] != after[k]}))
    if errs: bad.append('エラー ' + str(errs[:2]))
    print(r, 'before', {k: before[k] for k in ('map', 'x', 'y', 'lv', 'gold')}, len(before['cleared']), 'bad', bad or 'none'); await pg.close(); return not bad
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL); ok = True
        for r in (sys.argv[1:] or R): ok = await one(b, r) and ok
        await b.close(); raise SystemExit(0 if ok else 1)
asyncio.run(main())
