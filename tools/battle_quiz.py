# 戦いのテスト：敵ごとに戦いを始め、「たたかう」→問題に答える→「次へ」を、戦いが終わるまでくり返す。エラーや undefined が出ないかを見る（サーバー: python3 -m http.server 8765）
import asyncio, random, re
from playwright.async_api import async_playwright
import sys
import os as _os; _PORT = _os.environ.get('PORT', '8765')  # ポートは環境変数 PORT で変えられる（指定がなければ今までの 8765）
EN=sys.argv[1:] or ['yotsumoe','futtou','moesakaru','ukishizumi']
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])  # ほかのテストと同じ描き方（無いと3Dの描画でエラーが出る）
        pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        pg.on('console', lambda m: errs.append('C '+m.text[:150]) if m.type=='error' and 'ERR_TUNNEL' not in m.text and '403' not in m.text else None)
        await pg.goto(f'http://localhost:{_PORT}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions && window.__game.questions.length > 0', timeout=30000); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.titlescr, .titlemenu').forEach(e=>e.remove()); document.body.classList.remove('on-title')")
        for eid in EN:
            await pg.evaluate("window.__game.state=window.__game.newState('テスト'); window.__btr=undefined; void window.__game.battle('%s',{}).then(r=>window.__btr=r)"%eid)
            qs=[]; expl=0
            for i in range(300):
                await pg.wait_for_timeout(150)
                if await pg.evaluate("window.__btr!==undefined"): break
                t=await pg.evaluate("document.getElementById('ui').innerText")
                if re.search(r'undefined|NaN|\[object',t): errs.append(eid+' BAD '+t[:80])
                nx=[x for x in await pg.query_selector_all("#ui button:has-text('次へ')") if await x.is_visible()]
                if nx:
                    try: await nx[0].click(timeout=800)
                    except Exception: pass
                    continue
                q=await pg.query_selector('#ui .quiz .qtext')
                if q:
                    qt=(await q.inner_text())[:30]
                    if not qs or qs[-1]!=qt: qs.append(qt)
                    ok=await pg.query_selector('#ui .quiz .confirm:not(.hide) .ok')
                    cs=await pg.query_selector_all('#ui .quiz .choice')
                    try:
                        if ok: await ok.click(timeout=800)
                        elif cs: await random.choice(cs).click(timeout=800)
                        else: await pg.mouse.click(195,600)
                    except Exception: await pg.mouse.click(195,600)
                    continue
                f=await pg.query_selector("#ui .menu .item:has-text('たたかう')")
                if f: await f.click(timeout=800); continue
                if '解説' in t or '正解' in t: expl+=1
                await pg.mouse.click(195,600)
            print(eid,'result',await pg.evaluate("window.__btr"),'問題',len(qs),qs[:2], flush=True)
        print('errs',errs[:10]); await b.close()
        if errs: raise SystemExit(1)   # ページのエラーがあれば失敗
asyncio.run(main())
