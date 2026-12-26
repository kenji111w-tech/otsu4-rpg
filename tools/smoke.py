import asyncio, sys
from playwright.async_api import async_playwright
import os as _os; _PORT = _os.environ.get('PORT', '8765')  # ポートは環境変数 PORT で変えられる（指定がなければ今までの 8765）
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        errs=[]
        pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(f'http://localhost:{_PORT}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions && window.__game.questions.length > 0', timeout=30000); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/tmp/s1.png')
        print('\n'.join(errs) or 'no errors')
        await b.close()
        if any(e.startswith('PAGEERR') for e in errs): raise SystemExit(1)   # 外への接続失敗（console）は数えない
asyncio.run(main())
