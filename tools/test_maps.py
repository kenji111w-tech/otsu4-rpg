# 全部の地図を1つずつ開く：ページのエラー0・3Dの画面がある・村人と出来事が地図の中か・村人が壁の上でないか
import asyncio, sys, re, pathlib
from playwright.async_api import async_playwright
R = {'otsu4': 8765, 'eisei': 8766, 'unkan': 8767, 'takken': 8768, 'fp3': 8769, 'dokugeki': 8770}
GL = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
CHK = """(BLK) => { const g = window.__game, f = g.field, W = g.world, B = new Set(BLK), out = {}, ids = Object.keys(W.maps);
  for (const id of ids) { const M = W.maps[id], H = M.tiles.length, Wd = Math.max(...M.tiles.map(r => r.length)), bad = [];
    let sx = 1, sy = 1; if (W.start.map === id) { sx = W.start.x; sy = W.start.y; } else { outer: for (let y = 1; y < H - 1; y++) for (let x = 1; x < Wd - 1; x++) if (!B.has(M.tiles[y][x])) { sx = x; sy = y; break outer; } }
    try { f.load(id, sx, sy); } catch (e) { bad.push('load ' + e.message); }
    if (f.mapId !== id) bad.push('mapId ' + f.mapId);
    (M.npcs || []).forEach((n, i) => { if (n.x < 0 || n.y < 0 || n.y >= H || n.x >= M.tiles[n.y].length) bad.push('npc' + i + ' 地図の外 ' + n.x + ',' + n.y); else if (B.has(M.tiles[n.y][n.x])) bad.push('npc' + i + ' 壁の上 ' + n.x + ',' + n.y + ' ' + M.tiles[n.y][n.x]); });
    (M.events || []).forEach((e, i) => { if (e.x == null) return; if (e.x < 0 || e.y < 0 || e.y >= H || e.x >= M.tiles[e.y].length) bad.push('event' + i + ' 地図の外 ' + e.x + ',' + e.y); });
    if (bad.length) out[id] = bad; }
  return { n: ids.length, bad: out, canvas: !!document.querySelector('canvas#field, #field canvas, canvas') }; }"""
async def one(b, r):
    blk = re.search(r"const BLOCK = new Set\(\[([^\]]*)\]\)", (pathlib.Path(f'/home/claude/{r}-rpg/js/field3d.js')).read_text(encoding='utf-8')).group(1)
    BLK = re.findall(r"'([^']*)'", blk)
    pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://localhost:{R[r]}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions.length>0', timeout=30000); await pg.wait_for_timeout(1500)
    await pg.evaluate("() => { const g = window.__game; document.querySelectorAll('.titlescr, .titlemenu').forEach(e => e.remove()); document.body.classList.remove('on-title'); g.state = g.newState('テスト'); g.enterWorld(); }")
    res = await pg.evaluate(CHK, BLK); await pg.wait_for_timeout(500); await pg.close()
    ok = not res['bad'] and not errs and res['canvas']
    print(r, '地図', res['n'], 'canvas', res['canvas'], 'bad', res['bad'] or 'none', 'errors', errs[:2] or 'none'); return ok
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL); ok = True
        for r in (sys.argv[1:] or R): ok = await one(b, r) and ok
        await b.close(); raise SystemExit(0 if ok else 1)
asyncio.run(main())
