# 負けたあとの流れ：HP 1 でボス戦にわざとまちがえて負け、宿屋にもどって回復し、また歩けるかを見る（ページのエラー0）
import asyncio, sys
from playwright.async_api import async_playwright
R = {'otsu4': 8765, 'eisei': 8766, 'unkan': 8767, 'takken': 8768, 'fp3': 8769, 'dokugeki': 8770}
GL = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
DRIVE = """(() => { const ui = document.getElementById('ui');
  const res = ui.querySelector('.quiz.result'); if (res) { res.querySelector('.item').click(); return 'next'; }
  const qz = ui.querySelector('.quiz'); if (qz) { const g = window.__game, txt = qz.querySelector('.qtext').textContent, btns = [...qz.querySelectorAll('.choice')];
    const q = g.questions.find(x => x.question === txt); const w = btns.filter(b => !q || b.querySelector('.ct').textContent !== q.choices[q.answer]);
    (w[0] || btns[0]).click(); const ok = qz.querySelector('.ok'); if (ok) ok.click(); return 'wrong'; }
  const m = ui.querySelector('.msg'); if (m) { m.click(); return 'msg'; }
  const ms = ui.querySelectorAll('.menu'), mm = ms[ms.length - 1]; const tt = mm && mm.querySelector('.title');
  if (tt && tt.textContent) { const it = [...mm.querySelectorAll('.item')]; const a = it.find(b => b.textContent.startsWith('たたかう')) || it.find(b => !b.disabled && !b.classList.contains('cancel')); if (a) { a.click(); return 'pick'; } }
  return window.__done ? 'DONE' : 'idle'; })()"""
async def one(b, r):
    pg = await b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://localhost:{R[r]}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
    sid = await pg.evaluate("""async () => { const g = window.__game, st = g.world.stages; document.querySelectorAll('.titlescr, .titlemenu').forEach(e => e.remove()); document.body.classList.remove('on-title'); g.state = g.newState('テスト'); g.enterWorld();   /* タイトル画面を消してから（残ると指が届かない） */
      const sid = Object.keys(st).find(k => st[k].boss); let n = sid; for (let i = 0; i < 40; i++) { const S = st[n]; if (!S || !S.need) break; g.state.cleared[S.need] = true; n = S.need; }
      Object.keys(st).filter(k => k.split('-')[0] === sid.split('-')[0] && k !== sid).forEach(k => g.state.cleared[k] = true);
      g.meter = () => ({ pct: 100, seen: 1, total: 1 }); g.state.flags = new Proxy(g.state.flags || {}, { get: (t, k) => (k in t ? t[k] : true) });
      Object.values(g.state.members).forEach(m => { if (m && m.mhp) m.hp = 1; });
      window.__done = false; g.stage(sid).then(() => window.__done = true, e => { window.__err = String(e); window.__done = true; }); return sid; }""")
    trail = {}
    for k in range(1500):
        t = await pg.evaluate(DRIVE); trail[t] = trail.get(t, 0) + 1
        if t == 'DONE': break
        await pg.wait_for_timeout(40)
    await pg.wait_for_timeout(500)
    st = await pg.evaluate("""(() => { const g = window.__game, h = g.state.members.hero, L = g.state.lastInn || {};
      return { cleared: !!g.state.cleared[%r], hp: h.hp, mhp: h.mhp, map: g.field.mapId, inn: L.map, busy: !!g.field.busy, pad: !document.querySelector('#pad.hide'), err: window.__err || null }; })()""" % sid)
    # 歩けるか：スティックを上に倒して座標が変わるか（上が壁なら下も試す）
    print('  probe', await pg.evaluate("(() => { const f = window.__game.field, s = document.getElementById('stick'), r = s && s.getBoundingClientRect(); const e = r && document.elementFromPoint(r.x + r.width/2, r.y + r.height/2); return {stick: !!s, at: e ? (e.id || e.className) : null, ui: document.getElementById('ui').innerText.slice(0,60), anim: !!f.anim, held: f.held, lock: f.lock, x: f.x, y: f.y, tile: (window.__game.world.maps[f.mapId].tiles[f.y-1]||'')[f.x] } })()"))
    pos0 = await pg.evaluate("[window.__game.field.x, window.__game.field.y]"); moved = False
    box = await pg.locator('#stick').bounding_box()
    if box:
        cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        for dx, dy in [(0, -60), (0, 60), (60, 0), (-60, 0)]:
            await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.mouse.move(cx + dx, cy + dy, steps=3); await pg.wait_for_timeout(500); await pg.mouse.up(); await pg.wait_for_timeout(200)
            if await pg.evaluate("[window.__game.field.x, window.__game.field.y]") != pos0: moved = True; break
    bad = []
    if st['cleared']: bad.append('負けていない（ボスを倒した）')
    if st['hp'] != st['mhp']: bad.append('回復していない')
    if st['inn'] and st['map'] != st['inn']: bad.append('宿屋の地図にもどっていない')
    if not moved: bad.append('歩けない')
    if errs or st['err']: bad.append('エラー ' + str((errs or [st['err']])[:2]))
    print(r, sid, st, 'moved', moved, trail, 'bad', bad or 'none'); await pg.close(); return not bad
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL); ok = True
        for r in (sys.argv[1:] or R): ok = await one(b, r) and ok
        await b.close(); raise SystemExit(0 if ok else 1)
asyncio.run(main())
