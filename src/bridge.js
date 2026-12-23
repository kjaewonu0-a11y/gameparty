'use strict';
/* =========================================================
   뻥쟁이 출렁다리 (2~5인): 나만 보는 주사위로 칸 수를 부르고 여우를 다리 건너편으로
   - 규칙(말 7개, 다리 10칸, 주사위 1·2·3·4·X·X, 차례대로 의심, 계단 점수, 3마리면 승리)은 보드게임 '챠오챠오'를 그대로 따름.
     사용자가 "규칙은 건들지 마"라고 정했으니 말 수·칸 수·움직임을 바꾸지 말 것
   - 이름·캐릭터·그림·글은 이 앱에서 새로 만든 것 (표정은 규칙이 아니라 연기용)
   ========================================================= */
const BR_L = 10, BR_FOX = 7, BR_GOAL = 3, BR_ALL = [1, 2, 3, 4];
const BR_FACE = ['1f610', '1f60e', '1f605', '1f60f'], BR_FN = ['무표정', '여유', '진땀', '씨익'];
const brFace6 = v => v >= 1 && v <= 4 ? v : 0; // 주사위 5·6 = 뻥(X)
const brSum = a => a.reduce((x, y) => x + y, 0);

const BRIDGE = {
  id: 'bridge', name: '뻥쟁이 출렁다리', icon: '1f98a', color: 'red', minP: 2, maxP: 5, defN: 4, hidden: true, ready: true,
  tag: '2~5인 · 속이고 건너기', goal: '들키지 않고 여우 3마리를 먼저 건너보내기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, S = { n, names: P.map(p => p.name), human: P.map(p => p.kind !== 'ai'), local: P.map(p => p.kind === 'local'), lv: P.map(p => p.kind === 'ai' ? p.level ?? 1 : 2), hot: o.mode === 'hot' || P.filter(p => p.kind === 'local').length > 1, online: o.mode === 'online',
      pos: new Array(n).fill(0), left: new Array(n).fill(BR_FOX), step: Array.from({ length: n }, () => []), turn: RNG.int(n), phase: 'roll', die: 0, roll: null, claim: null, ask: -1, pass: new Array(n).fill(false), rev: null, tn: 0, seq: 0, hist: Array.from({ length: n }, () => ({ t: 0, l: 0, c: [0, 0, 0, 0, 0].map(() => [0, 0]), f: [0, 0, 0, 0].map(() => [0, 0]) })), done: false, over: false, msg: '' };
    S._ev = [{ t: 'banner', x: `${P[S.turn].name}부터!` }]; return S;
  },
  /** 의심할 수 있는 사람: 다리(출발점)에 여우가 있거나, 없으면 계단의 여우를 걸 수 있는 사람 */
  canDoubt(S, s) { return S.left[s] > 0 || S.step[s].length > 0; },
  /** s 다음부터 시계 방향으로, 아직 안 물어본 사람. 한 바퀴 돌았으면 -1 */
  after(S, s) { for (let k = 1; k < S.n; k++) { const q = (s + k) % S.n; if (q === S.turn) return -1; if (this.canDoubt(S, q)) return q; } return -1; },
  next(S) {
    if (S.over) return null;
    if (S.phase === 'roll') return { seat: S.turn, type: 'roll' };
    if (S.phase === 'claim') return { seat: S.turn, type: 'claim', quiet: true };
    if (S.phase === 'doubt') return S.hot && S.local[S.ask] ? { seat: null, type: 'doubt', race: { seats: [S.ask] } } : { seat: S.ask, type: 'doubt' }; // 한 기기: 모두 보는 앞에서 정하므로 가리개 없이
    return { seat: null, type: 'show', race: { seats: S.online ? [] : S.human.map((h, s) => h ? s : -1).filter(s => s >= 0) }, quiet: true, auto: Br3D.time(S.rev) + (S.human.some((h, i) => h && this.canDoubt(S, i)) ? (S.rev.who >= 0 ? 1500 : 700) : 300) };
  },
  aiDelay(S, s, pr) { if (pr.type === 'show') return null; if (TURBO) return 12; const k = S.human.some((h, i) => h && this.canDoubt(S, i)) ? 1 : .5; return (pr.type === 'roll' ? 550 + RNG.float() * 300 : pr.type === 'claim' ? 750 + RNG.float() * 700 : 420 + RNG.float() * 750) * k; },
  act(S, seat, a) {
    if (S.over || !a) return false; const N = S.names, ev = [];
    if (S.phase === 'roll') {
      if (a.t !== 'roll' || seat !== S.turn) return false; const v = Array.isArray(a.vals) && a.vals.length === 1 && Number.isInteger(a.vals[0]) && a.vals[0] >= 1 && a.vals[0] <= 6 ? a.vals[0] : RNG.int(6) + 1;
      S.die = v; S.roll = { id: RNG.u32().toString(36), which: [0], vals: [v], tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.tn, seat }; S.phase = 'claim'; S.msg = `${josa(N[seat], '이')} 주사위를 몰래 봤어요`;
      if (S.human[seat]) { if (!TURBO) S._pause = (typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0) / speedF() + 100; } else ev.push({ t: 'sfx', n: 'rattle' }); return ev;
    }
    if (S.phase === 'claim') {
      if (a.t !== 'claim' || seat !== S.turn) return false; const c = a.c | 0, f = a.f | 0; if (!BR_ALL.includes(c) || f < 0 || f > 3) return false;
      S.claim = { c, f, by: seat }; S.phase = 'doubt'; S.pass.fill(false); S.msg = `${N[seat]}: "${c}칸!"`; ev.push({ t: 'sfx', n: 'chip' }); S.ask = this.after(S, seat); if (S.ask < 0) this.resolve(S, ev, -1); return ev;
    }
    if (S.phase === 'doubt') { // 시계 방향으로 한 사람씩. 처음 의심한 사람만 확인
      if (a.t !== 'doubt' || seat !== S.ask) return false; if (a.v) { this.resolve(S, ev, seat); return ev; }
      S.pass[seat] = true; S.ask = this.after(S, seat); ev.push({ t: 'sfx', n: 'click' }); if (S.ask < 0) this.resolve(S, ev, -1); return ev;
    }
    if (S.phase === 'show') { if (a.t !== 'auto' && a.t !== 'next') return false; this.pass(S); return ev; }
    return false;
  },
  /** 결과. who = 의심한 사람(-1 = 모두 믿음) */
  resolve(S, ev, who) {
    const { c, by, f } = S.claim, N = S.names, d = brFace6(S.die), lie = d !== c, mv = []; let won = false;
    const go = (s, k) => { const a = S.pos[s], b = a + k; if (b >= BR_L) { let st = 1; while (S.step.some(x => x.includes(st))) st++; S.step[s].push(st); S.left[s]--; S.pos[s] = 0; mv.push({ s, k: 'cross', a, b: BR_L, st }); if (S.step[s].length >= BR_GOAL) won = true; } else { S.pos[s] = b; mv.push({ s, k: 'go', a, b }); } }; // 건너면 빈 계단 가운데 가장 낮은 칸
    const fall = s => { if (S.left[s] > 0) { const a = S.pos[s]; S.left[s]--; S.pos[s] = 0; mv.push({ s, k: 'fall', a }); } else { const st = Math.min(...S.step[s]); S.step[s].splice(S.step[s].indexOf(st), 1); mv.push({ s, k: 'drop', a: 0, st }); } }; // 다리에 여우가 없으면 계단의 여우가 떨어짐
    if (who < 0) go(by, c); else { const H = S.hist[by]; if (lie) { H.l++; H.c[c][1]++; H.f[f][1]++; fall(by); if (S.left[who] > 0) go(who, c); } else { H.t++; H.c[c][0]++; H.f[f][0]++; fall(who); go(by, c); } }
    S.rev = { id: ++S.seq, c, by, f, who, lie: who < 0 ? null : lie, die: who < 0 ? null : S.die, mv }; S.ask = -1; S.phase = 'show';
    S.msg = who < 0 ? `모두 믿었어요. ${N[by]} ${c}칸 앞으로!` : lie ? `거짓말이었어요! ${N[by]} 풍덩!` : `진짜였어요! ${N[who]} 풍덩!`; ev.push({ t: 'sfx', n: who < 0 ? 'card' : 'flip' }); if (who >= 0) ev.push({ t: 'say', s: who, x: '거짓말!' });
    if (won || S.left.every(x => x <= 0)) S.done = true;
  },
  pass(S) { if (S.done) { S.over = true; return; } do { S.turn = (S.turn + 1) % S.n; } while (!S.left[S.turn]); S.tn++; S.phase = 'roll'; S.claim = null; S.die = 0; S.roll = null; S.pass.fill(false); S.msg = `${S.names[S.turn]}의 차례`; },
  ai(S, seat, pr, lv) { return brAi(this, S, seat, pr, lv); },
  view(S, seat) {
    const me = seat >= 0 && seat < S.n, mineOk = me && seat === S.turn && ['claim', 'doubt', 'show'].includes(S.phase) && !(S.hot && S.phase !== 'claim');
    return { n: S.n, L: BR_L, goal: BR_GOAL, fox: BR_FOX, pos: S.pos.slice(), left: S.left.slice(), step: S.step.map(x => x.slice()), turn: S.turn, tn: S.tn, phase: S.phase, claim: S.claim ? { ...S.claim } : null, can: BR_ALL, mine: mineOk ? S.die : 0, roll: mineOk ? S.roll : null, ask: S.phase === 'doubt' ? S.ask : -1, pass: S.pass.slice(), rev: S.phase === 'show' || S.over ? S.rev : null, hist: S.hist.map(h => [h.t, h.l]), pl: S.claim ? brLie(S, S.turn, S.claim.c, S.claim.f, 1) : 0, hot: S.hot, local: S.local.slice(), over: S.over, msg: S.msg };
  },
  dxm(S, me, pr) {
    if (S.phase === 'doubt' && S.turn !== me) { const lie = brFace6(S.die) !== S.claim.c; return { die: S.die, lie, rec: { t: 'doubt', v: lie ? 1 : 0 } }; }
    if (S.phase === 'claim' && pr && pr.seat === me) return { rec: brAi(this, S, me, pr, 3) }; return null;
  },
  /** 3마리를 먼저 건너보낸 사람이 1등. 아무도 못 했으면 계단 숫자 합이 큰 사람 */
  result(S) {
    const key = s => [S.step[s].length >= BR_GOAL ? 1 : 0, brSum(S.step[s])], cmp = (a, b) => { const x = key(a), y = key(b); return y[0] - x[0] || y[1] - x[1]; };
    const o = [...Array(S.n).keys()].sort(cmp); return { places: o, draw: cmp(o[0], o[1]) === 0, scores: S.step.map((x, s) => brSum(x) + (key(s)[0] ? 100 : 0)), fmt: S.step.map(x => `${x.length}마리 · ${brSum(x)}점`) };
  },
};

/* ---------- AI: 남의 주사위는 보지 않음. 부른 칸 수·지난 거짓말·표정으로 짐작 ---------- */
/** 여우 한 마리를 잃는 아까움 (건너기 = 1) */
function brCost(S, s) { if (!S.left[s]) return S.step[s].length ? 1.1 : 0; const spare = S.left[s] - (BR_GOAL - S.step[s].length); return spare < 0 ? .5 : spare === 0 ? .95 : spare === 1 ? .62 : spare === 2 ? .44 : .33; }
const brVal = (S, s, p) => p >= BR_L ? 1.18 + (S.step[s].length + 1 >= BR_GOAL ? 1.2 : 0) : p / BR_L;
const brRisk = (S, s) => brCost(S, s) + (S.left[s] ? S.pos[s] / BR_L : 0);
/** 진짜 눈이 d일 때 c를 부르는 이득 (h = 누군가 의심할 가능성) */
const brGain = (S, s, c, d, h) => { const up = brVal(S, s, S.pos[s] + c); return c === d ? up + h * .3 + .06 : (1 - h) * up - h * brCost(S, s); };
/** 부른 칸 수가 거짓말일 가능성: 눈마다 뭐라고 부를지 거꾸로 따져 봄 (베이즈) + 지난 버릇 */
function brLie(S, by, c, face, lv) {
  const h = BR_ALL.map(x => brHeat(S, by, x)); let lie = 0, truth = 0;
  for (const [d, w] of [[0, 2], [1, 1], [2, 1], [3, 1], [4, 1]]) { const u = BR_ALL.map((x, i) => Math.exp(brGain(S, by, x, d, h[i]) / .13)), k = u[c - 1] / brSum(u); if (d === c) truth += w * k; else lie += w * k; }
  let x = Math.log((lie + 1e-4) / (truth + 1e-4)); const H = S.hist[by]; if (lv >= 2) x += Math.log((H.l + 5) / (H.t + 5)) * .7 + Math.max(-.8, Math.min(.8, Math.log((H.f[face][1] + 3) / (H.f[face][0] + 3)) * .7 + Math.log((H.c[c][1] + 3) / (H.c[c][0] + 3)) * .5)); // 어려움: 지난 버릇과 표정까지 봄
  return 1 / (1 + Math.exp(-x));
}
/** 내가 이렇게 부르면 누군가 의심할 가능성 */
const BR_HEAT = { 2: [.44, .04], 3: [.27, .035], 4: [.19, .033], 5: [.155, .03] }; // 인원별 [바탕, 칸마다] — AI끼리 돌려서 실제 의심 비율과 맞춤
function brHeat(S, by, c) { let k = 1; for (let s = 0; s < S.n; s++) { if (s === by || !BRIDGE.canDoubt(S, s)) continue; const x = S.pos[by] + c >= BR_L; k *= 1 - Math.max(.03, Math.min(.85, BR_HEAT[S.n][0] + c * BR_HEAT[S.n][1] - brRisk(S, s) * .22 + (x ? .14 : 0) + (x && S.step[by].length + 1 >= BR_GOAL ? .35 : 0))); } return 1 - k; }
function brAi(G, S, seat, pr, lv) {
  if (pr.type === 'roll') return { t: 'roll' }; if (pr.type === 'show') return { t: 'next' }; const nz = pr.type === 'claim' ? [.3, .26, .24, .22][lv] : [.3, .3, .1, .02][lv], R = () => (RNG.float() - .5) * 2 * nz, p = S.pos[seat]; // 부를 때는 일부러 섞어야 안 읽힘
  if (pr.type === 'claim') {
    const d = brFace6(S.die); let best = null;
    if (lv === 0) { const W = [.15, .5, 1.2, 1.8]; let r = RNG.float() * brSum(W), k = 0; while (k < 3 && (r -= W[k]) > 0) k++; best = { c: d && RNG.chance(.88) ? d : k + 1 }; } // 쉬움: 솔직하고, 뻥이면 큰 수를 부름
    else for (const c of BR_ALL) { const u = brGain(S, seat, c, d, brHeat(S, seat, c)) + R(); if (!best || u > best.u) best = { u, c }; }
    const lie = best.c !== d, tell = [.6, .32, .12, 0][lv], f = lie && RNG.chance(tell) ? 2 : !lie && RNG.chance(tell * .8) ? 1 : RNG.int(4); return { t: 'claim', c: best.c, f };
  }
  const { c, f, by } = S.claim, end = S.pos[by] + c >= BR_L, win = end && S.step[by].length + 1 >= BR_GOAL; if (lv === 0) return { t: 'doubt', v: S.left[seat] && RNG.chance(.16 + c * .07 + (end ? .15 : 0) - p / BR_L * .25) ? 1 : 0 };
  const q = Math.max(.03, Math.min(.97, brLie(S, by, c, f, lv) + R() * .6)), foe = (S.pos[by] / BR_L + brCost(S, by)) / Math.max(1, S.n - 1) + (win ? 1.6 : 0);
  let later = 0; for (let s = G.after(S, seat); s >= 0; s = G.after(S, s)) later++; // 뒤에 물어볼 사람이 남았으면 대신 의심해 줄 수도 있음 → 상대가 떨어지는 이득은 그만큼 덜어 셈
  const oth = 1 - Math.pow(.75, later), gain = (S.left[seat] ? brVal(S, seat, p + c) - brVal(S, seat, p) : 0) + foe * (1 - oth * .7); return { t: 'doubt', v: q * gain - (1 - q) * brRisk(S, seat) + R() * .25 > 0 ? 1 : 0 };
}

/* ---------- 출렁다리 그림: 절벽 · 판자 · 밧줄 · 여우 · 잔칫집 계단 (도형만으로 만든 3D, WebGL이 없으면 2D) ---------- */
const BR_COL = ['#e63946', '#2f7bff', '#ffb703', '#06b98a', '#8b4dff'];
const Br3D = (() => {
  const T = typeof window !== 'undefined' ? window.G3 : null, U = 1.5, WY = -4.6, HOP = 270, T_REV = 1100, T_FALL = 1150, T_UP = 620, T_IN = 420, L = BR_L;
  let mode = '3d', ready = false, wrap, canvas, rend, scene, cam, ctx2, V = null, ui = null, W = 0, H = 0, raf = 0, sig = '', lastRev = null, waves = [], anim = null, fitKey = '', root, n = 0, LW = 1, DW = 4, CD = 7.4, K = 5, SD = .8;
  const planks = [], ropes = [], marks = [], drops = [], rings = [], pl = []; let pose = [], queue = [], stairs = [], river, foxIm = null;
  /** 결과 연출 순서 (ms, 빠르기 적용 전): 눈 공개 → 풍덩 → 앞으로 → 다음 여우 */
  function plan(R) {
    let t = R.who >= 0 ? T_REV : 200, mx = 0; const out = [], F = R.mv.filter(m => m.k === 'fall' || m.k === 'drop'), G = R.mv.filter(m => m.k === 'go' || m.k === 'cross');
    F.forEach(m => out.push({ ...m, t, d: T_FALL })); if (F.length) t += T_FALL - 120;
    G.forEach(m => { const h = m.b - m.a, d = h * HOP + (m.k === 'cross' ? T_UP : 0); out.push({ ...m, t, d, h }); mx = Math.max(mx, d); });
    return { out, total: t + mx + T_IN };
  }
  const time = R => R ? plan(R).total : 0;
  const lane = s => ((n - 1) / 2 - (V.hot ? s : (s - Math.max(0, V.me) + n) % n)) * LW, px = p => p * U, deck = p => p <= 0 || p >= L ? 0 : -1.15 * 4 * (p / L) * (1 - p / L);
  const wob = (p, now) => { let y = 0; for (const w of waves) { const t = (now - w.t) / 1000, d = Math.abs(p - w.p); if (t < 0) continue; y -= w.a * Math.exp(-d * .5 - t * 3) * Math.cos(t * 10 - d * .9); } return p <= 0 || p >= L ? 0 : y; };
  const qX = k => -1.15 - k * .62, stepAt = k => [px(L) + 1.75, .2 * k, CD / 2 - .55 - (k - .5) * SD]; // 계단: 앞에서 뒤로 갈수록 높아짐
  function canGL() { if (QS.has('no3d') || !T) return false; try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function init() {
    if (ready) return; ready = true; wrap = el('div', 'br-wrap'); wrap.setAttribute('data-live', '1'); canvas = el('canvas'); wrap.appendChild(canvas); mode = canGL() ? '3d' : '2d';
    if (mode === '3d') { try { init3(); } catch (e) { console.error(e); mode = '2d'; canvas.remove(); canvas = el('canvas'); wrap.appendChild(canvas); } }
    if (mode === '2d') { ctx2 = canvas.getContext('2d'); foxIm = new Image(); foxIm.onload = kick; foxIm.src = IMG['1f98a'] || ''; }
    wrap.addEventListener('pointerup', e => { // 숫자 표지를 눌러도 고를 수 있게
      if (!V || !ui || !V.prompt || V.prompt.type !== 'claim') return; const r = wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = null; V.can.forEach(c => { const q = scr(px(Math.min(L, V.pos[V.me] + c)), deck(V.pos[V.me] + c) + 1, lane(V.me)), d = Math.hypot(q[0] - x, q[1] - y); if (d < 40 && (!b || d < b.d)) b = { d, c }; }); if (b) ui.onUi('n' + b.c);
    });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { fit(); kick(); }).observe(wrap);
  }
  function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  const numTex = (x, bg, ring, ink) => tex(128, 128, g => { g.fillStyle = bg; g.strokeStyle = ring; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.fill(); g.stroke(); g.fillStyle = ink; g.font = `${x > 9 ? 64 : 80}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(x, 64, 70); });
  /** 도형 여러 개를 색을 입혀 하나로 합침 (여우 한 마리 = 그리기 한 번) */
  function merge(parts) {
    const P = [], N = [], C = [], I = [], v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color(); let o = 0;
    for (const [g, p, s, r, c] of parts) {
      const a = g.attributes.position, b = g.attributes.normal, ix = g.index, S = Array.isArray(s) ? s : [s, s, s]; col.set(c); q.setFromEuler(e.set(...(r || [0, 0, 0])));
      for (let i = 0; i < a.count; i++) { v.set(a.getX(i) * S[0], a.getY(i) * S[1], a.getZ(i) * S[2]).applyQuaternion(q); P.push(v.x + p[0], v.y + p[1], v.z + p[2]); v.set(b.getX(i) / S[0], b.getY(i) / S[1], b.getZ(i) / S[2]).normalize().applyQuaternion(q); N.push(v.x, v.y, v.z); C.push(col.r, col.g, col.b); }
      if (ix) for (let i = 0; i < ix.count; i++) I.push(ix.getX(i) + o); else for (let i = 0; i < a.count; i++) I.push(i + o); o += a.count;
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.setIndex(I); return G;
  }
  const geo = {}; // 자주 쓰는 도형
  function init3() {
    rend = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); rend.outputColorSpace = T.SRGBColorSpace; rend.setClearColor(0, 0);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 1, 300); scene.add(new T.HemisphereLight(0xffffff, 0x9a8a70, 2.1)); const d = new T.DirectionalLight(0xfff0d0, 2.1); d.position.set(-8, 16, 12); scene.add(d);
    geo.s = new T.SphereGeometry(1, 14, 10); geo.l = new T.SphereGeometry(1, 8, 6); geo.b = new T.BoxGeometry(1, 1, 1); geo.c = new T.CylinderGeometry(0, 1, 1, 7); geo.y = new T.CylinderGeometry(1, 1, 1, 8); geo.t = new T.TorusGeometry(1, .3, 7, 16); geo.r = new T.CylinderGeometry(1, 1, 1, 5); geo.g = new T.RingGeometry(.82, 1, 36);
    geo.m = new T.MeshLambertMaterial({ vertexColors: true }); geo.w = new T.MeshLambertMaterial({ color: 0xb9803f }); geo.w2 = new T.MeshLambertMaterial({ color: 0x9c6930 }); geo.p = new T.MeshLambertMaterial({ color: 0xd9b67a }); geo.sh = new T.MeshBasicMaterial({ map: tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false }); geo.q = new T.PlaneGeometry(1, 1);
    // 강물
    const wt = tex(256, 256, (g, s) => { g.fillStyle = '#2f9fd0'; g.fillRect(0, 0, s, s); for (let i = 0; i < 46; i++) { const x = Math.random() * s, y = Math.random() * s, w = 18 + Math.random() * 40; g.strokeStyle = `rgba(255,255,255,${.12 + Math.random() * .3})`; g.lineWidth = 2 + Math.random() * 2; for (const ox of [0, -s, s]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + w / 2, y - 7, x + ox + w, y); g.stroke(); } } }); wt.wrapS = wt.wrapT = 1000; wt.repeat.set(9, 7);
    river = new T.Mesh(new T.PlaneGeometry(110, 80), new T.MeshBasicMaterial({ map: wt })); river.rotation.x = -Math.PI / 2; river.position.set(8, WY, -12); scene.add(river);
    root = new T.Group(); scene.add(root); canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  }
  const foxGeo = col => { const O = '#ef8a2e', D = '#5a3420', C = '#fff3df', s = geo.s, l = geo.l, k = geo.c; return merge([[s, [0, .43, 0], [.33, .38, .3], null, O], [s, [.13, .4, 0], [.24, .3, .22], null, C], [s, [.06, .98, 0], [.35, .31, .34], null, O], [s, [.29, .88, 0], [.24, .14, .19], null, C], [l, [.52, .93, 0], [.06, .055, .065], null, '#1d1410'], [l, [.31, 1.05, .15], [.045, .062, .045], null, '#1d1410'], [l, [.31, 1.05, -.15], [.045, .062, .045], null, '#1d1410'],
    [k, [-.02, 1.34, .2], [.13, .34, .1], [.2, 0, .1], O], [k, [-.02, 1.34, -.2], [.13, .34, .1], [-.2, 0, .1], O], [k, [-.03, 1.46, .222], [.07, .16, .06], [.2, 0, .1], D], [k, [-.03, 1.46, -.222], [.07, .16, .06], [-.2, 0, .1], D], [s, [-.46, .5, 0], [.34, .17, .17], [0, 0, -.6], O], [l, [-.7, .68, 0], [.15, .13, .13], null, C], [l, [.12, .07, .16], [.15, .08, .1], null, D], [l, [.12, .07, -.16], [.15, .08, .1], null, D], [l, [.28, .52, .22], [.09, .15, .08], [0, 0, .7], D], [l, [.28, .52, -.22], [.09, .15, .08], [0, 0, .7], D],
    [geo.t, [.02, .72, 0], [.24, .24, .3], [Math.PI / 2, 0, 0], col], [geo.b, [-.16, .62, .22], [.12, .34, .06], [.3, 0, -.5], col]]); };
  function build() { // 인원이 바뀌면 새로 만듦
    const k = [V.n, V.hot].join(); if (k === sig) return; sig = k; n = V.n; LW = n <= 3 ? 1.3 : n === 4 ? 1.12 : 1.02; DW = n * LW + .5; K = n * (BR_GOAL - 1) + 1; CD = Math.max(DW + 3.2, 8); SD = Math.min(.86, (CD - 1.1) / K); fitKey = ''; anim = null; waves = [];
    if (mode !== '3d') { drops.length = 0; for (let i = 0; i < 32; i++) drops.push({ t: -1e9 }); return; }
    pl.forEach(P => { P.a.geometry.dispose(); if (P.tag.material.map) P.tag.material.map.dispose(); }); [...root.children].forEach(c => root.remove(c)); for (const a of [planks, ropes, marks, drops, rings, pl]) a.length = 0; const add = m => { root.add(m); return m; }, box = (m, x, y, z, w, h, d) => { const b = add(new T.Mesh(geo.b, m)); b.position.set(x, y, z); b.scale.set(w, h, d); return b; }, lam = c => new T.MeshLambertMaterial({ color: c });
    const rock = lam(0x9a8468), rock2 = lam(0x857055), grass = lam(0x6cc04f), R = px(L);
    for (const [x0, x1] of [[-7, .62], [R - .62, R + 9]]) { const c = (x0 + x1) / 2, w = x1 - x0; box(rock, c, -3.6, 0, w, 6.8, CD); box(grass, c, -.13, 0, w + .12, .26, CD + .12); const e = x0 < 0 ? x1 : x0, g = x0 < 0 ? -1 : 1; for (let i = 0; i < 7; i++) { const b = box(i % 2 ? rock2 : rock, e + g * .25, -1.2 - i * .55, -CD / 2 + .6 + (i * 2.7) % (CD - 1), 1, .9 + (i % 3) * .4, 1.3); b.rotation.set(i, i * .7, .2); } }
    // 나무 · 잔칫집 · 깃발
    const tree = (x, z, s) => { const m = add(new T.Mesh(merge([[geo.y, [0, .5, 0], [.16, 1, .16], null, '#7a5230'], [geo.c, [0, 1.5, 0], [.95, 1.5, .95], null, '#3f9a4a'], [geo.c, [0, 2.3, 0], [.7, 1.3, .7], null, '#55b85c']]), geo.m)); m.position.set(x, 0, z); m.scale.setScalar(s); };
    tree(-3.6, -CD / 2 + .9, 1.15); tree(-1.4, -CD / 2 + .6, .85); tree(-5.6, -CD / 2 + 1.4, 1.4); tree(R + 7.4, -CD / 2 + .9, 1.25);
    const hs = add(new T.Mesh(merge([[geo.b, [0, .8, 0], [2.6, 1.6, 1.7], null, '#fff0d2'], [geo.b, [0, .08, 0], [2.9, .16, 2], null, '#a39a8c'], [geo.b, [-.5, .6, .87], [.6, 1.1, .06], null, '#8a4f2a'], [geo.b, [.62, .85, .87], [.7, .6, .06], null, '#8a4f2a'], [geo.b, [.62, .85, .9], [.56, .46, .05], null, '#ffe9a8'], [geo.b, [0, 1.75, .55], [3.3, .16, 1.5], [.42, 0, 0], '#4a5a7a'], [geo.b, [0, 1.75, -.55], [3.3, .16, 1.5], [-.42, 0, 0], '#43526f'], [geo.y, [0, 2.08, 0], [.13, 3.3, .13], [0, 0, Math.PI / 2], '#39465f'], [geo.s, [-1.3, 1.35, 1.1], .2, null, '#e63946'], [geo.s, [1.3, 1.35, 1.1], .2, null, '#ffb703'], [geo.s, [0, 1.35, 1.2], .2, null, '#06b98a']]), geo.m)); hs.position.set(R + 5.1, 0, -CD / 2 + 1.7);
    box(geo.w2, R + 3.3, 1.35, CD / 2 - 1.2, .1, 2.7, .1); const fl = add(new T.Mesh(new T.PlaneGeometry(1.7, .85), new T.MeshBasicMaterial({ map: tex(256, 128, (g, w, h) => { g.fillStyle = '#e63946'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '84px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('잔치', w / 2, h / 2 + 6); }), side: T.DoubleSide }))); fl.position.set(R + 4.2, 2.25, CD / 2 - 1.2);
    // 도착 계단: 칸마다 점수 숫자
    const st1 = lam(0xe9dcc3), st2 = lam(0xd6c4a1); for (let i = 1; i <= K; i++) { const [x, h, z] = stepAt(i); box(i % 2 ? st1 : st2, x, h / 2, z, 1.5, h, SD); const m = add(new T.Mesh(geo.q, new T.MeshBasicMaterial({ map: numTex(i, '#fffaf0', '#b9803f', '#5a3a10'), transparent: true }))); m.position.set(x - .62, h + .26, z); m.scale.setScalar(.5); m.userData.bill = true; }
    // 다리: 판자 · 밧줄
    for (let p = 1; p < L; p++) { const m = add(new T.Mesh(geo.b, p % 2 ? geo.w : geo.w2)); m.scale.set(1.16, .15, DW); planks[p] = m; }
    for (const z of [-1, 1]) for (const hi of [0, 1]) for (let p = 0; p < L; p++) { const m = add(new T.Mesh(geo.r, geo.p)); m.userData = { z, hi, p, k: 'h' }; ropes.push(m); }
    for (const z of [-1, 1]) for (let p = 0; p <= L; p++) { const m = add(new T.Mesh(geo.r, p % L ? geo.p : geo.w2)); m.userData = { z, p, k: 'v' }; ropes.push(m); }
    const dm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92 }); for (let i = 0; i < 32; i++) { const m = add(new T.Mesh(geo.l, dm)); m.visible = false; drops.push({ m, t: -1e9 }); }
    for (let i = 0; i < 3; i++) { const m = add(new T.Mesh(geo.g, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }))); m.rotation.x = -Math.PI / 2; m.visible = false; rings.push({ m, t: -1e9 }); }
    for (let c = 1; c <= 4; c++) { const m = add(new T.Mesh(geo.q, new T.MeshBasicMaterial({ map: numTex(c, '#ffd23f', '#fff', '#3a2a10'), transparent: true, depthTest: false }))); m.renderOrder = 8; m.visible = false; marks[c] = m; }
    for (let s = 0; s < n; s++) { const g = foxGeo(BR_COL[s]), mk = () => { const m = add(new T.Mesh(g, geo.m)); m.visible = false; return m; }; const sh = add(new T.Mesh(geo.q, geo.sh)); sh.rotation.x = -Math.PI / 2; const tm = new T.MeshBasicMaterial({ transparent: true, depthTest: false }), tag = add(new T.Mesh(geo.q, tm)); tag.renderOrder = 6; pl[s] = { a: mk(), q: Array.from({ length: 4 }, mk), h: Array.from({ length: BR_GOAL }, mk), sh, tag }; }
  }
  function tagTex(s) { // 머리 위 얼굴 표지 (그 자리의 아바타)
    const k = V.P[s].av + s; if (pl[s].tk === k) return; pl[s].tk = k; const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const im = new Image(), dr = () => { g.clearRect(0, 0, 96, 96); g.fillStyle = '#fff'; g.strokeStyle = BR_COL[s]; g.lineWidth = 9; g.beginPath(); g.arc(48, 48, 42, 0, 7); g.fill(); g.stroke(); if (im.complete && im.naturalWidth) g.drawImage(im, 19, 19, 58, 58); t.needsUpdate = true; kick(); }; im.onload = dr; im.src = IMG[V.P[s].av] || ''; dr(); pl[s].tag.material.map = t; pl[s].tag.material.needsUpdate = true;
  }
  /** 지금 상태 그대로 놓기 */
  function settle() { pose = V.pos.map((p, s) => ({ x: px(p), p, y: 0, z: 0, az: null, rz: 0, rx: 0, s: 1, v: V.left[s] > 0 })); queue = V.left.map(k => Math.max(0, k - 1)); stairs = V.step.map(x => x.slice()); }
  function fit() {
    if (!wrap || !wrap.isConnected) return; const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; if (w === W && h === H) return; W = w; H = h; fitKey = ''; const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (mode === '3d') { rend.setPixelRatio(dpr); rend.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } else { canvas.width = w * dpr; canvas.height = h * dpr; }
  }
  function aimCam() { // 가로 화면은 옆에서, 세로 화면은 출발점 뒤에서 비스듬히
    const k = W + ',' + H + ',' + n; if (k === fitKey) return; fitKey = k; const r = W / H, yaw = r > 1.5 ? .4 : r > 1.1 ? .7 : 1.16, elv = r > 1.5 ? .54 : r > 1.1 ? .56 : .6, dir = new T.Vector3(-Math.sin(yaw) * Math.cos(elv), Math.sin(elv), Math.cos(yaw) * Math.cos(elv)), P = [], R = px(L), v = new T.Vector3(), c = new T.Vector3(R / 2, -.4, 0), rt = new T.Vector3(), up = new T.Vector3(), top = stepAt(K);
    for (const x of [-3.1, 0, R / 2, R]) for (const z of [-DW / 2 - .3, DW / 2 + .3]) for (const y of [x > 1 && x < R - 1 ? -2.6 : -1.5, 2.1]) P.push([x, y, z]); P.push([top[0] + .8, top[1] + 1.9, top[2] - .4], [top[0] + .8, 1.9, CD / 2], [top[0] + .8, -.6, CD / 2]);
    let d = 30; const ex = () => { cam.position.copy(dir).multiplyScalar(d).add(c); cam.lookAt(c); cam.updateMatrixWorld(); let a = 9, b = -9, e = 9, f = -9; for (const q of P) { v.set(...q).project(cam); a = Math.min(a, v.x); b = Math.max(b, v.x); e = Math.min(e, v.y); f = Math.max(f, v.y); } return [a, b, e, f]; };
    for (let i = 0; i < 9; i++) { let lo = 8, hi = 120; for (let j = 0; j < 14; j++) { d = (lo + hi) / 2; const [a, b, e, f] = ex(); if (b - a < 1.94 && f - e < 1.92) hi = d; else lo = d; } d = hi; const [a, b, e, f] = ex(), hh = Math.tan(cam.fov * Math.PI / 360) * d; rt.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); c.addScaledVector(rt, (a + b) / 2 * hh * cam.aspect).addScaledVector(up, (e + f) / 2 * hh); } ex();
    root.children.forEach(m => { if (m.userData.bill) m.quaternion.copy(cam.quaternion); });
  }
  function scr(x, y, z) { if (mode === '3d') { const p = new T.Vector3(x, y, z).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; } const k = k2(); return [(x + 3.6) * k, H * .5 - y * k * .8 + z * k * .16]; }
  const k2 = () => Math.min(W / (px(L) + 8.4), H / 6.5);
  function boom(p, z, now) { // 물보라
    for (let i = 0; i < 16; i++) { const d = drops.reduce((a, b) => a.t < b.t ? a : b), an = i / 16 * 6.28; Object.assign(d, { t: now, x: p, z, vx: Math.cos(an) * (1 + Math.random() * 1.6), vz: Math.sin(an) * (1 + Math.random() * 1.6), vy: 5 + Math.random() * 4.5, r: .1 + Math.random() * .14 }); }
    const rg = rings.length ? rings.reduce((a, b) => a.t < b.t ? a : b) : null; if (rg) Object.assign(rg, { t: now, x: p, z });
    if (Sound.ok()) { Sound.noise(.38, .34, 700, 0, 'lowpass', .6); Sound.noise(.3, .16, 2600, .05); Sound.tone(260, .28, 'sine', .13, .02, 80); }
  }
  /** 연출 한 순간: 여우마다 자리 계산 */
  function run(t, now) {
    for (const m of anim.out) {
      const q = pose[m.s], u = t - m.t; if (u < 0) continue;
      if (m.k === 'fall' || m.k === 'drop') { // 부르르 떨다가 옆으로 튕겨 나가 강에 풍덩 (drop = 계단에 있던 여우)
        const A = 340, e = u - A, up = m.k === 'drop', st = up ? stepAt(m.st) : null;
        if (!m.f0) { m.f0 = 1; if (up) { stairs[m.s] = stairs[m.s].filter(x => x !== m.st); Object.assign(q, { v: true, p: 0, s: .95 }); } if (Sound.ok()) Sound.tone(520, .3, 'triangle', .09, 0, 900); }
        const x0 = up ? st[0] + .2 : px(m.a), y0 = up ? st[1] : 0, z0 = up ? st[2] : lane(m.s); q.az = z0;
        if (u < A) { q.x = x0; q.y = y0 + Math.abs(Math.sin(u / A * 9.4)) * .16; q.rz = Math.sin(u / 26) * .12; continue; }
        if (!m.f1) { m.f1 = 1; if (!up && m.a > 0) waves.push({ p: m.a, t: now, a: .3 }); }
        const s = Math.min(e, 900) / 1000, f = Math.min(1, s * 2), x1 = up ? px(L) - 1.7 : m.a ? px(m.a) : 1.35, z1 = up ? z0 + .6 : DW / 2 + 1; q.x = x0 + (x1 - x0) * f; q.az = z0 + (z1 - z0) * f; q.y = y0 + s * 4.2 - 13.5 * s * s; q.rz = -s * 7; q.rx = s * 3;
        if (!m.f2 && q.y + (up ? 0 : deck(m.a)) < WY - .4) { m.f2 = 1; boom(q.x, q.az, now); q.v = false; } if (u >= m.d) q.v = false;
      } else {
        const i = Math.min(m.h, Math.floor(u / HOP)); if (i > (m.i || 0)) { m.i = i; waves.push({ p: m.a + i, t: now, a: .13 }); if (Sound.ok()) Sound.dice('dw', .32); }
        if (i < m.h) { const a = m.a + i, f = u / HOP - i; q.x = px(a + f); q.p = a + f; q.y = Math.sin(f * Math.PI) * .62; q.rz = Math.sin(f * 6.28) * -.14; q.s = 1; }
        else { q.p = m.b; q.y = 0; q.rz = 0; q.x = px(m.b); if (m.k === 'cross') { const f = clamp((u - m.h * HOP) / T_UP, 0, 1), st = stepAt(m.st); q.x = px(L) + (st[0] + .2 - px(L)) * f; q.az = lane(m.s) + (st[2] - lane(m.s)) * f; q.y = st[1] * f + Math.sin(f * Math.PI) * 1.1; if (f >= 1 && !m.f3) { m.f3 = 1; stairs[m.s].push(m.st); q.v = false; if (Sound.ok()) { Sound.tone(660, .1, 'triangle', .1); Sound.tone(880, .16, 'triangle', .1, .09); } } } }
      }
      const e = t - m.t - m.d; // 다음 여우가 줄에서 나옴
      if (e >= 0 && (m.k === 'fall' || m.k === 'cross') && V.left[m.s] > 0) { const f = clamp(e / T_IN, 0, 1); if (!m.f4) { m.f4 = 1; queue[m.s] = Math.max(0, queue[m.s] - 1); } Object.assign(q, { v: true, p: 0, x: qX(0) * (1 - f), y: Math.sin(f * Math.PI) * .35, az: null, rz: 0, rx: 0, s: .72 + .28 * f }); }
    }
  }
  function seg(m, ax, ay, az, bx, by, bz, r) { const v = seg.v || (seg.v = new T.Vector3()), w = seg.w || (seg.w = new T.Vector3(0, 1, 0)); v.set(bx - ax, by - ay, bz - az); const l = v.length(); m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(w, v.multiplyScalar(1 / l)); }
  function draw3(now) {
    aimCam(); const Y = p => deck(p) + wob(p, now);
    for (let p = 1; p < L; p++) { const m = planks[p]; m.position.set(px(p), Y(p) - .08, 0); m.rotation.z = Math.atan2(Y(p + .4) - Y(p - .4), U * .8); }
    for (const m of ropes) { const u = m.userData, z = u.z * (DW / 2 + .04); if (u.k === 'h') { const h = u.hi ? 1.12 : -.02; seg(m, px(u.p) + (u.p ? 0 : .5), Y(u.p) + h, z, px(u.p + 1) - (u.p + 1 === L ? .5 : 0), Y(u.p + 1) + h, z, u.hi ? .05 : .042); } else { const e = u.p % L === 0, x = px(u.p) + (u.p === 0 ? .5 : e ? -.5 : 0); seg(m, x, Y(u.p) - .1, z, x, Y(u.p) + (e ? 1.42 : 1.12), z, e ? .11 : .03); } }
    for (const d of drops) { const t = (now - d.t) / 1000, y = WY + d.vy * t - 9 * t * t; d.m.visible = t < 1.1 && y > WY - .05; if (d.m.visible) { d.m.position.set(d.x + d.vx * t, y, d.z + d.vz * t); d.m.scale.setScalar(d.r); } }
    for (const d of rings) { const t = (now - d.t) / 1000; d.m.visible = t < 1.2; if (d.m.visible) { d.m.position.set(d.x, WY + .06, d.z); d.m.scale.setScalar(.5 + t * 2.6); d.m.material.opacity = .8 * (1 - t / 1.2); } }
    for (let s = 0; s < n; s++) {
      const q = pose[s], P = pl[s], z = lane(s), zz = q.az == null ? z : q.az; tagTex(s); const by = Y(q.p), y = by + q.y; P.a.visible = q.v; P.a.position.set(q.x, y, zz); P.a.rotation.set(q.rx, 0, q.rz); P.a.scale.setScalar(q.s * 1.06);
      P.sh.visible = q.v && q.az == null && q.y > -.3; P.sh.position.set(q.x, by + .015, z); P.sh.scale.set(1.25, 1, 1); P.tag.visible = q.v && q.y > -1; P.tag.position.set(q.x - .05, y + 2.05, zz); P.tag.quaternion.copy(cam.quaternion); P.tag.scale.setScalar(s === V.turn ? .95 : .7);
      P.q.forEach((m, k) => { m.visible = k < queue[s]; if (m.visible) { m.position.set(qX(k), 0, z + (k % 2 ? .1 : -.06)); m.scale.setScalar(.72); } }); P.h.forEach((m, k) => { const st = stairs[s][k]; m.visible = st != null; if (m.visible) { const a = stepAt(st); m.position.set(a[0] + .2, a[1], a[2]); m.rotation.y = -1.9; m.scale.setScalar(.92); } });
    }
    marks.forEach(m => { m.visible = false; }); const mk = (m, p, s, k, hi) => { const q = Math.min(L, p); m.visible = true; m.position.set(px(q), Y(q) + hi, lane(s)); m.quaternion.copy(cam.quaternion); m.scale.setScalar(k); };
    if (!anim && V.prompt && V.prompt.type === 'claim') V.can.forEach(c => { if (V.pos[V.me] + c <= L) mk(marks[c], V.pos[V.me] + c, V.me, ui.local.brC === c ? 1.35 : .95, 1); }); else if (V.claim && V.phase === 'doubt') mk(marks[V.claim.c], V.pos[V.claim.by] + V.claim.c, V.claim.by, 1.25, 1);
    river.material.map.offset.x = (now / 22000) % 1; rend.render(scene, cam);
  }
  function draw2(now) {
    const g = ctx2, dpr = canvas.width / W, k = k2(), base = H * .5, X = x => (x + 3.6) * k, Yy = (y, z = 0) => base - y * k * .8 + z * k * .16; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = '#2f9fd0'; g.fillRect(0, Yy(-2.7), W, H); g.fillStyle = '#9a8468'; g.fillRect(0, Yy(0) + 8, X(.6), H); g.fillRect(X(px(L) - .6), Yy(0) + 8, W, H); g.fillStyle = '#6cc04f'; g.fillRect(0, Yy(0) - 10, X(.6), 22); g.fillRect(X(px(L) - .6), Yy(0) - 10, W, 22);
    const Y = p => deck(p) + wob(p, now); g.strokeStyle = '#d9b67a'; g.lineWidth = 3; for (const h of [1.1, 0]) { g.beginPath(); for (let p = 0; p <= L; p += .25) g[p ? 'lineTo' : 'moveTo'](X(px(p)), Yy(Y(p) + h)); g.stroke(); }
    for (let p = 1; p < L; p++) { g.fillStyle = p % 2 ? '#b9803f' : '#9c6930'; g.fillRect(X(px(p)) - k * .56, Yy(Y(p)) - 5, k * 1.12, 12 + n * 2); }
    const S2 = i => [px(L) + .5 + (i - .5) * (3.9 / K), .3 * i]; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= K; i++) { const [x, h] = S2(i), w = 3.9 / K * k; g.fillStyle = i % 2 ? '#e9dcc3' : '#d6c4a1'; g.fillRect(X(x) - w / 2, Yy(h), w, Yy(0) - Yy(h) + 4); g.fillStyle = '#5a3a10'; g.font = `${Math.max(9, w * .7)}px Jua, sans-serif`; g.fillText(i, X(x), Yy(h) + w * .55); }
    const fox = (x, y, s, z, sc, rot = 0) => { const r = k * .52 * sc, cx = X(x), cy = Yy(y, z) - r; g.save(); g.translate(cx, cy); g.rotate(-rot); g.fillStyle = BR_COL[s]; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .84, 0, 7); g.fill(); if (foxIm && foxIm.complete && foxIm.naturalWidth) g.drawImage(foxIm, -r * .7, -r * .7, r * 1.4, r * 1.4); g.restore(); };
    for (const s of [...Array(n).keys()].sort((a, b) => lane(a) - lane(b))) { const z = lane(s); for (let i = Math.min(4, queue[s]) - 1; i >= 0; i--) fox(qX(i), 0, s, z, .66); stairs[s].forEach(st => { const [x, h] = S2(st); fox(x, h, s, 0, .62); }); const q = pose[s]; if (q.v) fox(q.x, Y(q.p) + q.y, s, q.az == null ? z : 0, q.s, q.rz); }
    for (const d of drops) { const t = (now - d.t) / 1000; if (t > 1) continue; g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(X(d.x + d.vx * t), Yy(-2.7 + d.vy * t * .5 - 5 * t * t), 4, 0, 7); g.fill(); }
    const mk = (c, p, s, big) => { const q = Math.min(L, p), x = X(px(q)), y = Yy(Y(q) + 1.2, lane(s)); g.fillStyle = '#ffd23f'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, big ? 17 : 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3a2a10'; g.font = `${big ? 22 : 17}px Jua, sans-serif`; g.fillText(c, x, y + 1); };
    if (!anim && V.prompt && V.prompt.type === 'claim') V.can.forEach(c => { if (V.pos[V.me] + c <= L) mk(c, V.pos[V.me] + c, V.me, ui.local.brC === c); }); else if (V.claim && V.phase === 'doubt') mk(V.claim.c, V.pos[V.claim.by] + V.claim.c, V.claim.by, true);
  }
  function kick() { if (!raf && wrap && wrap.isConnected) raf = requestAnimationFrame(step); }
  function step() {
    raf = 0; if (!V || !wrap.isConnected || !W) return; const now = performance.now(); if (anim) { const t = (now - anim.t0) / speedF(); run(Math.min(t, anim.total), now); if (t >= anim.total) { anim = null; settle(); if (ui) setTimeout(() => ui.rerender(), 0); } }
    waves = waves.filter(w => now - w.t < 1800); if (mode === '3d') draw3(now); else draw2(now); if (anim || waves.length || drops.some(d => now - d.t < 1150)) kick();
  }
  function attach(host) { init(); if (wrap.parentNode !== host) host.insertBefore(wrap, host.firstChild); fit(); }
  function sync(view, u) {
    const nu = u !== ui; V = view; ui = u; build(); fit(); if (nu) { lastRev = null; anim = null; }
    if (V.rev && V.rev.id !== lastRev) { const first = lastRev == null && nu; lastRev = V.rev.id; if (!first && !TURBO && pose.length === V.n && V.phase === 'show') { const P = plan(V.rev); anim = { ...P, R: V.rev, t0: performance.now() }; } else { anim = null; settle(); } }
    else if (!anim) settle(); kick();
  }
  const busy = () => !!anim, revealed = () => !anim || (performance.now() - anim.t0) / speedF() > (anim.R.who >= 0 ? 850 : 0);
  return { attach, sync, time, busy, revealed, plan, get mode() { return mode; }, /*<test>*/dbg: () => ({ mode, W, H, anim: !!anim, pose, queue, stairs, tris: rend ? rend.info.render.triangles : 0, calls: rend ? rend.info.render.calls : 0 }),/*</test>*/ };
})();

/* ---------- 화면 ---------- */
const brDie = (v, cls = '') => v ? bluffSvg(v, 'br-d ' + cls) : `<span class="br-d br-q ${cls}">?</span>`;
BRIDGE.render = function (V, ui) {
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null, L = ui.local, pt = V.prompt ? V.prompt.type : null, me = V.me, mine = me === V.turn, X = V.dxm, R = V.phase === 'show' || V.over ? V.rev : null, C = V.claim, N = V.P;
  const rolling = !!(D3 && mine && V.roll && V.phase === 'claim' && D3.pending(V.roll)), shown = !R || Br3D.revealed(), moving = !!R && Br3D.busy(), my = V.mine && !rolling ? V.mine : 0, d6 = brFace6(my), claiming = pt === 'claim' && !rolling;
  if (V.phase !== 'claim' || !mine) { L.brC = null; L.brKey = null; } else if (claiming && L.brKey !== V.tn) { L.brKey = V.tn; L.brC = d6 || null; L.brF = 0; }
  // 연출이 끝나기 전에는 결과가 반영되기 전 모습을 보여 줌
  const mvOf = s => moving ? R.mv.find(x => x.s === s) : null, leftOf = s => { const m = mvOf(s); return V.left[s] + (m && (m.k === 'fall' || m.k === 'cross') ? 1 : 0); }, stepOf = s => { const m = mvOf(s); return m && m.k === 'cross' ? V.step[s].filter(x => x !== m.st) : m && m.k === 'drop' ? [...V.step[s], m.st] : V.step[s]; };
  const chip = s => {
    const lf = leftOf(s), st = stepOf(s).slice().sort((a, b) => a - b), tag = V.phase === 'doubt' && s !== V.turn ? (V.pass[s] ? '<i class="ok">믿음</i>' : s === V.ask ? '<i class="q">고민…</i>' : '') : R && s !== V.turn ? (s === R.who ? '<i class="no">거짓말!</i>' : V.pass[s] ? '<i class="ok">믿음</i>' : '') : C && s === V.turn ? `<i class="cl">${C.c}칸!</i>` : '';
    return `<button class="br-seat${s === V.turn && !V.over ? ' cur' : ''}${s === V.ask ? ' ask' : ''}${s === me ? ' me' : ''}${lf || st.length ? '' : ' out'}" data-seat="${s}" data-ui="p${s}" style="--c:${BR_COL[s]}">${img(N[s].av)}<span><b>${esc(N[s].name)}</b><small>${img('1f98a')}${lf}${Array.from({ length: V.goal }, (_, k) => `<em class="${st[k] ? 'on' : ''}">${st[k] || ''}</em>`).join('')}</small></span>${tag}</button>`;
  };
  const order = V.hot ? [...Array(V.n).keys()] : me >= 0 ? [me, ...others(V, V.n)] : [...Array(V.n).keys()];
  let say = ''; const face = C ? `<span class="br-face">${img(BR_FACE[C.f])}</span>` : '';
  if (V.phase === 'doubt' || (R && !shown)) say = `<div class="br-say${R ? ' wait' : ''}" data-keep="br-say${V.tn}">${img(N[C.by].av)}<div><small>${esc(N[C.by].name)}</small><b>"${C.c}칸!"</b></div>${face}<div class="br-hid${R ? ' shake' : ''}">${brDie(0)}</div></div>`;
  else if (R) { const w = R.who >= 0, t = !w ? '모두 믿었어요' : R.lie ? '거짓말이었어요!' : '진짜였어요!'; say = `<div class="br-say res ${!w ? '' : R.lie ? 'lie' : 'tru'}" data-keep="br-res${R.id}">${img(N[R.by].av)}<div><small>${esc(N[R.by].name)}: "${R.c}칸!"</small><b>${t}</b></div>${w ? brDie(R.die, 'pop') : `<span class="br-hid">${brDie(0)}</span>`}</div>`; }
  else if (V.phase === 'claim' && !mine) say = `<div class="br-say" data-keep="br-th${V.tn}">${img(N[V.turn].av)}<div><small>${esc(N[V.turn].name)}</small><b class="s">주사위를 몰래 봤어요…</b></div><span class="br-hid">${brDie(0)}</span></div>`;
  const tray = mine && (V.phase === 'roll' || V.phase === 'claim');
  const table = `<div class="br n${V.n}"><div class="br-seats">${order.map(chip).join('')}</div><div class="br-scene" id="br-host" data-keep="br-host"></div>${say ? `<div class="br-top">${say}</div>` : ''}<div class="br-tray${tray ? '' : ' off'}" id="br-dice" data-keep="br-dice"></div></div>`;
  let bar = ''; const ask = V.ask, hotAsk = V.hot && V.phase === 'doubt' && V.local[ask], risk = s => V.left[s] ? `맞으면 +${C.c}칸<br>틀리면 풍덩` : '틀리면 계단의<br>내 여우가 풍덩';
  if (V.over) bar = '';
  else if (pt === 'roll') {
    if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
    bar += `<div class="hint-line">주사위를 굴려서 <b>나만</b> 봐요<br><small>1 · 2 · 3 · 4 · 뻥 · 뻥</small></div>` + btn(`${img('1f3b2', 'ic')} 굴리기`, null, 'yellow', { ui: 'throw', big: true });
  } else if (claiming) {
    if (X && X.rec) bar += dxmBox(X, `추천: <b>${X.rec.c}칸</b>이라고 부르기`);
    bar += `<div class="br-my">${brDie(my)}<span>${!d6 ? '<b>뻥!</b> 꼭 거짓말해야 해요' : `진짜는 <b>${d6}칸</b><br><small>거짓말도 돼요</small>`}</span></div><div class="br-ns">${V.can.map(c => `<button class="${L.brC === c ? 'on' : ''}${c === d6 ? ' tr' : ''}" data-ui="n${c}">${c}</button>`).join('')}</div><div class="br-fs">${BR_FACE.map((f, k) => `<button class="${L.brF === k ? 'on' : ''}" data-ui="f${k}" aria-label="${BR_FN[k]}">${img(f)}</button>`).join('')}</div>`;
    bar += btn(L.brC ? `"${L.brC}칸!" 부르기` : '칸 수를 골라요', L.brC ? { t: 'claim', c: L.brC, f: L.brF || 0 } : null, L.brC ? 'yellow' : 'gray', { disabled: !L.brC, big: true });
  } else if (hotAsk) bar = `<div class="hint-line">${img(N[ask].av, 'ic')} <b>${esc(N[ask].name)}</b>, 믿나요?<br><small>주사위는 엿보지 않기!</small></div>` + btn('믿어요', null, 'green', { ui: 'dn', big: true }) + btn('거짓말!', null, 'pink', { ui: 'dy', big: true, sub: risk(ask) });
  else if (pt === 'doubt') {
    if (X) bar += dxmBox(X, `진짜 눈: <b>${brFace6(X.die) || '뻥'}</b> → ${X.lie ? '<b>거짓말</b>이에요!' : '진짜예요'}`);
    bar += `<div class="hint-line"><b>${esc(N[C.by].name)}</b>, ${C.c}칸이 진짜일까요?${V.easy ? `<br><small>거짓말일 가능성 약 ${Math.round(V.pl * 100)}%</small>` : ''}</div>` + btn('믿어요', { t: 'doubt', v: 0 }, 'green', { big: true }) + btn('거짓말!', { t: 'doubt', v: 1 }, 'pink', { big: true, sub: risk(me) });
  } else if (R) bar = `<div class="hint-line">${shown ? esc(V.msg) : '두구두구…'}</div>${pt === 'show' && shown ? btn(V.left.every(x => !x) || V.step.some(x => x.length >= V.goal) ? '결과 보기' : '다음', { t: 'next' }, 'yellow') : ''}`;
  else bar = `<div class="hint-line">${rolling ? '데구르르…' : V.phase === 'doubt' ? `${mine ? `내 주사위: ${V.mine ? brDie(V.mine, 'sm') : '비밀'}<br>` : ''}${ask >= 0 ? `${josa(esc(N[ask].name), '이')} 고민하고 있어요…` : ''}` : waitMsg(V)}</div>`;
  return { table, bar };
};
BRIDGE.afterRender = function (V, ui) {
  const L = ui.local, h = document.getElementById('br-host'); if (h) { Br3D.attach(h); Br3D.sync(V, ui); }
  if (V.phase === 'show' && V.rev && L.brRev !== V.rev.id) { L.brRev = V.rev.id; setTimeout(() => { if (document.getElementById('br-host')) ui.rerender(); }, (TURBO ? 0 : 880) * speedF() + 20); }
  const t = document.getElementById('br-dice'), D3 = typeof Dice3D !== 'undefined' ? Dice3D : null, mine = V.me === V.turn && (V.phase === 'roll' || V.phase === 'claim'); if (!t || !D3 || !mine) return; D3.attach(t); const can = V.prompt && V.prompt.type === 'roll', done = !!V.roll;
  D3.sync({ prompt: can ? V.prompt : null, over: V.over, turn: V.me, round: V.tn, left: done ? 0 : 1, rolled: done, keep: [false], dice: [V.mine || 1], roll: V.roll }, ui, { n: 1, noShelf: true, skin: 'bluff', onSettle: () => ui.rerender() });
};
BRIDGE.onUi = function (n, t, ui, V) {
  const L = ui.local, k = +n[1]; Sound.play('click');
  if (n === 'motion') return Dice3D.askPerm(false); if (n === 'throw') { if (!(typeof Dice3D !== 'undefined' && Dice3D.throwNow && Dice3D.throwNow())) ui.send({ t: 'roll' }); return; }
  if (n === 'dy' || n === 'dn') { const now = performance.now(); if (now - (L.brTap || 0) < 350) return; L.brTap = now; ui.submitAs(V.ask, { t: 'doubt', v: n === 'dy' ? 1 : 0 }); return; }
  if (n[0] === 'p') { const [a, b] = V.hist[k], st = V.step[k]; return UI.toast(`${V.P[k].name}: 들킨 거짓말 ${b}번 · 진짜 ${a}번${st.length ? ` · 계단 ${brSum(st)}점` : ''}`); }
  if (n[0] === 'n' && V.can.includes(k)) L.brC = k; else if (n[0] === 'f') L.brF = k; ui.rerender();
};
GAMES.bridge = BRIDGE;

const BRIDGE_RULES = [
  ['목표', '<p>여우들이 출렁다리를 건너 <b>잔칫집</b>에 가요. 여우는 7마리씩, 다리에는 한 마리씩만 올라가요. 먼저 <b>3마리</b>를 건너보내면 바로 이겨요!</p>'],
  ['몰래 굴리기', '<p>내 차례에 주사위를 굴려 <b>나만</b> 봐요. 눈은 <b>1 · 2 · 3 · 4 · 뻥 · 뻥</b>이에요.</p>'],
  ['부르기', '<p>몇 칸 갈지 <b>1~4칸</b> 중 하나를 불러요. 나온 눈 그대로 불러도 되고, <b>거짓말해도 돼요</b>.</p><ul><li><b>뻥</b>이 나왔으면 반드시 거짓말을 해야 해요.</li><li>표정도 하나 고를 수 있어요. 규칙에는 영향이 없는 연기예요.</li></ul>'],
  ['믿을까, 말까', '<p>다음 사람부터 <b>시계 방향으로 한 명씩</b> 믿을지 말지 정해요. 누군가 <b>거짓말!</b>이라고 하면 바로 주사위를 확인해요.</p><table class="rb-tbl"><tr><td>모두 믿음</td><td>부른 만큼 앞으로. 진짜였는지는 비밀!</td></tr><tr><td>거짓말이었음</td><td>부른 여우가 강에 <b>풍덩</b>. 의심한 사람의 여우가 <b>부른 칸 수만큼</b> 앞으로</td></tr><tr><td>진짜였음</td><td>의심한 사람의 여우가 <b>풍덩</b>. 부른 여우는 부른 만큼 앞으로</td></tr></table>'],
  ['다음 여우와 계단', '<ul><li>건너거나 떨어지면 다음 여우가 바로 출발점에 서요.</li><li>건넌 여우는 빈 <b>계단</b> 가운데 가장 낮은 칸에 서요. 늦게 건널수록 높은 칸이에요.</li><li>남은 여우가 없으면 굴릴 수는 없지만, <b>계단의 여우를 걸고</b> 의심할 수 있어요. 틀리면 그 여우가 떨어져요(앱은 가장 낮은 칸의 여우가 떨어져요).</li></ul>'],
  ['끝', '<p>누군가 3마리를 건너보내면 바로 끝나요. 아무도 못 했는데 여우가 다 떨어졌으면, 내 여우가 선 <b>계단 숫자를 더해</b> 가장 큰 사람이 이겨요.</p>'],
  ['팁', '<ul><li>출발점의 여우는 잃을 게 적어서 의심하기 좋아요. 거의 다 건넌 여우는 조심!</li><li>세 번에 한 번은 뻥이 나와요. 거기에 욕심내는 거짓말까지 더하면 거짓말은 생각보다 많아요.</li><li>얼굴 단추를 누르면 지금까지 들킨 횟수를 볼 수 있어요. 어려움 AI는 내 버릇을 기억해요.</li></ul>'],
];
