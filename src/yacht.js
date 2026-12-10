'use strict';
/* =========================================================
   게임: 3D 야추 (주사위 5개 · 12라운드 · 1~4인)
   setup / next / act / ai / view / render / result
   눈은 미리 정하지 않는다: 3D 화면에서는 손을 놓는 순간의 컵 속 상태로 물리를 돌려 나온 눈을 받고,
   3D가 없을 때(2D 대체 화면·검사)만 던지는 순간 crypto 난수로 정한다.
   ========================================================= */
const Y_CATS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'ch', 'fk', 'fh', 'ss', 'ls', 'ya'];
const Y_UP = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
const Y_NAME = { c1: '1 에이스', c2: '2 듀스', c3: '3 트레이', c4: '4 포', c5: '5 파이브', c6: '6 식스', ch: '초이스', fk: '포카드', fh: '풀하우스', ss: 'S. 스트레이트', ls: 'L. 스트레이트', ya: '야추' };
const Y_SHORT = { c1: '1', c2: '2', c3: '3', c4: '4', c5: '5', c6: '6', ch: '초이스', fk: '포카드', fh: '풀하우스', ss: 'S.스트', ls: 'L.스트', ya: '야추' };
const Y_BONUS_AT = 63, Y_BONUS = 35;
const Y_TUNE = { wb: 1.5, wp: 1, sd: 6.5, fd: 6 };

/* ---------- 점수 계산 (순수 함수) ---------- */
function yCounts(d) { const c = [0, 0, 0, 0, 0, 0, 0]; for (const v of d) c[v]++; return c; }
function yScoreC(cnt, c) {
  let sum = 0, max = 0; for (let v = 1; v <= 6; v++) { sum += cnt[v] * v; if (cnt[v] > max) max = cnt[v]; }
  switch (c) {
    case 'c1': case 'c2': case 'c3': case 'c4': case 'c5': case 'c6': { const v = +c[1]; return cnt[v] * v; }
    case 'ch': return sum;
    case 'fk': return max >= 4 ? sum : 0;
    case 'fh': { if (max === 5) return sum; let three = false, two = false; for (let v = 1; v <= 6; v++) { if (cnt[v] === 3) three = true; if (cnt[v] === 2) two = true; } return three && two ? sum : 0; }
    case 'ss': { const h = v => cnt[v] > 0; return (h(1) && h(2) && h(3) && h(4)) || (h(2) && h(3) && h(4) && h(5)) || (h(3) && h(4) && h(5) && h(6)) ? 15 : 0; }
    case 'ls': { const h = v => cnt[v] > 0; return (h(1) && h(2) && h(3) && h(4) && h(5)) || (h(2) && h(3) && h(4) && h(5) && h(6)) ? 30 : 0; }
    case 'ya': return max === 5 ? 50 : 0;
  }
  return 0;
}
const yScore = (dice, c) => yScoreC(yCounts(dice), c);
function yUpper(sc) { let s = 0; for (const c of Y_UP) s += sc[c] || 0; return s; }
function yTotal(sc) { const up = yUpper(sc); let s = up + (up >= Y_BONUS_AT ? Y_BONUS : 0); for (const c of Y_CATS) if (!Y_UP.includes(c)) s += sc[c] || 0; return s; }
const yOpen = sc => Y_CATS.filter(c => sc[c] == null);

/* ---------- 주사위 조합(중복 조합) 표: 정확한 기대값 계산용 ---------- */
const YM = (() => {
  // 0~5개 주사위의 모든 중복 조합 → 개수 배열 [n1..n6]
  const all = [], idx = new Map();
  const key = c => c[1] + c[2] * 6 + c[3] * 36 + c[4] * 216 + c[5] * 1296 + c[6] * 7776;
  const rec = (v, left, c) => { if (v > 6) { const cc = c.slice(); cc[0] = cc.slice(1).reduce((a, b) => a + b, 0); idx.set(key(cc), all.length); all.push(cc); return; } for (let k = 0; k <= left; k++) { c[v] = k; rec(v + 1, left - k, c); } c[v] = 0; };
  rec(1, 5, [0, 0, 0, 0, 0, 0, 0]);
  const fact = [1, 1, 2, 6, 24, 120];
  const prob = all.map(c => { let p = fact[c[0]]; for (let v = 1; v <= 6; v++) p /= fact[c[v]]; return p / Math.pow(6, c[0]); });
  const bySize = [[], [], [], [], [], []]; all.forEach((c, i) => bySize[c[0]].push(i));
  // 부분집합(남길 주사위) 목록 · 합치기 표
  const subs = all.map(c => { const out = []; const r = (v, cc) => { if (v > 6) { out.push(idx.get(key(cc))); return; } for (let k = 0; k <= c[v]; k++) { cc[v] = k; r(v + 1, cc); } cc[v] = 0; }; r(1, [0, 0, 0, 0, 0, 0, 0]); return out; });
  const add = (a, b) => { const A = all[a], B = all[b], c = [A[0] + B[0]]; for (let v = 1; v <= 6; v++) c[v] = A[v] + B[v]; return idx.get(key(c)); };
  const merge = all.map((_, a) => bySize[5 - all[a][0]] ? bySize[5 - all[a][0]].map(b => [add(a, b), prob[b]]) : []);
  const ofDice = d => { const c = yCounts(d); c[0] = d.length; return idx.get(key(c)); };
  return { all, prob, bySize, subs, merge, ofDice, key, idx };
})();

/* ---------- 칸 가치 평가 (AI 난이도별) ---------- */
// 이 칸을 앞으로 노렸을 때 평균적으로 얻는 점수(기회비용)
const Y_PAR = { c1: 2.1, c2: 5.2, c3: 8.5, c4: 12.1, c5: 15.6, c6: 19.2, ch: 22.0, fk: 13.0, fh: 15.5, ss: 11.5, ls: 11.0, ya: 11.0 };
function yValFn(sc, lv, roundsLeft) {
  const open = yOpen(sc), up = yUpper(sc);
  const openUp = Y_UP.filter(c => sc[c] == null);
  const fut = Math.min(1, (roundsLeft - 1) / Y_TUNE.fd); // 남은 판이 적을수록 기회비용이 작아짐
  // 위쪽 보너스 가능성 (남은 위쪽 칸을 '3개씩' 채운다고 볼 때의 여유)
  const bonusP = (u, opens) => {
    if (u >= Y_BONUS_AT) return 1;
    let par = 0; for (const c of opens) par += 3 * +c[1];
    if (!opens.length) return 0;
    const gap = u + par - Y_BONUS_AT; return 1 / (1 + Math.exp(-gap / Y_TUNE.sd));
  };
  const b0 = bonusP(up, openUp);
  return (cnt, c) => {
    const s = yScoreC(cnt, c);
    if (lv <= 0) return s + (c === 'ch' ? -6 : 0) + (s === 0 && c === 'ya' ? 3 : 0);
    let v = s;
    if (Y_UP.includes(c)) {
      const nu = up + s, rest = openUp.filter(x => x !== c);
      v += Y_BONUS * (bonusP(nu, rest) - b0) * (lv >= 2 ? Y_TUNE.wb : .6);
    }
    v -= (lv >= 2 ? Y_TUNE.wp : .55) * fut * Y_PAR[c];
    return v;
  };
}

/** 한 턴 최적화: 지금 주사위(d)와 남은 굴림(r)에서 남길 주사위 / 기록할 칸 결정 */
function yPlan(sc, dice, r, lv, roundsLeft) {
  const open = yOpen(sc), val = yValFn(sc, lv, roundsLeft);
  const N = YM.all.length;
  const best0 = new Float64Array(N).fill(-1e9), bestC = new Array(N);
  for (const i of YM.bySize[5]) { const cnt = YM.all[i]; for (const c of open) { const x = val(cnt, c); if (x > best0[i]) { best0[i] = x; bestC[i] = c; } } }
  let V = best0; const E = [];
  for (let k = 1; k <= r; k++) {
    const Ek = new Float64Array(N);
    for (let a = 0; a < N; a++) { let s = 0; for (const [m, p] of YM.merge[a]) s += p * V[m]; Ek[a] = s; }
    E[k] = Ek;
    if (k < r) { const V2 = new Float64Array(N).fill(-1e9); for (const i of YM.bySize[5]) { let b = best0[i]; for (const a of YM.subs[i]) if (Ek[a] > b) b = Ek[a]; V2[i] = b; } V = V2; }
  }
  const cur = YM.ofDice(dice);
  let bestKeep = null, bestV = best0[cur];
  if (r > 0) for (const a of YM.subs[cur]) { if (a === cur) continue; if (E[r][a] > bestV + 1e-9) { bestV = E[r][a]; bestKeep = a; } }
  return { keep: bestKeep == null ? null : YM.all[bestKeep], cat: bestC[cur], ev: bestV, now: best0[cur] };
}
/** 남길 조합(개수 배열)을 실제 주사위 위치로 바꾸기 */
function yKeepMask(dice, cnt, cur) {
  // 이미 보관 중인 주사위를 먼저 쓰기 (불필요하게 바꿨다 되돌리는 동작 방지)
  const c = cnt.slice(), m = [false, false, false, false, false];
  if (cur) dice.forEach((v, i) => { if (cur[i] && c[v] > 0) { c[v]--; m[i] = true; } });
  dice.forEach((v, i) => { if (!m[i] && c[v] > 0) { c[v]--; m[i] = true; } });
  return m;
}

/* ---------- 게임 정의 ---------- */
const Y_ROLL_LOCK = 1800, Y_ACT_LOCK = 700; // ms: 다음 굴림까지 · 보관/기록까지 최소 간격
GAMES.yacht = {
  id: 'yacht', name: '3D 야추', icon: '1f3b2', color: 'pink', minP: 1, maxP: 4, hidden: false, ready: true,
  tag: '1~4인 · 주사위', goal: '12라운드 총점 1위', payout: '1등 판돈 × 인원 수',
  setup(P, o) {
    const n = P.length;
    const S = { n, sc: P.map(() => ({})), first: RNG.int(n), round: 1, left: 3, dice: [1, 1, 1, 1, 1], keep: [false, false, false, false, false], rolled: false, rollN: 0, roll: null, last: null, over: false, lv: P.map(p => p.level ?? 1) };
    S.turn = S.first;
    S._ev = [{ t: 'banner', x: `${P[S.first].name} 먼저!` }];
    return S;
  },
  next(S) { if (S.over) return null; return { seat: S.turn, type: 'turn', quiet: S.left < 3 || S.rolled }; },
  aiDelay(S, s, pr, lv) {
    const plan = this.aiAct(S, s, lv), base = TURBO ? 30 : (plan.t === 'keep' ? 380 : plan.t === 'roll' ? 650 : 950) * (0.85 + RNG.float() * .4);
    const busy = (typeof Dice3D !== 'undefined' && Dice3D.remaining) ? Dice3D.remaining() : 0;
    const lock = TURBO || !S.rollAt ? 0 : Math.max(0, (plan.t === 'roll' ? Y_ROLL_LOCK : Y_ACT_LOCK) - (Date.now() - S.rollAt) + 120); // 잠금 시간이 지난 뒤에 움직이게
    return base + Math.max(busy, lock) / speedF();
  },
  act(S, seat, a) {
    if (seat !== S.turn || S.over || !a) return false;
    const ev = [];
    // 굴린 주사위가 멈추기 전에는 다시 굴리기·보관·기록을 받지 않음 (연속 흔들기·연타로 기회가 두 번 쓰이는 것 방지)
    const since = S.rollAt ? Date.now() - S.rollAt : 1e9;
    if (!TURBO && (a.t === 'roll' ? since < Y_ROLL_LOCK : (a.t === 'keep' || a.t === 'keepset' || a.t === 'score') && since < Y_ACT_LOCK)) return false;
    if (a.t === 'roll') {
      if (S.left <= 0) return false;
      if (!S.rolled) S.keep = [false, false, false, false, false];
      const which = []; for (let i = 0; i < 5; i++) if (!S.keep[i]) which.push(i);
      if (!which.length) return false;
      const phys = Array.isArray(a.vals) && a.vals.length === 5 && which.every(i => Number.isInteger(a.vals[i]) && a.vals[i] >= 1 && a.vals[i] <= 6);
      for (const i of which) S.dice[i] = phys ? a.vals[i] : RNG.int(6) + 1; // 물리 결과가 없으면 지금 이 순간의 난수
      S.left--; S.rolled = true; S.rollN++; S.rollAt = Date.now();
      const num = (x, lo, hi, d) => (typeof x === 'number' && isFinite(x)) ? clamp(x, lo, hi) : d;
      const dir = Array.isArray(a.dir) ? [num(a.dir[0], -1, 1, -.85), num(a.dir[1], -1, 1, -.5)] : null;
      S.roll = { id: RNG.u32().toString(36) + S.rollN, n: S.rollN, seat, which, vals: S.dice.slice(), seed: RNG.u32(), tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, dir, pow: num(a.pow, 0, 1, .6), o: Array.isArray(a.o) ? [num(a.o[0], -3.2, 3.2, 2.6), num(a.o[1], -2, 2, 1.4)] : null };
      ev.push({ t: 'sfx', n: 'throw' });
      S._pause = 200; return ev;
    }
    if (a.t === 'keep') {
      const i = a.i | 0; if (!S.rolled || S.left <= 0 || i < 0 || i > 4) return false;
      S.keep[i] = !S.keep[i]; ev.push({ t: 'sfx', n: S.keep[i] ? 'keep' : 'unkeep' });
      return ev;
    }
    if (a.t === 'keepset') { // AI·기계 신이 한 번에 고를 때 (화면에서는 하나씩 보임)
      if (!S.rolled || S.left <= 0 || !Array.isArray(a.m) || a.m.length !== 5) return false;
      S.keep = a.m.map(Boolean); return ev;
    }
    if (a.t === 'score') {
      const c = a.c; if (!S.rolled || !Y_CATS.includes(c) || S.sc[seat][c] != null) return false;
      const v = yScore(S.dice, c), upBefore = yUpper(S.sc[seat]);
      S.sc[seat][c] = v; S.last = { seat, c, v, dice: S.dice.slice() };
      ev.push({ t: 'float', s: seat, x: `${Y_SHORT[c]} +${v}`, c: v > 0 ? 'good' : 'bad' }, { t: 'sfx', n: v > 0 ? 'score' : 'bad' });
      if (upBefore < Y_BONUS_AT && yUpper(S.sc[seat]) >= Y_BONUS_AT) ev.push({ t: 'banner', x: `보너스 +${Y_BONUS}!`, c: 'good' });
      // 다음 차례
      S.turn = (S.turn + 1) % S.n;
      if (S.turn === S.first) S.round++;
      if (S.round > 12) S.over = true;
      S.left = 3; S.rolled = false; S.keep = [false, false, false, false, false]; S.rollAt = 0;
      S._pause = 650; return ev;
    }
    return false;
  },
  /** AI가 다음에 할 한 가지 동작 (남길 주사위는 하나씩 바꾸며 보여 줌) */
  aiAct(S, seat, lv) {
    if (!S.rolled) return { t: 'roll' };
    const key = S.rollN + ':' + S.left + ':' + lv;
    if (!S._ai || S._ai.key !== key) S._ai = { key, plan: this.aiPlan(S, seat, lv) };
    const P = S._ai.plan;
    if (P.score) return { t: 'score', c: P.score };
    for (let i = 0; i < 5; i++) if (S.keep[i] && !P.mask[i]) return { t: 'keep', i };
    for (let i = 0; i < 5; i++) if (!S.keep[i] && P.mask[i]) return { t: 'keep', i };
    return { t: 'roll' };
  },
  aiPlan(S, seat, lv) {
    const sc = S.sc[seat], open = yOpen(sc), roundsLeft = 13 - S.round;
    if (lv <= 0) { // 쉬움: 가장 많은 눈을 남기고, 지금 점수가 가장 큰 칸
      const cnt = yCounts(S.dice);
      let bestC = open[0], bv = -1e9; for (const c of open) { const v = yScoreC(cnt, c) + (c === 'ch' ? -5 : 0) + RNG.float() * 3; if (v > bv) { bv = v; bestC = c; } }
      const good = ['ya', 'ls', 'fh', 'fk'].some(c => open.includes(c) && yScoreC(cnt, c) > 0) || (open.includes('ss') && yScoreC(cnt, 'ss') && !open.includes('ls'));
      if (S.left === 0 || good || RNG.chance(.12)) return { score: bestC };
      let tv = 0, tn = 0; for (let v = 6; v >= 1; v--) if (cnt[v] > tn && (open.includes('c' + v) || open.includes('fk') || open.includes('ya') || open.includes('fh'))) { tn = cnt[v]; tv = v; }
      if (!tv) { for (let v = 6; v >= 1; v--) if (cnt[v] > tn) { tn = cnt[v]; tv = v; } }
      const mask = S.dice.map(v => v === tv); if (mask.every(Boolean)) return { score: bestC };
      return { mask };
    }
    const P = yPlan(sc, S.dice, lv >= 2 ? S.left : Math.min(S.left, 1), lv, roundsLeft); // 보통: 한 번 앞만 봄
    if (!P.keep) return { score: P.cat };
    return { mask: yKeepMask(S.dice, P.keep, S.keep) };
  },
  ai(S, seat, pr, lv) {
    const a = this.aiAct(S, seat, lv);
    // 3D 화면이 있으면 AI도 실제로 컵을 흔들다가 던지고, 물리 결과로 굴림 (나중에 직접 제출)
    if (a.t === 'roll' && typeof Dice3D !== 'undefined' && Dice3D.aiThrow(seat, S.keep.slice(), S.rolled)) return null;
    return a;
  },
  view(S, seat) {
    return { n: S.n, sc: S.sc, turn: S.turn, first: S.first, round: S.round, left: S.left, dice: S.dice.slice(), keep: S.keep.slice(), rolled: S.rolled, roll: S.roll, last: S.last, over: S.over, tot: S.sc.map(yTotal), up: S.sc.map(yUpper) };
  },
  result(S) {
    const tot = S.sc.map(yTotal), order = tot.map((t, i) => i).sort((a, b) => tot[b] - tot[a]);
    const draw = S.n > 1 && tot[order[0]] === tot[order[1]];
    return { places: order, draw, scores: tot, note: S.n > 1 ? order.map(i => `${tot[i]}점`).join(' · ') : `총점 ${tot[0]}점` };
  },
};

/* ---------- 기계 신: 결과는 굴리는 순간 물리로 정해져서 앞날은 못 봄 → 기대값으로 끝까지 계산한 최선의 수 ---------- */
GAMES.yacht.dxm = function (S, me, pr) {
  if (!pr || pr.seat !== me || S.turn !== me || !S.rolled) return null;
  const sc = S.sc[me], P = yPlan(sc, S.dice, S.left, 2, 13 - S.round);
  const rec = P.keep ? { mask: yKeepMask(S.dice, P.keep, S.keep) } : { score: P.cat };
  return { rec, ev: P.ev, cat: P.cat, now: yScore(S.dice, P.cat) };
};

/* ---------- 화면 ---------- */
const Y_ROWS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', '_sub', 'ch', 'fk', 'fh', 'ss', 'ls', 'ya', '_tot'];
function yLabel(c) { return Y_UP.includes(c) ? `${dieSvg(+c[1], 'yd')}<span>${Y_NAME[c].split(' ')[1]}</span>` : `<span>${Y_NAME[c]}</span>`; }
GAMES.yacht.render = function (V) {
  const cur = V.turn, D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  const anim = V.rolled && D3 ? D3.pending(V.roll) : false;
  const showPrev = V.rolled && !anim && !V.over, myTurn = !!V.prompt, canScore = myTurn && showPrev;
  const rec = V.dxm && V.dxm.rec;
  const cell = (i, c) => {
    const v = V.sc[i][c], cc = i === cur && !V.over ? ' cur' : '';
    if (v != null) return `<td class="f${cc}${V.last && V.last.seat === i && V.last.c === c ? ' new' : ''}${v === 0 ? ' z' : ''}">${v}</td>`;
    if (i === cur && showPrev) { const pv = yScore(V.dice, c); return `<td class="pv${cc}${pv ? '' : ' z'}${rec && rec.score === c ? ' dxrec' : ''}">${pv}</td>`; }
    return `<td class="e${cc}"></td>`;
  };
  const rows = Y_ROWS.map(c => {
    if (c === '_sub') return `<tr class="ysub"><td class="yc">소계 <small>63↑ 보너스 +35</small></td>${V.up.map((u, i) => `<td class="${i === cur && !V.over ? 'cur' : ''}${u >= Y_BONUS_AT ? ' ok' : ''}">${u >= Y_BONUS_AT ? '+35' : `${u}<small>/63</small>`}</td>`).join('')}</tr>`;
    if (c === '_tot') return `<tr class="ytot"><td class="yc">총점</td>${V.tot.map((t, i) => `<td class="${i === cur && !V.over ? 'cur' : ''}">${t}</td>`).join('')}</tr>`;
    const open = V.sc[cur][c] == null, tap = canScore && open;
    return `<tr class="yr${tap ? ' tap' : ''}${rec && rec.score === c ? ' dxrow' : ''}"${tap ? ` data-ui="ysc:${c}"` : ''}><td class="yc">${yLabel(c)}</td>${V.P.map((p, i) => cell(i, c)).join('')}</tr>`;
  }).join('');
  const head = `<tr class="yh"><th class="yc"><b>${Math.min(12, V.round)}</b>/12</th>${V.P.map((p, i) => `<th class="${i === cur && !V.over ? 'cur' : ''}" data-seat="${i}">${img(p.av)}<span>${esc(p.name)}</span></th>`).join('')}</tr>`;
  const pips = [0, 1, 2].map(k => `<i class="${k < 3 - V.left ? 'used' : ''}"></i>`).join('');
  const who = V.over ? '게임 끝!' : `${esc(V.P[cur].name)}${myTurn ? ' (나)' : ''}`;
  const table = `<div class="yt n${V.n}"><div class="yt-tray" id="yt-host" data-keep="yt-host"><div class="yt-info"><span class="yt-who">${img(V.P[cur].av)}${who}</span><span class="yt-pips" title="굴림">${pips}</span></div><div class="yt-shelf-lb">보관</div></div>
    <div class="yt-sheet"><table>${head}${rows}</table></div></div>`;
  let bar = '';
  if (V.over) bar = '';
  else if (myTurn) {
    const allKept = V.rolled && V.keep.every(Boolean), is2d = D3 && D3.mode === '2d', armed = !!(D3 && D3.armed && D3.armed()) || !V.rolled;
    bar += dxmYacht(V, anim);
    if (V.left > 0 && !anim && !allKept && V.rolled) {
      if (!armed) bar += btn(`${img('1f3b2', 'ic')} 던지기 모드`, null, 'yellow' + (rec && rec.mask ? ' hint' : ''), { ui: 'cup', sub: `${V.left}번 남음` });
      else bar += btn('보관 모드로', null, 'white', { ui: 'uncup', sub: '주사위 다시 고르기' });
    }
    if (canScore) bar += btn(`${img('1f4dd', 'ic')} 점수 기록`, null, 'green' + (rec && rec.score ? ' hint' : ''), { ui: 'ysc', sub: '크게 보고 골라요' });
    if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
    if (anim) bar += `<div class="hint-line">데굴데굴…</div>`;
    else if (V.left > 0 && !allKept && armed) bar += is2d ? `<div class="hint-line"><b>던지기 모드</b> · 판을 <b>휙 밀어서</b> 던져요</div>` : `<div class="hint-line"><b>던지기 모드</b> · 컵을 <b>잡고 흔들다가 휙</b><br><small>폰을 흔들다가 <b>뒤집어도</b> 돼요 · 천천히 놓으면 내려놓기만</small></div>`;
    else if (V.left > 0 && !allKept) bar += `<div class="hint-line"><b>보관 모드</b> · 주사위를 눌러 <b>보관</b><br>다시 던지려면 <b>던지기 모드</b></div>`;
    else bar += `<div class="hint-line"><b>점수 기록</b>을 눌러 칸을 골라요</div>`;
  } else bar = `<div class="hint-line">${waitMsg(V)}</div>`;
  return { table, bar };
};
GAMES.yacht.afterRender = function (V, ui) {
  const host = document.getElementById('yt-host'); if (!host || typeof Dice3D === 'undefined') return;
  Dice3D.attach(host);
  if (V.over) BGM.stop(); else BGM.play('yacht'); // 배경음악: 던지는 순간 끊겼다가 눈이 확정되면 끊긴 자리부터
  Dice3D.sync(V, ui, { rec: V.dxm && V.dxm.rec && V.dxm.rec.mask, onThrow: () => BGM.hold(), onSettle: r => { BGM.resume(); ySettle(V, r); } });
};
GAMES.yacht.onUi = function (n, t, ui, V) { Sound.play('click'); if (n === 'motion') Dice3D.askPerm(false); if (n === 'cup') Dice3D.scoop(); if (n === 'uncup') Dice3D.uncup(); if (n === 'ysc' || n.startsWith('ysc:')) yScoreSheet(V, ui, n.slice(4) || null); };
/** 점수 기록 창: 칸을 크게 보여 주고, 고른 뒤 한 번 더 확인해야 기록 (손가락 실수 방지) */
function yScoreSheet(V, ui, pre) {
  if (!V || !V.prompt || !V.rolled) return;
  const me = V.turn, sc = V.sc[me], rec = V.dxm && V.dxm.rec && V.dxm.rec.score;
  const open = Y_CATS.filter(c => sc[c] == null);
  let sel = open.includes(pre) ? pre : null;
  const cell = c => { const pv = yScore(V.dice, c); return `<button class="ysc-b${pv ? '' : ' zero'}${c === sel ? ' on' : ''}${c === rec ? ' rec' : ''}" data-c="${c}"><span>${Y_UP.includes(c) ? dieSvg(+c[1], 'yd') : ''}${Y_NAME[c]}</span><b>${pv}</b></button>`; };
  const html = `<div class="ysc-dice">${V.dice.map(v => dieSvg(v, 'yd')).join('')}</div><div class="ysc-grid">${open.map(cell).join('')}</div><button class="btn yellow big ysc-ok" disabled><span>칸을 골라요</span></button>`;
  UI.modal({ title: '점수 기록', html, cls: 'ysc', dismiss: null, back: null, buttons: [{ label: '닫기', v: null, cls: 'white' }], onOpen: w => {
    const ok = w.querySelector('.ysc-ok'), mine = UI._modal; let sent = false; // 이 창만 닫음 (두 번 눌러도 다른 창·결과 창을 닫지 않게)
    const upd = () => { w.querySelectorAll('.ysc-b').forEach(b => b.classList.toggle('on', b.dataset.c === sel)); ok.disabled = !sel; ok.innerHTML = sel ? `<span>${Y_NAME[sel]}에 <b>${yScore(V.dice, sel)}점</b> 기록</span>` : '<span>칸을 골라요</span>'; };
    w.querySelector('.ysc-grid').addEventListener('click', e => { const b = e.target.closest('.ysc-b'); if (!b) return; Sound.play('click'); sel = b.dataset.c; upd(); });
    ok.addEventListener('click', () => { if (!sel || sent || w.classList.contains('out')) return; sent = true; const c = sel; if (UI._modal === mine) mine.done(null); Sound.play('score'); ui.send({ t: 'score', c }); });
    upd();
  } });
}
function ySettle(V, roll) {
  const cnt = yCounts(roll.vals), mx = Math.max(...cnt.slice(1));
  if (mx === 5) UI.fx('yacht', '야추!', '1f3b2');
  else if (yScoreC(cnt, 'ls')) UI.fx('mid', 'L. 스트레이트!', '2728');
  else if (mx === 4) UI.fx('small', '포카드!', '1f3b2');
  else if (yScoreC(cnt, 'fh') && cnt.filter(x => x === 3).length) UI.fx('small', '풀하우스!', '1f3e0');
  else if (yScoreC(cnt, 'ss')) UI.fx('small', 'S. 스트레이트', '2728');
}
function dxmYacht(V, anim) {
  const d = V.dxm; if (!d || !V.prompt || anim) return '';
  let h;
  if (d.rec.score) h = `지금 <b>${Y_NAME[d.rec.score]}</b>에 기록하는 게 최선 → <b>${d.now}점</b>`;
  else h = `빛나는 주사위를 눌러 <b>보관</b>을 맞추고 다시 던지세요<br><small>끝까지 계산한 기대 가치가 가장 높은 선택이에요</small>`;
  return dxmBox(d, h);
}
