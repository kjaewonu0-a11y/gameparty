"""헤드리스 크롬(Playwright, WebGL=SwiftShader)으로 앱 전체 자동 검사.
python3 tests/e2e.py [html]  — 기본: dist/test.html (검사용 코드 포함 빌드)"""
import sys, time, json, os
from playwright.sync_api import sync_playwright

HTML = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/gp/dist/test.html'
URL = 'file://' + HTML
SHOTS = '/home/claude/gp/shots'; os.makedirs(SHOTS, exist_ok=True)
SIZES = [(844, 390), (740, 360), (915, 412), (932, 430), (390, 844), (360, 740)]
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
errors, results = [], {}
IGNORE = ('GL Driver Message', 'GPU stall', 'Automatic fallback to software WebGL')

def watch(pg, tag):
    pg.on('pageerror', lambda e: errors.append(f'{tag} pageerror: {e}'))
    pg.on('console', lambda m: m.type in ('error', 'warning') and not any(k in m.text for k in IGNORE) and errors.append(f'{tag} console.{m.type}: {m.text}'))
def jc(pg, sel): pg.evaluate('s => document.querySelector(s).click()', sel)
def new(b, w, h, q='?turbo', tag=None):
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = c.new_page(); watch(pg, tag or f'{w}x{h}'); pg.goto(URL + q); pg.wait_for_selector('#go'); return c, pg
def start_free(pg, n=3, lv=1, name=None):
    if name: pg.evaluate(f"()=>{{ Save.d.name = {json.dumps(name)}; Save.save(); }}")
    jc(pg, '#go'); pg.wait_for_selector('.home')
    pg.evaluate(f"()=>{{ Save.d.coins = 5000; playFree('yacht', {{ n: {n}, lv: {lv}, stake: 100 }}); }}")
    pg.wait_for_selector('#yt-host canvas, #yt-host .d2-tray', timeout=10000)
BOT = """() => { clearInterval(window.__bot); window.__bot = setInterval(() => {
  const ysc = document.querySelector('.modal.ysc'); if (ysc) { const bs = ysc.querySelectorAll('.ysc-b'); bs.length && bs[Math.floor(Math.random() * bs.length)].click(); setTimeout(() => { const ok = ysc.querySelector('.ysc-ok'); ok && ok.click(); }, 20); return; }
  if (document.querySelector('.modal-wrap')) return;
  if (typeof Dice3D !== 'undefined' && Dice3D.testFlick && Math.random() < .3 && Dice3D.testFlick()) return;
  const els = [...document.querySelectorAll('#table [data-act], #bar [data-act], #table [data-ui], #bar [data-ui]')].filter(e => !e.disabled && e.dataset.ui !== 'motion');
  if (!els.length) return;
  els[Math.floor(Math.random() * els.length)].click();
}, 30); }"""
LAYOUT = """(s) => { const [L, R, B] = s; const W = innerWidth, H = innerHeight, out = [];
  for (const e of document.querySelectorAll('#app .btn, #app .topbar .ibtn, #app .coin, #app .yt-sheet, #app .yt-tray, #app .hint-line, #app .dxm, .modal')) {
    const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === 'hidden') continue;
    if (b.left < L - 1 || b.right > W - R + 1 || b.bottom > H - B + 1 || b.top < -1) out.push((e.className || e.tagName).split(' ').slice(0, 2).join('.') + ' ' + [b.left, b.top, b.right, b.bottom].map(Math.round).join(','));
  }
  const sh = document.querySelector('.yt-sheet'); let sheetScroll = 0; if (sh && innerWidth > innerHeight) sheetScroll = sh.scrollHeight - sh.clientHeight;
  const t = document.querySelector('#table'); return { out: out.slice(0, 5), n: out.length, tableOverflow: t ? t.scrollHeight - t.clientHeight : 0, sheetScroll }; }"""
FACES_OK = """() => { if (typeof CUR === 'undefined' || !CUR || !CUR.S || Dice3D.busy() || !CUR.S.rolled || Dice3D.pending(CUR.S.roll)) return null;
  const f = Dice3D.faces(), d = CUR.S.dice; return f.every((v, i) => v === 0 || v === d[i]); }"""

def play_to_end(pg, tag, layout_safe=(0, 0, 0), shots=True, maxsec=170):
    pg.evaluate(BOT); t0 = time.time(); bad = []; faces_bad = 0; faces_n = 0; shot = False
    while time.time() - t0 < maxsec:
        time.sleep(0.35)
        if pg.query_selector('.modal-wrap .places, .modal-wrap .big-num') or pg.evaluate('!!window.__res'): break
        r = pg.evaluate(LAYOUT, list(layout_safe))
        if r['n'] or r['tableOverflow'] > 4 or r['sheetScroll'] > 2: bad.append(r)
        f = pg.evaluate(FACES_OK)
        if f is not None: faces_n += 1; faces_bad += (f is False)
        if shots and not shot and time.time() - t0 > 2: pg.screenshot(path=f'{SHOTS}/{tag}_mid.png'); shot = True
    done = bool(pg.query_selector('.modal-wrap'))
    if shots: pg.screenshot(path=f'{SHOTS}/{tag}_end.png')
    pg.evaluate("()=>clearInterval(window.__bot)")
    return {'done': done, 'sec': round(time.time() - t0, 1), 'layout_bad': bad[:2], 'faces_checked': faces_n, 'faces_bad': faces_bad}

SEC = os.environ.get('SEC', 'play,notch,normal,motion,dxm,hot,no3d,back').split(',')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)

    # 1) 6가지 화면 크기에서 4인전 끝까지 (빠른 모드)
    if 'play' in SEC:
     try:
      for (w, h) in SIZES:
          c, pg = new(b, w, h)
          pg.screenshot(path=f'{SHOTS}/{w}x{h}_title.png')
          start_free(pg, n=3)
          results[f'play_{w}x{h}'] = play_to_end(pg, f'{w}x{h}')
          results[f'play_{w}x{h}']['mode'] = pg.evaluate('Dice3D.mode')
          c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 2) 노치 흉내 (가로: 좌우 59px, 아래 21px)
    if 'notch' in SEC:
     try:
      for (w, h, side, bot) in [(852, 393, 59, 21), (932, 430, 59, 21)]:
          c, pg = new(b, w, h)
          pg.add_style_tag(content=f"@media (min-aspect-ratio: 13/10) {{ #app {{ padding-left:{side}px !important; padding-right:{side}px !important; }} }} :root {{ --safe-b:{bot}px !important; }}")
          start_free(pg, n=3)
          r = play_to_end(pg, f'notch{w}', (side, side, bot), maxsec=150)
          results[f'notch_{w}x{h}'] = r
          c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 3) 일반 속도(turbo 아님): 실제 애니메이션 · 면 맞춤 · fps
    if 'normal' in SEC:
     try:
      c, pg = new(b, 844, 390, q='', tag='normal')
      start_free(pg, n=1)
      pg.evaluate("""()=>{ window.__fr = 0; const f = () => { window.__fr++; requestAnimationFrame(f); }; requestAnimationFrame(f); }""")
      rolls = []; fps = []
      for k in range(4):
          pg.wait_for_function("()=>CUR && CUR.prompt && CUR.prompt.seat===0 && CUR.S.left>0 && !Dice3D.busy()", timeout=30000); time.sleep(.8)
          n0 = pg.evaluate('CUR.S.rollN'); fr0 = pg.evaluate('window.__fr'); t0 = time.time()
          bx = pg.query_selector('#yt-host canvas').bounding_box(); fx, fy = bx['x'] + bx['width'] * .75, bx['y'] + bx['height'] * .75
          pg.mouse.move(fx, fy); pg.mouse.down(); time.sleep(.35)
          for i in range(6): pg.mouse.move(fx - i * 40, fy - i * 20); time.sleep(.008)
          pg.mouse.up()
          pg.wait_for_function("()=>!Dice3D.busy() && CUR.S.rolled && !Dice3D.pending(CUR.S.roll)", timeout=15000)
          dt = time.time() - t0; fps.append(round((pg.evaluate('window.__fr') - fr0) / dt))
          ok = pg.evaluate(FACES_OK); rolls.append({'faces_ok': ok, 'sec': round(dt, 2), 'n': pg.evaluate('CUR.S.rollN') - n0})
          if k == 0: pg.screenshot(path=f'{SHOTS}/normal_after_roll.png')
          # 기록해서 차례 넘기기 (AI 차례는 기다림)
          if pg.evaluate('CUR.S.left') == 2 and k % 2 == 0:
              jc(pg, '.dhit'); time.sleep(.5)
              results['normal_keep_moved'] = pg.evaluate("Dice3D.dice.filter(d=>d.st==='shelf').length")
          if k % 2 == 1:
              jc(pg, '#table tr.tap'); time.sleep(.3)
      results['normal_rolls'] = rolls; results['normal_fps'] = fps; results['sim_ms'] = pg.evaluate('Dice3D.simMs'); results['dpr_after'] = pg.evaluate('Dice3D.dpr')
      c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 4) 흔들기(devicemotion 이벤트 직접 넣기) · 끌어서 던지기
    if 'motion' in SEC:
     try:
      c, pg = new(b, 844, 390, q='?turbo', tag='motion')
      start_free(pg, n=1)
      pg.wait_for_function("()=>typeof CUR !== 'undefined' && CUR && CUR.prompt && CUR.prompt.seat===0 && !CUR.S.rolled", timeout=20000)
      n0 = pg.evaluate('CUR.S.rollN')
      pg.evaluate("""async ()=>{ const ev = (x,y,z) => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x, y, z }, accelerationIncludingGravity: { x: 0, y: 9.8, z: 0 }, interval: 16 }));
        for (let i = 0; i < 30; i++) { ev(i % 2 ? 22 : -20, 8, 4); await new Promise(r => setTimeout(r, 16)); }
        for (let i = 0; i < 40; i++) { ev(.2, .1, .1); await new Promise(r => setTimeout(r, 16)); } }""")
      time.sleep(2.2)
      results['shake_only_no_roll'] = pg.evaluate('CUR.S.rollN') - n0 == 0 and pg.evaluate('Dice3D.cupped()')
      pg.evaluate("""async ()=>{ const ev = (gx,gy,gz,ax=0) => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: ax, y: 0, z: 0 }, accelerationIncludingGravity: { x: gx, y: gy, z: gz }, interval: 16 }));
        for (let i = 0; i < 20; i++) { ev(0, 9.8, 0, i % 2 ? 20 : -20); await new Promise(r => setTimeout(r, 16)); }
        for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI / 2; ev(9.8 * Math.sin(a), 9.8 * Math.cos(a), 0); await new Promise(r => setTimeout(r, 16)); }
        for (let i = 0; i < 20; i++) { ev(9.8, 0, 0); await new Promise(r => setTimeout(r, 16)); } }""")
      time.sleep(.6)
      results['flip_rolled'] = pg.evaluate('CUR.S.rollN') - n0
      results['flip_dir'] = pg.evaluate('CUR.S.roll && CUR.S.roll.dir')
      # 끌어서 던지기
      pg.wait_for_function("()=>typeof CUR !== 'undefined' && CUR && CUR.prompt && CUR.S.left>0 && !Dice3D.busy()", timeout=20000)
      n1 = pg.evaluate('CUR.S.rollN')
      if pg.query_selector('#bar [data-ui=cup]'): jc(pg, '#bar [data-ui=cup]'); time.sleep(.7)  # 굴린 뒤는 보관 모드 → 던지기 모드로 바꿔야 끌어서 던짐
      box = pg.query_selector('#yt-host canvas').bounding_box()
      x, y = box['x'] + box['width'] * .82, box['y'] + box['height'] * .86
      pg.mouse.move(x, y); pg.mouse.down()
      for i in range(8): pg.mouse.move(x - i * 10, y - i * 5); time.sleep(.05)
      time.sleep(.3); pg.mouse.up(); time.sleep(.6)
      results['slow_release_no_roll'] = pg.evaluate('CUR.S.rollN') - n1 == 0 and pg.evaluate('Dice3D.cupped()')
      pg.mouse.move(x, y); pg.mouse.down(); time.sleep(.2)
      for i in range(8): pg.mouse.move(x - i * 40, y - i * 18); time.sleep(.008)
      pg.mouse.up(); time.sleep(.6)
      results['drag_rolled'] = pg.evaluate('CUR.S.rollN') - n1
      # 컵을 집었다가(판 주사위가 컵으로) 그냥 놓기 → 원래 눈 그대로 판에 돌아와야 함
      pg.wait_for_function("()=>typeof CUR !== 'undefined' && CUR && CUR.prompt && CUR.S.left>0 && CUR.S.rolled && !Dice3D.busy()", timeout=20000); time.sleep(.6)
      jc(pg, '#bar [data-ui=cup]'); time.sleep(.6)
      results['scoop_in_cup'] = pg.evaluate('Dice3D.cupInfo().inCup')
      results['uncup_button'] = pg.evaluate("()=>!!document.querySelector('#bar [data-ui=uncup]')")
      jc(pg, '#bar [data-ui=uncup]'); time.sleep(.9)
      results['unscoop_faces_ok'] = pg.evaluate(FACES_OK)
      results['unscoop_cup_hidden'] = not pg.evaluate('Dice3D.cupInfo().show')
      results['drag_dir'] = pg.evaluate('CUR.S.roll && CUR.S.roll.dir')
      c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 5) 기계 신(박진감): 혼자 모드에선 보이고, 함께하기에선 안 보임
    if 'dxm' in SEC:
     try:
      c, pg = new(b, 844, 390, tag='dxm')
      jc(pg, '#go'); pg.wait_for_selector('.home'); jc(pg, '[data-go=settings]'); pg.wait_for_selector('#nm')
      pg.fill('#nm', '박진감'); pg.dispatch_event('#nm', 'change'); time.sleep(.4)
      results['dxm_popup'] = pg.evaluate("()=>!!document.querySelector('.modal.dxm-reveal')")
      pg.screenshot(path=f'{SHOTS}/dxm_popup.png')
      pg.evaluate("()=>{ document.querySelectorAll('.modal-wrap').forEach(m=>m.remove()); UI._modal=null; Save.d.coins=5000; playFree('yacht', {n:1, lv:2, stake:100}); }")
      pg.wait_for_function("()=>typeof CUR !== 'undefined' && CUR && CUR.prompt && CUR.prompt.seat===0", timeout=20000); time.sleep(.3)
      results['dxm_free_box'] = pg.evaluate("()=>!!document.querySelector('#bar .dxm')")
      pg.evaluate('Dice3D.testFlick()'); time.sleep(.5)
      results['dxm_rec_shown'] = pg.evaluate("()=>!!document.querySelector('.dhit.rec, tr.dxrow, #bar .btn.hint')")
      pg.screenshot(path=f'{SHOTS}/dxm_free.png')
      pg.evaluate("()=>{ CUR.kill(); scrHome(); }")
      # 함께하기(핫시트)
      pg.evaluate("""()=>{ runMatch('yacht', [{name:'박진감', av:'1f60e', kind:'local'}, {name:'친구', av:'1f600', kind:'local'}], { mode: 'hot' }); }""")
      seen = False
      for i in range(30):
          time.sleep(.15)
          if pg.evaluate("()=>!!document.querySelector('.dxm, .dxm-pill')"): seen = True
          pg.evaluate("()=>Dice3D.testFlick()")
      results['dxm_hidden_in_hotseat'] = not seen
      pg.evaluate("()=>{ CUR && CUR.kill(); }")
      pg.fill('#nm', '') if pg.query_selector('#nm') else None
      pg.evaluate("()=>{ scrSettings(); }"); pg.fill('#nm', '플레이어'); pg.dispatch_event('#nm', 'change')
      results['dxm_off_after_rename'] = pg.evaluate('!dxmOn()')
      c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 6) 핫시트 2인 + AI 1명 끝까지
    if 'hot' in SEC:
     try:
      c, pg = new(b, 844, 390, tag='hot')
      jc(pg, '#go'); pg.wait_for_selector('.home')
      pg.evaluate("""()=>{ runMatch('yacht', [{name:'가', av:'1f60e', kind:'local'}, {name:'나', av:'1f600', kind:'local'}, {name:'AI', av:'1f916', kind:'ai', level:1}], { mode: 'hot' }).then(r => window.__res = r); }""")
      pg.wait_for_selector('#yt-host canvas')
      r = play_to_end(pg, 'hot', maxsec=90)
      time.sleep(.5); r['result'] = pg.evaluate('window.__res && window.__res.scores'); r['done'] = r['done'] or bool(r['result']); results['hotseat'] = r
      c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 7) WebGL 없음(?no3d) → 2D 대체 화면으로 끝까지
    if 'no3d' in SEC:
     try:
      c, pg = new(b, 844, 390, q='?turbo&no3d', tag='no3d')
      start_free(pg, n=1)
      r = play_to_end(pg, 'no3d', maxsec=60); r['mode'] = pg.evaluate('Dice3D.mode'); results['no3d'] = r
      c.close()

     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    # 8) 뒤로가기 흐름 · 백업 코드 왕복
    if 'back' in SEC:
     try:
      c, pg = new(b, 844, 390, tag='back')
      jc(pg, '#go'); pg.wait_for_selector('.home')
      pg.evaluate("()=>onAndroidBack()"); time.sleep(.3); results['back_home_exit_modal'] = pg.evaluate("()=>!!document.querySelector('.modal')")
      pg.evaluate("()=>onAndroidBack()"); time.sleep(.3); results['back_closes_modal'] = pg.evaluate("()=>!document.querySelector('.modal-wrap:not(.out)')")
      jc(pg, '[data-go=free]'); pg.wait_for_selector('.gtile')
      pg.evaluate("()=>onAndroidBack()"); time.sleep(.3); results['back_free_to_home'] = pg.evaluate("()=>!!document.querySelector('.screen.home')")
      pg.evaluate("()=>{ Save.d.coins = 5000; playFree('yacht', {n:1, lv:1, stake:100}); }"); pg.wait_for_selector('#table'); time.sleep(.3)
      pg.evaluate("()=>onAndroidBack()"); time.sleep(.3); results['back_game_confirm'] = pg.evaluate("()=>!!document.querySelector('.modal')")
      results['backup_roundtrip'] = pg.evaluate("()=>{ Save.d.coins = 4321; const c = Backup.make(); const d = Backup.read(c); return !!d && d.coins === 4321 && Backup.read(c.slice(0, -2) + 'zz') === null; }")
      # 첫 판 첫 굴림이 실행마다 다른지 (새 페이지 10번)
      firsts = set()
      for i in range(10):
          pg.goto(URL + '?turbo'); pg.wait_for_selector('#go')
          firsts.add(pg.evaluate("()=>{ const g = GAMES.yacht, S = g.setup([{name:'a',kind:'ai'}], {}); let f = ''; for (let j = 0; j < 3; j++) { S.rolled = false; S.left = 3; g.act(S, 0, { t: 'roll' }); f += S.dice.join(''); } return f; }"))
      results['fresh_page_first_rolls_distinct'] = len(firsts) == 10
      c.close()
     except Exception as ex: errors.append('SECTION FAIL: ' + repr(ex)[:300])
    b.close()

print(json.dumps(results, ensure_ascii=False, indent=1))
print('errors', len(errors), errors[:12])
