"""온라인 방에 여러 명: 방장 + 참가자 여러 화면으로 두더지를 끝까지, 방 정원(10명) 확인
python3 tests/online_many.py [참가자 수=5]"""
import subprocess, time, json, sys, os
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); PORT = 18885; N = int(sys.argv[1]) if len(sys.argv) > 1 else 5
URL = f'file://{os.path.dirname(HERE)}/dist/test.html?turbo&broker=ws://127.0.0.1:{PORT}'
# 두더지 전용 봇: 카드를 고르고, 놓을 수 있으면 놓고 아니면 버림 (아무 데나 누르면 여러 명일 때 너무 오래 걸림)
BOT = """() => { clearInterval(window.__bot); window.__bot = setInterval(() => {
  const mw = document.querySelector('.modal-wrap'); if (mw) { if (!mw.querySelector('.places')) { const bs = [...mw.querySelectorAll('.m-btns .btn:not([disabled])')]; bs.length && bs[bs.length - 1].click(); } return; }
  if (!CUR || !CUR.ui) return; const V = CUR.v || CUR.lastView; if (!V || !V.prompt) return; window.__acts = (window.__acts || 0) + 1;
  const q = s => [...document.querySelectorAll(s)].filter(e => !e.disabled), P = a => a[Math.floor(Math.random() * a.length)], hit = e => e && e.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const go = q('#bar [data-act]'), cells = q('#table [data-ui^=c]'), hand = q('#table .ml-hand [data-ui^=h]');
  if (go.length && Math.random() < .6) hit(P(go)); else if (cells.length && Math.random() < .7) hit(P(cells)); else hit(P(hand.length ? hand : go)); }, 120); }"""
br = subprocess.Popen([sys.executable, os.path.join(HERE, 'mini_broker.py'), str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']); errs = []
        def page(name):
            c = b.new_context(viewport={'width': 667, 'height': 375}, has_touch=True, is_mobile=True); pg = c.new_page()
            pg.on('pageerror', lambda e: errs.append(f'{name}: {e}')); pg.goto(URL); pg.wait_for_selector('#go'); pg.evaluate(f"()=>{{ Save.d.name = '{name}'; Save.save(); document.querySelector('#go').click(); }}"); return pg
        host = page('방장'); host.evaluate("onlineHost()"); host.wait_for_selector('#lb-code', timeout=15000); code = host.evaluate("document.querySelector('#lb-code').textContent"); G = []
        for k in range(N): g = page(f'손님{k + 1}'); g.evaluate(f"onlineJoin('{code}')"); g.wait_for_selector('.lobby.guest', timeout=20000); G.append(g)
        print('들어온 사람', host.evaluate("document.querySelectorAll('#lb-list li').length"), flush=True)
        if N >= 9: x = page('늦은손님'); x.evaluate(f"onlineJoin('{code}')"); time.sleep(2.5); print('정원 초과 안내:', x.evaluate("document.body.innerText.includes('가득')"), flush=True); x.context.close()
        host.evaluate("document.querySelector('#lb-games [data-g=mole]').click()"); 
        if N < 9: host.evaluate("document.querySelector('[data-ai=\"+\"]').click()")
        time.sleep(.5); host.screenshot(path='/tmp/many_lobby.png'); host.evaluate("document.querySelector('#lb-start').click()"); time.sleep(1.5); [q.evaluate(BOT) for q in [host] + G]; t0 = time.time(); sizes = []
        while time.time() - t0 < float(os.environ.get('LIM', 400)):
            time.sleep(1); 
            if host.query_selector('.modal-wrap .places') or host.query_selector('#lb-games'): break
            v = host.evaluate("()=>CUR && CUR.makeView ? JSON.stringify(CUR.makeView(1)).length : 0"); sizes.append(v)
        time.sleep(1.5); host.screenshot(path='/tmp/many_host.png'); G[0].screenshot(path='/tmp/many_guest.png')
        ok = bool(host.query_selector('.modal-wrap .places')); acts = [g.evaluate("window.__acts || 0") for g in G]; ends = [bool(g.query_selector('.modal-wrap .places')) for g in G]
        print(json.dumps({'ended': ok, 'guests_ended': ends, 'sec': round(time.time() - t0), 'acts': acts, 'view_bytes': [min(sizes or [0]), max(sizes or [0])], 'errors': errs[:6]}, ensure_ascii=False)); b.close()
finally: br.terminate()
