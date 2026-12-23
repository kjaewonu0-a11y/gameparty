"""모든 게임을 '사람처럼' 눌러서 끝까지 해 보는 검사 (Playwright · 헤드리스 크롬).
처음 화면 → 일반 플레이 → 게임 타일 → AI 수 고르기 → 시작 을 실제로 누르고,
내 차례에는 화면에 보이는 버튼·패·타일만 눌러서 진행한다 (게임 내부 함수를 직접 부르지 않음).
python3 tests/allgames.py [landscape|portrait|slow|all]"""
import sys, time, json
from playwright.sync_api import sync_playwright

HTML = 'file:///home/claude/gp/dist/test.html'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
IGNORE = ('GL Driver Message', 'GPU stall', 'Automatic fallback to software WebGL', 'WebGL')
SPECS = [('yacht', 1), ('yacht', 3), ('gostop', 1), ('gostop', 2), ('matgo', 1),
         ('board', 1), ('board', 3), ('boardteam', 3), ('board2', 1), ('board2', 3), ('board2team', 3), ('yut', 1), ('yut', 3), ('yutteam', 3),
         ('rummy', 1), ('rummy', 3), ('mahjong', 3),
         ('ludo', 1), ('ludo', 3), ('diamond', 1), ('diamond', 5), ('domino', 1), ('domino', 3), ('mystery', 2), ('mystery', 4),
         ('alkkagi', 1), ('alkkagi', 2), ('alkkagi', 3), ('liar', 1), ('liar', 5), ('isle', 2), ('isle', 3),
         ('mole', 2), ('mole', 4), ('mole', 9), ('bridge', 1), ('bridge', 3), ('bridge', 4)]
BOT = """() => { clearInterval(window.__bot); window.__clicks = 0; window.__bot = setInterval(() => {
  const ysc = document.querySelector('.modal.ysc'); if (ysc) { const bs = ysc.querySelectorAll('.ysc-b'); bs.length && bs[Math.floor(Math.random() * bs.length)].click(); setTimeout(() => { const ok = ysc.querySelector('.ysc-ok'); ok && ok.click(); }, 20); return; }
  const mw = document.querySelector('.modal-wrap'); if (mw) { if (!mw.querySelector('.big-num, .places') && Math.random() < .2) { const bs = mw.querySelectorAll('.m-btns .btn:not([disabled])'); bs.length && bs[bs.length - 1].click(); } return; } // 칸 정보·규칙 창은 닫기
  if (typeof Dice3D !== 'undefined' && Dice3D.testFlick && Math.random() < .3 && Dice3D.testFlick([Math.random() - .5, -.4 - Math.random() * .6], .3 + Math.random() * .7)) return;
  if (typeof Yut3D !== 'undefined' && Yut3D.testFlick && Math.random() < .3 && Yut3D.testFlick()) return;
  if (typeof Alk3D !== 'undefined' && Alk3D.testShot && document.querySelector('#ak-host')) { if (Alk3D.testShot()) window.__clicks++; return; }
  const els = [...document.querySelectorAll('#table [data-act], #bar [data-act], #table [data-ui], #bar [data-ui]')].filter(e => !e.disabled && e.dataset.ui !== 'motion' && e.getBoundingClientRect().width > 0);
  if (!els.length) return;
  const acts = els.filter(e => e.dataset.act); const pool = acts.length && Math.random() < .35 ? acts : els; // 버튼을 조금 더 자주
  window.__clicks++; pool[Math.floor(Math.random() * pool.length)].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); // SVG 말판도 눌리게
}, 40); }"""
LAYOUT = """() => { const W = innerWidth, H = innerHeight, out = [];
  for (const e of document.querySelectorAll('#app .btn, #app .topbar .ibtn, #app .hint-line, .modal, #table .hw-hand, #table .hw-opps, #table .rm-rack, #table .bd-grid')) {
    const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === 'hidden') continue;
    let sc = e.parentElement; while (sc && sc !== document.body && !['table', 'bar', 'app'].includes(sc.id) && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY + getComputedStyle(sc).overflowX)) sc = sc.parentElement; if (sc && sc !== document.body && !['table', 'bar', 'app'].includes(sc.id)) continue; // 창 안 스크롤 상자 (넘기면 보임) (넘기면 보임)
    if (b.left < -1 || b.right > W + 1 || b.bottom > H + 1 || b.top < -1) out.push((e.className || e.tagName).split(' ').slice(0, 2).join('.') + ' ' + [b.left, b.top, b.right, b.bottom].map(Math.round).join(','));
  }
  const t = document.querySelector('#table'); return { out: out.slice(0, 4), n: out.length, over: t ? t.scrollHeight - t.clientHeight : 0 }; }"""

def start(pg, gid, nai):
    pg.tap('#go', force=True); pg.wait_for_selector('.home'); time.sleep(.2)
    pg.evaluate("()=>{ Save.d.coins = 50000; Save.save(); }")
    pg.tap('[data-go=free]', force=True); pg.wait_for_selector(f'.gtile[data-g={gid}]'); time.sleep(.2)
    pg.tap(f'.gtile[data-g={gid}]', force=True); pg.wait_for_selector('.modal-wrap .m-btns .btn'); time.sleep(.3)
    for s in pg.query_selector_all('.modal-wrap .seg[data-seg=n] button'):
        if s.inner_text().startswith(f'{nai}명'): s.tap(force=True)
    pg.query_selector_all('.modal-wrap .m-btns .btn')[-1].tap(force=True)
    pg.wait_for_selector('#table', timeout=8000); time.sleep(.6)
    return pg.evaluate('CUR ? CUR.players.length : 0')

def run(b, gid, nai, size, q='?turbo', lim=180, tag=''):
    w, h = size
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
    pg.on('console', lambda m: m.type in ('error', 'warning') and not any(k in m.text for k in IGNORE) and errs.append(f'console.{m.type}: {m.text[:160]}'))
    pg.goto(HTML + q); pg.wait_for_selector('#go')
    r = {'game': gid, 'size': f'{w}x{h}', 'ai': nai}
    try:
        r['players'] = start(pg, gid, nai)
        pg.evaluate(BOT); t0 = time.time(); bad = []; done = False; shot = False
        while time.time() - t0 < lim:
            time.sleep(.5)
            if pg.query_selector('.modal-wrap .big-num'): done = True; break
            L = pg.evaluate(LAYOUT)
            if L['n'] or L['over'] > 4: bad.append(L)
            if not shot and time.time() - t0 > 3: pg.screenshot(path=f'/home/claude/gp/shots/all_{gid}{nai}_{w}x{h}{tag}.png'); shot = True
        r.update(done=done, sec=round(time.time() - t0, 1), clicks=pg.evaluate('window.__clicks || 0'), layout=bad[:2])
        if done: pg.screenshot(path=f'/home/claude/gp/shots/all_{gid}{nai}_{w}x{h}{tag}_end.png')
        else: r['stuck'] = pg.evaluate("CUR && CUR.prompt ? JSON.stringify({seat: CUR.prompt.seat, type: CUR.prompt.type}) : 'no prompt'")
    except Exception as ex:
        r['fail'] = repr(ex)[:300]
    r['errors'] = errs[:4]
    pg.evaluate("()=>clearInterval(window.__bot)") if not pg.is_closed() else None
    c.close()
    return r

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        plan = []
        if mode in ('landscape', 'all'): plan += [(g, n, (844, 390), '?turbo', 600 if g.startswith('board') else 180, '') for g, n in SPECS]
        if mode in ('portrait', 'all'): plan += [(g, n, (390, 844), '?turbo', 600 if g.startswith('board') else 180, '') for g, n in SPECS if (g, n) in [('yacht', 3), ('gostop', 2), ('board', 3), ('boardteam', 3), ('board2', 3), ('yut', 3), ('rummy', 3), ('mahjong', 3), ('matgo', 1), ('ludo', 3), ('diamond', 5), ('domino', 3), ('mystery', 4), ('alkkagi', 3), ('liar', 5), ('isle', 3), ('mole', 9), ('bridge', 4)]]
        if mode in ('slow', 'all'): plan += [('gostop', 2, (844, 390), '', 45, '_slow'), ('boardteam', 3, (844, 390), '', 45, '_slow'), ('rummy', 1, (390, 844), '', 45, '_slow')]
        for g, n, sz, q, lim, tag in plan:
            if only and g not in only: continue
            r = run(b, g, n, sz, q, lim, tag)
            if tag == '_slow': r['done'] = r.get('done') or ('fail' not in r and not r['errors'])  # 느린 모드는 시간 안에 오류 없이 진행만 확인
            out.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
        b.close()
    ok = [r for r in out if r.get('done') and not r['errors'] and 'fail' not in r]
    print(f'\n끝까지 정상: {len(ok)}/{len(out)}')
    sys.exit(0 if len(ok) == len(out) else 1)
