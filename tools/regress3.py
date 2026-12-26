import asyncio
from playwright.async_api import async_playwright
import os as _os; _PORT = _os.environ.get('PORT', '8765')  # ポートは環境変数 PORT で変えられる（指定がなければ今までの 8765）
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':390,'height':844})
        await pg.add_init_script('window.setTimeout = ((st) => (f, ms, ...a) => st(f, Math.min(ms||0, 3), ...a))(window.setTimeout);')
        await pg.goto(f'http://localhost:{_PORT}/index.html'); await pg.wait_for_function('window.__game && window.__game.questions && window.__game.questions.length > 0', timeout=30000); await pg.wait_for_timeout(800)
        await pg.evaluate("""(async()=>{ const g=window.__game; document.querySelectorAll('#ui > *').forEach(e=>e.remove()); g.state=g.newState('T'); g.state.party=['hero','hoan']; g.state.skills=['miyaburu']; g.enterWorld();
          for (const id of ['hero','hoan']) Object.assign(g.state.members[id],{lv:30,hp:999,mhp:999,atk:80,def:40});
          const {Battle}=await import('./js/battle.js'); window.__out={};
          window.__iv=setInterval(()=>{ const ui=document.getElementById('ui'); { const tx=ui.innerText; if(/undefined|NaN|\[object/.test(tx)) (window.__bad=window.__bad||[]).push(tx.slice(0,80)); } const r=ui.querySelector('.quiz.result'); if(r){r.querySelector('.item').click();return;} const q=ui.querySelector('.quiz'); if(q){const txt=q.querySelector('.qtext').textContent; const btns=[...q.querySelectorAll('.choice')]; const cts=btns.map(b=>b.querySelector('.ct').textContent); const qq=g.questions.find(x=>x.question===txt&&cts.every(c=>x.choices.includes(c))); const rb=qq&&btns.find(b=>b.querySelector('.ct').textContent===qq.choices[qq.answer]); (rb||btns[0]).click(); q.querySelector('.ok').click(); return;} const m=ui.querySelector('.msg'); if(m){m.click();return;}
            const mm=ui.querySelector('.menu'); if(mm){ const its=[...mm.querySelectorAll('.item')]; const sk=its.find(b=>b.textContent.includes('みやぶる')); if(sk&&!sk.disabled){sk.click();return;} const tk=its.find(b=>b.textContent.startsWith('とくぎ')); if(tk&&window.__bt&&!window.__bt.e.identified&&!tk.disabled){tk.click();return;} const it=its.find(b=>b.textContent.startsWith('たたかう')); if(it) it.click(); else { const c=its.find(b=>!b.classList.contains('cancel')); c&&c.click(); } } },5);
          for (const en of ['nazono','ogre']) { const bt=new Battle(g); window.__bt=bt; let turns=0; const orig=bt.enemyTurn.bind(bt); bt.enemyTurn=async()=>{ if(++turns>25){ bt.e.hp=0; bt.timeout=true; return; } return orig(); };
            const r=await bt.run(en,{noFlee:true}); window.__out[en]= bt.timeout ? 'not defeated after 25 turns' : r; }
          window.__fin=true; })(); 0""")
        for i in range(120):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!window.__fin"): break
        print(await pg.evaluate("JSON.stringify((()=>{const a=JSON.parse(localStorage.getItem('otsu4rpg:learn')||'{\"answers\":[]}').answers;return [a.length,a.filter(x=>x.correct).length]})())"), await pg.evaluate("JSON.stringify(window.__out)"), await pg.evaluate("document.getElementById('ui').innerText.slice(0,100)"))
        n = await pg.evaluate("Object.keys(window.__out||{}).length"); bad = await pg.evaluate("(window.__bad||[]).slice(0,3)")   # 画面に undefined・NaN が出ていないか
        await b.close()
        if bad: print('errors: 表示がおかしい', bad); raise SystemExit(1)
        if n < 2: print('errors: 戦闘が2つとも終わらなかった（' + str(n) + '）'); raise SystemExit(1)   # 何も試さずに終わったのを見逃さない
        print('errors none')
asyncio.run(main())
