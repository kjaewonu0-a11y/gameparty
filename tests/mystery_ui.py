"""협동 추리 화면 검사: 탭·단서 공개·조사·노트·핀·투표·결과를 실제로 눌러 보고 화면을 찍음
python3 tests/mystery_ui.py [사건id]  (사진은 shots/my_*.png — 사건 내용이 보이므로 사람에게 보내지 말 것)"""
import sys, time, json
from playwright.sync_api import sync_playwright
HTML = 'file:///home/claude/gp/dist/test.html'
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
CASE = sys.argv[1] if len(sys.argv) > 1 else 'palace'

def go(b, size, tag):
    w, h = size
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
    pg.on('console', lambda m: m.type in ('error', 'warning') and 'GL' not in m.text and errs.append(f'console: {m.text[:160]}'))
    pg.goto(HTML + '?turbo'); pg.wait_for_selector('#go')
    pg.tap('#go', force=True); pg.wait_for_selector('.home'); time.sleep(.2)
    pg.evaluate("()=>{ Save.d.coins = 50000; Save.save(); }")
    pg.tap('[data-go=free]', force=True); pg.wait_for_selector('.gtile[data-g=mystery]'); time.sleep(.2)
    pg.tap('.gtile[data-g=mystery]', force=True); pg.wait_for_selector('.modal-wrap .m-btns .btn'); time.sleep(.3)
    pg.screenshot(path=f'shots/my_{tag}_0setup.png')
    pg.tap(f'[data-myc={CASE}]', force=True)
    for s in pg.query_selector_all('.modal-wrap .seg[data-seg=n] button'):
        if s.inner_text().startswith('3명'): s.tap(force=True)
    pg.query_selector_all('.modal-wrap .m-btns .btn')[-1].tap(force=True)
    pg.wait_for_selector('.my', timeout=8000); time.sleep(.8)
    shots = []
    def shot(n): pg.screenshot(path=f'shots/my_{tag}_{n}.png'); shots.append(n)
    shot('1case')
    pg.tap('[data-ui="tab:clue"]', force=True); time.sleep(.3); shot('2clue')
    pg.tap('[data-ui="tab:note"]', force=True); time.sleep(.3)
    pg.tap('[data-ui="note:s0"]', force=True); time.sleep(.2); pg.tap('[data-ui="note:s1"]', force=True); time.sleep(.2); pg.tap('[data-ui="note:s1"]', force=True); time.sleep(.2)
    pg.tap('[data-ui="pin:m:2"]', force=True); time.sleep(.3); shot('3note')
    note = pg.evaluate("CUR.S.notes[0]"); pin = pg.evaluate("CUR.S.pins[0]")
    pg.tap('[data-ui="tab:mine"]', force=True); time.sleep(.3)
    # 내 차례가 올 때까지 기다림
    for _ in range(80):
        if pg.query_selector('#bar [data-act]'): break
        time.sleep(.25)
    first = pg.query_selector('.my-card.tap')
    if first: first.tap(force=True); time.sleep(.3)
    shot('4mine')
    share = pg.query_selector('#bar .btn.yellow[data-act]')
    shared0 = pg.evaluate("CUR.S.shared.length")
    if share: share.tap(force=True); time.sleep(.6)
    shared1 = pg.evaluate("CUR.S.shared.length")
    # 다음 내 차례: 조사
    for _ in range(120):
        if pg.query_selector('#bar .btn.green[data-act]'): break
        time.sleep(.25)
    dig = pg.query_selector('#bar .btn.green[data-act]'); hand0 = pg.evaluate("CUR.S.hands[0].length")
    if dig: dig.tap(force=True); time.sleep(.6)
    hand1 = pg.evaluate("CUR.S.hands[0].length")
    for _ in range(120):
        if pg.query_selector('#bar .btn.pink[data-act]'): break
        time.sleep(.25)
    acc = pg.query_selector('#bar .btn.pink[data-act]')
    if acc: acc.tap(force=True); time.sleep(.6)
    for _ in range(120):
        if pg.query_selector('.my-vote'): break
        time.sleep(.25)
    shot('5vote')
    ans = pg.evaluate(f"MY_CASES.find(c => c.id === '{CASE}').ans")
    for k, v in zip('smp', ans): pg.tap(f'[data-ui="vote:{k}:{v}"]', force=True); time.sleep(.15)
    btn = pg.query_selector('#bar .btn.yellow[data-act]')
    if btn: btn.tap(force=True)
    for _ in range(120):
        if pg.query_selector('.my-end'): break
        time.sleep(.25)
    time.sleep(1.5); shot('6end')
    done = pg.query_selector('#bar .btn.yellow[data-act]')
    if done: done.tap(force=True)
    for _ in range(120):
        if pg.query_selector('.modal-wrap .big-num'): break
        time.sleep(.25)
    shot('7result')
    for _ in range(3):
        if pg.query_selector('.modal-wrap'): pg.query_selector_all('.modal-wrap .m-btns .btn')[0].tap(force=True); time.sleep(.4)
    r = {'size': f'{w}x{h}', 'note': note, 'pin': pin, 'shared': [shared0, shared1], 'hand_dig': [hand0, hand1], 'stars': pg.evaluate("(Save.d.mystery||{})"), 'coins': pg.evaluate('Save.d.coins'), 'errors': errs[:5]}
    c.close(); return r

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    for size, tag in [((390, 844), 'p'), ((844, 390), 'l')]:
        print(json.dumps(go(b, size, tag), ensure_ascii=False), flush=True)
    b.close()
