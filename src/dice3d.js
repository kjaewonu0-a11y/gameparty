'use strict';
/* =========================================================
   3D 주사위 모듈 (three.js + cannon-es, 둘 다 MIT)
   - 주사위는 반투명 컵 안에서 실제 물리로 굴러다님 (흔들면 또각또각)
   - 결과는 게임 쪽에서 crypto 난수로 먼저 정함 (roll.vals)
   - 던지는 순간 컵 속 주사위 상태 그대로 화면 밖에서 물리를 미리 끝까지 돌려
     각 주사위가 어느 면으로 서는지 알아낸 뒤, 주사위 그림(면 배치)을 돌려 목표 숫자로 맞추고
     기록해 둔 궤적을 재생한다. (자연스러운 물리 + 정해진 결과)
   - 흔들기(DeviceMotion) · 컵 끌어서 던지기 · 버튼 굴리기
   - 멈춰 있을 때는 그리지 않음
   ========================================================= */
const DIE_BASE = [3, 4, 1, 6, 2, 5]; // 면 순서(+X,-X,+Y,-Y,+Z,-Z)의 기본 눈 — 마주 보는 면의 합은 7
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]] };
/** 2D 주사위 그림 (점수판·안내·대체 화면용) */
function dieSvg(v, cls = '') {
  const p = PIPS[v] || [];
  return `<svg class="die2 ${cls}" viewBox="0 0 100 100" aria-label="${v}"><rect x="5" y="5" width="90" height="90" rx="20" fill="#fffaf0" stroke="#d9cfbf" stroke-width="4"/>${p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${v === 1 ? 14 : 10}" fill="${v === 1 ? '#e63946' : '#2b2d42'}"/>`).join('')}</svg>`;
}

/** 뻥 주사위(출렁다리): 5·6 자리에 "뻥"이 적힘 */
function bluffSvg(v, cls = '') { return v <= 4 ? dieSvg(v, cls) : `<svg class="die2 ${cls}" viewBox="0 0 100 100" aria-label="뻥"><rect x="5" y="5" width="90" height="90" rx="20" fill="#ffe3e6" stroke="#e63946" stroke-width="5"/><text x="50" y="69" text-anchor="middle" font-family="Jua, sans-serif" font-size="56" fill="#e63946">뻥</text></svg>`; }

const Dice3D = (() => {
  const T = window.G3, CN = T && T.CANNON;
  const HX = 3.9, HZ = 2.7;                        // 굴림판 바닥 반폭
  const SHELF_Z = -HZ - 1.2, SLOT_X = [-2.6, -1.3, 0, 1.3, 2.6];
  const CR = 1.78, CT = .24, CH = 2.55, CSEG = 16; // 컵 안쪽 반지름 · 벽 두께 · 높이 (넉넉해야 잘 섞임)
  const CUP_HOME = [2.0, .72], CUP_REST = .72, CUP_LIFT = 1.05;
  const GRAV = -38;
  const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const DROP = [[-.6, .62, -.6], [.6, .62, -.6], [-.6, .62, .6], [.6, .62, .6], [0, 1.72, 0]]; // 컵 안 놓을 자리 (축에 맞춰 놓으면 겹치지 않음)
  let ok = null, mode = '3d', N = 5, skin = '', noShelf = false, d2armed = false, warnT = 0; // 주사위 개수 · 보관 칸 없이 (보드게임은 2개)
  const ALL = () => Array.from({ length: N }, (_, i) => i);
  const shelfObjs = [];
  let wrap, canvas, hits, renderer, scene, camera, shadowTex;
  const dice = [];
  let ROT = null, CUBEQ = [];
  let anim = null, tweens = [], raf = 0;
  let ui = null, V = null, hooks = {}, lastRoll = null, turnKey = null, interactive = false, tapOK = false, recMask = null; // tapOK: 주사위를 눌러 보관/꺼내기 (5개 다 보관해도 꺼낼 수 있게)
  let myThrow = null, perm = null, gatherTimer = 0, pendingPlan = null, frozen = false, aiT = 0, aiTimer = 0;
  // 컵 (실시간 물리)
  let cw = null, cupB = null, cupG = null, cupMats = [], cupAlpha = 0, cupShow = false, cupHeld = false, scripted = 0;
  const cupPos = { x: CUP_HOME[0], z: CUP_HOME[1] }, jit = { x: 0, y: 0, z: 0, rx: 0, rz: 0 };
  let cupY = CUP_REST, lastF = 0, settleT = 0;

  /* ---------- 준비 ---------- */
  function canGL() {
    if (QS.has('no3d') || !T) return false;
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function faceTex(v, sk) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 128, 128);
    const grd = g.createRadialGradient(64, 64, 20, 64, 64, 92); grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(210,196,170,.55)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    if (sk === 'bluff' && v > 4) { g.fillStyle = '#ffe3e6'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e63946'; g.font = '78px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('뻥', 64, 70); }
    else for (const [x, y] of PIPS[v]) {
      const r = v === 1 ? 17 : 11.5, X = x * 1.28, Y = y * 1.28;
      g.fillStyle = v === 1 ? '#e63946' : '#26283b'; g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(X - r * .3, Y - r * .3, r * .35, 0, Math.PI * 2); g.fill();
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const skins = {}; // 주사위 겉모습마다 재질 한 벌 (처음 쓸 때 만듦)
  function setSkin(k) { skin = k; if (mode !== '3d' || !dice.length) return; const M = skins[k] || (skins[k] = DIE_BASE.map(v => new T.MeshStandardMaterial({ map: faceTex(v, k), roughness: .42, metalness: 0 }))); dice.forEach(d => { d.m.material = M; }); }
  function texCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
  function buildRot() {
    const qs = [], seen = new Set();
    const gens = [new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2)];
    const sig = q => AX.map(a => { const v = new T.Vector3(...a).applyQuaternion(q); return [v.x, v.y, v.z].map(Math.round).join(','); }).join('|');
    const queue = [new T.Quaternion()];
    while (queue.length) { const q = queue.shift(); const s = sig(q); if (seen.has(s)) continue; seen.add(s); qs.push(q); for (const g of gens) queue.push(g.clone().multiply(q)); }
    const axisOf = v => { let b = 0, bd = -2; AX.forEach((a, k) => { const d = v.x * a[0] + v.y * a[1] + v.z * a[2]; if (d > bd) { bd = d; b = k; } }); return b; };
    CUBEQ = qs; ROT = {}; for (let v = 1; v <= 6; v++) { ROT[v] = []; const n = new T.Vector3(...AX[DIE_BASE.indexOf(v)]); for (const q of qs) { const k = axisOf(n.clone().applyQuaternion(q)); if (!ROT[v][k]) ROT[v][k] = q; } }
  }
  /** 컵 물리 모양: 바닥 + 벽 조각 14개 (+ 흔들 때는 보이지 않는 뚜껑) */
  function cupBody(mat, lid) {
    const b = new CN.Body({ mass: 0, type: CN.Body.KINEMATIC, material: mat }); b.kind = 'dc';
    const R = CR + CT / 2, hw = (CR + CT) * Math.tan(Math.PI / CSEG) + .04;
    for (let i = 0; i < CSEG; i++) {
      const a = i / CSEG * Math.PI * 2, q = new CN.Quaternion(); q.setFromEuler(0, -a, 0);
      b.addShape(new CN.Box(new CN.Vec3(CT / 2, CH / 2 + .1, hw)), new CN.Vec3(Math.cos(a) * R, CH / 2, Math.sin(a) * R), q);
    }
    b.addShape(new CN.Box(new CN.Vec3(CR + CT, .2, CR + CT)), new CN.Vec3(0, -.2, 0));
    if (lid) b.addShape(new CN.Box(new CN.Vec3(CR + CT, .2, CR + CT)), new CN.Vec3(0, CH + .2, 0));
    return b;
  }
  function init() {
    if (ok !== null) return ok;
    ok = canGL(); mode = ok ? '3d' : '2d';
    wrap = el('div', 'd3-wrap'); wrap.dataset.live = '1'; hits = el('div', 'd3-hits');
    // 던지기 모드(컵에 담음)에서 보관한 주사위를 누르면: 컵을 내려놓고 보관 모드로 돌아간 뒤 꺼냄
    hits.addEventListener('click', e => {
      if (!e.target.closest || !e.target.closest('.dhit.kept') || !tapOK || !V || !V.rolled) return;
      if (mode === '2d') { if (d2armed) d2armed = false; return; }
      if (inCup().length || cupHeld) unscoop();
    }, true);
    if (!ok) { wrap.appendChild(el('div', 'd2-tray')); wrap.appendChild(hits); bindInput(wrap); return false; }
    canvas = el('canvas', 'd3-canvas'); wrap.appendChild(canvas); wrap.appendChild(hits);
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { console.warn('WebGL 실패 → 2D', e); ok = false; mode = '2d'; wrap.innerHTML = '<div class="d2-tray"></div>'; wrap.appendChild(hits); bindInput(wrap); return false; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new T.Scene(); camera = new T.PerspectiveCamera(36, 1, 0.5, 100);
    scene.add(new T.HemisphereLight(0xffffff, 0x5a6b80, 1.9));
    const dl = new T.DirectionalLight(0xffffff, 2.1); dl.position.set(-3, 10, 6); scene.add(dl);
    buildRot();
    // 나무 탁자 · 굴림판 (빨간 펠트 + 검은 테두리) · 보관 칸 — 카지노 다이스 트레이 느낌
    const table = texCanvas(512, 512, (g, w, h) => {
      g.fillStyle = '#e2b27a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const y = Math.random() * h, a = Math.random() * .1; g.strokeStyle = `rgba(${Math.random() < .6 ? '170,110,55' : '250,215,160'},${a})`; g.lineWidth = 1 + Math.random() * 5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3 + (Math.random() - .5) * 2); g.stroke(); }
      for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(120,70,30,${Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); }
    });
    table.wrapS = table.wrapT = 1000; table.repeat.set(3, 3);
    const tb = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshBasicMaterial({ map: table, color: 0xf2e6da })); // 조명 계산 없는 배경판 — 저사양 폰도 가볍게
    tb.rotation.x = -Math.PI / 2; tb.position.y = -.04; scene.add(tb);
    const felt = texCanvas(256, 256, (g, w, h) => { g.fillStyle = '#9b1b24'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3200; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,190,190' : '40,0,5'},${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
    felt.wrapS = felt.wrapT = 1000; felt.repeat.set(3, 2);
    const floor = new T.Mesh(new T.PlaneGeometry(HX * 2 + .2, HZ * 2 + .2), new T.MeshStandardMaterial({ map: felt, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const wood = new T.MeshStandardMaterial({ color: 0x24262a, roughness: .45, metalness: .15 }); // 검은 테두리 (변수 이름은 예전 그대로)
    const rim = (w, d, x, z, h = .55) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), wood); m.position.set(x, h / 2 - .02, z); scene.add(m); };
    const R = .32;
    rim(HX * 2 + R * 2 + .2, R, 0, HZ + .1 + R / 2); rim(HX * 2 + R * 2 + .2, R, 0, -HZ - .1 - R / 2);
    rim(R, HZ * 2 + .2, HX + .1 + R / 2, 0); rim(R, HZ * 2 + .2, -HX - .1 - R / 2, 0);
    const shelfTex = texCanvas(860, 150, (g, w, h) => { // 검은 판에 파인 보관 칸 5개
      g.fillStyle = '#1e2023'; g.fillRect(0, 0, w, h);
      SLOT_X.forEach(x => {
        const cx = (x + 4.3) / 8.6 * w, s = 116, r = 18, x0 = cx - s / 2, y0 = h / 2 - s / 2;
        g.beginPath(); g.roundRect ? g.roundRect(x0, y0, s, s, r) : g.rect(x0, y0, s, s);
        const gr = g.createLinearGradient(0, y0, 0, y0 + s); gr.addColorStop(0, '#0b0c0d'); gr.addColorStop(1, '#17191b'); g.fillStyle = gr; g.fill();
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 3; g.stroke();
      });
    });
    const shelf = new T.Mesh(new T.PlaneGeometry(8.6, 1.5), new T.MeshStandardMaterial({ map: shelfTex, roughness: .9 }));
    shelf.rotation.x = -Math.PI / 2; shelf.position.set(0, .01, SHELF_Z); scene.add(shelf); shelfObjs.push(shelf);
    const n0 = scene.children.length; rim(8.6 + R * 2, R, 0, SHELF_Z - .75 - R / 2, .4); rim(R, 1.5, 4.3 + R / 2, SHELF_Z, .4); rim(R, 1.5, -4.3 - R / 2, SHELF_Z, .4); shelfObjs.push(...scene.children.slice(n0));
    shadowTex = texCanvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(10,0,0,.75)'); r.addColorStop(.5, 'rgba(10,0,0,.5)'); r.addColorStop(1, 'rgba(10,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    // 주사위 5개 (그림 + 물리 몸체)
    const geo = new T.RoundedBoxGeometry(1, 1, 1, 3, .13);
    const mats = skins[''] = DIE_BASE.map(v => new T.MeshStandardMaterial({ map: faceTex(v), roughness: .42, metalness: 0 }));
    for (let i = 0; i < 5; i++) {
      const g = new T.Group(), m = new T.Mesh(geo, mats); g.add(m); g.visible = false; scene.add(g);
      const sh = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.visible = false; scene.add(sh);
      const rb = new CN.Body({ mass: 1, shape: new CN.Box(new CN.Vec3(.5, .5, .5)), linearDamping: .04, angularDamping: .05, sleepSpeedLimit: .18, sleepTimeLimit: .35 });
      rb.kind = 'dd';
      dice.push({ i, g, m, sh, rb, st: 'hidden', keep: false, tp: new T.Vector3(), tq: new T.Quaternion(), v: 1 });
    }
    // 컵: 검은 가죽 겉 + 빨간 펠트 안 + 바느질 줄 (위에서 보면 안의 주사위가 보임)
    cupG = new T.Group();
    const mk = (geom, opt, ro, y = 0, rotX = 0) => { const mat = new T.MeshStandardMaterial(Object.assign({ roughness: .6, metalness: 0 }, opt)); mat.baseOpacity = opt.opacity ?? 1; mat.transparent = true; cupMats.push(mat); const m = new T.Mesh(geom, mat); m.position.y = y; m.rotation.x = rotX; m.renderOrder = ro; cupG.add(m); return m; };
    const leather = texCanvas(256, 128, (g, w, h) => { g.fillStyle = '#2a211c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,235,210' : '0,0,0'},${Math.random() * .06})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
    const cfelt = texCanvas(128, 128, (g, w, h) => { g.fillStyle = '#8e1820'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,190,190' : '40,0,5'},${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
    const stitch = texCanvas(256, 8, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#d8434e'; for (let x = 0; x < w; x += 16) g.fillRect(x + 2, 1, 10, h - 2); });
    stitch.wrapS = 1000; stitch.repeat.set(10, 1);
    mk(new T.CylinderGeometry(CR, CR, CH, 40, 1, true), { map: cfelt, color: 0xffffff, roughness: 1, side: T.BackSide }, 2, CH / 2);
    mk(new T.CylinderGeometry(CR + CT, CR + CT * .7, CH, 40, 1, true), { map: leather, color: 0xffffff, roughness: .5, side: T.FrontSide }, 3, CH / 2);
    mk(new T.CircleGeometry(CR + .02, 40), { map: cfelt, color: 0xffffff, roughness: 1 }, 1, .005, -Math.PI / 2);
    mk(new T.CircleGeometry(CR + CT * .7, 40), { color: 0x1d1714 }, 1, -.01, Math.PI / 2);
    mk(new T.TorusGeometry(CR + CT / 2, CT / 2 + .02, 10, 48), { map: leather, color: 0xffffff, roughness: .45 }, 4, CH, Math.PI / 2);
    mk(new T.TorusGeometry(CR + CT * .98, .028, 6, 64), { map: stitch, color: 0xffffff, alphaTest: .5, roughness: .8 }, 4, CH - .32, Math.PI / 2);
    mk(new T.TorusGeometry(CR + CT * .74, .028, 6, 64), { map: stitch, color: 0xffffff, alphaTest: .5, roughness: .8 }, 4, .3, Math.PI / 2);
    cupG.visible = false; scene.add(cupG);
    // 컵 실시간 물리 세계
    cw = new CN.World({ gravity: new CN.Vec3(0, GRAV, 0) }); cw.allowSleep = true; cw.solver.iterations = 12;
    const mC = new CN.Material('c'), mD = new CN.Material('d');
    cw.addContactMaterial(new CN.ContactMaterial(mD, mC, { friction: .12, restitution: .38 }));
    cw.addContactMaterial(new CN.ContactMaterial(mD, mD, { friction: .15, restitution: .36 }));
    cupB = cupBody(mC, true); cw.addBody(cupB);
    dice.forEach(d => {
      d.rb.material = mD;
      d.rb.addEventListener('collide', e => {
        if (!cupShow || anim && anim.phase === 'throw') return;
        let v = 0; try { v = Math.abs(e.contact.getImpactVelocityAlongNormal()); } catch (x) { }
        if (v > .9) Sound.dice(e.body.kind === 'dc' ? 'dc' : 'dd', (v - .6) / 8);
      });
    });
    placeCup(); bindInput(canvas);
    if (window.ResizeObserver) new ResizeObserver(() => { fit(); }).observe(wrap); else window.addEventListener('resize', fit);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    return true;
  }

  /* ---------- 화면 맞추기 ---------- */
  let fitW = 0, fitH = 0;
  function fit() {
    if (!wrap) return; const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    if (mode === '3d') {
      if (w !== fitW || h !== fitH) {
        fitW = w; fitH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        const elv = 60 * Math.PI / 180, dv = new T.Vector3(0, Math.sin(elv), Math.cos(elv)), tgt = new T.Vector3(0, 0, noShelf ? 0 : -.62);
        const pts = []; for (const x of [-4.5, 4.5]) for (const z of [noShelf ? -HZ - .45 : -HZ - 2.05, HZ + .5]) for (const y of [0, .6]) pts.push(new T.Vector3(x, y, z));
        let lo = 4, hi = 80;
        for (let it = 0; it < 28; it++) {
          const d = (lo + hi) / 2; camera.position.copy(tgt).addScaledVector(dv, d); camera.lookAt(tgt); camera.updateMatrixWorld();
          const inside = pts.every(p => { const q = p.clone().project(camera); return Math.abs(q.x) <= .97 && Math.abs(q.y) <= .95; });
          if (inside) hi = d; else lo = d;
        }
        camera.position.copy(tgt).addScaledVector(dv, hi); camera.lookAt(tgt); camera.updateMatrixWorld();
        cam = { tgt, dv, base: hi, d: hi, want: hi, until: 0 };
      }
      draw();
    }
    layoutHits();
  }
  /* 카메라: 평소엔 판에 꽉 맞추고, 이번 굴림이 화면 밖(특히 위쪽)으로 튈 때만 그만큼 살짝 물러났다가 멈추면 돌아옴
     (궤적은 던지기 전에 다 계산돼 있으니 필요한 만큼을 미리 앎) */
  let cam = null;
  function camAt(d) { camera.position.copy(cam.tgt).addScaledVector(cam.dv, d); camera.lookAt(cam.tgt); camera.updateMatrixWorld(); }
  function camNeed(R) {
    if (!cam) return 0;
    const pts = [], n = R.frames.length, K = R.K || (R.frames[0].length / 7);
    for (let f = 0; f < n; f += 2) { const fr = R.frames[f]; for (let j = 0; j < K; j++) { const o = j * 7; pts.push(v3(fr[o], fr[o + 1] + .55, fr[o + 2]), v3(fr[o], fr[o + 1] - .5, fr[o + 2])); } }
    return camFor(pts);
  }
  function camFor(pts) {
    const ok = d => { camAt(d); return pts.every(p => { const q = p.clone().project(camera); return Math.abs(q.x) <= .96 && Math.abs(q.y) <= .94; }); };
    let need = cam.base;
    if (!ok(cam.base)) { let lo = cam.base, hi = cam.base * 2.2; if (ok(hi)) { for (let it = 0; it < 18; it++) { const d = (lo + hi) / 2; if (ok(d)) hi = d; else lo = d; } } need = hi; }
    camAt(cam.d);
    return need;
  }
  function camStep(now, dt) {
    if (!cam) return false;
    if (!anim && cupShow && (cupHeld || scripted > now) && now - (cam.chk || 0) > 120) { // 컵을 들고 있는 동안: 컵 속 주사위가 안 잘리게
      cam.chk = now; const pts = []; inCup().forEach(d => { const b = d.rb.position; pts.push(v3(b.x, b.y + .55, b.z), v3(b.x, b.y - .5, b.z)); });
      const nd = pts.length ? camFor(pts) : cam.base; if (nd > cam.base * 1.005) { cam.want = Math.max(nd, cam.want === cam.base ? 0 : cam.want * .98); cam.until = now + 500; }
    }
    if (cam.want !== cam.base && !anim && now > cam.until) cam.want = cam.base;
    const diff = cam.want - cam.d; if (Math.abs(diff) < .005) { if (diff) { cam.d = cam.want; camAt(cam.d); layoutHits(); } return false; }
    cam.d += diff * Math.min(1, dt * (diff > 0 ? 9 : 4)); camAt(cam.d); layoutHits(); return true;
  }

  /* ---------- 컵: 실시간 물리 ---------- */
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  function cupPose() {
    const q = new T.Quaternion().setFromEuler(new T.Euler(jit.rx, 0, jit.rz));
    return { p: v3(cupPos.x + jit.x, cupY + jit.y, cupPos.z + jit.z), q };
  }
  function placeCup() { // 물리 몸체와 그림을 지금 목표 자세로 바로 맞춤
    const P = cupPose(); cupB.position.set(P.p.x, P.p.y, P.p.z); cupB.quaternion.set(P.q.x, P.q.y, P.q.z, P.q.w);
    cupB.velocity.set(0, 0, 0); cupB.angularVelocity.set(0, 0, 0); cupG.position.copy(P.p); cupG.quaternion.copy(P.q);
  }
  function setCupAlpha(a) { cupAlpha = a; cupMats.forEach(m => { m.opacity = m.baseOpacity * a; }); cupG.visible = a > .01; }
  const toLocal = (wp) => { const q = new T.Quaternion(cupB.quaternion.x, cupB.quaternion.y, cupB.quaternion.z, cupB.quaternion.w).invert(); return v3(wp.x - cupB.position.x, wp.y - cupB.position.y, wp.z - cupB.position.z).applyQuaternion(q); };
  const toWorld = (lp) => { const q = new T.Quaternion(cupB.quaternion.x, cupB.quaternion.y, cupB.quaternion.z, cupB.quaternion.w); return lp.clone().applyQuaternion(q).add(v3(cupB.position.x, cupB.position.y, cupB.position.z)); };
  const inCup = () => dice.filter(d => d.st === 'cup');
  function addToCup(d, wp, wq) {
    const b = d.rb; b.position.set(wp.x, wp.y, wp.z); b.quaternion.set(wq.x, wq.y, wq.z, wq.w);
    b.velocity.set(0, -1, 0); b.angularVelocity.set((Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 4);
    if (!b.world) cw.addBody(b); b.wakeUp(); d.st = 'cup'; d.g.visible = true; settleT = performance.now();
  }
  function removeFromCup(d) { if (d.rb.world) cw.removeBody(d.rb); }
  /** 주사위를 컵 안으로 모으기 (판·보관 칸·숨김 → 컵) */
  function gather(list, ms = 240) {
    list = list.filter(d => d.st !== 'cup' && d.st !== 'gather');
    if (!list.length) return;
    showCup();
    const used = new Set(inCup().map(d => d.slot));
    list.forEach((d, k) => {
      let s = 0; while (used.has(s)) s++; used.add(s); d.slot = s;
      const lp = v3(...DROP[s % 5]); lp.x += (Math.random() - .5) * .12; lp.z += (Math.random() - .5) * .12;
      const q1 = CUBEQ[RNG.int(CUBEQ.length)].clone();
      if (TURBO || ms <= 0) { addToCup(d, toWorld(lp), q1); return; }
      const p0 = d.st === 'hidden' || !d.g.visible ? toWorld(lp).add(v3(0, 3.2, 0)) : d.g.position.clone(), q0 = d.g.quaternion.clone();
      d.st = 'gather'; d.g.visible = true; tweens = tweens.filter(t => t.d !== d);
      tween(ms + k * 45, s => { const p1 = toWorld(lp); d.g.position.lerpVectors(p0, p1, s); d.g.position.y += Math.sin(s * Math.PI) * 1.1; d.g.quaternion.copy(q0).slerp(q1, s); },
        () => { if (d.st === 'gather') addToCup(d, toWorld(lp), d.g.quaternion); }, d);
    });
    hits.innerHTML = '';
  }
  function showCup() { cupShow = true; if (cupAlpha < 1) { const a0 = cupAlpha; placeCup(); tween(180, s => setCupAlpha(a0 + (1 - a0) * s)); } kick(); }
  function hideCup(ms = 220) { cupShow = false; const a0 = cupAlpha; tween(ms, s => setCupAlpha(a0 * (1 - s)), () => setCupAlpha(0)); }
  let cupMoved = 0;
  /** 한 프레임: 컵 목표 자세로 움직이며 물리 진행. 움직이는 게 있으면 true */
  function stepCup(dt, now) {
    if ((!cupShow && !inCup().length) || frozen) return false;
    // 흔드는 중이 아니면 흔들림이 잦아들게
    const lifted = cupHeld || scripted > now;
    cupY += ((lifted ? CUP_LIFT : CUP_REST) - cupY) * Math.min(1, dt * 9);
    if (scripted > now) { const t = now / 1000; jit.x = Math.sin(t * 47) * .22; jit.z = Math.cos(t * 39) * .2; jit.y = Math.abs(Math.sin(t * 31)) * .28; jit.rx = Math.sin(t * 35) * .18; jit.rz = Math.cos(t * 43) * .18; if (!stepCup.lk || now - stepCup.lk > 70) { stepCup.lk = now; nudge(.55); } }
    else { const k = Math.pow(.0009, dt); jit.x *= k; jit.y *= k; jit.z *= k; jit.rx *= k; jit.rz *= k; }
    const P = cupPose(), sub = 3, h = Math.min(dt, 1 / 30) / sub;
    const p0 = v3(cupB.position.x, cupB.position.y, cupB.position.z), q0 = new T.Quaternion(cupB.quaternion.x, cupB.quaternion.y, cupB.quaternion.z, cupB.quaternion.w);
    const moved = p0.distanceTo(P.p) + q0.angleTo(P.q);
    if (moved > .002) { cupMoved = now; inCup().forEach(d => d.rb.wakeUp()); }
    for (let i = 1; i <= sub; i++) {
      const pn = p0.clone().lerp(P.p, i / sub), qn = q0.clone().slerp(P.q, i / sub);
      cupB.velocity.set((pn.x - cupB.position.x) / h, (pn.y - cupB.position.y) / h, (pn.z - cupB.position.z) / h);
      const dq = qn.clone().multiply(new T.Quaternion(cupB.quaternion.x, cupB.quaternion.y, cupB.quaternion.z, cupB.quaternion.w).invert()); if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; }
      const ang = 2 * Math.acos(clamp(dq.w, -1, 1)), s = Math.sqrt(1 - dq.w * dq.w) || 1;
      cupB.angularVelocity.set(dq.x / s * ang / h, dq.y / s * ang / h, dq.z / s * ang / h);
      cw.step(h);
      cupB.position.set(pn.x, pn.y, pn.z); cupB.quaternion.set(qn.x, qn.y, qn.z, qn.w);
    }
    cupB.velocity.set(0, 0, 0); cupB.angularVelocity.set(0, 0, 0);
    cupG.position.copy(P.p); cupG.quaternion.copy(P.q);
    // 컵 밖으로 새면 안쪽으로 되돌리기
    let awake = false;
    inCup().forEach(d => {
      const b = d.rb, lp = toLocal(b.position), r = Math.hypot(lp.x, lp.z); let fix = false;
      if (r > CR - .52) { lp.x *= (CR - .55) / r; lp.z *= (CR - .55) / r; fix = true; }
      if (lp.y < .48) { lp.y = .52; fix = true; } if (lp.y > CH - .3) { lp.y = CH - .5; fix = true; }
      if (fix) { const w = toWorld(lp); b.position.set(w.x, w.y, w.z); b.velocity.scale(.4, b.velocity); }
      d.g.position.set(b.position.x, b.position.y, b.position.z); d.g.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      if (b.sleepState !== CN.Body.SLEEPING) awake = true;
    });
    return awake || moved > .002 || lifted || Math.abs(cupY - (lifted ? CUP_LIFT : CUP_REST)) > .003 || now - cupMoved < 300;
  }
  /** 컵 속 주사위를 툭툭 쳐서 덜그럭거리게 */
  function nudge(s) {
    inCup().forEach(d => { if (Math.random() < .8) { const b = d.rb; b.wakeUp(); b.velocity.x += (Math.random() - .5) * 9 * s; b.velocity.y += (3 + Math.random() * 5) * s; b.velocity.z += (Math.random() - .5) * 9 * s; b.angularVelocity.x += (Math.random() - .5) * 20 * s; b.angularVelocity.y += (Math.random() - .5) * 10 * s; b.angularVelocity.z += (Math.random() - .5) * 20 * s; } });
  }

  /* ---------- 던지기: 컵 속 상태 그대로 끝까지 미리 계산 ---------- */
  function simulate(snap, roll, attempt) {
    const rnd = mulberry32((roll.seed >>> 0) ^ Math.imul(attempt + 1, 0x9E3779B9));
    const world = new CN.World({ gravity: new CN.Vec3(0, GRAV, 0) }); world.allowSleep = true; world.solver.iterations = 12;
    const mDie = new CN.Material('d'), mFloor = new CN.Material('f'), mWall = new CN.Material('w'), mCup = new CN.Material('c');
    world.addContactMaterial(new CN.ContactMaterial(mDie, mFloor, { friction: .32, restitution: .32 }));
    world.addContactMaterial(new CN.ContactMaterial(mDie, mWall, { friction: .05, restitution: .5 }));
    world.addContactMaterial(new CN.ContactMaterial(mDie, mDie, { friction: .18, restitution: .3 }));
    world.addContactMaterial(new CN.ContactMaterial(mDie, mCup, { friction: .08, restitution: .3 }));
    const floor = new CN.Body({ mass: 0, material: mFloor, shape: new CN.Plane() }); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); floor.kind = 'df'; world.addBody(floor);
    const wall = (x, z, hx, hz) => { const b = new CN.Body({ mass: 0, material: mWall, shape: new CN.Box(new CN.Vec3(hx, 6, hz)) }); b.position.set(x, 5, z); b.kind = 'dw'; world.addBody(b); };
    wall(HX + .5, 0, .5, HZ + 1); wall(-HX - .5, 0, .5, HZ + 1); wall(0, HZ + .5, HX + 1, .5); wall(0, -HZ - .5, HX + 1, .5);
    const ceil = new CN.Body({ mass: 0, material: mWall, shape: new CN.Plane() }); ceil.quaternion.setFromEuler(Math.PI / 2, 0, 0); ceil.position.set(0, 10, 0); ceil.kind = 'dw'; world.addBody(ceil);
    const cup = cupBody(mCup, false); world.addBody(cup);
    const c0 = snap.cup;
    cup.position.set(c0.p.x, c0.p.y, c0.p.z); cup.quaternion.set(c0.q.x, c0.q.y, c0.q.z, c0.q.w);
    // 던지는 방향 (판 가운데 쪽으로 너무 벗어나면 보정) + 다시 시도할 때마다 조금씩 비틀기
    let dx = roll.dir ? roll.dir[0] : -.86, dz = roll.dir ? roll.dir[1] : -.5;
    const toC = [-c0.p.x, -c0.p.z], tl = Math.hypot(...toC) || 1;
    let dl = Math.hypot(dx, dz); if (dl < .2) { dx = toC[0] / tl; dz = toC[1] / tl; dl = 1; } dx /= dl; dz /= dl;
    if (dx * toC[0] / tl + dz * toC[1] / tl < 0) { dx = dx * .35 + toC[0] / tl * .65; dz = dz * .35 + toC[1] / tl * .65; const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
    if (attempt) { const a = (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * .16, c = Math.cos(a), s = Math.sin(a); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; }
    const pow = clamp(roll.pow ?? .6, .2, 1) * (1 + attempt * .05);
    const axis = v3(dz, 0, -dx).normalize(), q0 = new T.Quaternion(c0.q.x, c0.q.y, c0.q.z, c0.q.w), p0 = v3(c0.p.x, c0.p.y, c0.p.z);
    const center = v3(0, CH / 2, 0).applyQuaternion(q0).add(p0);
    const cupAt = t => { // 컵 기울이기 대본
      const TT = .27, e = t < TT ? (t / TT) * (t / TT) : 1;
      const ang = 2.2 * e + Math.max(0, t - TT) * 2.2, lift = .25 * Math.min(1, t / TT) + Math.max(0, t - TT) * 3.2, shift = .4 * Math.min(1, t / TT);
      const qr = new T.Quaternion().setFromAxisAngle(axis, ang);
      const p = p0.clone().sub(center).applyQuaternion(qr).add(center).add(v3(dx * shift, lift, dz * shift));
      return { p, q: qr.multiply(q0.clone()) };
    };
    const bodies = snap.dice.map(s => {
      const b = new CN.Body({ mass: 1, material: mDie, shape: new CN.Box(new CN.Vec3(.5, .5, .5)), linearDamping: .06, angularDamping: .1, sleepSpeedLimit: .22, sleepTimeLimit: .22 });
      b.position.set(s.p.x, s.p.y, s.p.z); b.quaternion.set(s.q.x, s.q.y, s.q.z, s.q.w);
      b.velocity.set(s.v.x * .5, s.v.y * .5, s.v.z * .5); b.angularVelocity.set(s.w.x * .5, s.w.y * .5, s.w.z * .5); b.kind = 'dd';
      world.addBody(b); return b;
    });
    const K = bodies.length, MAXF = 420, CUP_END = 34, frames = [], cupFr = [], hitsL = [];
    let f = 0;
    bodies.forEach(b => b.addEventListener('collide', e => { try { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.2) hitsL.push([f, Math.min(1, (v - .8) / 12), e.body.kind || 'dd']); } catch (x) { } }));
    for (; f < MAXF; f++) {
      if (f < CUP_END) {
        const A = cupAt((f + 1) / 60), qc = new T.Quaternion(cup.quaternion.x, cup.quaternion.y, cup.quaternion.z, cup.quaternion.w);
        cup.velocity.set((A.p.x - cup.position.x) * 60, (A.p.y - cup.position.y) * 60, (A.p.z - cup.position.z) * 60);
        const dq = A.q.clone().multiply(qc.invert()); if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; } const ang = 2 * Math.acos(clamp(dq.w, -1, 1)), s = Math.sqrt(1 - dq.w * dq.w) || 1;
        cup.angularVelocity.set(dq.x / s * ang * 60, dq.y / s * ang * 60, dq.z / s * ang * 60);
      } else if (f === CUP_END) world.removeBody(cup);
      if (f === 12) bodies.forEach(b => { const k = (5.2 + 6.5 * pow) * (.8 + rnd() * .4), side = (rnd() - .5) * 3.2; b.velocity.x += dx * k - dz * side; b.velocity.z += dz * k + dx * side; b.velocity.y += .3 + rnd() * .8; b.angularVelocity.x += (rnd() - .5) * 16; b.angularVelocity.y += (rnd() - .5) * 10; b.angularVelocity.z += (rnd() - .5) * 16; b.wakeUp(); });
      world.step(1 / 60);
      if (f < CUP_END) { const A = cupAt((f + 1) / 60); cup.position.set(A.p.x, A.p.y, A.p.z); cup.quaternion.set(A.q.x, A.q.y, A.q.z, A.q.w); cupFr.push([A.p.x, A.p.y, A.p.z, A.q.x, A.q.y, A.q.z, A.q.w]); }
      const fr = new Float32Array(K * 7);
      bodies.forEach((b, j) => { fr.set([b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], j * 7); });
      frames.push(fr);
      if (f > 40 && bodies.every(b => b.sleepState === CN.Body.SLEEPING)) break;
    }
    const ends = bodies.map(b => {
      const q = new T.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      let k = 0, best = -2; AX.forEach((a, i) => { const w = new T.Vector3(...a).applyQuaternion(q); if (w.y > best) { best = w.y; k = i; } });
      return { k, align: best, p: v3(b.position.x, b.position.y, b.position.z), q };
    });
    const good = ends.every(e => e.align > .965 && e.p.y > .42 && e.p.y < .62 && Math.abs(e.p.x) < HX - .35 && Math.abs(e.p.z) < HZ - .35) && f < MAXF;
    return { frames, cupFr, ends, hits: hitsL, good, K, dir: [dx, dz] };
  }
  function plan(snap, roll) {
    let r = null;
    for (let a = 0; a < 14; a++) { r = simulate(snap, roll, a); if (r.good) break; }
    // 마지막 몇 프레임을 완전히 평평한 자세로 부드럽게 맞춤
    const n = r.frames.length, B = Math.min(14, n - 1), up = v3(0, 1, 0);
    r.ends.forEach((e, j) => {
      const w = new T.Vector3(...AX[e.k]).applyQuaternion(e.q), fix = new T.Quaternion().setFromUnitVectors(w, up);
      const qf = fix.multiply(e.q); e.qf = qf; e.pf = v3(e.p.x, .5, e.p.z);
      for (let t = n - B; t < n; t++) {
        const a = (t - (n - B) + 1) / B, s = a * a * (3 - 2 * a), fr = r.frames[t], o = j * 7;
        const q = new T.Quaternion(fr[o + 3], fr[o + 4], fr[o + 5], fr[o + 6]).slerp(qf, s);
        fr[o + 1] = fr[o + 1] + (.5 - fr[o + 1]) * s; fr.set([q.x, q.y, q.z, q.w], o + 3);
      }
    });
    return r;
  }

  /* ---------- 그리기 루프 ---------- */
  const tmpQ = T ? new T.Quaternion() : null, tmpQ2 = T ? new T.Quaternion() : null;
  function kick() { if (mode === '3d' && !raf) raf = requestAnimationFrame(loop); }
  function placeShadow(d) {
    const vis = d.g.visible && d.st !== 'cup' && d.st !== 'gather';
    d.sh.visible = vis; if (!vis) return;
    const y = d.g.position.y; d.sh.position.set(d.g.position.x + .1, .015, d.g.position.z + .12); const s = 1 + Math.max(0, y - .5) * .25; d.sh.scale.set(s, s, s); d.sh.material.opacity = clamp(1 - (y - .5) / 4, .15, 1);
  }
  function draw() { if (mode !== '3d' || !renderer) return; dice.forEach(placeShadow); renderer.render(scene, camera); }
  let lastT = 0, slow = 0, dpr = 2;
  function adapt(now) { // 프레임이 느리면 해상도를 낮춤 (devicePixelRatio 최대 2 → 1.5 → 1)
    const dt = lastT ? now - lastT : 16; lastT = now;
    if (dt > 45 && dt < 400) slow++; else if (dt < 30) slow = Math.max(0, slow - 1);
    if (slow > 14 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 0; renderer.setPixelRatio(Math.min(dpr, window.devicePixelRatio || 1)); fitW = 0; fit(); }
  }
  function loop(now) {
    raf = 0; if (document.hidden) { lastT = 0; lastF = 0; return; }
    const dt = lastF ? Math.min(.05, (now - lastF) / 1000) : 1 / 60; lastF = now;
    let active = false;
    if (anim || cupHeld || scripted > now) { active = true; adapt(now); } else lastT = 0;
    if (anim) stepAnim(now);
    if (tweens.length) {
      active = true;
      tweens = tweens.filter(tw => {
        const a = clamp((now - tw.t0) / tw.ms, 0, 1), s = a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2;
        tw.fn(s, a); if (a >= 1) { tw.done && tw.done(); return false; } return true;
      });
      if (!tweens.length) layoutHits();
    }
    if (!(anim && anim.phase === 'throw') && stepCup(dt, now)) active = true;
    if (camStep(now, dt)) active = true;
    draw();
    if (active || (cam && cam.d !== cam.base)) kick(); else lastF = 0;
  }
  function tween(ms, fn, done, d) { tweens.push({ t0: performance.now(), ms: TURBO ? 1 : ms, fn, done, d }); kick(); }

  /* ---------- 던지기 흐름: (모으기) → (자동이면 흔들기) → 미리 계산 → 재생 ---------- */
  function startThrow(roll, auto) {
    if (hooks.onThrow) { try { hooks.onThrow(roll); } catch (e) { console.error(e); } }
    if (anim) { if (anim.phase === 'throw') { anim.t0 = -1e9; stepAnim(performance.now()); } else anim = null; }
    clearTimeout(gatherTimer);
    const idxs = roll.which.slice();
    dice.forEach(d => { if (!idxs.includes(d.i) && (d.st === 'cup' || d.st === 'gather')) { removeFromCup(d); d.st = 'tray'; moveDie(d, true, 1); } });
    const own = pendingPlan && pendingPlan.tok === roll.tok;
    if (own) auto = false;
    const need = own ? [] : idxs.map(i => dice[i]).filter(d => d.st !== 'cup' && d.st !== 'gather');
    gather(need, auto ? 220 : 120);
    idxs.forEach(i => { dice[i].keep = false; });
    const now = performance.now(), wait = TURBO ? 0 : (need.length ? 300 : 0);
    anim = { phase: 'prep', roll, idxs, until: now + wait + (auto && !TURBO ? 560 : 0), t0: now };
    if (auto && !TURBO) scripted = anim.until;
    if (TURBO) { tweens.forEach(t => { t.fn(1, 1); t.done && t.done(); }); tweens = []; launch(); anim.t0 -= anim.total + 10; stepAnim(performance.now()); return; }
    kick();
  }
  /** 지금 컵 속 상태 그대로 (컵과 주사위의 위치·회전·속도) */
  function snapshot(idxs) {
    tweens = tweens.filter(t => { if (t.d && idxs.includes(t.d.i)) { t.fn(1, 1); t.done && t.done(); return false; } return true; });
    idxs.forEach(i => { if (dice[i].st !== 'cup') { const d = dice[i]; addToCup(d, toWorld(v3(...DROP[i])), CUBEQ[RNG.int(24)]); } });
    // 흔들림 때문에 컵이 판 밖으로 조금 나가 있으면 컵과 주사위를 같이 안쪽으로 옮겨서 시작
    const sx = clamp(cupB.position.x, -CXM, CXM) - cupB.position.x, sz = clamp(cupB.position.z, -CZM, CZM) - cupB.position.z;
    if (sx || sz) { cupB.position.x += sx; cupB.position.z += sz; idxs.forEach(i => { const b = dice[i].rb; b.position.x += sx; b.position.z += sz; }); }
    return { cup: { p: v3(cupB.position.x, cupB.position.y, cupB.position.z), q: new T.Quaternion(cupB.quaternion.x, cupB.quaternion.y, cupB.quaternion.z, cupB.quaternion.w) }, dice: idxs.map(i => { const b = dice[i].rb; return { p: { ...b.position }, q: { x: b.quaternion.x, y: b.quaternion.y, z: b.quaternion.z, w: b.quaternion.w }, v: { ...b.velocity }, w: { ...b.angularVelocity } }; }) };
  }
  /** 손을 놓은 바로 그 순간의 컵 속 상태로 물리를 끝까지 돌려 나온 눈이 결과 (미리 정하지 않음) */
  function physThrow(idxs, dir, pow, o) {
    const how = { seed: RNG.u32(), dir, pow, o };
    const ts = performance.now(); const R = plan(snapshot(idxs), how); /*<test>*/ Dice3D.simMs = (Dice3D.simMs || []).concat(+(performance.now() - ts).toFixed(1)); /*</test>*/
    const vals = (V ? V.dice.slice() : [1, 1, 1, 1, 1]);
    idxs.forEach((i, j) => { vals[i] = DIE_BASE[R.ends[j].k]; });
    frozen = true; // 결과를 보낼 때까지 컵 속 상태를 그대로 둠
    pendingPlan = { tok: RNG.u32().toString(36), R, idxs: idxs.slice(), vals };
    return pendingPlan;
  }
  function launch() {
    const A = anim, now = performance.now(), P = pendingPlan && pendingPlan.tok === A.roll.tok ? pendingPlan : null;
    pendingPlan = null; frozen = false;
    let R;
    if (P) { R = P.R; A.idxs.forEach(i => { const d = dice[i]; d.v = A.roll.vals[i]; removeFromCup(d); d.m.quaternion.identity(); d.st = 'fly'; d.g.visible = true; }); }
    else { // 다른 기기(온라인)·대체 경로에서 정해진 눈: 같은 물리로 굴리고 그림만 그 눈에 맞춤
      const ts = performance.now(); R = plan(snapshot(A.idxs), A.roll); /*<test>*/ Dice3D.simMs = (Dice3D.simMs || []).concat(+(performance.now() - ts).toFixed(1)); /*</test>*/
      A.idxs.forEach((i, j) => { const d = dice[i], v = A.roll.vals[i]; d.v = v; removeFromCup(d); d.m.quaternion.copy(ROT[v][R.ends[j].k]); d.st = 'fly'; d.g.visible = true; });
    }
    cupHeld = false; scripted = 0;
    A.phase = 'throw'; A.R = R; A.t0 = now; A.fps = 60 * (Save.d.speed === 2 ? 1.3 : 1); A.hi = 0;
    if (cam && !TURBO) { const nd = camNeed(R); if (nd > cam.base * 1.005) cam.want = nd; }
    A.total = R.frames.length / A.fps * 1000 + 120;
    Sound.play('throw');
  }
  function stepAnim(now) {
    const A = anim;
    if (A.phase === 'prep') { if (now >= A.until && !tweens.some(t => t.d && A.idxs.includes(t.d.i))) launch(); else return; }
    const R = A.R, ft = Math.max(0, (now - A.t0) / 1000 * A.fps), n = R.frames.length;
    const f0 = Math.min(n - 1, Math.floor(ft)), f1 = Math.min(n - 1, f0 + 1), a = clamp(ft - f0, 0, 1);
    // 컵: 기록대로 기울였다가 위로 빠지며 사라짐
    const cf = R.cupFr, ci = Math.min(cf.length - 1, f0), c = cf[ci];
    if (c) {
      const extra = Math.max(0, ft - (cf.length - 1));
      cupG.position.set(c[0], c[1] + extra * .2, c[2]); cupG.quaternion.set(c[3], c[4], c[5], c[6]);
      setCupAlpha(clamp(1 - (ft - 16) / 22, 0, 1));
    }
    A.idxs.forEach((i, j) => {
      const d = dice[i], o = j * 7, F0 = R.frames[f0], F1 = R.frames[f1];
      d.g.position.set(F0[o] + (F1[o] - F0[o]) * a, F0[o + 1] + (F1[o + 1] - F0[o + 1]) * a, F0[o + 2] + (F1[o + 2] - F0[o + 2]) * a);
      tmpQ.set(F0[o + 3], F0[o + 4], F0[o + 5], F0[o + 6]); tmpQ2.set(F1[o + 3], F1[o + 4], F1[o + 5], F1[o + 6]); d.g.quaternion.copy(tmpQ.slerp(tmpQ2, a));
    });
    while (A.hi < R.hits.length && R.hits[A.hi][0] <= f0) { const h = R.hits[A.hi++]; Sound.dice(h[2] === 'dc' ? 'dc' : h[2], h[1]); }
    if (ft >= n - 1 && !A.done) finishThrow();
  }
  function finishThrow() {
    const A = anim; A.done = true; anim = null;
    if (cam) cam.until = performance.now() + 650;
    cupShow = false; setCupAlpha(0); cupHeld = false; scripted = 0;
    coolUntil = performance.now() + 650; calmDown(); // 다 멈추고 점수가 보인 뒤 잠깐은 다시 못 던짐
    cupPos.x = CUP_HOME[0]; cupPos.z = CUP_HOME[1]; cupY = CUP_REST; Object.keys(jit).forEach(k => jit[k] = 0); placeCup();
    A.idxs.forEach((i, j) => { const d = dice[i], e = A.R.ends[j]; d.g.position.copy(e.pf); d.g.quaternion.copy(e.qf); d.tp.copy(e.pf); d.tq.copy(e.qf); d.st = 'tray'; });
    draw();
    if (hooks.onSettle) { try { hooks.onSettle(A.roll); } catch (e) { console.error(e); } }
    if (ui) setTimeout(() => ui.rerender(), 0);
  }

  /* ---------- 보관 칸 ---------- */
  function shelfQuat(d) {
    const q = d.g.quaternion.clone();
    let ang = 0; for (const a of AX) { const w = new T.Vector3(...a).applyQuaternion(q); if (Math.abs(w.y) < .5) { ang = Math.atan2(w.z, w.x); break; } }
    const snap = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
    return new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ang - snap).multiply(q);
  }
  /** 지금 눈(d.v)이 위로 오는 자세 (컵에서 다시 꺼낼 때) */
  function faceUpQuat(d) {
    const n = new T.Vector3(...AX[DIE_BASE.indexOf(d.v)]).applyQuaternion(d.m.quaternion);
    return new T.Quaternion().setFromAxisAngle(v3(0, 1, 0), Math.random() * 6.28).multiply(new T.Quaternion().setFromUnitVectors(n, v3(0, 1, 0)));
  }
  function freeSpot(d) {
    const taken = dice.filter(o => o !== d && (o.st === 'tray' || o.st === 'fly') && o.g.visible).map(o => o.tp);
    const free = p => taken.every(t => Math.hypot(t.x - p.x, t.z - p.z) > 1.25);
    if (free(d.tp)) return d.tp.clone();
    let best = null, bd = 1e9;
    for (let x = -HX + .7; x <= HX - .7; x += .6) for (let z = -HZ + .7; z <= HZ - .7; z += .6) { const p = new T.Vector3(x, .5, z); if (!free(p)) continue; const dd = Math.hypot(p.x - d.tp.x, p.z - d.tp.z); if (dd < bd) { bd = dd; best = p; } }
    return best || d.tp.clone();
  }
  function moveDie(d, toShelf, ms = 260) {
    const p0 = d.g.position.clone(), q0 = d.g.quaternion.clone();
    const p1 = toShelf ? new T.Vector3(SLOT_X[d.i], .5, SHELF_Z) : d.tp.clone(), q1 = toShelf ? shelfQuat(d) : d.tq.clone();
    d.st = toShelf ? 'shelf' : 'tray'; d.g.visible = true;
    if (!toShelf) { const f = freeSpot(d); p1.copy(f); d.tp.copy(f); }
    tweens = tweens.filter(t => t.d !== d);
    tween(ms, s => { d.g.position.lerpVectors(p0, p1, s); d.g.position.y += Math.sin(s * Math.PI) * 1.3; d.g.quaternion.copy(q0).slerp(q1, s); }, null, d);
  }
  /** 컵에 담았다가 던지지 않고 그만둠 → 원래 눈이 보이게 판에 다시 놓기 */
  function unscoop() {
    cupHeld = false;
    inCup().forEach(d => { removeFromCup(d); d.st = 'tray'; d.tq.copy(faceUpQuat(d)); moveDie(d, false, 240); });
    dice.forEach(d => { if (d.st === 'gather') { d.st = 'tray'; d.tq.copy(faceUpQuat(d)); moveDie(d, false, 200); } });
    hideCup(); cupPos.x = CUP_HOME[0]; cupPos.z = CUP_HOME[1]; kick(); if (ui) setTimeout(() => ui.rerender(), 0);
  }

  /* ---------- 눌러서 고르기 (투명 버튼을 주사위 위에 겹침) ---------- */
  function layoutHits() {
    if (!hits) return;
    if (mode === '2d') { draw2d(); return; }
    let h = '';
    if (tapOK && V && V.rolled && !anim && !tweens.length && !cupHeld) {
      const r = wrap.getBoundingClientRect(); if (!r.width) return;
      dice.forEach(d => {
        if (!d.g.visible || (d.st !== 'tray' && d.st !== 'shelf')) return;
        const c = d.g.position.clone().project(camera), e = d.g.position.clone().add(new T.Vector3(.5, 0, 0)).project(camera);
        const x = (c.x + 1) / 2 * r.width, y = (1 - c.y) / 2 * r.height, px = Math.abs(e.x - c.x) / 2 * r.width * 2, sz = Math.max(44, px * 1.6);
        h += `<button class="dhit${d.keep ? ' kept' : ''}${recMask && recMask[d.i] !== d.keep ? ' rec' : ''}" data-act='{"t":"keep","i":${d.i}}' aria-label="주사위 ${d.v} ${d.keep ? '되돌리기' : '보관'}" style="left:${(x - sz / 2).toFixed(1)}px;top:${(y - sz / 2).toFixed(1)}px;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px"></button>`;
      });
    }
    hits.innerHTML = h;
  }

  /* ---------- 2D 대체 화면 (WebGL이 없을 때) ---------- */
  let d2roll = null, d2t = 0;
  function draw2d() {
    const tray = $('.d2-tray', wrap); if (!tray || !V) return;
    const rolling = d2roll && performance.now() < d2t;
    const face = i => rolling && d2roll.which.includes(i) ? 1 + Math.floor(Math.random() * 6) : V.dice[i];
    const can = tapOK && V.rolled && !rolling && !d2armed;
    const one = i => `<button class="d2 ${rolling && d2roll.which.includes(i) ? 'spin' : ''}${recMask && recMask[i] !== !!V.keep[i] ? ' rec' : ''}" ${can ? `data-act='{"t":"keep","i":${i}}'` : 'disabled'}>${(skin === 'bluff' ? bluffSvg : dieSvg)(face(i))}</button>`;
    const shown = V.rolled || rolling;
    tray.innerHTML = `${noShelf ? '' : `<div class="d2-shelf">${ALL().map(i => V.keep[i] && shown ? one(i) : '<i class="d2-slot"></i>').join('')}</div>`}<div class="d2-floor${d2armed ? ' armed' : ''}">${shown && !(d2armed && interactive) ? ALL().filter(i => !V.keep[i]).map(one).join('') : `<div class="d2-cup${interactive ? ' live' : ''}">${img('1f3b2')}</div>`}</div>`;
    if (rolling) { if (Math.random() < .5) Sound.dice(Math.random() < .5 ? 'dd' : 'df', .4); setTimeout(draw2d, 70); }
  }

  /* ---------- 입력: 컵 끌어서 던지기 · 흔들기 ---------- */
  function worldAt(cx, cy, y) {
    const r = canvas.getBoundingClientRect(), v = new T.Vector3((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, .5).unproject(camera);
    const dir = v.sub(camera.position).normalize(), t = (y - camera.position.y) / dir.y;
    return { x: camera.position.x + dir.x * t, z: camera.position.z + dir.z * t };
  }
  const FLICK = 4.5; // 이보다 빠르게 손을 떼면 '휙' 던진 것 (판 단위/초)
  const CXM = HX - CR - .1, CZM = HZ - CR - .1; // 컵 안쪽이 판 벽 안에 들도록
  const clampCup = (x, z) => ({ x: clamp(x, -CXM, CXM), z: clamp(z, -CZM, CZM) });
  /** 손에 컵을 듦: 판에 남은(보관 안 한) 주사위를 컵에 담음 */
  function scoop(ms = 150) { // 보관 안 한 주사위를 모두 컵에 담기 (던지지는 않음)
    const list = dice.filter(d => d.i < N && !d.keep && d.st !== 'cup' && d.st !== 'gather' && (d.st === 'tray' || !V || !V.rolled));
    gather(list, ms); showCup(); armFlip(); kick();
    if (ui && list.length) setTimeout(() => ui.rerender(), 0);
  }
  function pickUp() { if (cupHeld) return; cupHeld = true; scoop(150); }
  /** 버튼으로 굴리기: 컵에 담아 잠깐 흔들다가 실제로 던져서 멈춘 눈이 결과 (난수로 정하지 않음) */
  function throwNow() {
    if (!interactive || anim || !ui || performance.now() < coolUntil || (myThrow && performance.now() - myThrow.t < 6000)) return !!(myThrow || anim);
    if (mode !== '3d') { const a = (RNG.float() - .5) * .8; release([Math.sin(a), -Math.cos(a)], .55 + RNG.float() * .35); return true; }
    if (!armed()) scoop(160); else if (!cupped()) pickUp();
    cupHeld = true; scripted = performance.now() + 700; showCup(); kick();
    const u = ui;
    setTimeout(() => {
      if (u !== ui || !interactive || anim) return;
      const toC = [-cupPos.x, -cupPos.z], l = Math.hypot(...toC) || 1, ang = (RNG.float() - .5) * .9, c = Math.cos(ang), sn = Math.sin(ang);
      release([(toC[0] * c - toC[1] * sn) / l, (toC[0] * sn + toC[1] * c) / l], .5 + RNG.float() * .4, [cupPos.x, cupPos.z]);
    }, 720);
    return true;
  }
  function setDown() { if (!cupHeld) return; cupHeld = false; kick(); if (ui) setTimeout(() => ui.rerender(), 0); }
  const cupped = () => mode === '3d' && !anim && dice.some(d => d.st === 'cup' || d.st === 'gather');
  /** 던지기 모드: 첫 굴림이거나, 던지기 모드 버튼으로 컵에 담았을 때만 잡고 던질 수 있음 (보관하다가 실수로 던지지 않게) */
  const armed = () => !V || !V.rolled || (mode === '3d' ? cupped() || cupHeld : d2armed);
  function warnKeep() { const t = performance.now(); if (t - warnT > 2500) { warnT = t; UI.toast('지금은 보관 모드예요. 던지려면 <던지기 모드>를 눌러요'); } }
  function release(dir, pow, o) {
    if (!interactive || !ui || anim || performance.now() < coolUntil) return;
    if (myThrow && performance.now() - myThrow.t < 6000) return; // 방금 보낸 굴림이 아직 처리 중
    myThrow = { t: performance.now(), prevId: V && V.roll ? V.roll.id : null }; interactive = false; tapOK = false;
    calmDown();
    const a = { t: 'roll', dir: [+dir[0].toFixed(3), +dir[1].toFixed(3)], pow: +clamp(pow, .2, 1).toFixed(2) };
    if (o) a.o = [+o[0].toFixed(2), +o[1].toFixed(2)];
    if (mode === '3d' && V) { const which = ALL().filter(i => !V.keep[i] || !V.rolled); const P = physThrow(which, a.dir, a.pow, a.o); a.vals = P.vals; a.tok = P.tok; }
    if (!ui.send(a)) { myThrow = null; pendingPlan = null; frozen = false; interactive = true; tapOK = true; coolUntil = performance.now() + 400; if (V && V.rolled) unscoop(); else cupHeld = false; }
  }
  /** 흔들기 감지를 처음부터: 폰을 잠깐(0.45초) 가만히 둬야 다시 흔들기로 던질 수 있음 */
  function calmDown() { SH.on = false; SH.tilt = 0; SH.g0 = null; SH.shook = 0; SH.e = 0; SH.calm = true; SH.calmT = 0; }
  function bindInput(node) {
    let drag = null;
    node.addEventListener('pointerdown', e => {
      if (!interactive || anim || performance.now() < coolUntil || e.target.closest('.dhit, .d2')) return;
      Sound.init(); askPerm(true);
      if (!armed()) { warnKeep(); return; }
      if (mode === '2d') { drag = { pts: [[e.clientX, e.clientY, performance.now()]] }; return; }
      const w0 = worldAt(e.clientX, e.clientY, CUP_LIFT + 1), p = clampCup(w0.x, w0.z);
      const had = cupped();
      drag = { pts: [[p.x, p.z, performance.now()]], moved: 0, t0: performance.now(), scooped: false };
      try { node.setPointerCapture(e.pointerId); } catch (x) { }
      pickUp(); armFlip(); cupPos.x = p.x; cupPos.z = p.z; kick();
    });
    node.addEventListener('pointermove', e => {
      if (!drag) return; const now = performance.now();
      if (mode === '2d') { drag.pts.push([e.clientX, e.clientY, now]); return; }
      const w = worldAt(e.clientX, e.clientY, CUP_LIFT + 1), p = clampCup(w.x, w.z), L = drag.pts[drag.pts.length - 1];
      drag.moved += Math.hypot(w.x - L[0], w.z - L[1]); drag.pts.push([w.x, w.z, now]); if (drag.pts.length > 40) drag.pts.shift();
      // 끄는 방향으로 컵이 살짝 기울고, 속에서 주사위가 쏠림
      const vx = (p.x - cupPos.x) * 60, vz = (p.z - cupPos.z) * 60;
      jit.rz = clamp(-vx * .02, -.35, .35); jit.rx = clamp(vz * .02, -.35, .35);
      cupPos.x = p.x; cupPos.z = p.z; kick();
    });
    const up = e => {
      if (!drag) return; const D = drag; drag = null; const now = performance.now();
      const b = D.pts[D.pts.length - 1], pts = D.pts.filter(p => now - p[2] < 160);
      let a = pts[0];
      if ((!a || a === b) && D.pts.length > 1 && now - D.pts[D.pts.length - 2][2] < 320) a = D.pts[D.pts.length - 2]; // 이벤트가 몰려 한 점만 남았을 때
      if (mode === '2d') { const q = D.pts.filter(p => now - p[2] < 160)[0] || b, dx = b[0] - q[0], dy = b[1] - q[1], l = Math.hypot(dx, dy); if (l > 40 && armed()) release([dx / l, dy / l], .6); return; }
      const dt = Math.max(16, (b[2] - (a ? a[2] : b[2] - 16))) / 1000;
      let vx = a && a !== b ? (b[0] - a[0]) / dt : 0, vz = a && a !== b ? (b[1] - a[1]) / dt : 0, sp = Math.hypot(vx, vz);
      /*<test>*/ if (window.__dbg) console.log('UP', JSON.stringify({sp: +sp.toFixed(2), moved: +D.moved.toFixed(2), n: pts.length, inter: interactive})); /*</test>*/
      if (sp < FLICK && D.scooped && D.moved < .35 && now - D.t0 < 300) { unscoop(); return; } // 주사위 고르려다 빗나간 톡 → 컵에 담지 않음
      if (sp < FLICK) { setDown(); return; } // 천천히 놓음 → 컵을 그 자리에 내려놓기만 (다시 고민할 수 있게)
      release([vx / sp, vz / sp], .35 + sp / 30, [cupPos.x, cupPos.z]);
    };
    node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  }
  // 흔들기: 폰을 흔들면 컵을 들고 흔듦 (멈춰도 던지지 않음). 흔들다가 폰을 뒤집으면(크게 기울이면) 쏟음
  const SH = { on: false, t0: 0, last: 0, shook: 0, e: 0, g: null, g0: null, tilt: 0, prev: 0, nk: 0, armT: 0, calm: false, calmT: 0 };
  let coolUntil = 0;
  const IOS_SIGN = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? -1 : 1;
  const TILT_POUR = 55 * Math.PI / 180;
  function screenAcc(x, y) {
    const ang = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
    return [x * Math.cos(ang) + y * Math.sin(ang), -x * Math.sin(ang) + y * Math.cos(ang)];
  }
  const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  function armFlip() { SH.g0 = SH.g ? SH.g.slice() : null; SH.armT = performance.now(); SH.tilt = 0; }
  function onMotion(e) {
    if (!interactive || anim || !Save.d.shake || !armed()) { SH.on = false; return; }
    const now = performance.now(), dt = SH.prev ? Math.min(.1, (now - SH.prev) / 1000) : .016; SH.prev = now;
    const G = e.accelerationIncludingGravity, hasG = G && G.x != null;
    if (hasG) SH.g = SH.g ? SH.g.map((v, i) => v * .88 + [G.x, G.y, G.z][i] * .12) : [G.x, G.y, G.z];
    let x, y, z; const A = e.acceleration;
    if (A && A.x != null) { x = A.x; y = A.y; z = A.z; } else if (hasG) { x = G.x - SH.g[0]; y = G.y - SH.g[1]; z = G.z - SH.g[2]; } else return;
    const mag = Math.hypot(x, y, z), [sx, sy] = screenAcc(x, y);
    if (SH.calm) { if (mag < 4) { if (!SH.calmT) SH.calmT = now; if (now - SH.calmT > 450) SH.calm = false; } else SH.calmT = 0; return; }
    if (now < coolUntil) return;
    // 1) 흔들기
    if (!SH.on && mag > 13) { SH.on = true; SH.t0 = now; SH.last = now; SH.e = 0; if (mode === '3d') { pickUp(); if (!SH.g0) armFlip(); } }
    if (SH.on) {
      if (mag > 7) { SH.last = now; SH.shook = now; }
      SH.e = Math.min(30, SH.e + mag * dt);
      if (mode === '3d') {
        jit.x = clamp(jit.x * .6 + sx * .02, -.45, .45); jit.z = clamp(jit.z * .6 - sy * .02, -.45, .45); jit.y = clamp(Math.abs(z) * .02, 0, .35);
        jit.rz = clamp(-sx * .012, -.3, .3); jit.rx = clamp(-sy * .012, -.3, .3);
        if (mag > 8 && now - SH.nk > 60) { SH.nk = now; nudge(clamp(mag / 26, .25, .9)); }
        kick();
      } else if (mag > 9 && now - SH.nk > 80) { SH.nk = now; Sound.play('rattle'); }
      if (now - SH.last > 1500) { SH.on = false; SH.e = 0; setDown(); } // 흔들기를 멈추면 컵을 내려놓음 (던지지 않음)
    }
    // 2) 뒤집기: 흔든 직후 폰을 크게 기울이면 쏟음
    if (!SH.g || !SH.g0) return;
    const g = nrm(SH.g), g0 = nrm(SH.g0), ang = Math.acos(clamp(g[0] * g0[0] + g[1] * g0[1] + g[2] * g0[2], -1, 1));
    const [dsx, dsy] = screenAcc(g[0] - g0[0], g[1] - g0[1]), dl = Math.hypot(dsx, dsy) || 1, dir = [-dsx / dl * IOS_SIGN, dsy / dl * IOS_SIGN];
    const recent = now - SH.shook < 2500, ready = (mode === '2d' ? armed() : inCup().length > 0) && now - SH.armT > 250;
    if (recent && ready && mode === '3d' && ang > .12) { const k = clamp(ang / TILT_POUR, 0, 1) * .65; jit.rz = -dir[0] * k; jit.rx = dir[1] * k; kick(); } // 컵이 같이 기울어 보임
    if (recent && ready && ang > TILT_POUR) {
      if (!SH.tilt) SH.tilt = now;
      else if (now - SH.tilt > 100) { SH.on = false; SH.tilt = 0; release(dir, clamp(.5 + SH.e / 25, .5, 1), mode === '3d' ? [cupPos.x, cupPos.z] : null); SH.g0 = null; }
    } else SH.tilt = 0;
    // 천천히 자세를 바꾸는 건 뒤집기가 아님 → 기준을 서서히 따라감
    if (!SH.on && ang < TILT_POUR * .8) SH.g0 = SH.g0.map((v, i) => v + (SH.g[i] - v) * .018);
  }
  let motionOn = false;
  function listenMotion() { if (motionOn || typeof window.DeviceMotionEvent === 'undefined') return; motionOn = true; window.addEventListener('devicemotion', onMotion); }
  function needPerm() { return typeof window.DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && perm !== 'granted' && perm !== 'denied' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)); }
  function askPerm(silent) {
    if (!needPerm()) { if (typeof window.DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && !perm) { perm = 'asking'; DeviceMotionEvent.requestPermission().then(r => { perm = r; }, () => { perm = 'denied'; }); } listenMotion(); return Promise.resolve(true); }
    return DeviceMotionEvent.requestPermission().then(r => { perm = r; if (r === 'granted') { listenMotion(); if (!silent) UI.toast('폰을 흔들어서 굴려 보세요!'); } else if (!silent) UI.toast('흔들기를 쓸 수 없어요. 컵을 잡고 휙 던져 주세요', 2600); if (ui) ui.rerender(); return r === 'granted'; }).catch(() => { perm = 'denied'; return false; });
  }

  /* ---------- 게임 화면과 맞추기 ---------- */
  function attach(host) {
    init();
    if (!host) return;
    if (wrap.parentNode !== host) host.insertBefore(wrap, host.firstChild);
    fit();
  }
  function reset() {
    anim = null; tweens = []; lastRoll = null; turnKey = null; d2armed = false; myThrow = null; coolUntil = 0; cupHeld = false; scripted = 0; clearTimeout(gatherTimer); clearTimeout(aiTimer); pendingPlan = null; frozen = false; aiT = 0;
    if (mode !== '3d' || !cupB) return;
    dice.forEach(d => { removeFromCup(d); d.st = 'hidden'; d.keep = false; d.g.visible = false; });
    cupShow = false; setCupAlpha(0); cupPos.x = CUP_HOME[0]; cupPos.z = CUP_HOME[1]; cupY = CUP_REST; Object.keys(jit).forEach(k => jit[k] = 0); placeCup();
  }
  /** 매 렌더마다 호출: 새 굴림 재생, 보관/되돌리기, 차례 변경 처리 */
  function sync(view, u, h = {}) {
    if (u !== ui) { ui = u; reset(); }
    const n = h.n || 5, ns = !!h.noShelf;
    if (n !== N || ns !== noShelf) { N = n; noShelf = ns; reset(); shelfObjs.forEach(o => { o.visible = !noShelf; }); fitW = 0; }
    if ((h.skin || '') !== skin) setSkin(h.skin || '');
    V = view; hooks = h; recMask = h.rec || null;
    const mine = !!(V.prompt && !V.over);
    const tk = V.turn + ':' + V.round;
    if (mode === '2d') {
      if (V.roll && V.roll.id !== lastRoll) { lastRoll = V.roll.id; if (hooks.onThrow) { try { hooks.onThrow(V.roll); } catch (e) { console.error(e); } } d2roll = V.roll; d2armed = false; d2t = performance.now() + (TURBO ? 0 : 650); setTimeout(() => { if (hooks.onSettle) hooks.onSettle(V.roll); ui && ui.rerender(); }, TURBO ? 0 : 680); }
      interactive = mine && V.left > 0 && !(V.rolled && V.keep.every(Boolean)) && !busy();
      tapOK = mine && V.left > 0 && V.rolled && !busy();
      if (interactive) listenMotion();
      draw2d(); return;
    }
    if (V.roll && V.roll.id !== lastRoll && V.rolled) {
      lastRoll = V.roll.id;
      const auto = !(myThrow && performance.now() - myThrow.t < 4000); myThrow = null;
      startThrow(V.roll, auto);
    } else if (!anim) {
      if (tk !== turnKey && !V.over) { // 새 차례: 잠깐 결과를 보여 준 뒤 주사위 5개를 컵에 담음
        dice.forEach(d => { d.keep = false; });
        clearTimeout(gatherTimer);
        const go = () => { if (!anim && V && !V.rolled) { gather(dice.slice(0, N), 300); armFlip(); if (ui) setTimeout(() => ui.rerender(), 0); } };
        if (TURBO || dice.every(d => d.st === 'hidden')) go(); else gatherTimer = setTimeout(go, 650);
      } else if (V.rolled) {
        const cupNow = cupped();
        dice.forEach(d => { const want = !!V.keep[d.i]; if (want !== d.keep && (d.st === 'tray' || d.st === 'shelf')) { d.keep = want; if (!want && cupNow) gather([d], 220); else moveDie(d, want); } });
      }
    }
    turnKey = tk;
    const echo = myThrow && myThrow.prevId !== undefined && (V.roll ? V.roll.id : null) === myThrow.prevId && performance.now() - myThrow.t < 6000; // 보낸 굴림이 아직 안 돌아옴
    interactive = mine && V.left > 0 && !(V.rolled && V.keep.every(Boolean)) && !anim && !echo;
    tapOK = mine && V.left > 0 && V.rolled && !anim && !echo;
    if (interactive) listenMotion();
    if (V.over && !anim) { cupShow = false; setCupAlpha(0); }
    fit(); kick();
  }
  /** AI 차례: 컵을 잠깐(매번 다른 시간) 흔들다가 놓는 순간의 물리 결과로 던짐. 3D가 아니면 false */
  function aiThrow(seat, keep, rolled) {
    if (mode !== '3d' || !ui || !cupB || anim) return false;
    const which = ALL().filter(i => !rolled || !keep[i]);
    clearTimeout(gatherTimer); clearTimeout(aiTimer);
    gather(which.map(i => dice[i]).filter(d => d.st !== 'cup' && d.st !== 'gather'), 220);
    showCup();
    const shake = TURBO ? 0 : 420 + RNG.int(520), wait = TURBO ? 0 : 260;
    if (!TURBO) { scripted = performance.now() + wait + shake; kick(); }
    aiT = performance.now() + wait + shake;
    const u = ui;
    aiTimer = setTimeout(() => {
      if (u !== ui || anim) return;
      const toC = [-cupPos.x, -cupPos.z], l = Math.hypot(...toC) || 1, a = (RNG.float() - .5) * .9, c = Math.cos(a), s = Math.sin(a);
      const dir = [+((toC[0] * c - toC[1] * s) / l).toFixed(3), +((toC[0] * s + toC[1] * c) / l).toFixed(3)], pow = +(.45 + RNG.float() * .45).toFixed(2);
      const P = physThrow(which, dir, pow, [cupB.position.x, cupB.position.z]);
      const act = { t: 'roll', dir, pow, vals: P.vals, tok: P.tok, o: [+cupB.position.x.toFixed(2), +cupB.position.z.toFixed(2)] };
      if (!u.submitAs(seat, act)) { pendingPlan = null; frozen = false; }
    }, wait + shake);
    return true;
  }
  /** 이 굴림이 아직 화면에서 재생 전이거나 재생 중인지 (결과를 미리 보여 주지 않기 위해) */
  function pending(roll) { return !!(roll && roll.id !== lastRoll) || busy(); }
  function busy() { if (mode === '2d') return !!(d2roll && performance.now() < d2t); return !!anim; }
  function remaining() {
    if (TURBO) return 0; const now = performance.now();
    if (mode === '2d') return Math.max(0, d2t - now + 60);
    let r = Math.max(0, aiT - now) ? aiT - now + 2600 : 0;
    if (anim) r = anim.phase === 'prep' ? Math.max(0, anim.until - now) + 2600 : anim.t0 + anim.total - now;
    for (const tw of tweens) r = Math.max(r, tw.t0 + tw.ms - now);
    return Math.max(0, r);
  }
  /*<test>*/
  function faces() { // 화면에 보이는 판·보관 칸 주사위의 실제 윗면 숫자 (검사용, 컵 속은 0)
    if (mode !== '3d') return V ? V.dice.slice() : [];
    return dice.map(d => { if (!d.g.visible || (d.st !== 'tray' && d.st !== 'shelf') || tweens.some(t => t.d === d)) return 0; /* 움직이는 중인 주사위는 빼고 */ const q = d.g.quaternion.clone().multiply(d.m.quaternion); let b = -2, v = 0; AX.forEach((a, k) => { const w = new T.Vector3(...a).applyQuaternion(q); if (w.y > b) { b = w.y; v = DIE_BASE[k]; } }); return v; });
  }
  /** 검사용: 컵에 담아 흔들다가 던지기를 n번 (화면 없이 물리만) → 나온 눈 개수 */
  function testStats(n) {
    init(); const cnt = [0, 0, 0, 0, 0, 0, 0], all = [0, 1, 2, 3, 4], t0 = performance.now(); let retries = 0;
    for (let k = 0; k < n; k++) {
      dice.forEach(d => { removeFromCup(d); d.st = 'tray'; });
      cupShow = true; cupPos.x = (RNG.float() * 2 - 1) * CXM; cupPos.z = (RNG.float() * 2 - 1) * CZM; cupY = CUP_LIFT; placeCup();
      all.forEach(i => addToCup(dice[i], toWorld(v3(...DROP[i])), CUBEQ[RNG.int(24)]));
      let now = 1e6; scripted = now + 1e9; const F = 20 + RNG.int(50);
      for (let f = 0; f < F; f++) { now += 16.7; stepCup(1 / 60, now); }
      scripted = 0;
      const a = RNG.float() * 6.283, R = plan(snapshot(all), { seed: RNG.u32(), dir: [Math.cos(a), Math.sin(a)], pow: .3 + RNG.float() * .7 });
      R.ends.forEach(e => cnt[DIE_BASE[e.k]]++); if (!R.good) retries++;
    }
    dice.forEach(d => { removeFromCup(d); d.st = 'hidden'; d.g.visible = false; }); cupShow = false; setCupAlpha(0);
    return { cnt: cnt.slice(1), ms: Math.round(performance.now() - t0), bad: retries };
  }
  /*</test>*/
  
  /** 시험용: 여러 번 던져 보고 판 밖으로 나간 주사위를 셈 (게임에서는 안 씀) */
  function _fuzz(n, o = {}) {
    init(); if (mode !== '3d' || !cupB) return null;
    const R = { n: 0, bad: 0, outEnd: 0, outFly: 0, maxOut: 0, attempts: 0, ex: [] }, rr = mulberry32(o.seed || 7);
    for (let t = 0; t < n; t++) {
      const k = o.k || 2, cx = (rr() * 2 - 1) * CXM, cz = (rr() * 2 - 1) * CZM, ang = rr() * Math.PI * 2;
      const toward = o.wall ? [Math.sign(cx || 1) * (rr() < .5 ? 1 : 0), Math.sign(cz || 1)] : [Math.cos(ang), Math.sin(ang)];
      // 실제처럼: 들어 올려 흔드는 중인 컵 (기울기·흔들림 포함) 속 주사위
      const cy = (o.low ? CUP_REST : CUP_LIFT) + rr() * .28, tk = o.tilt ? o.tilt * (.6 + rr() * .4) : 0, cq = new T.Quaternion().setFromEuler(new T.Euler(o.tilt ? toward[1] * tk : (rr() - .5) * .4, 0, o.tilt ? -toward[0] * tk : (rr() - .5) * .4)), cp = v3(cx + (rr() - .5) * .44, cy, cz + (rr() - .5) * .4);
      const snap = { cup: { p: { x: cp.x, y: cp.y, z: cp.z }, q: { x: cq.x, y: cq.y, z: cq.z, w: cq.w } }, dice: Array.from({ length: k }, (_, j) => { const d = DROP[j], q = CUBEQ[Math.floor(rr() * 24)], w = v3(d[0] + (rr() - .5) * .3, d[1] + rr() * .4, d[2] + (rr() - .5) * .3).applyQuaternion(cq).add(cp); return { p: { x: w.x, y: w.y, z: w.z }, q: { x: q.x, y: q.y, z: q.z, w: q.w }, v: { x: (rr() - .5) * 16, y: (rr() - .5) * 10, z: (rr() - .5) * 16 }, w: { x: (rr() - .5) * 30, y: (rr() - .5) * 30, z: (rr() - .5) * 30 } }; }) };
      const how = { seed: (rr() * 4294967296) >>> 0, dir: toward, pow: o.pow != null ? o.pow : .2 + rr() * .8 };
      let used = 0; const r0 = plan(snap, Object.assign({}, how, { _cnt: c => { used = c; } }));
      R.n++; if (!r0.good) R.bad++;
      let hy = 0; r0.frames.forEach((fr, fi) => { if (fi > 12) for (let j = 0; j < k; j++) hy = Math.max(hy, fr[j * 7 + 1]); }); (R.hy = R.hy || []).push(+hy.toFixed(2));
      let fly = 0; r0.frames.forEach(fr => { for (let j = 0; j < k; j++) { const x = fr[j * 7], z = fr[j * 7 + 2], ox = Math.max(Math.abs(x) - HX, Math.abs(z) - HZ); if (ox > 0) { fly = Math.max(fly, ox); } } });
      if (fly > .05) { R.outFly++; R.maxOut = Math.max(R.maxOut, +fly.toFixed(2)); if (R.ex.length < 5) R.ex.push({ cx: +cx.toFixed(2), cz: +cz.toFixed(2), dir: toward.map(v => +(+v).toFixed(2)), pow: +how.pow.toFixed(2), fly: +fly.toFixed(2) }); }
      if (r0.ends.some(e => Math.abs(e.p.x) > HX - .45 || Math.abs(e.p.z) > HZ - .45)) R.outEnd++;
    }
    if (R.hy) { const h = R.hy.sort((a, b) => a - b), q = f => h[Math.min(h.length - 1, Math.floor(h.length * f))]; R.hy = { p50: q(.5), p90: q(.9), p99: q(.99), max: h[h.length - 1], over25: h.filter(v => v > 2.5).length, over3: h.filter(v => v > 3).length }; }
    return R;
  }
  return { attach, sync, busy, pending, remaining, needPerm, askPerm, cupped, aiThrow, throwNow, _fuzz, _dice: () => ({ inter: interactive, anim: !!anim, HX, HZ, d: dice.slice(0, N).map(d => { const q = d.g.position.clone().project(camera); return { st: d.st, vis: d.g.visible, x: +d.g.position.x.toFixed(2), y: +d.g.position.y.toFixed(2), z: +d.g.position.z.toFixed(2), sx: +q.x.toFixed(3), sy: +q.y.toFixed(3) }; }) }), scoop: () => { if (!interactive) return; if (mode === '2d') { d2armed = true; draw2d(); if (ui) ui.rerender(); } else scoop(220); }, uncup: () => { if (!interactive || !V || !V.rolled) return; if (mode === '2d') { d2armed = false; draw2d(); if (ui) ui.rerender(); } else unscoop(); }, armed: () => !!V && interactive && armed(), get mode() { return mode; }, get dpr() { return dpr; }, /*<test>*/faces, dice, testStats, testFlick: (dir = [-.8, -.6], pow = .7) => { if (!interactive || anim) return false; if (mode === '3d') pickUp(); release(dir, pow, mode === '3d' ? [cupPos.x, cupPos.z] : null); return true; }, cupInfo: () => ({ show: cupShow, alpha: cupAlpha, held: cupHeld, inCup: inCup().length }), /*</test>*/ reset };
})();
