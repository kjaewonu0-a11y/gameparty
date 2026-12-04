'use strict';
/* =========================================================
   숫자 타일 (러미, 2~4인) — 오리지널 이름·그림
   타일 106개: 1~13 × 4색 × 2벌 + 조커 2. 런(같은 색 연속 3+) · 그룹(같은 숫자 다른 색 3~4)
   첫 내기는 내 타일만으로 30점 이상, 그 뒤로는 바닥을 자유롭게 고쳐 놓을 수 있음
   ========================================================= */
const RM_COL = ['#e63946', '#1d70d6', '#f08c00', '#2b2b2b'], RM_CN = ['빨강', '파랑', '주황', '검정'];
function rmNewPool() { const t = []; for (let k = 0; k < 2; k++) for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) t.push({ id: cardId(), c, n }); t.push({ id: cardId(), j: 1 }, { id: cardId(), j: 1 }); return t; }
const rmVal = t => t.j ? 30 : t.n;
/** 세트 판정: {ok, kind, val, order(보여 줄 순서)} */
function rmCheck(set) {
  const J = set.filter(t => t.j), R = set.filter(t => !t.j), size = set.length;
  if (size < 3) return { ok: false };
  if (!R.length) return { ok: false };
  // 그룹
  if (R.every(t => t.n === R[0].n) && new Set(R.map(t => t.c)).size === R.length && size <= 4)
    return { ok: true, kind: 'g', val: R[0].n * size, order: [...R.sort((a, b) => a.c - b.c), ...J] };
  // 런
  if (R.every(t => t.c === R[0].c) && new Set(R.map(t => t.n)).size === R.length && size <= 13) {
    const ns = R.map(t => t.n).sort((a, b) => a - b), lo = ns[0], hi = ns[ns.length - 1];
    if (hi - lo + 1 - R.length > J.length) return { ok: false };
    // 조커를 가능한 한 위쪽에 (점수가 큰 쪽)
    let s = Math.min(lo, 14 - size); if (s < 1) return { ok: false }; if (s + size - 1 < hi) return { ok: false };
    const byN = {}; R.forEach(t => { byN[t.n] = t; }); const js = J.slice(), order = [];
    let val = 0; for (let n = s; n < s + size; n++) { order.push(byN[n] || js.pop()); val += n; }
    return { ok: true, kind: 'r', val, order };
  }
  return { ok: false };
}
const rmSum = tiles => tiles.reduce((a, t) => a + rmVal(t), 0);
/** 보여 줄 순서 (올바르지 않은 세트는 색·숫자 순) */
const rmOrder = set => { const r = rmCheck(set); return r.ok ? r.order : set.slice().sort((a, b) => (a.j || 0) - (b.j || 0) || a.c - b.c || a.n - b.n); };

/* ---------- 나누기 풀이: 타일 묶음을 모두 올바른 세트로 나눌 수 있는지 (조커 포함, 되추적) ---------- */
const RM_BUDGET = {};
function rmPartition(tiles, budget = 20000) {
  const cnt = [0, 1, 2, 3].map(() => Array(15).fill(0)), pools = {}; let jk = 0;
  for (const t of tiles) { if (t.j) { jk++; (pools.j = pools.j || []).push(t); } else { cnt[t.c][t.n]++; (pools[t.c + ':' + t.n] = pools[t.c + ':' + t.n] || []).push(t); } }
  let nodes = 0; const fail = new Set(), out = [];
  const key = () => cnt.map(r => r.join('')).join('') + jk;
  function rec() {
    if (++nodes > budget) throw RM_BUDGET;
    let fc = -1, fn = 0;
    outer: for (let n = 1; n <= 13; n++) for (let c = 0; c < 4; c++) if (cnt[c][n]) { fc = c; fn = n; break outer; }
    if (fc < 0) return jk === 0;
    const k = key(); if (fail.has(k)) return false;
    // ㄱ) 그 타일이 들어간 그룹
    const oth = [0, 1, 2, 3].filter(c => c !== fc && cnt[c][fn] > 0);
    for (let m = (1 << oth.length) - 1; m >= 0; m--) {
      const sub = oth.filter((_, i) => m >> i & 1);
      for (let j = Math.min(jk, 3 - sub.length); j >= 0; j--) {
        const size = 1 + sub.length + j; if (size < 3 || size > 4) continue;
        cnt[fc][fn]--; sub.forEach(c => cnt[c][fn]--); jk -= j;
        out.push({ g: [fc, ...sub].map(c => [c, fn]), j });
        if (rec()) return true;
        out.pop(); cnt[fc][fn]++; sub.forEach(c => cnt[c][fn]++); jk += j;
      }
    }
    // ㄴ) 그 타일에서 시작하는 런 (앞에 조커 0~2개)
    for (let lead = 0; lead <= Math.min(jk, fn - 1, 2); lead++) {
      let ju = lead; cnt[fc][fn]--; const seq = [fn]; let m = fn + 1, len = lead + 1; jk -= lead; let ok = false;
      while (true) {
        if (len >= 3) { out.push({ r: fc, seq: seq.slice(), lead }); if (rec()) { ok = true; break; } out.pop(); }
        if (m > 13) break;
        if (cnt[fc][m] > 0) { cnt[fc][m]--; seq.push(m); } else if (jk > 0) { jk--; ju++; seq.push(-1); } else break;
        len++; m++;
      }
      if (ok) return true;
      seq.forEach(x => { if (x > 0) cnt[fc][x]++; }); jk += ju;
    }
    fail.add(k); return false;
  }
  let res;
  try { res = rec(); } catch (e) { if (e === RM_BUDGET) return null; throw e; }
  if (!res) return null;
  // 실제 타일로 되돌리기
  const take = (c, n) => pools[c + ':' + n].pop(), tj = () => pools.j.pop();
  return out.map(s => s.g ? [...s.g.map(([c, n]) => take(c, n)), ...Array.from({ length: s.j }, tj)] : [...Array.from({ length: s.lead }, tj), ...s.seq.map(n => n > 0 ? take(s.r, n) : tj())]);
}
/** 손패만으로 만들 수 있는 세트 후보들 */
function rmHandSets(hand) {
  const R = hand.filter(t => !t.j), J = hand.filter(t => t.j), out = [];
  // 그룹
  for (let n = 1; n <= 13; n++) {
    const byC = {}; R.filter(t => t.n === n).forEach(t => { if (!byC[t.c]) byC[t.c] = t; });
    const cs = Object.values(byC);
    for (let m = 1; m < (1 << cs.length); m++) { const sub = cs.filter((_, i) => m >> i & 1); for (let j = 0; j <= J.length; j++) { const s = [...sub, ...J.slice(0, j)]; if (s.length >= 3 && s.length <= 4 && sub.length >= 1 && (j === 0 || sub.length >= 2)) out.push(s); } }
  }
  // 런 (조커는 빈칸 1개까지)
  for (let c = 0; c < 4; c++) {
    const byN = {}; R.filter(t => t.c === c).forEach(t => { if (!byN[t.n]) byN[t.n] = t; });
    for (let s = 1; s <= 11; s++) {
      let seq = [], used = 0;
      for (let n = s; n <= 13; n++) {
        if (byN[n]) seq.push(byN[n]); else if (used < J.length && seq.length) { seq.push(J[used]); used++; } else break;
        if (seq.length >= 3 && !seq[seq.length - 1].j) out.push(seq.slice());
      }
    }
  }
  return out.filter(s => rmCheck(s).ok);
}
/** 겹치지 않는 세트 조합 중 가장 좋은 것 (점수 또는 장수) */
function rmBestCombo(cands, by = 'val', limit = 4000) {
  let best = { sets: [], v: 0 }, nodes = 0;
  const sorted = cands.map(s => ({ s, v: by === 'val' ? rmCheck(s).val : s.length + rmCheck(s).val / 1000 })).sort((a, b) => b.v - a.v);
  const used = new Set();
  (function dfs(i, cur, v) {
    if (++nodes > limit) return;
    if (v > best.v) best = { sets: cur.slice(), v };
    for (let k = i; k < sorted.length; k++) { const s = sorted[k].s; if (s.some(t => used.has(t.id))) continue; s.forEach(t => used.add(t.id)); cur.push(s); dfs(k + 1, cur, v + sorted[k].v); cur.pop(); s.forEach(t => used.delete(t.id)); }
  })(0, [], 0);
  return best;
}

GAMES.rummy = {
  id: 'rummy', name: '숫자 타일', icon: '1f522', color: 'blue', minP: 2, maxP: 4, hidden: true, ready: true,
  tag: '2~4인 · 러미', goal: '내 타일을 먼저 모두 내려놓기', payout: '1등 판돈 × 인원 수',
  setup(P) {
    const pool = RNG.shuffle(rmNewPool()), n = P.length;
    const hands = P.map(() => pool.splice(0, 14));
    const S = { n, hands, pool, table: [], melded: P.map(() => false), turn: RNG.int(n), turnN: 1, passes: 0, over: false, winner: -1, last: [], names: P.map(p => p.name), lastMsg: '' };
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저!` }];
    return S;
  },
  next(S) { return S.over ? null : { seat: S.turn, type: 'turn' }; },
  think() { return 1100; },
  act(S, seat, a) {
    if (S.over || seat !== S.turn || !a) return false;
    const hand = S.hands[seat], ev = [];
    if (a.t === 'draw') {
      if (S.pool.length) { hand.push(S.pool.pop()); S.passes = 0; S.lastMsg = `${S.names[seat]}: 한 장 뽑기`; ev.push({ t: 'sfx', n: 'card' }); }
      else { S.passes++; S.lastMsg = `${S.names[seat]}: 넘어가기`; }
      S.last = [];
      if (!S.pool.length && S.passes >= S.n) { S.over = true; ev.push({ t: 'banner', x: '타일이 다 떨어졌어요' }); return ev; }
      this.nextTurn(S); return ev;
    }
    if (a.t === 'commit') {
      if (!Array.isArray(a.sets)) return false;
      const byId = {}; S.table.flat().forEach(t => { byId[t.id] = { t, from: 'tb' }; }); hand.forEach(t => { byId[t.id] = { t, from: 'h' }; });
      const seen = new Set(), sets = [];
      for (const ids of a.sets) { if (!Array.isArray(ids)) return false; const s = []; for (const id of ids) { if (!byId[id] || seen.has(id)) return false; seen.add(id); s.push(byId[id].t); } if (s.length) sets.push(s); }
      if (S.table.flat().some(t => !seen.has(t.id))) return false; // 바닥 타일은 손으로 못 가져옴
      const played = [...seen].filter(id => byId[id].from === 'h'); if (!played.length) return false;
      if (!sets.every(s => rmCheck(s).ok)) return false;
      if (!S.melded[seat]) { // 첫 내기: 바닥은 그대로, 새 세트는 내 타일만으로 30점 이상
        const key = s => s.map(t => t.id).sort().join();
        const old = new Set(S.table.map(key)), newSets = sets.filter(s => !old.has(key(s)));
        if (S.table.length !== sets.length - newSets.length) return false;
        if (newSets.some(s => s.some(t => byId[t.id].from !== 'h'))) return false;
        const v = newSets.reduce((a, s) => a + rmCheck(s).val, 0); if (v < 30) return false;
        S.melded[seat] = true; ev.push({ t: 'banner', x: `첫 내기 ${v}점!`, c: 'good' });
      }
      S.table = sets.map(rmOrder); S.hands[seat] = hand.filter(t => !played.includes(t.id)); S.last = played; S.passes = 0;
      S.lastMsg = `${S.names[seat]}: ${played.length}장 내려놓기`;
      ev.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `-${played.length}장`, c: 'good' });
      if (!S.hands[seat].length) { S.over = true; S.winner = seat; ev.push({ t: 'banner', x: `${S.names[seat]} 다 냈다!`, c: 'good' }); return ev; }
      this.nextTurn(S); return ev;
    }
    return false;
  },
  nextTurn(S) { S.turn = (S.turn + 1) % S.n; S.turnN++; },
  ai(S, seat, pr, lv) { return rmAi(S, seat, lv); },
  dxm(S, me, pr) { // 기계 신: 바닥 전체를 다시 나누는 계산으로 가장 많이 내려놓는 배치 (차례마다 한 번만 계산)
    if (!pr || pr.seat !== me) return null;
    const k = S.turnN + ':' + me; if (!S._dx || S._dx.k !== k) S._dx = { k, rec: rmAi(S, me, 3) };
    return { rec: S._dx.rec };
  },
  view(S, seat) { return { n: S.n, hand: S.hands[seat].slice(), handN: S.hands.map(h => h.length), table: S.table.map(s => s.slice()), poolN: S.pool.length, melded: S.melded.slice(), turn: S.turn, turnN: S.turnN, over: S.over, winner: S.winner, last: S.last.slice(), lastMsg: S.lastMsg }; },
  result(S) {
    const rem = S.hands.map(rmSum);
    let w = S.winner; if (w < 0) w = rem.indexOf(Math.min(...rem));
    const sc = rem.map((r, i) => i === w ? rem.reduce((a, x, j) => a + (j === w ? 0 : x), 0) - (S.winner < 0 ? r : 0) : -r);
    const order = sc.map((_, i) => i).sort((a, b) => sc[b] - sc[a]);
    return { places: order, draw: false, scores: sc, note: order.map(i => `${S.names[i]} 남은 ${rem[i]}`).join(' · ') };
  },
};
/* ---------- AI ---------- */
function rmAi(S, seat, lv) {
  const hand = S.hands[seat], ids = sets => ({ t: 'commit', sets: sets.map(s => s.map(t => t.id)) });
  const draw = { t: 'draw' };
  if (!S.melded[seat]) {
    const b = rmBestCombo(rmHandSets(hand), 'val');
    if (b.v >= 30 && (lv > 0 || RNG.chance(.85))) return ids([...S.table, ...b.sets]);
    return draw;
  }
  // 손패만으로 만든 세트
  const combo = rmBestCombo(rmHandSets(hand), 'cnt');
  let sets = [...S.table.map(s => s.slice()), ...combo.sets.map(s => s.slice())];
  const used = new Set(combo.sets.flat().map(t => t.id));
  let rest = hand.filter(t => !used.has(t.id));
  if (lv >= 1) { // 바닥 세트 끝에 붙이기
    let moved = true;
    while (moved) {
      moved = false;
      for (const t of rest.slice()) for (const s of sets) { if (rmCheck([...s, t]).ok) { s.push(t); rest = rest.filter(x => x !== t); moved = true; break; } }
    }
  }
  if (lv >= 2 && rest.length) { // 바닥 전체를 다시 나누어 더 많이 내기 (시간 한도 안에서)
    let pool = sets.flat(); const t0 = Date.now();
    const order = rest.slice().sort((a, b) => rmVal(b) - rmVal(a));
    let best = null;
    for (const t of order) {
      if (Date.now() - t0 > (lv >= 3 ? 350 : 160)) break;
      const p = rmPartition([...pool, t], lv >= 3 ? 30000 : 12000);
      if (p) { pool.push(t); best = p; rest = rest.filter(x => x !== t); }
    }
    if (best) sets = best;
  }
  const played = hand.length - rest.length;
  if (!played) return draw;
  if (lv === 0 && RNG.chance(.15)) return draw;
  return ids(sets);
}

/* ---------- 화면 ---------- */
function rmTile(t, o = {}) {
  const cls = `rt${t.j ? ' jk' : ` c${t.c}`}${o.sel ? ' sel' : ''}${o.mine ? ' mine' : ''}${o.last ? ' last' : ''}${o.rec ? ' rec' : ''}`;
  return `<i class="${cls}"${o.ui ? ` data-ui="${o.ui}"` : ''}>${t.j ? img('1f921') : `<b>${t.n}</b>`}</i>`;
}
/** 내 차례 작업판 (확정 전까지 화면에서만 옮김) */
function rmWork(V, ui) {
  const L = ui.local, key = V.turnN + ':' + V.turn;
  if (!L.rm || L.rm.key !== key) L.rm = { key, sets: V.table.map(s => s.slice()), hand: V.hand.slice(), sel: [], fromHand: new Set(V.hand.map(t => t.id)) };
  return L.rm;
}
function rmRender(V, ui) {
  const myTurn = !!V.prompt && !V.over, me = V.me, L = ui.local; // 화면의 prompt는 내 차례일 때만 있음
  const W = myTurn ? rmWork(V, ui) : { sets: V.table, hand: V.hand, sel: [], fromHand: new Set() };
  const sel = new Set(W.sel), lastS = new Set(V.last), sortMode = L.rmSort || 'n';
  const rec = V.dxm && V.dxm.rec;
  const played = W.hand.length < V.hand.length || W.sets.flat().some(t => W.fromHand.has(t.id));
  const newVal = W.sets.filter(s => s.every(t => W.fromHand.has(t.id))).reduce((a, s) => a + (rmCheck(s).ok ? rmCheck(s).val : 0), 0);
  const setsH = W.sets.map((s, i) => {
    const ok = rmCheck(s).ok, ord = rmOrder(s);
    return `<div class="rs${ok ? '' : ' bad'}">${ord.map(t => rmTile(t, { sel: sel.has(t.id), mine: W.fromHand.has(t.id), last: !myTurn && lastS.has(t.id), ui: myTurn ? 'rt:' + t.id : null })).join('')}${myTurn && W.sel.length ? `<b class="rs-add" data-ui="rs:${i}">+</b>` : ''}</div>`;
  }).join('') + (myTurn && W.sel.length ? `<div class="rs new" data-ui="rs:new">+ 새 세트</div>` : '') + (!W.sets.length && !W.sel.length ? `<div class="rm-empty">아직 바닥이 비었어요</div>` : '');
  const sortT = (a, b) => (a.j || 0) - (b.j || 0) || (sortMode === 'n' ? a.n - b.n || a.c - b.c : a.c - b.c || a.n - b.n);
  const rack = W.hand.slice().sort(sortT).map(t => rmTile(t, { sel: sel.has(t.id), ui: myTurn ? 'rt:' + t.id : null })).join('');
  const opp = others(V, V.n).map(i => `<div class="rm-op${V.turn === i && !V.over ? ' cur' : ''}" data-seat="${i}">${img(V.P[i].av)}<span>${esc(V.P[i].name)}</span><b>${V.handN[i]}</b><i class="rt mini"></i>${V.melded[i] ? '' : '<small>첫 내기 전</small>'}</div>`).join('');
  const table = `<div class="rm"><div class="rm-top">${opp}<div class="rm-pool">${img('1f4e6', 'ic')} ${V.poolN}</div></div>
    <div class="rm-table">${setsH}</div>
    <div class="rm-info">${V.over ? '게임 끝!' : myTurn ? (V.melded[me] ? '바닥 세트를 자유롭게 고쳐 놓아도 돼요' : `첫 내기: <b>내 타일만으로 30점</b> 이상 (지금 <b>${newVal}점</b>)`) : esc(V.lastMsg || waitMsg(V))}</div>
    <div class="rm-rack${myTurn && W.sel.some(id => W.fromHand.has(id) && !W.hand.some(t => t.id === id)) ? ' back' : ''}"${myTurn ? ' data-ui="rk"' : ''}>${rack || '<span class="rm-empty">손 타일이 없어요</span>'}</div></div>`;
  let bar = '';
  if (V.over) bar = '';
  else if (myTurn) {
    const allOk = W.sets.every(s => rmCheck(s).ok), can = played && allOk && (V.melded[me] || newVal >= 30);
    if (rec) { const nUse = rec.t === 'commit' ? rec.sets.flat().filter(id => V.hand.some(x => x.id === id)).length : 0; bar += dxmBox(V.dxm, rec.t === 'draw' ? '이번엔 <b>뽑는</b> 게 좋아요' : `<b>${nUse}장</b>을 내려놓을 수 있어요` + btn('기계 신 배치로', null, 'purple', { ui: 'dxapply' })); }
    bar += btn(`${img('2705', 'ic')} 확정`, null, 'yellow', { ui: 'commit', disabled: !can, sub: played ? (allOk ? (V.melded[me] || newVal >= 30 ? '내려놓기' : '30점이 안 돼요') : '빨간 세트를 고쳐요') : '타일을 놓아요' });
    if (played) bar += btn('되돌리기', null, 'white', { ui: 'undo' }) + btn(`${img('1f4e6', 'ic')} ${V.poolN ? '뽑기' : '넘어가기'}`, { t: 'draw' }, 'white', { sub: '놓은 건 되돌려요' }); // 놓다가 마음이 바뀌면 바로 뽑고 끝내기
    else bar += btn(`${img('1f4e6', 'ic')} ${V.poolN ? '한 장 뽑기' : '넘어가기'}`, { t: 'draw' }, 'white');
    bar += btn(sortMode === 'n' ? '777 정렬' : '789 정렬', null, 'white', { ui: 'sort', sub: '바꾸기' });
    bar += `<div class="hint-line"><small>타일을 눌러 고르고 <b>+</b>를 눌러 옮겨요</small></div>`;
  } else bar = `<div class="hint-line">${waitMsg(V)}</div>`;
  return { table, bar };
}
GAMES.rummy.render = rmRender;
GAMES.rummy.onUi = function (n, t, ui, V) {
  if (!V || !V.prompt || V.over) return;
  const W = rmWork(V, ui), me = V.me;
  const where = id => { const h = W.hand.findIndex(x => x.id === id); if (h >= 0) return { h }; for (let i = 0; i < W.sets.length; i++) { const k = W.sets[i].findIndex(x => x.id === id); if (k >= 0) return { s: i, k }; } return null; };
  const pull = id => { const w = where(id); if (!w) return null; if (w.h != null) return W.hand.splice(w.h, 1)[0]; return W.sets[w.s].splice(w.k, 1)[0]; };
  const clean = () => { W.sets = W.sets.filter(s => s.length); };
  if (n.startsWith('rt:')) {
    const id = n.slice(3), w = where(id); if (!w) return;
    if (w.s != null && !V.melded[me] && !W.fromHand.has(id)) { UI.toast('첫 내기 전에는 바닥 타일을 못 움직여요'); return; }
    W.sel = W.sel.includes(id) ? W.sel.filter(x => x !== id) : [...W.sel, id]; Sound.play('click');
  } else if (n.startsWith('rs:')) {
    if (!W.sel.length) return;
    const tiles = W.sel.map(pull).filter(Boolean); W.sel = [];
    if (n === 'rs:new') W.sets.push(tiles); else { const i = +n.slice(3); (W.sets[i] || (W.sets[i] = [])).push(...tiles); }
    clean(); Sound.play('chip');
  } else if (n === 'rk') {
    const back = W.sel.filter(id => W.fromHand.has(id) && W.hand.every(t => t.id !== id)); if (!back.length) return;
    back.forEach(id => { const t = pull(id); if (t) W.hand.push(t); }); W.sel = W.sel.filter(id => !back.includes(id)); clean(); Sound.play('click');
  } else if (n === 'undo') { ui.local.rm = null; Sound.play('click'); }
  else if (n === 'sort') { ui.local.rmSort = ui.local.rmSort === 'c' ? 'n' : 'c'; Sound.play('click'); }
  else if (n === 'commit') { Sound.play('click'); if (!ui.send({ t: 'commit', sets: W.sets.map(s => s.map(x => x.id)) })) UI.toast('아직 낼 수 없어요'); else ui.local.rm = null; return; }
  else if (n === 'dxapply') {
    const r = V.dxm && V.dxm.rec; if (!r || r.t !== 'commit') return;
    const all = {}; [...V.table.flat(), ...V.hand].forEach(x => { all[x.id] = x; });
    W.sets = r.sets.map(s => s.map(id => all[id])); const usedIds = new Set(r.sets.flat()); W.hand = V.hand.filter(x => !usedIds.has(x.id)); W.sel = []; Sound.play('good');
  }
  ui.rerender();
};
