# バックアップ：書き出した文字を、記録の無い新しい状態で「テキストを貼り付け」から読み込み、つづきから で記録が戻るかを見る（ページのエラー0）
import asyncio, sys
from playwright.async_api import async_playwright
R = {'otsu4': 8765, 'eisei': 8766, 'unkan': 8767, 'takken': 8768, 'fp3': 8769, 'dokugeki': 8770}
GL = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
SNAP = """(async () => { const {Learn} = await import('./js/learn.js'); const g = window.__game, s = g.state;
  return { cleared: Object.keys(s.cleared).filter(k => s.cleared[k]).sort(), lv: s.members.hero.lv, gold: s.gold, answers: Learn.d.answers.length, review: Object.keys(Learn.d.review || {}).length }; })()"""
async def ready(pg): await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
async def click_item(pg, start):
    return await pg.evaluate("(s) => { const ms = document.querySelectorAll('#ui .menu'), mm = ms[ms.length-1]; const it = mm && [...mm.querySelectorAll('.item')].find(b => b.textContent.startsWith(s)); if (it) { it.click(); return true; } return false; }", start)
async def msgs(pg, n=30):
    for _ in range(n):
        if not await pg.evaluate("(() => { const m = document.querySelector('#ui .msg'); if (m) { m.click(); return true; } return false; })()"): break
        await pg.wait_for_timeout(150)
async def one(b, r):
    url = f'http://localhost:{R[r]}/index.html'; errs = []
    cx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block'); pg = await cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(url); await ready(pg)
    text = await pg.evaluate("""async () => { localStorage.clear(); const {Learn} = await import('./js/learn.js'); const g = window.__game, st = g.world.stages;
      document.querySelectorAll('.titlescr, .titlemenu').forEach(e => e.remove()); document.body.classList.remove('on-title');
      g.state = g.newState('バックアップ確認'); g.enterWorld(); const s = g.state; Object.keys(st).slice(0, 3).forEach(k => s.cleared[k] = true); s.members.hero.lv += 3; s.gold += 77;
      g.questions.slice(0, 4).forEach((q, i) => { Learn.record(q, { correct: i % 2 === 0 }); Learn.updateReview(q.knowledge_id, { correct: i % 2 === 0 }); }); Learn.save(); g.save();
      return JSON.stringify(Learn.exportObj(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.endsWith(':game')))))); }""")
    before = await pg.evaluate(SNAP); await cx.close()
    # 記録の無い新しい状態で、バックアップのメニューから貼り付けて読み込む
    cx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block'); pg = await cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(url); await ready(pg)
    empty = await pg.evaluate("Object.keys(localStorage).filter(k => k.endsWith(':game')).length === 0")
    steps = [await click_item(pg, 'バックアップ')]; await pg.wait_for_timeout(300)
    steps.append(await click_item(pg, '読み込む：テキストを貼り付け')); await pg.wait_for_timeout(300)
    await pg.fill('#ui .menu textarea.inp', text); steps.append(await click_item(pg, '決定')); await pg.wait_for_timeout(400)
    steps.append(await click_item(pg, '上書きする')); await pg.wait_for_timeout(400); await msgs(pg)
    await pg.reload(); await ready(pg)
    steps.append(await click_item(pg, 'つづきから')); await pg.wait_for_timeout(500); await msgs(pg, 60); await pg.wait_for_timeout(500)
    after = await pg.evaluate(SNAP) if all(steps) else None
    bad = []
    if not empty: bad.append('新しい状態に記録が残っていた')
    if not all(steps): bad.append('操作できなかった ' + str(steps))
    elif before != after: bad.append('ちがう ' + str({k: (before[k], after[k]) for k in before if before[k] != after[k]}))
    if errs: bad.append('エラー ' + str(errs[:2]))
    print(r, 'before', {k: (len(v) if isinstance(v, list) else v) for k, v in before.items()}, 'bad', bad or 'none'); await cx.close(); return not bad
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL); ok = True
        for r in (sys.argv[1:] or R): ok = await one(b, r) and ok
        await b.close(); raise SystemExit(0 if ok else 1)
asyncio.run(main())
