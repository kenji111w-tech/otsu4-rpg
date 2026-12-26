# ボス戦は勝ったことにして stage(id) を呼び、ボス後のあそびばの文を確かめる
import asyncio, sys
from playwright.async_api import async_playwright
R={'otsu4':8765,'eisei':8766,'unkan':8767,'takken':8768,'fp3':8769,'dokugeki':8770}
async def one(b, r, port):
    pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://localhost:{port}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions.length>0',timeout=30000); await pg.wait_for_timeout(1500)
    bid=await pg.evaluate("""async () => { const g = window.__game; const M = (await import('./js/minidata.js')).MINIS.find(m => m.unlock && g.world.stages[m.unlock] && g.world.stages[m.unlock].boss); if (!M) return null;
      g.state = g.newState('テスト'); const st = g.world.stages; for (const k in st) if (k !== M.unlock) g.state.cleared[k] = false; 
      let n = M.unlock; for (let i = 0; i < 40; i++) { const S = st[n]; if (!S || !S.need) break; g.state.cleared[S.need] = true; n = S.need; }
      Object.keys(st).filter(k => k.split('-')[0] === M.unlock.split('-')[0] && k !== M.unlock).forEach(k => g.state.cleared[k] = true);
      g.battle = async () => 'win'; g.meter = () => ({ pct: 100, seen: 1, total: 1 }); g.state.flags = new Proxy(g.state.flags || {}, { get: (t, k) => (k in t ? t[k] : true) }); window.__done = false; window.__err = null; g.stage(M.unlock).then(() => window.__done = true, e => { window.__err = String(e); window.__done = true; }); return M.unlock + ' ' + M.name; }""")
    msgs=[]
    for k in range(700):
        t=await pg.evaluate("(()=>{const m=document.querySelector('#ui .msg'); if(m){const t=m.innerText; m.click(); return t;} const ms=document.querySelectorAll('#ui .menu'); const mm=ms[ms.length-1]; const tt=mm&&mm.querySelector('.title'); const it=tt&&tt.textContent&&[...mm.querySelectorAll('.item')].find(b=>!b.disabled); if(it){it.click(); return '[pick]'+it.textContent;} return window.__done?'__DONE__':null})()")
        if t=='__DONE__': break
        if t and (not msgs or msgs[-1]!=t): msgs.append(t)
        await pg.wait_for_timeout(60)
    hit=[m for m in msgs if 'あそびば' in m]
    print(r, bid, 'done=', await pg.evaluate('window.__done'), 'steps', k, 'err=',await pg.evaluate('window.__err'), 'pageerr=',errs[:2]); print('   ', [h.replace('\n',' ')[:90] for h in hit] or ('NO-NOTE last:', [m[:40] for m in msgs[-3:]]))
    await pg.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for r in (sys.argv[1:] or R): await one(b, r, R[r])
        await b.close()
asyncio.run(main())
