# 授業のあとに「絵で見る（イメージ）」が出て、絵が表示されるかを確かめる（data/world.json で pics を持つ最初のステージ）
import asyncio, json, pathlib
from playwright.async_api import async_playwright
import os as _os; _PORT = _os.environ.get('PORT', '8765')  # ポートは環境変数 PORT で変えられる（指定がなければ今までの 8765）
ROOT = pathlib.Path(__file__).resolve().parent.parent
W = json.loads((ROOT / 'data' / 'world.json').read_text())
SID = next(k for k, s in W['stages'].items() if s.get('pics'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.abort() if 'localhost' not in r.request.url else r.continue_())
        await pg.goto(f'http://localhost:{_PORT}/index.html'); await pg.wait_for_function('window.__game && window.__game.field', timeout=20000); await pg.wait_for_timeout(2500); await pg.wait_for_function('window.__game && window.__game.field', timeout=20000)
        await pg.evaluate(f"""() => {{ const g = window.__game; g.state = g.newState('T'); g.enterWorld(); const s = g.state; s.flags.hoan = true;
          let n = g.world.stages['{SID}'].need; for (let k = 0; k < 50 && n; k++) {{ s.cleared[n] = true; n = (g.world.stages[n] || {{}}).need; }} }}""")
        await pg.wait_for_timeout(500)
        await pg.evaluate(f"() => {{ window.__st = window.__game.stage('{SID}'); }}")
        found = False
        for _ in range(80):
            r = await pg.evaluate("""() => { const ui = document.getElementById('ui');
              const it = [...ui.querySelectorAll('.menu .item')].find(b => b.textContent.includes('絵で見る'));
              if (it) { it.click(); return 'pic'; }
              const m = ui.querySelector('.msg'); if (m) { m.click(); return 'msg'; }
              const first = [...ui.querySelectorAll('.menu .item')].find(b => !b.classList.contains('cancel')); if (first) { first.click(); return 'menu'; }
              return 'wait'; }""")
            await pg.wait_for_timeout(150)
            if r == 'pic': found = True; break
        await pg.wait_for_timeout(400)
        n = await pg.evaluate("document.querySelectorAll('.picfig svg').length")
        title = await pg.evaluate("(document.querySelector('.pic .tbltitle')||{}).textContent || ''")
        print('stage', SID, 'menu', found, 'svg', n, 'title', title, 'errors', errs or 'none')
        await b.close()
        raise SystemExit(0 if found and n == 1 and not errs else 1)
asyncio.run(main())
