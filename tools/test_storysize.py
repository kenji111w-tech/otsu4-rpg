# あそびばの物語の遊び・まものあての最初の画面を、小さい画面と横向きで撮り、横のはみ出しと、届かないボタンを調べる
import asyncio, sys
from playwright.async_api import async_playwright
PORT, TAG = sys.argv[1], sys.argv[2]
SZ = [(320, 568), (844, 390)]
CHK = """(() => { const W = innerWidth, H = innerHeight, ms = document.querySelectorAll('#ui .menu'), mm = ms[ms.length - 1], out = [];
  if (!mm) return ['no-menu'];
  const sc = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2) return e; } return null; };
  for (const e of mm.querySelectorAll('button, canvas, .title')) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.push('wide:' + (e.className || e.tagName) + ':' + Math.round(r.right));
    if (r.bottom > H + 1 && !sc(e)) out.push('below:' + (e.className || e.tagName) + ':' + Math.round(r.bottom)); }
  if (document.documentElement.scrollWidth > W + 1) out.push('page-wide');
  return out; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']); bad = 0
        for w, h in SZ:
            pg = await b.new_page(viewport={'width': w, 'height': h}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
            await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
            await pg.evaluate("() => { const g = window.__game; g.state = g.newState('テスト'); g.playground(); }"); await pg.wait_for_timeout(800)
            labels = await pg.evaluate("(() => { const ms = document.querySelectorAll('#ui .menu'); return [...ms[ms.length-1].querySelectorAll('.item')].map(b => b.firstChild.textContent); })()")
            for k, lb in enumerate(labels):
                await pg.evaluate("lb => { const ms = document.querySelectorAll('#ui .menu'); [...ms[ms.length-1].querySelectorAll('.item')].find(b => b.firstChild.textContent === lb).click(); }", lb)
                await pg.wait_for_timeout(700)
                if await pg.evaluate("(() => { const x = document.querySelector('.mini .mx'); return !!(x && x.offsetParent); })()"):
                    await pg.click('.mini .mx'); await pg.wait_for_timeout(300); continue   # MINIS は test_minisize.py で見た
                for step in range(12):   # 会話を進め、最初の選択肢（場所・回）を1つ選んで、遊びの最初の画面まで
                    t = await pg.evaluate("""(() => { const m = document.querySelector('#ui .msg'); if (m) { m.click(); return 'msg'; }
                      const ms = document.querySelectorAll('#ui .menu'), mm = ms[ms.length-1], t = (mm.querySelector('.title')||{}).textContent || '';
                      if (mm.querySelector('canvas') || /^(議題|判断|朝の業務前点呼|まものあて|.*SAに着いた|.*PAに着いた|運行計画)/.test(t)) return 'screen';
                      const it = [...mm.querySelectorAll('.item')].find(b => !b.disabled && !b.classList.contains('cancel')); if (it) { it.click(); return 'pick'; } return 'idle'; })()""")
                    if t == 'screen': break
                    await pg.wait_for_timeout(350)
                out = await pg.evaluate(CHK); await pg.screenshot(path=f'/tmp/ss_{TAG}_{k}_{w}x{h}.png')
                print(w, h, lb, t, out or 'ok'); bad += bool(out)
                for step in range(40):   # あそびばへ帰る
                    r = await pg.evaluate("""(() => { const m = document.querySelector('#ui .msg'); if (m) { m.click(); return 'msg'; }
                      const ms = document.querySelectorAll('#ui .menu'), mm = ms[ms.length-1], t = (mm.querySelector('.title')||{}).textContent || '';
                      if (t.startsWith('あそびば')) return 'home';
                      const q = [...mm.querySelectorAll('button')].find(b => /やめる/.test(b.textContent) && !b.classList.contains('item')); if (q) { q.click(); return 'q'; }
                      const c = mm.querySelector('.cancel'); if (c) { c.click(); return 'c'; } const it = mm.querySelector('.item'); if (it) { it.click(); return 'i'; } return 'idle'; })()""")
                    if r == 'home': break
                    await pg.wait_for_timeout(250)
            if errs: print('errors', errs); bad += 1
            await pg.close()
        await b.close(); print('bad', bad); sys.exit(1 if bad else 0)
asyncio.run(main())
