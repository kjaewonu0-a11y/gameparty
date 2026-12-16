'use strict';
/* =========================================================
   다이아몬드 게임 (2~6인): 별 모양 판 121칸
   - 한 칸 옆으로 가거나, 구슬 하나를 건너뛰어 빈칸으로 (연달아 여러 번 가능)
   - 남의 진지(내 출발·목표가 아닌 삼각형)에서는 멈출 수 없음 (지나가는 건 돼요)
   - 내 구슬을 모두 맞은편 진지에 먼저 넣으면 승리
   - 목표 진지가 꽉 찼는데 남의 구슬이 끝까지 안 비켜 주면, 내 구슬이 하나라도 들어가 있으면 승리 (버티기 방지)
   ========================================================= */
const DM_R = 4;
const DM_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
// 칸 목록 (축 좌표 q,r / s = -q-r): 큰 삼각형 두 개가 겹친 별
const DM_CELLS = (() => {
  const L = [];
  for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) {
    const s = -q - r;
    const up = q >= -DM_R && r >= -DM_R && s >= -DM_R, dn = q <= DM_R && r <= DM_R && s <= DM_R;
    if (up || dn) L.push([q, r]);
  }
  return L;
})();
const DM_IDX = new Map(DM_CELLS.map(([q, r], i) => [q + ',' + r, i]));
const dmAt = (q, r) => DM_IDX.has(q + ',' + r) ? DM_IDX.get(q + ',' + r) : -1;
/** 칸 → 삼각형 진지 번호 (0 위 · 1 오른쪽 위 · 2 오른쪽 아래 · 3 아래 · 4 왼쪽 아래 · 5 왼쪽 위), 가운데는 -1 */
function dmTip(i) {
  const [q, r] = DM_CELLS[i], s = -q - r;
  if (r < -DM_R) return 0; if (q > DM_R) return 1; if (s < -DM_R) return 2;
  if (r > DM_R) return 3; if (q < -DM_R) return 4; if (s > DM_R) return 5; return -1;
}
const DM_APEX = [[4, -8], [8, -4], [4, 4], [-4, 8], [-8, 4], [-4, -4]].map(([q, r]) => dmAt(q, r));
const dmDist = (a, b) => { const [q1, r1] = DM_CELLS[a], [q2, r2] = DM_CELLS[b]; return (Math.abs(q1 - q2) + Math.abs(r1 - r2) + Math.abs(q1 + r1 - q2 - r2)) / 2; };
/** 진지 t의 칸 (꼭짓점에서 가까운 순) — 6개면 3줄, 10개면 4줄 */
function dmTipCells(t, m) {
  const cells = DM_CELLS.map((_, i) => i).filter(i => dmTip(i) === t).sort((a, b) => dmDist(a, DM_APEX[t]) - dmDist(b, DM_APEX[t]));
  return cells.slice(0, m);
}
const DM_NB = DM_CELLS.map(([q, r]) => DM_DIRS.map(([dq, dr]) => dmAt(q + dq, r + dr)));
const DM_JUMP = DM_CELLS.map(([q, r]) => DM_DIRS.map(([dq, dr]) => dmAt(q + 2 * dq, r + 2 * dr)));
const DM_SEATS = { 2: [3, 0], 3: [3, 5, 1], 4: [3, 4, 0, 1], 5: [3, 4, 5, 0, 1], 6: [3, 4, 5, 0, 1, 2] };
const DM_COL = ['#e63946', '#1d70d6', '#16a34a', '#f2b705', '#9b5de5', '#f77f00'];

/** 구슬 하나가 갈 수 있는 곳: { to: [경로] } (한 칸 이동 + 연속 건너뛰기) */
function dmMoves(S, from, seat) {
  const occ = S.board, home = S.home[seat], goal = S.goal[seat], out = new Map();
  const okStop = i => { const t = dmTip(i); return t < 0 || t === home || t === goal; };
  for (let d = 0; d < 6; d++) { const n = DM_NB[from][d]; if (n >= 0 && occ[n] < 0 && okStop(n)) out.set(n, [from, n]); }
  const seen = new Set([from]), q = [[from, [from]]];
  while (q.length) {
    const [c, path] = q.shift();
    for (let d = 0; d < 6; d++) {
      const mid = DM_NB[c][d], to = DM_JUMP[c][d];
      if (mid < 0 || to < 0 || occ[mid] < 0 || (occ[to] >= 0 && to !== from) || seen.has(to)) continue;
      if (to === from) continue;
      seen.add(to); const p = [...path, to]; q.push([to, p]);
      if (okStop(to) && !out.has(to)) out.set(to, p);
    }
  }
  return out;
}

const DIAMOND = {
  id: 'diamond', name: '다이아몬드 게임', icon: '1f48e', color: 'blue', minP: 2, maxP: 6, hidden: false, ready: true,
  tag: '2~6인 · 구슬 건너뛰기', goal: '내 구슬을 모두 맞은편 진지로 먼저 옮기기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, m = o.dmBig === false ? 6 : 10, tips = DM_SEATS[n];
    const board = new Array(DM_CELLS.length).fill(-1);
    const home = tips.slice(), goal = tips.map(t => (t + 3) % 6);
    home.forEach((t, s) => dmTipCells(t, m).forEach(i => { board[i] = s; }));
    const S = { n, m, board, home, goal, turn: RNG.int(n), over: false, winner: -1, moves: 0, last: null, names: P.map(p => p.name), stall: 0 };
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저!` }];
    return S;
  },
  next(S) { return S.over ? null : { seat: S.turn, type: 'move' }; },
  think() { return 900; },
  aiDelay() { return TURBO ? 20 : 650 * (.85 + RNG.float() * .4); }, // 구슬이 굴러가는 시간은 S._pause로 기다림
  act(S, seat, a) {
    if (S.over || seat !== S.turn || !a || a.t !== 'move') return false;
    const from = a.from | 0, to = a.to | 0;
    if (S.board[from] !== seat) return false;
    const mv = dmMoves(S, from, seat); if (!mv.has(to)) return false;
    const path = mv.get(to);
    S.board[from] = -1; S.board[to] = seat; S.moves++;
    S.last = { id: RNG.u32().toString(36), seat, path };
    const ev = [{ t: 'sfx', n: path.length > 2 ? 'chip' : 'card' }];
    if (path.length > 3) ev.push({ t: 'float', s: seat, x: `${path.length - 1}번 연속 점프!`, c: 'good' });
    S._pause = TURBO ? 0 : path.length * DM_STEP + 150;
    if (this.won(S, seat)) { S.over = true; S.winner = seat; ev.push({ t: 'banner', x: `${S.names[seat]} 승리!`, c: 'good' }); return ev; }
    if (S.moves >= 120 * S.n) { S.over = true; S.winner = this.order(S)[0]; ev.push({ t: 'banner', x: '수가 너무 길어져서 끝! 가장 많이 간 사람 승리', c: 'good' }); return ev; }
    S.turn = (S.turn + 1) % S.n;
    return ev;
  },
  /** 목표 진지에 내 구슬이 다 들어갔는지 (꽉 찼고 내 구슬이 하나라도 있으면 승리 — 버티기 방지) */
  won(S, s) {
    const cells = dmTipCells(S.goal[s], S.m);
    const mine = cells.filter(i => S.board[i] === s).length;
    return mine === S.m || (mine > 0 && cells.every(i => S.board[i] >= 0));
  },
  remain(S, s) { const ap = DM_APEX[S.goal[s]]; let d = 0; S.board.forEach((o, i) => { if (o === s) d += dmDist(i, ap); }); return d; },
  order(S) { const r = Array.from({ length: S.n }, (_, s) => this.remain(S, s)); return r.map((_, s) => s).sort((a, b) => r[a] - r[b] || a - b); },
  ai(S, seat, pr, lv) { return dmAi(S, seat, lv); },
  dxm(S, me, pr) { if (!pr || pr.seat !== me) return null; const a = dmAi(S, me, 3); return a ? { rec: a } : null; },
  view(S, seat) { return { n: S.n, m: S.m, board: S.board.slice(), home: S.home.slice(), goal: S.goal.slice(), turn: S.turn, over: S.over, winner: S.winner, last: S.last, moves: S.moves }; },
  result(S) {
    const rem = Array.from({ length: S.n }, (_, s) => this.remain(S, s));
    const order = this.order(S); if (S.winner >= 0) { order.splice(order.indexOf(S.winner), 1); order.unshift(S.winner); }
    const base = rem.map(x => x); const mx = Math.max(...base);
    return { places: order, draw: false, scores: base.map(r => Math.max(0, mx - r)) };
  },
};
const DM_STEP = 170;

/* ---------- AI ---------- */
function dmAllMoves(S, seat) {
  const L = [];
  S.board.forEach((o, i) => { if (o !== seat) return; dmMoves(S, i, seat).forEach((path, to) => L.push({ from: i, to, path })); });
  return L;
}
function dmAi(S, seat, lv) {
  const L = dmAllMoves(S, seat); if (!L.length) return null;
  const ap = DM_APEX[S.goal[seat]], goalSet = new Set(dmTipCells(S.goal[seat], S.m));
  if (lv === 0 && RNG.chance(.3)) { const m = RNG.pick(L); return { t: 'move', from: m.from, to: m.to }; }
  const mine = () => { const a = []; S.board.forEach((o, i) => { if (o === seat) a.push(i); }); return a; };
  const posVal = cells => { // 낮을수록 좋음: 남은 거리 + 뒤처진 구슬 벌점 + 진지 안 깊숙이
    let d = 0, mx = 0; for (const c of cells) { const x = dmDist(c, ap); d += x; mx = Math.max(mx, x); }
    return d + (lv >= 2 ? mx * .8 : 0);
  };
  const cur = mine(), base = posVal(cur);
  let best = null;
  for (const m of L) {
    const cells = cur.map(c => c === m.from ? m.to : c);
    let v = base - posVal(cells);
    if (goalSet.has(m.to) && !goalSet.has(m.from)) v += 1.2;
    if (goalSet.has(m.from) && !goalSet.has(m.to)) v -= 3;
    if (lv >= 3) { // 내 다음 수까지 (상대는 무시) 한 번 더 내다봄
      S.board[m.from] = -1; S.board[m.to] = seat;
      let b2 = 0; for (const c of cells) dmMoves(S, c, seat).forEach((p, to) => { const cs = cells.map(x => x === c ? to : x); b2 = Math.max(b2, posVal(cells) - posVal(cs)); });
      S.board[m.to] = -1; S.board[m.from] = seat;
      v += b2 * .45;
    }
    v += RNG.float() * (lv >= 3 ? .05 : lv >= 2 ? .3 : 1.2);
    if (!best || v > best.v) best = { v, m };
  }
  return { t: 'move', from: best.m.from, to: best.m.to };
}

/* ---------- 화면 ---------- */
let dmAnim = { id: null, t0: 0 };
const dmXY = i => { const [q, r] = DM_CELLS[i]; return [Math.sqrt(3) * (q + r / 2) * 10, 1.5 * r * 10]; };
function dmBoard(V, o) {
  const myTip = V.me >= 0 && V.me < V.n ? V.home[V.me] : 3, rot = (3 - myTip) * 60;
  let s = `<svg class="dm-svg" viewBox="-150 -150 300 300"><g transform="rotate(${rot})">`;
  // 별 바탕 + 진지 색
  const star = [0, 1, 2, 3, 4, 5].map(t => { const [x, y] = dmXY(DM_APEX[t]); const k = 1.12; return `${x * k},${y * k}`; });
  const hexIn = [[4, -4], [4, 0], [0, 4], [-4, 4], [-4, 0], [0, -4]].map(([q, r]) => { const [x, y] = dmXY(dmAt(q, r)); return [x * 1.12, y * 1.12]; });
  s += `<path class="dm-bg" d="M${star[0]} L${hexIn[0][0]},${hexIn[0][1]} L${star[1]} L${hexIn[1][0]},${hexIn[1][1]} L${star[2]} L${hexIn[2][0]},${hexIn[2][1]} L${star[3]} L${hexIn[3][0]},${hexIn[3][1]} L${star[4]} L${hexIn[4][0]},${hexIn[4][1]} L${star[5]} L${hexIn[5][0]},${hexIn[5][1]} Z"/>`;
  for (let t = 0; t < 6; t++) {
    const owner = V.home.indexOf(t), goalOf = V.goal.indexOf(t), col = owner >= 0 ? DM_COL[owner] : goalOf >= 0 ? DM_COL[goalOf] : null;
    if (!col) continue;
    const cells = DM_CELLS.map((_, i) => i).filter(i => dmTip(i) === t);
    cells.forEach(i => { const [x, y] = dmXY(i); s += `<circle cx="${x}" cy="${y}" r="7.6" fill="${col}" opacity="${owner >= 0 ? .22 : .12}"/>`; });
  }
  const dest = o.dests || new Map();
  DM_CELLS.forEach((_, i) => { const [x, y] = dmXY(i); s += `<circle class="dm-hole" cx="${x}" cy="${y}" r="3.4"/>`; });
  if (V.last && !o.anim) { const p = V.last.path; let d = ''; p.forEach((c, k) => { const [x, y] = dmXY(c); d += (k ? 'L' : 'M') + x + ' ' + y; }); s += `<path class="dm-trail" d="${d}"/>`; }
  V.board.forEach((own, i) => {
    if (own < 0) return; const [x, y] = dmXY(i);
    const tap = o.tap && own === V.me && o.movable.has(i), sel = o.sel === i, rec = o.rec && o.rec.from === i;
    const moving = o.anim && V.last && V.last.path[V.last.path.length - 1] === i;
    s += `<g class="dm-m${tap ? ' tap' : ''}${sel ? ' sel' : ''}${rec ? ' rec' : ''}"${tap ? ` data-ui="dm:${i}"` : ''}${moving ? ' data-mv="1"' : ''} transform="translate(${x} ${y})"><circle r="7.2" class="dm-ring"/><circle r="6" fill="${DM_COL[own]}" class="dm-ball"/><circle r="2.2" cx="-1.8" cy="-2" class="dm-shine"/></g>`;
  });
  dest.forEach((path, to) => { const [x, y] = dmXY(to); const rec = o.rec && o.rec.from === o.sel && o.rec.to === to; s += `<g class="dm-dest${rec ? ' rec' : ''}" data-act='${JSON.stringify({ t: 'move', from: o.sel, to })}'><circle cx="${x}" cy="${y}" r="7.5"/>${path.length > 2 ? `<text x="${x}" y="${y + 3}" text-anchor="middle" transform="rotate(${-rot} ${x} ${y})">${path.length - 1}</text>` : ''}</g>`; });
  return s + '</g></svg>';
}
function dmRender(V, ui) {
  const anim = !TURBO && V.last && dmAnim.id !== 'done:' + V.last.id;
  const myMove = !!(V.prompt && V.prompt.type === 'move') && !anim;
  let sel = myMove ? ui.local.dmSel : null;
  const movable = new Map();
  if (myMove) { const S = { board: V.board, home: V.home, goal: V.goal }; V.board.forEach((o, i) => { if (o === V.me) { const m = dmMoves(S, i, V.me); if (m.size) movable.set(i, m); } }); }
  if (sel != null && !movable.has(sel)) sel = ui.local.dmSel = null;
  const rec = V.dxm && myMove ? V.dxm.rec : null;
  const board = dmBoard(V, { tap: myMove, movable, sel, dests: sel != null ? movable.get(sel) : null, rec, anim });
  const who = V.turn;
  const rows = Array.from({ length: V.n }, (_, s) => {
    const goalCells = dmTipCells(V.goal[s], V.m), inG = goalCells.filter(i => V.board[i] === s).length;
    return `<div class="dm-row${s === V.me ? ' me' : ''}${s === who && !V.over ? ' cur' : ''}" data-seat="${s}"><i class="ld-dot" style="background:${DM_COL[s]}"></i>${img(V.P[s].av)}<span class="ld-nm">${esc(V.P[s].name)}</span><span class="dm-cnt">${inG}<small>/${V.m}</small></span></div>`;
  }).join('');
  const table = `<div class="dm"><div class="dm-board">${board}</div><div class="dm-side"><div class="ld-info"><i class="ld-dot" style="background:${DM_COL[who]}"></i>${V.over ? '게임 끝!' : esc(V.P[who].name) + (who === V.me ? ' (나)' : '')}<small>&nbsp;· ${Math.floor(V.moves / V.n) + 1}바퀴</small></div><div class="dm-rows">${rows}</div></div></div>`;
  let bar = '';
  if (V.over) bar = '';
  else if (myMove) {
    if (rec) bar += dxmBox(V.dxm, '빛나는 <b>구슬</b>을 보라색 <b>자리</b>로 옮기는 게 지금 최선이에요');
    bar += `<div class="hint-line">${sel == null ? '움직일 <b>구슬</b>을 눌러요' : '빛나는 <b>자리</b>를 눌러 옮겨요<br><small>숫자 = 연속 점프 횟수 · 구슬을 다시 누르면 취소</small>'}</div>`;
  } else bar = `<div class="hint-line">${anim ? '데굴데굴…' : waitMsg(V)}</div>`;
  return { table, bar };
}
DIAMOND.render = dmRender;
DIAMOND.afterRender = function (V, ui) {
  if (!(V.prompt && V.prompt.type === 'move')) ui.local.dmSel = null;
  const L = V.last; if (!L || TURBO || dmAnim.id === 'done:' + L.id) return;
  const g = document.querySelector('#table .dm-m[data-mv="1"]'); if (!g) return;
  if (dmAnim.id !== L.id) dmAnim = { id: L.id, t0: performance.now() };
  const pts = L.path.map(dmXY);
  const step = () => {
    if (!g.isConnected) return;
    const t = (performance.now() - dmAnim.t0) / DM_STEP, i = Math.min(pts.length - 1, Math.floor(t)), f = Math.min(1, t - i);
    const a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)], hop = Math.sin(f * Math.PI) * (L.path.length > 2 ? 9 : 3);
    g.setAttribute('transform', `translate(${a[0] + (b[0] - a[0]) * f} ${a[1] + (b[1] - a[1]) * f - hop})`);
    if (t < pts.length - 1) { if (Math.floor(t) !== dmAnim.last) { dmAnim.last = Math.floor(t); Sound.play('click'); } requestAnimationFrame(step); }
    else { dmAnim.id = 'done:' + L.id; ui.rerender(); }
  };
  step();
};
DIAMOND.onUi = function (n, t, ui) {
  if (n.startsWith('dm:')) { const i = +n.slice(3); ui.local.dmSel = ui.local.dmSel === i ? null : i; Sound.play('click'); ui.rerender(); }
};
GAMES.diamond = DIAMOND;

const DIAMOND_RULES = [
  ['목표', '<p>내 색 구슬을 모두 <b>맞은편 진지</b>(별의 반대쪽 뾰족한 삼각형)로 먼저 옮기면 이겨요. (2~6인)</p>'],
  ['움직이기', '<ul><li>한 번에 구슬 하나를 움직여요.</li><li><b>한 칸</b>: 바로 옆 빈칸으로.</li><li><b>건너뛰기</b>: 바로 옆 구슬(누구 것이든) 하나를 넘어 그 너머 빈칸으로. 또 넘을 수 있으면 <b>연달아</b> 계속 건너뛸 수 있어요.</li><li>구슬은 잡히지 않아요.</li></ul>'],
  ['진지 규칙', '<p>내 출발 진지와 목표 진지가 아닌 <b>남의 진지</b>에서는 멈출 수 없어요. (건너뛰며 지나가는 건 괜찮아요)</p>'],
  ['버티기 방지', '<p>목표 진지가 꽉 찼는데 남의 구슬이 끝까지 안 비켜 주면, 내 구슬이 하나라도 들어가 있을 때 <b>내가 이긴 걸로</b> 해요.</p>'],
  ['하는 법', '<p>구슬을 누르면 갈 수 있는 자리가 빛나요. 자리의 숫자는 <b>연속 점프 횟수</b>예요. 빛나는 자리를 누르면 옮겨요.</p>'],
  ['팁', '<p>긴 사다리처럼 구슬을 줄지어 두면 한 번에 멀리 점프할 수 있어요. 뒤처진 구슬이 하나만 남지 않게 함께 움직이세요.</p>'],
];
