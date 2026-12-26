# あそびばのメニューにある遊びを、新しいセーブで1つずつ開き、やめる・もどるで あそびば に帰れるかを確かめる（ページのエラー0）
import asyncio, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1]
STEP = """() => {
  const vis = e => e && e.offsetParent !== null;
  const mx = document.querySelector('.mini .mx'); if (vis(mx) && mx.style.visibility !== 'hidden') { mx.click(); return 'mini-quit'; }
  const ok = [...document.querySelectorAll('.mini .btn')].find(b => vis(b) && b.textContent === 'とじる'); if (ok) { ok.click(); return 'mini-close'; }
  const ui = document.getElementById('ui'); const m = ui.querySelector('.msg'); if (m) { m.click(); return 'msg'; } const ms = ui.querySelectorAll('.menu'), mm = ms[ms.length - 1];
  if (mm) { const t = (mm.querySelector('.title') || {}).textContent || '';
    if (t.startsWith('あそびば')) return 'home';
    const q = [...mm.querySelectorAll('button')].find(b => /やめる/.test(b.textContent) && !b.classList.contains('item')); if (q) { q.click(); return 'quit:' + t.slice(0, 12); }
    const c = mm.querySelector('.cancel'); if (c) { c.click(); return 'cancel:' + t.slice(0, 12); }
    const it = [...mm.querySelectorAll('.item')]; const back = it.find(b => /^(もどる|やめる|おわる|とじる|終わる)/.test(b.textContent));
    if (back) { back.click(); return 'back:' + t.slice(0, 12); }
    if (it[0]) { it[0].click(); return 'first:' + t.slice(0, 12); } }
  const btn = [...document.querySelectorAll('button')].find(b => vis(b) && /やめる|とじる|もどる|✕/.test(b.textContent)); if (btn) { btn.click(); return 'btn:' + btn.textContent.slice(0, 8); }
  return 'idle';
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']); pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(f'http://localhost:{PORT}/index.html')
        await pg.wait_for_function('window.__game && window.__game.questions && window.__game.questions.length > 0', timeout=30000); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const g = window.__game; g.state = g.newState('テスト'); window.__pgEnd = false; g.playground().then(() => window.__pgEnd = true); }")
        await pg.wait_for_timeout(800)
        labels = await pg.evaluate("(() => { const ms = document.querySelectorAll('#ui .menu'); return [...ms[ms.length - 1].querySelectorAll('.item')].map(b => b.firstChild.textContent); })()")
        bad = []
        for lb in labels:
            await pg.evaluate("lb => { const ms = document.querySelectorAll('#ui .menu'); [...ms[ms.length - 1].querySelectorAll('.item')].find(b => b.firstChild.textContent === lb).click(); }", lb)
            await pg.wait_for_timeout(900); trail = []; home = False; e0 = len(errs)
            for k in range(120):
                r = await pg.evaluate(STEP); trail.append(r)
                if r == 'home' and k > 0: home = True; break
                await pg.wait_for_timeout(250)
            print(lb[:16], 'ok' if home else 'NG', trail[:12])
            if not home: bad.append(lb); break
            if len(errs) > e0: bad.append(lb)
        print('errors', errs or 'none', 'bad', bad); await b.close(); sys.exit(1 if errs or bad else 0)
asyncio.run(main())
