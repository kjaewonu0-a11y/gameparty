'use strict';
/* =========================================================
   도미노 (2~4인, 더블식스 28장) — '5의 배수' 점수 내기
   - 2인 7장 · 3~4인 5장씩. 나머지는 뒤집어 둔 더미
   - 양 끝 숫자에 맞는 타일을 이어 붙임 (끝이 더블이면 그 끝은 두 배로 셈)
   - 붙인 뒤 양 끝 합이 5의 배수면 그만큼 점수
   - 낼 게 없으면 더미에서 뽑기(2인은 2장 남김), 더미도 없으면 넘기기
   - 손을 다 비우면(또는 모두 막히면 남은 점이 가장 적은 사람) 남들 손의 점 합을 5 단위로 반올림해 받음
   - 목표 점수(61 또는 35)에 먼저 닿으면 승리
   ========================================================= */
const DO_TILES = (() => { const T = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) T.push([a, b]); return T; })();
const doPips = id => DO_TILES[id][0] + DO_TILES[id][1];
const doDbl = id => DO_TILES[id][0] === DO_TILES[id][1];
const doR5 = x => Math.round(x / 5) * 5;

const DOMINO = {
  id: 'domino', name: '도미노', icon: '1f9f1', color: 'orange', minP: 2, maxP: 4, hidden: true, ready: true,
  tag: '2~4인 · 숫자 타일 잇기', goal: '양 끝 합을 5의 배수로 만들어 목표 점수 먼저', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length;
    const S = { n, goal: o.doGoal === 35 ? 35 : 61, score: new Array(n).fill(0), hand: 0, names: P.map(p => p.name), over: false, winner: -1, log: [], last: null, lead: -1 };
    this.deal(S);
    S._ev = [{ t: 'banner', x: `${S.goal}점 먼저! · ${P[S.turn].name} 먼저` }];
    return S;
  },
  deal(S) {
    const deck = RNG.shuffle(DO_TILES.map((_, i) => i)), k = S.n === 2 ? 7 : 5;
    S.hands = Array.from({ length: S.n }, () => deck.splice(0, k));
    S.bone = deck; S.c = null; S.L = []; S.R = []; S.passes = 0; S.hand++; S.handEnd = null; S.drew = 0;
    if (S.lead < 0) { // 첫 판: 가장 큰 더블(없으면 가장 큰 타일)을 가진 사람이 먼저
      let best = -1, who = 0;
      S.hands.forEach((h, s) => h.forEach(id => { const v = (doDbl(id) ? 100 : 0) + doPips(id) * 2 + DO_TILES[id][1] * .1; if (v > best) { best = v; who = s; } }));
      S.turn = who;
    } else S.turn = S.lead;
  },
  /** 양 끝 값 */
  ends(S) {
    if (!S.c) return null;
    const l = S.L.length ? S.L[S.L.length - 1] : { out: S.c.a, id: S.c.id }, r = S.R.length ? S.R[S.R.length - 1] : { out: S.c.b, id: S.c.id };
    return { l: l.out, r: r.out, ld: doDbl(l.id), rd: doDbl(r.id) };
  },
  endSum(S) {
    const e = this.ends(S); if (!e) return 0;
    if (!S.L.length && !S.R.length) return doPips(S.c.id); // 첫 타일 하나뿐
    return e.l * (e.ld ? 2 : 1) + e.r * (e.rd ? 2 : 1);
  },
  /** 낼 수 있는 곳: [{id, side}] */
  plays(S, seat) {
    const out = [], e = this.ends(S);
    for (const id of S.hands[seat]) {
      const [a, b] = DO_TILES[id];
      if (!e) { out.push({ id, side: 'C' }); continue; }
      if (a === e.l || b === e.l) out.push({ id, side: 'L' });
      if (a === e.r || b === e.r) out.push({ id, side: 'R' });
    }
    // 양 끝 값이 같으면 왼쪽·오른쪽이 똑같은 수라 하나만 남김 (점수도 같음)
    if (e && e.l === e.r && e.ld === e.rd) { const seen = new Set(); return out.filter(p => { if (seen.has(p.id)) return false; seen.add(p.id); return true; }); }
    return out;
  },
  canDraw(S) { return S.bone.length > (S.n === 2 ? 2 : 0); },
  next(S) {
    if (S.over) return null;
    if (S.handEnd) return { seat: null, type: 'handend', race: { seats: [] }, auto: TURBO ? 30 : 3600 };
    const P = this.plays(S, S.turn);
    return { seat: S.turn, type: P.length ? 'play' : 'stuck', quiet: S.drew > 0 };
  },
  think(pr) { return pr.type === 'stuck' ? 500 : 900; },
  aiDelay(S, s, pr) { return TURBO ? 20 : (pr.type === 'stuck' ? 420 : 900) * (.85 + RNG.float() * .4); },
  act(S, seat, a) {
    if (S.over || !a) return false;
    const ev = [];
    if (S.handEnd) { if (a.t !== 'auto') return false; this.deal(S); ev.push({ t: 'banner', x: `${S.hand}번째 판 · ${S.names[S.turn]} 먼저` }, { t: 'sfx', n: 'shuffle' }); return ev; }
    if (seat !== S.turn) return false;
    const H = S.hands[seat];
    if (a.t === 'draw') {
      if (this.plays(S, seat).length || !this.canDraw(S)) return false;
      H.push(S.bone.pop()); S.drew++; ev.push({ t: 'sfx', n: 'card' });
      if (this.plays(S, seat).length) ev.push({ t: 'private', s: seat, e: { t: 'toast', x: `${S.drew}장 뽑아서 낼 수 있는 게 생겼어요` } });
      return ev;
    }
    if (a.t === 'pass') {
      if (this.plays(S, seat).length || this.canDraw(S)) return false;
      S.passes++; this.addLog(S, `${S.names[seat]}: 낼 게 없어 넘김`); ev.push({ t: 'float', s: seat, x: '넘김' });
      S.last = { id: RNG.u32().toString(36), seat, pass: true, drew: S.drew };
      if (S.passes >= S.n) { this.block(S, ev); return ev; }
      this.advance(S); return ev;
    }
    if (a.t !== 'play') return false;
    const P = this.plays(S, seat), side = a.side || (P.find(p => p.id === a.id) || {}).side;
    const ok = P.some(p => p.id === a.id && (p.side === side || p.side === 'C'));
    if (!ok) return false;
    const [x, y] = DO_TILES[a.id];
    H.splice(H.indexOf(a.id), 1);
    if (!S.c) S.c = { id: a.id, a: x, b: y };
    else if (side === 'L') { const e = this.ends(S).l; S.L.push({ id: a.id, in: e, out: x === e ? y : x }); }
    else { const e = this.ends(S).r; S.R.push({ id: a.id, in: e, out: x === e ? y : x }); }
    const sum = this.endSum(S), pts = sum > 0 && sum % 5 === 0 ? sum : 0;
    S.passes = 0;
    S.last = { id: RNG.u32().toString(36), seat, tid: a.id, side: S.L.length + S.R.length ? side : 'C', sum, pts, drew: S.drew };
    if (pts) { S.score[seat] += pts; ev.push({ t: 'float', s: seat, x: `+${pts}점!`, c: 'good' }, { t: 'sfx', n: 'coin' }); this.addLog(S, `${S.names[seat]}: 끝 합 ${sum} → +${pts}점`); }
    else ev.push({ t: 'sfx', n: 'chip' });
    if (this.checkGoal(S, seat, ev)) return ev;
    if (!H.length) { this.domino(S, seat, ev); return ev; }
    this.advance(S);
    return ev;
  },
  advance(S) { S.turn = (S.turn + 1) % S.n; S.drew = 0; },
  addLog(S, x) { S.log.push(x); if (S.log.length > 30) S.log.shift(); },
  checkGoal(S, seat, ev) {
    if (S.score[seat] < S.goal) return false;
    S.over = true; S.winner = seat; ev.push({ t: 'banner', x: `${S.names[seat]} ${S.goal}점 달성! 승리`, c: 'good' });
    return true;
  },
  domino(S, seat, ev) {
    const pts = doR5(S.hands.reduce((a, h, s) => a + (s === seat ? 0 : h.reduce((x, id) => x + doPips(id), 0)), 0));
    S.score[seat] += pts; S.lead = seat;
    S.handEnd = { why: 'domino', who: seat, pts, hands: S.hands.map(h => h.slice()) };
    ev.push({ t: 'banner', x: `${S.names[seat]} 다 냈다! +${pts}점`, c: 'good' }, { t: 'sfx', n: 'good' });
    this.addLog(S, `${S.names[seat]}: 손을 다 비움 → 남들 점 합 +${pts}점`);
    this.checkGoal(S, seat, ev);
  },
  block(S, ev) {
    const sums = S.hands.map(h => h.reduce((x, id) => x + doPips(id), 0)), mn = Math.min(...sums), who = sums.filter(v => v === mn).length === 1 ? sums.indexOf(mn) : -1;
    let pts = 0;
    if (who >= 0) { pts = doR5(sums.reduce((a, v, s) => a + (s === who ? 0 : v), 0)); S.score[who] += pts; S.lead = who; }
    else S.lead = (S.turn + 1) % S.n;
    S.handEnd = { why: 'block', who, pts, hands: S.hands.map(h => h.slice()) };
    ev.push({ t: 'banner', x: who >= 0 ? `모두 막힘! 점이 가장 적은 ${S.names[who]} +${pts}점` : '모두 막힘! 점이 같아서 점수 없음' });
    this.addLog(S, who >= 0 ? `모두 막힘 → ${S.names[who]} +${pts}점` : '모두 막힘 (무승부)');
    if (who >= 0) this.checkGoal(S, who, ev);
  },
  ai(S, seat, pr, lv) {
    if (pr.type === 'stuck') return this.canDraw(S) ? { t: 'draw' } : { t: 'pass' };
    if (pr.type !== 'play') return null;
    return doAi(this, S, seat, lv);
  },
  dxm(S, me, pr) { if (!pr || pr.seat !== me || pr.type !== 'play') return null; const a = doAi(this, S, me, 3); return a ? { rec: a } : null; },
  view(S, seat) {
    const he = S.handEnd;
    return {
      n: S.n, goal: S.goal, score: S.score.slice(), hand: S.hand, turn: S.turn, over: S.over, winner: S.winner,
      my: seat >= 0 && seat < S.n ? S.hands[seat].slice() : [], counts: S.hands.map(h => h.length), bone: S.bone.length, canDraw: this.canDraw(S),
      c: S.c, L: S.L.map(x => ({ ...x })), R: S.R.map(x => ({ ...x })), ends: this.ends(S), last: S.last, log: S.log.slice(-8),
      plays: seat === S.turn && !he ? this.plays(S, seat) : [], handEnd: he ? { ...he, hands: (he.hands || []).map(h => h.slice()) } : null, drew: S.drew,
    };
  },
  result(S) {
    const order = S.score.map((_, i) => i).sort((a, b) => (b === S.winner) - (a === S.winner) || S.score[b] - S.score[a] || a - b);
    return { places: order, draw: false, scores: S.score.slice() };
  },
};

/* ---------- AI ---------- */
function doAi(G, S, seat, lv) {
  const P = G.plays(S, seat); if (!P.length) return null;
  if (lv === 0 && RNG.chance(.35)) { const p = RNG.pick(P); return { t: 'play', id: p.id, side: p.side }; }
  const H = S.hands[seat];
  // 내가 못 보는 타일 (상대 손 + 더미): 다음 사람이 이 끝으로 점수를 낼 수 있을지 어림잡기
  const seen = new Set([...H, ...(S.c ? [S.c.id] : []), ...S.L.map(x => x.id), ...S.R.map(x => x.id)]);
  const unknown = DO_TILES.map((_, i) => i).filter(i => !seen.has(i));
  let best = null;
  for (const p of P) {
    // 놓아 보고 점수 계산 후 되돌림
    const snap = { c: S.c, L: S.L.slice(), R: S.R.slice() }, [x, y] = DO_TILES[p.id];
    if (!S.c) S.c = { id: p.id, a: x, b: y };
    else if (p.side === 'L') { const e = G.ends(S).l; S.L = [...S.L, { id: p.id, in: e, out: x === e ? y : x }]; }
    else { const e = G.ends(S).r; S.R = [...S.R, { id: p.id, in: e, out: x === e ? y : x }]; }
    const sum = G.endSum(S), pts = sum > 0 && sum % 5 === 0 ? sum : 0, e = G.ends(S);
    let v = pts * 1.0;
    if (S.score[seat] + pts >= S.goal) v += 1000;
    v += doPips(p.id) * (lv >= 1 ? .12 : .05) + (doDbl(p.id) ? (lv >= 1 ? .8 : .2) : 0);
    // 남은 손으로 양 끝에 이어 붙일 수 있는지 (막히지 않게)
    const rest = H.filter(id => id !== p.id), fits = v2 => rest.some(id => DO_TILES[id].includes(v2));
    if (lv >= 1) v += (fits(e.l) ? .6 : 0) + (fits(e.r) ? .6 : 0);
    if (lv >= 2) { // 다음 사람이 낼 수 있는 점수의 기대값만큼 빼기
      let exp = 0;
      for (const id of unknown) {
        const [a, b] = DO_TILES[id];
        for (const side of ['l', 'r']) {
          const ev = e[side]; if (a !== ev && b !== ev) continue;
          const out = a === ev ? b : a, dbl = a === b;
          const other = side === 'l' ? e.r * (e.rd ? 2 : 1) : e.l * (e.ld ? 2 : 1), s2 = other + out * (dbl ? 2 : 1);
          if (s2 % 5 === 0 && s2 > 0) exp = Math.max(exp, s2);
        }
      }
      v -= exp * (lv >= 3 ? .45 : .3);
    }
    v += RNG.float() * (lv >= 3 ? .01 : lv >= 2 ? .2 : .8);
    S.c = snap.c; S.L = snap.L; S.R = snap.R;
    if (!best || v > best.v) best = { v, p };
  }
  return { t: 'play', id: best.p.id, side: best.p.side };
}

/* ---------- 화면 ---------- */
const DO_PIP = { 0: [], 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], 5: [[.27, .27], [.73, .27], [.5, .5], [.27, .73], [.73, .73]], 6: [[.27, .22], [.73, .22], [.27, .5], [.73, .5], [.27, .78], [.73, .78]] };
/** 타일 그림 (x,y 왼쪽 위, 가로면 w=2 h=1) — v1: 왼쪽/위, v2: 오른쪽/아래 */
function doTileSVG(x, y, vert, v1, v2, cls = '', attrs = '') {
  const w = vert ? 1 : 2, h = vert ? 2 : 1;
  let s = `<g class="do-t ${cls}"${attrs}><rect x="${x + .04}" y="${y + .04}" width="${w - .08}" height="${h - .08}" rx=".14" class="do-face"/>`;
  s += vert ? `<line x1="${x + .16}" y1="${y + 1}" x2="${x + .84}" y2="${y + 1}" class="do-line"/>` : `<line x1="${x + 1}" y1="${y + .16}" x2="${x + 1}" y2="${y + .84}" class="do-line"/>`;
  const half = (hx, hy, v) => DO_PIP[v].map(([px, py]) => `<circle cx="${hx + px}" cy="${hy + py}" r=".085" class="do-pip${v === 6 || v === 5 ? '' : ''}"/>`).join('');
  s += vert ? half(x, y, v1) + half(x, y + 1, v2) : half(x, y, v1) + half(x + 1, y, v2);
  return s + '</g>';
}
/** 줄 배치: 가운데 타일에서 오른쪽 팔은 오른쪽으로 가다 아래로 꺾고, 왼쪽 팔은 왼쪽으로 가다 위로 꺾음 */
function doLayout(V, W) {
  if (!V.c) return { items: [], box: [-3, -2, 6, 4] };
  const items = [], cd = doDbl(V.c.id);
  const cw = cd ? 1 : 2;
  items.push({ x: -cw / 2, y: cd ? -1 : -.5, vert: cd, v1: V.c.a, v2: V.c.b, id: V.c.id, k: 'C' });
  const arm = (list, dir0, dy) => {
    let dir = dir0, x = dir0 > 0 ? cw / 2 : -cw / 2, row = 0;
    for (const t of list) {
      const dbl = doDbl(t.id), len = dbl ? 1 : 2;
      if ((dir > 0 && x + len > W / 2) || (dir < 0 && x - len < -W / 2)) { row++; dir = -dir; x = dir < 0 ? W / 2 : -W / 2; }
      const y0 = row * dy;
      const left = dir > 0 ? x : x - len;
      if (dbl) items.push({ x: left, y: y0 - 1, vert: true, v1: t.out, v2: t.out, id: t.id });
      else items.push({ x: left, y: y0 - .5, vert: false, v1: dir > 0 ? t.in : t.out, v2: dir > 0 ? t.out : t.in, id: t.id });
      x += dir * len;
    }
  };
  arm(V.R, 1, 2.3); arm(V.L, -1, -2.3);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  items.forEach(t => { x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x + (t.vert ? 1 : 2)); y1 = Math.max(y1, t.y + (t.vert ? 2 : 1)); });
  return { items, box: [x0 - .6, y0 - .6, x1 - x0 + 1.2, y1 - y0 + 1.2] };
}
function doRender(V, ui) {
  const myPlay = !!(V.prompt && V.prompt.type === 'play'), myStuck = !!(V.prompt && V.prompt.type === 'stuck');
  let sel = myPlay ? ui.local.doSel : null; if (sel != null && !V.plays.some(p => p.id === sel)) sel = ui.local.doSel = null;
  const rec = V.dxm && myPlay ? V.dxm.rec : null;
  const land = typeof innerWidth !== 'undefined' && innerWidth > innerHeight * 1.3;
  const L = doLayout(V, land ? 15 : 9);
  const lastId = V.last && V.last.tid != null ? V.last.tid : -1;
  let chain = `<svg class="do-svg" viewBox="${L.box.join(' ')}" preserveAspectRatio="xMidYMid meet">`;
  L.items.forEach(t => { chain += doTileSVG(t.x, t.y, t.vert, t.v1, t.v2, t.id === lastId ? 'new' : ''); });
  // 고른 타일을 놓을 수 있는 끝 표시
  if (sel != null && V.c) {
    const opts = V.plays.filter(p => p.id === sel);
    const endItem = side => { const arr = side === 'L' ? V.L : V.R; const id = arr.length ? arr[arr.length - 1].id : V.c.id; return L.items.filter(t => t.id === id).pop(); };
    opts.forEach(p => { const t = endItem(p.side); if (!t) return; const cx = t.x + (t.vert ? .5 : 1), cy = t.y + (t.vert ? 1 : .5); chain += `<g class="do-end" data-act='${JSON.stringify({ t: 'play', id: sel, side: p.side })}'><circle cx="${cx}" cy="${cy}" r="1.25"/><text x="${cx}" y="${cy + .32}" text-anchor="middle">${p.side === 'L' ? '◀' : '▶'}</text></g>`; });
  }
  chain += '</svg>';
  if (!V.c) chain = `<div class="do-empty">${V.prompt && V.prompt.type === 'play' ? '아무 타일이나 하나 내서 시작해요' : '첫 타일을 기다려요'}</div>`;
  const seats = Array.from({ length: V.n }, (_, s) => `<div class="do-seat${s === V.turn && !V.over && !V.handEnd ? ' cur' : ''}${s === V.me ? ' me' : ''}" data-seat="${s}">${img(V.P[s].av)}<span class="ld-nm">${esc(V.P[s].name)}</span><b class="do-sc">${V.score[s]}</b><span class="do-cnt">${s === V.me ? '' : `${'▮'.repeat(Math.min(7, V.counts[s]))}${V.counts[s] > 7 ? '+' : ''}`}</span></div>`).join('');
  const sum = V.c ? (V.L.length + V.R.length ? V.ends.l * (V.ends.ld ? 2 : 1) + V.ends.r * (V.ends.rd ? 2 : 1) : DO_TILES[V.c.id][0] + DO_TILES[V.c.id][1]) : 0;
  const head = `<div class="do-head"><span>${V.hand}번째 판 · 목표 <b>${V.goal}</b>점</span><span>더미 <b>${V.bone}</b>장</span>${V.c ? `<span>양 끝 합 <b class="${sum % 5 === 0 && sum ? 'g' : ''}">${sum}</b></span>` : ''}</div>`;
  // 내 손
  const hand = V.my.slice().sort((a, b) => DO_TILES[a][0] - DO_TILES[b][0] || DO_TILES[a][1] - DO_TILES[b][1]).map(id => {
    const ok = myPlay && V.plays.some(p => p.id === id), [a, b] = DO_TILES[id];
    return `<svg class="do-h${ok ? ' ok' : ''}${sel === id ? ' sel' : ''}${rec && rec.id === id ? ' rec' : ''}" viewBox="0 0 1 2"${ok ? ` data-ui="dt:${id}"` : ''}>${doTileSVG(0, 0, true, a, b)}</svg>`;
  }).join('');
  let over = '';
  if (V.handEnd) {
    const he = V.handEnd;
    over = `<div class="do-over"><b>${he.why === 'domino' ? `${esc(V.P[he.who].name)} 다 냈다!` : '모두 막힘!'}</b>${he.who >= 0 ? ` +${he.pts}점` : ' 점수 없음'}<div class="do-oh">${he.hands.map((h, s) => `<div>${img(V.P[s].av)}${h.length ? h.map(id => `<svg class="do-mini" viewBox="0 0 2 1">${doTileSVG(0, 0, false, DO_TILES[id][0], DO_TILES[id][1])}</svg>`).join('') : '<small>없음</small>'}</div>`).join('')}</div></div>`;
  }
  const table = `<div class="do">${head}<div class="do-seats">${seats}</div><div class="do-board">${chain}${over}</div><div class="do-hand">${hand || '<small class="do-none">손에 타일이 없어요</small>'}</div></div>`;
  let bar = '';
  if (V.over) bar = '';
  else if (myPlay) {
    if (rec) bar += dxmBox(V.dxm, `빛나는 타일을 <b>${rec.side === 'L' ? '왼쪽' : rec.side === 'R' ? '오른쪽' : '가운데'}</b>에 내는 게 지금 최선이에요`);
    if (sel != null) {
      const opts = V.plays.filter(p => p.id === sel);
      opts.forEach(p => {
        const e = V.ends, [a, b] = DO_TILES[sel];
        let pts = 0; if (e) { const ev = p.side === 'L' ? e.l : e.r, out = a === ev ? b : a, dbl = a === b; const other = p.side === 'L' ? e.r * (e.rd ? 2 : 1) : e.l * (e.ld ? 2 : 1); const s2 = other + out * (dbl ? 2 : 1); pts = s2 % 5 === 0 && s2 ? s2 : 0; }
        bar += btn(`${p.side === 'L' ? '◀ 왼쪽 끝에' : p.side === 'R' ? '오른쪽 끝에 ▶' : '내기'}${pts ? ` <b>+${pts}</b>` : ''}`, { t: 'play', id: sel, side: p.side }, pts ? 'yellow' : 'green');
      });
      bar += `<div class="hint-line">다른 타일을 누르면 바꿔요</div>`;
    } else bar += `<div class="hint-line">낼 <b>타일</b>을 눌러요<br><small>양 끝 합이 5의 배수가 되면 점수!</small></div>`;
  } else if (myStuck) {
    if (V.canDraw) bar += `<div class="hint-line">낼 수 있는 타일이 없어요</div>` + btn(`${img('1f0cf', 'ic')} 더미에서 뽑기`, { t: 'draw' }, 'yellow', { big: true, sub: V.drew ? `${V.drew}장 뽑음` : '' });
    else bar += `<div class="hint-line">낼 수도 뽑을 수도 없어요</div>` + btn('넘기기', { t: 'pass' }, 'white', { big: true });
  } else bar = `<div class="hint-line">${V.handEnd ? '다음 판을 준비해요…' : waitMsg(V)}</div>`;
  return { table, bar };
}
DOMINO.render = doRender;
DOMINO.afterRender = function (V, ui) { if (!(V.prompt && V.prompt.type === 'play')) ui.local.doSel = null; };
DOMINO.onUi = function (n, t, ui, V) {
  if (!n.startsWith('dt:') || !V) return;
  const id = +n.slice(3);
  const opts = V.plays.filter(p => p.id === id);
  Sound.play('click');
  if (opts.length === 1 && ui.local.doSel === id) { ui.send({ t: 'play', id, side: opts[0].side }); return; } // 두 번 누르면 바로 내기
  if (opts.length === 1 && (!V.c)) { ui.send({ t: 'play', id, side: 'C' }); return; }
  ui.local.doSel = ui.local.doSel === id ? null : id; ui.rerender();
};
GAMES.domino = DOMINO;

const DOMINO_RULES = [
  ['목표', '<p>타일을 이어 붙여 <b>양 끝 숫자의 합이 5의 배수</b>가 되게 만들면 그만큼 점수! <b>목표 점수</b>(61점, 빠른 게임 35점)에 먼저 닿으면 이겨요. (2~4인)</p>'],
  ['타일', '<p>0~6 점이 두 칸에 찍힌 타일 28장이에요. 처음에 2인은 7장, 3~4인은 5장씩 받고 나머지는 뒤집어 둔 <b>더미</b>예요.</p>'],
  ['내기', '<ul><li>첫 판은 가장 큰 <b>더블</b>(두 칸 숫자가 같은 타일)을 가진 사람이 먼저, 그다음 판은 지난 판에 이긴 사람이 먼저 내요.</li><li>줄의 <b>왼쪽 끝이나 오른쪽 끝</b> 숫자와 같은 숫자가 있는 타일을 이어 붙여요.</li><li>더블은 줄에 가로질러 놓이고, 그 끝은 <b>두 배</b>로 세요.</li></ul>'],
  ['점수', '<ul><li>타일을 놓은 뒤 <b>양 끝 합</b>이 5·10·15·20…이면 그만큼 바로 점수예요. 예: 끝이 4와 6 → 10점, 끝이 더블 5와 0 → 10점.</li><li>손을 <b>다 비우면</b> 다른 사람들 손에 남은 점의 합을 5 단위로 반올림해 받아요.</li><li>아무도 못 내서 <b>모두 막히면</b> 남은 점이 가장 적은 사람이 같은 방식으로 받아요.</li></ul>'],
  ['낼 게 없을 때', '<p>더미에서 한 장씩 뽑아요 (2인은 마지막 2장은 못 뽑아요). 더미도 없으면 넘겨요.</p>'],
  ['하는 법', '<p>타일을 누르면 놓을 수 있는 끝이 빛나요. 끝을 누르거나 아래 버튼을 눌러 내요. 놓을 곳이 하나뿐이면 같은 타일을 한 번 더 눌러도 돼요.</p>'],
];
