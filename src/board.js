'use strict';
/* =========================================================
   세계 일주 보드 (오리지널 땅따먹기 보드게임, 2~4인)
   40칸 직사각형 판(가로 14 × 세로 8). 주사위 2개는 3D 컵으로 직접 던짐 → 물리로 나온 눈
   ========================================================= */
const BD_G = [ // 도시 묶음: 색 · 건물 한 단계 값
  { c: '#a0673a', b: 50 }, { c: '#4cc9f0', b: 50 }, { c: '#f72585', b: 100 }, { c: '#fb8500', b: 100 },
  { c: '#e63946', b: 150 }, { c: '#ffb703', b: 150 }, { c: '#2a9d8f', b: 200 }, { c: '#3a0ca3', b: 200 },
];
const BD_CELLS = (() => {
  const C = (name, g, p, short) => ({ t: 'city', name, g, p, short: short || name });
  const L = () => ({ t: 'luck', name: '행운 카드', short: '행운', em: '1f340' });
  const TR = (name, em, p, r) => ({ t: 'tour', name, p, r, short: name, em }); // 부루마불 제주도·여객선 같은 특수 땅: 건물 없이 통행료 고정
  return [
    { t: 'start', name: '출발', short: '출발', em: '1f6a9' },
    C('방콕', 0, 60), L(), C('하노이', 0, 60), C('마닐라', 0, 80), C('카이로', 1, 100), TR('제주도', '1f30b', 200, 300), C('이스탄불', 1, 100), L(), C('두바이', 1, 120), C('아테네', 2, 140), C('로마', 2, 140), C('마드리드', 2, 160),
    { t: 'island', name: '무인도', short: '무인도', em: '1f3dd' },
    L(), C('암스테르담', 3, 180, '암스텔'), C('베를린', 3, 180), TR('알프스 열차', '1f69e', 300, 250), C('스톡홀름', 3, 200), L(),
    { t: 'space', name: '우주여행', short: '우주여행', em: '1f680' },
    C('시드니', 4, 220), C('오클랜드', 4, 220), L(), C('하와이', 4, 240), TR('부산', '1f30a', 500, 600), C('리우데자네이루', 5, 260, '리우'), C('부에노스아이레스', 5, 260, '부에노스'), L(), C('멕시코시티', 5, 280, '멕시코'), C('런던', 6, 300), C('도쿄', 6, 300), C('샌프란시스코', 6, 320, '샌프란'),
    { t: 'fund', name: '복지기금', short: '복지기금', em: '1f4b0' },
    L(), TR('크루즈', '1f6a2', 450, 400), C('파리', 7, 350), C('뉴욕', 7, 350), { t: 'tax', name: '기부', short: '기부', em: '1f49d' }, C('서울', 7, 400),
  ];
})();
/* 경제는 부루마불(시작 243만·월급 20만·땅 5~35만·별장/빌딩/호텔 = 1:3:5)을 10배로 맞춤 */
const BD_START = 2400, BD_LATE = 200, BD_SALARY = 200, BD_TAX = 150, BD_ROUNDS = 20, BD_LV = ['땅', '별장', '빌딩', '호텔'], BD_LV_EM = ['', '1f3e0', '1f3e2', '1f3e8'];
const BD_RENT = [.08, .45, 2.8, 4.4]; // 땅값 대비 통행료: 대지료 · 별장 · 빌딩 · 호텔 (부루마불 비율)
const BD_LVC = [0, 1, 3, 5]; // 건물값(묶음 기준값 배수): 별장 1 · 빌딩 3 · 호텔 5 — 위 단계로 올리면 차액만 냄
const BD_TCOL = ['#1e63c8', '#e63946', '#4cc9f0', '#ff8fab']; // 팀전: 청팀(1·3번째) · 홍팀(2·4번째)
/** 칸 → 판 위치 (가로: 14열×8행, 세로: 8열×14행) */
function bdXY(k) {
  let c, r;
  if (k <= 13) { c = 14 - k; r = 8; } else if (k <= 20) { c = 1; r = 8 - (k - 13); } else if (k <= 33) { c = 1 + (k - 20); r = 1; } else { c = 14; r = 1 + (k - 33); }
  return { c, r, pc: 9 - r, pr: c };
}
const bdFmt = v => (v < 0 ? '-' : '') + Math.abs(Math.round(v)).toLocaleString('ko-KR') + '만';
const BD_CARDS = [
  { x: '여행 경비 지원! 은행에서 100만을 받아요', f: 'cash', v: 100 },
  { x: '복권 당첨! 200만을 받아요', f: 'cash', v: 200 },
  { x: '공항 면세점에서 과소비… 은행에 80만을 내요', f: 'cash', v: -80 },
  { x: '출발점으로 순간 이동! 월급도 받아요', f: 'go', v: 0 },
  { x: '폭풍으로 결항! 무인도로 가요', f: 'island' },
  { x: '우주여행 당첨! 우주정거장으로 가요', f: 'go', v: 20 },
  { x: '생일 축하해요! 모두에게 20만씩 받아요', f: 'each', v: 20 },
  { x: '단체 여행 가이드비: 모두에게 20만씩 내요', f: 'each', v: -20 },
  { x: '건물 수리비: 별장 30만 · 빌딩 60만 · 호텔 100만씩 내요', f: 'repair' },
  { x: '반액 대매출! 가장 비싼 내 땅을 반값에 은행에 팔아요', f: 'sale' },
  { x: '길을 잘못 들었어요. 뒤로 3칸', f: 'back', v: 3 },
  { x: '무인도 탈출권! 무인도에 가면 바로 나올 수 있어요', f: 'pass' },
  { x: '가장 가까운 관광지로 이동해요', f: 'tour' },
  { x: '기부 천사! 복지기금에 50만을 내요', f: 'fund', v: 50 },
  { x: 'VIP 쿠폰! 다음 통행료는 반값이에요', f: 'half' },
  { x: '서울 관광 초대권! 서울로 가요', f: 'go', v: 39 },
  { x: '여행 블로그 대박! 광고 수익 150만을 받아요', f: 'cash', v: 150 },
];
/** 팀전: 같은 팀인지 (1·3번째 = 청팀, 2·4번째 = 홍팀) */
const bdMate = (S, a, b) => a === b || (!!S.team && a >= 0 && b >= 0 && a % 2 === b % 2);
const bdRentLv = (c, lv) => c.t === 'tour' ? c.r : Math.round(c.p * BD_RENT[lv]);
/** 지금 그 칸의 통행료 */
function bdRent(S, k) { const o = S.own[k]; return o < 0 ? 0 : bdRentLv(BD_CELLS[k], S.lv[k]); }
const bdBuildCost = k => BD_G[BD_CELLS[k].g].b;
/** lv 단계까지 지은 건물값 합 · cur → to 로 올리는 값 */
const bdLvCost = (k, lv) => BD_LVC[lv] * bdBuildCost(k);
const bdUpCost = (k, cur, to) => bdLvCost(k, to) - bdLvCost(k, cur);
/** 땅값 + 지은 건물값 (총자산 계산용) */
const bdValue = (S, k) => BD_CELLS[k].p + (BD_CELLS[k].t === 'city' ? bdLvCost(k, S.lv[k]) : 0);
const bdAssets = (S, i) => S.p[i].out ? 0 : S.p[i].cash + BD_CELLS.reduce((a, c, k) => a + (S.own[k] === i ? bdValue(S, k) : 0), 0);
const bdTeamAssets = (S, t) => S.p.reduce((a, _, i) => a + (i % 2 === t ? bdAssets(S, i) : 0), 0);
const bdTeamOut = (S, t) => S.p.every((q, j) => j % 2 !== t || q.out);

GAMES.board = {
  id: 'board', name: '세계 일주 보드', icon: '1f5fa-fe0f', color: 'blue', minP: 2, maxP: 4, hidden: false, ready: true,
  tag: '2~4인 · 땅따먹기', goal: `상대를 모두 파산시키거나 ${BD_ROUNDS}바퀴 뒤 총자산 1등`, payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length;
    const S = { maxR: o.short ? 10 : BD_ROUNDS, n, p: P.map(() => ({ pos: 0, cash: BD_START, out: false, island: 0, fly: false, pass: 0, half: false, dbl: 0, outAt: 0 })), own: Array(40).fill(-1), lv: Array(40).fill(0),
      turn: RNG.int(n), phase: 'roll', rollN: 1, round: 1, fund: 0, deck: RNG.shuffle(BD_CARDS.map((_, i) => i)), dice: [1, 1], roll: null, again: false, walk: null, fx: null, msg: '', over: false, names: P.map(p => p.name), outN: 0 };
    S.first = S.turn;
    // 늦게 출발할수록 땅을 먼저 살 기회가 적어서, 순서마다 출발 자금 +200만 (시뮬레이션으로 먼저 하는 사람 승률을 맞춤)
    for (let k = 1; k < n; k++) S.p[(S.first + k) % n].cash += BD_LATE * k;
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저!` }, { t: 'toast', x: `뒤 순서일수록 출발 자금 +${bdFmt(BD_LATE)}씩` }];
    return S;
  },
  next(S) { if (S.over) return null; return { seat: S.turn, type: S.phase, quiet: S.phase !== 'roll' && S.phase !== 'fly' }; },
  think(pr) { return pr.type === 'roll' ? 600 : 900; },
  aiDelay(S, s, pr) { const b = TURBO ? 30 : (pr.type === 'roll' ? 550 : 800) * (.85 + RNG.float() * .4); return b + bdBusyMs(S) / speedF(); },
  act(S, seat, a) {
    if (seat !== S.turn || S.over || !a) return false;
    const p = S.p[seat], fx = [];
    const begin = () => { S.walk = { id: RNG.u32().toString(36), seat, from: p.pos, path: [] }; S.fx = { id: S.walk.id, list: fx }; S.msg = ''; };
    if (a.t === 'roll') {
      if (S.phase !== 'roll') return false;
      const ok = Array.isArray(a.vals) && a.vals.length >= 2 && a.vals.slice(0, 2).every(v => Number.isInteger(v) && v >= 1 && v <= 6);
      const d = ok ? a.vals.slice(0, 2) : [RNG.int(6) + 1, RNG.int(6) + 1]; // 물리 결과가 없으면(2D) 던지는 이 순간의 난수
      S.dice = d.slice(); S.roll = { id: RNG.u32().toString(36), which: [0, 1], vals: d.slice(), tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.rollN, seat };
      begin();
      const dbl = d[0] === d[1], sum = d[0] + d[1];
      if (p.island > 0) {
        S.again = false;
        if (dbl) { p.island = 0; fx.push({ t: 'banner', x: '더블! 무인도 탈출', c: 'good' }, { t: 'sfx', n: 'good' }); bdMove(S, seat, sum, fx); }
        else { p.island--; S.msg = p.island ? `무인도에서 못 나왔어요 (${p.island}번 남음)` : '무인도에서 못 나왔어요. 다음 차례엔 그냥 나가요'; fx.push({ t: 'sfx', n: 'bad' }); }
      } else {
        if (dbl) { p.dbl++; if (p.dbl >= 3) { fx.push({ t: 'banner', x: '더블 3번! 무인도로', c: 'bad' }); bdIsland(S, seat, fx); S.again = false; bdAfter(S); return []; } S.again = true; fx.push({ t: 'float', s: seat, x: '더블! 한 번 더', c: 'good' }); }
        else S.again = false;
        bdMove(S, seat, sum, fx);
      }
      bdAfter(S); return [];
    }
    if (a.t === 'fly') {
      if (S.phase !== 'fly') return false;
      const to = a.to | 0; if (to < 0 || to > 39 || to === p.pos) return false;
      begin(); p.fly = false; S.again = false;
      fx.push({ t: 'sfx', n: 'coin' }); bdMove(S, seat, (to - p.pos + 40) % 40, fx, true);
      bdAfter(S); return [];
    }
    if (a.t === 'buy') {
      if (S.phase !== 'buy') return false;
      const k = p.pos, c = BD_CELLS[k]; S.fx = { id: RNG.u32().toString(36), list: fx }; S.msg = '';
      if (a.yes) {
        if (S.own[k] >= 0 || p.cash < c.p) return false;
        p.cash -= c.p; S.own[k] = seat; fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `-${bdFmt(c.p)}`, c: 'bad' });
        S.msg = `${S.names[seat]}: ${c.name} 구입!`;
        if (c.t === 'city' && p.cash >= bdUpCost(k, 0, 1)) { S.phase = 'build'; return []; }
      }
      S.phase = 'end'; bdAfter(S); return [];
    }
    if (a.t === 'build') {
      if (S.phase !== 'build') return false;
      const k = p.pos, to = a.to | 0, cur = S.lv[k]; S.fx = { id: RNG.u32().toString(36), list: fx };
      if (to < cur || to > 3 || S.own[k] !== seat) return false;
      const cost = bdUpCost(k, cur, to); if (cost > p.cash) return false;
      if (to > cur) { p.cash -= cost; S.lv[k] = to; fx.push({ t: 'sfx', n: 'coin' }, { t: 'float', s: seat, x: `-${bdFmt(cost)}`, c: 'bad' }); S.msg = `${S.names[seat]}: ${BD_CELLS[k].name}에 ${BD_LV[to]}!`; if (to === 3) fx.push({ t: 'fx', k: 'mid', x: '호텔 완성!', e: '1f3e8' }); }
      S.phase = 'end'; bdAfter(S); return [];
    }
    return false;
  },
  ai(S, seat, pr, lv) { return bdAi(S, seat, pr, lv); },
  dxm(S, me, pr) { // 기계 신: 주사위는 던질 때 물리로 정해져 앞날은 모름 → 지금 고를 수 있는 것 중 최선만 알려 줌
    if (!pr || pr.seat !== me || pr.type === 'roll') return null;
    const a = bdAi(S, me, pr, 3); return a ? { rec: a } : null;
  },
  view(S) { return { team: !!S.team, teamAs: S.team ? [0, 1].map(t => bdTeamAssets(S, t)) : null, maxR: S.maxR || BD_ROUNDS, n: S.n, p: S.p.map(x => ({ ...x })), own: S.own.slice(), lv: S.lv.slice(), turn: S.turn, phase: S.phase, rollN: S.rollN, round: S.round, fund: S.fund, dice: S.dice.slice(), roll: S.roll, rolled: !!(S.roll && S.roll.k === S.rollN), walk: S.walk, fx: S.fx, msg: S.msg, over: S.over, rent: BD_CELLS.map((_, k) => bdRent(S, k)), assets: S.p.map((_, i) => bdAssets(S, i)) }; },
  result(S) {
    const as = S.p.map((_, i) => bdAssets(S, i));
    if (S.team) { // 팀전: 한 팀이 모두 파산하면 끝, 아니면 두 사람 총자산 합
      const ta = [0, 1].map(t => bdTeamOut(S, t) ? -1 : bdTeamAssets(S, t)), w = ta[0] >= ta[1] ? 0 : 1;
      const order = S.p.map((_, i) => i).sort((a, b) => ((b % 2 === w) - (a % 2 === w)) || (as[b] - as[a]));
      return { places: order, draw: false, winTeam: w, scores: as, fmt: as.map((v, i) => S.p[i].out ? '파산' : bdFmt(v)), byBankrupt: bdTeamOut(S, 1 - w), note: `청팀 ${ta[0] < 0 ? '파산' : bdFmt(ta[0])} · 홍팀 ${ta[1] < 0 ? '파산' : bdFmt(ta[1])}` };
    }
    const order = S.p.map((_, i) => i).sort((a, b) => (S.p[a].out - S.p[b].out) || (S.p[a].out ? S.p[b].outAt - S.p[a].outAt : as[b] - as[a]));
    return { places: order, draw: false, scores: as, fmt: as.map((v, i) => S.p[i].out ? '파산' : bdFmt(v)), note: order.map(i => S.p[i].out ? '파산' : bdFmt(as[i])).join(' · ') };
  },
};
/** 한 칸씩 걸어서 이동 (출발을 지나면 월급) */
function bdMove(S, i, steps, fx, flight) {
  const p = S.p[i];
  for (let s = 0; s < steps; s++) { p.pos = (p.pos + 1) % 40; if (!flight) S.walk.path.push(p.pos); if (p.pos === 0) { p.cash += BD_SALARY; fx.push({ t: 'float', s: i, x: `+${bdFmt(BD_SALARY)} 월급`, c: 'good' }); } }
  if (flight) S.walk.path.push(p.pos);
  bdLand(S, i, fx);
}
function bdIsland(S, i, fx) {
  const p = S.p[i]; p.pos = 13; S.walk.path.push(13); p.dbl = 0;
  if (p.pass > 0) { p.pass--; S.msg = `${S.names[i]}: 무인도 탈출권을 써서 바로 나와요`; return; }
  p.island = 3; S.msg = `${S.names[i]}: 무인도에 갇혔어요 (더블이면 탈출)`;
  fx.push({ t: 'sfx', n: 'bad' });
}
/** 돈 내기: 모자라면 건물·땅을 반값에 팔고, 그래도 모자라면 파산 (to: 사람 / -1 은행 / -2 복지기금) */
function bdPay(S, i, amt, to, fx) {
  const p = S.p[i]; if (amt <= 0) return true;
  if (p.cash < amt && S.team) { // 팀전: 같은 팀이 현금으로 먼저 도와줌
    const m = (i + 2) % 4, q = S.p[m], give = q.out ? 0 : Math.min(amt - p.cash, q.cash);
    if (give > 0) { q.cash -= give; p.cash += give; fx.push({ t: 'float', s: m, x: `-${bdFmt(give)} 도움`, c: 'bad' }, { t: 'float', s: i, x: `+${bdFmt(give)} 팀 도움`, c: 'good' }); }
  }
  if (p.cash < amt) {
    const mine = BD_CELLS.map((c, k) => k).filter(k => S.own[k] === i).sort((a, b) => bdValue(S, a) - bdValue(S, b));
    for (const k of mine) { // 싼 것부터: 건물 먼저, 그다음 땅
      while (p.cash < amt && S.lv[k] > 0) { p.cash += bdUpCost(k, S.lv[k] - 1, S.lv[k]) / 2; S.lv[k]--; }
      if (p.cash < amt) { p.cash += BD_CELLS[k].p / 2; S.own[k] = -1; S.lv[k] = 0; fx.push({ t: 'toast', x: `${S.names[i]}: ${BD_CELLS[k].name}을(를) 반값에 팔았어요` }); }
      if (p.cash >= amt) break;
    }
  }
  const paid = Math.min(amt, p.cash); p.cash -= paid;
  if (to >= 0) S.p[to].cash += paid; else if (to === -2) S.fund += paid;
  fx.push({ t: 'float', s: i, x: `-${bdFmt(paid)}`, c: 'bad' });
  if (to >= 0) fx.push({ t: 'float', s: to, x: `+${bdFmt(paid)}`, c: 'good' });
  if (paid < amt) {
    p.out = true; p.outAt = ++S.outN; p.cash = 0; S.again = false;
    BD_CELLS.forEach((c, k) => { if (S.own[k] === i) { S.own[k] = -1; S.lv[k] = 0; } });
    fx.push({ t: 'banner', x: `${S.names[i]} 파산!`, c: 'bad' }, { t: 'sfx', n: 'lose' });
    if (S.team ? bdTeamOut(S, 0) || bdTeamOut(S, 1) : S.p.filter(x => !x.out).length <= 1) S.over = true;
    return false;
  }
  return true;
}
/** 도착한 칸 처리 */
function bdLand(S, i, fx) {
  const p = S.p[i], k = p.pos, c = BD_CELLS[k];
  S.phase = 'end';
  if (c.t === 'city' || c.t === 'tour') {
    const o = S.own[k];
    if (o < 0) { if (p.cash >= c.p) S.phase = 'buy'; else S.msg = `${c.name}: 살 돈이 모자라요`; }
    else if (o === i) { if (c.t === 'city' && S.lv[k] < 3 && p.cash >= bdUpCost(k, S.lv[k], S.lv[k] + 1)) S.phase = 'build'; }
    else if (bdMate(S, o, i)) { S.msg = `${c.name}: 같은 팀 ${S.names[o]}의 땅이라 통행료 없음`; fx.push({ t: 'float', s: i, x: '같은 팀!', c: 'good' }); }
    else {
      let r = bdRent(S, k); if (p.half) { r = Math.round(r / 2); p.half = false; }
      S.msg = `${S.names[i]} → ${S.names[o]}: ${c.name} 통행료 ${bdFmt(r)}`;
      fx.push({ t: 'sfx', n: 'bad' });
      bdPay(S, i, r, o, fx);
    }
  } else if (c.t === 'luck') {
    if (!S.deck.length) S.deck = RNG.shuffle(BD_CARDS.map((_, j) => j));
    const card = BD_CARDS[S.deck.pop()];
    fx.push({ t: 'banner', x: '행운 카드!' }, { t: 'toast', x: card.x }); S.msg = `${S.names[i]}: ${card.x}`;
    bdCard(S, i, card, fx);
  } else if (c.t === 'tax') { S.msg = `${S.names[i]}: 복지기금에 ${bdFmt(BD_TAX)} 기부`; bdPay(S, i, BD_TAX, -2, fx); }
  else if (c.t === 'fund') { if (S.fund > 0) { p.cash += S.fund; fx.push({ t: 'float', s: i, x: `+${bdFmt(S.fund)}`, c: 'good' }, { t: 'banner', x: `복지기금 ${bdFmt(S.fund)}!`, c: 'good' }, { t: 'sfx', n: 'coin' }); S.msg = `${S.names[i]}: 복지기금 ${bdFmt(S.fund)}을 받았어요`; S.fund = 0; } else S.msg = '복지기금이 비어 있어요'; }
  else if (c.t === 'island') bdIsland(S, i, fx);
  else if (c.t === 'space') { p.fly = true; S.again = false; S.msg = `${S.names[i]}: 다음 차례에 원하는 곳으로 날아가요`; }
}
function bdCard(S, i, card, fx) {
  const p = S.p[i];
  switch (card.f) {
    case 'cash': if (card.v > 0) { p.cash += card.v; fx.push({ t: 'float', s: i, x: `+${bdFmt(card.v)}`, c: 'good' }); } else bdPay(S, i, -card.v, -1, fx); break;
    case 'go': bdMove(S, i, (card.v - p.pos + 40) % 40 || 40, fx); break;
    case 'island': bdIsland(S, i, fx); S.again = false; break;
    case 'each': S.p.forEach((q, j) => { if (bdMate(S, i, j) || q.out) return; if (card.v > 0) bdPay(S, j, card.v, i, fx); else if (!p.out) bdPay(S, i, -card.v, j, fx); }); break;
    case 'repair': { const cost = BD_CELLS.reduce((a, c, k) => a + (S.own[k] === i ? [0, 30, 60, 100][S.lv[k]] : 0), 0); if (cost) bdPay(S, i, cost, -1, fx); else S.msg += ' (건물이 없어서 괜찮아요)'; break; }
    case 'back': for (let s = 0; s < card.v; s++) { p.pos = (p.pos + 39) % 40; S.walk.path.push(p.pos); } bdLand(S, i, fx); break;
    case 'pass': p.pass++; break;
    case 'tour': { let s = 1; while (BD_CELLS[(p.pos + s) % 40].t !== 'tour') s++; bdMove(S, i, s, fx); break; }
    case 'fund': bdPay(S, i, card.v, -2, fx); break;
    case 'half': p.half = true; break;
    case 'sale': { // 반액 대매출: 가장 비싼 내 땅(건물 포함)을 반값에 은행으로
      const mine = BD_CELLS.map((c, k) => k).filter(k => S.own[k] === i).sort((a, b) => bdValue(S, b) - bdValue(S, a));
      if (!mine.length) { S.msg += ' (가진 땅이 없어서 괜찮아요)'; break; }
      const k = mine[0], v = Math.round(bdValue(S, k) / 2); p.cash += v; S.own[k] = -1; S.lv[k] = 0;
      fx.push({ t: 'float', s: i, x: `+${bdFmt(v)}`, c: 'good' }, { t: 'toast', x: `${S.names[i]}: ${BD_CELLS[k].name}을(를) 반값에 팔았어요` }); break;
    }
  }
}
/** 결정할 것이 없으면 차례 마무리 → 더블이면 한 번 더, 아니면 다음 사람 */
function bdAfter(S) {
  if (S.over) return;
  if (S.phase === 'buy' || S.phase === 'build') return;
  const p = S.p[S.turn];
  if (!p.out && S.again && p.island === 0 && !p.fly) { S.phase = 'roll'; S.rollN++; return; }
  // 다음 사람
  let k = S.turn;
  do { k = (k + 1) % S.n; if (k === S.first) S.round++; } while (S.p[k].out);
  if (S.round > (S.maxR || BD_ROUNDS)) { S.over = true; return; }
  S.turn = k; S.p[k].dbl = 0; S.again = false; S.rollN++;
  S.phase = S.p[k].fly ? 'fly' : 'roll';
  if (S.p[k].island > 0 && S.p[k].pass > 0) { S.p[k].pass--; S.p[k].island = 0; S.msg = `${S.names[k]}: 무인도 탈출권 사용!`; }
}

/* ---------- AI ---------- */
const BD_TUNE = { r0: 20, ke: .8, kw: .15 }; // 주사위 운이 큰 게임이라 보통과의 차이는 작음
/** 앞으로 2~12칸 안에 있는 남의 칸 중 가장 비싼 통행료 (조심할 돈) */
function bdDanger(S, i, from) {
  let worst = 0, exp = 0;
  for (let s = 2; s <= 12; s++) { const k = (from + s) % 40, o = S.own[k]; if (o >= 0 && !bdMate(S, o, i)) { const r = bdRent(S, k); worst = Math.max(worst, r); exp += r * (6 - Math.abs(7 - s)) / 36; } }
  return { worst, exp };
}
function bdAi(S, i, pr, lv) {
  const p = S.p[i], k = p.pos, c = BD_CELLS[k];
  const dz = bdDanger(S, i, k), reserve = lv === 0 ? 60 : lv === 1 ? 180 : Math.max(BD_TUNE.r0, dz.exp * BD_TUNE.ke + dz.worst * BD_TUNE.kw);
  if (pr.type === 'roll') return { t: 'roll' };
  if (pr.type === 'buy') {
    const left = p.cash - c.p;
    let want = left >= reserve;
    if (lv >= 1 && c.t === 'tour' && left >= reserve * .5) want = true; // 관광지는 짓지 않아도 통행료가 커서 조금 무리해서
    if (lv === 0 && RNG.chance(.25)) want = !want && left >= 0;
    return { t: 'buy', yes: want && left >= 0 };
  }
  if (pr.type === 'build') {
    let to = S.lv[k];
    const keep = lv === 0 ? 100 : lv === 1 ? 220 : reserve;
    while (to < 3 && p.cash - bdUpCost(k, S.lv[k], to + 1) >= keep) { to++; if (lv === 0) break; }
    return { t: 'build', to };
  }
  if (pr.type === 'fly') {
    let best = null;
    for (let t = 0; t < 40; t++) {
      if (t === k) continue;
      const x = BD_CELLS[t], o = S.own[t], pass = t < k ? BD_SALARY : 0;
      let v = pass;
      if (x.t === 'city' || x.t === 'tour') {
        if (o < 0) v += p.cash >= x.p ? x.p * (lv >= 2 ? .5 + (x.t === 'city' && BD_CELLS.some((y, j) => y.t === 'city' && y.g === x.g && S.own[j] === i) ? .5 : 0) : .4) : 0;
        else if (o === i) v += x.t === 'city' && S.lv[t] < 3 && p.cash >= bdUpCost(t, S.lv[t], S.lv[t] + 1) * 1.5 ? x.p * .6 : 5;
        else if (bdMate(S, o, i)) v += 5;
        else v -= bdRent(S, t) * 1.2;
      } else if (x.t === 'fund') v += S.fund;
      else if (x.t === 'tax') v -= BD_TAX;
      else if (x.t === 'island') v -= 150;
      else if (x.t === 'luck') v += 20;
      v += RNG.float() * (lv >= 2 ? 1 : 40);
      if (!best || v > best.v) best = { v, t };
    }
    return { t: 'fly', to: best.t };
  }
  return null;
}

/* ---------- 화면 ---------- */
const BD_COL = ['#ef476f', '#118ab2', '#06d6a0', '#ffb703'];
const bdCol = (V, i) => (V.team ? BD_TCOL : BD_COL)[i];
const BD_STEP = 150;
let bdWalkSeen = { id: null, t0: 0, n: 0 }, bdFxShown = null, bdRaf = 0;
/** 화면 연출(주사위·말 걷기)이 끝날 때까지 남은 시간 */
function bdBusyMs(S) {
  if (TURBO) return 0;
  const dice = typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0, w = S.walk;
  if (!w || !w.path.length) return dice;
  if (bdWalkSeen.id !== w.id) return dice + w.path.length * BD_STEP + 250;
  return Math.max(dice, bdWalkSeen.t0 + bdWalkSeen.n * BD_STEP - performance.now() + 120);
}
function bdBusy(V) {
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  if (D3 && V.roll && D3.pending(V.roll)) return true;
  const w = V.walk; if (!w || !w.path.length || TURBO) return false;
  return bdWalkSeen.id !== w.id || performance.now() < bdWalkSeen.t0 + bdWalkSeen.n * BD_STEP;
}
function bdCellHTML(V, k, o) {
  const c = BD_CELLS[k], xy = bdXY(k), own = V.own[k], corner = [0, 13, 20, 33].includes(k);
  const st = `--c:${xy.c};--r:${xy.r};--pc:${xy.pc};--pr:${xy.pr};${own >= 0 ? `--oc:${bdCol(V, own)};` : ''}`;
  const band = c.t === 'city' ? `<i class="bd-band" style="background:${BD_G[c.g].c}"></i>` : '';
  const ic = c.em ? img(c.em, 'bd-em') : own >= 0 && V.lv[k] ? img(BD_LV_EM[V.lv[k]], 'bd-em') : '';
  const sub = c.t === 'city' || c.t === 'tour' ? (own >= 0 ? `<small class="bd-rent">${bdFmt(V.rent[k])}</small>` : `<small>${bdFmt(c.p)}</small>`) : c.t === 'fund' && V.fund ? `<small>${bdFmt(V.fund)}</small>` : '';
  const act = o.fly ? (k !== V.p[V.turn].pos ? ` data-act='{"t":"fly","to":${k}}'` : '') : ` data-ui="cell:${k}"`;
  return `<div class="bd-cell t-${c.t}${corner ? ' corner' : ''}${own >= 0 ? ' owned' : ''}${o.fly && k !== V.p[V.turn].pos ? ' fly' : ''}${o.rec === k ? ' rec' : ''}${o.here === k ? ' here' : ''}" data-c="${k}" style="${st}"${act}>${band}${own >= 0 && c.t === 'city' && V.lv[k] ? img(BD_LV_EM[V.lv[k]], 'bd-bld') : ''}${c.em ? img(c.em, 'bd-em') : ''}<b>${c.short}</b>${sub}</div>`;
}
function bdRender(V, ui) {
  const busy = bdBusy(V), me = V.me, pr = V.prompt, mine = !!pr && !busy;
  const rec = V.dxm && !busy ? V.dxm.rec : null;
  const flyPick = mine && pr.type === 'fly';
  const here = V.p[V.turn].pos;
  const cells = BD_CELLS.map((_, k) => bdCellHTML(V, k, { fly: flyPick, rec: rec && rec.t === 'fly' ? rec.to : -1, here: mine && (pr.type === 'buy' || pr.type === 'build') ? here : -1 })).join('');
  const players = V.p.map((p, i) => `<div class="bd-pl${i === V.turn && !V.over ? ' cur' : ''}${p.out ? ' out' : ''}" data-seat="${i}"><i style="background:${bdCol(V, i)}">${img(V.P[i].av)}</i><div><b>${V.team ? `<em class="bd-tm t${i % 2}">${i % 2 ? '홍' : '청'}</em>` : ''}${esc(V.P[i].name)}${i === me && V.P.filter(x => x.kind === 'local').length === 1 ? ' (나)' : ''}</b><span>${p.out ? '파산' : bdFmt(p.cash)}${p.island ? ` ${img('1f3dd', 'ic')}${p.island}` : ''}${p.fly ? ` ${img('1f680', 'ic')}` : ''}${p.pass ? ` ${img('1f3ab', 'ic')}` : ''}${p.half ? ' <small>반값</small>' : ''}</span></div></div>`).join('');
  const toks = V.p.map((p, i) => p.out ? '' : `<i class="bd-tok" data-pl="${i}" style="border-color:${bdCol(V, i)}">${img(V.P[i].av)}</i>`).join('');
  const msg = busy ? '' : (V.msg || '');
  const table = `<div class="bd"><div class="bd-grid">${cells}<div class="bd-mid"><div class="bd-pls">${players}<div class="bd-info">${img('1f5d3', 'ic')} ${Math.min(V.round, V.maxR)}/${V.maxR}바퀴 · 기금 ${bdFmt(V.fund)}${V.team ? `<br><em class="bd-tm t0">청</em> ${bdFmt(V.teamAs[0])} · <em class="bd-tm t1">홍</em> ${bdFmt(V.teamAs[1])}` : ''}</div></div><div class="bd-tray" id="bd-host"><div class="bd-msg">${esc(msg)}</div></div></div><div class="bd-toks">${toks}</div></div></div>`;
  let bar = '';
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  if (V.over) bar = '';
  else if (!pr) bar = `<div class="hint-line">${busy ? '이동 중…' : waitMsg(V)}</div>`;
  else if (busy) bar = `<div class="hint-line">${pr.type === 'roll' ? '데굴데굴…' : '이동 중…'}</div>`;
  else {
    const p = V.p[V.turn], k = p.pos, c = BD_CELLS[k];
    if (pr.type === 'roll') {
      if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
      bar += `<div class="hint-line">${p.island ? `${img('1f3dd', 'ic')} 무인도: <b>더블</b>이 나오면 탈출!<br>` : ''}컵을 <b>잡고 흔들다가 휙</b> 던져요<br><small>폰을 흔들다가 <b>뒤집어도</b> 돼요</small></div>`;
    } else if (pr.type === 'buy') {
      if (rec) bar += dxmBox(V.dxm, rec.yes ? `<b>${c.name}</b>을(를) 사는 게 좋아요` : '이번엔 <b>넘어가는</b> 게 좋아요<br><small>앞에 비싼 통행료 칸이 있어요</small>');
      bar += `<div class="hint-line"><b>${c.name}</b> ${bdFmt(c.p)}<br><small>${c.t === 'tour' ? `통행료 ${bdFmt(c.r)} (건물 없음)` : `통행료 ${bdFmt(bdRentLv(c, 0))} · 호텔이면 ${bdFmt(bdRentLv(c, 3))}`}</small></div>`;
      bar += btn(`${img('1f3f7', 'ic')} 사기`, { t: 'buy', yes: true }, 'yellow' + (rec && rec.yes ? ' hint' : ''), { sub: `남는 돈 ${bdFmt(p.cash - c.p)}` });
      bar += btn('넘어가기', { t: 'buy', yes: false }, 'white' + (rec && !rec.yes ? ' hint' : ''));
    } else if (pr.type === 'build') {
      const cur = V.lv[k];
      if (rec) bar += dxmBox(V.dxm, rec.to > cur ? `<b>${BD_LV[rec.to]}</b>까지 짓는 게 좋아요` : '이번엔 <b>짓지 않는</b> 게 좋아요');
      bar += `<div class="hint-line"><b>${c.name}</b>에 건물 짓기<br><small>지금 ${BD_LV[cur]} · 통행료 ${bdFmt(V.rent[k])}</small></div>`;
      for (let to = cur + 1; to <= 3; to++) { const cost = bdUpCost(k, cur, to); if (cost > p.cash) break; bar += btn(`${img(BD_LV_EM[to], 'ic')} ${BD_LV[to]}${to - cur > 1 ? '까지' : ''}`, { t: 'build', to }, (to === cur + 1 ? 'yellow' : 'orange') + (rec && rec.to === to ? ' hint' : ''), { sub: `-${bdFmt(cost)} · 통행료 ${bdFmt(bdRentLv(c, to))}` }); }
      bar += btn('안 짓기', { t: 'build', to: cur }, 'white' + (rec && rec.to === cur ? ' hint' : ''));
    } else if (pr.type === 'fly') {
      if (rec) bar += dxmBox(V.dxm, `<b>${BD_CELLS[rec.to].name}</b>(으)로 가는 게 좋아요`);
      bar += `<div class="hint-line">${img('1f680', 'ic')} 우주여행!<br>판에서 <b>갈 곳을 눌러요</b><br><small>출발을 지나가면 월급도 받아요</small></div>`;
    }
  }
  return { table, bar };
}
function bdPlaceTokens(V) {
  const grid = document.querySelector('#table .bd-grid'); if (!grid) return false;
  const gr = grid.getBoundingClientRect(), w = V.walk, now = performance.now();
  let walking = false;
  const groups = {};
  V.p.forEach((p, i) => {
    if (p.out) return;
    let pos = p.pos;
    if (w && w.seat === i && w.path.length) {
      if (bdWalkSeen.id !== w.id) pos = w.from;
      else { const s = TURBO ? 1e9 : Math.floor((now - bdWalkSeen.t0) / BD_STEP); if (s < w.path.length) { pos = s < 0 ? w.from : w.path[s]; walking = true; } }
    }
    (groups[pos] = groups[pos] || []).push(i);
  });
  for (const pos in groups) {
    const cell = grid.querySelector(`[data-c="${pos}"]`); if (!cell) continue;
    const r = cell.getBoundingClientRect(), L = groups[pos];
    L.forEach((i, j) => {
      const t = grid.querySelector(`.bd-tok[data-pl="${i}"]`); if (!t) return;
      const sz = Math.min(r.width, r.height) * (L.length > 1 ? .5 : .62);
      const ox = L.length > 1 ? (j % 2 ? .25 : -.25) * r.width : 0, oy = L.length > 2 ? (j < 2 ? -.2 : .2) * r.height : L.length > 1 ? .12 * r.height : .1 * r.height;
      t.style.width = t.style.height = sz.toFixed(1) + 'px';
      t.style.transform = `translate(${(r.left - gr.left + r.width / 2 + ox - sz / 2).toFixed(1)}px,${(r.top - gr.top + r.height / 2 + oy - sz / 2).toFixed(1)}px)`;
      t.classList.toggle('walk', walking && w.seat === i);
    });
  }
  return walking;
}
function bdAfterRender(V, ui) {
  const host = document.getElementById('bd-host'), D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  if (host && D3) {
    D3.attach(host);
    // 아직 화면에서 재생하지 않은 굴림은 '굴린 상태'로 넘겨야 재생됨 (굴린 뒤 바로 다음 차례로 넘어간 경우)
    const dv = { prompt: V.prompt && V.prompt.type === 'roll' ? V.prompt : null, over: V.over, turn: V.turn, round: V.rollN, left: 1, rolled: !!V.roll && (V.rolled || D3.pending(V.roll)), keep: [false, false], dice: V.dice, roll: V.roll };
    D3.sync(dv, ui, { n: 2, noShelf: true, onSettle: () => ui.rerender() });
  }
  const step = () => {
    bdRaf = 0;
    if (CUR && CUR.ui !== ui) return;
    const dicePending = D3 && V.roll && D3.pending(V.roll), w = V.walk;
    if (w && w.path.length && bdWalkSeen.id !== w.id && !dicePending) { bdWalkSeen = { id: w.id, t0: performance.now(), n: w.path.length }; }
    const walking = bdPlaceTokens(V);
    if (walking) { const s = Math.floor((performance.now() - bdWalkSeen.t0) / BD_STEP); if (s !== bdWalkSeen.last) { bdWalkSeen.last = s; Sound.play('click'); } bdRaf = requestAnimationFrame(step); return; }
    // 연출이 다 끝나면 결과(돈·배너)를 보여 주고 다시 그림
    if (!dicePending && V.fx && V.fx.id !== bdFxShown) {
      bdFxShown = V.fx.id; showEvents(V.fx.list, V);
      if (w && w.path.length && bdWalkSeen.id === w.id && !TURBO) setTimeout(() => ui.rerender(), 0);
    }
  };
  if (bdRaf) cancelAnimationFrame(bdRaf);
  step();
}
GAMES.board.render = bdRender;
GAMES.board.afterRender = bdAfterRender;
GAMES.board.onUi = function (n, t, ui, V) {
  if (n === 'motion') { Sound.play('click'); Dice3D.askPerm(false); return; }
  if (n.startsWith('cell:')) {
    const k = +n.slice(5), c = BD_CELLS[k]; Sound.play('click');
    let h = '';
    if (c.t === 'city') { const own = V.own[k]; h = `<p>${own >= 0 ? `주인: <b>${esc(V.P[own].name)}</b> · ${BD_LV[V.lv[k]]}` : `땅값 <b>${bdFmt(c.p)}</b>`}</p><table class="rb-tbl"><tr><td></td><td>건물값</td><td>통행료</td></tr>${BD_LV.map((l, j) => `<tr${own >= 0 && V.lv[k] === j ? ' class="on"' : ''}><td>${l}</td><td>${j ? bdFmt(BD_LVC[j] * BD_G[c.g].b) : '-'}</td><td>${bdFmt(bdRentLv(c, j))}</td></tr>`).join('')}</table><p class="small">높은 건물로 바로 지어도 되고, 나중에 올리면 차액만 내요</p>`; }
    else if (c.t === 'tour') h = `<p>${V.own[k] >= 0 ? `주인: <b>${esc(V.P[V.own[k]].name)}</b>` : `값 <b>${bdFmt(c.p)}</b>`}</p><p>관광지는 건물을 못 지어요. 통행료는 언제나 <b>${bdFmt(c.r)}</b>이에요.</p>`;
    else h = `<p>${{ start: `지나가거나 서면 월급 ${bdFmt(BD_SALARY)}을 받아요.`, island: '갇히면 3번 동안 더블이 나와야 나와요. 탈출권이 있으면 바로 나와요.', space: '여기 서면 다음 차례에 원하는 칸으로 날아가요.', fund: `기부금이 모여 있어요. 서면 모두 받아요. (지금 ${bdFmt(V.fund)})`, tax: `복지기금에 ${bdFmt(BD_TAX)}을 내요.`, luck: '카드를 한 장 뽑아요. 좋은 일도, 나쁜 일도 있어요.' }[c.t]}</p>`;
    UI.modal({ icon: c.em || '1f3d9', title: c.name, html: h, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true });
  }
};

/* ---------- 2:2 팀전 (1·3번째 = 청팀, 2·4번째 = 홍팀) ---------- */
GAMES.boardteam = Object.assign({}, GAMES.board, {
  id: 'boardteam', name: '세계 일주 팀전', color: 'purple', minP: 4, maxP: 4, team: true,
  tag: '4인 · 2:2 팀전', goal: `상대 팀 두 사람을 모두 파산시키거나 ${BD_ROUNDS}바퀴 뒤 팀 총자산 1등`, payout: '이긴 팀 판돈 × 2',
  setup(P, o = {}) { const S = GAMES.board.setup(P, o); S.team = true; return S; },
});
