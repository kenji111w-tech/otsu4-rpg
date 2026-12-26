# あそびばの MINIS を小さい画面と横向きで開き、横にはみ出す物・下の文に隠れて押せない物がないかを見る
import asyncio, sys
from playwright.async_api import async_playwright
PORT, TAG = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'x'
SZ = [(320, 568), (844, 390)]
CHK = """(() => { const mb = document.querySelector('.mini .mb'), mf = document.querySelector('.mini .mf'), W = innerWidth;
  mb.scrollTop = mb.scrollHeight; const mfTop = mf.getBoundingClientRect().top, out = [];
  const els = [...mb.querySelectorAll('button, .card, canvas, .big, .grid, .row')].filter(e => e.offsetParent);
  for (const e of els) { const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1) out.push('wide:' + (e.className || e.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right)); }
  const last = els.filter(e => e.matches('button, .card, canvas')).pop(); if (last) { const r = last.getBoundingClientRect(); if (r.bottom > mfTop + 1) out.push('hidden:' + (last.className || last.tagName) + ':' + Math.round(r.bottom) + '>' + Math.round(mfTop)); }
  if (document.documentElement.scrollWidth > W + 1) out.push('page-wide:' + document.documentElement.scrollWidth);
  return out; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']); bad = 0
        for w, h in SZ:
            pg = await b.new_page(viewport={'width': w, 'height': h}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
            await pg.goto(f'http://localhost:{PORT}/tools/minitest.html'); await pg.wait_for_function('window.T', timeout=15000)
            for i in await pg.evaluate('T.MINIS.map(m => m.id)'):
                await pg.evaluate("id => { T.runMini(T.MINIS.find(m => m.id === id), {}) }", i)
                await pg.wait_for_selector('.mini .mx'); await pg.wait_for_timeout(1300)
                out = await pg.evaluate(CHK); await pg.screenshot(path=f'/tmp/ms_{TAG}_{i}_{w}x{h}.png')
                print(w, h, i, out or 'ok'); bad += bool(out)
                await pg.click('.mini .mx'); await pg.wait_for_timeout(300)
            if errs: print('errors', errs); bad += 1
            await pg.close()
        await b.close(); print('bad', bad); sys.exit(1 if bad else 0)
asyncio.run(main())
