'use strict';
/* =========================================================
   루도 (2~4인): 주사위 1개를 직접 굴려 말 4개를 집에 먼저 넣기
   - 6이 나와야 말이 나감 · 6이면 한 번 더 (6이 3번 연속이면 차례 끝)
   - 상대 말 하나가 있는 칸에 서면 잡아서 집으로 · 잡으면/집에 넣으면 한 번 더
   - 출발칸과 별 칸은 안전 · 내 말 2개 이상 모인 칸도 못 잡음
   - 집에는 딱 맞는 눈으로만 들어감
   주사위 눈은 3D 물리로 굴러 멈춘 대로 (WebGL이 없을 때만 그 순간의 난수)
   ========================================================= */
// 15×15 판의 바깥 길 52칸 (0 = 빨강 출발, 시계 방향)
const LD_TRACK = (() => {
  const T = [];
  for (let x = 1; x <= 5; x++) T.push([x, 6]);
  for (let y = 5; y >= 0; y--) T.push([6, y]);
  T.push([7, 0]);
  for (let y = 0; y <= 5; y++) T.push([8, y]);
  for (let x = 9; x <= 14; x++) T.push([x, 6]);
  T.push([14, 7]);
  for (let x = 14; x >= 9; x--) T.push([x, 8]);
  for (let y = 9; y <= 14; y++) T.push([8, y]);
  T.push([7, 14]);
  for (let y = 14; y >= 9; y--) T.push([6, y]);
  for (let x = 5; x >= 0; x--) T.push([x, 8]);
  T.push([0, 7]); T.push([0, 6]);
  return T;
})();
const LD_START = [0, 13, 26, 39]; // 색마다 출발칸 (빨강·초록·노랑·파랑)
const LD_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]); // 출발칸 + 별 칸
const LD_HOMECOL = [ // 집으로 가는 길 5칸
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
];
const LD_YARD = [[1.5, 1.5], [10.5, 1.5], [10.5, 10.5], [1.5, 10.5]]; // 마당 왼쪽 위 (말 자리 2×2)
const LD_HOMEXY = [[6.35, 7], [7, 6.35], [7.65, 7], [7, 7.65]]; // 가운데 집 (색 쪽 삼각형)
const LD_COL = ['#e63946', '#16a34a', '#f2b705', '#1d70d6'];
const LD_CNAME = ['빨강', '초록', '노랑', '파랑'];
const LD_END = 56; // 0~50 바깥 길 · 51~55 집 길 · 56 집
/** 인원별 색 (2인은 마주 보게) */
const ldColors = n => n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
const ldGlobal = (c, rel) => rel >= 0 && rel <= 50 ? (LD_START[c] + rel) % 52 : -1;
/** 말 위치 → 판 칸(격자) */
function ldCell(c, rel, k) {
  if (rel < 0) { const [x, y] = LD_YARD[c]; return [x + (k % 2) * 2, y + (k >> 1) * 2]; }
  if (rel <= 50) return LD_TRACK[ldGlobal(c, rel)];
  if (rel < LD_END) return LD_HOMECOL[c][rel - 51];
  return LD_HOMEXY[c];
}

const LUDO = {
  id: 'ludo', name: '루도', icon: '1f3c1', color: 'red', minP: 2, maxP: 4, hidden: false, ready: true,
  tag: '2~4인 · 주사위 말판', goal: '내 말을 모두 먼저 가운데 집에 넣기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, cols = ldColors(n), np = o.ldQuick ? 2 : 4;
    const pcs = []; for (let s = 0; s < n; s++) for (let k = 0; k < np; k++) pcs.push({ id: s * 4 + k, own: s, k, rel: -1 });
    const S = { n, np, cols, pcs, turn: RNG.int(n), phase: 'roll', die: 0, roll: null, rollN: 0, sixes: 0, last: null, over: false, winner: -1, msg: '', names: P.map(p => p.name), done: [] };
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저!` }];
    return S;
  },
  next(S) {
    if (S.over) return null;
    if (S.phase === 'move') {
      const L = this.legal(S, S.turn);
      const pr = { seat: S.turn, type: 'move', quiet: true };
      if (L.length === 1) pr.auto = (TURBO ? 30 : 750) + (typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0); // 움직일 말이 하나뿐이면 저절로
      return pr;
    }
    return { seat: S.turn, type: 'roll', quiet: S.sixes > 0 };
  },
  think(pr) { return pr.type === 'roll' ? 600 : 800; },
  aiDelay(S, s, pr) {
    if (pr.type === 'move' && pr.auto != null) return null; // 하나뿐이면 저절로 (AI가 따로 두지 않음)
    const b = TURBO ? 20 : (pr.type === 'roll' ? 550 : 700) * (.85 + RNG.float() * .4);
    return b + (typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0) / speedF();
  },
  /** 말이 갈 곳 (못 가면 null) */
  dest(S, pc, d) {
    if (pc.rel < 0) return d === 6 ? 0 : null;
    if (pc.rel >= LD_END) return null;
    const to = pc.rel + d; return to > LD_END ? null : to;
  },
  /** 움직일 수 있는 말 (같은 칸의 내 말은 하나로) */
  legal(S, seat) {
    if (S.phase !== 'move' || seat !== S.turn) return [];
    const out = [], seen = new Set();
    for (const pc of S.pcs) {
      if (pc.own !== seat || this.dest(S, pc, S.die) == null) continue;
      const key = pc.rel < 0 ? 'y' : String(pc.rel); if (seen.has(key)) continue; seen.add(key);
      out.push(pc.id);
    }
    return out;
  },
  act(S, seat, a) {
    if (S.over || !a) return false;
    if (a.t === 'auto') { if (S.phase !== 'move') return false; const L = this.legal(S, S.turn); if (L.length !== 1) return false; seat = S.turn; a = { t: 'move', pid: L[0] }; }
    if (seat !== S.turn) return false;
    const ev = [], c = S.cols[seat];
    if (a.t === 'roll') {
      if (S.phase !== 'roll') return false;
      const v = Array.isArray(a.vals) && Number.isInteger(a.vals[0]) && a.vals[0] >= 1 && a.vals[0] <= 6 ? a.vals[0] : RNG.int(6) + 1; // 물리 결과 (없으면 지금 이 순간의 난수)
      S.die = v; S.roll = { id: RNG.u32().toString(36), which: [0], vals: [v], tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.rollN, seat };
      S.msg = '';
      if (v === 6) S.sixes++;
      if (S.sixes >= 3) { S.msg = `${S.names[seat]}: 6이 세 번 연속! 이번 차례는 끝`; ev.push({ t: 'toast', x: '6이 세 번 연속이라 차례가 끝나요' }); this.pass(S); S._pause = this.waitMs(700 + ldDiceMs()); return ev; }
      S.phase = 'move';
      if (!this.legal(S, seat).length) {
        S.msg = `${S.names[seat]}: ${v} — 움직일 말이 없어요`;
        if (v === 6) { S.phase = 'roll'; S.rollN++; } else this.pass(S);
        S._pause = this.waitMs(800 + ldDiceMs());
      }
      return ev;
    }
    if (a.t === 'move') {
      if (S.phase !== 'move') return false;
      const pc = S.pcs.find(p => p.id === a.pid);
      if (!pc || pc.own !== seat) return false;
      const to = this.dest(S, pc, S.die); if (to == null) return false;
      const from = pc.rel, path = [];
      if (from < 0) path.push(ldCell(c, 0, 0)); else for (let r = from + 1; r <= to; r++) path.push(ldCell(c, r, pc.k));
      pc.rel = to;
      let again = S.die === 6, cap = [];
      if (to === LD_END) { again = true; ev.push({ t: 'banner', x: '집에 도착!', c: 'good' }, { t: 'sfx', n: 'coin' }); }
      else if (to <= 50) {
        const g = ldGlobal(c, to);
        if (!LD_SAFE.has(g)) {
          const foes = S.pcs.filter(q => q.own !== seat && q.rel >= 0 && q.rel <= 50 && ldGlobal(S.cols[q.own], q.rel) === g);
          const byOwn = {}; foes.forEach(f => (byOwn[f.own] = byOwn[f.own] || []).push(f));
          for (const o in byOwn) if (byOwn[o].length === 1) { const f = byOwn[o][0]; cap.push({ id: f.id, at: ldCell(S.cols[f.own], f.rel, f.k) }); f.rel = -1; }
          if (cap.length) { again = true; ev.push({ t: 'fx', k: 'small', x: '잡았다!', e: '1f4a5' }); }
        }
      }
      if (!cap.length && to !== LD_END) ev.push({ t: 'sfx', n: 'chip' });
      S.last = { id: RNG.u32().toString(36), seat, pid: pc.id, path, cap, from, to };
      S._pause = this.waitMs(TURBO ? 0 : path.length * LD_STEP + 260);
      if (S.pcs.filter(p => p.own === seat).every(p => p.rel === LD_END)) {
        S.over = true; S.winner = seat; ev.push({ t: 'banner', x: `${S.names[seat]} 승리!`, c: 'good' });
        return ev;
      }
      if (again) { S.phase = 'roll'; S.rollN++; if (S.die !== 6) S.sixes = 0; ev.push({ t: 'float', s: seat, x: '한 번 더!', c: 'good' }); }
      else this.pass(S);
      return ev;
    }
    return false;
  },
  waitMs(ms) { return TURBO ? 0 : ms; },
  pass(S) { S.turn = (S.turn + 1) % S.n; S.phase = 'roll'; S.sixes = 0; S.rollN++; },
  ai(S, seat, pr, lv) {
    if (pr.type === 'roll') { if (!TURBO && typeof Dice3D !== 'undefined' && Dice3D.aiThrow(seat, [false], false)) return null; return { t: 'roll' }; }
    const m = ldAi(this, S, seat, lv); return m != null ? { t: 'move', pid: m } : null;
  },
  dxm(S, me, pr) { if (!pr || pr.seat !== me || pr.type !== 'move') return null; const m = ldAi(this, S, me, 3); return m != null ? { rec: m } : null; },
  view(S, seat) {
    return { n: S.n, np: S.np || 4, cols: S.cols.slice(), pcs: S.pcs.map(p => ({ ...p })), turn: S.turn, phase: S.phase, die: S.die, dice: [S.die || 1], roll: S.roll, rollN: S.rollN, rolled: !!(S.roll && S.roll.k === S.rollN),
      sixes: S.sixes, last: S.last, over: S.over, winner: S.winner, msg: S.msg, legal: this.legal(S, seat) };
  },
  result(S) {
    const prog = s => S.pcs.filter(p => p.own === s).reduce((a, p) => a + (p.rel < 0 ? 0 : p.rel + 1), 0);
    const sc = Array.from({ length: S.n }, (_, i) => prog(i));
    const order = sc.map((_, i) => i).sort((a, b) => (b === S.winner) - (a === S.winner) || sc[b] - sc[a] || a - b);
    return { places: order, draw: false, scores: sc };
  },
};
const LD_STEP = 150; // 한 칸 걷는 시간(ms)
const ldDiceMs = () => typeof Dice3D !== 'undefined' && Dice3D.remaining ? Dice3D.remaining() : 0;

/* ---------- AI ---------- */
/** 칸 g(바깥 길)에 있는 seat의 말을 다음 차례에 상대가 잡을 확률 (대략) */
function ldDanger(S, seat, g) {
  if (LD_SAFE.has(g)) return 0;
  let p = 0;
  for (let s = 0; s < S.n; s++) {
    if (s === seat) continue; const c = S.cols[s];
    let hit = 0;
    for (const q of S.pcs) {
      if (q.own !== s) continue;
      if (q.rel < 0) { if (LD_START[c] === g) hit += 1 / 6 / 4; continue; }
      if (q.rel > 50) continue;
      const d = (g - ldGlobal(c, q.rel) + 52) % 52;
      if (d >= 1 && d <= 6 && q.rel + d <= 50) hit += 1 / 6;
    }
    p += Math.min(.5, hit);
  }
  return Math.min(1, p);
}
function ldAi(G, S, seat, lv) {
  const L = G.legal(S, seat); if (!L.length) return null;
  if (L.length === 1) return L[0];
  if (lv === 0 && RNG.chance(.4)) return RNG.pick(L);
  const c = S.cols[seat], strong = lv >= 2;
  let best = null;
  for (const pid of L) {
    const pc = S.pcs.find(p => p.id === pid), to = G.dest(S, pc, S.die);
    let v = (to - Math.max(0, pc.rel)) * .6;
    if (pc.rel < 0) v += 22;
    if (to === LD_END) v += 30;
    else if (to > 50) v += 14 + (pc.rel <= 50 && pc.rel >= 0 ? 6 : 0);
    else {
      const g = ldGlobal(c, to);
      if (!LD_SAFE.has(g)) {
        const foes = S.pcs.filter(q => q.own !== seat && q.rel >= 0 && q.rel <= 50 && ldGlobal(S.cols[q.own], q.rel) === g);
        const by = {}; foes.forEach(f => by[f.own] = (by[f.own] || 0) + 1);
        for (const o in by) if (by[o] === 1) { const f = foes.find(x => x.own === +o); v += 35 + f.rel * .5; }
      } else v += lv >= 1 ? 8 : 3;
      if (S.pcs.some(q => q.own === seat && q.id !== pid && q.rel === to)) v += lv >= 1 ? 5 : 1; // 내 말끼리 모이면 못 잡음
      if (strong) v -= ldDanger(S, seat, g) * (to + 12) * .9;
    }
    if (strong && pc.rel >= 0 && pc.rel <= 50) { const g0 = ldGlobal(c, pc.rel); const alone = S.pcs.filter(q => q.own === seat && q.rel === pc.rel).length === 1; if (alone) v += ldDanger(S, seat, g0) * (pc.rel + 12) * .7; }
    v += RNG.float() * (lv >= 3 ? .01 : strong ? .4 : 2);
    if (!best || v > best.v) best = { v, pid };
  }
  return best.pid;
}

/* ---------- 화면 ---------- */
let ldWalk = { id: null, t0: 0 };
function ldBoard(V, o) {
  const myC = V.me >= 0 && V.me < V.n ? V.cols[V.me] : 0, rot = (3 - myC) * 90; // 내 마당이 왼쪽 아래로 오게 판을 돌림
  const cell = (x, y, cls, fill) => `<rect class="${cls}" x="${x * 10 + .5}" y="${y * 10 + .5}" width="9" height="9" rx="1.6"${fill ? ` fill="${fill}"` : ''}/>`;
  let s = `<svg class="ld-svg" viewBox="-2 -2 154 154"><g transform="rotate(${rot} 75 75)"><rect x="-1" y="-1" width="152" height="152" rx="9" class="ld-bg"/>`;
  const yardXY = [[0, 0], [9, 0], [9, 9], [0, 9]];
  for (let c = 0; c < 4; c++) {
    const [x, y] = yardXY[c], used = V.cols.includes(c);
    s += `<rect x="${x * 10 + 1}" y="${y * 10 + 1}" width="58" height="58" rx="7" fill="${LD_COL[c]}" class="ld-yard${used ? '' : ' off'}"/><rect x="${x * 10 + 9}" y="${y * 10 + 9}" width="42" height="42" rx="6" class="ld-yin"/>`;
    for (let k = 0; k < 4; k++) { const [cx, cy] = ldCell(c, -1, k); s += `<circle cx="${cx * 10 + 5}" cy="${cy * 10 + 5}" r="6.2" fill="${LD_COL[c]}" opacity=".3"/>`; }
  }
  LD_TRACK.forEach(([x, y], g) => {
    const st = LD_START.indexOf(g);
    s += cell(x, y, 'ld-c', st >= 0 ? LD_COL[st] : null);
    if (LD_SAFE.has(g) && st < 0) s += `<path class="ld-star" transform="translate(${x * 10 + 5} ${y * 10 + 5}) scale(.36)" d="M0-10L2.9-4 9.5-3.1 4.7 1.5 5.9 8.1 0 5 -5.9 8.1 -4.7 1.5 -9.5-3.1 -2.9-4Z"/>`;
    if (st >= 0) s += `<path class="ld-arr" transform="translate(${x * 10 + 5} ${y * 10 + 5}) rotate(${[0, 90, 180, 270][st]})" d="M-2.5-3L2.5 0-2.5 3Z"/>`;
  });
  for (let c = 0; c < 4; c++) LD_HOMECOL[c].forEach(([x, y]) => { s += cell(x, y, 'ld-c hc', LD_COL[c]); });
  // 가운데 집 (삼각형 4개)
  const tri = [[60, 60, 60, 90, 75, 75], [60, 60, 90, 60, 75, 75], [90, 60, 90, 90, 75, 75], [60, 90, 90, 90, 75, 75]];
  tri.forEach((t, c) => { s += `<path d="M${t[0]} ${t[1]}L${t[2]} ${t[3]}L${t[4]} ${t[5]}Z" fill="${LD_COL[c]}" class="ld-home"/>`; });
  // 말: 같은 칸끼리 묶어 조금씩 비켜 그림
  const groups = {};
  V.pcs.forEach(p => { const c = V.cols[p.own]; const [x, y] = ldCell(c, p.rel, p.k); const key = p.rel < 0 ? `y${p.id}` : `${x},${y}`; (groups[key] = groups[key] || []).push({ p, x, y }); });
  const last = V.last, walking = o.walk;
  let tokens = '';
  for (const key in groups) {
    const G = groups[key], n = G.length;
    G.forEach((g, i) => {
      const { p } = g; const c = V.cols[p.own];
      const off = n > 1 ? [[-2.2, -2.2], [2.2, 2.2], [2.2, -2.2], [-2.2, 2.2], [0, 0], [0, -3], [0, 3], [-3, 0]][i % 8] : [0, 0];
      const cx = g.x * 10 + 5 + off[0] * (p.rel >= LD_END ? .6 : 1), cy = g.y * 10 + 5 + off[1] * (p.rel >= LD_END ? .6 : 1);
      const tap = o.tap && o.legal.includes(p.id), sel = o.rec === p.id;
      const mover = walking && last && last.pid === p.id;
      const doomedNew = walking && last && last.cap.some(q => q.id === p.id); // 잡힌 말: 걷는 동안은 잡힌 자리에 있다가 집으로
      const delay = walking ? last.path.length * LD_STEP : 0;
      const tf = `translate(${cx} ${cy}) rotate(${-rot})`;
      tokens += `<g class="ld-pc${tap ? ' tap' : ''}${sel ? ' rec' : ''}${doomedNew ? ' back' : ''}" data-pid="${p.id}"${tap ? ` data-act='${JSON.stringify({ t: 'move', pid: p.id })}'` : ''} transform="${tf}"${doomedNew ? ` style="animation-delay:${delay}ms"` : ''}${mover ? ' data-walk="1"' : ''}>
        <circle r="${tap ? 6.4 : 5.4}" class="ld-ring"/><circle r="4.6" fill="${LD_COL[c]}" class="ld-body"/><circle r="1.9" cx="-1.2" cy="-1.3" class="ld-shine"/>${p.own === V.me ? '' : ''}</g>`;
    });
  }
  if (walking && last) last.cap.forEach(q => { const p = V.pcs.find(x => x.id === q.id); if (!p) return; const c = V.cols[p.own]; tokens += `<g class="ld-pc doomed" transform="translate(${q.at[0] * 10 + 5} ${q.at[1] * 10 + 5})" style="animation-delay:${last.path.length * LD_STEP}ms"><circle r="5.4" class="ld-ring"/><circle r="4.6" fill="${LD_COL[c]}"/></g>`; });
  s += tokens + '</g></svg>';
  return s;
}
function ldRender(V, ui) {
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  const diceBusy = !!(D3 && V.roll && D3.pending(V.roll));
  const walk = !TURBO && V.last && ldWalk.id !== 'done:' + V.last.id;
  const myRoll = !!(V.prompt && V.prompt.type === 'roll'), myMove = !!(V.prompt && V.prompt.type === 'move') && !diceBusy;
  const rec = V.dxm && myMove ? V.dxm.rec : null;
  const board = ldBoard(V, { tap: myMove, legal: myMove ? V.legal : [], rec, walk });
  const who = V.turn;
  const rows = Array.from({ length: V.n }, (_, s) => {
    const ps = V.pcs.filter(p => p.own === s), home = ps.filter(p => p.rel === LD_END).length, yard = ps.filter(p => p.rel < 0).length;
    return `<div class="ld-row${s === V.me ? ' me' : ''}${s === who && !V.over ? ' cur' : ''}" data-seat="${s}"><i class="ld-dot" style="background:${LD_COL[V.cols[s]]}"></i>${img(V.P[s].av)}<span class="ld-nm">${esc(V.P[s].name)}</span><span class="ld-cnt">${img('1f3e0', 'ic')}${home}<small>/${V.np}</small></span><span class="ld-cnt y">대기 ${yard}</span></div>`;
  }).join('');
  const info = V.over ? '게임 끝!' : `${esc(V.P[who].name)}${who === V.me ? ' (나)' : ''}${V.sixes ? ` · 6 ×${V.sixes}` : ''}`;
  const table = `<div class="ld"><div class="ld-board">${board}</div><div class="ld-side"><div class="ld-tray" id="ld-host" data-keep="ld-host"></div><div class="ld-info"><i class="ld-dot" style="background:${LD_COL[V.cols[who]]}"></i>${info}</div><div class="ld-rows">${rows}</div></div></div>`;
  let bar = '';
  if (V.over) bar = '';
  else if (myRoll && !diceBusy) {
    if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
    bar += `<div class="hint-line">컵을 <b>잡고 흔들다가 휙</b> 던지거나 버튼을 눌러요${V.sixes ? '<br><b>6!</b> 한 번 더' : ''}<br><small>6이 나와야 마당의 말이 나가요</small></div>` + btn(`${img('1f3b2', 'ic')} 굴리기`, null, 'yellow', { ui: 'throw', big: true });
  } else if (myMove) {
    if (rec != null) bar += dxmBox(V.dxm, '빛나는 <b>말</b>을 움직이는 게 지금 최선이에요');
    bar += `<div class="hint-line"><b>${V.die}</b>! 움직일 <b>말</b>을 눌러요${V.legal.length === 1 ? '<br><small>움직일 말이 하나라 곧 저절로 움직여요</small>' : ''}</div>`;
  } else bar = `<div class="hint-line">${diceBusy ? '데구르르…' : V.msg ? esc(V.msg) : waitMsg(V)}</div>`;
  return { table, bar };
}
LUDO.render = ldRender;
LUDO.afterRender = function (V, ui) {
  const host = document.getElementById('ld-host'), D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  if (host && D3) {
    D3.attach(host);
    const canRoll = V.prompt && V.prompt.type === 'roll';
    D3.sync({ prompt: canRoll ? V.prompt : null, over: V.over, turn: V.turn, round: V.rollN, left: 1, rolled: !!V.roll && (V.rolled || D3.pending(V.roll)), keep: [false], dice: V.dice, roll: V.roll }, ui, { n: 1, noShelf: true, onSettle: () => ui.rerender() });
  }
  // 말 걷기: 지나는 칸을 차례로 (잡힌 말은 걷기가 끝나면 집으로)
  const L = V.last;
  if (!L || TURBO || ldWalk.id === 'done:' + L.id) return;
  const g = document.querySelector(`#table .ld-pc[data-walk="1"]`); if (!g) return;
  const rot = (3 - (V.me >= 0 && V.me < V.n ? V.cols[V.me] : 0)) * 90;
  if (ldWalk.id !== L.id) ldWalk = { id: L.id, t0: performance.now() };
  const pts = L.path.map(([x, y]) => [x * 10 + 5, y * 10 + 5]);
  const start = L.from < 0 ? (() => { const c = V.cols[L.seat], k = V.pcs.find(p => p.id === L.pid).k; const [x, y] = ldCell(c, -1, k); return [x * 10 + 5, y * 10 + 5]; })() : (() => { const c = V.cols[L.seat], k = V.pcs.find(p => p.id === L.pid).k; const [x, y] = ldCell(c, L.from, k); return [x * 10 + 5, y * 10 + 5]; })();
  const all = [start, ...pts];
  const step = () => {
    if (!g.isConnected) return;
    const t = (performance.now() - ldWalk.t0) / LD_STEP, i = Math.min(all.length - 1, Math.floor(t)), f = Math.min(1, t - i);
    const a = all[i], b = all[Math.min(all.length - 1, i + 1)], hop = Math.sin(f * Math.PI) * 3;
    const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f - hop;
    g.setAttribute('transform', `translate(${x} ${y}) rotate(${-rot})`);
    if (t < all.length - 1) { if (Math.floor(t) !== ldWalk.last) { ldWalk.last = Math.floor(t); Sound.play('click'); } requestAnimationFrame(step); }
    else { ldWalk.id = 'done:' + L.id; }
  };
  step();
};
LUDO.onUi = function (n, t, ui) {
  if (n === 'motion') { Sound.play('click'); Dice3D.askPerm(false); return; }
  if (n === 'throw') { Sound.play('click'); if (!(typeof Dice3D !== 'undefined' && Dice3D.throwNow && Dice3D.throwNow())) ui.send({ t: 'roll' }); }
};
GAMES.ludo = LUDO;

const LUDO_RULES = [
  ['목표', '<p>내 색 말 <b>4개</b>(빠른 게임은 2개)를 모두 판 가운데 <b>집</b>에 먼저 넣으면 이겨요. (2~4인)</p>'],
  ['한 차례', '<ol><li>컵을 <b>잡고 흔들다가 휙</b> 던지거나 <b>굴리기</b> 버튼으로 주사위 1개를 굴려요. 나온 눈은 주사위가 실제로 굴러 멈춘 대로예요.</li><li>나온 눈만큼 움직일 <b>말</b>을 눌러요. 움직일 수 있는 말이 하나뿐이면 저절로 움직여요.</li></ol>'],
  ['출발', '<p>말은 처음에 내 색 <b>마당</b>에 있어요. <b>6</b>이 나와야 마당에서 내 색 <b>출발칸</b>으로 나갈 수 있어요.</p>'],
  ['한 번 더', '<ul><li><b>6</b>이 나오면 한 번 더 굴려요. 단, 6이 <b>세 번 연속</b>이면 그 차례는 끝나요.</li><li>상대 말을 <b>잡거나</b>, 내 말을 <b>집에 넣어도</b> 한 번 더!</li></ul>'],
  ['잡기와 안전칸', '<ul><li>상대 말이 <b>혼자</b> 있는 칸에 딱 서면 그 말을 잡아 상대 마당으로 돌려보내요.</li><li><b>출발칸</b>(색칠된 칸)과 <b>별 칸</b>은 안전해서 잡을 수 없어요.</li><li>같은 색 말이 <b>2개 이상</b> 모인 칸도 잡을 수 없어요. (지나가는 건 돼요)</li></ul>'],
  ['집에 들어가기', '<p>판을 한 바퀴 돌면 내 색 <b>집 길</b>(5칸)로 들어가요. 집 길에서는 아무도 못 잡아요. 가운데 집에는 <b>딱 맞는 눈</b>으로만 들어갈 수 있어요.</p>'],
  ['팁', '<p>6이 나오면 새 말을 꺼낼지, 앞선 말을 밀지 고민해 보세요. 상대 말 바로 앞 1~6칸은 잡히기 쉬운 자리예요.</p>'],
];
