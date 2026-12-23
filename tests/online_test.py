"""온라인 방 검사: 로컬 미니 브로커 + 방장/참가자 두 화면, 게임마다 봇으로 끝까지 (또는 시간 한도까지)
python3 tests/online_test.py [게임id,...]"""
import subprocess, time, json, sys, os
from playwright.sync_api import sync_playwright
PORT = 18884
GAMES = sys.argv[1].split(',') if len(sys.argv) > 1 else ['matgo', 'yut', 'yacht', 'board', 'boardteam', 'board2', 'board2team', 'rummy', 'mahjong', 'gostop', 'yutteam', 'ludo', 'diamond', 'domino', 'mystery', 'alkkagi', 'liar', 'isle', 'mole', 'bridge']
URL = f'file:///home/claude/gp/dist/test.html?{"" if os.environ.get("SLOW") else "turbo&"}broker=ws://127.0.0.1:{PORT}'
BOT = """() => { clearInterval(window.__bot); window.__bot = setInterval(() => {
  const ysc = document.querySelector('.modal.ysc'); if (ysc) { const b = ysc.querySelector('.ysc-b'); b && b.click(); setTimeout(() => ysc.querySelector('.ysc-ok') && ysc.querySelector('.ysc-ok').click(), 30); return; }
  if (document.querySelector('.modal-wrap')) { if (!document.querySelector('.modal-wrap .places')) { const bs = [...document.querySelectorAll('.modal-wrap .m-btns .btn:not([disabled])')]; bs.length && bs[bs.length - 1].click(); } return; }
  if (!CUR || !CUR.ui) return;
  const V = CUR.v || CUR.lastView; if (!V || !V.prompt) return;
  window.__acts = (window.__acts || 0) + 1;
  if (typeof Dice3D !== 'undefined' && Dice3D.testFlick && Math.random() < .5 && Dice3D.testFlick()) return;
  if (typeof Yut3D !== 'undefined' && Yut3D.testFlick && Math.random() < .5 && Yut3D.testFlick()) return;
  if (typeof Alk3D !== 'undefined' && Alk3D.testShot && document.querySelector('#ak-host')) { Alk3D.testShot(); return; }
  const els = [...document.querySelectorAll('#table [data-act], #bar [data-act], #table [data-ui], #bar [data-ui]')].filter(e => !e.disabled && e.dataset.ui !== 'motion');
  if (els.length) els[Math.floor(Math.random() * els.length)].dispatchEvent(new MouseEvent('click', { bubbles: true }));
}, 60); }"""
br = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(__file__), 'mini_broker.py'), str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)
R = {}
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        def page(name):
            c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
            pg = c.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(f'{name}: {e}')); pg.on('console', lambda m: m.type in ('error', 'warning') and 'GL' not in m.text and errs.append(f'{name}: {m.text[:160]}'))
            pg.goto(URL); pg.wait_for_selector('#go'); pg.evaluate(f"()=>{{ Save.d.name = '{name}'; Save.save(); document.querySelector('#go').click(); }}")
            return c, pg, errs
        hc, host, he = page('방장'); gc, guest, ge = page('손님')
        host.evaluate("onlineHost()"); host.wait_for_selector('#lb-code', timeout=15000)
        code = host.evaluate("document.querySelector('#lb-code').textContent")
        guest.evaluate(f"onlineJoin('{code}')"); guest.wait_for_selector('.lobby.guest', timeout=20000)
        R['join'] = True
        for gid in GAMES:
            host.evaluate(f"""()=>{{ const H = CUR && CUR.constructor && CUR.constructor.name === 'NetHost' ? CUR : null; }}""")
            # 방장 화면에서 게임 고르고 AI 수 맞추기
            host.wait_for_selector('#lb-games', timeout=20000)
            host.evaluate(f"document.querySelector('#lb-games [data-g={gid}]').click()")
            need = {'mahjong': 2, 'gostop': 1, 'yutteam': 2, 'boardteam': 2, 'board2team': 2, 'mystery': 1, 'liar': 1, 'isle': 1, 'mole': 2, 'bridge': 1}.get(gid, 0)
            for k in range(4): host.evaluate("document.querySelector('[data-ai=\"-\"]').click()")
            for k in range(need): host.evaluate("document.querySelector('[data-ai=\"+\"]').click()")
            host.evaluate("document.querySelector('#lb-start').click()"); time.sleep(1)
            host.evaluate(BOT); guest.evaluate(BOT)
            t0 = time.time(); seen = 0
            lim = float(os.environ.get('LIM', 150)) * (5 if gid.startswith('board') else 1)  # 세계 일주(공식 규칙)는 판이 길어요
            while time.time() - t0 < lim:
                time.sleep(.8)
                if host.query_selector('.modal-wrap .places') or host.query_selector('#lb-games'): break
            ok = bool(host.query_selector('.modal-wrap .places')) or bool(host.query_selector('#lb-games'))
            gacts = guest.evaluate("window.__acts || 0")
            host.screenshot(path=f'/tmp/online_{gid}_host.png'); guest.screenshot(path=f'/tmp/online_{gid}_guest.png')
            host.evaluate("clearInterval(window.__bot)"); guest.evaluate("clearInterval(window.__bot)")
            # 결과 창 닫기 → 로비로
            for pg in (host, guest):
                for k in range(3):
                    if pg.query_selector('.modal-wrap .m-btns .btn'): pg.evaluate("document.querySelector('.modal-wrap .m-btns .btn').click()"); time.sleep(.4)
            rnd = host.evaluate("(CUR && CUR.S && CUR.S.round) || 0")
            R[gid] = {'ended': ok, 'sec': round(time.time() - t0, 1), 'guest_actions': gacts, 'round': rnd, 'errors': (he + ge)[:4]}
            print(gid, R[gid], flush=True)
        R['errors'] = (he + ge)[:8]
        b.close()
finally:
    br.terminate()
print(json.dumps(R, ensure_ascii=False))
