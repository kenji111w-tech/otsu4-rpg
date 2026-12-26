# 消火の実験室（js/fire.js）の自動テスト：泡で消える／棒状の水で広がりやり直せる／やめると画面が閉じる
# 使い方: python3 tools/test_fire.py 8765 [foam water quit]（サーバーを先に起動）
import asyncio, sys, time
from playwright.async_api import async_playwright
PORT=sys.argv[1] if len(sys.argv)>1 else '8765'
async def run(mode, shots):
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']); pg=await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto(f'http://127.0.0.1:{PORT}/tools/minitest.html'); await pg.wait_for_function('window.T')
        await pg.evaluate("()=>{window.R=null; T.runMini(T.MINIS.find(m=>m.id==='jikken'),{se:()=>{},onMiss:k=>{(window.MISS=window.MISS||[]).push(k)}}).then(r=>window.R=r||'quit')}")
        await pg.wait_for_function('window.__fireDbg', timeout=5000)
        await pg.wait_for_timeout(1800)
        await pg.screenshot(path=f'/tmp/fire_{mode}_0.png')
        out={}
        if mode=='quit':
            await pg.click('.mx'); await pg.wait_for_timeout(500)
            out['R']=await pg.evaluate('window.R'); out['left']=await pg.evaluate("document.querySelectorAll('.mini').length")
        else:
            k=0 if mode=='water' else 1
            await pg.evaluate(f"__fireDbg.pick({k})")
            t0=time.time()
            for step in range(40):
                await pg.evaluate("__fireDbg.pour(30+Math.random()*36, 92)")
                await pg.wait_for_timeout(150)
                ph=await pg.evaluate('__fireDbg.phase')
                if ph!='play': break
            await pg.evaluate("__fireDbg.stop()")
            out['phase1']=ph
            await pg.wait_for_timeout(1200); await pg.screenshot(path=f'/tmp/fire_{mode}_1.png')
            for i in range(30):
                await pg.wait_for_timeout(500)
                r=await pg.evaluate('window.R'); ph=await pg.evaluate('window.__fireDbg?__fireDbg.phase:null')
                if r or ph=='wait': break
            await pg.screenshot(path=f'/tmp/fire_{mode}_2.png')
            out['phase2']=ph; out['msg']=await pg.evaluate("document.querySelector('.mini .msg')?.textContent"); out['miss']=await pg.evaluate('window.MISS||[]')
            if mode=='water':
                await pg.click('text=もう一度'); await pg.wait_for_timeout(1500); out['after']=await pg.evaluate('__fireDbg.phase')
                c=await pg.evaluate("(()=>{const g=__fireDbg.sim.g;let n=0;for(const v of g)if(v===3)n++;return n})()"); out['burnAfterReset']=c
                await pg.screenshot(path=f'/tmp/fire_{mode}_3.png')
            else:
                await pg.wait_for_timeout(500); r=await pg.evaluate('window.R'); out['R']=r
                if r is None: pass
                await pg.click('text=とじる'); await pg.wait_for_timeout(300); out['R']=await pg.evaluate('window.R'); out['left']=await pg.evaluate("document.querySelectorAll('.mini').length")
        out['errs']=errs[:5]; print(mode, out); await b.close()
        ok = not errs and ((mode=='foam' and isinstance(out.get('R'),dict) and out.get('left')==0) or (mode=='water' and 'H-SHO-MIZU' in out.get('miss',[]) and out.get('after')=='play') or (mode=='quit' and out.get('R')=='quit' and out.get('left')==0))
        if not ok: FAILED.append(mode)
FAILED=[]
async def main():
    for m in sys.argv[2:] or ['foam','water','quit']: await run(m, True)
    print('bad', FAILED); sys.exit(1 if FAILED else 0)
asyncio.run(main())
