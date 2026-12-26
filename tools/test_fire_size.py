# 消火の実験室を4つの画面の大きさで開き、ボタンが下の文に隠れないか（scroll False）を見る。/tmp/fs_*.png に撮る。使い方 python3 tools/test_fire_size.py（8765 でサーバーを起動しておく）
import asyncio
from playwright.async_api import async_playwright
SZ=[(320,568),(390,844),(768,1024),(844,390)]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
        for w,h in SZ:
            pg=await b.new_page(viewport={'width':w,'height':h}); await pg.goto('http://localhost:8765/tools/fire.html'); await pg.wait_for_selector('.mini canvas'); await pg.wait_for_timeout(2200)
            info=await pg.evaluate("""(()=>{const r=e=>e.getBoundingClientRect();const mb=document.querySelector('.mini .mb'),cv=document.querySelector('.mini canvas'),row=[...document.querySelectorAll('.mini .mb .row')].pop(),mf=document.querySelector('.mini .mf');
              return {cv:[Math.round(r(cv).width),Math.round(r(cv).height)],rowBottom:Math.round(r(row).bottom),mbBottom:Math.round(r(mb).bottom),mfTop:Math.round(r(mf).top),scroll:mb.scrollHeight>mb.clientHeight+2}})()""")
            await pg.screenshot(path=f'/tmp/fs_{w}x{h}.png'); print(w,h,info); await pg.close()
            if info['scroll']: BAD.append(f'{w}x{h}')
        await b.close(); print('bad', BAD); sys.exit(1 if BAD else 0)
BAD=[]
import sys
asyncio.run(main())
