# 深く遊ぶ版：選んだ遊びの中で、しばらく何かを選び続け（クイズは答え、メニューは もどる 以外をえらぶ）、そのあと やめる・もどるで帰る。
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
EXPLORE = """() => {
  const vis = e => e && e.offsetParent !== null; const R = a => a[Math.floor(Math.random() * a.length)];
  const mini = document.querySelector('.mini'); if (mini) { const els = [...mini.querySelectorAll('.btn, .card, .mb canvas')].filter(e => vis(e) && !e.disabled && e.textContent !== 'とじる');
    if ([...mini.querySelectorAll('.btn')].some(b => vis(b) && b.textContent === 'とじる')) return 'done'; if (!els.length) return 'idle'; const e = R(els); if (e.tagName === 'CANVAS') { const r = e.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + Math.random() * r.width, clientY: r.top + Math.random() * r.height, pointerId: 1 };
      e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new MouseEvent('click', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); return 'mini-tap'; } e.click(); return 'mini-pick'; }
  const ui = document.getElementById('ui'); const m = ui.querySelector('.msg'); if (m) { m.click(); return 'msg'; }
  const qz = document.querySelector('.quiz'); if (qz && vis(qz)) { const res = qz.querySelector('.item'); if (qz.classList.contains('result') && res) { res.click(); return 'qres'; }
    const ch = [...qz.querySelectorAll('.choice')].filter(vis); if (ch.length) { R(ch).click(); const ok = qz.querySelector('.ok'); if (ok) ok.click(); return 'answer'; } }
  const ms = ui.querySelectorAll('.menu'), mm = ms[ms.length - 1];
  if (mm) { const t = (mm.querySelector('.title') || {}).textContent || ''; if (t.startsWith('あそびば')) return 'home';
    const cv = mm.querySelector('canvas'); if (vis(cv) && Math.random() < .7) { const r = cv.getBoundingClientRect(); cv.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + Math.random() * r.width, clientY: r.top + Math.random() * r.height })); return 'tap:' + t.replace(/\\s+/g, ' ').slice(0, 14); }
    const it = [...mm.querySelectorAll('.item')].filter(b => !b.disabled && !/^(もどる|やめる|おわる|とじる|終わる)/.test(b.textContent));
    if (it.length) { R(it).click(); return 'pick:' + t.replace(/\\s+/g, ' ').slice(0, 14); } }
  const bs = [...(mm || document).querySelectorAll('button')].filter(b => vis(b) && !/やめる|とじる|もどる|✕/.test(b.textContent)); if (bs.length) { R(bs).click(); return 'btn'; }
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
            seen = set(); idle = 0
            for k in range(int(sys.argv[2]) if len(sys.argv) > 2 else 80):
                r = await pg.evaluate(EXPLORE); seen.add(r.split(':')[0] + ':' + r.split(':')[1] if ':' in r else r); idle = idle + 1 if r == 'idle' else 0
                if r in ('home', 'done') or idle > 20: break
                await pg.wait_for_timeout(150)
            print('   explored', len(seen), sorted(seen)[:12], 'idle-stuck' if idle > 20 else '')
            if idle > 20: bad.append(lb + '(idle)')
            for k in range(120):
                r = await pg.evaluate(STEP); trail.append(r)
                if r == 'home' and k > 0: home = True; break
                await pg.wait_for_timeout(250)
            print(lb[:16], 'ok' if home else 'NG', trail[:12])
            if not home: bad.append(lb); break
            if len(errs) > e0: bad.append(lb)
        print('errors', errs or 'none', 'bad', bad); await b.close(); sys.exit(1 if errs or bad else 0)
asyncio.run(main())
