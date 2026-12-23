"""v1.4 새 게임: 한 기기로 같이 하기(가리개·손패 비밀)와 보통 속도에서 나가기 검사
python3 tests/hot_exit14.py [hot|exit]"""
import time, json, sys
from playwright.sync_api import sync_playwright
mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    def page(q=''):
        c = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type in ('error', 'warning') and 'GL' not in m.text and errs.append(m.text[:160]))
        pg.goto('file:///home/claude/gp/dist/test.html' + q); pg.wait_for_selector('#go'); pg.tap('#go', force=True); pg.wait_for_selector('.home'); return c, pg, errs
    if mode in ('hot', 'all'):
        for gid, n in [('alkkagi', 2), ('liar', 3), ('isle', 3), ('mole', 4), ('bridge', 3)]:
            c, pg, errs = page('?turbo')
            pg.evaluate("""([g, n])=>{ window.__res = null; runMatch(g, Array.from({length: n}, (_, i) => ({name:'가나다라'[i], av:'1f600', kind:'local'})), {mode:'hot', akCnt: 5, lrDice: 3, isGoal: 8, mlR: 1}, {title:'t'}).then(r => window.__res = r || 'null'); }""", [gid, n])
            # 화면에 보이는 손패가 화면 주인 것인지, 가리개가 떠 있을 때 판이 가려져 있는지 계속 확인하며 진행
            pg.evaluate("""()=>{ window.__bad = []; window.__cur = 0; window.__t = setInterval(() => {
              if (!CUR || !CUR.S) return; const cu = document.querySelector('.modal-wrap:not(.out) .modal.curtain'); if (!cu && document.querySelector('.modal-wrap.out')) return; if (cu) { window.__cur++; if (!document.querySelector('#table').classList.contains('covered')) __bad.push('가리개 뒤 판이 보임'); [...cu.querySelectorAll('.m-btns .btn')].pop().click(); return; }
              const mw = document.querySelector('.modal-wrap'); if (mw) { const bs = [...mw.querySelectorAll('.m-btns .btn:not([disabled])')]; bs.length && bs[bs.length - 1].click(); return; }
              const V = CUR.lastView, S = CUR.S; if (V && S.claim && S.phase === 'doubt' && V.pos) { if (V.mine || V.roll) __bad.push('부른 뒤에도 눈이 보임'); const o = document.querySelector(`#bar [data-ui=${Math.random() < .3 ? 'dy' : 'dn'}]`); if (o) { if (!document.querySelector('#bar').textContent.includes(S.names[S.ask])) __bad.push('다른 사람에게 물음'); o.click(); return; } }
              if (!V || !V.prompt || !CUR.prompt) return; const pr = CUR.prompt;
              if (pr.seat != null && V.me !== pr.seat) __bad.push('차례와 화면 주인이 다름');
              if (S.res && V.res.join() !== S.res[V.me].join()) __bad.push('손 재료 다름'); if (Array.isArray(V.mine) && V.mine.join() !== S.dice[V.me].join()) __bad.push('주사위 다름'); if (S.hands && V.hand && V.role !== undefined && (V.role !== S.role[V.me] || V.hand.map(c => c.id).join() !== S.hands[V.me].map(c => c.id).join())) __bad.push('손패·역할 다름');
              const a = CUR.G.ai(S, V.me, pr, 2); if (a) CUR.ui.send(a); }, 25); }""")
            t = time.time()
            while time.time() - t < 45 and not pg.evaluate('window.__res'): time.sleep(.3)
            print(json.dumps({'hot': gid, 'done': bool(pg.evaluate('window.__res')), 'sec': round(time.time() - t, 1), '가리개': pg.evaluate('__cur'), 'bad': pg.evaluate('[...new Set(__bad)]'), 'errors': errs[:4]}, ensure_ascii=False), flush=True); c.close()
    if mode in ('exit', 'all'):
        for gid in ['alkkagi', 'liar', 'isle', 'mole', 'bridge']:
            for wait in (1.2, 4.5):
                c, pg, errs = page(); pg.tap('[data-go=free]', force=True); pg.wait_for_selector(f'.gtile[data-g={gid}]'); pg.evaluate(f"document.querySelector('.gtile[data-g={gid}]').click()")
                pg.wait_for_selector('.modal-wrap .m-btns .btn'); time.sleep(.3); pg.evaluate("[...document.querySelectorAll('.modal-wrap .m-btns .btn')].pop().click()"); pg.wait_for_selector('#table'); time.sleep(wait)
                pg.evaluate("onAndroidBack()"); time.sleep(.4); pg.evaluate("(()=>{const x=[...document.querySelectorAll('.modal-wrap .m-btns .btn')].find(e=>e.textContent.includes('나가'));x&&x.click();})()"); time.sleep(.9)
                print(json.dumps({'exit': gid, 'wait': wait, '목록': bool(pg.query_selector('.screen.list')), 'CUR': pg.evaluate('!!CUR'), 'errors': errs[:4]}, ensure_ascii=False), flush=True); c.close()
    b.close()
