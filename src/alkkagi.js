'use strict';
/* =========================================================
   알까기 (2~4인): 내 바둑알을 당겼다 놓아 튕겨서 상대 알을 판 밖으로
   - 결과를 미리 정하지 않음: 손을 놓는 순간의 방향·세기로 물리를 끝까지 계산한 대로
   - 물리는 +,-,×,÷,√만 써서 어느 기기에서나 똑같이 나옴 → 온라인은 "어느 알을 어떻게 튕겼는지"만 보내고 모두 같은 장면을 재생
   - 3인은 둥근 판, 2·4인은 네모 판 · 판 종류: 나무 / 기둥 / 얼음
   ========================================================= */
const AK_B = 10, AK_R = .68, AK_DT = 1 / 240;             // 판 반폭 · 알 반지름 · 계산 간격(초)
const AK_MAPS = {
  wood: { name: '나무 판', acc: 20, v: 25.4 },
  post: { name: '기둥 판', acc: 20, v: 25.5, posts: true },
  ice: { name: '얼음 판', acc: 6.5, v: 14.4 },
};
const AK_COL = ['#20222b', '#f8f5ec', '#d8353f', '#2f6fe0'], AK_CN = ['검정', '하양', '빨강', '파랑'];
const AK_PR = .75; // 기둥 반지름
const akAngle = (n, s) => s * (n === 3 ? 120 : n === 2 ? 180 : 90) * Math.PI / 180;
const akRot = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), f = v => Math.round(v * 1e6) / 1e6; return [f(x * c + z * s), f(-x * s + z * c)]; };
function akPosts(n, map) { if (!AK_MAPS[map].posts) return []; return Array.from({ length: n === 3 ? 3 : 4 }, (_, k) => { const [x, z] = akRot(0, 2.9, akAngle(n === 3 ? 3 : 4, k) + (n === 3 ? Math.PI / 3 : Math.PI / 4)); return { x, z }; }); }
const akOut = (round, x, z) => round ? x * x + z * z > AK_B * AK_B : x > AK_B || x < -AK_B || z > AK_B || z < -AK_B;
/** 판 가장자리까지 남은 거리 */
const akEdge = (round, x, z) => round ? AK_B - Math.sqrt(x * x + z * z) : AK_B - Math.max(Math.abs(x), Math.abs(z));

/** 시뮬레이션 시작 상태 */
function akStart(cfg, stones, shot) {
  return { cfg, t: 0, done: false, falls: [], hits: [], b: stones.map(s => ({ id: s.id, own: s.own, x: s.x, z: s.z, vx: shot && s.id === shot.id ? shot.vx : 0, vz: shot && s.id === shot.id ? shot.vz : 0, on: true })) };
}
function akStep(M) {
  if (M.done) return;
  const { acc, posts, round } = M.cfg, b = M.b, n = b.length, D = AK_R * 2, D2 = D * D, dv = acc * AK_DT;
  M.t += AK_DT; let moving = false;
  for (let i = 0; i < n; i++) {
    const s = b[i]; if (!s.on || (s.vx === 0 && s.vz === 0)) continue;
    s.x += s.vx * AK_DT; s.z += s.vz * AK_DT;
    const sp = Math.sqrt(s.vx * s.vx + s.vz * s.vz);
    if (akOut(round, s.x, s.z)) { s.on = false; M.falls.push({ id: s.id, own: s.own, t: M.t, x: s.x, z: s.z, vx: s.vx, vz: s.vz }); continue; }
    if (sp <= dv) { s.vx = 0; s.vz = 0; } else { const k = (sp - dv) / sp; s.vx *= k; s.vz *= k; moving = true; }
    for (let k = 0; k < posts.length; k++) {
      const p = posts[k], dx = s.x - p.x, dz = s.z - p.z, d2 = dx * dx + dz * dz, R = AK_R + AK_PR;
      if (d2 < R * R && d2 > 0) { const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, vn = s.vx * nx + s.vz * nz; s.x = p.x + nx * R; s.z = p.z + nz * R; if (vn < 0) { s.vx -= 1.8 * vn * nx; s.vz -= 1.8 * vn * nz; M.hits.push({ t: M.t, v: -vn, p: 1 }); } }
    }
  }
  for (let i = 0; i < n; i++) {
    const a = b[i]; if (!a.on) continue; const am = a.vx !== 0 || a.vz !== 0;
    for (let j = i + 1; j < n; j++) {
      const c = b[j]; if (!c.on || (!am && c.vx === 0 && c.vz === 0)) continue;
      const dx = c.x - a.x, dz = c.z - a.z, d2 = dx * dx + dz * dz; if (d2 >= D2 || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = (D - d) / 2;
      a.x -= nx * push; a.z -= nz * push; c.x += nx * push; c.z += nz * push;
      const rv = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
      if (rv > 0) { const J = rv * .92; a.vx -= J * nx; a.vz -= J * nz; c.vx += J * nx; c.vz += J * nz; moving = true; M.hits.push({ t: M.t, v: rv }); }
    }
  }
  if (!moving || M.t > 14) M.done = true;
}
function akRun(cfg, stones, shot) { const M = akStart(cfg, stones, shot); while (!M.done) akStep(M); return M; }

const ALKKAGI = {
  id: 'alkkagi', name: '알까기', icon: '1f3af', color: 'blue', minP: 2, maxP: 4, hidden: false, ready: true,
  tag: '2~4인 · 손가락 튕기기', goal: '상대 바둑알을 모두 판 밖으로 떨어뜨리기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, map = AK_MAPS[o.akMap] ? o.akMap : 'wood', cnt = o.akCnt === 7 ? 7 : 5, st = [];
    const form = cnt === 5 ? [-3.8, -1.9, 0, 1.9, 3.8].map(x => [x, n === 3 ? 5.7 - Math.abs(x) * .22 : 5.2]) : [[-2.85, 6.4], [-.95, 6.4], [.95, 6.4], [2.85, 6.4], [-1.9, 4.7], [0, 4.7], [1.9, 4.7]];
    for (let s = 0; s < n; s++) form.forEach(([x, z], k) => { const [X, Z] = akRot(x, z, akAngle(n, s)); st.push({ id: s * 10 + k, own: s, x: X, z: Z }); });
    const S = { n, map, cnt, round: n === 3, st, turn: RNG.int(n), k: 0, limit: n * 30, last: null, dead: [], over: false, winner: -1, names: P.map(p => p.name), msg: '' };
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저!` }];
    return S;
  },
  cfg(S) { const m = AK_MAPS[S.map]; return { acc: m.acc, v: m.v, posts: akPosts(S.n, S.map), round: S.round }; },
  next(S) { return S.over ? null : { seat: S.turn, type: 'flick' }; },
  aiDelay(S, s) { return TURBO ? 15 : (650 + RNG.float() * 600); },
  left(S, s) { return S.st.filter(x => x.own === s).length; },
  act(S, seat, a) {
    if (S.over || !a || a.t !== 'flick' || seat !== S.turn) return false;
    const st = S.st.find(x => x.id === a.id); if (!st || st.own !== seat) return false;
    let vx = +a.vx, vz = +a.vz; if (!isFinite(vx) || !isFinite(vz)) return false;
    const cfg = this.cfg(S), sp = Math.sqrt(vx * vx + vz * vz); if (sp < .5) return false;
    if (sp > cfg.v) { vx *= cfg.v / sp; vz *= cfg.v / sp; }
    const before = S.st.map(x => ({ ...x })), M = akRun(cfg, before, { id: a.id, vx, vz }), ev = [];
    S.k++; S.st = M.b.filter(b => b.on).map(b => ({ id: b.id, own: b.own, x: b.x, z: b.z }));
    const foe = M.falls.filter(f => f.own !== seat).length, mine = M.falls.length - foe, ms = TURBO ? 0 : M.t * 1000;
    // 다 떨어진 사람: 마지막 알이 떨어진 순서대로 탈락 (동시에 다 떨어지면 나중에 떨어진 쪽이 위)
    for (const f of M.falls) if (!S.dead.includes(f.own) && !S.st.some(x => x.own === f.own) && M.falls.filter(g => g.own === f.own).pop() === f) S.dead.push(f.own);
    const close = S.st.some(x => { const e = akEdge(S.round, x.x, x.z), o = before.find(q => q.id === x.id); return e < .4 && (o.x !== x.x || o.z !== x.z); });
    S.last = { id: RNG.u32().toString(36), seat, pid: a.id, vx, vz, before, ms: M.t * 1000, foe, mine, close, dead: S.dead.slice() };
    S.msg = `${S.names[seat]}: ` + (foe && mine ? `상대 알 ${foe}개, 내 알 ${mine}개가 떨어졌어요` : foe ? `상대 알 ${foe}개를 떨어뜨렸어요!` : mine ? `앗, 내 알 ${mine}개가 떨어졌어요` : close ? '아슬아슬하게 멈췄어요' : '아무 알도 안 떨어졌어요');
    S._pause = TURBO ? 0 : ms + 520;
    if (S.dead.length >= S.n - 1) { S.over = true; S.winner = S.dead.length === S.n ? S.dead[S.n - 1] : [...Array(S.n).keys()].find(s => !S.dead.includes(s)); S._pause += 500; }
    else if (S.k >= S.limit) { S.over = true; S.winner = -1; }
    else do { S.turn = (S.turn + 1) % S.n; } while (S.dead.includes(S.turn));
    return ev;
  },
  ai(S, seat, pr, lv) { const s = akAi(this, S, seat, lv); return { t: 'flick', id: s.id, vx: s.vx, vz: s.vz }; },
  dxm(S, me, pr) {
    if (!pr || pr.seat !== me) return null;
    if (!this._dx || this._dx.S !== S || this._dx.k !== S.k) { const s = akAi(this, S, me, 3); this._dx = { S, k: S.k, r: { rec: { id: s.id, vx: s.vx, vz: s.vz }, foe: s.foe, mine: s.mine } }; }
    return this._dx.r;
  },
  view(S, seat) {
    const c = this.cfg(S);
    return { n: S.n, map: S.map, cnt: S.cnt, round: S.round, acc: c.acc, v: c.v, posts: c.posts, st: S.st.map(x => ({ ...x })), turn: S.turn, k: S.k, limit: S.limit, last: S.last, dead: S.dead.slice(), over: S.over, winner: S.winner, msg: S.msg };
  },
  result(S) {
    const sc = Array.from({ length: S.n }, (_, i) => this.left(S, i)), rank = s => S.dead.includes(s) ? S.dead.indexOf(s) - 100 : 0;
    const order = sc.map((_, i) => i).sort((a, b) => (b === S.winner) - (a === S.winner) || rank(b) - rank(a) || sc[b] - sc[a] || a - b);
    return { places: order, draw: S.winner < 0 && sc[order[0]] === sc[order[1]], scores: sc, fmt: sc.map(x => x ? `${x}개 남음` : '탈락') };
  },
};

/* ---------- AI: 후보를 실제 물리로 돌려 보고 고름 → 실력만큼 손이 떨림 ---------- */
function akAi(G, S, seat, lv) {
  const cfg = G.cfg(S), mine = S.st.filter(x => x.own === seat), foes = S.st.filter(x => x.own !== seat), D = AK_R * 2;
  const cand = [];
  for (const m of mine) for (const f of foes) {
    const dx = f.x - m.x, dz = f.z - m.z, d = Math.sqrt(dx * dx + dz * dz), ux = dx / d, uz = dz / d;
    let block = 0; // 가는 길을 막는 알
    for (const o of S.st) { if (o === m || o === f) continue; const px = o.x - m.x, pz = o.z - m.z, al = px * ux + pz * uz; if (al > 0 && al < d - .5 && Math.abs(px * uz - pz * ux) < D) block++; }
    for (const p of cfg.posts) { const px = p.x - m.x, pz = p.z - m.z, al = px * ux + pz * uz; if (al > 0 && al < d && Math.abs(px * uz - pz * ux) < AK_R + AK_PR) block += 2; }
    // 맞은 알이 밀려날 거리(가장자리까지)
    let t = 0; while (t < 25 && !akOut(S.round, f.x + ux * t, f.z + uz * t)) t += .5;
    cand.push({ m, f, d, ux, uz, h: d + t + block * 9 + RNG.float() * 3, need: d + t });
  }
  cand.sort((a, b) => a.h - b.h);
  const top = cand.slice(0, [3, 8, 14, 24][lv]), offs = [[0], [0, .35], [0, .3, -.3], [0, .2, -.2, .5, -.5, .8, -.8]][lv], best = [];
  const myN = mine.length, edge0 = S.st.reduce((a, s) => a + (s.own === seat ? 1 : -1) * Math.min(3, akEdge(S.round, s.x, s.z)), 0);
  for (const c of top) for (const of of offs) {
    const ax = c.f.x - c.uz * of * D * .5 - c.m.x, az = c.f.z + c.ux * of * D * .5 - c.m.z, l = Math.sqrt(ax * ax + az * az);
    const base = Math.sqrt(2 * cfg.acc * c.need) * 1.06;
    for (const pw of lv === 0 ? [1.15] : lv === 1 ? [1, 1.3] : lv === 2 ? [1, 1.2, 1.5] : [.9, 1, 1.1, 1.25, 1.5]) {
      const v = Math.min(cfg.v, base * pw), shot = { id: c.m.id, vx: ax / l * v, vz: az / l * v }, M = akRun(cfg, S.st, shot);
      const foe = M.falls.filter(f => f.own !== seat).length, my = M.falls.length - foe;
      let ed = 0; for (const b of M.b) if (b.on) ed += (b.own === seat ? 1 : -1) * Math.min(3, akEdge(S.round, b.x, b.z));
      const left = {}; M.b.forEach(b => { if (b.on) left[b.own] = 1; });
      let sc = foe * 10 - my * (myN <= 2 ? 16 : 10.5) + (ed - edge0) * .35; if (!left[seat]) sc -= 200; else if (Object.keys(left).length === 1) sc += 300;
      best.push({ ...shot, foe, mine: my, sc });
    }
  }
  best.sort((a, b) => b.sc - a.sc);
  let b = best[0]; if (lv === 0 && best.length > 1 && RNG.chance(.5)) b = RNG.pick(best.slice(0, 4));
  const g = () => (RNG.float() + RNG.float() + RNG.float() - 1.5) / 1.5, na = [.3, .17, .09, 0][lv] * g(), np = 1 + [.4, .28, .15, 0][lv] * g(); // 손 떨림
  const vx = (b.vx - b.vz * na) * np, vz = (b.vz + b.vx * na) * np;
  return { ...b, vx, vz };
}

/* ---------- 3D 화면 ---------- */
const Alk3D = (() => {
  const T = typeof window !== 'undefined' ? window.G3 : null;
  let mode = '3d', ready = false, wrap, canvas, pow, rend, scene, cam, boardG, postG, ringG, arrow, dots, ctx2;
  let V = null, ui = null, anim = null, lastId = null, theta = null, thTo = 0, raf = 0, aim = null, W = 0, H = 0, sig = '', fitKey = '';
  const stones = new Map(); // id → {g, sh, x, z, y, fall}
  const FLOOR = -3.4;
  function canGL() { if (QS.has('no3d') || !T) return false; try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function init() {
    if (ready) return; ready = true;
    wrap = el('div', 'ak-wrap'); wrap.setAttribute('data-live', '1'); canvas = el('canvas'); wrap.appendChild(canvas); pow = el('div', 'ak-pow'); wrap.appendChild(pow);
    mode = canGL() ? '3d' : '2d';
    if (mode === '3d') { try { init3(); } catch (e) { console.error(e); mode = '2d'; canvas.remove(); canvas = el('canvas'); wrap.insertBefore(canvas, pow); } }
    if (mode === '2d') ctx2 = canvas.getContext('2d');
    wrap.addEventListener('pointerdown', down); wrap.addEventListener('pointermove', move); wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', () => { aim = null; kick(); });
    wrap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { fit(); kick(); }).observe(wrap);
  }
  function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  function paintBoard(g, s, map, round) {
    const ice = map === 'ice', gr = g.createLinearGradient(0, 0, s, s);
    if (ice) { gr.addColorStop(0, '#dff4ff'); gr.addColorStop(.5, '#b9e3fa'); gr.addColorStop(1, '#e8f8ff'); } else { gr.addColorStop(0, '#e9bd72'); gr.addColorStop(.5, '#dca957'); gr.addColorStop(1, '#e6b768'); }
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) { // 나뭇결 / 얼음 금
      const y = Math.random() * s; g.strokeStyle = ice ? `rgba(255,255,255,${.1 + Math.random() * .35})` : `rgba(120,72,20,${.03 + Math.random() * .07})`; g.lineWidth = .6 + Math.random() * 2.4; g.beginPath();
      if (ice) { const x = Math.random() * s; g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 220, y + (Math.random() - .5) * 220); } else { g.moveTo(0, y); g.bezierCurveTo(s * .3, y + (Math.random() - .5) * 26, s * .7, y + (Math.random() - .5) * 26, s, y + (Math.random() - .5) * 18); }
      g.stroke();
    }
    const m = s * .045, L = 18, st = (s - m * 2) / L; g.strokeStyle = ice ? 'rgba(40,90,140,.38)' : 'rgba(58,34,8,.62)'; g.lineWidth = s / 620;
    g.save(); if (round) { g.beginPath(); g.arc(s / 2, s / 2, s / 2 - m, 0, 7); g.clip(); }
    for (let i = 0; i <= L; i++) { g.beginPath(); g.moveTo(m + i * st, m); g.lineTo(m + i * st, s - m); g.moveTo(m, m + i * st); g.lineTo(s - m, m + i * st); g.stroke(); }
    g.fillStyle = g.strokeStyle; for (const a of [3, 9, 15]) for (const b of [3, 9, 15]) { g.beginPath(); g.arc(m + a * st, m + b * st, s / 170, 0, 7); g.fill(); }
    g.restore(); if (round) { g.beginPath(); g.arc(s / 2, s / 2, s / 2 - m, 0, 7); g.stroke(); }
  }
  function init3() {
    rend = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); rend.outputColorSpace = T.SRGBColorSpace; rend.setClearColor(0, 0);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, 1, 200);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a7350, 1.75)); const d = new T.DirectionalLight(0xfff2dc, 1.9); d.position.set(-9, 20, 7); scene.add(d);
    const mat = new T.Mesh(new T.CircleGeometry(17, 48), new T.MeshBasicMaterial({ map: tex(256, 256, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 20, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(0,20,18,.55)'); r.addColorStop(.55, 'rgba(0,28,24,.3)'); r.addColorStop(1, 'rgba(0,30,26,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }), transparent: true, depthWrite: false }));
    mat.rotation.x = -Math.PI / 2; mat.position.y = FLOOR; scene.add(mat);
    boardG = new T.Group(); postG = new T.Group(); ringG = new T.Group(); scene.add(boardG, postG, ringG);
    // 조준 화살표: 몸통 + 촉 + 길잡이 점
    arrow = new T.Group(); const am = new T.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: .92, depthTest: false });
    const sh = new T.Mesh(new T.PlaneGeometry(1, 1), am); sh.rotation.x = -Math.PI / 2; const hs = new T.Shape(); hs.moveTo(-.62, 0); hs.lineTo(.62, 0); hs.lineTo(0, 1.05); hs.closePath();
    const hd = new T.Mesh(new T.ShapeGeometry(hs), am); hd.rotation.x = -Math.PI / 2; arrow.add(sh, hd); arrow.userData = { sh, hd, am }; arrow.visible = false; arrow.renderOrder = 5; scene.add(arrow);
    dots = Array.from({ length: 26 }, () => { const m = new T.Mesh(new T.CircleGeometry(.13, 12), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, depthTest: false })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); });
  }
  const shTex = () => shTex.t || (shTex.t = tex(64, 64, (g, s) => { const r = g.createRadialGradient(32, 32, 8, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(.6, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }));
  const stGeo = () => stGeo.g || (stGeo.g = new T.LatheGeometry(Array.from({ length: 19 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 18; return new T.Vector2(Math.max(0, AK_R * Math.pow(Math.max(0, Math.cos(a)), .8)), .3 * Math.sin(a)); }), 40));
  function build() { // 판이 바뀌면 다시 만듦
    const k = [V.map, V.round, V.n, V.cnt].join(); if (k === sig) return; sig = k; theta = null;
    if (mode !== '3d') { build.c2 = document.createElement('canvas'); build.c2.width = build.c2.height = 640; paintBoard(build.c2.getContext('2d'), 640, V.map, V.round); return; }
    [boardG, postG].forEach(G => { [...G.children].forEach(c => { G.remove(c); c.geometry.dispose(); }); });
    const top = new T.MeshStandardMaterial({ map: tex(1024, 1024, (g, s) => paintBoard(g, s, V.map, V.round)), roughness: V.map === 'ice' ? .16 : .55, metalness: 0 }), side = new T.MeshStandardMaterial({ color: V.map === 'ice' ? 0x9fd3ee : 0xb9822f, roughness: .7 });
    const b = V.round ? new T.Mesh(new T.CylinderGeometry(AK_B, AK_B, 2, 72), [side, top, side]) : new T.Mesh(new T.BoxGeometry(AK_B * 2, 2, AK_B * 2), [side, side, top, side, side, side]);
    b.position.y = -1; if (V.round) b.rotation.y = 0; boardG.add(b);
    const u = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ map: shTex(), transparent: true, opacity: .8, depthWrite: false })); u.rotation.x = -Math.PI / 2; u.position.y = FLOOR + .02; boardG.add(u);
    const pm = new T.MeshStandardMaterial({ color: 0x8a4b2a, roughness: .5 }), pc = new T.MeshStandardMaterial({ color: 0xffd166, roughness: .35 });
    V.posts.forEach(p => { const c = new T.Mesh(new T.CylinderGeometry(AK_PR, AK_PR * 1.08, 1.5, 28), pm); c.position.set(p.x, .75, p.z); const h = new T.Mesh(new T.SphereGeometry(AK_PR * .98, 24, 12), pc); h.scale.y = .45; h.position.set(p.x, 1.5, p.z); postG.add(c, h); });
    clearStones();
  }
  function clearStones() { stones.forEach(s => { if (s.g) { scene.remove(s.g, s.sh); s.g.children[0].material.dispose(); } }); stones.clear(); }
  function stone(id, own) {
    let s = stones.get(id); if (s) return s; s = { id, own, x: 0, z: 0, y: 0, fall: null }; stones.set(id, s);
    if (mode === '3d') {
      s.g = new T.Group(); const m = new T.Mesh(stGeo(), new T.MeshStandardMaterial({ color: AK_COL[own], roughness: own === 1 ? .32 : .26, metalness: .02 })); s.g.add(m);
      s.sh = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.MeshBasicMaterial({ map: shTex(), transparent: true, depthWrite: false })); s.sh.rotation.x = -Math.PI / 2; scene.add(s.g, s.sh);
    }
    return s;
  }
  function put(s) {
    if (mode !== '3d') return; s.g.position.set(s.x, s.y + .3, s.z);
    const on = !s.fall, fl = s.fall && s.y < -1.5; s.sh.visible = on || fl; s.sh.position.set(s.x + .12, on ? .015 : FLOOR + .03, s.z + .1); if (s.fall) s.g.rotation.set(s.fall.rx, 0, s.fall.rz); else s.g.rotation.set(0, 0, 0);
  }
  /** 판 상태를 그대로 놓기 */
  function place(list) { const has = new Set(list.map(x => x.id)); list.forEach(x => { const s = stone(x.id, x.own); s.x = x.x; s.z = x.z; s.y = 0; s.fall = null; put(s); }); stones.forEach(s => { if (!has.has(s.id) && !s.fall) { if (s.g) { s.g.visible = s.sh.visible = false; } s.gone = true; } }); }
  function fit() {
    if (!wrap || !wrap.isConnected) return; const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    if (w !== W || h !== H) { W = w; H = h; const dpr = Math.min(2, window.devicePixelRatio || 1); if (mode === '3d') { rend.setPixelRatio(dpr); rend.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } else { canvas.width = w * dpr; canvas.height = h * dpr; } fitKey = ''; }
  }
  function place3(th) { // 카메라: 판 전체가 들어오는 가장 가까운 거리
    const k = [W, H, V && V.round].join();
    if (k !== fitKey) {
      fitKey = k; const elv = (W > H ? 52 : 63) * Math.PI / 180, r = AK_B + .5; fit.elv = elv; let lo = 12, hi = 90; const pts = V && V.round ? Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * r, Math.sin(i * Math.PI / 8) * r]) : [[-r, -r], [r, -r], [-r, r], [r, r]];
      // 거리와 바라보는 곳을 번갈아 맞춤: 판(앞 옆면까지)이 위아래 가운데에 오게
      const P3 = pts.map(([x, z]) => [x, 0, z]).concat(pts.map(([x, z]) => [x, -2, z])); let tz = 0;
      const span = d => { cam.position.set(0, Math.sin(elv) * d, tz + Math.cos(elv) * d); cam.lookAt(0, 0, tz); cam.updateMatrixWorld(); let mx = 0, a = 9, b = -9; P3.forEach(q => { const p = new T.Vector3(...q).project(cam); mx = Math.max(mx, Math.abs(p.x)); a = Math.min(a, p.y); b = Math.max(b, p.y); }); return { mx, a, b }; };
      for (let k = 0; k < 5; k++) { lo = 12; hi = 90; for (let i = 0; i < 16; i++) { const d = (lo + hi) / 2, s = span(d); if (s.mx < .97 && s.b - s.a < 1.9) hi = d; else lo = d; } const s = span(hi); tz += -(s.a + s.b) / 2 * hi * .33; }
      fit.d = hi; fit.tz = tz;
    }
    const e = fit.elv, d = fit.d, c = fit.tz + Math.cos(e) * d; cam.position.set(Math.sin(th) * c, Math.sin(e) * d, Math.cos(th) * c); cam.lookAt(Math.sin(th) * fit.tz, 0, Math.cos(th) * fit.tz); cam.updateMatrixWorld();
  }
  const sc2 = () => Math.min(W, H) / (AK_B * 2 + 3.2);
  /** 판 위 점 → 화면(px, wrap 기준) */
  function toScr(x, z) {
    if (mode === '3d') { const p = new T.Vector3(x, .2, z).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
    const [a, b] = [x * Math.cos(-theta) + z * Math.sin(-theta), -x * Math.sin(-theta) + z * Math.cos(-theta)], k = sc2(); return [W / 2 + a * k, H / 2 + b * k];
  }
  function toWorld(px, py) {
    if (mode === '3d') { const v = new T.Vector3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(cam.position); const t = (.2 - cam.position.y) / v.y; if (t < 0) return null; return [cam.position.x + v.x * t, cam.position.z + v.z * t]; }
    const k = sc2(), a = (px - W / 2) / k, b = (py - H / 2) / k; return [a * Math.cos(theta) + b * Math.sin(theta), -a * Math.sin(theta) + b * Math.cos(theta)];
  }
  /* ---------- 조준 ---------- */
  const canAim = () => !!(V && V.prompt && V.prompt.type === 'flick' && !V.over && !anim && theta === thTo);
  const pullPx = () => clamp(Math.min(W, H) * .27, 62, 120);
  function down(e) {
    if (!canAim()) return; const r = wrap.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let best = null;
    for (const s of V.st) { if (s.own !== V.me) continue; const [x, y] = toScr(s.x, s.z), d = Math.hypot(x - px, y - py); if (!best || d < best.d) best = { d, s }; }
    if (!best || best.d > 46) return; e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch (x) { }
    aim = { id: best.s.id, x: best.s.x, z: best.s.z, sx: e.clientX, sy: e.clientY, p: 0, ux: 0, uz: 0 }; Sound.play('click'); kick();
  }
  function move(e) {
    if (!aim) return; const dx = e.clientX - aim.sx, dy = e.clientY - aim.sy, l = Math.hypot(dx, dy);
    // 화면 끝에 가까운 알은 당길 자리가 모자라니, 그쪽으로 남은 거리만큼만 당겨도 100%가 되게
    const av = l ? Math.min(dx > 0 ? (innerWidth - aim.sx) * l / dx : dx < 0 ? aim.sx * l / -dx : 1e9, dy > 0 ? (innerHeight - aim.sy) * l / dy : dy < 0 ? aim.sy * l / -dy : 1e9) - 12 : 99; aim.p = Math.min(1, l / clamp(av, 40, pullPx()));
    if (l > 3) { const [x, y] = toScr(aim.x, aim.z), w = toWorld(x - dx / l * 40, y - dy / l * 40); if (w) { const wx = w[0] - aim.x, wz = w[1] - aim.z, k = Math.hypot(wx, wz) || 1; aim.ux = wx / k; aim.uz = wz / k; } }
    // 기계 신이 알려 준 방향·세기와 거의 같으면 딱 맞춰 줌
    aim.snap = false; const R = V.dxm && V.dxm.rec; if (R && R.id === aim.id) { const v = Math.hypot(R.vx, R.vz); if (aim.ux * R.vx / v + aim.uz * R.vz / v > .9975 && Math.abs(aim.p - v / V.v) < .06) { aim.ux = R.vx / v; aim.uz = R.vz / v; aim.p = v / V.v; aim.snap = true; } }
    kick();
  }
  function up() {
    const a = aim; aim = null; if (pow) pow.classList.remove('on'); kick(); if (!a || !canAim()) return;
    if (a.p < .1 || (!a.ux && !a.uz)) return; // 조금만 당겼으면 취소
    ui.send({ t: 'flick', id: a.id, vx: a.ux * a.p * V.v, vz: a.uz * a.p * V.v });
  }
  /** 조준선이 처음 닿는 곳 */
  function firstHit(a) {
    let t = 0; const stop = (a.p * V.v) ** 2 / 2 / V.acc, max = Math.min(stop, V.easy ? 40 : 7);
    while (t < max) { t += .1; const x = a.x + a.ux * t, z = a.z + a.uz * t; if (akOut(V.round, x, z)) break; if (V.st.some(s => s.id !== a.id && (s.x - x) ** 2 + (s.z - z) ** 2 < 4 * AK_R * AK_R) || V.posts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (AK_R + AK_PR) ** 2)) break; } return t;
  }
  const powCol = p => p < .45 ? '#4ade80' : p < .75 ? '#ffd166' : '#ff5d5d';
  function guide() {
    const R = !aim && V && V.dxm && V.dxm.rec && canAim() ? V.dxm.rec : null, rs = R && V.st.find(s => s.id === R.id);
    const a = aim && (aim.ux || aim.uz) ? aim : rs ? { id: R.id, x: rs.x, z: rs.z, ux: R.vx / Math.hypot(R.vx, R.vz), uz: R.vz / Math.hypot(R.vx, R.vz), p: Math.hypot(R.vx, R.vz) / V.v, rec: true } : null;
    pow.classList.toggle('on', !!aim); if (aim) { pow.innerHTML = aim.p < .1 ? '놓으면 취소' : `세기 <b style="color:${powCol(aim.p)}">${Math.round(aim.p * 100)}%</b>`; }
    return a;
  }
  function draw3() {
    place3(theta); const a = guide(), my = canAim();
    ringG.visible = my; const mine = my ? V.st.filter(s => s.own === V.me) : [];
    while (ringG.children.length < mine.length) { const m = new T.Mesh(new T.RingGeometry(AK_R * 1.08, AK_R * 1.3, 32), new T.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: .9 })); m.rotation.x = -Math.PI / 2; ringG.add(m); }
    ringG.children.forEach((m, i) => { m.visible = i < mine.length; if (m.visible) { m.position.set(mine[i].x, .03, mine[i].z); m.material.opacity = a && a.id === mine[i].id ? 1 : .45; } });
    arrow.visible = !!a; if (a) {
      const L = 1.3 + a.p * 5.2, { sh, hd, am } = arrow.userData; am.color.set(a.rec || a.snap ? '#b45cff' : powCol(a.p)); arrow.position.set(a.x, .5, a.z); arrow.rotation.y = Math.atan2(-a.ux, -a.uz); sh.scale.set(.42, L - .9, 1); sh.position.set(0, 0, -(AK_R + (L - .9) / 2)); hd.position.set(0, 0, -(AK_R + L - .95));
      const t = firstHit(a); dots.forEach((m, i) => { const q = AK_R + L + .5 + i * .8; m.visible = q < t && !a.rec; if (m.visible) m.position.set(a.x + a.ux * q, .4, a.z + a.uz * q); }); const g = dots[25]; if (V.easy && !a.rec && t < 39) { g.visible = true; g.scale.setScalar(AK_R / .13 * .92); g.material.opacity = .28; g.position.set(a.x + a.ux * t, .42, a.z + a.uz * t); } else g.visible = false;
    } else dots.forEach(m => { m.visible = false; });
    rend.render(scene, cam);
  }
  function draw2() {
    const g = ctx2, dpr = canvas.width / W, k = sc2(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(theta); g.scale(k, k);
    g.save(); if (V.round) { g.beginPath(); g.arc(0, 0, AK_B, 0, 7); g.clip(); } g.drawImage(build.c2, -AK_B, -AK_B, AK_B * 2, AK_B * 2); g.restore();
    V.posts.forEach(p => { g.fillStyle = '#8a4b2a'; g.beginPath(); g.arc(p.x, p.z, AK_PR, 0, 7); g.fill(); g.fillStyle = '#ffd166'; g.beginPath(); g.arc(p.x, p.z, AK_PR * .6, 0, 7); g.fill(); });
    const a = guide(), my = canAim();
    stones.forEach(s => { if (s.gone || (s.fall && s.y < -2.5)) return; const r = AK_R * (s.fall ? Math.max(.2, 1 + s.y / 4) : 1); if (my && s.own === V.me) { g.strokeStyle = '#ffd166'; g.lineWidth = .2; g.beginPath(); g.arc(s.x, s.z, r * 1.2, 0, 7); g.stroke(); } g.fillStyle = AK_COL[s.own]; g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = .06; g.beginPath(); g.arc(s.x, s.z, r, 0, 7); g.fill(); g.stroke(); });
    if (a) { const L = 1.3 + a.p * 5.2; g.strokeStyle = a.rec || a.snap ? '#b45cff' : powCol(a.p); g.lineWidth = .4; g.beginPath(); g.moveTo(a.x + a.ux * AK_R, a.z + a.uz * AK_R); g.lineTo(a.x + a.ux * (AK_R + L), a.z + a.uz * (AK_R + L)); g.stroke(); }
    g.restore();
  }
  /* ---------- 재생 ---------- */
  let lastT = 0;
  function kick() { if (!raf && wrap) { lastT = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (!V || !wrap.isConnected) return; fit(); if (!W) return;
    const dt = lastT ? Math.min(.05, (now - lastT) / 1000) / speedF() : 0; lastT = now; let busy = false;
    if (theta == null) theta = thTo; if (theta !== thTo) { let d = thTo - theta; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const st = dt * 5; if (Math.abs(d) <= st + .001 || TURBO) { theta = thTo; if (ui) setTimeout(() => ui && ui.rerender(), 0); } else theta += Math.sign(d) * Math.max(st * .25, Math.min(st, Math.abs(d) * dt * 6)); busy = true; }
    if (anim) {
      busy = true; anim.acc += dt; const M = anim.M;
      while (anim.acc >= AK_DT && !M.done) { anim.acc -= AK_DT; const h0 = M.hits.length, f0 = M.falls.length; akStep(M); let hv = 0; for (let i = h0; i < M.hits.length; i++) hv = Math.max(hv, M.hits[i].v); if (hv > .6) Sound.dice(M.hits[M.hits.length - 1].p ? 'dw' : 'dd', Math.min(1, .15 + hv / 26)); for (let i = f0; i < M.falls.length; i++) drop(M.falls[i]); }
      M.b.forEach(b => { if (!b.on) return; const s = stones.get(b.id); if (s) { s.x = b.x; s.z = b.z; put(s); } });
      if (M.done && ![...stones.values()].some(s => s.fall && !s.fall.rest)) endAnim();
    }
    stones.forEach(s => { const f = s.fall; if (!f || f.rest) return; busy = true; f.vy -= 42 * dt; s.x += f.vx * dt; s.z += f.vz * dt; s.y += f.vy * dt; f.rx += f.wx * dt; f.rz += f.wz * dt;
      if (s.y < FLOOR) { s.y = FLOOR; if (f.vy < -5) { Sound.dice('df', .5); f.vy *= -.32; f.vx *= .5; f.vz *= .5; f.wx *= .4; f.wz *= .4; } else { f.rest = true; f.rx = Math.round(f.rx / Math.PI) * Math.PI; f.rz = 0; } } put(s); });
    try { mode === '3d' ? draw3() : draw2(); } catch (e) { console.error(e); }
    if (busy || aim) raf = requestAnimationFrame(tick);
  }
  function drop(F) { const s = stones.get(F.id); if (!s) return; s.x = F.x; s.z = F.z; s.fall = { vx: F.vx * .75 + F.x * .12, vz: F.vz * .75 + F.z * .12, vy: 0, rx: 0, rz: 0, wx: clamp(F.vz, -9, 9) || 2, wz: clamp(-F.vx, -9, 9) || 2, rest: false }; UI.float(document.querySelector(`#table [data-seat="${F.own}"]`), '−1', 'bad'); }
  function endAnim() {
    const L = anim.L; anim = null; place(V.st);
    if (L.foe >= 2) UI.fx(L.foe >= 3 ? 'gwang' : 'dan', L.foe >= 3 ? `${L.foe}개 한꺼번에!` : '두 개 한 번에!', '1f4a5'); else if (L.close && !L.foe) UI.banner('아슬아슬!'); else if (L.mine && !L.foe) UI.banner('앗, 내 알이…', 'bad');
    if (ui) ui.rerender();
  }
  function sync(view, u) {
    if (u !== ui) { ui = u; lastId = view.last ? view.last.id : null; anim = null; aim = null; sig = ''; theta = null; if (ready && mode === '3d' && scene) clearStones(); else stones.clear(); }
    V = view; build(); if (V.me >= 0) thTo = akAngle(V.n, V.me); if (theta == null) theta = thTo;
    if (V.last && V.last.id !== lastId) {
      lastId = V.last.id; aim = null;
      if (TURBO) { place(V.st); } else { place(V.last.before); anim = { L: V.last, acc: 0, M: akStart({ acc: V.acc, posts: V.posts, round: V.round }, V.last.before, { id: V.last.pid, vx: V.last.vx, vz: V.last.vz }) }; Sound.dice('dd', .7); }
    } else if (!anim) place(V.st);
    kick();
  }
  return {
    attach(host) { init(); if (host && wrap.parentNode !== host) host.insertBefore(wrap, host.firstChild); fit(); }, sync, busy: () => !!anim, pending: L => !TURBO && !!(L && (L.id !== lastId || anim)), get mode() { return mode; },
    /*<test>*/testShot() { if (!V || !V.prompt || V.prompt.type !== 'flick' || anim) return false; const m = V.st.filter(s => s.own === V.me); if (!m.length) return false; const s = RNG.pick(m), f = RNG.pick(V.st.filter(x => x.own !== V.me)), a = Math.atan2(f.x - s.x, f.z - s.z) + (Math.random() - .5) * .12; const v = V.v * (.5 + Math.random() * .5); ui.send({ t: 'flick', id: s.id, vx: Math.sin(a) * v, vz: Math.cos(a) * v }); return true; }, scr: id => { const s = V.st.find(x => x.id === id), r = wrap.getBoundingClientRect(), [x, y] = toScr(s.x, s.z); return [r.left + x, r.top + y]; }, info: () => ({ theta, thTo, aim, anim: !!anim, W, H, can: canAim() }),/*</test>*/
  };
})();

ALKKAGI.render = function (V, ui) {
  const busy = Alk3D.pending(V.last), my = !!V.prompt && !busy, shown = busy && V.last ? V.last.before : V.st; // 재생이 끝나기 전에는 결과를 미리 보여 주지 않음
  const dead = busy ? [] : V.dead, cnt = s => shown.filter(x => x.own === s).length, turn = busy ? V.last.seat : V.turn;
  const rows = Array.from({ length: V.n }, (_, s) => `<div class="ak-row${s === turn && !V.over ? ' cur' : ''}${dead.includes(s) ? ' dead' : ''}" data-seat="${s}">${img(V.P[s].av)}<div><b>${esc(V.P[s].name)}</b><span class="ak-pips">${Array.from({ length: V.cnt }, (_, i) => `<i style="background:${AK_COL[s]}"${i < cnt(s) ? '' : ' class="off"'}></i>`).join('')}</span></div></div>`).join('');
  const table = `<div class="ak n${V.n}"><div class="ak-rows">${rows}</div><div class="ak-stage" id="ak-host" data-keep="ak-host"></div></div>`;
  let bar = '';
  if (V.over) bar = `<div class="hint-line">${busy ? '또르르…' : '게임 끝!'}</div>`;
  else if (my) {
    if (V.dxm && V.dxm.rec) { const v = Math.round(Math.hypot(V.dxm.rec.vx, V.dxm.rec.vz) / V.v * 100); bar += dxmBox(V.dxm, `<b>보라색 화살표</b> 쪽으로 세기 <b>${v}%</b>${V.dxm.foe ? ` → 상대 알 ${V.dxm.foe}개` : ''}<br>비슷하게 당기면 딱 맞춰 줘요`); }
    bar += `<div class="hint-line">내 알을 <b>누른 채 뒤로 당겼다</b> 놓아요<br><small>많이 당길수록 세게 · 제자리로 돌려 놓으면 취소</small></div>`;
  } else bar = `<div class="hint-line">${busy ? '또르르…' : waitMsg(V)}${V.msg && !busy ? `<br><small>${esc(V.msg)}</small>` : ''}</div>`;
  if (!V.over && V.limit - V.k <= V.n * 5) bar += `<div class="hint-line"><small>남은 튕기기 ${V.limit - V.k}번</small></div>`;
  return { table, bar };
};
ALKKAGI.afterRender = function (V, ui) { const h = document.getElementById('ak-host'); if (h) { Alk3D.attach(h); Alk3D.sync(V, ui); } };
GAMES.alkkagi = ALKKAGI;

const ALKKAGI_RULES = [
  ['목표', '<p>내 바둑알을 튕겨 상대 알을 <b>판 밖으로</b> 떨어뜨려요. 마지막까지 알이 남은 사람이 이겨요. (2~4인)</p>'],
  ['튕기기', '<ol><li>내 차례에 테두리가 빛나는 <b>내 알</b>을 손가락으로 누르고, 보낼 방향의 <b>반대쪽으로 당겨요</b>.</li><li>많이 당길수록 세게 나가요. 화살표가 초록이면 살살, 빨강이면 아주 세게!</li><li>손을 놓으면 튕겨요. 마음이 바뀌면 제자리로 돌려 놓고 떼면 <b>취소</b>돼요.</li></ol><p>한 번 튕기면 다음 사람 차례예요.</p>'],
  ['떨어지기', '<ul><li>알의 <b>한가운데</b>가 판 끝을 넘으면 떨어져요. 끝에 걸쳐 있으면 아직 살아 있어요.</li><li>너무 세게 치면 <b>내 알도</b> 같이 떨어져요!</li><li>마지막 알들이 같은 번에 함께 떨어지면 <b>나중에 떨어진</b> 쪽이 이겨요.</li></ul>'],
  ['판 종류', '<ul><li><b>나무 판</b>: 기본이에요.</li><li><b>기둥 판</b>: 가운데 기둥에 맞으면 튕겨 나와요.</li><li><b>얼음 판</b>: 살살 쳐도 멀리 미끄러져요.</li><li>3명이면 <b>둥근 판</b>에서 해요.</li></ul>'],
  ['끝나지 않으면', '<p>한 사람당 30번씩 튕기고도 안 끝나면, 남은 알이 많은 사람이 이겨요.</p>'],
  ['팁', '<p>정면으로 꽉 맞히면 내 알은 그 자리에 멈추고 상대 알만 날아가요. 비스듬히 맞히면 둘 다 갈라져 나가요. 판 끝에 있는 알부터 노려 보세요.</p>'],
];
