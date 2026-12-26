# あそびばの各ミニゲームを1回ずつ開いて「やめる」で閉じる。画面が残らない・結果 null・エラー0 を確かめる
import asyncio, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']); pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(f'http://localhost:{PORT}/tools/minitest.html'); await pg.wait_for_function('window.T', timeout=15000)
        ids = await pg.evaluate('T.MINIS.map(m => m.id)'); bad = []
        for i in ids:
            await pg.evaluate("id => { window.R = undefined; T.runMini(T.MINIS.find(m => m.id === id), {}).then(r => window.R = r) }", i)
            await pg.wait_for_selector('.mini .mx', timeout=8000); await pg.wait_for_timeout(1200)
            n = await pg.evaluate("document.querySelector('.mini .mb').children.length")
            await pg.click('.mini .mx'); await pg.wait_for_timeout(500)
            r = await pg.evaluate('window.R'); left = await pg.evaluate("document.querySelectorAll('.mini').length")
            ok = r is None and left == 0 and n > 0
            print(i, 'ok' if ok else f'NG r={r} left={left} body={n}')
            if not ok: bad.append(i)
        print('errors', errs or 'none', 'bad', bad); await b.close()
        sys.exit(1 if errs or bad else 0)
asyncio.run(main())
