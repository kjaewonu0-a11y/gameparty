'use strict';
/* =========================================================
   윷놀이: 개인전(2~4인) · 2:2 팀전(4인)
   말판 29칸: 바깥 20칸 + 지름길 두 줄(가운데 '방'에서 만남)
   윷가락은 3D 물리로 던져 떨어진 모양이 결과 (3D가 없을 때만 가락마다 1/2 난수)
   ========================================================= */
const YUT_NAME = { '-1': '뒷도', 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모' };
// 칸 번호: 바깥 0~19 (0 = 참먹이·출발), 20·21 = 오른쪽 위 → 방 지름길, 22 = 방(가운데), 23·24 = 방 → 왼쪽 아래, 25·26 = 왼쪽 위 → 방, 27·28 = 방 → 참먹이
const YP = {
  O: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 0],
  A: [0, 1, 2, 3, 4, 5, 20, 21, 22, 23, 24, 15, 16, 17, 18, 19, 0],
  B: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 26, 22, 27, 28, 0],
  AC: [0, 1, 2, 3, 4, 5, 20, 21, 22, 27, 28, 0],
};
const YUT_XY = (() => { // 말판 좌표 (400×400)
  const P = {}, s = 64; for (let k = 0; k <= 5; k++) { P[k] = [360, 360 - s * k]; P[5 + k] = [360 - s * k, 40]; P[10 + k] = [40, 40 + s * k]; P[(15 + k) % 20] = [40 + s * k, 360]; }
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  P[20] = lerp(P[5], [200, 200], 1 / 3); P[21] = lerp(P[5], [200, 200], 2 / 3); P[22] = [200, 200]; P[23] = lerp([200, 200], P[15], 1 / 3); P[24] = lerp([200, 200], P[15], 2 / 3);
  P[25] = lerp(P[10], [200, 200], 1 / 3); P[26] = lerp(P[10], [200, 200], 2 / 3); P[27] = lerp([200, 200], P[0], 1 / 3); P[28] = lerp([200, 200], P[0], 2 / 3);
  return P;
})();
/** 결과 → 이동 칸 수 */
const yutSteps = r => r === -1 ? -1 : r;
/** 윷가락 4개(배가 위면 true, 0번이 뒷도 표시 가락)로 결과 */
function yutResult(up) { const n = up.filter(Boolean).length; if (n === 1 && up[0]) return -1; return n === 0 ? 5 : n; }

function yutMove(pc, k) {
  // pc: {path, i, home(완주)} → 새 위치 (갈림길에 '멈춰 있으면' 지름길로)
  let path = pc.path, i = pc.i;
  if (k > 0) {
    if (path === 'O' && i === 5) path = 'A';
    else if (path === 'O' && i === 10) path = 'B';
    else if (path === 'A' && i === 8) path = 'AC';
  }
  const P = YP[path];
  if (k < 0) { // 뒷도: 한 칸 뒤로. 도 자리에서 뒤로 가면 참먹이(한 바퀴 돈 셈이라 다음에 무엇이 나오든 바로 남)
    if (i <= 0) return null;
    if (i === 1) return { path: 'O', i: YP.O.length - 1 };
    return { path: i - 1 <= 5 ? 'O' : path, i: i - 1 };
  }
  if (pc.i === P.length - 1 || i + k > P.length - 1) return { path, i: P.length, home: true }; // 참먹이를 지나면 완주
  return { path, i: i + k };
}
const yutNode = pc => pc.home ? -2 : YP[pc.path][pc.i];


function makeYut(cfg) {
  const G = {
    id: cfg.id, name: cfg.name, icon: '1f40e', color: cfg.color, minP: cfg.minP, maxP: cfg.maxP, hidden: false, ready: true, team: !!cfg.team,
    tag: cfg.tag, goal: cfg.team ? '우리 팀 말 4개를 먼저 다 내보내기' : '내 말 4개를 먼저 다 내보내기', payout: cfg.team ? '이긴 팀 판돈 × 2' : '1등 판돈 × 인원 수',
    setup(P) {
      const n = P.length, team = !!cfg.team, owners = team ? 2 : n; // 말 주인: 팀 또는 사람
      const pieces = []; for (let w = 0; w < owners; w++) for (let k = 0; k < 4; k++) pieces.push({ id: w * 4 + k, own: w, out: true, path: 'O', i: 0, home: false });
      const S = { n, team, owners, pieces, turn: RNG.int(n), res: [], phase: 'throw', throwN: 0, over: false, winner: -1, last: null, thr: null, names: P.map(p => p.name) };
      S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저!` }];
      return S;
    },
    ownerOf(S, seat) { return S.team ? seat % 2 : seat; },
    next(S) { if (S.over) return null; return { seat: S.turn, type: S.phase, quiet: S.phase === 'move' || S.throwN > 0 }; },
    think(pr) { return pr.type === 'throw' ? 700 : 900; },
    aiDelay(S, s, pr) { const b = TURBO ? 30 : (pr.type === 'throw' ? 600 : 850) * (.85 + RNG.float() * .4); const busy = typeof Yut3D !== 'undefined' ? Yut3D.remaining() : 0; return b + busy / speedF(); },
    canMove(S, pc, r) { if (pc.home) return false; if (pc.out) return r > 0; return !!yutMove(pc, yutSteps(r)); },
    /** 할 수 있는 이동 (같은 칸에 업힌 말·대기 말은 하나로) */
    legal(S, seat) {
      const ow = this.ownerOf(S, seat), out = [];
      S.res.forEach((r, ri) => {
        const seen = new Set();
        for (const pc of S.pieces) {
          if (pc.own !== ow || !this.canMove(S, pc, r)) continue;
          const key = pc.out ? 'out' : yutNode(pc); if (seen.has(key)) continue; seen.add(key);
          out.push({ ri, pid: pc.id });
        }
      });
      return out;
    },
    act(S, seat, a) {
      if (seat !== S.turn || S.over || !a) return false;
      const ev = [];
      if (a.t === 'throw') {
        if (S.phase !== 'throw') return false;
        let up = Array.isArray(a.up) && a.up.length === 4 ? a.up.map(Boolean) : null;
        if (!up) up = [0, 1, 2, 3].map(() => RNG.int(2) === 1); // 물리 결과가 없으면(2D) 지금 이 순간의 난수
        const r = yutResult(up); S.res.push(r); S.throwN++;
        const dir = Array.isArray(a.dir) ? a.dir.slice(0, 2).map(Number) : null, pow = typeof a.pow === 'number' ? a.pow : null;
        S.thr = { seat, up, r, id: RNG.u32().toString(36), tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, n: S.res.length, dir, pow, waste: [] };
        if (r < 4) { S.phase = 'move'; this.prune(S, S.thr.waste); }
        return ev;
      }
      if (a.t === 'move') {
        if (S.phase !== 'move') return false;
        const ri = a.ri | 0, r = S.res[ri], pc = S.pieces.find(p => p.id === a.pid);
        if (r == null || !pc || pc.own !== this.ownerOf(S, seat) || !this.canMove(S, pc, r)) return false;
        const group = pc.out ? [pc] : S.pieces.filter(p => !p.out && !p.home && p.own === pc.own && yutNode(p) === yutNode(pc));
        const np = yutMove(pc.out ? { path: 'O', i: 0 } : pc, yutSteps(r));
        S.res.splice(ri, 1);
        const from = pc.out ? -1 : yutNode(pc);
        for (const g of group) { g.out = false; g.path = np.path; g.i = np.i; g.home = !!np.home; }
        const to = np.home ? -2 : YP[np.path][np.i];
        S.last = { seat, from, to, pid: pc.id, n: group.length, r };
        if (np.home) ev.push({ t: 'banner', x: `${group.length > 1 ? group.length + '동 ' : ''}완주!`, c: 'good' }, { t: 'sfx', n: 'coin' });
        else {
          const foes = S.pieces.filter(p => !p.out && !p.home && p.own !== pc.own && yutNode(p) === to);
          if (foes.length) { foes.forEach(f => { f.out = true; f.path = 'O'; f.i = 0; }); ev.push({ t: 'fx', k: 'small', x: `${foes.length > 1 ? foes.length + '동 ' : ''}잡았다!`, e: '1f4a5' }); S.phase = 'throw'; }
          const mates = S.pieces.filter(p => !p.out && !p.home && p.own === pc.own && yutNode(p) === to && !group.includes(p));
          if (mates.length) { mates.forEach(m => { m.path = np.path; m.i = np.i; }); ev.push({ t: 'banner', x: `${mates.length + group.length}동 업기!`, c: 'good' }, { t: 'sfx', n: 'chip' }); }
          else if (!foes.length) ev.push({ t: 'sfx', n: 'card' });
        }
        if (this.checkWin(S, ev)) return ev;
        if (S.phase === 'throw') { S._pause = 500; return ev; } // 잡아서 한 번 더 (남은 결과는 그대로 들고 있음)
        const w = []; this.prune(S, w); w.forEach(x => ev.push({ t: 'toast', x }));
        S._pause = 350; return ev;
      }
      return false;
    },
    /** 쓸 수 없는 결과는 버리고, 다 쓰면 다음 사람 */
    prune(S, waste) {
      if (S.phase !== 'move') return;
      const ow = this.ownerOf(S, S.turn);
      S.res = S.res.filter(r => { const ok = S.pieces.some(p => p.own === ow && this.canMove(S, p, r)); if (!ok) waste.push(`${YUT_NAME[r]}는 움직일 말이 없어서 버려요`); return ok; });
      if (!S.res.length) { S.phase = 'throw'; S.throwN = 0; S.turn = (S.turn + 1) % S.n; }
    },
    checkWin(S, ev) {
      for (let w = 0; w < S.owners; w++) if (S.pieces.filter(p => p.own === w).every(p => p.home)) { S.over = true; S.winner = w; ev.push({ t: 'banner', x: S.team ? `${w === 0 ? '청팀' : '홍팀'} 승리!` : `${S.names[w]} 승리!`, c: 'good' }); return true; }
      return false;
    },
    ai(S, seat, pr, lv) {
      if (pr.type === 'throw') { if (typeof Yut3D !== 'undefined' && Yut3D.aiThrow(seat)) return null; return { t: 'throw' }; }
      return yutAi(this, S, seat, lv);
    },
    view(S, seat) { return { n: S.n, team: S.team, owners: S.owners, pieces: S.pieces.map(p => ({ ...p })), turn: S.turn, res: S.res.slice(), phase: S.phase, over: S.over, winner: S.winner, last: S.last, thr: S.thr, legal: S.phase === 'move' && S.turn === seat ? this.legal(S, seat) : [], own: this.ownerOf(S, seat) }; },
    result(S) {
      const prog = p => p.home ? 30 : p.out ? 0 : yutProg(p);
      const sc = Array.from({ length: S.n }, (_, i) => Math.round(S.pieces.filter(p => p.own === this.ownerOf(S, i)).reduce((a, p) => a + prog(p), 0)));
      const won = i => this.ownerOf(S, i) === S.winner;
      const order = sc.map((_, i) => i).sort((a, b) => won(b) - won(a) || sc[b] - sc[a] || a - b);
      return { places: order, draw: false, scores: sc, winTeam: S.team ? S.winner : null, note: S.team ? `${S.winner === 0 ? '청팀' : '홍팀'} 승리` : '' };
    },
  };
  G.dxm = function (S, me, pr) { // 기계 신: 결과는 던질 때 물리로 정해져 앞날은 모름 → 지금 가진 결과로 둘 최선의 수만 알려 줌
    if (!pr || pr.seat !== me || pr.type !== 'move') return null;
    const m = yutAi(this, S, me, 3); return m ? { rec: m } : null;
  };
  return G;
}
/** 참먹이까지 남은 칸 (갈림길에 멈춰 있으면 지름길로 계산) → 진행도 0~20 */
function yutRemain(p) { let path = p.path; if (path === 'O' && p.i === 5) path = 'A'; else if (path === 'O' && p.i === 10) path = 'B'; else if (path === 'A' && p.i === 8) path = 'AC'; return YP[path].length - 1 - p.i; }
const yutProg = p => 20 - yutRemain(p);

/* ---------- AI ---------- */
const YUT_P = { '-1': .045, 1: .13, 2: .35, 3: .34, 4: .11, 5: .03 }; // 3D 물리로 던졌을 때 실제로 나온 비율 (배가 위로 올 확률 약 0.59)
function yutAi(G, S, seat, lv) {
  const L = G.legal(S, seat); if (!L.length) return null;
  if (lv === 0 && RNG.chance(.45)) { const m = RNG.pick(L); return { t: 'move', ri: m.ri, pid: m.pid }; }
  const ow = G.ownerOf(S, seat), strong = lv >= 2;
  const foesAt = node => S.pieces.filter(p => !p.out && !p.home && p.own !== ow && yutNode(p) === node).length;
  // 그 칸에 있는 내 말을 상대가 다음에 잡을 확률 (대략, 상대 한 번 던지기 기준)
  const danger = node => {
    let p = 0; const seen = new Set();
    for (const f of S.pieces) {
      if (f.own === ow || f.home) continue; const key = f.own + ':' + (f.out ? 'o' : yutNode(f)); if (seen.has(key)) continue; seen.add(key);
      for (const r of [-1, 1, 2, 3, 4, 5]) { const np = f.out ? (r > 0 ? yutMove({ path: 'O', i: 0 }, r) : null) : yutMove(f, yutSteps(r)); if (np && !np.home && YP[np.path][np.i] === node) p += YUT_P[r]; }
    }
    return Math.min(1, p);
  };
  let best = null;
  for (const m of L) {
    const pc = S.pieces.find(p => p.id === m.pid), r = S.res[m.ri];
    const group = pc.out ? [pc] : S.pieces.filter(p => !p.out && !p.home && p.own === ow && yutNode(p) === yutNode(pc)), g = group.length;
    const np = yutMove(pc.out ? { path: 'O', i: 0 } : pc, yutSteps(r)), node = np.home ? -2 : YP[np.path][np.i];
    const before = pc.out ? 0 : yutProg(pc), after = np.home ? 30 : yutProg({ ...np, out: false });
    let v = (after - before) * g;
    if (np.home) v += 8 * g;
    else {
      const cap = foesAt(node); if (cap) v += 16 + cap * 10;
      const mates = S.pieces.filter(p => !p.out && !p.home && p.own === ow && yutNode(p) === node && !group.includes(p)).length;
      v += mates * (strong ? 2.5 : 1);
      if (lv >= 1 && [5, 10, 22].includes(node)) v += 3; // 지름길 입구에 멈추기
      if (strong) v -= danger(node) * (after + 6) * (g + mates) * .9;
    }
    if (strong && !pc.out) v += danger(yutNode(pc)) * (before + 6) * g * .7; // 잡힐 자리에서 도망
    if (r === -1 && pc.out === false && before < 2) v -= 2;
    v += RNG.float() * (lv >= 3 ? .01 : strong ? .3 : 1.5);
    if (!best || v > best.v) best = { v, m };
  }
  return { t: 'move', ri: best.m.ri, pid: best.m.pid };
}

/* ---------- 화면 ---------- */
const YUT_COL = { team: ['#1d70d6', '#e63946'], solo: ['#e63946', '#1d70d6', '#16a34a', '#f59e0b'] };
const yutCol = (V, w) => (V.team ? YUT_COL.team : YUT_COL.solo)[w];
const yutOwnName = (V, w) => V.team ? (w === 0 ? '청팀' : '홍팀') : esc(V.P[w].name);
function yutDests(V, pid) {
  const pc = V.pieces.find(p => p.id === pid); if (!pc) return [];
  return V.legal.filter(m => m.pid === pid).map(m => { const r = V.res[m.ri], np = yutMove(pc.out ? { path: 'O', i: 0 } : pc, yutSteps(r)); return { ri: m.ri, pid, r, home: !!np.home, node: np.home ? -2 : YP[np.path][np.i] }; });
}
function yutBoard(V, o) {
  const P = YUT_XY, big = new Set([0, 5, 10, 15, 22]);
  let s = `<svg class="yu-svg" viewBox="0 0 400 400"><rect x="4" y="4" width="392" height="392" rx="28" class="yb-bg"/><path class="yb-ln" d="M40 40H360V360H40Z M40 40L360 360 M360 40L40 360"/>`;
  for (let k = 0; k < 29; k++) { const [x, y] = P[k]; s += `<circle class="yb-n${big.has(k) ? ' big' : ''}${k === 0 ? ' st' : ''}" cx="${x}" cy="${y}" r="${big.has(k) ? 19 : 12}"/>`; }
  s += `<text class="yb-t" x="338" y="393" text-anchor="end">출발·참먹이</text><path class="yb-ar" d="M383 318 l-7 12 h14 Z"/>`;
  if (V.last && V.last.to >= 0 && !o.anim) { const [x, y] = P[V.last.to]; s += `<circle class="yb-new" cx="${x}" cy="${y}" r="24"/>`; }
  for (const d of o.dests) {
    if (d.home) continue; const [x, y] = P[d.node];
    s += `<g class="yb-dest${o.rec && o.rec.ri === d.ri && o.rec.pid === d.pid ? ' rec' : ''}" data-act='${JSON.stringify({ t: 'move', ri: d.ri, pid: d.pid })}'><circle cx="${x}" cy="${y}" r="23"/><text x="${x}" y="${y + 7}" text-anchor="middle">${YUT_NAME[d.r]}</text></g>`;
  }
  const at = {}; V.pieces.forEach(p => { if (!p.out && !p.home) { const k = yutNode(p); (at[k] = at[k] || []).push(p); } });
  for (const k in at) {
    const L = at[k], p = L[0], [x, y] = P[k], mine = o.tap && p.own === V.own, rec = o.rec && L.some(q => q.id === o.rec.pid);
    const dy = o.dests.some(d => d.node === +k) ? -15 : 0;
    s += `<g class="yb-pc${mine ? ' tap' : ''}${o.sel === p.id || L.some(q => q.id === o.sel) ? ' sel' : ''}${rec ? ' rec' : ''}"${mine ? ` data-ui="pk:${p.id}"` : ''}><circle cx="${x}" cy="${y + dy}" r="16" fill="${yutCol(V, p.own)}"/>${L.length > 1 ? `<text x="${x}" y="${y + dy + 6}" text-anchor="middle">${L.length}</text>` : `<circle class="yb-dot" cx="${x}" cy="${y + dy}" r="5"/>`}</g>`;
  }
  return s + '</svg>';
}
function yutRender(V, ui) {
  const Y3 = typeof Yut3D !== 'undefined' ? Yut3D : null, th = V.thr;
  const anim = Y3 ? Y3.pending(th) : false;
  const myThrow = !!(V.prompt && V.prompt.type === 'throw'), myMove = !!(V.prompt && V.prompt.type === 'move') && !anim;
  let sel = myMove ? ui.local.ysel : null; if (sel != null && !V.legal.some(m => m.pid === sel)) sel = ui.local.ysel = null;
  const rec = V.dxm && !anim ? V.dxm.rec : null;
  const dests = sel != null ? yutDests(V, sel) : [];
  const board = yutBoard(V, { sel, dests, tap: myMove, rec, anim });
  // 결과 칩 (가락이 아직 구르는 중이면 그 결과는 숨김)
  const hideI = anim && th && th.seat === V.turn && V.res[th.n - 1] === th.r ? th.n - 1 : -1;
  const chips = V.res.map((r, i) => i === hideI ? '' : `<i class="yu-chip r${r}${dests.some(d => d.ri === i) ? ' on' : ''}">${YUT_NAME[r]}</i>`).join('');
  const who = anim && th ? th.seat : V.turn;
  const rows = Array.from({ length: V.owners }, (_, w) => {
    const ps = V.pieces.filter(p => p.own === w), outN = ps.filter(p => p.out).length, homeN = ps.filter(p => p.home).length, mine = myMove && w === V.own;
    const outP = ps.find(p => p.out), canOut = mine && outP && V.legal.some(m => m.pid === outP.id);
    const names = V.team ? [w, w + 2].filter(i => i < V.n).map(i => `<span class="${i === who && !V.over ? 'cur' : ''}" data-seat="${i}">${img(V.P[i].av)}${esc(V.P[i].name)}</span>`).join('') : `<span class="${w === who && !V.over ? 'cur' : ''}" data-seat="${w}">${img(V.P[w].av)}${esc(V.P[w].name)}${w === V.me ? ' (나)' : ''}</span>`;
    const toks = Array.from({ length: outN }, () => `<b style="background:${yutCol(V, w)}"></b>`).join('');
    return `<div class="yu-row${V.team ? ' team' : ''}${w === V.own ? ' me' : ''}"><i class="yu-col" style="background:${yutCol(V, w)}">${V.team ? (w === 0 ? '청' : '홍') : ''}</i><div class="yu-nm">${names}</div>
      <div class="yu-wait${canOut ? ' tap' : ''}${outP && sel === outP.id ? ' sel' : ''}${canOut && rec && rec.pid === outP.id ? ' rec' : ''}"${canOut ? ` data-ui="pk:${outP.id}"` : ''}>${outN ? toks : '<small>-</small>'}</div><div class="yu-home">${homeN ? `${img('1f3c1')}${homeN}` : ''}</div></div>`;
  }).join('');
  const table = `<div class="yu n${V.n}"><div class="yu-board">${board}</div><div class="yu-side"><div class="yu-mat" id="yu-host" data-keep="yu-host"><div class="yu-info">${img(V.P[who].av)}${V.over ? '게임 끝!' : esc(V.P[who].name) + (who === V.me && V.prompt ? ' (나)' : '')}${anim ? '<i>휘익…</i>' : ''}</div><div class="yu-chips">${chips}</div></div><div class="yu-rows">${rows}</div></div></div>`;
  let bar = '';
  if (V.over) bar = '';
  else if (myThrow) {
    if (Y3 && Y3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
    if (anim) bar += `<div class="hint-line">휘익…</div>`;
    else if (Y3 && Y3.mode === '2d') bar += `<div class="hint-line">멍석을 <b>휙 밀어서</b> 윷을 던져요${V.res.length ? '<br><small>윷·모가 나와서 한 번 더!</small>' : ''}</div>`;
    else bar += `<div class="hint-line">윷을 <b>잡고</b> 힘 게이지를 보다가 <b>휙</b> 던져요${V.res.length ? ' · <b>한 번 더!</b>' : ''}<br><small>놓는 순간 게이지가 힘이에요 · 폰을 흔들다가 <b>뒤집어도</b> 돼요</small></div>`;
  } else if (V.prompt && V.prompt.type === 'move') {
    if (anim) bar += `<div class="hint-line">휘익…</div>`;
    else {
      if (rec) bar += dxmBox(V.dxm, `<b>${YUT_NAME[V.res[rec.ri]]}</b>(으)로 빛나는 말을 움직이는 게 지금 최선이에요`);
      const homes = dests.filter(d => d.home);
      homes.forEach(d => { bar += btn(`${img('1f3c1', 'ic')} ${YUT_NAME[d.r]}로 나기`, { t: 'move', ri: d.ri, pid: d.pid }, 'yellow'); });
      bar += `<div class="hint-line">${sel == null ? '움직일 <b>말</b>을 눌러요 <small>(대기 말은 오른쪽 줄에서)</small>' : '빛나는 <b>자리</b>를 눌러 옮겨요'}</div>`;
    }
  } else bar = `<div class="hint-line">${anim ? '휘익…' : waitMsg(V)}</div>`;
  return { table, bar };
}
function yutSettle(th) {
  const good = th.r >= 4;
  if (th.r === 5) UI.fx('mo', '모! 한 번 더', '1f40e'); else if (th.r === 4) UI.fx('mid', '윷! 한 번 더', '1f40e');
  else { UI.banner(YUT_NAME[th.r] + '!', th.r === -1 ? 'bad' : ''); Sound.play(th.r === -1 ? 'bad' : 'pop'); }
  if (th.waste && th.waste.length) setTimeout(() => th.waste.forEach(x => UI.toast(x)), 500);
}
GAMES.yut = makeYut({ id: 'yut', name: '윷놀이', color: 'green', tag: '2~4인 · 개인전', minP: 2, maxP: 4 });
GAMES.yutteam = makeYut({ id: 'yutteam', name: '윷놀이 팀전', color: 'purple', tag: '4인 · 2:2 팀전', minP: 4, maxP: 4, team: true });
for (const g of [GAMES.yut, GAMES.yutteam]) {
  g.render = yutRender;
  g.afterRender = function (V, ui) {
    if (!(V.prompt && V.prompt.type === 'move')) ui.local.ysel = null;
    const host = document.getElementById('yu-host'); if (!host || typeof Yut3D === 'undefined') return;
    Yut3D.attach(host); Yut3D.sync(V, ui, { onSettle: yutSettle });
  };
  g.onUi = function (n, t, ui) {
    if (n === 'motion') { Sound.play('click'); Yut3D.askPerm(false); return; }
    if (n.startsWith('pk:')) { const pid = +n.slice(3); ui.local.ysel = ui.local.ysel === pid ? null : pid; Sound.play('click'); ui.rerender(); }
  };
}
