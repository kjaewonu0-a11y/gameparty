# 빠른 화면 확인: 야추 한 판 시작 → 굴리기 → 스크린샷
import sys, asyncio, time
from playwright.async_api import async_playwright
URL = 'file:///home/claude/gp/dist/test.html'
W, H = int(sys.argv[1]) if len(sys.argv) > 1 else 844, int(sys.argv[2]) if len(sys.argv) > 2 else 390
Q = sys.argv[3] if len(sys.argv) > 3 else ''
async def jc(pg, sel):
    await pg.evaluate('s => document.querySelector(s).click()', sel)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True)
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await pg.goto(URL + Q)
        await jc(pg, '#go'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'/home/claude/gp/shots/home_{W}.png')
        await jc(pg, '[data-go=free]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'/home/claude/gp/shots/free_{W}.png')
        await jc(pg, '[data-g=yacht]'); await pg.wait_for_timeout(300)
        await jc(pg, '.m-btns .btn.yellow'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'/home/claude/gp/shots/y0_{W}.png')
        # 내 차례까지 기다림
        for i in range(80):
            if await pg.query_selector('#bar [data-act]:not([disabled])'): break
            await pg.wait_for_timeout(250)
        await pg.screenshot(path=f'/home/claude/gp/shots/y1_{W}.png')
        await jc(pg, '#bar [data-act]'); await pg.wait_for_timeout(700)
        await pg.screenshot(path=f'/home/claude/gp/shots/y2_{W}.png')
        await pg.wait_for_timeout(2600)
        await pg.screenshot(path=f'/home/claude/gp/shots/y3_{W}.png')
        print('faces', await pg.evaluate('Dice3D.faces()'), 'state', await pg.evaluate('CUR && CUR.S.dice'), 'mode', await pg.evaluate('Dice3D.mode'))
        hits = await pg.query_selector_all('.dhit')
        print('hits', len(hits))
        if hits:
            await jc(pg, '.dhit'); await pg.wait_for_timeout(600)
            await pg.screenshot(path=f'/home/claude/gp/shots/y4_{W}.png')
        print('errors:', errs[:10])
        await b.close()
asyncio.run(main())
