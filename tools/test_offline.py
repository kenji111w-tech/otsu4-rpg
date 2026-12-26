# オフライン：service worker がファイルを持ったあと、ネットを切って読み直し、タイトル→はじめから→地図に立つ、あそびばのミニゲームが開くかを見る
import asyncio, sys
from playwright.async_api import async_playwright
R = {'otsu4': 8765, 'eisei': 8766, 'unkan': 8767, 'takken': 8768, 'fp3': 8769, 'dokugeki': 8770}
GL = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
STEP = """(() => { const ui = document.getElementById('ui'); const m = ui.querySelector('.msg'); if (m) { m.click(); return 'msg'; }
  const ms = ui.querySelectorAll('.menu'), mm = ms[ms.length-1]; if (!mm) return 'none'; const inp = mm.querySelector('.inp'); const it = [...mm.querySelectorAll('.item')];
  if (inp) { const k = it.find(b => b.textContent.startsWith('決定')); if (k) { k.click(); return 'prompt'; } }
  const a = it.find(b => b.textContent.startsWith('はじめから')) || it.find(b => !b.disabled && !b.classList.contains('cancel')); if (a) { a.click(); return 'pick'; } return 'idle'; })()"""
async def one(b, r):
    url = f'http://localhost:{R[r]}/index.html'; errs = []; failed = []
    cx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    pg = await cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('requestfailed', lambda q: failed.append(q.url.split(f':{R[r]}/')[-1]) if 'localhost' in q.url else None)
    await pg.goto(url); await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000)
    await pg.wait_for_timeout(6000)   # 初めての登録のあと、ゲームは controllerchange で1回読み直す。それが済むのを待つ
    await pg.wait_for_function('window.__game && window.__game.questions.length>0 && !!navigator.serviceWorker.controller', timeout=30000); await pg.wait_for_timeout(1500)
    cached = await pg.evaluate("(async () => { const ks = await caches.keys(); let n = 0; for (const k of ks) n += (await (await caches.open(k)).keys()).length; return [ks, n]; })()")
    await cx.set_offline(True); failed.clear()
    await pg.reload(); ok_title = True
    try: await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
    except Exception: ok_title = False
    on_map = False
    if ok_title:
        for k in range(120):
            if await pg.evaluate("!!(window.__game && window.__game.state && window.__game.field && window.__game.field.mapId) && !document.querySelector('#ui .msg') && !document.querySelector('#ui .menu')"): on_map = True; break
            try: await pg.evaluate(STEP)
            except Exception as e: failed.append('NAV ' + str(e)[:60]); await pg.wait_for_timeout(1500); continue   # 読み直しが起きたとき
            await pg.wait_for_timeout(120)
    mini = await pg.evaluate("""async () => { try { const {runMini} = await import('./js/mini.js'); const {MINIS} = await import('./js/minidata.js'); const out = [];
        for (const id of [MINIS[0].id].concat(MINIS.some(m => m.id === 'jikken') ? ['jikken'] : [])) { const M = MINIS.find(m => m.id === id); runMini(M, {}); await new Promise(r => setTimeout(r, 1500));
          const ok = !!document.querySelector('.mini .mb') && document.querySelector('.mini .mb').children.length > 0; const x = document.querySelector('.mini .mx'); if (x) x.click(); await new Promise(r => setTimeout(r, 300)); out.push(id + ':' + ok); }
        return out; } catch (e) { return ['EXC ' + e.message]; } }""") if ok_title else []
    hero = await pg.evaluate("import('./js/art.js').then(m => !!m.Assets.chars.hero)") if ok_title else False   # 主人公の絵（assets/chars/hero.png）もオフラインで読めたか
    await cx.close()
    bad = []
    if not hero: bad.append('主人公の絵が読めない')
    if not ok_title: bad.append('オフラインで読み直すとタイトルまで行かない')
    if not on_map: bad.append('地図に立てない')
    if not mini or any(not x.endswith(':true') for x in mini): bad.append('ミニゲーム ' + str(mini))
    if failed: bad.append('読めなかったファイル ' + str(sorted(set(failed))[:6]))
    if errs: bad.append('エラー ' + str(errs[:2]))
    print(r, "cache", cached[1], "mini", mini, 'bad', bad or 'none'); return not bad
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL); ok = True
        for r in (sys.argv[1:] or R): ok = await one(b, r) and ok
        await b.close(); raise SystemExit(0 if ok else 1)
asyncio.run(main())
