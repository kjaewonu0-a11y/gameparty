'use strict';
/* =========================================================
   윷가락 3D — 가락 네 개를 손에 쥐고 흔들다가 휙 던지면(또는 폰을 흔들다가 뒤집으면)
   손을 놓은 그 순간의 상태로 물리를 끝까지 계산해서, 떨어진 모양이 그대로 결과 (미리 정하지 않음)
   ========================================================= */
/** 윷가락 그림 (2D · 규칙서용): up = 배가 위 */
function yutStickSvg(up, mark) {
  return `<svg class="y2s ${up ? 'bae' : 'deung'}" viewBox="0 0 24 100"><rect x="2" y="2" width="20" height="96" rx="9" fill="${up ? '#f6e3b8' : '#a64b24'}" stroke="${up ? '#c89a5a' : '#5e2810'}" stroke-width="2.5"/>${up && mark ? '<path d="M7 43 L17 57 M17 43 L7 57" stroke="#d62839" stroke-width="3.5" stroke-linecap="round"/>' : ''}${up ? '' : '<path d="M7 20 L17 32 M17 20 L7 32 M7 44 L17 56 M17 44 L7 56 M7 68 L17 80 M17 68 L7 80" stroke="#2b1309" stroke-width="2.2"/>'}</svg>`;
}
const Yut3D = (() => {
  const T = window.G3, CN = T && T.CANNON;
  const HX = 4.3, HZ = 2.9;                       // 멍석 반폭
  const SL = 2.4, SW = .62, ST = .27, SEG = 7;    // 가락 길이 · 폭 · 두께 · 둥근 등 조각 수 (홀수라 등으로 누우면 배가 똑바로 위)
  const GRAV = -30, HOME = [2.3, 1.3], HAND_Y = 2.0, GAP = .38, FLICK = 4;
  const XM = HX - 1.1, ZM = HZ - 1.1;
  let ok = null, mode = '3d', wrap, canvas, renderer, scene, camera, shadowTex, mats = null;
  let PROF = null, CEN = null;
  const sticks = [];
  let anim = null, tweens = [], raf = 0, ui = null, V = null, hooks = {}, lastId = null, interactive = false, myThrow = null, perm = null, plan0 = null, frozen = false;
  let aiT = 0, aiTimer = 0, gatherTimer = 0, lastF = 0, scripted = 0, nextClack = 0, d2 = null;
  const hand = { x: HOME[0], z: HOME[1], y: HAND_Y, rx: 0, rz: 0, held: false };
  const GA = { on: false, ph: 0, v: 0, el: null, fill: null, off: 0 }; // 힘 게이지: 쥐고 있는 동안 계속 오르내림 → 놓는 순간 값이 던지는 힘·회전
  const roll = [0, 1, 2, 3].map(() => RNG.float() * 6.283), rollV = [0, 0, 0, 0];
  const v3 = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------- 모양 ---------- */
  function profile() { // 단면: 평평한 배 + 둥근 등 (무게중심이 원점)
    const R = (SW * SW / 4 + ST * ST) / (2 * ST), cy = ST - R, a0 = Math.asin(clamp(-cy / R, -1, 1));
    const p = []; for (let j = 0; j <= SEG; j++) { const a = a0 + (Math.PI - 2 * a0) * j / SEG; p.push([R * Math.cos(a), cy + R * Math.sin(a)]); }
    let A = 0, cz = 0, cc = 0; for (let j = 0; j < p.length; j++) { const [z0, y0] = p[j], [z1, y1] = p[(j + 1) % p.length], c = z0 * y1 - z1 * y0; A += c; cz += (z0 + z1) * c; cc += (y0 + y1) * c; }
    A /= 2; cz /= 6 * A; cc /= 6 * A;
    PROF = p.map(([z, y]) => [z - cz, y - cc]); CEN = [-cz, cy - cc];
  }
  function stickShape() {
    const N = PROF.length, verts = [];
    for (const x of [-SL / 2, SL / 2]) for (const [z, y] of PROF) verts.push(new CN.Vec3(x, y, z));
    const faces = [PROF.map((_, j) => j), PROF.map((_, j) => N + j)];
    for (let j = 0; j < N; j++) { const k = (j + 1) % N; faces.push([j, N + j, N + k, k]); }
    faces.forEach((f, i) => { // 오른손 법칙으로 바깥을 향하게
      const a = verts[f[0]], b = verts[f[1]], c = verts[f[2]], n = b.vsub(a).cross(c.vsub(b));
      const m = f.reduce((s, ix) => s.vadd(verts[ix]), new CN.Vec3());
      if (n.dot(m) < 0) faces[i] = f.slice().reverse();
    });
    return new CN.ConvexPolyhedron({ vertices: verts, faces });
  }
  function stickGeo() {
    const pos = [], nor = [], uv = [], N = PROF.length, L = SL / 2, g = new T.BufferGeometry();
    const push = (p, n, u) => { pos.push(...p); nor.push(...n); uv.push(...u); };
    const quad = (P, Nn, U, want) => { // P: 꼭짓점 4개 → 삼각형 2개 (바깥쪽 want 방향으로)
      const a = v3(...P[0]), b = v3(...P[1]), c = v3(...P[2]), n = b.clone().sub(a).cross(c.clone().sub(b));
      const o = n.dot(v3(...want)) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      o.forEach(k => push(P[k], Nn[k], U[k]));
    };
    let s = 0; const grp = (m) => { g.addGroup(s, pos.length / 3 - s, m); s = pos.length / 3; };
    // 0: 배 (평평한 면)
    { const [z0, y0] = PROF[0], [z1] = PROF[N - 1], n = [0, -1, 0];
      quad([[-L, y0, z0], [L, y0, z0], [L, y0, z1], [-L, y0, z1]], [n, n, n, n], [[0, 0], [1, 0], [1, 1], [0, 1]], n); grp(0); }
    // 1: 등 (둥근 면, 매끈한 법선)
    const rn = j => { const z = PROF[j][0] - CEN[0], y = PROF[j][1] - CEN[1], l = Math.hypot(z, y); return [0, y / l, z / l]; };
    for (let j = 0; j < N - 1; j++) {
      const A = PROF[j], B = PROF[j + 1], na = rn(j), nb = rn(j + 1), va = j / (N - 2), vb = (j + 1) / (N - 2);
      const mid = [0, (A[1] + B[1]) / 2 - CEN[1], (A[0] + B[0]) / 2 - CEN[0]];
      quad([[-L, A[1], A[0]], [L, A[1], A[0]], [L, B[1], B[0]], [-L, B[1], B[0]]], [na, na, nb, nb], [[0, va], [1, va], [1, vb], [0, vb]], mid);
    }
    grp(1);
    // 2: 양 끝 나뭇결
    for (const sx of [-1, 1]) for (let j = 0; j < N; j++) {
      const A = PROF[j], B = PROF[(j + 1) % N], n = [sx, 0, 0], P = [[sx * L, 0, 0], [sx * L, A[1], A[0]], [sx * L, B[1], B[0]]];
      const a = v3(...P[0]), b = v3(...P[1]), c = v3(...P[2]), cr = b.clone().sub(a).cross(c.clone().sub(b));
      (cr.x * sx >= 0 ? [0, 1, 2] : [0, 2, 1]).forEach(k => push(P[k], n, [.5 + P[k][2], .5 + P[k][1]]));
    }
    grp(2);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return g;
  }
  function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  const grain = (g, w, h, col, n) => { for (let i = 0; i < n; i++) { g.strokeStyle = `rgba(${col},${.07 + Math.random() * .1})`; g.lineWidth = 1 + Math.random() * 2.5; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (Math.random() - .5) * 16, w * .7, y + (Math.random() - .5) * 16, w, y + (Math.random() - .5) * 10); g.stroke(); } };
  function makeMats() {
    const std = (map, o = {}) => new T.MeshStandardMaterial(Object.assign({ map, roughness: .55, metalness: 0 }, o));
    const bae = mark => std(tex(512, 128, (g, w, h) => {
      g.fillStyle = '#f6e3b8'; g.fillRect(0, 0, w, h); grain(g, w, h, '170,120,60', 18);
      if (mark) { g.strokeStyle = '#d62839'; g.lineWidth = 14; g.lineCap = 'round'; const s = 30; g.beginPath(); g.moveTo(w / 2 - s, h / 2 - s); g.lineTo(w / 2 + s, h / 2 + s); g.moveTo(w / 2 + s, h / 2 - s); g.lineTo(w / 2 - s, h / 2 + s); g.stroke(); }
    }));
    const deung = std(tex(512, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7d3418'); gr.addColorStop(.5, '#b4552a'); gr.addColorStop(1, '#7d3418'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      grain(g, w, h, '60,20,5', 14);
      g.strokeStyle = '#2b1309'; g.lineWidth = 7; g.lineCap = 'round';
      [.22, .5, .78].forEach(u => { const x = u * w, s = 16; g.beginPath(); g.moveTo(x - s, h / 2 - s * 1.6); g.lineTo(x + s, h / 2 + s * 1.6); g.moveTo(x + s, h / 2 - s * 1.6); g.lineTo(x - s, h / 2 + s * 1.6); g.stroke(); });
    }), { roughness: .4 });
    const cap = new T.MeshStandardMaterial({ color: 0xe2bf86, roughness: .7 });
    return { bae: bae(false), baeMark: bae(true), deung, cap };
  }

  /* ---------- 준비 ---------- */
  function canGL() {
    if (QS.has('no3d') || !T) return false;
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function init() {
    if (ok !== null) return ok;
    ok = canGL(); mode = ok ? '3d' : '2d';
    wrap = el('div', 'y3-wrap'); wrap.dataset.live = '1';
    if (!ok) { wrap.appendChild(el('div', 'y2-mat')); bindInput(wrap); return false; }
    canvas = el('canvas', 'd3-canvas'); wrap.appendChild(canvas);
    GA.el = el('div', 'y3-gauge', '<small>강</small><div class="g-bar"><i></i><u></u></div><small>약</small>'); GA.fill = GA.el.querySelector('i'); GA.mark = GA.el.querySelector('u'); wrap.appendChild(GA.el);
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { console.warn('WebGL 실패 → 2D', e); ok = false; mode = '2d'; wrap.innerHTML = '<div class="y2-mat"></div>'; bindInput(wrap); return false; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new T.Scene(); camera = new T.PerspectiveCamera(38, 1, 0.5, 100);
    scene.add(new T.HemisphereLight(0xffffff, 0x6b5a40, 1.9));
    const dl = new T.DirectionalLight(0xffffff, 2.2); dl.position.set(-3, 10, 6); scene.add(dl);
    profile(); mats = makeMats();
    // 멍석 (짚으로 짠 판) + 낮은 테두리
    const straw = tex(512, 360, (g, w, h) => {
      g.fillStyle = '#d4ab62'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x += 16) { const o = ((y / 12) % 2) * 8; g.fillStyle = `rgba(${Math.random() < .5 ? '255,240,200' : '120,80,30'},${.12 + Math.random() * .12})`; g.fillRect(x + o, y + 2, 12, 7); }
      g.strokeStyle = 'rgba(110,70,25,.55)'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
      g.strokeStyle = 'rgba(255,235,190,.35)'; g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52);
    });
    const floor = new T.Mesh(new T.PlaneGeometry(HX * 2 + .2, HZ * 2 + .2), new T.MeshStandardMaterial({ map: straw, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const rope = new T.MeshStandardMaterial({ color: 0xa8743a, roughness: .8 });
    const rim = (w, d, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, .3, d), rope); m.position.set(x, .13, z); scene.add(m); };
    const R = .3; rim(HX * 2 + R * 2 + .2, R, 0, HZ + .1 + R / 2); rim(HX * 2 + R * 2 + .2, R, 0, -HZ - .1 - R / 2); rim(R, HZ * 2 + .2, HX + .1 + R / 2, 0); rim(R, HZ * 2 + .2, -HX - .1 - R / 2, 0);
    shadowTex = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(40,20,0,.6)'); r.addColorStop(.6, 'rgba(40,20,0,.35)'); r.addColorStop(1, 'rgba(40,20,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    const geo = stickGeo();
    for (let i = 0; i < 4; i++) {
      const g = new T.Group(), m = new T.Mesh(geo, [i === 0 ? mats.baeMark : mats.bae, mats.deung, mats.cap]); g.add(m); g.visible = false; scene.add(g);
      const sh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.visible = false; scene.add(sh);
      sticks.push({ i, g, m, sh, st: 'hidden', flip: false });
    }
    bindInput(canvas);
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(wrap); else window.addEventListener('resize', fit);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    return true;
  }
  let fitW = 0, fitH = 0;
  function fit() {
    if (!wrap || mode !== '3d') return; const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    if (w !== fitW || h !== fitH) {
      fitW = w; fitH = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      const elv = 58 * Math.PI / 180, dv = v3(0, Math.sin(elv), Math.cos(elv)), tgt = v3(0, 0, .15);
      const pts = []; for (const x of [-HX - .3, HX + .3]) for (const z of [-HZ - .3, HZ + .3]) pts.push(v3(x, 0, z));
      pts.push(v3(HOME[0] + .5, HAND_Y + SL / 2 + .3, HOME[1]), v3(-HX, 2.6, -HZ));
      let lo = 4, hi = 80;
      for (let it = 0; it < 28; it++) { const d = (lo + hi) / 2; camera.position.copy(tgt).addScaledVector(dv, d); camera.lookAt(tgt); camera.updateMatrixWorld(); const inside = pts.every(p => { const q = p.clone().project(camera); return Math.abs(q.x) <= .97 && Math.abs(q.y) <= .95; }); if (inside) hi = d; else lo = d; }
      camera.position.copy(tgt).addScaledVector(dv, hi); camera.lookAt(tgt); camera.updateMatrixWorld();
    }
    draw();
  }

  /* ---------- 손에 쥔 가락 ---------- */
  const UPR = T ? new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2) : null; // 길이 방향(X)을 위로 세움
  const OFF = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  function handPose(i) {
    const qh = new T.Quaternion().setFromEuler(new T.Euler(hand.rx, 0, hand.rz));
    const q = qh.clone().multiply(new T.Quaternion().setFromAxisAngle(v3(0, 1, 0), roll[i])).multiply(UPR);
    const p = v3(OFF[i][0] * GAP, 0, OFF[i][1] * GAP).applyQuaternion(qh).add(v3(hand.x, hand.y, hand.z));
    return { p, q };
  }
  const inHand = () => sticks.every(s => s.st === 'hand' || s.st === 'gather');
  function rattle(s) { // 손 안에서 가락끼리 부딪히며 조금씩 돌아감
    for (let i = 0; i < 4; i++) rollV[i] += (RNG.float() - .5) * 26 * s;
    const now = performance.now(); if (now > nextClack) { nextClack = now + 55 + RNG.int(70); Sound.dice('dd', .15 + s * .5); }
  }
  function stepHand(dt, now) {
    if (!sticks.length || !sticks.every(s => s.st === 'hand')) return false;
    if (frozen) return false;
    const shaking = scripted > now;
    gaugeStep(dt, now, shaking || hand.held || SH.on);
    if (hand.held || shaking) for (let i = 0; i < 4; i++) rollV[i] += Math.sin(now / 260 + i * 1.7) * dt * 10;
    if (shaking) { hand.rx = Math.sin(now / 47) * .16; hand.rz = Math.cos(now / 39) * .16; hand.y = HAND_Y + .25 + Math.abs(Math.sin(now / 61)) * .3; rattle(.5); }
    else { hand.rx *= Math.pow(.02, dt); hand.rz *= Math.pow(.02, dt); hand.y += ((hand.held ? HAND_Y + .3 : HAND_Y) - hand.y) * Math.min(1, dt * 10); }
    let mv = 0;
    for (let i = 0; i < 4; i++) { roll[i] += rollV[i] * dt; rollV[i] *= Math.pow(.15, dt); mv = Math.max(mv, Math.abs(rollV[i])); }
    placeHand();
    return shaking || hand.held || mv > .05 || Math.abs(hand.rx) + Math.abs(hand.rz) > .004;
  }
  function gaugeShow(v) { if (!GA.el) return; GA.el.classList.toggle('on', v); }
  function gaugeStep(dt, now, active) {
    if (!GA.el) return;
    if (active && !GA.on) { GA.on = true; GA.ph = RNG.float() * 2; gaugeShow(true); }
    if (!active) { if (GA.on && now > GA.off) { GA.on = false; gaugeShow(false); } return; }
    GA.ph += dt * (1.5 + .6 * Math.sin(now / 530) + .3 * Math.sin(now / 170)); // 빠르기도 조금씩 달라짐
    const t = GA.ph % 2; GA.v = t < 1 ? t : 2 - t;
    GA.fill.style.height = ((1 - GA.v) * 100).toFixed(1) + '%'; GA.mark.style.bottom = (GA.v * 100).toFixed(1) + '%';
  }
  /** 놓는 순간의 게이지 값 (게이지가 안 보였으면 지금 위치로) */
  function gaugeTake() { const v = GA.on ? GA.v : (GA.ph % 2 < 1 ? GA.ph % 2 : 2 - GA.ph % 2); GA.off = performance.now() + 700; GA.el && GA.el.classList.add('stop'); setTimeout(() => { if (GA.el) { GA.el.classList.remove('stop'); GA.on = false; gaugeShow(false); } }, 700); return v; }
  function placeHand() { sticks.forEach(s => { if (s.st !== 'hand') return; const P = handPose(s.i); s.g.position.copy(P.p); s.g.quaternion.copy(P.q); s.g.visible = true; }); }
  function setFlip(s, f) { s.flip = f; s.m.material = f ? [mats.deung, s.i === 0 ? mats.baeMark : mats.bae, mats.cap] : [s.i === 0 ? mats.baeMark : mats.bae, mats.deung, mats.cap]; }
  function gather(ms = 260) {
    clearTimeout(gatherTimer); gatherTimer = 0;
    hand.x = HOME[0]; hand.z = HOME[1]; hand.y = HAND_Y; hand.rx = hand.rz = 0;
    sticks.forEach(s => {
      if (s.st === 'hand' || s.st === 'gather') return;
      if (s.flip) setFlip(s, false);
      if (s.st === 'hidden' || TURBO) { s.st = 'hand'; return; }
      const p0 = s.g.position.clone(), q0 = s.g.quaternion.clone(); s.st = 'gather';
      tween(ms + s.i * 40, (k) => { const P = handPose(s.i); s.g.position.copy(p0).lerp(P.p, k); s.g.position.y += Math.sin(k * Math.PI) * .8; s.g.quaternion.copy(q0).slerp(P.q, k); }, () => { s.st = 'hand'; }, s);
    });
    placeHand(); kick();
  }

  /* ---------- 던지기: 손을 놓은 순간 상태로 끝까지 미리 계산 ---------- */
  function snapshot() {
    tweens = tweens.filter(t => { if (t.d) { t.fn(1, 1); t.done && t.done(); return false; } return true; });
    sticks.forEach(s => { if (s.st !== 'hand') s.st = 'hand'; });
    return sticks.map(s => { const P = handPose(s.i); return { p: P.p, q: P.q, w: rollV[s.i] }; });
  }
  function simulate(snap, how, attempt) {
    const rnd = mulberry32((how.seed >>> 0) ^ Math.imul(attempt + 1, 0x9E3779B9));
    const world = new CN.World({ gravity: new CN.Vec3(0, GRAV, 0) }); world.allowSleep = true; world.solver.iterations = 14;
    const mS = new CN.Material('s'), mF = new CN.Material('f'), mW = new CN.Material('w');
    world.addContactMaterial(new CN.ContactMaterial(mS, mF, { friction: .55, restitution: .2 }));
    world.addContactMaterial(new CN.ContactMaterial(mS, mW, { friction: .08, restitution: .45 }));
    world.addContactMaterial(new CN.ContactMaterial(mS, mS, { friction: .3, restitution: .3 }));
    const floor = new CN.Body({ mass: 0, material: mF, shape: new CN.Plane() }); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); floor.kind = 'df'; world.addBody(floor);
    const wall = (x, z, hx, hz) => { const b = new CN.Body({ mass: 0, material: mW, shape: new CN.Box(new CN.Vec3(hx, 6, hz)) }); b.position.set(x, 5, z); b.kind = 'dw'; world.addBody(b); };
    wall(HX + .5, 0, .5, HZ + 1); wall(-HX - .5, 0, .5, HZ + 1); wall(0, HZ + .5, HX + 1, .5); wall(0, -HZ - .5, HX + 1, .5);
    const ceil = new CN.Body({ mass: 0, material: mW, shape: new CN.Plane() }); ceil.quaternion.setFromEuler(Math.PI / 2, 0, 0); ceil.position.set(0, 11, 0); ceil.kind = 'dw'; world.addBody(ceil);
    const c0 = snap.reduce((a, s) => [a[0] + s.p.x / 4, a[1] + s.p.z / 4], [0, 0]);
    let dx = how.dir ? how.dir[0] : -.85, dz = how.dir ? how.dir[1] : -.5;
    const toC = [-c0[0], -c0[1]], tl = Math.hypot(...toC) || 1;
    let dl = Math.hypot(dx, dz); if (dl < .2) { dx = toC[0] / tl; dz = toC[1] / tl; dl = 1; } dx /= dl; dz /= dl;
    if (dx * toC[0] / tl + dz * toC[1] / tl < 0) { dx = dx * .3 + toC[0] / tl * .7; dz = dz * .3 + toC[1] / tl * .7; const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
    if (attempt) { const a = (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * .18, c = Math.cos(a), s = Math.sin(a); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; }
    const pow = clamp(how.pow ?? .6, .2, 1), sp = (1.6 + 4.2 * pow) * (1 - attempt * .04), up = 4.8 + 3.2 * pow;
    const axis = v3(dz, 0, -dx); // 앞으로 넘어가며 도는 축
    const bodies = snap.map(s => {
      const b = new CN.Body({ mass: 1, material: mS, shape: stickShape(), linearDamping: .08, angularDamping: .22, allowSleep: false });
      b.position.set(s.p.x, s.p.y, s.p.z); b.quaternion.set(s.q.x, s.q.y, s.q.z, s.q.w);
      const ax = v3(1, 0, 0).applyQuaternion(new T.Quaternion(s.q.x, s.q.y, s.q.z, s.q.w)); // 가락 길이 방향
      const k = sp * (.85 + rnd() * .3), side = (rnd() - .5) * 1.4;
      b.velocity.set(dx * k - dz * side, up * (.85 + rnd() * .3), dz * k + dx * side);
      const tum = (3.5 + 6 * pow + rnd() * 5) * (rnd() < .85 ? 1 : -1), spin = s.w * .6 + (rnd() - .5) * (10 + 14 * pow);
      b.angularVelocity.set(axis.x * tum + ax.x * spin + (rnd() - .5) * 3, axis.y * tum + ax.y * spin + (rnd() - .5) * 3, axis.z * tum + ax.z * spin + (rnd() - .5) * 3);
      b.kind = 'ss'; world.addBody(b); return b;
    });
    const MAXF = 480, frames = [], hitsL = [], calm = [0, 0, 0, 0]; let f = 0;
    bodies.forEach(b => b.addEventListener('collide', e => { try { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1) hitsL.push([f, Math.min(1, (v - .7) / 10), e.body.kind || 'ss']); } catch (x) { } }));
    for (; f < MAXF; f++) {
      world.step(1 / 60);
      const fr = new Float32Array(28);
      bodies.forEach((b, j) => fr.set([b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], j * 7));
      frames.push(fr);
      // 멍석 위에서 거의 멈추면 멈춘 것으로 (짚 멍석은 잘 안 미끄러지고 덜 흔들림)
      bodies.forEach((b, j) => { calm[j] = b.velocity.length() < .22 && b.angularVelocity.length() < .55 && b.position.y < 1.4 ? calm[j] + 1 : 0; if (calm[j] > 6) { b.velocity.scale(.6, b.velocity); b.angularVelocity.scale(.6, b.angularVelocity); } });
      if (f > 40 && calm.every(c => c >= 16)) break;
    }
    // 거의 안 움직이는 마지막 부분은 잘라서 기다림을 줄임
    let last = frames.length - 1;
    while (last > 30) { const a = frames[last], b = frames[last - 1]; let mv = 0; for (let j = 0; j < 4; j++) { const o = j * 7; mv = Math.max(mv, Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2]), (1 - Math.abs(a[o + 3] * b[o + 3] + a[o + 4] * b[o + 4] + a[o + 5] * b[o + 5] + a[o + 6] * b[o + 6])) * 400); } if (mv > .004) break; last--; }
    frames.length = Math.min(frames.length, last + 6);
    const ends = bodies.map((b, j) => { const fr = frames[frames.length - 1], o = j * 7, q = new T.Quaternion(fr[o + 3], fr[o + 4], fr[o + 5], fr[o + 6]), ny = v3(0, -1, 0).applyQuaternion(q).y; return { up: ny > 0, ny, p: v3(fr[o], fr[o + 1], fr[o + 2]), q }; });
    const good = f < MAXF && ends.every(e => Math.abs(e.ny) > .3 && Math.abs(e.p.x) < HX && Math.abs(e.p.z) < HZ && e.p.y < 1.3);
    /*<test>*/ if (Yut3D.dbg) Yut3D.dbg.push({ f, ends: ends.map(e => [+e.ny.toFixed(2), +e.p.x.toFixed(2), +e.p.y.toFixed(2), +e.p.z.toFixed(2)]), sleep: bodies.map(b => b.sleepState) }); /*</test>*/
    return { frames, ends, hits: hitsL, good };
  }
  function plan(snap, how) { let r = null; for (let a = 0; a < 9; a++) { r = simulate(snap, how, a); if (r.good) break; } return r; }
  /** 손을 놓은 바로 그 순간의 손 상태로 물리를 끝까지 돌려 떨어진 모양이 결과 (미리 정하지 않음) */
  function physThrow(dir, pow) {
    const how = { seed: RNG.u32(), dir, pow };
    const ts = performance.now(); const R = plan(snapshot(), how); /*<test>*/ Yut3D.simMs = (Yut3D.simMs || []).concat(+(performance.now() - ts).toFixed(1)); /*</test>*/
    frozen = true;
    plan0 = { tok: RNG.u32().toString(36), R, up: R.ends.map(e => e.up) };
    return plan0;
  }
  function startThrow(th, own) {
    if (anim) finishThrow(true);
    clearTimeout(gatherTimer); gatherTimer = 0;
    let R;
    if (own) R = plan0.R;
    else { // 다른 기기·대체 경로에서 정해진 결과: 같은 물리로 던지고 모양이 다르면 그림만 뒤집어 맞춤
      if (!inHand()) gather(1);
      R = plan(snapshot(), { seed: parseInt(th.id, 36) >>> 0, dir: th.dir, pow: th.pow });
    }
    plan0 = null; frozen = false; hand.held = false; scripted = 0;
    sticks.forEach((s, j) => { setFlip(s, !own && R.ends[j].up !== !!th.up[j]); s.st = 'fly'; s.g.visible = true; });
    anim = { th, R, t0: performance.now(), fps: 70 * (Save.d.speed === 2 ? 1.3 : 1), hi: 0 };
    anim.total = R.frames.length / anim.fps * 1000 + 100;
    Sound.play('throw');
    if (TURBO) { finishThrow(); return; }
    kick();
  }
  function stepAnim(now) {
    const A = anim, R = A.R, ft = Math.max(0, (now - A.t0) / 1000 * A.fps), n = R.frames.length;
    const f0 = Math.min(n - 1, Math.floor(ft)), f1 = Math.min(n - 1, f0 + 1), a = clamp(ft - f0, 0, 1), F0 = R.frames[f0], F1 = R.frames[f1];
    sticks.forEach((s, j) => { const o = j * 7; s.g.position.set(F0[o] + (F1[o] - F0[o]) * a, F0[o + 1] + (F1[o + 1] - F0[o + 1]) * a, F0[o + 2] + (F1[o + 2] - F0[o + 2]) * a); tq.set(F0[o + 3], F0[o + 4], F0[o + 5], F0[o + 6]); tq2.set(F1[o + 3], F1[o + 4], F1[o + 5], F1[o + 6]); s.g.quaternion.copy(tq.slerp(tq2, a)); });
    while (A.hi < R.hits.length && R.hits[A.hi][0] <= f0) { const h = R.hits[A.hi++]; Sound.dice(h[2] === 'ss' ? 'dd' : h[2], h[2] === 'df' ? h[1] * .75 : h[1]); }
    if (ft >= n - 1) finishThrow();
  }
  function finishThrow(quiet) {
    const A = anim; if (!A) return; anim = null;
    sticks.forEach((s, j) => { const e = A.R.ends[j]; s.g.position.copy(e.p); s.g.quaternion.copy(e.q); s.st = 'mat'; });
    hand.x = HOME[0]; hand.z = HOME[1]; hand.y = HAND_Y; hand.rx = hand.rz = 0;
    draw();
    if (!quiet && hooks.onSettle) { try { hooks.onSettle(A.th); } catch (e) { console.error(e); } }
    if (!quiet && ui) setTimeout(() => ui.rerender(), 0);
  }

  /* ---------- 그리기 ---------- */
  const tq = T ? new T.Quaternion() : null, tq2 = T ? new T.Quaternion() : null;
  function kick() { if (mode === '3d' && !raf) raf = requestAnimationFrame(loop); }
  function placeShadow(s) {
    const vis = s.g.visible; s.sh.visible = vis; if (!vis) return;
    const ax = v3(1, 0, 0).applyQuaternion(s.g.quaternion), y = s.g.position.y, flat = Math.hypot(ax.x, ax.z);
    s.sh.position.set(s.g.position.x + .12, .015, s.g.position.z + .14);
    s.sh.rotation.z = Math.atan2(ax.z, ax.x);
    s.sh.scale.set((SL * flat + SW) * (1 + Math.max(0, y - .5) * .15), SW + .5, 1);
    s.sh.material.opacity = clamp(1 - (y - .4) / 4, .15, 1);
  }
  function draw() { if (mode !== '3d' || !renderer) return; sticks.forEach(placeShadow); renderer.render(scene, camera); }
  let lastT = 0, slow = 0, dpr = 2;
  function adapt(now) {
    const dt = lastT ? now - lastT : 16; lastT = now;
    if (dt > 45 && dt < 400) slow++; else if (dt < 30) slow = Math.max(0, slow - 1);
    if (slow > 14 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 0; renderer.setPixelRatio(Math.min(dpr, window.devicePixelRatio || 1)); fitW = 0; fit(); }
  }
  function loop(now) {
    raf = 0; if (document.hidden) { lastF = 0; lastT = 0; return; }
    const dt = lastF ? Math.min(.05, (now - lastF) / 1000) : 1 / 60; lastF = now;
    let active = false;
    if (anim) { stepAnim(now); active = true; adapt(now); } else lastT = 0;
    if (tweens.length) {
      active = true;
      tweens = tweens.filter(tw => { const a = clamp((now - tw.t0) / tw.ms, 0, 1), s = a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2; tw.fn(s, a); if (a >= 1) { tw.done && tw.done(); return false; } return true; });
    }
    if (stepHand(dt, now)) active = true;
    draw();
    if (active) kick(); else lastF = 0;
  }
  function tween(ms, fn, done, d) { tweens.push({ t0: performance.now(), ms: TURBO ? 1 : ms, fn, done, d }); kick(); }

  /* ---------- 2D (WebGL이 없을 때) ---------- */
  function draw2d() {
    const m = wrap && wrap.querySelector('.y2-mat'); if (!m) return;
    const tumbling = d2 && performance.now() < d2.t, up = d2 && !tumbling ? d2.th.up : [false, false, false, false];
    m.className = 'y2-mat' + (tumbling ? ' tumble' : '') + (interactive ? ' live' : '');
    m.innerHTML = up.map((u, i) => yutStickSvg(u, i === 0)).join('') + (interactive ? '<div class="y2-hint">휙 밀어서 던지기</div>' : '');
  }

  /* ---------- 입력: 끌어서 휙 / 흔들다가 뒤집기 ---------- */
  function worldAt(cx, cy, y) {
    const r = canvas.getBoundingClientRect(), v = v3((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, .5).unproject(camera);
    const dir = v.sub(camera.position).normalize(), t = (y - camera.position.y) / dir.y;
    return { x: clamp(camera.position.x + dir.x * t, -XM, XM), z: clamp(camera.position.z + dir.z * t, -ZM, ZM) };
  }
  function release(dir, pow) {
    if (!interactive || !ui) return;
    myThrow = { t: performance.now() }; interactive = false;
    const a = { t: 'throw', dir: [+dir[0].toFixed(3), +dir[1].toFixed(3)], pow: +clamp(pow, .2, 1).toFixed(2) };
    if (mode === '3d') { const P = physThrow(a.dir, a.pow); a.up = P.up; a.tok = P.tok; }
    if (!ui.send(a)) { myThrow = null; plan0 = null; frozen = false; interactive = true; hand.held = false; }
  }
  function bindInput(node) {
    let drag = null;
    node.addEventListener('pointerdown', e => {
      if (!interactive || anim) return;
      Sound.init(); askPerm(true);
      if (mode === '2d') { drag = { pts: [[e.clientX, e.clientY, performance.now()]] }; return; }
      if (!inHand()) gather(120);
      const p = worldAt(e.clientX, e.clientY, HAND_Y + .3);
      drag = { pts: [[p.x, p.z, performance.now()]], t0: performance.now(), nk: 0 };
      try { node.setPointerCapture(e.pointerId); } catch (x) { }
      hand.held = true; hand.x = p.x; hand.z = p.z; armFlip(); rattle(.4); kick();
    });
    node.addEventListener('pointermove', e => {
      if (!drag) return; const now = performance.now();
      if (mode === '2d') { drag.pts.push([e.clientX, e.clientY, now]); return; }
      const p = worldAt(e.clientX, e.clientY, HAND_Y + .3), L = drag.pts[drag.pts.length - 1];
      const dt = Math.max(.008, (now - L[2]) / 1000), vx = (p.x - L[0]) / dt, vz = (p.z - L[1]) / dt, sp = Math.hypot(vx, vz);
      drag.pts.push([p.x, p.z, now]); if (drag.pts.length > 40) drag.pts.shift();
      hand.rz = clamp(-vx * .015, -.4, .4); hand.rx = clamp(vz * .015, -.4, .4); hand.x = p.x; hand.z = p.z;
      if (sp > 2 && now - drag.nk > 60) { drag.nk = now; rattle(clamp(sp / 14, .15, .9)); }
      kick();
    });
    const up = () => {
      if (!drag) return; const D = drag; drag = null; const now = performance.now();
      const b = D.pts[D.pts.length - 1], pts = D.pts.filter(p => now - p[2] < 160);
      let a = pts[0];
      if ((!a || a === b) && D.pts.length > 1 && now - D.pts[D.pts.length - 2][2] < 320) a = D.pts[D.pts.length - 2];
      if (mode === '2d') { const q = pts[0] || b, dx = b[0] - q[0], dy = b[1] - q[1], l = Math.hypot(dx, dy); if (l > 40) release([dx / l, dy / l], .6); return; }
      const dt = Math.max(16, b[2] - (a ? a[2] : b[2] - 16)) / 1000;
      const vx = a && a !== b ? (b[0] - a[0]) / dt : 0, vz = a && a !== b ? (b[1] - a[1]) / dt : 0, sp = Math.hypot(vx, vz);
      if (sp < FLICK) { hand.held = false; kick(); return; } // 천천히 놓으면 가락을 쥔 채 그대로 (다시 고민 가능)
      release([vx / sp, vz / sp], .15 + .85 * gaugeTake());
    };
    node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  }
  const SH = { on: false, last: 0, shook: 0, e: 0, g: null, g0: null, tilt: 0, prev: 0, nk: 0, armT: 0 };
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), IOS_SIGN = IOS ? -1 : 1;
  const TILT_POUR = 55 * Math.PI / 180;
  function screenAcc(x, y) { const ang = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180; return [x * Math.cos(ang) + y * Math.sin(ang), -x * Math.sin(ang) + y * Math.cos(ang)]; }
  const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  function armFlip() { SH.g0 = SH.g ? SH.g.slice() : null; SH.armT = performance.now(); SH.tilt = 0; }
  function onMotion(e) {
    if (!interactive || anim || !Save.d.shake) { SH.on = false; return; }
    const now = performance.now(), dt = SH.prev ? Math.min(.1, (now - SH.prev) / 1000) : .016; SH.prev = now;
    const G = e.accelerationIncludingGravity, hasG = G && G.x != null;
    if (hasG) SH.g = SH.g ? SH.g.map((v, i) => v * .88 + [G.x, G.y, G.z][i] * .12) : [G.x, G.y, G.z];
    let x, y, z; const A = e.acceleration;
    if (A && A.x != null) { x = A.x; y = A.y; z = A.z; } else if (hasG) { x = G.x - SH.g[0]; y = G.y - SH.g[1]; z = G.z - SH.g[2]; } else return;
    const mag = Math.hypot(x, y, z), [sx, sy] = screenAcc(x, y);
    if (!SH.on && mag > 13) { SH.on = true; SH.last = now; SH.e = 0; if (mode === '3d') { if (!inHand()) gather(150); hand.held = true; if (!SH.g0) armFlip(); } }
    if (SH.on) {
      if (mag > 7) { SH.last = now; SH.shook = now; }
      SH.e = Math.min(30, SH.e + mag * dt);
      if (mode === '3d') {
        hand.rz = clamp(-sx * .015, -.35, .35); hand.rx = clamp(-sy * .015, -.35, .35); hand.y = HAND_Y + .3 + clamp(Math.abs(z) * .03, 0, .4);
        if (mag > 8 && now - SH.nk > 60) { SH.nk = now; rattle(clamp(mag / 26, .25, .9)); }
        kick();
      } else if (mag > 9 && now - SH.nk > 80) { SH.nk = now; Sound.dice('dd', .3); }
      if (now - SH.last > 1500) { SH.on = false; SH.e = 0; hand.held = false; } // 흔들기를 멈추면 쥔 채로 내려놓음 (던지지 않음)
    }
    if (!SH.g || !SH.g0) return;
    const g = nrm(SH.g), g0 = nrm(SH.g0), ang = Math.acos(clamp(g[0] * g0[0] + g[1] * g0[1] + g[2] * g0[2], -1, 1));
    const [dsx, dsy] = screenAcc(g[0] - g0[0], g[1] - g0[1]), dl = Math.hypot(dsx, dsy) || 1, dir = [-dsx / dl * IOS_SIGN, dsy / dl * IOS_SIGN];
    const recent = now - SH.shook < 2500, ready = now - SH.armT > 250;
    if (recent && ready && mode === '3d' && ang > .12) { const k = clamp(ang / TILT_POUR, 0, 1) * .6; hand.rz = -dir[0] * k; hand.rx = dir[1] * k; kick(); }
    if (recent && ready && ang > TILT_POUR) {
      if (!SH.tilt) SH.tilt = now;
      else if (now - SH.tilt > 100) { SH.on = false; SH.tilt = 0; release(dir, .15 + .85 * gaugeTake()); SH.g0 = null; }
    } else SH.tilt = 0;
    if (!SH.on && ang < TILT_POUR * .8) SH.g0 = SH.g0.map((v, i) => v + (SH.g[i] - v) * .018);
  }
  let motionOn = false;
  function listenMotion() { if (motionOn || typeof window.DeviceMotionEvent === 'undefined') return; motionOn = true; window.addEventListener('devicemotion', onMotion); }
  function needPerm() { return IOS && typeof window.DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && perm !== 'granted' && perm !== 'denied'; }
  function askPerm(silent) {
    if (!needPerm()) { listenMotion(); return Promise.resolve(true); }
    return DeviceMotionEvent.requestPermission().then(r => { perm = r; if (r === 'granted') { listenMotion(); if (!silent) UI.toast('폰을 흔들다가 뒤집어서 던져 보세요!'); } else if (!silent) UI.toast('흔들기를 쓸 수 없어요. 윷을 잡고 휙 던져 주세요', 2600); if (ui) ui.rerender(); return r === 'granted'; }).catch(() => { perm = 'denied'; return false; });
  }

  /* ---------- 게임 화면과 맞추기 ---------- */
  function attach(host) { init(); if (!host) return; if (wrap.parentNode !== host) host.insertBefore(wrap, host.firstChild); fit(); if (mode === '2d') draw2d(); }
  function reset() {
    anim = null; tweens = []; lastId = null; myThrow = null; plan0 = null; frozen = false; aiT = 0; scripted = 0; d2 = null; hand.held = false;
    clearTimeout(gatherTimer); gatherTimer = 0; clearTimeout(aiTimer);
    sticks.forEach(s => { s.st = 'hidden'; s.g.visible = false; setFlip(s, false); });
    GA.on = false; gaugeShow(false);
  }
  /** 매 렌더마다: 새 던지기 재생 · 던질 차례면 가락을 손에 쥠 */
  function sync(view, u, h = {}) {
    if (u !== ui) { ui = u; reset(); }
    V = view; hooks = h;
    const th = V.thr, mine = !!(V.prompt && V.prompt.type === 'throw' && !V.over);
    if (mode === '2d') {
      if (th && th.id !== lastId) { lastId = th.id; d2 = { th, t: performance.now() + (TURBO ? 0 : 700) }; const uu = ui; setTimeout(() => { if (uu !== ui) return; if (hooks.onSettle) hooks.onSettle(th); ui.rerender(); }, TURBO ? 0 : 720); }
      interactive = mine && !busy(); if (interactive) listenMotion(); draw2d(); return;
    }
    if (th && th.id !== lastId) { lastId = th.id; startThrow(th, !!(plan0 && plan0.tok === th.tok)); }
    else if (!anim && V.phase === 'throw' && !V.over && !inHand() && !gatherTimer) {
      const go = () => { gatherTimer = 0; if (!anim && V && V.phase === 'throw' && !V.over && !inHand()) { gather(260); if (ui) setTimeout(() => ui.rerender(), 0); } };
      if (TURBO || sticks.every(s => s.st === 'hidden')) go(); else gatherTimer = setTimeout(go, 900);
    }
    interactive = mine && !anim && inHand();
    if (interactive) listenMotion();
    fit(); kick();
  }
  /** AI 차례: 가락을 잠깐(매번 다른 시간) 흔들다가 놓는 순간의 물리 결과로 던짐. 3D가 아니면 false */
  function aiThrow(seat) {
    if (mode !== '3d' || !ui || anim) return false;
    clearTimeout(aiTimer); if (!inHand()) gather(220);
    const shake = TURBO ? 0 : 450 + RNG.int(550), wait = TURBO ? 0 : 280;
    if (!TURBO) { scripted = performance.now() + wait + shake; kick(); }
    aiT = performance.now() + wait + shake;
    const u = ui;
    aiTimer = setTimeout(() => {
      if (u !== ui || anim) return;
      scripted = 0;
      const toC = [-hand.x, -hand.z], l = Math.hypot(...toC) || 1, a = (RNG.float() - .5) * .8, c = Math.cos(a), s = Math.sin(a);
      const dir = [+((toC[0] * c - toC[1] * s) / l).toFixed(3), +((toC[0] * s + toC[1] * c) / l).toFixed(3)], pow = +(.15 + .85 * gaugeTake()).toFixed(2);
      const P = physThrow(dir, pow);
      if (!u.submitAs(seat, { t: 'throw', up: P.up, tok: P.tok, dir, pow })) { plan0 = null; frozen = false; }
    }, wait + shake);
    return true;
  }
  function busy() { if (mode === '2d') return !!(d2 && performance.now() < d2.t); return !!anim; }
  function pending(th) { return !!(th && th.id !== lastId) || busy(); }
  function remaining() {
    if (TURBO) return 0; const now = performance.now();
    if (mode === '2d') return d2 ? Math.max(0, d2.t - now + 60) : 0;
    let r = aiT > now ? aiT - now + 3500 : 0;
    if (anim) r = anim.t0 + anim.total - now;
    for (const tw of tweens) r = Math.max(r, tw.t0 + tw.ms - now);
    return Math.max(0, r);
  }
  /*<test>*/
  function faces() { // 판 위 가락의 실제 모양 (배가 위면 true) — 검사용
    if (mode !== '3d') return d2 ? d2.th.up.slice() : [];
    return sticks.map(s => s.st !== 'mat' ? null : (v3(0, -1, 0).applyQuaternion(s.g.quaternion).y > 0) !== s.flip);
  }
  function testStats(n) { // 손에 쥐고 무작위로 던지기를 n번 (화면 없이 물리만)
    init(); const cnt = [0, 0, 0, 0, 0], res = {}, t0 = performance.now(); let bad = 0, frames = 0;
    for (let k = 0; k < n; k++) {
      sticks.forEach(s => { s.st = 'hand'; });
      hand.x = (RNG.float() * 2 - 1) * XM; hand.z = (RNG.float() * 2 - 1) * ZM; hand.rx = (RNG.float() - .5) * .5; hand.rz = (RNG.float() - .5) * .5;
      for (let i = 0; i < 4; i++) { roll[i] = RNG.float() * 6.283; rollV[i] = (RNG.float() - .5) * 20; }
      const a = RNG.float() * 6.283, R = plan(snapshot(), { seed: RNG.u32(), dir: [Math.cos(a), Math.sin(a)], pow: .3 + RNG.float() * .7 });
      const up = R.ends.map(e => e.up); up.forEach((u, i) => { if (u) cnt[i]++; }); cnt[4] += up.filter(Boolean).length;
      const r = up.filter(Boolean).length === 1 && up[0] ? -1 : (up.filter(Boolean).length || 5); res[r] = (res[r] || 0) + 1;
      if (!R.good) bad++; frames += R.frames.length;
    }
    sticks.forEach(s => { s.st = 'hidden'; s.g.visible = false; }); frozen = false;
    return { up: cnt, res, bad, ms: Math.round(performance.now() - t0), avgF: Math.round(frames / n) };
  }
  /*</test>*/
  return { attach, sync, busy, pending, remaining, needPerm, askPerm, aiThrow, ready: () => mode !== '3d' || inHand(), get mode() { return mode; }, /*<test>*/faces, testStats, sticks, testFlick: (dir = [-.8, -.5], pow) => { if (!interactive || anim) return false; if (mode === '3d') { if (!inHand()) gather(1); hand.held = true; } release(dir, pow ?? .15 + .85 * gaugeTake()); return true; }, gauge: () => ({ on: GA.on, v: GA.v }), /*</test>*/ reset };
})();
