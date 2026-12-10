'use strict';
/* =========================================================
   세계 일주 보드 (땅따먹기 보드게임, 2~4인) — 고전 부동산 보드게임 규칙
   40칸 정사각 판 · 색깔 묶음 8개(22개 도시) · 교통 4 · 공공시설 2 · 찬스/공동기금 카드 16장씩 · 세금 2 · 무인도
   집 1~4채 → 호텔 (묶음을 다 모아야, 고르게) · 저당 · 경매 · 거래 · 직접 고르는 빚 갚기 · 파산
   돈 단위: 만 (출발 자금 1,500만 · 월급 200만)
   ========================================================= */
const BD_AUC_MS = 5000; // 경매: 마지막으로 부른 뒤 이 시간 동안 아무도 안 부르면 낙찰
const BD_SAFETY_R = 300; // 끝나지 않는 판을 막는 안전장치 (보통은 닿지 않음)
const BD_START = 1500, BD_SALARY = 200, BD_FINE = 50, BD_HOUSES = 32, BD_HOTELS = 12, BD_ROUNDS = 30, BD_JAIL = 10;
const BD_G = [ // 색깔 묶음: 이름 · 색 · 집 한 채 값
  { n: '갈색', c: '#8d5524', h: 50 }, { n: '하늘', c: '#7fcdf0', h: 50 }, { n: '분홍', c: '#d6458f', h: 100 }, { n: '주황', c: '#f7941d', h: 100 },
  { n: '빨강', c: '#e3262e', h: 150 }, { n: '노랑', c: '#f5d000', h: 150 }, { n: '초록', c: '#1f9e57', h: 200 }, { n: '파랑', c: '#2453b3', h: 200 },
];
const BD_CELLS = (() => {
  const P = (name, g, p, r, short) => ({ t: 'prop', name, g, p, r, short: short || name });
  const R = (name, em) => ({ t: 'rail', name, short: name, p: 200, em });
  const U = (name, em) => ({ t: 'util', name, short: name, p: 150, em });
  const CH = () => ({ t: 'chance', name: '찬스', short: '찬스', em: '2753' });
  const CC = () => ({ t: 'cc', name: '공동기금', short: '공동기금', em: '1f4e6' });
  return [
    { t: 'go', name: '출발', short: '출발', em: '1f6a9' },
    P('하노이', 0, 60, [2, 10, 30, 90, 160, 250]), CC(), P('마닐라', 0, 60, [4, 20, 60, 180, 320, 450]),
    { t: 'tax', name: '소득세', short: '소득세', em: '1f4b8', v: 200 }, R('횡단열차', '1f682'),
    P('방콕', 1, 100, [6, 30, 90, 270, 400, 550]), CH(), P('자카르타', 1, 100, [6, 30, 90, 270, 400, 550]), P('쿠알라룸푸르', 1, 120, [8, 40, 100, 300, 450, 600], '쿠알라'),
    { t: 'jail', name: '무인도', short: '무인도', em: '1f3dd' },
    P('카이로', 2, 140, [10, 50, 150, 450, 625, 750]), U('발전소', '1f4a1'), P('이스탄불', 2, 140, [10, 50, 150, 450, 625, 750]), P('아테네', 2, 160, [12, 60, 180, 500, 700, 900]),
    R('크루즈', '1f6a2'),
    P('리우데자네이루', 3, 180, [14, 70, 200, 550, 750, 950], '리우'), CC(), P('부에노스아이레스', 3, 180, [14, 70, 200, 550, 750, 950], '부에노스'), P('멕시코시티', 3, 200, [16, 80, 220, 600, 800, 1000], '멕시코'),
    { t: 'park', name: '휴양지', short: '휴양지', em: '1f3a1' },
    P('마드리드', 4, 220, [18, 90, 250, 700, 875, 1050]), CH(), P('로마', 4, 220, [18, 90, 250, 700, 875, 1050]), P('베를린', 4, 240, [20, 100, 300, 750, 925, 1100]),
    R('산악열차', '1f69e'),
    P('시드니', 5, 260, [22, 110, 330, 800, 975, 1150]), P('싱가포르', 5, 260, [22, 110, 330, 800, 975, 1150], '싱가폴'), U('수도국', '1f30a'), P('홍콩', 5, 280, [24, 120, 360, 850, 1025, 1200]),
    { t: 'gojail', name: '폭풍우', short: '폭풍우', em: '2614' },
    P('런던', 6, 300, [26, 130, 390, 900, 1100, 1275]), P('파리', 6, 300, [26, 130, 390, 900, 1100, 1275]), CC(), P('도쿄', 6, 320, [28, 150, 450, 1000, 1200, 1400]),
    R('우주선', '1f680'), CH(),
    P('뉴욕', 7, 350, [35, 175, 500, 1100, 1300, 1500]), { t: 'tax', name: '사치세', short: '사치세', em: '1f451', v: 100 }, P('서울', 7, 400, [50, 200, 600, 1400, 1700, 2000]),
  ];
})();
const BD_BUYABLE = k => ['prop', 'rail', 'util'].includes(BD_CELLS[k].t);
const BD_GK = BD_G.map((_, g) => BD_CELLS.map((c, k) => c.t === 'prop' && c.g === g ? k : -1).filter(k => k >= 0)); // 묶음별 칸
const BD_RAILS = [5, 15, 25, 35], BD_UTILS = [12, 28];
const BD_CHANCE = [
  { x: '출발로 가세요 (월급 200만)', f: 'goto', v: 0 },
  { x: '베를린으로 가세요. 출발을 지나면 월급을 받아요', f: 'goto', v: 24 },
  { x: '카이로로 가세요. 출발을 지나면 월급을 받아요', f: 'goto', v: 11 },
  { x: '가장 가까운 공공시설로 가세요. 주인이 있으면 주사위를 굴려 눈의 10배를 내요', f: 'nearU' },
  { x: '가장 가까운 교통으로 가세요. 주인이 있으면 통행료를 2배로 내요', f: 'nearR' },
  { x: '가장 가까운 교통으로 가세요. 주인이 있으면 통행료를 2배로 내요', f: 'nearR' },
  { x: '은행 배당금 50만을 받아요', f: 'cash', v: 50 },
  { x: '무인도 탈출권! 쓸 때까지 가지고 있어요', f: 'jcard' },
  { x: '뒤로 세 칸 가세요', f: 'back', v: 3 },
  { x: '폭풍우! 곧장 무인도로 가요 (출발을 지나도 월급 없음)', f: 'jail' },
  { x: '건물 수리비: 집 1채당 25만 · 호텔 1채당 100만', f: 'repair', v: [25, 100] },
  { x: '과속 벌금 15만을 내요', f: 'cash', v: -15 },
  { x: '횡단열차를 타러 가요. 출발을 지나면 월급을 받아요', f: 'goto', v: 5 },
  { x: '서울로 가세요', f: 'goto', v: 39 },
  { x: '여행 모임 회장이 됐어요. 모두에게 50만씩 내요', f: 'payEach', v: 50 },
  { x: '적금 만기! 150만을 받아요', f: 'cash', v: 150 },
];
const BD_CC = [
  { x: '출발로 가세요 (월급 200만)', f: 'goto', v: 0 },
  { x: '은행 실수! 200만을 받아요', f: 'cash', v: 200 },
  { x: '병원비 50만을 내요', f: 'cash', v: -50 },
  { x: '주식을 팔아 50만을 받아요', f: 'cash', v: 50 },
  { x: '무인도 탈출권! 쓸 때까지 가지고 있어요', f: 'jcard' },
  { x: '곧장 무인도로 가요 (출발을 지나도 월급 없음)', f: 'jail' },
  { x: '여행 적금 만기! 100만을 받아요', f: 'cash', v: 100 },
  { x: '세금 환급 20만을 받아요', f: 'cash', v: 20 },
  { x: '생일 축하해요! 모두에게 10만씩 받아요', f: 'collect', v: 10 },
  { x: '보험 만기! 100만을 받아요', f: 'cash', v: 100 },
  { x: '입원비 100만을 내요', f: 'cash', v: -100 },
  { x: '학비 50만을 내요', f: 'cash', v: -50 },
  { x: '통역 아르바이트로 25만을 받아요', f: 'cash', v: 25 },
  { x: '도로 수리 분담금: 집 1채당 40만 · 호텔 1채당 115만', f: 'repair', v: [40, 115] },
  { x: '사진 대회 2등! 10만을 받아요', f: 'cash', v: 10 },
  { x: '유산 100만을 물려받아요', f: 'cash', v: 100 },
];
const BD_DECK = { chance: BD_CHANCE, cc: BD_CC };
const bdFmt = v => (v < 0 ? '-' : '') + Math.abs(Math.round(v)).toLocaleString('ko-KR') + '만';
const BD_TCOL = ['#1e63c8', '#e63946', '#4cc9f0', '#ff8fab'];
const bdMate = (S, a, b) => a === b || (!!S.team && a >= 0 && b >= 0 && a % 2 === b % 2);

/* ---------- 계산 ---------- */
const bdMortV = k => BD_CELLS[k].p / 2;
const bdUnmortV = k => Math.ceil(BD_CELLS[k].p / 2 * 1.1);
const bdHouseC = k => BD_G[BD_CELLS[k].g].h;
const bdMono = (S, g, o) => o >= 0 && BD_GK[g].every(k => S.own[k] === o);
const bdHotelAt = S => S.mode === 'short' ? 3 : 4; // 짧은 게임은 집 3채에서 호텔
const bdBldUnits = (S, b) => b === 5 ? bdHotelAt(S) + 1 : b; // 건물값 계산용 (호텔 = 집 n채 + 호텔)
const bdGroupBuilt = (S, g) => BD_GK[g].some(k => S.bld[k] > 0);
function bdRentOf(S, k, sum) {
  const c = BD_CELLS[k], o = S.own[k]; if (o < 0 || S.mort[k]) return 0;
  if (c.t === 'prop') { const h = S.bld[k]; return h > 0 ? c.r[h] : c.r[0] * (bdMono(S, c.g, o) ? 2 : 1); }
  if (c.t === 'rail') { const n = BD_RAILS.filter(j => S.own[j] === o).length; return 25 * Math.pow(2, n - 1); }
  if (c.t === 'util') { const n = BD_UTILS.filter(j => S.own[j] === o).length; return (n === 2 ? 10 : 4) * (sum || 7); }
  return 0;
}
/** 화면용 통행료 (공공시설은 '눈×4/10') */
function bdRentLabel(S, k) {
  const c = BD_CELLS[k], o = S.own[k]; if (o < 0) return ''; if (S.mort[k]) return '저당';
  if (c.t === 'util') return `눈×${BD_UTILS.filter(j => S.own[j] === o).length === 2 ? 10 : 4}`;
  return bdFmt(bdRentOf(S, k, 7));
}
function bdCanBuild(S, i, k) {
  const c = BD_CELLS[k]; if (c.t !== 'prop' || S.own[k] !== i || S.bld[k] >= 5) return false;
  const G = BD_GK[c.g];
  if (!bdMono(S, c.g, i) || G.some(j => S.mort[j])) return false;
  if (S.bld[k] > Math.min(...G.map(j => S.bld[j]))) return false; // 고르게
  if (S.bld[k] > bdHotelAt(S)) return false;
  if (S.bld[k] === bdHotelAt(S) ? S.bankHt <= 0 : S.bankH <= 0) return false;
  return S.p[i].cash >= bdHouseC(k);
}
function bdCanSell(S, i, k) {
  const c = BD_CELLS[k]; if (c.t !== 'prop' || S.own[k] !== i || S.bld[k] <= 0) return false;
  return S.bld[k] >= Math.max(...BD_GK[c.g].map(j => S.bld[j])); // 고르게
}
const bdCanMort = (S, i, k) => BD_BUYABLE(k) && S.own[k] === i && !S.mort[k] && !(BD_CELLS[k].t === 'prop' && bdGroupBuilt(S, BD_CELLS[k].g));
const bdCanUnmort = (S, i, k) => S.own[k] === i && S.mort[k] && S.p[i].cash >= bdUnmortV(k);
const bdTradable = (S, i, k) => BD_BUYABLE(k) && S.own[k] === i && !(BD_CELLS[k].t === 'prop' && bdGroupBuilt(S, BD_CELLS[k].g));
/** 건물을 다 팔고 저당을 다 잡으면 마련할 수 있는 돈 (현금 포함) */
function bdRaisable(S, i) {
  let v = S.p[i].cash;
  BD_CELLS.forEach((c, k) => { if (S.own[k] !== i) return; if (c.t === 'prop' && S.bld[k]) v += bdBldUnits(S, S.bld[k]) * bdHouseC(k) / 2; if (!S.mort[k]) v += bdMortV(k); });
  return v;
}
/** 총자산: 현금 + 땅값(저당이면 절반) + 건물값 */
function bdWorth(S, i) {
  if (S.p[i].out) return 0;
  let v = S.p[i].cash;
  BD_CELLS.forEach((c, k) => { if (S.own[k] !== i) return; v += S.mort[k] ? c.p / 2 : c.p; if (c.t === 'prop') v += bdBldUnits(S, S.bld[k]) * bdHouseC(k); });
  return v;
}
const bdTeamWorth = (S, t) => S.p.reduce((a, _, i) => a + (i % 2 === t ? bdWorth(S, i) : 0), 0);
const bdTeamOut = (S, t) => S.p.every((q, j) => j % 2 !== t || q.out);
function bdLog(S, x, c = '') { S.log.push({ x, c, r: S.round }); if (S.log.length > 80) S.log.splice(0, S.log.length - 80); }
const bdN = (S, i) => i === -1 ? '은행' : S.names[i];

GAMES.board = {
  id: 'board', name: '세계 일주 보드', icon: '1f5fa-fe0f', color: 'blue', minP: 2, maxP: 4, hidden: false, ready: true,
  tag: '2~4인 · 땅따먹기', goal: '상대를 모두 파산시키면 승리 (짧은 게임·시간 제한도 골라요)', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length;
    const S = {
      mode: o.bdMode || (o.short ? 'short' : 'full'), endAt: o.bdMode === 'time' ? Date.now() + (o.bdMin || 45) * 60000 : 0,
      maxR: 999, n, names: P.map(p => p.name), human: P.map(p => p.kind !== 'ai'),
      p: P.map(() => ({ pos: 0, cash: BD_START, out: false, jail: false, jtry: 0, jc: [], dbl: 0, outAt: 0 })),
      own: Array(40).fill(-1), bld: Array(40).fill(0), mort: Array(40).fill(false), bankH: BD_HOUSES, bankHt: BD_HOTELS,
      turn: 0, phase: 'pre', rollN: 1, round: 1, dice: [1, 1], roll: null, again: false, walk: null, fx: null, msg: '', card: null, log: [],
      deck: { chance: RNG.shuffle(BD_CHANCE.map((_, j) => j)), cc: RNG.shuffle(BD_CC.map((_, j) => j)) },
      debts: [], auc: null, trade: null, mg: 0, cool: {}, over: false, outN: 0, aucQ: [], aucBack: null, claims: [], mrecv: null, mrecvQ: null,
    };
    // 먼저 할 사람: 모두 주사위 두 개를 굴려 가장 큰 사람 (같으면 그 사람들끼리 다시)
    let cand = P.map((_, i) => i);
    for (let g = 0; g < 12 && cand.length > 1; g++) {
      const r = cand.map(i => ({ i, d: [RNG.int(6) + 1, RNG.int(6) + 1] })); r.forEach(x => { x.s = x.d[0] + x.d[1]; });
      bdLog(S, `${g ? '다시 ' : ''}순서 정하기: ${r.map(x => `${S.names[x.i]} ${x.d[0]}+${x.d[1]}=${x.s}`).join(' · ')}`);
      const mx = Math.max(...r.map(x => x.s)); cand = r.filter(x => x.s === mx).map(x => x.i);
    }
    S.turn = cand[0]; S.first = S.turn;
    if (S.mode === 'short' || S.mode === 'time') { // 공식 짧은 게임·시간 제한 게임: 땅 문서를 섞어 2장씩 나눠 주고 값을 은행에 냄
      const deeds = RNG.shuffle(BD_CELLS.map((_, k) => k).filter(BD_BUYABLE));
      S.p.forEach((q, i) => { for (let j = 0; j < 2; j++) { const k = deeds.pop(); S.own[k] = i; q.cash -= BD_CELLS[k].p; } bdLog(S, `${S.names[i]}: 시작 땅 ${BD_CELLS.map((_, k) => k).filter(k => S.own[k] === i).map(k => BD_CELLS[k].name).join(' · ')} (값을 은행에 냄)`); });
    }
    bdLog(S, `${S.names[S.turn]}부터 시작해요 · 모두 ${bdFmt(BD_START)}`);
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저! (주사위가 가장 커요)` }];
    return S;
  },
  next(S) {
    if (S.over) return null;
    if (S.phase === 'debt') return { seat: S.debts[0].seat, type: 'debt' };
    if (S.phase === 'auction') { const seats = S.auc.q.filter(j => j !== S.auc.by); return { type: 'auction', seat: seats[0], race: { seats, timeout: BD_AUC_MS } }; }
    if (S.phase === 'mrecv') return { seat: S.mrecv.seat, type: 'mrecv' };
    if (S.phase === 'trade') return { seat: S.trade.to, type: 'trade' };
    return { seat: S.turn, type: S.phase, quiet: S.phase !== 'pre' };
  },
  think(pr) { return pr.type === 'pre' ? 600 : 800; },
  aiDelay(S, s, pr) {
    let b = TURBO ? 20 : (pr.type === 'pre' ? 600 : pr.type === 'auction' ? 700 + RNG.int(1800) : 750) * (.85 + RNG.float() * .4);
    if (!TURBO && pr.type === 'pre' && S.claims.some(c => c.from !== s)) b += 3500; // 사람 주인이 통행료를 받을 시간
    return b + bdBusyMs(S) / speedF();
  },
  act(S, seat, a) { return bdAct(S, seat, a); },
  side(S, seat, a) { return bdSide(S, seat, a); },
  ai(S, seat, pr, lv) {
    const a = bdAi(S, seat, pr, lv);
    if (a && a.t === 'roll' && !TURBO && typeof Dice3D !== 'undefined' && Dice3D.aiThrow(seat, [false, false], false)) return null; // 컵을 던져 나온 눈으로 (물리)
    return a;
  },
  dxm(S, me, pr) { if (!pr || pr.seat !== me || pr.type === 'pre') return null; const a = bdAi(S, me, pr, 3); return a ? { rec: a } : null; },
  view(S, seat) {
    return {
      team: !!S.team, n: S.n, maxR: S.maxR, p: S.p.map(x => ({ ...x, jc: x.jc.length })), own: S.own.slice(), bld: S.bld.slice(), mort: S.mort.slice(), bankH: S.bankH, bankHt: S.bankHt,
      turn: S.turn, phase: S.phase, rollN: S.rollN, round: S.round, dice: S.dice.slice(), roll: S.roll, rolled: !!(S.roll && S.roll.k === S.rollN),
      walk: S.walk, fx: S.fx, msg: S.msg, card: S.card, log: S.log.slice(-40), over: S.over, again: S.again,
      claims: S.claims.slice(), mrecv: S.mrecv ? { seat: S.mrecv.seat, ks: S.mrecv.ks } : null, mode: S.mode, endAt: S.endAt, hotelAt: bdHotelAt(S),
      debt: S.debts[0] ? { ...S.debts[0], then: undefined } : null, auc: S.auc ? { ...S.auc } : null, trade: S.trade, worth: S.p.map((_, i) => bdWorth(S, i)),
      raise: S.p.map((_, i) => bdRaisable(S, i)), rentL: BD_CELLS.map((_, k) => bdRentLabel(S, k)), teamW: S.team ? [0, 1].map(t => bdTeamWorth(S, t)) : null,
    };
  },
  result(S) {
    const as = S.p.map((_, i) => bdWorth(S, i));
    if (S.team) {
      const ta = [0, 1].map(t => bdTeamOut(S, t) ? -1 : bdTeamWorth(S, t)), w = ta[0] >= ta[1] ? 0 : 1;
      const order = S.p.map((_, i) => i).sort((a, b) => ((b % 2 === w) - (a % 2 === w)) || (as[b] - as[a]));
      return { places: order, draw: false, winTeam: w, scores: as, fmt: as.map((v, i) => S.p[i].out ? '파산' : bdFmt(v)), note: `청팀 ${ta[0] < 0 ? '파산' : bdFmt(ta[0])} · 홍팀 ${ta[1] < 0 ? '파산' : bdFmt(ta[1])}` };
    }
    const order = S.p.map((_, i) => i).sort((a, b) => (S.p[a].out - S.p[b].out) || (S.p[a].out ? S.p[b].outAt - S.p[a].outAt : as[b] - as[a]));
    return { places: order, draw: false, scores: as, fmt: as.map((v, i) => S.p[i].out ? '파산' : bdFmt(v)), note: order.map(i => `${S.names[i]} ${S.p[i].out ? '파산' : bdFmt(as[i])}`).join(' · ') };
  },
};

/* ---------- 행동 ---------- */
function bdAct(S, seat, a) {
  if (S.over || !a || typeof a.t !== 'string') return false;
  const pr = GAMES.board.next(S); if (!pr) return false;
  const fx = [];
  const fresh = () => { S.fx = { id: RNG.u32().toString(36), list: fx }; };
  if (pr.type === 'auction') { // 순서 없이 누구나 (가장 높게 부른 사람 빼고), 시간이 지나면 낙찰
    const A = S.auc;
    if (seat === -1 && a.t === 'timeout') { fresh(); A.q = A.by >= 0 ? [A.by] : []; bdAuctionStep(S, fx); return []; }
    if (!pr.race.seats.includes(seat)) return false;
    fresh();
    if (a.t === 'bid') {
      const v = Math.round(+a.v || 0); if (!(v > A.bid) || v < 10 || v > S.p[seat].cash) return false; // 10만부터, 1만 단위로 올릴 수 있음
      A.bid = v; A.by = seat; A.n = (A.n || 0) + 1; A.t0 = Date.now(); fx.push({ t: 'float', s: seat, x: bdFmt(v), c: 'good' }, { t: 'sfx', n: 'chip' });
    } else if (a.t === 'pass') { A.q = A.q.filter(j => j !== seat); fx.push({ t: 'say', s: seat, x: '포기' }); }
    else return false;
    bdAuctionStep(S, fx); return [];
  }
  if (pr.seat !== seat) return false;
  const p = S.p[seat];
  if (a.t === 'claim') { fresh(); return bdClaim(S, seat, a, fx); }
  // 관리(집 짓기·팔기·저당·해제): 내 차례 / 빚 갚는 중 / 살지 고르는 중 (남의 차례엔 bdSide로)
  if (['build', 'sell', 'mort', 'unmort'].includes(a.t)) {
    if (!['pre', 'post', 'buy', 'debt'].includes(pr.type)) return false;
    fresh();
    const r = bdManage(S, seat, a, fx, pr.type === 'debt' ? 'debt' : 'turn');
    if (r !== false) S.mg++;
    return r;
  }
  if (a.t === 'offer') {
    if (!['pre', 'post', 'buy', 'debt'].includes(pr.type)) return false;
    const T = bdCheckOffer(S, seat, a); if (!T) return false;
    fresh(); S.mg++;
    S.cool[`${seat}>${T.to}:${T.get.props.join(',')}`] = S.round;
    if (!S.human[T.to]) return bdAiAnswer(S, T, fx); // AI는 바로 답함
    S.trade = T; S.tradeRet = S.phase; S.phase = 'trade';
    S.cool[`${seat}>${T.to}:${T.get.props.join(',')}`] = S.round;
    bdLog(S, `${S.names[seat]} → ${S.names[T.to]}: 거래 제안`, 'trade');
    fx.push({ t: 'sfx', n: 'pop' });
    return [];
  }
  switch (pr.type) {
    case 'mrecv': {
      if (a.t !== 'mrecv') return false;
      fresh(); const M = S.mrecv; S.mrecv = null; S.phase = M.back && M.back !== 'mrecv' ? M.back : 'post';
      bdRecvMort(S, seat, M.ks, Array.isArray(a.lift) ? a.lift.map(k => k | 0) : [], fx);
      if (S.phase !== 'debt' && S.aucQ && S.aucQ.length) bdStartAuction(S, S.aucQ.shift(), fx, S.phase);
      return [];
    }
    case 'pre': return bdPre(S, seat, a, fx, fresh);
    case 'buy': {
      const k = p.pos, c = BD_CELLS[k];
      fresh();
      if (a.t === 'buy') {
        if (S.own[k] >= 0 || p.cash < c.p) return false;
        p.cash -= c.p; S.own[k] = seat; S.msg = `${S.names[seat]}: ${c.name} 샀어요`;
        S.card = { k, kind: 'deed', title: `${c.name} 구입!`, body: `${S.names[seat]}의 땅이 됐어요 (-${bdFmt(c.p)})` };
        bdLog(S, `${S.names[seat]}: ${c.name} 구입 (-${bdFmt(c.p)})`, 'buy');
        fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `-${bdFmt(c.p)}`, c: 'bad' });
        if (c.t === 'prop' && bdMono(S, c.g, seat)) fx.push({ t: 'fx', k: 'mid', x: `${BD_G[c.g].n} 독점!`, e: '1f451' });
        S.phase = 'post'; return [];
      }
      if (a.t === 'auction') { bdLog(S, `${S.names[seat]}: ${c.name} 안 사요 → 경매`); bdStartAuction(S, k, fx, 'post'); return []; }
      return false;
    }
    case 'auction': return false; // 경매는 위에서 따로 처리
    case 'trade': {
      fresh();
      if (a.t !== 'accept' && a.t !== 'reject') return false;
      const T = S.trade; S.trade = null; S.phase = S.tradeRet || 'post';
      if (a.t === 'accept' && bdCheckOffer(S, T.from, { to: T.to, give: T.give, get: T.get, lift: T.lift, lift2: a.lift })) {
        T.lift2 = Array.isArray(a.lift) ? a.lift.map(k => k | 0) : [];
        bdDoTrade(S, T, fx);
        fx.push({ t: 'banner', x: '거래 성사!', c: 'good' }, { t: 'sfx', n: 'good' });
      } else { bdLog(S, `${S.names[T.to]}: 거래 거절`); fx.push({ t: 'say', s: T.to, x: '거절할게요' }); }
      return [];
    }
    case 'debt': {
      const D = S.debts[0]; fresh();
      if (a.t === 'pay') { if (p.cash < D.amt) return false; S.debts.shift(); bdTransfer(S, seat, D.to, D.amt, D.why, fx); bdDebtDone(S, D, fx); return []; }
      if (a.t === 'bankrupt') { if (bdRaisable(S, seat) >= D.amt) return false; S.debts.shift(); bdBankrupt(S, seat, D, fx); bdDebtDone(S, D, fx); return []; }
      return false;
    }
    case 'post': {
      if (a.t !== 'end') return false;
      fresh(); bdEndTurn(S, fx); return [];
    }
  }
  return false;
}
/** 집 짓기·팔기·저당·해제 (ctx: 'turn' 내 차례 · 'debt' 빚 갚는 중 · 'side' 남의 차례) */
function bdManage(S, seat, a, fx, ctx) {
  const p = S.p[seat], k = a.k | 0; if (k < 0 || k > 39) return false;
  if (a.t === 'build') {
    if (ctx === 'debt' || !bdCanBuild(S, seat, k)) return false;
    const hot = S.bld[k] === bdHotelAt(S), short = bdShortage(S, hot);
    if (short) { // 남은 건물보다 짓고 싶은 사람이 많음 → 은행이 경매 (내 차례에만 열 수 있음)
      if (ctx === 'debt') return false;
      S._shortTried = S.rollN;
      bdStartAuction(S, k, fx, S.phase, { kind: hot ? 'hotel' : 'house', req: seat, q: short });
      return [];
    }
    bdPlaceBuilding(S, seat, k, bdHouseC(k), fx);
    return [];
  }
  if (a.t === 'sell') {
    if (!bdCanSell(S, seat, k)) return false;
    const v = bdHouseC(k) / 2;
    if (S.bld[k] === 5) { const hn = bdHotelAt(S); if (S.bankH >= hn) { S.bld[k] = hn; S.bankH -= hn; S.bankHt++; p.cash += v; } else { p.cash += v * (hn + 1); S.bld[k] = 0; S.bankHt++; } }
    else { S.bld[k]--; S.bankH++; p.cash += v; }
    bdLog(S, `${S.names[seat]}: ${BD_CELLS[k].name} 건물 팔기 (+${bdFmt(v)})`, 'sell');
    fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `+${bdFmt(v)}`, c: 'good' });
    return [];
  }
  if (a.t === 'mort') {
    if (!bdCanMort(S, seat, k)) return false;
    S.mort[k] = true; p.cash += bdMortV(k);
    bdLog(S, `${S.names[seat]}: ${BD_CELLS[k].name} 저당 (+${bdFmt(bdMortV(k))})`, 'sell');
    fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `+${bdFmt(bdMortV(k))}`, c: 'good' });
    return [];
  }
  if (a.t === 'unmort') {
    if (ctx === 'debt' || !bdCanUnmort(S, seat, k)) return false;
    S.mort[k] = false; p.cash -= bdUnmortV(k);
    bdLog(S, `${S.names[seat]}: ${BD_CELLS[k].name} 저당 풀기 (-${bdFmt(bdUnmortV(k))})`);
    fx.push({ t: 'sfx', n: 'coin' }, { t: 'float', s: seat, x: `-${bdFmt(bdUnmortV(k))}`, c: 'bad' });
    return [];
  }
  return false;
}
/** 집(또는 호텔) 한 채 올리기: price는 정가 또는 경매 낙찰가 */
function bdPlaceBuilding(S, seat, k, price, fx) {
  const p = S.p[seat], hot = S.bld[k] === bdHotelAt(S);
  p.cash -= price;
  if (hot) { S.bankHt--; S.bankH += S.bld[k]; S.bld[k] = 5; } else { S.bld[k]++; S.bankH--; }
  bdLog(S, `${S.names[seat]}: ${BD_CELLS[k].name}에 ${hot ? '호텔' : `집 ${S.bld[k]}채째`} (-${bdFmt(price)})`, 'bld');
  fx.push({ t: 'sfx', n: 'coin' }, { t: 'float', s: seat, x: `-${bdFmt(price)}`, c: 'bad' });
  if (hot) fx.push({ t: 'fx', k: 'mid', x: '호텔!', e: '1f3e8' });
}
/** i가 지금 정가로 지을 수 있는 칸 (hotel이면 호텔 자리) */
function bdBuildSpots(S, i, hotel) {
  const keep = { h: S.bankH, t: S.bankHt }; S.bankH = 99; S.bankHt = 99; // 남은 수량은 빼고 자격만 봄
  const r = BD_CELLS.map((_, k) => k).filter(k => bdCanBuild(S, i, k) && (hotel ? S.bld[k] === bdHotelAt(S) : S.bld[k] < bdHotelAt(S)));
  S.bankH = keep.h; S.bankHt = keep.t; return r;
}
/** 건물 부족: 남은 수보다 지을 수 있는 사람이 많으면 그 사람들 목록(경매 참가자), 아니면 null */
function bdShortage(S, hotel) {
  const left = hotel ? S.bankHt : S.bankH;
  const want = []; for (let d = 0; d < S.n; d++) { const j = (S.turn + d) % S.n; if (!S.p[j].out && bdBuildSpots(S, j, hotel).length) want.push(j); }
  return want.length > left && left > 0 ? want : null;
}
/** 통행료 받기 (주인이 직접) */
function bdClaim(S, seat, a, fx) {
  const c = S.claims.find(x => x.id === a.id && x.to === seat); if (!c) return false;
  S.claims = S.claims.filter(x => x !== c);
  if (S.p[c.from].out || S.own[c.k] !== seat) return [];
  fx.push({ t: 'say', s: seat, x: '통행료 주세요!' });
  bdCharge(S, c.from, c.amt, seat, c.why, fx);
  return [];
}
/** 차례와 상관없이 할 수 있는 일 (공식 규칙: 언제든): 집 짓기·팔기·저당·해제 · 거래 제안 · 통행료 받기 */
function bdSide(S, seat, a) {
  if (S.over || !a || typeof a.t !== 'string' || seat < 0 || seat >= S.n || S.p[seat].out) return false;
  if (['auction', 'trade', 'mrecv'].includes(S.phase)) return false;
  const fx = [];
  let r = false;
  if (['build', 'sell', 'mort', 'unmort'].includes(a.t)) r = bdManage(S, seat, a, fx, 'side');
  else if (a.t === 'claim') r = bdClaim(S, seat, a, fx);
  else if (a.t === 'offer') {
    const T = bdCheckOffer(S, seat, a); if (!T) return false;
    S.cool[`${seat}>${T.to}:${T.get.props.join(',')}`] = S.round;
    if (!S.human[T.to]) r = bdAiAnswer(S, T, fx);
    else { S.trade = T; S.tradeRet = S.phase; S.phase = 'trade'; bdLog(S, `${S.names[seat]} → ${S.names[T.to]}: 거래 제안`, 'trade'); fx.push({ t: 'sfx', n: 'pop' }); r = []; }
  }
  if (r === false) return false;
  S.fx = { id: RNG.u32().toString(36), list: fx };
  return [];
}
/** 내 차례 시작: 주사위 · (무인도) 탈출비 · 탈출권 */
function bdPre(S, seat, a, fx, fresh) {
  const p = S.p[seat];
  if (a.t === 'bail') {
    if (!p.jail || p.cash < BD_FINE) return false; fresh();
    p.cash -= BD_FINE; p.jail = false; p.jtry = 0; bdLog(S, `${S.names[seat]}: 무인도 탈출비 ${bdFmt(BD_FINE)} 내고 나옴`, 'pay');
    fx.push({ t: 'float', s: seat, x: `-${bdFmt(BD_FINE)}`, c: 'bad' }, { t: 'sfx', n: 'coin' }); S.msg = `${S.names[seat]}: 탈출비를 내고 무인도를 나왔어요`;
    return [];
  }
  if (a.t === 'jcard') {
    if (!p.jail || !p.jc.length) return false; fresh();
    const d = p.jc.shift(); S.deck[d].push(BD_DECK[d].findIndex(c => c.f === 'jcard'));
    p.jail = false; p.jtry = 0; bdLog(S, `${S.names[seat]}: 무인도 탈출권 사용`); S.msg = `${S.names[seat]}: 탈출권으로 무인도를 나왔어요`;
    fx.push({ t: 'sfx', n: 'good' }); return [];
  }
  if (a.t !== 'roll') return false;
  if (S.claims.length) { const lost = S.claims.filter(c => c.from !== seat); lost.forEach(c => bdLog(S, `${S.names[c.to]}: ${c.why} ${bdFmt(c.amt)}을 안 받아서 그냥 넘어갔어요`)); S.claims = S.claims.filter(c => c.from === seat); }
  const ok = Array.isArray(a.vals) && a.vals.length >= 2 && a.vals.slice(0, 2).every(v => Number.isInteger(v) && v >= 1 && v <= 6);
  const d = ok ? a.vals.slice(0, 2) : [RNG.int(6) + 1, RNG.int(6) + 1];
  S.dice = d.slice(); S.roll = { id: RNG.u32().toString(36), which: [0, 1], vals: d.slice(), tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.rollN, seat };
  S.walk = { id: RNG.u32().toString(36), seat, from: p.pos, path: [] }; fresh(); S.msg = ''; S.card = null;
  const dbl = d[0] === d[1], sum = d[0] + d[1];
  S.phase = 'post';
  if (p.jail) {
    S.again = false;
    if (dbl) { p.jail = false; p.jtry = 0; bdLog(S, `${S.names[seat]}: 더블(${d[0]}·${d[1]})! 무인도 탈출`, 'good'); fx.push({ t: 'banner', x: '더블! 무인도 탈출', c: 'good' }); bdMove(S, seat, sum, fx); return []; }
    p.jtry++;
    if (p.jtry >= 3) {
      p.jail = false; p.jtry = 0; bdLog(S, `${S.names[seat]}: 세 번째도 더블 실패 → 탈출비 ${bdFmt(BD_FINE)} 내고 나가요`);
      S.msg = `세 번째도 더블이 안 나와서 탈출비 ${bdFmt(BD_FINE)}을 내고 나가요`;
      bdCharge(S, seat, BD_FINE, -1, '무인도 탈출비', fx, () => bdMove(S, seat, sum, fx));
      return [];
    }
    S.msg = `${S.names[seat]}: 더블이 안 나왔어요 (무인도 ${p.jtry}/3번째)`; bdLog(S, S.msg); fx.push({ t: 'sfx', n: 'bad' });
    return [];
  }
  if (dbl) {
    p.dbl++;
    if (p.dbl >= 3) { bdLog(S, `${S.names[seat]}: 더블 3번 → 무인도`, 'bad'); fx.push({ t: 'banner', x: '더블 3번! 무인도로', c: 'bad' }); bdToJail(S, seat, fx); S.again = false; return []; }
    S.again = true; fx.push({ t: 'float', s: seat, x: '더블! 한 번 더', c: 'good' });
  } else S.again = false;
  bdMove(S, seat, sum, fx);
  return [];
}
/** 한 칸씩 걸어서 이동 (출발을 지나면 월급) */
function bdMove(S, i, steps, fx, back) {
  const p = S.p[i];
  for (let s = 0; s < Math.abs(steps); s++) {
    p.pos = (p.pos + (back ? 39 : 1)) % 40; S.walk.path.push(p.pos);
    if (!back && p.pos === 0) { p.cash += BD_SALARY; bdLog(S, `${S.names[i]}: 출발 통과 · 월급 +${bdFmt(BD_SALARY)}`, 'good'); fx.push({ t: 'float', s: i, x: `+${bdFmt(BD_SALARY)} 월급`, c: 'good' }); }
  }
  bdLand(S, i, fx);
}
function bdMoveTo(S, i, to, fx, mod) { const p = S.p[i]; const st = (to - p.pos + 40) % 40 || 40; S.landMod = mod || null; bdMove(S, i, st, fx); }
function bdToJail(S, i, fx) {
  const p = S.p[i]; p.pos = BD_JAIL; S.walk.path.push(BD_JAIL); p.jail = true; p.jtry = 0; p.dbl = 0; S.again = false;
  S.card = { em: '1f3dd', kind: 'bad', title: '무인도에 갇혔어요', body: `${S.names[i]} · 다음 차례부터 더블이 나오거나, 탈출비 ${bdFmt(BD_FINE)}을 내거나, 탈출권을 쓰면 나와요 (최대 3번)` };
  fx.push({ t: 'sfx', n: 'bad' });
}
/** 도착한 칸 처리 */
function bdLand(S, i, fx) {
  const p = S.p[i], k = p.pos, c = BD_CELLS[k], mod = S.landMod; S.landMod = null;
  if (BD_BUYABLE(k)) {
    const o = S.own[k];
    if (o < 0) { S.phase = 'buy'; S.card = { k, kind: 'deed', title: `${c.name} · 주인 없음`, body: `${bdFmt(c.p)}에 살 수 있어요. 안 사면 경매로 넘어가요` }; return; }
    if (o === i) { S.card = { k, kind: 'deed', title: `${c.name} · 내 땅`, body: '내 땅이라 그냥 쉬어요' }; return; }
    if (S.mort[k]) { S.card = { k, kind: 'deed', title: `${c.name} · ${S.names[o]}의 땅`, body: '저당 잡힌 땅이라 통행료가 없어요' }; bdLog(S, `${S.names[i]}: ${c.name}(저당) 통행료 없음`); return; }
    if (bdMate(S, o, i)) { S.card = { k, kind: 'deed', title: `${c.name} · 같은 팀 땅`, body: '같은 팀이라 통행료가 없어요' }; return; }
    let sum = S.dice[0] + S.dice[1], rent, why;
    if (c.t === 'util' && mod === 'u10') { const d = [RNG.int(6) + 1, RNG.int(6) + 1]; sum = d[0] + d[1]; rent = 10 * sum; why = `주사위 ${d[0]}+${d[1]}=${sum} × 10`; }
    else { rent = bdRentOf(S, k, sum); why = bdRentWhy(S, k, sum); if (c.t === 'rail' && mod === 'r2') { rent *= 2; why += ' × 2 (카드)'; } }
    S.card = { k, kind: 'rent', title: `${c.name} · ${S.names[o]}의 땅`, body: `${why} → 통행료 <b>${bdFmt(rent)}</b>`, amt: rent, from: i, to: o };
    fx.push({ t: 'sfx', n: 'bad' });
    if (S.human[o]) { // 공식 규칙: 주인이 다음 사람이 굴리기 전에 달라고 해야 받음
      S.claims.push({ id: RNG.u32().toString(36), k, from: i, to: o, amt: rent, why: `${c.name} 통행료` });
      S.card.body += `<br><small>주인(${S.names[o]})이 다음 사람이 굴리기 전에 <b>통행료 받기</b>를 눌러야 받아요</small>`;
      bdLog(S, `${S.names[i]}: ${c.name}(${S.names[o]}의 땅) 도착 · 통행료 ${bdFmt(rent)} — 주인이 받기를 눌러야 해요`);
      fx.push({ t: 'toast', x: `${S.names[o]}: ${c.name} 통행료 ${bdFmt(rent)} 받기!` });
      return;
    }
    bdCharge(S, i, rent, o, `${c.name} 통행료`, fx);
    return;
  }
  if (c.t === 'tax') { S.card = { em: c.em, kind: 'bad', title: c.name, body: `은행에 ${bdFmt(c.v)}을 내요` }; bdCharge(S, i, c.v, -1, c.name, fx); return; }
  if (c.t === 'chance' || c.t === 'cc') { bdDraw(S, i, c.t, fx); return; }
  if (c.t === 'gojail') { bdLog(S, `${S.names[i]}: 폭풍우! 무인도로`, 'bad'); fx.push({ t: 'banner', x: '폭풍우! 무인도로', c: 'bad' }); bdToJail(S, i, fx); return; }
  if (c.t === 'go') S.card = { em: c.em, kind: 'good', title: '출발', body: `월급 ${bdFmt(BD_SALARY)}을 받았어요` };
  else if (c.t === 'jail') S.card = { em: c.em, kind: '', title: '무인도 구경', body: '갇힌 게 아니라 들렀다 가요' };
  else if (c.t === 'park') S.card = { em: c.em, kind: '', title: '휴양지', body: '아무 일 없이 쉬어 가요' };
}
function bdRentWhy(S, k, sum) {
  const c = BD_CELLS[k], o = S.own[k];
  if (c.t === 'prop') { const h = S.bld[k]; return h === 5 ? '호텔' : h > 0 ? `집 ${h}채` : bdMono(S, c.g, o) ? `${BD_G[c.g].n} 독점(땅값 ×2)` : '빈 땅'; }
  if (c.t === 'rail') return `교통 ${BD_RAILS.filter(j => S.own[j] === o).length}곳 보유`;
  const n = BD_UTILS.filter(j => S.own[j] === o).length; return `주사위 ${sum} × ${n === 2 ? 10 : 4}`;
}
function bdDraw(S, i, d, fx) {
  if (!S.deck[d].length) S.deck[d] = RNG.shuffle(BD_DECK[d].map((_, j) => j));
  const idx = S.deck[d].shift(), card = BD_DECK[d][idx], p = S.p[i];
  if (card.f !== 'jcard') S.deck[d].push(idx);
  const nm = d === 'chance' ? '찬스' : '공동기금';
  const mine = { em: d === 'chance' ? '2753' : '1f4e6', kind: d, title: `${nm} 카드`, body: card.x }; S.card = mine;
  bdLog(S, `${S.names[i]}: [${nm}] ${card.x}`, 'card');
  fx.push({ t: 'banner', x: `${nm} 카드!` }, { t: 'sfx', n: 'flip' });
  switch (card.f) {
    case 'cash': if (card.v > 0) { p.cash += card.v; fx.push({ t: 'float', s: i, x: `+${bdFmt(card.v)}`, c: 'good' }); } else bdCharge(S, i, -card.v, -1, nm + ' 카드', fx); break;
    case 'goto': bdMoveTo(S, i, card.v, fx); break;
    case 'nearU': { let t = p.pos; do t = (t + 1) % 40; while (!BD_UTILS.includes(t)); bdMoveTo(S, i, t, fx, 'u10'); break; }
    case 'nearR': { let t = p.pos; do t = (t + 1) % 40; while (!BD_RAILS.includes(t)); bdMoveTo(S, i, t, fx, 'r2'); break; }
    case 'jcard': p.jc.push(d); break;
    case 'back': bdMove(S, i, card.v, fx, true); break;
    case 'jail': bdToJail(S, i, fx); S.card.body = card.x; break;
    case 'repair': {
      let h = 0, ht = 0; BD_CELLS.forEach((c, k) => { if (S.own[k] === i && c.t === 'prop') { if (S.bld[k] === 5) ht++; else h += S.bld[k]; } });
      const cost = h * card.v[0] + ht * card.v[1];
      S.card.body += `<br>→ 집 ${h}채 · 호텔 ${ht}채 = <b>${bdFmt(cost)}</b>`;
      if (cost) bdCharge(S, i, cost, -1, nm + ' 수리비', fx); break;
    }
    case 'payEach': {
      const to = S.p.map((q, j) => j).filter(j => j !== i && !S.p[j].out && !bdMate(S, i, j));
      if (to.length) bdCharge(S, i, card.v * to.length, to, `${nm}: 모두에게 ${bdFmt(card.v)}씩`, fx);
      break;
    }
    case 'collect': S.p.forEach((q, j) => { if (j !== i && !q.out && !bdMate(S, i, j)) bdCharge(S, j, card.v, i, `${S.names[i]} 생일 축하금`, fx); }); break;
  }
  if (S.card && S.card !== mine) S.card.pre = `${nm}: ${card.x}`;
}
/** 돈 내기: 현금이 있으면 바로, 모자라면 빚(직접 팔 것을 고르는 단계)으로 */
function bdCharge(S, i, amt, to, why, fx, then) {
  amt = Math.round(amt);
  if (amt <= 0) { if (then) then(); return true; }
  const p = S.p[i];
  if (p.cash < amt && S.team) { // 팀전: 같은 팀이 현금으로 먼저 도와줌
    const m = (i + 2) % 4, q = S.p[m], give = q && !q.out ? Math.min(amt - p.cash, q.cash) : 0;
    if (give > 0) { q.cash -= give; p.cash += give; bdLog(S, `${S.names[m]} → ${S.names[i]}: 팀 도움 ${bdFmt(give)}`, 'good'); fx.push({ t: 'float', s: m, x: `-${bdFmt(give)} 도움`, c: 'bad' }); }
  }
  if (p.cash >= amt) { bdTransfer(S, i, to, amt, why, fx); if (then) then(); return true; }
  if (!S.debts.length && S.phase !== 'debt') S.debtBack = S.phase;
  S.debts.push({ seat: i, amt, to, why, then: then || null });
  S.phase = 'debt';
  bdLog(S, `${S.names[i]}: ${why} ${bdFmt(amt)} — 현금 ${bdFmt(p.cash)}로는 ${bdFmt(amt - p.cash)} 모자라요`, 'bad');
  S.msg = `${S.names[i]}: ${why} ${bdFmt(amt)} · 현금이 모자라요`;
  return false;
}
function bdTransfer(S, i, to, amt, why, fx) {
  const p = S.p[i]; p.cash -= amt;
  if (Array.isArray(to)) { const each = Math.round(amt / to.length); to.forEach(j => { S.p[j].cash += each; fx.push({ t: 'float', s: j, x: `+${bdFmt(each)}`, c: 'good' }); }); }
  else if (to >= 0) { S.p[to].cash += amt; fx.push({ t: 'float', s: to, x: `+${bdFmt(amt)}`, c: 'good' }); }
  fx.push({ t: 'float', s: i, x: `-${bdFmt(amt)}`, c: 'bad' });
  bdLog(S, `${S.names[i]}${Array.isArray(to) ? ' → 모두' : to >= 0 ? ` → ${S.names[to]}` : ''}: ${why} -${bdFmt(amt)}`, 'pay');
  S.msg = `${S.names[i]}: ${why} ${bdFmt(amt)}`;
}
/** 빚을 하나 정리한 뒤: 남은 일(then) → 다음 빚 → 원래 단계로 */
function bdDebtDone(S, D, fx) {
  if (S.over) return;
  if (!S.debts.length) S.phase = S.debtBack && S.debtBack !== 'debt' ? S.debtBack : 'post';
  if (D.then && !S.p[D.seat].out) D.then();
  if (S.debts.length) S.phase = 'debt';
  if (S.p[S.turn].out && S.phase !== 'debt' && !S.over) { S.again = false; bdEndTurn(S, fx); }
  if (S.phase !== 'debt' && !S.over && S.mrecvQ) { S.mrecv = S.mrecvQ; S.mrecvQ = null; S.mrecv.back = S.phase; S.phase = 'mrecv'; return; }
  if (S.phase !== 'debt' && !S.over && S.aucQ && S.aucQ.length && S.phase !== 'auction') bdStartAuction(S, S.aucQ.shift(), fx, S.phase);
}
/** 파산: 건물은 은행에 반값, 나머지 재산(현금·땅·탈출권)은 빚진 사람에게 (은행 빚이면 은행으로) */
function bdBankrupt(S, i, D, fx) {
  const p = S.p[i], could = bdRaisable(S, i);
  let bv = 0;
  BD_CELLS.forEach((c, k) => { if (S.own[k] === i && c.t === 'prop' && S.bld[k]) { bv += bdBldUnits(S, S.bld[k]) * bdHouseC(k) / 2; if (S.bld[k] === 5) S.bankHt++; else S.bankH += S.bld[k]; S.bld[k] = 0; } });
  p.cash += bv;
  const to = Array.isArray(D.to) ? -1 : D.to, props = BD_CELLS.map((_, k) => k).filter(k => S.own[k] === i);
  let recv = null;
  if (to >= 0) {
    S.p[to].cash += p.cash; props.forEach(k => { S.own[k] = to; }); S.p[to].jc.push(...p.jc);
    fx.push({ t: 'float', s: to, x: `+${bdFmt(p.cash)} · 땅 ${props.length}곳`, c: 'good' });
    recv = props.filter(k => S.mort[k]);
  } else {
    if (Array.isArray(D.to)) { const each = Math.floor(p.cash / D.to.length); D.to.forEach(j => { S.p[j].cash += each; }); }
    props.forEach(k => { S.own[k] = -1; S.mort[k] = false; });
    p.jc.forEach(d => S.deck[d].push(BD_DECK[d].findIndex(c => c.f === 'jcard')));
    if (props.length) S.aucQ = (S.aucQ || []).concat(props); // 은행 빚으로 파산: 땅을 하나씩 경매
  }
  p.jc = []; p.cash = 0; p.out = true; p.outAt = ++S.outN; p.jail = false;
  S.card = { em: '1f4a5', kind: 'bk', title: `${S.names[i]} 파산!`, body: `${D.why} ${bdFmt(D.amt)}을 낼 수 없었어요<br><small>건물을 다 팔고 땅을 다 저당 잡아도 ${bdFmt(could)}뿐</small><br>${to >= 0 ? `남은 재산은 ${S.names[to]}에게 넘어가요` : '땅은 은행으로 돌아가요'}` };
  bdLog(S, `${S.names[i]} 파산 — ${D.why} ${bdFmt(D.amt)}을 못 냄 · ${to >= 0 ? `재산은 ${S.names[to]}에게` : '땅은 은행으로'}`, 'bk');
  fx.push({ t: 'banner', x: `${S.names[i]} 파산!`, c: 'bad' }, { t: 'sfx', n: 'lose' });
  S.debts = S.debts.filter(x => x.seat !== i);
  const shortEnd = S.mode === 'short' && S.p.filter(x => x.out).length >= 2;
  const humansOut = S.human.some(Boolean) && S.p.every((q, j) => !S.human[j] || q.out);
  if (shortEnd || humansOut || (S.team ? bdTeamOut(S, 0) || bdTeamOut(S, 1) : S.p.filter(x => !x.out).length <= 1)) { S.over = true; S.aucQ = []; if (shortEnd) bdLog(S, '두 번째 파산! 짧은 게임 끝 · 총자산으로 순위'); return; }
  if (i === S.turn) S.again = false;
  if (recv && recv.length) { if (S.human[to]) S.mrecvQ = { seat: to, ks: recv }; else bdRecvMort(S, to, recv, 'ai', fx); } // 받은 저당 땅: 바로 풀기 또는 이자 10%
}
/** 차례 넘기기 (더블이면 한 번 더) */
function bdEndTurn(S, fx) {
  const p = S.p[S.turn];
  S.mg = 0;
  if (!p.out && S.again && !p.jail) { S.phase = 'pre'; S.rollN++; S.card = null; return; }
  let k = S.turn;
  do { k = (k + 1) % S.n; if (k === S.first) S.round++; } while (S.p[k].out);
  if (S.mode === 'time' && S.endAt && Date.now() >= S.endAt) { S.over = true; bdLog(S, '약속한 시간이 됐어요! 총자산으로 순위를 정해요'); return; }
  if (S.round > BD_SAFETY_R) { S.over = true; bdLog(S, `${BD_SAFETY_R}바퀴가 넘어서 총자산으로 순위를 정해요`); return; }
  S.turn = k; S.p[k].dbl = 0; S.again = false; S.rollN++; S.phase = 'pre'; S.card = null; S.msg = '';
}
/* ---------- 경매 ---------- */
function bdStartAuction(S, k, fx, back, o) {
  o = o || {};
  const q = o.q ? o.q.slice() : []; if (!o.q) for (let d = 0; d < S.n; d++) { const j = (S.turn + d) % S.n; if (!S.p[j].out) q.push(j); }
  S.auc = { k, bid: 0, by: -1, q, i: 0, kind: o.kind || 'prop', req: o.req ?? -1, left: o.kind === 'hotel' ? S.bankHt : o.kind ? S.bankH : 0, t0: Date.now() };
  S.aucBack = back || 'post'; S.phase = 'auction';
  if (S.auc.kind === 'prop') { S.card = { k, kind: 'deed', title: `${BD_CELLS[k].name} 경매`, body: `순서 없이 누구나 10만부터 1만 단위로 올려 불러요. ${BD_AUC_MS / 1000}초 동안 아무도 더 안 부르면 가장 높게 부른 사람이 가져가요` }; fx.push({ t: 'banner', x: '경매 시작!' }); }
  else { const nm = S.auc.kind === 'hotel' ? '호텔' : '집'; S.card = { em: S.auc.kind === 'hotel' ? '1f3e8' : '1f3e0', kind: 'bad', title: `${nm}이 모자라요 → 경매`, body: `은행에 남은 ${nm} ${S.auc.left}채를 ${q.length}명이 원해요. 이긴 사람이 낙찰가를 내고 ${nm} 1채를 지어요 (10만부터)` }; fx.push({ t: 'banner', x: `${nm} 경매!` }); }
  bdAuctionStep(S, fx);
}
function bdAuctionStep(S, fx) {
  const A = S.auc;
  // 돈이 모자라 더 부를 수 없는 사람은 자동 포기
  A.q = A.q.filter(j => j === A.by || S.p[j].cash > A.bid);
  if (A.i >= A.q.length) A.i = 0;
  if (A.q.length === 0 || (A.q.length === 1 && A.q[0] === A.by)) {
    const k = A.k, c = BD_CELLS[k];
    if (A.kind !== 'prop') {
      const nm = A.kind === 'hotel' ? '호텔' : '집';
      if (A.by >= 0) {
        const spots = A.by === A.req && bdBuildSpots(S, A.by, A.kind === 'hotel').includes(k) ? [k] : bdBuildSpots(S, A.by, A.kind === 'hotel').sort((x, y) => BD_CELLS[y].p - BD_CELLS[x].p);
        if (spots.length && (A.kind === 'hotel' ? S.bankHt : S.bankH) > 0) { bdPlaceBuilding(S, A.by, spots[0], A.bid, fx); S.card = { k: spots[0], kind: 'deed', title: `${nm} 낙찰`, body: `${S.names[A.by]}이(가) ${bdFmt(A.bid)}에 사서 ${BD_CELLS[spots[0]].name}에 지었어요` }; fx.push({ t: 'banner', x: `${S.names[A.by]} ${nm} 낙찰!`, c: 'good' }); }
      } else S.card = { em: '1f3e0', kind: '', title: `${nm} 경매 유찰`, body: '아무도 부르지 않았어요' };
    } else if (A.by >= 0) { S.p[A.by].cash -= A.bid; S.own[k] = A.by; bdLog(S, `${S.names[A.by]}: 경매로 ${c.name} 낙찰 (-${bdFmt(A.bid)})`, 'buy'); S.card = { k, kind: 'deed', title: `${c.name} 낙찰`, body: `${S.names[A.by]}이(가) ${bdFmt(A.bid)}에 가져갔어요` }; fx.push({ t: 'banner', x: `${S.names[A.by]} 낙찰! ${bdFmt(A.bid)}`, c: 'good' }, { t: 'sfx', n: 'coin' }); }
    else { bdLog(S, `${c.name}: 아무도 안 사서 그대로 남아요`); S.card = { k, kind: 'deed', title: `${c.name} 유찰`, body: '아무도 부르지 않아 은행 땅으로 남아요' }; }
    S.auc = null;
    if (S.aucQ && S.aucQ.length && !S.over) { bdStartAuction(S, S.aucQ.shift(), fx, S.aucBack); return; }
    S.phase = S.aucBack || 'post'; S.aucBack = null;
    if (S.p[S.turn].out && S.phase !== 'debt') { S.again = false; bdEndTurn(S, fx); }
    return;
  }
}
/* ---------- 거래 ---------- */
function bdCheckOffer(S, from, a) {
  const to = a.to | 0; if (to === from || to < 0 || to >= S.n || S.p[to].out || S.p[from].out) return null;
  const norm = x => ({ cash: Math.max(0, Math.round(+(x && x.cash) || 0)), props: Array.isArray(x && x.props) ? [...new Set(x.props.map(k => k | 0))] : [], jc: Math.max(0, Math.min(2, (x && x.jc) | 0)) });
  const give = norm(a.give), get = norm(a.get);
  if (!give.props.length && !get.props.length && !give.jc && !get.jc) return null;
  if (give.cash > S.p[from].cash || get.cash > S.p[to].cash) return null;
  if (give.props.some(k => !bdTradable(S, from, k)) || get.props.some(k => !bdTradable(S, to, k))) return null;
  if (give.jc > S.p[from].jc.length || get.jc > S.p[to].jc.length) return null;
  // 저당 잡힌 땅을 받는 쪽은 바로 10% 이자(또는 110%로 저당 풀기)를 내야 함 → 거래 뒤 현금으로 낼 수 있어야 함
  const lift = Array.isArray(a.lift) ? a.lift.map(k => k | 0).filter(k => get.props.includes(k) && S.mort[k]) : [];
  const lift2 = Array.isArray(a.lift2) ? a.lift2.map(k => k | 0).filter(k => give.props.includes(k) && S.mort[k]) : [];
  const fee = (ks, lf) => ks.filter(k => S.mort[k]).reduce((t, k) => t + (lf.includes(k) ? bdUnmortV(k) : bdMortInt(k)), 0);
  if (S.p[from].cash - give.cash + get.cash < fee(get.props, lift)) return null;
  if (S.p[to].cash - get.cash + give.cash < fee(give.props, [])) return null;
  return { from, to, give, get, lift };
}
const bdMortInt = k => Math.ceil(bdMortV(k) * .1);
/** 저당 잡힌 땅을 받았을 때: 바로 풀거나(저당값+10%), 그대로 두고 이자 10%만 냄 (나중에 풀면 또 10%) */
function bdRecvMort(S, i, ks, lift, fx) {
  ks.filter(k => S.mort[k] && S.own[k] === i).forEach(k => {
    const c = BD_CELLS[k];
    let doLift = lift === 'ai' ? S.p[i].cash - bdUnmortV(k) >= bdReserve(S, i, 2) * 1.3 : Array.isArray(lift) && lift.includes(k);
    if (doLift && S.p[i].cash >= bdUnmortV(k)) { S.p[i].cash -= bdUnmortV(k); S.mort[k] = false; bdLog(S, `${S.names[i]}: 받은 ${c.name} 저당 바로 풀기 (-${bdFmt(bdUnmortV(k))})`); fx.push({ t: 'float', s: i, x: `-${bdFmt(bdUnmortV(k))}`, c: 'bad' }); }
    else bdCharge(S, i, bdMortInt(k), -1, `${c.name} 저당 이자 10%`, fx);
  });
}
/** AI가 받은 거래를 바로 판단 */
function bdAiAnswer(S, T, fx) {
  const gain = bdTradeGain(S, T.to, T, true);
  if (gain > 15) { T.lift2 = 'ai'; bdDoTrade(S, T, fx); fx.push({ t: 'banner', x: '거래 성사!', c: 'good' }, { t: 'sfx', n: 'good' }); }
  else { bdLog(S, `${S.names[T.to]}: 거래 거절`); fx.push({ t: 'say', s: T.to, x: '거절할게요' }); S.card = { em: '1f91d', kind: 'bad', title: '거래 거절', body: `${S.names[T.to]}이(가) 거절했어요` }; }
  return [];
}
function bdDoTrade(S, T, fx) {
  const A = S.p[T.from], B = S.p[T.to];
  A.cash += T.get.cash - T.give.cash; B.cash += T.give.cash - T.get.cash;
  T.give.props.forEach(k => { S.own[k] = T.to; }); T.get.props.forEach(k => { S.own[k] = T.from; });
  for (let j = 0; j < T.give.jc; j++) B.jc.push(A.jc.shift()); for (let j = 0; j < T.get.jc; j++) A.jc.push(B.jc.shift());
  const d = (x) => [...x.props.map(k => BD_CELLS[k].name), x.cash ? bdFmt(x.cash) : '', x.jc ? `탈출권 ${x.jc}` : ''].filter(Boolean).join(' + ') || '없음';
  bdLog(S, `거래 성사: ${S.names[T.from]}(${d(T.give)}) ↔ ${S.names[T.to]}(${d(T.get)})`, 'trade');
  S.card = { em: '1f91d', kind: 'good', title: '거래 성사', body: `${S.names[T.from]}: ${d(T.give)}<br>↔ ${S.names[T.to]}: ${d(T.get)}` };
  [...T.give.props, ...T.get.props].forEach(k => { const c = BD_CELLS[k]; if (c.t === 'prop' && bdMono(S, c.g, S.own[k])) fx.push({ t: 'fx', k: 'mid', x: `${BD_G[c.g].n} 독점!`, e: '1f451' }); });
  bdRecvMort(S, T.from, T.get.props, S.human[T.from] ? (T.lift || []) : 'ai', fx);
  bdRecvMort(S, T.to, T.give.props, S.human[T.to] && T.lift2 !== 'ai' ? (T.lift2 || []) : 'ai', fx);
}

/* ---------- AI ---------- */
/** 앞으로 2~12칸 안의 남의 칸 통행료 (기대값 · 최악) → 남겨 둘 현금 */
function bdDanger(S, i, from) {
  let worst = 0, exp = 0;
  for (let s = 2; s <= 12; s++) { const k = (from + s) % 40, o = S.own[k]; if (o >= 0 && !bdMate(S, o, i) && !S.mort[k]) { const r = bdRentOf(S, k, s); worst = Math.max(worst, r); exp += r * (6 - Math.abs(7 - s)) / 36; } }
  return { worst, exp };
}
function bdReserve(S, i, lv) {
  const dz = bdDanger(S, i, S.p[i].pos);
  const late = S.round > S.maxR * .55; // 판 후반엔 비싼 집이 많아서 더 남김
  return lv === 0 ? 50 : Math.round(Math.max(lv >= 2 ? 80 : 120, dz.exp * 1.1 + dz.worst * (lv >= 2 ? .35 : .25)) * (late ? 1.15 : 1));
}
/** i에게 땅 k가 얼마나 값진가 (묶음 완성 · 막기 포함) */
function bdValueFor(S, i, k, extraOwned) {
  const c = BD_CELLS[k], own = j => extraOwned && extraOwned.includes(j) ? i : S.own[j];
  if (c.t === 'rail') { const n = BD_RAILS.filter(j => j !== k && own(j) === i).length; return c.p * (1 + n * .45); }
  if (c.t === 'util') return c.p * (BD_UTILS.some(j => j !== k && own(j) === i) ? 1.25 : .9);
  const G = BD_GK[c.g], mine = G.filter(j => j !== k && own(j) === i).length, others = G.filter(j => j !== k && own(j) >= 0 && own(j) !== i);
  let v = c.p;
  if (mine === G.length - 1) v *= 3.2; // 묶음 완성
  else if (mine > 0 && !others.length) v *= 1.5;
  if (others.length === G.length - 1 && new Set(others.map(own)).size === 1) v *= 1.9; // 남의 독점 막기
  v *= [1, 1, 1.05, 1.15, 1.25, 1.2, 1.05, 1.1][c.g];
  return v;
}
function bdAi(S, i, pr, lv) {
  const p = S.p[i], reserve = bdReserve(S, i, lv);
  if (pr.type === 'mrecv') return { t: 'mrecv', lift: S.mrecv.ks.filter(k => p.cash - bdUnmortV(k) >= reserve * 1.3) };
  if (pr.type === 'trade') {
    const T = S.trade; const gain = bdTradeGain(S, i, T, true);
    return { t: gain > (lv >= 2 ? 15 : 0) ? 'accept' : 'reject' };
  }
  if (pr.type === 'auction') {
    const A = S.auc;
    let base;
    if (A.kind && A.kind !== 'prop') { const sp = bdBuildSpots(S, i, A.kind === 'hotel').sort((x, y) => BD_CELLS[y].p - BD_CELLS[x].p)[0]; base = sp == null ? 0 : bdHouseC(sp) * (A.kind === 'hotel' ? 1.5 : S.bld[sp] === 2 ? 2.4 : 1.7); }
    else base = bdValueFor(S, i, A.k);
    const val = base * (lv === 0 ? .7 + RNG.float() * .6 : lv >= 2 ? .92 : .8);
    const cap = Math.min(val, p.cash - (lv >= 2 ? reserve * .5 : reserve * .8));
    const step = A.bid < 100 ? 10 : A.bid < 300 ? 20 : 50, nv = Math.max(10, A.bid + step);
    if (A.by === i) return null;
    if (nv <= cap) return { t: 'bid', v: nv };
    return { t: 'pass' };
  }
  if (pr.type === 'debt') {
    const D = S.debts[0];
    if (p.cash >= D.amt) return { t: 'pay' };
    if (bdRaisable(S, i) < D.amt) return { t: 'bankrupt' };
    return bdAiRaise(S, i);
  }
  if (pr.type === 'buy') {
    const k = p.pos, c = BD_CELLS[k], v = bdValueFor(S, i, k);
    if (p.cash >= c.p) {
      const left = p.cash - c.p, want = lv === 0 ? left >= 40 && RNG.chance(.8) : left >= reserve * (v > c.p * 1.4 ? .35 : .8) || S.round <= 3 && left >= 60;
      if (want) return { t: 'buy' };
    } else if (lv >= 1 && v > c.p * 2.5 && bdRaisable(S, i) - c.p > reserve) { const r = bdAiRaise(S, i, true); if (r) return r; }
    return { t: 'auction' };
  }
  // 내 차례: 관리 몇 가지 → 굴리기/끝내기
  if (pr.type === 'pre' || pr.type === 'post') {
    if (S.mg < 14) {
      const m = bdAiManage(S, i, lv, reserve, pr.type);
      if (m && (m.t !== 'offer' || bdCheckOffer(S, i, m))) return m;
    }
    if (pr.type === 'post') return { t: 'end' };
    if (p.jail) {
      const late = S.round > S.maxR * .4 || BD_CELLS.filter((c, k) => S.own[k] >= 0 && S.own[k] !== i && c.t === 'prop' && S.bld[k] > 0).length > 3;
      if (!late || lv === 0) { if (p.jc.length) return { t: 'jcard' }; if (p.cash >= BD_FINE + reserve * .5) return { t: 'bail' }; }
    }
    return { t: 'roll' };
  }
  return null;
}
/** 빚 갚을 돈 마련: 독점 아닌 땅 저당 → 건물 팔기(싼 묶음부터) → 나머지 저당 */
function bdAiRaise(S, i, soft) {
  const mine = BD_CELLS.map((_, k) => k).filter(k => S.own[k] === i);
  const m1 = mine.filter(k => bdCanMort(S, i, k) && !(BD_CELLS[k].t === 'prop' && bdMono(S, BD_CELLS[k].g, i))).sort((a, b) => bdValueFor(S, i, a) - bdValueFor(S, i, b));
  if (m1.length) return { t: 'mort', k: m1[0] };
  if (soft) return null;
  const s = mine.filter(k => bdCanSell(S, i, k)).sort((a, b) => bdHouseC(a) - bdHouseC(b) || S.bld[b] - S.bld[a]);
  if (s.length) return { t: 'sell', k: s[0] };
  const m2 = mine.filter(k => bdCanMort(S, i, k)).sort((a, b) => BD_CELLS[a].p - BD_CELLS[b].p);
  if (m2.length) return { t: 'mort', k: m2[0] };
  return null;
}
function bdAiManage(S, i, lv, reserve, phase) {
  const p = S.p[i];
  // 1) 독점 묶음에 집 짓기 (3채까지 우선, 비싼 묶음 먼저)
  if (lv >= 1 || RNG.chance(.6)) {
    const can = BD_CELLS.map((_, k) => k).filter(k => bdCanBuild(S, i, k) && p.cash - bdHouseC(k) >= reserve && !(S._shortTried === S.rollN && bdShortage(S, S.bld[k] === 4)));
    if (can.length) { can.sort((a, b) => (Math.min(S.bld[a], 3) - Math.min(S.bld[b], 3)) || (BD_CELLS[b].g - BD_CELLS[a].g)); return { t: 'build', k: can[0] }; }
  }
  // 2) 돈이 넉넉하면 저당 풀기 (독점 묶음 먼저)
  const um = BD_CELLS.map((_, k) => k).filter(k => S.own[k] === i && S.mort[k] && p.cash - bdUnmortV(k) >= reserve * 1.6);
  if (um.length) { um.sort((a, b) => (BD_CELLS[b].t === 'prop' && bdMono(S, BD_CELLS[b].g, i)) - (BD_CELLS[a].t === 'prop' && bdMono(S, BD_CELLS[a].g, i))); return { t: 'unmort', k: um[0] }; }
  // 3) 집 지을 돈이 모자라면 독점이 아닌 땅을 저당 잡아서라도 짓기 (어려움)
  if (lv >= 2) {
    const want = BD_CELLS.map((_, k) => k).find(k => { const c = BD_CELLS[k]; return c.t === 'prop' && bdMono(S, c.g, i) && S.bld[k] < 3 && !BD_GK[c.g].some(j => S.mort[j]) && p.cash < bdHouseC(k) + reserve; });
    if (want != null) { const m = BD_CELLS.map((_, k) => k).filter(k => bdCanMort(S, i, k) && !(BD_CELLS[k].t === 'prop' && bdMono(S, BD_CELLS[k].g, i)) && bdValueFor(S, i, k) < BD_CELLS[k].p * 1.3); if (m.length) return { t: 'mort', k: m[0] }; }
  }
  // 4) 거래 제안 (한 차례 한 번)
  if (lv >= 1 && phase === 'pre' && S._aiOffered !== S.rollN) { S._aiOffered = S.rollN; const o = bdAiOffer(S, i, lv); if (o) return o; }
  return null;
}
/** 거래 손익 (who 쪽에서): 받는 것 가치 - 주는 것 가치 */
function bdTradeGain(S, who, T, asTarget) {
  const mineGive = asTarget ? T.get : T.give, mineGet = asTarget ? T.give : T.get, other = asTarget ? T.from : T.to;
  let g = mineGet.cash - mineGive.cash + (mineGet.jc - mineGive.jc) * 40;
  const after = mineGet.props;
  mineGet.props.forEach(k => { g += bdValueFor(S, who, k, after); });
  mineGive.props.forEach(k => { g -= bdValueFor(S, who, k); });
  // 상대가 받아서 독점이 생기면 위험
  mineGive.props.forEach(k => { const c = BD_CELLS[k]; if (c.t === 'prop') { const G = BD_GK[c.g]; if (G.every(j => j === k || S.own[j] === other || mineGive.props.includes(j))) g -= c.p * 1.2; } });
  return g;
}
function bdAiOffer(S, i, lv) {
  const p = S.p[i];
  for (let g = BD_G.length - 1; g >= 0; g--) {
    const G = BD_GK[g], mine = G.filter(k => S.own[k] === i), miss = G.filter(k => S.own[k] !== i);
    if (!mine.length || miss.length !== 1 || bdGroupBuilt(S, g)) continue;
    const k = miss[0], o = S.own[k]; if (o < 0 || o === i || S.p[o].out || bdMate(S, i, o) || !bdTradable(S, o, k)) continue;
    const key = `${i}>${o}:${k}`; if (S.cool[key] != null && S.round - S.cool[key] < 4) continue;
    // 상대가 원할 만한 내 땅이 있으면 맞바꾸기, 아니면 현금
    const swap = BD_CELLS.map((_, j) => j).filter(j => bdTradable(S, i, j) && !(BD_CELLS[j].t === 'prop' && BD_CELLS[j].g === g)).map(j => ({ j, v: bdValueFor(S, o, j, [j]) })).sort((a, b) => b.v - a.v)[0];
    const need = bdValueFor(S, o, k) + BD_CELLS[k].p * 1.2 + 20, worth = bdValueFor(S, i, k) * (lv >= 2 ? 1.2 : 1.05);
    let give = { cash: 0, props: [], jc: 0 };
    if (swap && swap.v >= BD_CELLS[k].p * 1.6) give.props = [swap.j];
    else { const c = Math.ceil(need * 1.05 / 10) * 10; if (c > worth || c > p.cash - bdReserve(S, i, lv) * .6) continue; give.cash = c; }
    S.cool[key] = S.round;
    const off = { t: 'offer', to: o, give, get: { cash: 0, props: [k], jc: 0 }, lift: [] };
    if (!bdCheckOffer(S, i, off)) continue; // 저당 이자까지 낼 수 있는 제안만
    return off;
  }
  return null;
}

/* ---------- 화면 ---------- */
const BD_COL = ['#ef476f', '#118ab2', '#06d6a0', '#ffb703'];
const bdCol = (V, i) => (V.team ? BD_TCOL : BD_COL)[i];
let bdWalkSeen = { id: null, t0: 0, n: 0, step: 150 }, bdFxShown = null, bdRaf = 0, BD_GEO = null;
const bdStepMs = n => TURBO ? 1 : Math.max(55, Math.min(150, 2600 / Math.max(1, n)));
function bdBusyMs(S) {
  if (TURBO) return 0;
  const dice = typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0, w = S.walk;
  if (!w || !w.path.length) return dice;
  if (bdWalkSeen.id !== w.id) return dice + w.path.length * bdStepMs(w.path.length) + 250;
  return Math.max(dice, bdWalkSeen.t0 + bdWalkSeen.n * bdWalkSeen.step - performance.now() + 120);
}
function bdBusy(V) {
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  if (D3 && V.roll && D3.pending(V.roll)) return true;
  const w = V.walk; if (!w || !w.path.length || TURBO) return false;
  return bdWalkSeen.id !== w.id || performance.now() < bdWalkSeen.t0 + bdWalkSeen.n * bdWalkSeen.step;
}
/** 칸 → 격자 위치 (11×11, 0 = 오른쪽 아래 출발, 시계 반대로… 아래줄 → 왼쪽 → 위 → 오른쪽) */
function bdXY(k) {
  if (k <= 10) return { c: 11 - k, r: 11, side: 'b' };
  if (k <= 20) return { c: 1, r: 11 - (k - 10), side: 'l' };
  if (k <= 30) return { c: 1 + (k - 20), r: 1, side: 't' };
  return { c: 11, r: 1 + (k - 30), side: 'r' };
}
function bdHouses(n) { return n === 5 ? '<i class="mb-hotel"></i>' : Array.from({ length: n }, () => '<i class="mb-house"></i>').join(''); }
function bdCellHTML(V, k, o) {
  const c = BD_CELLS[k], xy = bdXY(k), own = V.own[k], corner = k % 10 === 0;
  const st = `grid-column:${xy.c};grid-row:${xy.r};${own >= 0 ? `--oc:${bdCol(V, own)};` : ''}${c.t === 'prop' ? `--gc:${BD_G[c.g].c};` : ''}`;
  const band = c.t === 'prop' ? `<i class="mb-band">${bdHouses(V.bld[k])}</i>` : '';
  const ic = c.em ? img(c.em, 'mb-em') : '';
  const price = BD_BUYABLE(k) ? `<small class="mb-pr${own >= 0 ? ' rent' : ''}">${own >= 0 ? V.rentL[k] : bdFmt(c.p)}</small>` : c.t === 'tax' ? `<small class="mb-pr">${bdFmt(c.v)}</small>` : '';
  const cls = `mb-cell s-${xy.side} t-${c.t}${corner ? ' corner' : ''}${own >= 0 ? ' owned' : ''}${V.mort[k] ? ' mort' : ''}${o.hl && o.hl.has(k) ? ' hl' : ''}${o.here === k ? ' here' : ''}`;
  return `<div class="${cls}" data-c="${k}" style="${st}" data-ui="cell:${k}">${band}<span class="mb-in">${ic}<b>${c.short}</b>${price}</span>${own >= 0 ? '<i class="mb-own"></i>' : ''}${V.mort[k] ? '<i class="mb-mt">저당</i>' : ''}</div>`;
}
/** 땅 문서(권리증) 카드 */
function bdDeedHTML(V, k, cls = '') {
  const c = BD_CELLS[k], own = V.own[k];
  const head = c.t === 'prop' ? `<div class="mb-dh" style="background:${BD_G[c.g].c}"><small>${BD_G[c.g].n} 묶음</small><b>${c.name}</b></div>` : `<div class="mb-dh plain">${img(c.em, 'ic')}<b>${c.name}</b></div>`;
  let body = '';
  if (c.t === 'prop') body = `<table>${['땅만', '집 1채', '집 2채', '집 3채', '집 4채', '호텔'].map((l, j) => `<tr${own >= 0 && V.bld[k] === j ? ' class="on"' : ''}><td>${l}</td><td>${bdFmt(c.r[j])}</td></tr>`).join('')}</table><p>묶음을 다 모으면 빈 땅 통행료 2배<br>집 한 채 ${bdFmt(BD_G[c.g].h)} · 호텔 = 집 ${V.hotelAt || 4}채 + ${bdFmt(BD_G[c.g].h)}</p>`;
  else if (c.t === 'rail') body = `<table>${[1, 2, 3, 4].map(n => `<tr><td>교통 ${n}곳</td><td>${bdFmt(25 * Math.pow(2, n - 1))}</td></tr>`).join('')}</table>`;
  else body = '<table><tr><td>1곳</td><td>주사위 눈 × 4</td></tr><tr><td>2곳</td><td>주사위 눈 × 10</td></tr></table>';
  const foot = `<div class="mb-df"><span>값 ${bdFmt(c.p)}</span><span>저당 ${bdFmt(c.p / 2)}</span></div>`;
  const ow = own >= 0 ? `<div class="mb-dow" style="--oc:${bdCol(V, own)}">${esc(V.P[own].name)}${V.mort[k] ? ' · 저당 중' : ''}</div>` : '';
  return `<div class="mb-deed ${cls}">${head}${ow}${body}${foot}</div>`;
}
function bdRender(V, ui) {
  const busy = bdBusy(V), me = V.me, pr = busy ? null : V.prompt, L = ui.local;
  const rec = V.dxm && !busy ? V.dxm.rec : null;
  const G = BD_GEO || { bs: Math.min(innerWidth, innerHeight - 140), land: innerWidth > innerHeight };
  const hl = new Set(); if (L.mbPick) BD_CELLS.forEach((c, k) => { if (V.own[k] === me) hl.add(k); });
  const here = V.p[V.turn] ? V.p[V.turn].pos : -1;
  const cells = BD_CELLS.map((_, k) => bdCellHTML(V, k, { hl, here: pr && pr.type === 'buy' ? here : -1 })).join('');
  const toks = V.p.map((p, i) => p.out ? '' : `<i class="bd-tok mb-tok${p.jail ? ' jailed' : ''}" data-pl="${i}" data-keep="tok${i}" data-keep-style style="--pc:${bdCol(V, i)}">${img(V.P[i].av)}</i>`).join('');
  // 가운데: 제목 · 주사위 · 이번 일 카드 · 카드 더미
  const cd = V.card;
  let evc = '';
  if (cd && !busy) {
    if (cd.k != null) evc = `<div class="mb-ev k-${cd.kind}">${bdDeedHTML(V, cd.k, 'mini')}<div class="mb-evt">${cd.pre ? `<em>${cd.pre}</em>` : ''}<b>${cd.title}</b><span>${cd.body}</span></div></div>`;
    else evc = `<div class="mb-ev k-${cd.kind}"><div class="mb-card ${cd.kind}">${cd.pre ? `<em>${cd.pre}</em>` : ''}${cd.em ? img(cd.em) : ''}<b>${cd.title}</b><span>${cd.body}</span></div></div>`;
  }
  if (evc) evc = evc.replace('<div class="mb-ev', `<div data-keep="ev${keyHash(evc)}" class="mb-ev`);
  const center = `<div class="mb-center"><div class="mb-title">${img('1f310', 'ic')} 세계 일주 <small>${V.mode === 'short' ? '짧은 게임 · ' : V.mode === 'time' ? `남은 시간 ${Math.max(0, Math.ceil((V.endAt - Date.now()) / 60000))}분 · ` : ''}${V.round}바퀴째</small></div>
    <div class="mb-deck ch">${img('2753')}<small>찬스</small></div><div class="mb-deck cc">${img('1f4e6')}<small>공동기금</small></div>
    ${G.land ? '' : '<div class="mb-tray" id="bd-host" data-keep="bd-host"></div>'}${evc}</div>`;
  const board = `<div class="mb-board" style="--bs:${G.bs.toFixed(1)}px">${cells}${center}<div class="bd-toks">${toks}</div></div>`;
  // 사람 목록 + 기록
  const pl = V.p.map((p, i) => {
    const props = BD_CELLS.map((c, k) => V.own[k] === i ? k : -1).filter(k => k >= 0);
    const chips = props.map(k => { const c = BD_CELLS[k]; return `<i class="mb-chip${V.mort[k] ? ' m' : ''}" style="background:${c.t === 'prop' ? BD_G[c.g].c : c.t === 'rail' ? '#333' : '#8a8f99'}"></i>`; }).join('');
    const nm = `${V.team ? `<em class="bd-tm t${i % 2}">${i % 2 ? '홍' : '청'}</em>` : ''}${esc(V.P[i].name)}${i === me && V.P.filter(x => x.kind === 'local').length === 1 ? ' (나)' : ''}`;
    const extra = `${p.jail ? ` ${img('1f3dd', 'ic')}${p.jtry}/3` : ''}${p.jc ? ` ${img('1f3ab', 'ic')}${p.jc}` : ''}`;
    if (G.land) return `<div class="mb-pl row${i === V.turn && !V.over ? ' cur' : ''}${p.out ? ' out' : ''}" data-seat="${i}" data-ui="pl:${i}"><i class="pc" style="background:${bdCol(V, i)}">${img(V.P[i].av)}</i><b class="nm">${nm}</b><span class="chips">${chips}</span>${extra ? `<small>${extra}</small>` : ''}<span class="cash">${p.out ? '파산' : bdFmt(p.cash)}</span></div>`;
    return `<div class="mb-pl${i === V.turn && !V.over ? ' cur' : ''}${p.out ? ' out' : ''}" data-seat="${i}" data-ui="pl:${i}"><i class="pc" style="background:${bdCol(V, i)}">${img(V.P[i].av)}</i><div class="pi"><b>${nm}</b><span class="cash">${p.out ? '파산' : bdFmt(p.cash)}</span><small>${p.out ? '' : `총 ${bdFmt(V.worth[i])}`}${extra}</small><span class="chips">${chips}</span></div></div>`;
  }).join('');
  const log = V.log.slice(G.land ? -4 : -7).map(l => `<li class="${l.c}">${esc(l.x)}</li>`).join('');
  const side = `<div class="mb-side">${G.land ? '<div class="mb-tray side" id="bd-host" data-keep="bd-host"></div>' : ''}<div class="mb-pls">${pl}</div>${V.team ? `<div class="mb-team"><em class="bd-tm t0">청</em> ${bdFmt(V.teamW[0])} · <em class="bd-tm t1">홍</em> ${bdFmt(V.teamW[1])}</div>` : ''}<ul class="mb-log" data-ui="log">${log}</ul></div>`;
  // 겹쳐 뜨는 창: 내 땅 관리 · 거래 · 빚 · 받은 거래
  let over = '';
  const myPr = !!pr;
  const canManage = myPr && ['pre', 'post', 'buy', 'debt'].includes(pr.type);
  const sideOK = !myPr && !V.over && V.p[me] && !V.p[me].out && !['auction', 'trade', 'mrecv'].includes(V.phase); // 남의 차례에도 관리 가능
  if (myPr && pr.type === 'debt') over = bdDebtHTML(V, ui);
  else if (myPr && pr.type === 'trade') over = bdTradeInHTML(V);
  else if (myPr && pr.type === 'mrecv') over = bdMrecvHTML(V, ui);
  else if (V.phase === 'auction' && V.auc && !busy) over = bdAuctionHTML(V);
  else if (L.mbMg && (canManage || sideOK)) over = bdManageHTML(V, ui, canManage ? pr.type : 'side');
  else if (L.mbTr && ((myPr && ['pre', 'post', 'buy', 'debt'].includes(pr.type)) || sideOK)) over = bdTradeHTML(V, ui);
  const table = `<div class="mb${G.land ? ' land' : ''}">${board}${side}${over}</div>`;
  // 아래 버튼
  let bar = '';
  const myClaims = V.over || busy || !V.claims ? [] : V.claims.filter(c => c.to === me && !V.p[c.from].out);
  const claimB = myClaims.map(c => btn(`${img('1f4b0', 'ic')} 통행료 받기 ${bdFmt(c.amt)}`, { t: 'claim', id: c.id }, 'green mb-claim', { big: true, sub: `${esc(V.P[c.from].name)} · ${BD_CELLS[c.k].name} — 다음 사람이 굴리기 전에!` })).join('');
  if (V.over) bar = '';
  else if (!myPr) {
    bar = claimB + `<div class="hint-line">${busy ? '이동 중…' : V.phase === 'auction' ? '경매 중 · 내가 가장 높게 불렀어요' : waitMsg(V) || '…'}<br><small>남의 차례에도 집 짓기·저당·거래를 할 수 있어요</small></div>`;
    if (sideOK) bar += btn(`${img('1f3d9', 'ic')} 내 땅`, null, 'white', { ui: 'mg' }) + btn(`${img('1f91d', 'ic')} 거래`, null, 'white', { ui: 'tr' });
  }
  else {
    const p = V.p[me], k = p.pos, c = BD_CELLS[k];
    const mgB = btn(`${img('1f3d9', 'ic')} 내 땅`, null, 'white', { ui: 'mg' }), trB = btn(`${img('1f91d', 'ic')} 거래`, null, 'white', { ui: 'tr' });
    bar += claimB;
    if (pr.type === 'pre') {
      const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
      if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
      if (p.jail) {
        bar += `<div class="hint-line">${img('1f3dd', 'ic')} <b>무인도</b> (${p.jtry + 1}/3번째)<br><small>컵을 던져 <b>더블</b>이면 탈출 · 세 번째도 실패하면 ${bdFmt(BD_FINE)} 내고 나가요</small></div>`;
        bar += btn(`탈출비 ${bdFmt(BD_FINE)}`, { t: 'bail' }, 'yellow half', { disabled: p.cash < BD_FINE, sub: '내고 바로 던지기' });
        if (p.jc) bar += btn(`${img('1f3ab', 'ic')} 탈출권`, { t: 'jcard' }, 'green half');
        bar += btn(`${img('1f3b2', 'ic')} 더블 도전`, null, 'pink half', { ui: 'throw', sub: '컵을 던져도 돼요' });
      } else bar += `<div class="hint-line">컵을 <b>잡고 흔들다가 휙</b> 던지거나 버튼을 눌러요${V.again ? '<br><b>더블!</b> 한 번 더' : ''}<br><small>나온 눈은 주사위가 실제로 굴러 멈춘 대로예요</small></div>` + btn(`${img('1f3b2', 'ic')} 굴리기`, null, 'pink', { big: true, ui: 'throw' });
      bar += mgB + trB;
    } else if (pr.type === 'mrecv') {
      bar += `<div class="hint-line">받은 <b>저당 땅</b>을 어떻게 할지 고르세요</div>` + btn('정하기', { t: 'mrecv', lift: (L.mbLift || []).filter(k => V.mrecv.ks.includes(k)) }, 'yellow', { big: true });
    } else if (pr.type === 'buy') {
      if (rec) bar += dxmBox(V.dxm, rec.t === 'buy' ? `<b>${c.name}</b>을(를) 사는 게 좋아요` : '이번엔 <b>경매</b>로 넘기는 게 좋아요');
      bar += `<div class="hint-line"><b>${c.name}</b> ${bdFmt(c.p)}${p.cash < c.p ? `<br><small>현금 ${bdFmt(p.cash)} · 모자라면 <b>내 땅</b>에서 저당을 잡아 마련해요</small>` : ''}</div>`;
      bar += btn(`${img('1f3f7', 'ic')} 사기`, { t: 'buy' }, 'yellow' + (rec && rec.t === 'buy' ? ' hint' : ''), { big: true, disabled: p.cash < c.p, sub: `남는 돈 ${bdFmt(p.cash - c.p)}` });
      bar += btn('경매에 부치기', { t: 'auction' }, 'white' + (rec && rec.t === 'auction' ? ' hint' : ''), { sub: '안 사면 모두 입찰' }) + mgB + trB;
    } else if (pr.type === 'post') {
      bar += btn(V.again && !p.jail ? '한 번 더 굴리기' : '차례 끝내기', { t: 'end' }, V.again && !p.jail ? 'pink' : 'yellow', { big: true, sub: V.again && !p.jail ? '더블!' : '' });
      bar += mgB + trB;
    } else if (pr.type === 'debt') {
      const D = V.debt, can = p.cash >= D.amt;
      bar += `<div class="hint-line"><b>${esc(D.why)}</b> ${bdFmt(D.amt)}<br><small>현금 ${bdFmt(p.cash)}${can ? '' : ` · <b>${bdFmt(D.amt - p.cash)}</b> 더 필요`}</small></div>`;
      bar += btn('갚기', { t: 'pay' }, 'yellow', { big: true, disabled: !can });
      if (V.raise[me] < D.amt) bar += btn('파산 선언', { t: 'bankrupt' }, 'red', { sub: '재산을 다 팔아도 모자라요' });
      bar += btn(`${img('1f91d', 'ic')} 거래로 돈 마련`, null, 'white', { ui: 'tr' });
    } else if (pr.type === 'auction') {
      const A = V.auc, mk = v => btn(`${bdFmt(v)}`, { t: 'bid', v }, 'yellow half', { disabled: v > p.cash, sub: A.bid ? `+${bdFmt(v - A.bid)}` : '시작가' });
      if (rec) bar += dxmBox(V.dxm, rec.t === 'bid' ? `<b>${bdFmt(rec.v)}</b>까지 불러도 좋아요` : '<b>포기</b>가 좋아요');
      bar += `<div class="hint-line">지금 ${A.by >= 0 ? `<b>${esc(V.P[A.by].name)}</b> ${bdFmt(A.bid)}` : '아직 아무도 안 불렀어요'}<br><small>순서 없이 아무 때나 · ${BD_AUC_MS / 1000}초 동안 아무도 안 부르면 끝</small></div>`;
      bar += (A.bid ? mk(A.bid + 1) + mk(A.bid + 10) : mk(10) + mk(20)) + mk(Math.max(10, A.bid + 50)) + mk(Math.max(10, A.bid + 100)) + btn('포기', { t: 'pass' }, 'white');
    } else if (pr.type === 'trade') {
      const g = rec ? rec.t : null;
      if (rec) bar += dxmBox(V.dxm, g === 'accept' ? '<b>받아들이는</b> 게 좋아요' : '<b>거절</b>이 좋아요');
      const mk2 = V.trade.give.props.filter(k => V.mort[k]);
      bar += btn('수락', { t: 'accept' }, 'yellow' + (g === 'accept' ? ' hint' : ''), { big: true, sub: mk2.length ? `저당 땅 이자 ${bdFmt(mk2.reduce((t, k) => t + bdMortInt(k), 0))}` : '' });
      if (mk2.length) bar += btn('수락 + 저당 풀기', { t: 'accept', lift: mk2 }, 'green', { disabled: V.p[me].cash + V.trade.give.cash - V.trade.get.cash < mk2.reduce((t, k) => t + bdUnmortV(k), 0), sub: `-${bdFmt(mk2.reduce((t, k) => t + bdUnmortV(k), 0))}` });
      bar += btn('거절', { t: 'reject' }, 'white' + (g === 'reject' ? ' hint' : ''), { big: true });
    }
  }
  return { table, bar };
}
/** 내 땅 목록 (관리 · 빚 갚기 공용) */
function bdMyList(V, me, mode) {
  const ks = BD_CELLS.map((_, k) => k).filter(k => V.own[k] === me);
  if (!ks.length) return '<p class="mb-empty">가진 땅이 없어요</p>';
  const byG = {}; ks.forEach(k => { const c = BD_CELLS[k], key = c.t === 'prop' ? 'g' + c.g : c.t; (byG[key] = byG[key] || []).push(k); });
  const order = [...BD_G.map((_, g) => 'g' + g), 'rail', 'util'].filter(x => byG[x]);
  const S = { own: V.own, bld: V.bld, mort: V.mort, bankH: V.bankH, bankHt: V.bankHt, mode: V.mode, p: V.p.map(p => ({ cash: p.cash })) };
  return order.map(key => {
    const g = key[0] === 'g' ? +key.slice(1) : -1, full = g >= 0 && bdMono(S, g, me);
    const rows = byG[key].map(k => {
      const c = BD_CELLS[k], b = [];
      if (mode !== 'debt' && bdCanBuild(S, me, k)) {
        const sh = bdShortage(Object.assign({ n: V.n, turn: V.turn }, S, { p: V.p.map(p => ({ cash: p.cash, out: p.out })) }), V.bld[k] === V.hotelAt);
        b.push(btn(V.bld[k] === V.hotelAt ? '호텔' : '집+', { t: 'build', k }, 'green sm', { sub: sh ? '부족 → 경매' : `-${bdFmt(bdHouseC(k))}` }));
      }
      if (bdCanSell(S, me, k)) b.push(btn(V.bld[k] === 5 ? '호텔 팔기' : '집 팔기', { t: 'sell', k }, 'orange sm', { sub: `+${bdFmt(bdHouseC(k) / 2)}` }));
      if (bdCanMort(S, me, k)) b.push(btn('저당', { t: 'mort', k }, 'purple sm', { sub: `+${bdFmt(bdMortV(k))}` }));
      if (mode !== 'debt' && V.mort[k]) b.push(btn('저당 풀기', { t: 'unmort', k }, 'blue sm', { disabled: V.p[me].cash < bdUnmortV(k), sub: `-${bdFmt(bdUnmortV(k))}` }));
      const st = V.mort[k] ? '<em class="m">저당 중</em>' : c.t === 'prop' ? (V.bld[k] ? `<em>${V.bld[k] === 5 ? '호텔' : `집 ${V.bld[k]}`}</em>` : '') : '';
      const why = mode !== 'debt' && c.t === 'prop' && !full && !V.mort[k] ? '<small>묶음을 다 모아야 집을 지어요</small>' : '';
      return `<div class="mb-row"><span class="nm" data-ui="cell:${k}"><i style="background:${c.t === 'prop' ? BD_G[c.g].c : '#666'}"></i>${c.name} ${st}<small>통행료 ${V.rentL[k] || '-'}</small>${why}</span><span class="bt">${b.join('')}</span></div>`;
    }).join('');
    return `<div class="mb-grp${full ? ' full' : ''}"><div class="gh">${g >= 0 ? `<i style="background:${BD_G[g].c}"></i>${BD_G[g].n} ${full ? '<b>독점</b>' : `${byG[key].length}/${BD_GK[g].length}`}` : key === 'rail' ? '교통' : '공공시설'}</div>${rows}</div>`;
  }).join('');
}
function bdManageHTML(V, ui, phase) {
  return `<div data-keep="over" class="mb-over"><div class="mb-pan"><div class="mb-ph"><b>${img('1f3d9', 'ic')} 내 땅 관리</b><span>현금 <b>${bdFmt(V.p[V.me].cash)}</b> · 남은 집 ${V.bankH} · 호텔 ${V.bankHt}</span><button class="ibtn" data-ui="mg">✕</button></div>
    <p class="mb-tip">${phase === 'side' ? '<b>남의 차례</b>에도 집을 짓고 팔고 저당을 잡을 수 있어요. ' : ''}집은 <b>같은 색 묶음을 다 모으면</b> 지을 수 있어요. 한 묶음 안에서는 <b>고르게</b>(한 채씩 번갈아) 지어요. 저당을 잡으면 땅값 절반을 받고, 그 땅 통행료는 못 받아요.</p>
    <div class="mb-list" data-scroll="mbl">${bdMyList(V, V.me, phase)}</div></div></div>`;
}
function bdDebtHTML(V, ui) {
  const D = V.debt, p = V.p[V.me], short = Math.max(0, D.amt - p.cash), can = V.raise[V.me] >= D.amt;
  return `<div data-keep="over" class="mb-over debt"><div class="mb-pan"><div class="mb-ph"><b>${img('26a0-fe0f', 'ic')} 돈이 모자라요</b></div>
    <div class="mb-dbt"><div><small>내야 할 돈</small><b>${bdFmt(D.amt)}</b><span>${esc(D.why)}${Array.isArray(D.to) ? '' : D.to >= 0 ? ` → ${esc(V.P[D.to].name)}` : ' → 은행'}</span></div><div><small>지금 현금</small><b>${bdFmt(p.cash)}</b></div><div class="${short ? 'neg' : 'ok'}"><small>${short ? '모자란 돈' : '갚을 수 있어요'}</small><b>${short ? bdFmt(short) : '✓'}</b></div></div>
    <p class="mb-tip">${can ? '아래에서 <b>팔 건물</b>이나 <b>저당 잡을 땅</b>을 직접 골라 돈을 마련한 뒤 <b>갚기</b>를 누르세요. (건물은 산 값의 절반, 저당은 땅값의 절반을 받아요)' : `건물을 다 팔고 땅을 다 저당 잡아도 <b>${bdFmt(V.raise[V.me])}</b>밖에 안 돼서 갚을 수 없어요. <b>파산 선언</b>을 누르면 ${Array.isArray(D.to) || D.to < 0 ? '땅은 은행으로 돌아가요' : `남은 재산이 ${esc(V.P[D.to].name)}에게 넘어가요`}.`}</p>
    <div class="mb-list" data-scroll="mbl">${bdMyList(V, V.me, 'debt')}</div></div></div>`;
}
function bdMrecvHTML(V, ui) {
  const L = ui.local, M = V.mrecv; L.mbLift = (L.mbLift || []).filter(k => M.ks.includes(k));
  const rows = M.ks.map(k => { const on = L.mbLift.includes(k); return `<div class="mb-row"><span class="nm"><i style="background:${BD_CELLS[k].t === 'prop' ? BD_G[BD_CELLS[k].g].c : '#666'}"></i>${BD_CELLS[k].name} <em class="m">저당 중</em></span><span class="bt"><button class="mb-ti${on ? '' : ' on'}" data-ui="mrl:${k}:0">이자만 -${bdFmt(bdMortInt(k))}</button><button class="mb-ti${on ? ' on' : ''}" data-ui="mrl:${k}:1">바로 풀기 -${bdFmt(bdUnmortV(k))}</button></span></div>`; }).join('');
  const tot = M.ks.reduce((t, k) => t + (L.mbLift.includes(k) ? bdUnmortV(k) : bdMortInt(k)), 0);
  return `<div data-keep="over" class="mb-over"><div class="mb-pan sm"><div class="mb-ph"><b>${img('1f4dc', 'ic')} 저당 잡힌 땅을 받았어요</b><span>현금 ${bdFmt(V.p[V.me].cash)}</span></div>
    <p class="mb-tip">땅마다 <b>바로 풀기</b>(저당값+10%) 또는 <b>이자 10%</b>만 내고 그대로 두기를 골라요. 그대로 뒀다가 나중에 풀면 10%를 또 내요.</p><div class="mb-list" data-scroll="mbl">${rows}</div><p class="mb-tip">모두 <b>${bdFmt(tot)}</b></p></div></div>`;
}
function bdAuctionHTML(V) {
  const A = V.auc;
  const what = A.kind && A.kind !== 'prop' ? `<div class="mb-card bad">${img(A.kind === 'hotel' ? '1f3e8' : '1f3e0')}<b>${A.kind === 'hotel' ? '호텔' : '집'} 1채 경매</b><span>은행에 ${A.left}채만 남아서 원하는 사람끼리 경매해요. 이기면 낙찰가를 내고 내 땅에 바로 지어요</span></div>` : bdDeedHTML(V, A.k);
  const el = Math.max(0, Math.min(BD_AUC_MS, Date.now() - (A.t0 || Date.now())));
  const timer = `<div class="mb-cd"><i style="animation-duration:${BD_AUC_MS}ms;animation-delay:-${el}ms"></i></div>`;
  return `<div data-keep="over" class="mb-over light"><div class="mb-pan sm"><div class="mb-ph"><b>${img('1f3f7', 'ic')} 경매</b><span>현금 ${bdFmt(V.p[V.me].cash)}</span></div>${timer}${what}<p class="mb-tip">지금 최고가 <b>${A.by >= 0 ? `${esc(V.P[A.by].name)} ${bdFmt(A.bid)}` : '없음'}</b>${A.by === V.me ? ' (나)' : ''} · 참가 ${A.q.map(j => esc(V.P[j].name)).join(', ')}</p></div></div>`;
}
function bdTradeInHTML(V) {
  const T = V.trade, d = (x) => [...x.props.map(k => `<span class="tp" data-ui="cell:${k}"><i style="background:${BD_CELLS[k].t === 'prop' ? BD_G[BD_CELLS[k].g].c : '#666'}"></i>${BD_CELLS[k].name}</span>`), x.cash ? `<span class="tp cash">${bdFmt(x.cash)}</span>` : '', x.jc ? `<span class="tp">${img('1f3ab', 'ic')} 탈출권 ${x.jc}</span>` : ''].join('') || '<span class="tp none">없음</span>';
  return `<div data-keep="over" class="mb-over"><div class="mb-pan sm"><div class="mb-ph"><b>${img('1f91d', 'ic')} ${esc(V.P[T.from].name)}의 거래 제안</b></div>
    <div class="mb-tx"><div><small>내가 받는 것</small>${d(T.give)}</div><div class="arr">⇄</div><div><small>내가 주는 것</small>${d(T.get)}</div></div>
    <p class="mb-tip">상대가 이 거래로 <b>묶음을 다 모으면</b> 그 땅들 통행료가 2배가 되고 집을 지을 수 있어요. 잘 생각해서 고르세요.</p></div></div>`;
}
function bdTradeHTML(V, ui) {
  const L = ui.local, me = V.me, T = L.mbTr; const to = T.to; T.lift = T.lift || [];
  const others = V.p.map((p, i) => i).filter(i => i !== me && !V.p[i].out);
  const S = { own: V.own, bld: V.bld, mort: V.mort };
  const tradable = i => BD_CELLS.map((_, k) => k).filter(k => V.own[k] === i && !(BD_CELLS[k].t === 'prop' && BD_GK[BD_CELLS[k].g].some(j => V.bld[j] > 0)));
  const item = (k, side, on) => `<button class="mb-ti${on ? ' on' : ''}" data-ui="tr:${side}:${k}"><i style="background:${BD_CELLS[k].t === 'prop' ? BD_G[BD_CELLS[k].g].c : '#666'}"></i>${BD_CELLS[k].name}${V.mort[k] ? '<em>저당</em>' : ''}<small>${bdFmt(BD_CELLS[k].p)}</small></button>`;
  const cashRow = (side, v, max) => `<div class="mb-tc"><span>현금 <b>${bdFmt(v)}</b></span>${[-100, -10, 10, 100].map(d => `<button class="btn sm white" data-ui="trc:${side}:${d}"${v + d < 0 || v + d > max ? ' disabled' : ''}>${d > 0 ? '+' : ''}${d}</button>`).join('')}</div>`;
  const tabs = others.map(i => `<button class="mb-tab${i === to ? ' on' : ''}" data-ui="trto:${i}">${img(V.P[i].av, 'ic')}${esc(V.P[i].name)}</button>`).join('');
  const body = to == null ? '<p class="mb-tip">거래할 사람을 고르세요</p>' : `<div class="mb-tcols"><div><h4>내가 주는 것</h4><div class="mb-tis">${tradable(me).map(k => item(k, 'g', T.give.includes(k))).join('') || '<p class="mb-empty">줄 수 있는 땅 없음</p>'}</div>${cashRow('g', T.gc, V.p[me].cash)}${V.p[me].jc ? `<button class="mb-ti${T.gj ? ' on' : ''}" data-ui="trj:g">${img('1f3ab', 'ic')} 탈출권</button>` : ''}</div>
    <div><h4>${esc(V.P[to].name)}에게 받는 것</h4><div class="mb-tis">${tradable(to).map(k => item(k, 'r', T.get.includes(k))).join('') || '<p class="mb-empty">받을 수 있는 땅 없음</p>'}</div>${cashRow('r', T.rc, V.p[to].cash)}${V.p[to].jc ? `<button class="mb-ti${T.rj ? ' on' : ''}" data-ui="trj:r">${img('1f3ab', 'ic')} 탈출권</button>` : ''}</div></div>`;
  const ok = to != null && (T.give.length || T.get.length || T.gj || T.rj);
  const mget = T.get.filter(k => V.mort[k]); T.lift = T.lift.filter(k => mget.includes(k));
  const fee = mget.reduce((t, k) => t + (T.lift.includes(k) ? bdUnmortV(k) : bdMortInt(k)), 0);
  const mrow = mget.length ? `<div class="mb-tlift"><small>받는 저당 땅: 바로 <b>풀기</b>(저당값+10%) 또는 <b>이자 10%</b>만 내고 그대로 (나중에 풀면 또 10%)</small>${mget.map(k => `<button class="mb-ti${T.lift.includes(k) ? ' on' : ''}" data-ui="trl:${k}">${BD_CELLS[k].name} ${T.lift.includes(k) ? `바로 풀기 -${bdFmt(bdUnmortV(k))}` : `이자만 -${bdFmt(bdMortInt(k))}`}</button>`).join('')}</div>` : '';
  const act = ok ? { t: 'offer', to, give: { props: T.give, cash: T.gc, jc: T.gj ? 1 : 0 }, get: { props: T.get, cash: T.rc, jc: T.rj ? 1 : 0 }, lift: T.lift } : null;
  return `<div data-keep="over" class="mb-over"><div class="mb-pan"><div class="mb-ph"><b>${img('1f91d', 'ic')} 거래 제안</b><button class="ibtn" data-ui="tr">✕</button></div><div class="mb-tabs">${tabs}</div>${body}
    ${mrow}<div class="mb-tgo">${btn('제안 보내기', act, 'yellow', { disabled: !ok || V.p[me].cash - T.gc + T.rc < fee, sub: fee ? `저당 비용 ${bdFmt(fee)}` : '' })}<small>언제든 누구에게나 제안할 수 있어요 · 건물이 있는 묶음의 땅은 먼저 건물을 팔아야 해요</small></div></div></div>`;
}
function bdPlaceTokens(V) {
  const grid = document.querySelector('#table .mb-board'); if (!grid) return false;
  const gr = grid.getBoundingClientRect(), w = V.walk, now = performance.now();
  let walking = false; const groups = {};
  V.p.forEach((p, i) => {
    if (p.out) return;
    let pos = p.pos;
    if (w && w.seat === i && w.path.length) {
      if (bdWalkSeen.id !== w.id) pos = w.from;
      else { const s = TURBO ? 1e9 : Math.floor((now - bdWalkSeen.t0) / bdWalkSeen.step); if (s < w.path.length) { pos = s < 0 ? w.from : w.path[s]; walking = true; } }
    }
    (groups[pos] = groups[pos] || []).push(i);
  });
  for (const pos in groups) {
    const cell = grid.querySelector(`[data-c="${pos}"]`); if (!cell) continue;
    const r = cell.getBoundingClientRect(), L = groups[pos], jail = +pos === BD_JAIL;
    L.forEach((i, j) => {
      const t = grid.querySelector(`.mb-tok[data-pl="${i}"]`); if (!t) return;
      const sz = Math.min(r.width, r.height) * (L.length > 1 ? .46 : .58);
      let ox = L.length > 1 ? (j % 2 ? .22 : -.22) * r.width : 0, oy = L.length > 2 ? (j < 2 ? -.18 : .18) * r.height : 0;
      if (jail) { const inJ = V.p[i].jail; ox += inJ ? r.width * .14 : -r.width * .2; oy += inJ ? -r.height * .14 : r.height * .2; }
      t.style.width = t.style.height = sz.toFixed(1) + 'px';
      t.style.transform = `translate(${(r.left - gr.left + r.width / 2 + ox - sz / 2).toFixed(1)}px,${(r.top - gr.top + r.height / 2 + oy - sz / 2).toFixed(1)}px)`;
      t.classList.toggle('walk', walking && w.seat === i);
    });
  }
  return walking;
}
function bdAfterRender(V, ui) {
  // 판 크기: 정사각 (가로 화면은 오른쪽에 사람 목록)
  const t = document.getElementById('table');
  if (t) {
    const r = t.getBoundingClientRect(), land = r.width > r.height * 1.05;
    const bs = land ? Math.min(r.height - 16, r.width - Math.min(260, Math.max(170, r.width * .3)) - 22) : Math.min(r.width - 16, r.height - 142);
    if (r.width && (!BD_GEO || Math.abs(BD_GEO.bs - bs) > 1 || BD_GEO.land !== land)) { BD_GEO = { bs: Math.max(200, bs), land }; ui.rerender(); return; }
  }
  const host = document.getElementById('bd-host'), D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
  if (host && D3) {
    D3.attach(host);
    const canRoll = V.prompt && V.prompt.type === 'pre' && !bdBusy(V);
    const dv = { prompt: canRoll ? V.prompt : null, over: V.over, turn: V.turn, round: V.rollN, left: 1, rolled: !!V.roll && (V.rolled || D3.pending(V.roll)), keep: [false, false], dice: V.dice, roll: V.roll };
    D3.sync(dv, ui, { n: 2, noShelf: true, onSettle: () => ui.rerender() });
  }
  const lg = document.querySelector('#table .mb-log'); if (lg) lg.scrollTop = lg.scrollHeight;
  const step = () => {
    bdRaf = 0;
    if (CUR && CUR.ui !== ui) return;
    const dicePending = D3 && V.roll && D3.pending(V.roll), w = V.walk;
    if (w && w.path.length && bdWalkSeen.id !== w.id && !dicePending) bdWalkSeen = { id: w.id, t0: performance.now(), n: w.path.length, step: bdStepMs(w.path.length) };
    const walking = bdPlaceTokens(V);
    if (walking) { const s = Math.floor((performance.now() - bdWalkSeen.t0) / bdWalkSeen.step); if (s !== bdWalkSeen.last) { bdWalkSeen.last = s; Sound.play('click'); } bdRaf = requestAnimationFrame(step); return; }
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
  const L = ui.local, me = V.me;
  const re = () => { Sound.play('click'); ui.rerender(); };
  if (n === 'motion') { Sound.play('click'); Dice3D.askPerm(false); return; }
  if (n === 'throw') { Sound.play('click'); if (!(typeof Dice3D !== 'undefined' && Dice3D.throwNow && Dice3D.throwNow())) ui.send({ t: 'roll' }); return; }
  if (n.startsWith('mrl:')) { const [, k, on] = n.split(':'); L.mbLift = (L.mbLift || []).filter(x => x !== +k); if (on === '1') L.mbLift.push(+k); return re(); }
  if (n === 'mg') { L.mbMg = !L.mbMg; L.mbTr = null; return re(); }
  if (n === 'tr') { L.mbTr = L.mbTr ? null : { to: null, give: [], get: [], gc: 0, rc: 0, gj: false, rj: false }; L.mbMg = false; return re(); }
  if (n.startsWith('trto:')) { L.mbTr = { to: +n.slice(5), give: [], get: [], gc: 0, rc: 0, gj: false, rj: false }; return re(); }
  if (n.startsWith('tr:') && L.mbTr) { const [, s, k] = n.split(':'), arr = s === 'g' ? L.mbTr.give : L.mbTr.get, j = arr.indexOf(+k); if (j >= 0) arr.splice(j, 1); else arr.push(+k); return re(); }
  if (n.startsWith('trc:') && L.mbTr) { const [, s, d] = n.split(':'); if (s === 'g') L.mbTr.gc = Math.max(0, L.mbTr.gc + +d); else L.mbTr.rc = Math.max(0, L.mbTr.rc + +d); return re(); }
  if (n.startsWith('trl:') && L.mbTr) { const k = +n.slice(4); L.mbTr.lift = L.mbTr.lift || []; const j = L.mbTr.lift.indexOf(k); if (j >= 0) L.mbTr.lift.splice(j, 1); else L.mbTr.lift.push(k); return re(); }
  if (n.startsWith('trj:') && L.mbTr) { if (n.endsWith('g')) L.mbTr.gj = !L.mbTr.gj; else L.mbTr.rj = !L.mbTr.rj; return re(); }
  if (n === 'log') {
    Sound.play('click');
    UI.modal({ icon: '1f4dc', title: '기록', html: `<ul class="mb-logall">${V.log.slice().reverse().map(l => `<li class="${l.c}"><small>${l.r}바퀴</small> ${esc(l.x)}</li>`).join('')}</ul>`, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true, cls: 'mb-logm' });
    return;
  }
  if (n.startsWith('pl:')) {
    const i = +n.slice(3), ks = BD_CELLS.map((_, k) => k).filter(k => V.own[k] === i); Sound.play('click');
    UI.modal({ icon: V.P[i].av, title: `${esc(V.P[i].name)}의 재산`, html: `<p>현금 <b>${bdFmt(V.p[i].cash)}</b> · 총자산 <b>${bdFmt(V.worth[i])}</b>${V.p[i].jc ? ` · 탈출권 ${V.p[i].jc}장` : ''}</p><div class="mb-deeds">${ks.map(k => bdDeedHTML(V, k, 'mini')).join('') || '<p>가진 땅이 없어요</p>'}</div>`, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true, cls: 'mb-pm' });
    return;
  }
  if (n.startsWith('cell:')) {
    const k = +n.slice(5), c = BD_CELLS[k]; Sound.play('click');
    let h;
    if (BD_BUYABLE(k)) h = bdDeedHTML(V, k);
    else h = `<p>${{ go: `지나가거나 서면 월급 ${bdFmt(BD_SALARY)}을 받아요.`, jail: `그냥 들른 거면 아무 일 없어요. <b>갇히면</b>(폭풍우 칸·카드·더블 3번) 다음 차례부터 더블이 나오거나, 탈출비 ${bdFmt(BD_FINE)}을 내거나, 탈출권을 쓰면 나와요. 세 번째도 실패하면 ${bdFmt(BD_FINE)}을 내고 나가요. 갇혀 있어도 통행료는 받아요.`, park: '아무 일 없이 쉬어 가요.', gojail: '곧장 무인도에 갇혀요. 출발을 지나도 월급은 없어요.', tax: `은행에 ${bdFmt(c.v || 0)}을 내요.`, chance: '찬스 카드 16장 중 한 장을 뽑아요. 이동·돈·벌금·탈출권 등이 있어요.', cc: '공동기금 카드 16장 중 한 장을 뽑아요. 대부분 돈을 받거나 내요.' }[c.t]}</p>`;
    UI.modal({ icon: c.em || '1f3d9', title: c.name, html: h, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true, cls: 'mb-cm' });
  }
};

/* ---------- 2:2 팀전 (1·3번째 = 청팀, 2·4번째 = 홍팀) ---------- */
GAMES.boardteam = Object.assign({}, GAMES.board, {
  id: 'boardteam', name: '세계 일주 팀전', color: 'purple', minP: 4, maxP: 4, team: true,
  tag: '4인 · 2:2 팀전', goal: '상대 팀 두 사람을 모두 파산시키면 승리', payout: '이긴 팀 판돈 × 2',
  setup(P, o = {}) { const S = GAMES.board.setup(P, o); S.team = true; return S; },
});

/* 세계 일주 2: 국기·아이콘 (Twemoji, CC-BY 4.0) */
Object.assign(IMG, {"1f1f9-1f1fc":"data:image/webp;base64,UklGRiIFAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSOIBAAABkCRtm9pGPbAK5wipnGXoCrxmuAffgVVeDlO3zLbkMGnCnEgVlszqbyG75ZL/YaiImAD2t9zB6w+eahF8rEX16YPrg2rnTEQ0jSgbZ5p1xRDZaAFaZ4P+YVCFoT7G2MkPaGmZBnw4ydhdtFYQgZusxwnj2YF5q8FK+9ndVxDa2AKgy20AJm8/XIyFSyw6QBYpwCiZBGhWuDRmndpBNQGjVCoSMHMYbsffTfglePWkXwABR1DOCUsCfGdWjEznxcF4EigW+Gp7hZQ67ORsTfgI7uSRLJRKBgiB1DHnJdC0nh+vlwyQAinSGSjuHKTyIAbSH1OBXgct8qvgrq+U9xIpm471+DaQXILyNCqQligTgdqUKGQcteGSWxBTElQEK1hR4n4N6hQYFlepzyccaoxS1p1TEDt7sw4tRgnu5Opck3id+5i1KTFH+EgVky5fAeqjOW8WO+l43iakCAAVN2PBWXH99EISwSIhDUdQMqvZFJc6bBlQpoFX8sA4BKQOi6TRPACOWUDqgiLPBICRbQlAZilqXImjtYRgnbxW//z7L81D6g4s6qZi1GmXqDvfbdO23cVu0XadsROvKHt/gjHWN0SX2cuCnRpVzztY09M5irKnmPLAtftPNEKf3Ls6wP6WC1ZQOCAaAwAAUBMAnQEqYABgAD5hLpNHJCKhoSHMeIAMCWQA0I5AfpOxJda/EalY/5baItwB9mfvO9GP1AHoS+Uj/xv8P8Dv7i+jLdn30Cuf/nWZaySD5R/l9MBwg0bv+S+zPpj/h/9e/3HuAfyP+d/5v82ONu/WAvgncjP2vwvgP9JQ1kG+8Njgsq7AvAsRZsrdvQxJ1m0YwFhT52OTMJRYIMPJYht+/fv3MAD+/OAT/olWIfhhG5ALmIQE8/+TOWvNC2jdyJR/1ulNaEfndc5XDZPFXYT65LDuGM2WV5cqrq+3+y8hs3g8m///uTEnl24hAQCt/5UPOCBq9dNhctSErZN+Le52ScWmg/3r3UzNMfdHQ5r6mYmE2y8dKir7fELwf2e/1CnYzMnRHO5urTPV+fVCB/Sp9DCVJAAAWS6ZDiXx7rPU+t/VW/8pc8X3/BjTvOwXd8oI+P/60b4M03mkt+4blM2qqxD8xx1693+gqCqLzTOe3riP/MZ6Rt0iptZYG5P+TwasvZ1vadWVloLP3RI/JOg/S+ALT/8q5izyrMHO3+O35APwqG3kw+uKoH0bpwJrHJuyP1ULbnux5fobHihgqDo28i6SOeahMcjf5Ru/nqbH8/wQEPf/8lt0v7uwDFBP5Ni/27MAK3gI9F4vLtPWeiG451/Kx14f9UT3bDw4j6NXidp7dLNd5kbsxQftYq2c/1Mjjj/CVWIcbaP9VbjH8ms/+7k3tOW+V/9jVX+qxJcCsp8Z5uu4/SvP/b5yRIty/zwSl+9+3y/av0hVL6f/8LsUfY//lvIJvXsKT4UT/EXiZNlkT37qSQ0Hxh7P/xUhifTIuh8fqf0R6LIDfUe4IvfcRBv7AP4u5kxSyRXDIYzobs8gji7QEL9f4Bxbm+1nvsGjwhO8efC+jBnfVv4RaXUsTW64O7+goRAblcEL/nYuzfQBA/On6XB9Lg+lwf+i5o4dQWZQAAACH/cKTlwRRk59K8cr3n6D34Ne/dbZN+cB2b1kI/OKv/m50eJmRZpv3cSv2Ec/XjDUdgn4Jz4av9X07Y4wVsivIJ9gAAA=","1f1e8-1f1f3":"data:image/webp;base64,UklGRj4DAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4AAAABcFNt27I8yPT/aAQOWbSCzy49JIV/5x/xBA6bNpBJAjhMD24RMQH4lGsNZ3KCaC4Ttl7m6m0Jdx3ndMqWtJBPmIdb2gMTAE11S7ypBZJb6lEYltwW+sCWvFdhJ2bsJht2m+3f/8//NbvVlN1IYSd87Nz6Bbe5DjFuYUBTZtbQADANePWMOJYFq4KEs/Y2o5YNF1tC6awgmk0FLfiUC1ZQOCB6AgAAEA8AnQEqYABgAD5hLpNHJCKhoSDsGIAMCWQA0uYiPs/wHJzjMwfYwP5X7ANsB5gP1r/W7sAegB/jfRg/zPsAegB5qn+8/bz4Hf3f9Hd4yVWgzX5wcO34Ku+/x663olWKwKdElW+6UPhDXkl0lj152FAYX/Z7J2AzW2Bqje7ef0JEAP75lwf//Gkbt/thyv0IBNRAkvnMf0a3wD/8xUCH9HnEyib4AAXdSPorvDc382ztra5b+eh48qhXndyKA/Mz0erBVif+jO+nY7lG8P26/yJaFJ0bbxztZpWCnloSfzmsm4gHSwWhxJ+tHkYb3U9sougi8Brk4H/HJ9DOJU3CkjzBewCLnfEUx8pgmmVWy9+Eb1sUUnkWyTrD+XYGA667OV5uPX7CVQIlSHfzLJ5ZuYh90CtcrIJKzCpz+yfjmpi1DrAv57SQbNjKHfai5O3wWp7yJL3gnh64Sct6f/O3srlHe2CHO5iz3WC5AAj+kPLwThyJDWEcf8SJU0Dsvl92SUYvAutnz0JUE+ibNUkpcAwL5/KNe8bK3W31se+DkPaUTw7j5ucbScZxVcfJgUCezU3N5Zhxhdf5OwmIsSnOf4rfIugyxVZIK0U90vJrXeoXVSYkD/K3N3TjgL5hLtNKHDyHSJu6JW8KW2Tx1HvgGtpj9s2DONOgQAlebqNdDBwwAb+AbuD+/Cuu2PnAnDxhlTf2G1qNo9NPkEYBG38tDCMV9qH03DjupwCIgD+ml+qAGUYDAN/y0if//GB7pcS5ZRAVggQvXhfj/v1toY6rdVS/ClhsRN8WAWpnCh/c/g8N/dWOxLCYeqco//WD/6mURT/D6bZ8LEAAAA==","1f1f5-1f1ed":"data:image/webp;base64,UklGRrIEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKYAAAABgFtt27LmwR06q9y38CHYQDawDaCzBRwmiNaedGnd3T3BqZ64RcQE4Kdcf2NxdZPo6mLDP1rmuk34KjnMsNUmvakf4Htq074xA5Dft4kfyYHlNvUWnG3uz6Zpcu3SDbvNF3b3bfYv9P79/xn6wu78nt3KFrtmnl3U8MxtX40qtwQg2WM2JgJgOua1oEO/qsmqpsTQyCyjmTBGtsZz5SbRcjZmxU+5VlA4IOYDAADwFACdASpgAGAAPmEqkUWkIr+UfAad+AYEtgBmKF9I1+N5Jrc7vt+Q2YYcpeN31AeYB+m/6j9YnzAfrx6y3o+9AD/cdRn6AHlu/tJ8GH7mekJeBPiKGxWa9gYyLng5qqNgzi1s++rQD00IR0dqPFZ+4UxvMLUn/iaAXxt5kcwPFltY7H+rDL8F5ogIu2pMPTVuSvUImjXEsFHBkzdToCgq/IFL9QaMbfIGab3zLjj2MgD++/P7/6jE57QLyefrwydJ2zVKFw0LN5uoRlpy2KA2goJ3YTuscewOIJvbmRq/VD/Qnq5PuUpdxLEN6HMv3+S+E6YOuHVchT0mY9/GeLf5DdSjEpnjnG2Lq3RO9wt+S0kess1xtV/odq0i/p8z/QU6RVE67yUtWjEo8VVLgMIY2MvcfQbmPvFTyRJPe8Sg2kdL/Eau6c3Qfava5aNA0lXahw8T9+Gs8Oi0qqwRVbkReHY7R0UQsFYlK3tf6yJX8q0eowDnxs2VYTrd08Lc7th75hEUX93dz4GLfKMrRRTJwSjUQp/k7n+3TFn36Xryv9tgmhO4L8JHWMyyzZ67HS/t151Pf9CQXH36dYnfdq35w7+I2SV6R2ahxRavgv2paKK/8iqb8bQaCeqxmYBse1g2v5wC6mBTzh/1PMIUoFEsiWMnMpPTJavvOL17GKvjT/lP2Kc+DOEvSMJtvLN0dYrlZuGsWF+M5xFfJSpv+9kcx6Ex/EGinmZEa0E24dXVdCsLtQzWCCIZmeKmoqlzUaQXJmsI6igmJAqkeKqbB6gTDU1rPbd5oGsF7QIYZXeRnP/baZNqijjUfgX9HvnXD6+X9I0a6yBkI/8qlhMwI0LxwREvs6BtH8P2y3HvX3ao7ng80N1LBk/0YP9JIm65Oa9w9S4+YHxXLTe3ksN4I/dkWcwhd5SaX96ihulXspT+L6U8ZtSMcBU4NIwq5meWnvU/oDW/cT8zv/QF3AkV+0aIF9x4sXWeyyK+dOv5zmP74d3ufiUkrP/HsaZgzhvDYkmh9H9/Xtw/1hEzTT/2XsfY4po2BrLDlOGEH4dfeT+Z/8Yizy0+4fXcKmyYffA0CrzzutcHbBzPHpukbsh2d9wmHzwTUovPEyh+K5OyXLVK+bmBEa9JvpvDcBYt4eKB7gF/Oh8r1Ry1CXRyL5OTPQMglQimGlTqS3+ZlXdZGCvfBkzpYiwIFr9I2jW1dXT3/z9/Dw4d3uhZWq9l3nltjiyw9gAM/XZ1rSev+5Pv//vnFbTFTfTjAjH+T8r44CuatvLXH7K7/AEX4qGC2FllBD309DyqPxkp3/nsV8binFdPxALg4z1AAA==","1f1f8-1f1ec":"data:image/webp;base64,UklGRjwDAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKYAAAABgGNt2zHnGRuVvRQvQgvwAibJDpKarW3twClV2baT8VRPrIiYAPyU6+mcX90kujrf6ams5jpL+CpTzriVJb1pKOG+ydK+cQKQHmSJH8mBgSz1blifuT2bm7Pk67fYbT6wu39h95L99//n/wW78xV2iz3suqLsQpoDbvtqpLklANEIs0kRAP0CrzkdilVdrNqVKBucZjQVQMXueF1LF9GW2pgbP+UCVlA4IHACAACwDwCdASpgAGAAPmEsk0ckIiGhI5gLwIAMCWIA1Lq7U1nAi2x/mA/XLqZ+gB/Vf8B1onoAeV3+zPwO+TM0QVoKAEMy8g1EARVraXBwKd5MqMuiJKdesqoLMR+PqgSCJRehib2PhycylCf7lJu5rK6lzzHJeXrYVPw0sbcwmxLc8ZTpclhKfAD+/znDucVxjz2TO9XtmAFtETdDNTwFksgvLH+Ax+/xo94Chg7/Jj/4uqbP+UuEHMWsAPwrTqctxB0aWoRWoircPz7bg3+6cqv29pkilXtnV257O6l4TuiNjyEo6oNgzdgt+CYvVY8uQeYZJkwcwiQB3FBn8u3ulVRNqOs4Pn/FzkYcKto07kx/rZembZK1ruNH4IFz3dxl0Xz7Krcfy5j+brJkgRHMyoKIV0ZOXh8GT7KzE6xCMlxeHNlgiobQExqtVWmOAGaScxgu9ArSYX8lAN7P5wc79JO3OJNVI0WROBTD8JfBI/1TsHe4z/NlsWDRp2sC4ayeV98T2oLdyuOiF5uykZ7HFR658LssDe+asoN9aSvOZ+9jfLnq5PwJKnC04ad7QRIPUUryx9UXvaabZ9pYkyq714IMFh8/BC8NvwilJLea60XF/fTJ/7bRDilZ8R4PZOWUhVSBKsjIe3O5/fmYE/3nt+IkPobts4iQNVRGUJG0NkF/p+hp59i7kxMg0mbFkKvzCHnGBZP8orWm+5zik9rWfuprW8XiUnNbSTtLJMpih4P4J12QHwcnE9sY18qc7od3g6/AbWSXfcnsqpHAlvzKhX2BsUfRP7BiXfbt8KvLyRvf+KL2bAKrtIH//zTlA5dQAAA=","1f1ea-1f1ec":"data:image/webp;base64,UklGRuwCAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKYAAAABgGNt2zHnGRuVvRQvQgvwAibJDpKarW3twClV2baT8VRPrIiYAPyU6+mcX90kujrf6ams5jpL+CpTzriVJb1pKOG+ydK+cQKQHmSJH8mBgSz1blifuT2bm7Pk67fYbT6wu39h95L99//n/wW78xV2iz3suqLsQpoDbvtqpLklANEIs0kRAP0CrzkdilVdrNqVKBucZjQVQMXueF1LF9GW2pgbP+UCVlA4ICACAABwDgCdASpgAGAAPmEqkUYkIqGhLHSaMIAMCUAanwtlT/YLA16ms4B+yX7AZY16AH6gemX7Jf7d/rclANnwl3C/rs1NtUjcspfTGWr9Bv4kKio0JOoRQlQo+I2tUltf0PPui0iSFmeSBt+03p25WaCkml4IP0V8TNcFepawAP76XZ3/9VhxrQ/n0fPbfmKkIic9UBaif2enjnNpR7xy5V/e8/wwY6+AqFGbyqYG1xUYuyb1aFxUNmeX/wrdcCddCC5qdhkYna2GBTTmRmwJ4JixkBUdQid8yOQsgjzyX+HcfK/iGJ/EF4mvDkAe87/mX+Cdv52LXnpAysL2xHxfm+/nbMLWx5p/xsaRAW+gV17y4NVtiLd1t95AbKEYaDJzQ/WVx6mU1ILvN+Q/bZWKOFQwzdn9lmwvujiV+8HRytDVDodbunWGz3snqCwuqqTEdeBrkSROS3esiFShm8FZC/NBjp4utgGWMfEc6+s3uRos7H/rZcWCHms0RoOnelmt/ID4xpyf6Nn/+tv/OhkeHmVE5P1T4Yw0WfZIwOGjsGUtdKkb+W6bf91IpnrmYZTK10CtrDD7rbenjWkq0WnVPLq+6OMMw+5O61mws3FQpv/jRrhHIs3Y21WXutrzpvhFh0T1VdolThBHHyrtiYC/zfAN+6qnL/26BfiaptjZ1jr56UQFw4144wvMArLPbJPdeELnyEjAANYh0AAJrm2AAAAA","1f1f9-1f1f7":"data:image/webp;base64,UklGRjYEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4AAAABcFNt27I8yPT/aAQOWbSCzy49JIV/5x/xBA6bNpBJAjhMD24RMQH4lGsNZ3KCaC4Ttl7m6m0Jdx3ndMqWtJBPmIdb2gMTAE11S7ypBZJb6lEYltwW+sCWvFdhJ2bsJht2m+3f/8//NbvVlN1IYSd87Nz6Bbe5DjFuYUBTZtbQADANePWMOJYFq4KEs/Y2o5YNF1tC6awgmk0FLfiUC1ZQOCByAwAA0BQAnQEqYABgAD5hKJJFpCKhlHpudEAGBLQAaVUQb880vvHyZ9ThB/wS87vqA8T3+wdQDzEfqd+s3vmejf/O+oB/h/7B6AHsu+gB+qvpk/st8Gv7gft37PH//1ohg3+ArxKwGWBpAplPjsmbKpWX2sdl2oAuqj5aDmD/kNEnKBA3UeBVDdpFzYBQm9q3Mop6VIUs6ECKI1MOX6uTbsMA7GaW7Of0s1DHQtm0KYTqAAD++mtv//u0vyNC2NwNyws/+DTxYuQpNoki28///HiP5PAGFdB4GJaf9z57gR99U7KxmPTz086sPfnkE0XXzgZPqW4/vvPwf8b06keOGJjB9Vp3f1YRCLVslG0+EW8wKbClzm4QDvIyV09k4957V4Q5udY+M+7RDrwz2Z2GTg1hbpyQymQo0lMoE63RfYiXOeMumHgwMYZs//TT2UdOHjMnwEq9WLdlDEdXsm+0Dfv6TmHVpCpCjhN3C/mWIDFT53wCVFrSW8AUb1+863LaaZd/Coc/1KmyOIvzZHfhuNfc4f98aZ6wXlsjV3kxc73IQrHtoalUL32FyunE4Bmsv3Djf/TnoSinfVxunP5Nftd/t6pRCmUmcNT9Pwvsr//aD4g3fprsJUWnqozp42iwtZfpGx+V045+Sj8Wsz0wpb8zhBB72ZpdgLd8T6wNx4Dym7+dKvTuyeX6SkbvWP0yZS1bvnGyjlw5mSsJdWXXYC1u5/hLXUMaRmzKzStiW+oYLhV+HlzWPjmeRv1wSMkCorVPfES2IQhkNJVajKmdk3xs8CCYLLrwId1LGWe6S+NW2RCDet4Tr0J+O5milgThIiMpDQ7xc8iqgx8Z7TkO+npKnvHjwHgUF5LrR2rOQxMTUF6kkicKElNsjML6JuKspoI4CUMkB8d/6YEI/9zArJ9kgdZgEmYZSE1oS3w5EYiRobW9/17rh7/KyLwuWvIs/essq2KzqOX/cLdCALDEpwFKdTss6Or9cp/8qw+N5T865cuMt5hIZJoHeAXv1k+ewjHix75r3lKBpBMvfYy8v5LX5IdNBtWFC1STyvDIs6vUA+U3CCESlNrJZTBZsKYAhKsniPT22n2FjRuXsBRkAcI9/vaMQ0Z8UOdHgcuboWsVg7CscQ8ZT/GSP5pFIxSclmMFG/yrwU0caM4lRR9KEj7BMgAA","1f1ec-1f1f7":"data:image/webp;base64,UklGRtgDAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSPEAAAABgKNt22Hni53swhvhDmxjK+5s2071Tew2laqpzynf4J+ZgzdOERETIP/lpje3j01PT+89mK+mw3yypyXHXeEJzDbMNgieFzqljMFZHSwGwHCyIe0crHCWLCKRB+CFlSiRNjBDvSTY3J4SKsENFRPs5u5D41bDd8kfGorw9YOd5+84y+Odw7PlcVvDGKGpYP+rQT0eOtyqxy0NY3hUBwseFTR/7Ij+fvqNqfTx61np48fbx863oOQX+kG+t4RdUfwDt6cEaeBWKxK5yGw1SkSSz3idJMn7hA5Ww0nimDuqhEdyxXVWU8/ENNGJ7qYs+S8XAFZQOCDAAgAAUBQAnQEqYABgAD5hLJJHpCIhoSc0CSCADAloANBRDPskPa+L5hPluRY53a9/xf9R/nfwA8RHp2eYX9NvXS9B/oAf3jqHvQr8q/90Phq/cD9qva0zRP+URah+c/iTTuxGOX8v7NhNsagYjM6o1/FIEZd+tsTBdtyXUQfY2t9TXaXDq/kirewpVJCjidgotHNSOK+42a3qM4RhsY28ky5qsMRjvDGLlXLCMfw8AP7rIsXi+JO99AHPXyX++oO8zlgGwu1VoePbIpwBmSI54NqqBeNjoHwuUM+VpovpqPrklTJ+T2Vt4r0U0rI3Xkxbc3HKVzCnBkJIiASLA7NBMsCm2FKNyN1AKq/mEq6DXn5cO31Aa34/28ADiMwtywXDU3x0kffx2v81BLGfudun4i+b/XFv6ZGz3Q3F+jdqvFpsQEOiNR/TPfTkqy4Pk2x2qEvIbo724tEEa6VinPxsvfMLn7LzDE1fr+aqCzBGe25EK2F4Cej2c6w+uL7Cbv+Ky5FM14YZVxiXqKFZJF4eELUkXo6vzn4np6pR4U+L+YSdLQZIWL05i5YR4edQFq+bPGtReN+Q5WFg7ZfCbZXdwyhNZ9ZXvAEqxmy6aBV3AUcpFseZKZXMJR4JLwngH5P2g+Jael8dJXdZpbgBaZ8er6E3PN1R9ey1tRbWq6swjgGAEULOJhOTGG7TyaKRMckrb6/gPvdmBB4rmCEMMsW+DDMK52BQT5QqYNyhZM9Nmxn42+M5O72Bf6uVhcscHpORYG8hz8woy1b/vjUYJjWJLrMwThppnn2DiC732pvlTMhLoJ9VZYB/6PuVPz7C+F3PHk7aZhbMGMa6zCAq51ca7BhV6E7hv0LuvQZfD/B/+yR/QTdthlLodDPvh1N0l4D3zz1Kylg3EA/nh9Ez+ujYTA+VNtIuFnQBy6VmQH27ArCgIAA=","1f1e9-1f1f0":"data:image/webp;base64,UklGRuwCAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSNoAAAABgCNr27Hn/tH5XwGSKpMVqM9kD6rtLdhagm22tr0Eq877hO+nu8uXmYiYALjlppa094+Y2DWqOWLv/vaSVL3cPTF5U5y8m/NbcExMd5bISOCH2KGwkoMoAN+C8JIVP1AlzKQM4Ttut6FC4SZ5Y+xGbthdvbF7E3ZW/wuxYe2pzoZj5c/3hrWnOhuOFWs3dUi7gil26pHd/RW7iwV2c7XsqtLZpWGF2wKQrZi9ZwBoZFYHAP5pXpP+b/D1Kk6q24dfs9YYrWZAO17U1jdiYteo5oi9+1qL4nDLBVZQOCDsAQAA8BAAnQEqYABgAD5RHopFI6GhHGUAOAUEtABmKxW/cthb6z9jFMo8bv9J+wDrAOkx5gP0l/Sv38eiA/gHAAeVh+rnw3fsB+qvs9Zo1/HYsC/APxVDxHwB84ViRtPUAOn3Xhym00LexB+gMGxyGLhJbMZjcy1XijR0CL7/hpZimk3bZBW6avfCeaeeguEOUosAAP76JJ//+ysP63Y0siGH8pHVcgV93fTgynfdkZgkOWjzfUZ089G3bZi93RFktGTCMTutDMItIXxCUdJTjUPHTzopLFlNCoaiI6YVBJxo2YB7T3qnm/W/1kZx2qe6xrUGDU+KJvt0bOYYgg2+g3LoCXZGC4FZP3v6wTGZYqTov1mlROP/J7bia4Lluw1JAd4UNiO68R+i7q0hcp/nDaTKM36zSok50CpecshcJi61nUumcJySttaAv3nf+4z/5IWKheq774AgO/aiiWsjvxAMX3daJX+aIv+YUGxSCcIErqyf9ad/Xp/zVdfE/5VAm0ZCR/7aVacXFs3uMKi6XvYQxfA99/Lz2vsnchQza+ME/KfQRXQ8AtHsIAStzOS/9DYd1SlZs0Z04tovIoYWqorcaJc2GhdhIAPGl+ItcRcioEe6C/iZXm7dEfdvYh8DiOaEiA1n3Vfzw3ReAAAA","1f1f8-1f1ea":"data:image/webp;base64,UklGRqYDAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSNcAAAABgJtt27Hn/tEhmICVFlCfIzuotjOCrRFss7XtEaw67x3j/e/yLSJiAuDKTShs7R36/fDPO4Zs7m0tTPhZ1g4tXKPt25nfBUZopX3kUOCL6H2q4l4UAN8sdXHJD5RRGYsRcaPtOpRHbcweVTd0pe7iRd0L1dnsrFv/11+crIcpnZ/r//qLk/Uwpb1rVO8sMurMvbrbS3Vnc+pmqtWVp6hLxJK2OSDDKHtNBVCvrAYA/BO6xv2f4Os2mkynD9+mryhaTsWPY/JbeoZ+P/zzjiGbe5rzY+DKBQBWUDggqAIAALAUAJ0BKmAAYAA+USSKRSOijjeQHAKCWgAyNHafqv4zd/92Tmf5AfkBygJm70ZfkfuM+df9u/gHOAf4/dAfph/uv8h78PSAf5n/Aesj/ovZA9AD9QPRj/6f95+DP9tvR7//+tX4ADCpWfszr3rL683tKF/0HPRRzy1ZJ4Z7QQkWB3WMECatf4qNbidWMo9r6qDSWGmkNRkbO2Ap+LNnnl/7/AzFRsvtd6trpAa0AAD++ayH//ukKk1L9svO7Vv5xg25Hdcj8H/Mimzr+qSlpSVSt/AYQIlFuzIouT7Ohyv0fTXOEizleJ/hnEUACqAIbvldJkob2HiOX7DqD836ZTPHrdKrSaRJKizkf/+/oGrWAhYqXgvKLJSbmbtalnOcrgmwtpPNqwD3JPu0D41jIry7b1COjFJpqrZ9zasPhKE51DLuqSv/Xb33/mT/EO4H6/A3qqN6cfBBfTV/RwEIH56bZa6KRs+tRdePjQ0tUi42DaXICxYKbaYBIuf/Kytn57l/L2X++dV9aDEa/v2dVuvCt29XYpPAtzgwP1+wn0nGveMpt5IDh7T2v1F3LgZYu2cMjJICqaotdF7HlfYed3XC65Yyae6XnlD38FSrUj8czTJxTjCn6GDeeHwvvC72OdT+3Zsk+QG/Q2yn/9nKhpP/8RUdQG0Y6Kg/4Y5we54iA5zfQIRl6Qiv4ji0f4m+lZbYkxznXmaJPCuGkXnfS4RmU3puuEHsm689pF0/niLdW1Zf9gYH/3P1QoFEe0clbdywYE0QKJ8nU8m7EB3vLfxLXECnQ2TXokb1R8uDNMptcu7olTOA1CA9sewOCiaCmEuTeEW/L5JU6ZrqAqmdQZfRXknRV+HdkvcaNgoaBRz4BIPBQJkeaK5jQHlHUP2dp3L+OpPWgAAA","1f1e8-1f1ed":"data:image/webp;base64,UklGRjoDAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKIAAAABcFvbthK9BoAOtCdLx60K9xJwiGhw/o9+fP8b14iYAPrIa8XLvNU+X0aWLl4jFVNZu1pMpWIsRhqcFPM9bKbYj0Gu4Cd9TKMuYAWx5CUQJiJSFzFArC/DEpFdhhTRXob277+nTnoZEsTqMswR0WUIEKa8BMJAUH0JSoK6gt/ZxlCH35DQe25bwo8Ep3OfdHQqwUWUNmlqhous1T6bBwZ95AVWUDggcgIAAFARAJ0BKmAAYAA+TSCMRSKiIZ4+/QAoBMS0BDgAwaITPV/pPJYvf85f6X7a/cB/gPYB4Q/UA8wH7K/rN7wH4Ae8D0AP2V9ID2WvRA8tL9QPhP/Zv9VfaF1Zbw0rwBgcIoelBpbUqG4Xgu+UQH54NVOO2T05LRNgEgi1c/ENjFwx1nKWFrBelf+PX2JcU/BTDNTSAAD+6i3K/47V///IwPdh66Vym6p0H/xHfvZFgoKKiP7CYohgGYZ0ujk476be5MXv8j6GzbX/60n//kXt0bO5PL6VAEf+JeEjaDTqChM2/coMCXpF5rvMp3+oZPdzXNw7ln64+vS+z3s0jyPKsr1rAeu4SHH5BQzTHDEQyA5BrTaxEOg4UqzPYsdG42Qwq8UzmhBMDS5ISfoDbOnmMR8PxmWe8v96gm5KS5LhRxCeydO5aWcESI2IFBajfzLgyX8J+LD+fdXbawHr5I+V6DL0X03/dVgPr1us/4yBccXRsmAvqKV12iah/r/axWBGLqjr2KVFpWOet3klmnyUvQq2wt+d/C55fVx3avFxKEGXo/JjWh6aBwxLgi+Epan+UpfCgfzg+EOPs7Nm/YtRzFE91w0b3YLuBTTo0v9E1Z87EGJM/6b8vzL8g+FPIVXLhWh61x29cZntrGf+pMU56kr3xF6p09lSz65wtRwh8hTKta8L77rz8fW04Q1vms/UYSJ/XwEnmPkNAmOoepRCDoL+ReJJXWGEK+QBRXkfMXW3kXU7vpnFBBdXWkcBiTnJqHFj6Vdskm1kOwbFXQS8avs7UqhUlaaFQJzbB/XMarA3np7t1yhMD7S/k2YQMUjCaAAA","1f1e9-1f1ea":"data:image/webp;base64,UklGRtwBAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKUAAAABcFNt27I8yPQ7EThk0Qo+u/SQFP6df8QDuG3aQCYJ4DA9G3IiYgLwLdeVKJYF0XIx4XrPP70QnnhfKeaFtJCfOBYX2nMDgK11Id6zA7kL9RS0A7e9Gr2QD5nsxJbd+szufPl6O6B/+XuyT//y8X1id9ywW5rsRJhdQN1z2ylIc0sAtgazrg2AMec11fEoC1ZVCS89I0ZDN952xgslQbSUjznxLRcAVlA4IBABAADwCQCdASpgAGAAPmEkj0UkIiEYf5QAQAYEoA0z7gP5niAP0r/UD3/7ue9knyTSZAM3m0lhFv9laE0aM1lBCiZe5lXruFM4i1HHk3iLtWZncoFfxt18nLosAP78zXv/egBknGg4/gB5lwV6YjwSeiu2r3+njz7f7/3flL/9hbOCwT/oQd4LBP//vQD/FnBoUIXma1vmf6SP8e1ZN/yN1BDqJIVlJ/uv6wTVzqymCnPZ4iKfKthFE5V3a0NDKZ1xCu9IaXjbU6wEP+96dChQO2yXN2D5r/3twP2/IfG3dv/iJQbuyuN/+/Bib9wH4F6lVWu2LntJ4ymAifnfHSTTn/zE75CjNVxkYrZ/S4btMYAAAA==","1f1e8-1f1e6":"data:image/webp;base64,UklGRrYEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSLoAAAABgFtt27LmQSqHETjMoit47bKH7+Aff4klA7h1ukFIlTDAi+sTt4iYAPyU606W6mrdameHq2rdeinpXi1wIZs8kh0+kk2e+5ZZNNns3oko8wLntbCSKwcAQ194yaERyAszScP2xG1kjQk3CWvs1AO7uzG7sbDb6r//Pg1e2D3fs7vR2KkIu6B1xO3Rggy3JGDoMjswAHBc8bqwY96sWDVNWOo9ZXTiwcquRLGm1q12driq1q0V4i78lAtWUDgg1gMAABAYAJ0BKmAAYAA+YSaORSQiIRnJdkhABgS0AXAB9AH8ASxkgX2bV3fAfkz0AXQUl15Nyd4t/8Z/APcB5gH6a9IDzAfs9+wHvIf4D1OegB/Q/616vHqO+gz+1XpZ/sr8If7gfsv7WGrH+O+wSumaIKZn49NQf9XCvZzwl4Qes2ESUAdFKNAQoPQdjttvmykRVQAKp/pzvGIPINiA1eJq8KiaV0SME2N2wFRRF+Kj3wFYi/JSKuIlyAuJ1TrG+xJqTrXkGaqJeoiOgAD++ZcHHDMZuz6KUrNMFjl+kersgbQhvYKOIkT6P4voPIdQzf5c4PRY+Khznim/f4ap9Bng5iW23n//g0rZq5Q8+7uozVM0w+6u27GMzi4Q0vGnUEqehzZ4jZ9L394kzaDIkTj+F6d80t7eV/xY2XUVUtWBR7MDk9mgTuaRIJBN3KXlZPSvauks55AKKAPf+5fs6DP/Ufe/1fzgVGxDbE2Eqymz9PGtbDpA1doOxATm+yAMxEc17JWTanGEugh/AYr+5GtTXBrw7m+U/pFc745FYNJkwBSQlzLLoMSTzVdEvAY2w7B1Jav/X4BHJO1O2LEIPH+THheuBR4q0ye3T++HoA7iTpeKn+/+sqY3Zp01hub0DTDHWTBdWNCfn9ghxvQEekL6HlT1liTOpmjVfn084mmwC2aD1v7IS5tfZhWSToKRw3dO2nAzrR7OtLJ0Rv6pMT0lapv/u91X7wwSsVmU6u/TJfhtsoZLEJNCZkcI4yHfIgTFLXHxzDyvD/XUkuV5s1n7Lta+JXwbFMHmzB5CTia96CAz1EIuNatYTji/rdWJnYbY/1affSobTHK1fSzbigV4O4f7zY6lCZU5KmGgkBk6dgZhLR+IdJU64P4Q0msadfZDojGg6i8Nouj36KxsBeVKj9qSK05vNbYbutJpPfdiuR6ttNIQ8/I6ohje+TUJ0v9OMAbieBGG1ITmFBnRSLBN+Mvj+pp1BIePHhoaTyXHm0/ymRVZ+6WZVYtuKLK8uR+6Ty/j8Cfen6bwc/a7ibfgeIt6j3TbfS5E0sY9aG9yY8U67mN74s9xhhG2sZ2dLf4K0bYJZAPHmfQn44V2JzXv+qIRPPvPsk9G44Q/9f6TjrISraG09LW3AB6mTX9LSUTJ14AxuOVS6gK0FdOs05C0pxPjoU6nTd1u6BMGGFEohXAkvCUyjwd0F2KkIdMNRqXW52WUvLOynC6Yu5w8Ymu+hNXzUU1gFGdmIXq96I7rq9LcFi+u6IG5Hv0PPFSUDRhabB/XOk7UtFMWwifLsuFdUORRW2wqAAA=","1f1e6-1f1f7":"data:image/webp;base64,UklGRp4DAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4AAAABcFNt27I8yPT/aAQOWbSCzy49JIV/5x/xBA6bNpBJAjhMD24RMQH4lGsNZ3KCaC4Ttl7m6m0Jdx3ndMqWtJBPmIdb2gMTAE11S7ypBZJb6lEYltwW+sCWvFdhJ2bsJht2m+3f/8//NbvVlN1IYSd87Nz6Bbe5DjFuYUBTZtbQADANePWMOJYFq4KEs/Y2o5YNF1tC6awgmk0FLfiUC1ZQOCDaAgAAMBIAnQEqYABgAD5hLpFGpCKiISOM+IAMCWIAz5RJq771cmrqAfof/LfgBtgPMR+xXr3ejD/u+n/1AG8Q+mZQyPyOudT9A8ATQEqxbUPyX/FewBugH7bnJcFidJ8teT+gJZrcQGh9ItL6xm/IXFifEBrqqKpb1GNkJgpZCP4iUjMXgP8Wyl9ztMDn/Fj6NN7kDTpv5E+swQBCAAD+8vY///rU7cwAdnNBum81EcjfPkCXSbSR+khVOry+pzy7n/sNlPp1Sj5XPPBVbdBAo3+CyppwArReibQPVxfvF9/uv/IiWITaJbbWebO3h3s2LAgAzKjYiF+asRBgh8oOf2+vI8jeTmZncVby2U4lXKA2nJb6/rM4lyVHr0j2jacCKuFhSVQDz8LQN5uhI5zW+oCzNeD392nNFAxTVRwx+vaJ6wv56PrXFGOMOrHeyO0op6nfaf3quhRJQOTRqYey+An5nI7HeoabsnQbV3q5Xft1xdMAhep7bQYQhAitmscQgPV9fA21dvJ8d4/xCfX0IByI4f6Ty3Rx4V3si1xIPYyxV2g5wgtIkyssXhU2fJeW8JWORzJS4OnPQVulT+0TccLAymSE6CtUzK1/h1l4E4vT2xpt//8axjtoLG/QIwTvN/9C5NTyLKsV33TEVT1qls2vOsWQ1TD7QdO9dYDN6c3sHfMAkGXvO+qQAD5cAtjMdXeiw/7BCO7patKczq65y2ob5x4Kuvs9+srSAI0MzYSpe8p1oELtoMnq3ffJ2kouMlSghwVdvWMvX/x1JJsUYyfy8eqP7A1u96jM3q9pUgwhfGm65PjaYt6h49W0lXkYQpY0pyhYBcM/EyLgFPBupv+YvEPNtVA5u5UMfjKhEueAVfOHiUnOgIoZ9+7g2lUz4S6uL51VkYAATgWm7LGedLr/6TtNa2V6KAEvhjZlWkvy6+mpTihrSYWetA5m0J8eT+dvIUVosvi+/AAAAA==","1f1e7-1f1f7":"data:image/webp;base64,UklGRooGAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4AAAABcFNt27I8yPT/aAQOWbSCzy49JIV/5x/xBA6bNpBJAjhMD24RMQH4lGsNZ3KCaC4Ttl7m6m0Jdx3ndMqWtJBPmIdb2gMTAE11S7ypBZJb6lEYltwW+sCWvFdhJ2bsJht2m+3f/8//NbvVlN1IYSd87Nz6Bbe5DjFuYUBTZtbQADANePWMOJYFq4KEs/Y2o5YNF1tC6awgmk0FLfiUC1ZQOCDGBQAAUB0AnQEqYABgAD5hKo9FJCKhFVtXKEAGBLYAY1sd/4DW2uRfjN7O9NflP3l/k/7D5inyR/rf5v1CPME/gH8I/uH9J/FXuS+YD9avXj9B3+S9QD/F9QB6AHls/uX8Ff7V/tZ8BH6w///+W9gB//+I3/rvZj/leUlSMfd2IFeC/zP/K7wRyjhO0lM6r/UeQD6S9gv9ZUf6XLly9aQTku2UypqpKw0NvUPqz/a6x/Yi0ytFd/Sues/otqNom2/kK/2yQBfUBfgmaQ/XaPYBzTR/TyiCpUEvFEZEc6UJMMUq01rTBHP95u0ZyCNZmNk/WOZMnVngAP76x+f//YG1YP+Mdb2rYx8LWca6WeXxn9gfZCtWrtactmNkY9i4T5DMcPIG0aPZMQXWya45Py7HaT2yQX1Dec6i/A6wErYDiicrcA95Tv/dXwgZT0UJRxuahSkNMVUsFkd2fC7odQ/Lc/uWkSg/Rg3kt0Ev/zahseOQWqPOmG5rtONWyVaddf2hYduB9mKX3g2Th6AM5tmWk4Vt9M62NMcD6BuX7W6+qUJ9SArTkFg3wZ009Aj9gf8lCqqTOVSO6h6yExi+8FuEW+1I1WPMpXsKTLsQ8Bo6sNywoXJeXzC0QSscfKwy2LIu2oUq32Q6+kM43OLiBiJvTcpNFt4J3UU2Qb47dCTKdTYQpE+o40qag/1gDOEryHPAX+jSgtqDsrWJc3AAj/EqpfFlfyj7vevx5izq2xyZ+A+XByRJJ0/5p053+k2ebeuCkSUrJ/koXRNSZzoh7YGv/0fW120ptTFRZy4Ek4VXddjMCFAKW3lX/rNFSbRE8zzWqx08io2yyfzeFtsEu2KYrx9tco75sJh7qt8ngrQxP1k7/vTzU5DEW6Mrl/tyeO1/2pz6Qg/8kPGg0j/Lyi1/rOUaPyzgEMdZ/CfjemjC9SYnrFptUPX92Ao1pvOaqpT3ZU8IU/723q/TPoW8KBy2L7rwzwsWjOPcfwFxJPusfGvhD/vUWERFf7w9j7MwsNuPzH9BT24x71abckctY4CgxuHSeAa1bujS0CnnY0p0qdAe2w6XAHAfcM4udx7fsem8jYRE1VJf4Cg1dOP5B8QaK++ZNI5FmwhU+Qsbc1amtJ4iIavAZwXZYakV22ikQzwhmtunn5HKrnjeqBr35pQte0XyKlRyeqxdleLUFANzTIp10EcbByaInt9bvCAWJpZPhRsFFdir6eUmEKL+qFxEaYrvxuSFNapeCyGIAlmsBEJ5ZlXZ38p7459NPBJfbSrSH72t3N9Z7uh/Kdkkj8QH/Lwv51izkrzqpvEPiXPnjLJ64ZGf1v2nhxapefqnri3Lm54ivfzwu+csarrnb3+dvbUa6cJIClr6W4GqrXPx5IvN98wU0ClgpMKWewxXfHKm4waOv1y+LBjNWb2Kiyuxw6R1FGUVk+tsIhx3+wr/EUoXFwwqj/whKvxB7eGH84z5CHXpwxHO5yg2awfdUBnYdohujAOZFGXZDR4QWTrm2r6LGqLKfrtRZfSwoYYF5eaokyJCmptB/LOxJLl1gTSYeUsc6nHN/a3hfb3v6lwHfVyzvg5Mi7rwxZw6YPZM7O/FsE4mrgVBmgBXRVMU7d9yCF/0prv3ur4CbY9GxpcQI+DHnsMRyRibCqZIsHCZkj7SbnI5ZY7o0PghFpb6Oi7CB8x2wsrFISP63UrphFyxKVk/B6Vv/Y/2jxLcke074PR5usavCFu/vELm3xCMtjwuIOZ8eqNHmXD0BPcXmIZHF5m5UzfeCaWA+64PUIvbyZTgEugOrMTP1jYlYawKF1vS4fmTkMHRMxGbQVXOrJINavcLGQoQFhO6VTb3eR6qPHWBJ9la+if5xI4iSgXQq5atJWkAC0mbt4btF2PpYRSCBBqZg7h7Qcf//Xy1aOPfY/GMRUdOBZxLYAPHi+/xP23qr9vA+5uO5pU++ZxMybXijzneqt1rkYWgAAA=","1f1e6-1f1fa":"data:image/webp;base64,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","1f1fa-1f1f8":"data:image/webp;base64,UklGRvwEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSMgAAAABgFtt27LmQSqHGRwmsdKd3ski6UjvXukIuJRx6VPl/APg9p4nniIiJgD/5doKm/snRI+2it7F/N0h4U5wnuFsSHpfP8M6GNJuGgForofEL1XAxlB4XXgSpjdp0l+1uSH50Bm77Xt2Nwo7ZfjrsC5e3vd/Xby8v9918fK+n+v0h3++6/SH3/51+sMfb4Xd+x2722N2OxF2Yc0zt1ctUnXqSUB1NSR+rgJgbPCqGzCt32e1o8PcQJNRw4eFPYXa4QnRw1rejf9yAVZQOCAOBAAA0BoAnQEqYABgAD5hMJJIJCKhoSHYCWiADAlmAuABH0K6ej8mDt4YBfv1wD++/Y1kAP5P/dv0a9//0S/+r0gOoA59n9YPhr8qrNJf5X2of1rlUvYDJ2/c/sP9Dn8APwl9gd4B/Gf7LvBHGP6H/b/zD8gKOl4waPTzsv9fyZfOXsD/qR6WPq79AD9Zlr1Hra0UcpTpxwcW0mVlFRUDjwekYbtaT8qC9tT3hHiXoNavmjQHkbyXAmjqGQlutIdL2eBEqRy45Wdd+MXAsDEGbruQlcY6UUWzE54IEVpzX/6sgAD+/AGP/uA3RGe8L7z4oXpbb1zsnwgUPKQHg//ltIlXaZ6BzMTeMy8P8M0nJ/qk/s772Bl364VCEbLTgEXm9S0MGYmdo5T2RGx0QZu9YIcEm6an7ZWylLCWYIrlzVd6A2Vp/t2RsVmtsdijWJifWFfk34yC6/krH1sH5HzPuyKjl8gQOH7T+HFpYjCbv4EBvU0Y3JvRgXApMbMSGXxWO3eNk7dyyoZU9iaPaDdhJvZMhtistksojcDkHRpE7XKoQogy6XTS7zd6RtQgZifEIuVevVGzj3OY0UbjpYxzfr6YVxebIPc54zD72rY2t1TufoILvn94usUTsCV1KFdDLfS59kzVBS+8u8346clsQTdJKEbYeR+VVBlMTrHFcUR3w79JYzAkpxH1l9kyxCtAALWTatKfwNAcLSQvo1ENSb1uRkpJkz5jSNpFjTKDi2hziQnVPaz3tlTQc0nKwnVafUHOnq6jDAyK+1dRX6LcZap1bN1TF2BftOBAcZjMwJFKCnkebxBW8e1J5Wvf9i+kph8Qn1zx89cwrqnX8atH8fH82xZFz/TiFQIFuCB6H00uGPjg2EAzx4PUGT6CWDdzPRAKe9nu5QJutA0hUJCwbbgmNjwjXaRRZG+rrojXPW30vwa+7Hpp0TZ6SWuyfezX6QXXOU+JTPucnaSuMme2HPWeoLbw92yOnUkjxQdHZUlaToHc/KwM4zvQVFunFwsIAQ5WSuRdTMlwo19UCktjY9wM7Rw8noK7b2hUVloCp4v84XxOa+prhlgnu8K7woHZhEa66WMbxT/SK7lgu/2ASp+YTfXLcQPXnP+KCKeCEE3LeEqt4Dix8s+ndvfFuBqtgPaRSQ89HGQ8gj1VN7ahITn6T/BPvTtto+AAZFT8P6BrJha1FpxUaTz7GNbdN2eXRsNtQcO92G/5vtpmXz8U5AdKDD8Ci7CJaV2v60dcDUF2R/aPiJqScWKeRAIPoykCpADJfBSoSfQ8+g7f6rl+bzebkkKCu5kh4HX/6dK/+Js/ZVF0o9Aw63NsSM9toST/nCtgufVlEKdLikrv1yCkoiy0b5XtZlfi8YXWv9ZhsXAA","1f1f5-1f1f9":"data:image/webp;base64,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","1f1ea-1f1f8":"data:image/webp;base64,UklGRsACAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4AAAABcFNt27I8yPT/aAQOWbSCzy49JIV/5x/xBA6bNpBJAjhMD24RMQH4lGsNZ3KCaC4Ttl7m6m0Jdx3ndMqWtJBPmIdb2gMTAE11S7ypBZJb6lEYltwW+sCWvFdhJ2bsJht2m+3f/8//NbvVlN1IYSd87Nz6Bbe5DjFuYUBTZtbQADANePWMOJYFq4KEs/Y2o5YNF1tC6awgmk0FLfiUC1ZQOCD8AQAAkA8AnQEqYABgAD5dJoxFI6IhG/k05DgFxLMDFACFPuX+q9kiBjqv5AfkB1JmyXem0teoDxANwV+wH6Z+wB/gOqS8wD2AOel/ZL4Q/JO//7gSRBC8K41Hdk4y/Dotv4dFxEukg0zXLHJfqZUWaDJxibeOtr5dQVHTA40qU1/P1Fv4ID9QAAD++t3n//sTHquDp4xzS53gtM1+OG+qipqja9YP4OHXwMbwEBThwxtULJxzx5i3IQHkRa6LNyq/DKUlzEpxmr3cAjM/Ri02t2oW+GNeepbQZ8Q/o2u7OIvdLtMfxvdQelaYFqCDU3khRWqkeVD6ao8LtKtVREbUWBAq0ohdinoD6Cyem+IsT2Uoix3zNlO0WytPW4+6dvuHp79BpZIRszXvLaMBcngbzeMGsDVyKh7vsQRWXxMNVHOHfnjo+7dx11ATy/Vq83Nym9D7Hj8j2OoQjx+r8fXCDa+1YbMe5D/9y9MpiXAK9/fUhAuKGbAvZ8VMsYPeBbzcFEyvPii+uGZHXPl/Fbz6qyHY6hCPHKm6YTxHzpL/9y9MpFearoL6c6EPpEZqa+maVv37St7ptoYZX6HjVNKCnBfRZ///2DdlV01db8Uzc28LP0Gat34h9zh1v+AJ18VQGeJJstZQflzYhL8eGnzDOP629OZWaIR5jCWv/AAAAA==","1f1ef-1f1f5":"data:image/webp;base64,UklGRpgCAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4AAAABcFNt27I8yPT/aAQOWbSCzy49JIV/5x/xBA6bNpBJAjhMD24RMQH4lGsNZ3KCaC4Ttl7m6m0Jdx3ndMqWtJBPmIdb2gMTAE11S7ypBZJb6lEYltwW+sCWvFdhJ2bsJht2m+3f/8//NbvVlN1IYSd87Nz6Bbe5DjFuYUBTZtbQADANePWMOJYFq4KEs/Y2o5YNF1tC6awgmk0FLfiUC1ZQOCDUAQAA0A4AnQEqYABgAD5hLJFFJCMhlV3+AEAGBKANU9QX87pBKAMXD53fu/3Ae4DlQOoB5gPxA60v4AcLl5AHpn+yz9gGZHpjSIHYDWBcJ/MRDyIxxxx0rLzvjYfN4W/JYiEhvjy2EQkAV/cJ+imVKNzU9Jk0MWsKVf0LYCu3N/M8AAD+/8udj/947r2U8C7N4AskDDimvfoYp9/mmR92sLh6yAif1kGGSDt80lK40W4cjNBui5GOszTZ58d3ePXHPNL0MeV7VMOf/lWer93vAsp6+a1TYxc+NX8xsAaB4+3zCp5nEPiZHs3O9uP8tKZmQfjBDlyEs5vVNOsC804sf5EzKnqv33cxSax407K76a9BVsV8g3L8jh81TFLSG4dTuP3ujq1IyxPAc4RzUX6RkwTD5mx1mHAh+66hZ7OiWK/tBGusM25+QO8eyL25Hp09qE6CDTcU4CJwfpBVr5mpGLlO7nzPEzfxe8oATbHMMLqiEfmUb37aD8O/I9Cw4AMQV3lXUE33M3B+8yIfqTtWG+L7JdlDj8P5e5X9jPq1vQ3imVDby9/2AD3BwghyREYQtIWgW33rKVTjGcRy/H2Ch68+r+M4XCMvT1eET7nH///takqQAAAA","1f1eb-1f1f7":"data:image/webp;base64,UklGRgYCAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKgAAAABgFvbtqpqI5FDCQxq0RY8dulDqvDLC/EKHDLtQCIpwJ0NfP8RMQH4KdccTGXEdYs3F9fNpILm8xzdDeGO7ZRG2pAW6iPGwYZ23wBAUdkQbyiB+IZ6GLoFt7nWtyHvltiJKbvxmt168+//z/8Vu+WE3VBiJzzsnNo5t5kGEW5BQFFiVlcAMPR5dfU4VAtWORVOWluMmhacbQok0+K6xZuL66YTfhN+ygVWUDggOAEAAFALAJ0BKmAAYAA+XSSORSOiIRjuzIA4BcSgLgA+QBM4rQk0v+A/gH6q/IDOAef/0f/UAc9r/gP6r8Gfk3AgvlMygj2L90ZnboUxPPFAObgk5XsU0KrmPzSpEpfjzYeif2KhAAD++1kHZm/51Qf6+fZ2zPu5DakI5ymifireY6pmP0ilFb8J//Ep5gox9tdZq5+YXH+BYWn+yWrx9P38P+SZ657ir9evD/z+Ql342/3EW3Yu+KBNAObHH6qJy/TSd3SovIoegVVg4atylg+RtUPDt1nHwLiZdkWZR3jtrtF3of/Sc0sYPTQOSGU4EOBOrimMfjo3iKo9mAxVx7VyQ/u4cFJMH1Kfyo3Y5KTdvcmYMswRwaLHonqj7rSaKOLz5/LrsSw95Ko8wTK3l8X+NdtxTU9vfk74AA==","1f1ee-1f1f9":"data:image/webp;base64,UklGRuIBAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKgAAAABgFvbtqpqI5FDCQxq0RY8dulDqvDLC/EKHDLtQCIpwJ0NfP8RMQH4KdccTGXEdYs3F9fNpILm8xzdDeGO7ZRG2pAW6iPGwYZ23wBAUdkQbyiB+IZ6GLoFt7nWtyHvltiJKbvxmt168+//z/8Vu+WE3VBiJzzsnNo5t5kGEW5BQFFiVlcAMPR5dfU4VAtWORVOWluMmhacbQok0+K6xZuL66YTfhN+ygVWUDggFAEAAPAKAJ0BKmAAYAA+XSKNRSOiIRjvNIA4BcSgLgA+gBLh01fD/jBLAP8BiAP0z9f/ozNKW/VX4LP2l9JUESUHfPmXqK4V8dwjs3apNFkrDuE7NhhHLqGiMJw/AW8Y2vwp8gD++GROtawR44lr39a3M51cLlY+sNbNseIh+mT7tGQY1wbxuzkFCatjUjlE5G7GEkhWsassHaAsOCIsZwHG8+2tfNk7vxC7bKzCSn+AqacglTOGUsYkMLQHeEDDoOwrjHRfArzt9pwDzpA/ajme9d8uaAXG+ryvrN7QWcpbtqfOs9AKCQHN+GyH4Ut6HGvDcVZ+9ix3ZS4xevn95+2ZhcXGumD05nZM3sQn8bZiMW8xu4wAAA==","1f1ec-1f1e7":"data:image/webp;base64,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","1f1f0-1f1f7":"data:image/webp;base64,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","1f511":"data:image/webp;base64,UklGRkYFAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSLcCAAABkIRtkyFJMWvbtm3btm3btr0n27Zt27bNdly6aiv/iMUxIiC4kaRIciiPGWYWfkCihSQt2bJb/6F92lXPGJ70lWvgzq9sk+/C9GoRNEk47BY76PPCIlqknedip52sHqJA5BEuNulMPnGVX7JhvinhRIUZ4WfzLqQVFOMoQ/pcQu7P9RKDctWX2n2G5asrIuZVBuYqKSDULjbm/+hha1/S441kU3srRKCQPHOsL7gUHi2fz/QtOlNwhd5wcDPBwt5gQ6PIWgG35TvNg9XNdM9tD9ozOLhTIUjR3pmaRnYyWL+Yeki92VQTsu2D9QCFPNw9M1bH3j3rV1MWeLBmY73sT9dfrFbjrDa3z/6MzVY/osA+8hdzgXx2lrBNDVCKM6B7sa2q+O3MRRnMiG7nCD46tv1p/8WgbGBI/s1tylUZdI1/U0yQOywX6FJGyC9BjTDisqC+GKkljcTIImkaRkZJkzBSShqGEUVST8L0RVBNkPOCsoAslOONCNJRzhkCSS9nIqF6KKYMzAQpr0LDZJMyi3AdkRHIDDRYxmbgqrllHufHqehiEcu071ti5GtltIWtkkto67Q/fTO68qdfJFf+9Iesyp9+mU350+eToZbzl9Dmw24ADLkp9PGrEKyyLOHn2KiEM9rggDn7rOMbtCYlJmQLna8bUf7ZrxxcRtnfPAphG2cyIgqVq/faOz6Ld0em1opO6EJvcjz726IS5shdJHeayCRR6GXO56R/7OLUbxA39ErFq/ie+cM+gaHP8f/ry659tEH76Kr20Qrto7R+7ce6pYqXY+ut9ZlX4oe+2hL4e/87F3Vr/3+7oX3R1B8tQj6r/3cerH1UQvvokPbF9ysfldM+aqR9VFX7KIn2EV3WPmqofURbtI8iH7LhaU8qCzv8u+XO7iKktZjtFu7aMrFEKFKHAABWUDggaAIAADAPAJ0BKmAAYAA+YSyQRiQioaEsckuggAwJZBFASr1KADGTtpb/lX9y5IDk+Q8i5nW+YB+mvSA8wHnG+gf/Ub4Xz8XsU/4Hzj+oA4CX8AP0Ap0Dgrzdit8ttEA6kS8OyUvZ9mXp07WcD/vd6eU33YB+TiATuHyTzVAGjYkojZc85eAA/t/oK9HOLfX0k8QB+vhJW9W5eOj/DS9Ldeqxxn8tqMbVbi5ESUEYPXxVdpu9u2Dfe6IhbGnelX49YLjoDmpxeQBnXC50ny6xgSQDf/rgWXGsDz/JvHA+f+N7SaMD5akCw1UOmskYmXNeTbwv4bPsjTdxbiWuNyPrRhi+YjjY5J364iLaAOsjpUd8XXo7EJGvtmMHunp0yOKunQVoL4Nv4M0L8wX8wDTWu1kmP5mvdi7TyMZXo39P7FJ33d3GkQZXKCuQP7frpPkp1pp7Q1PMso49NxAJ5FqwN3XDQWYWuAF79cn1ejARMD3ZShsF52bd7repibKEkNrmRecNSHbshKpBbm05C58ABk6W5t7oJ7qtJl93WFusvLFbf5el3md168h5bE+Pa5XPWILbySCdEMpPNHu54J++cvNKpga3UJ1kAZUo+w5VLrwB2wEnU+xnrwm6pE920OiSR7bYXYh4WDmDJvj5i4OVgyZgKRWwjKHljRbs2c5H3Uv7ounUra0ygCRVTVZKKACRhNAeXuKp+PZp//ml9pMdEqPYTXe8TjjCgPLmeT3nTXn8sr+KCBMUnydIBlLP9Vb00FOaPXha2ACJYIxqfvNfz+Wh/D6be+nZYldZWdUZudeP9/2xFOBQAAAAAAA=","2708":"data:image/webp;base64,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","1f6f3":"data:image/webp;base64,UklGRroDAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSFwBAAABkLNt2/k3T5yMtq0vwM22nTH5AEntdjI227ZGW7+xtm08xR/37/3fa3tExATIv279Wp2akNjqON+sCnVqwlR1vMWs5Sbt9Qi/5yY99IgKNShGPWK5SbVG+TxW8BJUgro/y65SRX+OAw0DDtnVt2UPSJeC9gOe2SWyDPU5DhL0AaDxtn1E6RJIrSIbbGnYsuWQwj9vQd6AWFu2TMKdUpKPYOk/WWgMSkQsEqrvvEB5yjMJNJXF85Mna0EWC1Wdi8lTokcxU3msbq3EWDw2CDZXeZ4CTSWyGWQROYvJVaJvvCFTmWgGxKLS81fu3XsuP1KqC/4SS3mPOgh/z2vIgeR8olXhSNLfsopwIsEPOH0XF33PUnrmishGRidckzmEprkh4/hEuSNz2LwS9yeQGQF4H6fyLQIgKd+Y7BHoWiYlmNyfPK56YWQHj1YB53xgcdEbJe3fOXwpFsf63/9WUDggOAIAANAPAJ0BKmAAYAA+YSqRRSQiohgLjVRABgSgDRBbH4gbcjEJ8ptJ/61+unvQ8UD9gMsb5VX4Yf8b5ppM/nnCEIQaGtjZpjQXDshTIlZoQNZFtVWZ1Je2Zg/0RJcnJZ98O6ZdAaUjVu6zQn+Bx2JcNGN1dBYaeiYSpkSQBZ90zB7qhwWxznNYAAD+/W5IACd//4Tlt//wA0YPDIRq8Zfzi8TSfcDC2K8Hzc+dD7gqx+XNZopihRjuf5vyk6I01bTv/4LRIsY0Pbhg03z0Bf1u/RwCH/suJij+OpU62i/jebD/z/aTEHZYLlEf6aOB/hH/FuA3U/+sA6ZZeUfkG17FxvmiHshF6opWGbQGWGWyo/ZVcBds3Y5inOA4tcmGnkhWYW6v8r5BbvPlq6sdnLpEwQ6/B/20f7+G1I5gWWfVUyuRiKLkOgiD6+gFORlaz5D6eQIbrXjTMBMT02Tl3i2WNYtGjjwuzQHNA4I9vrhnBqGEMVQdw3mF8DdQW/Yy1W/7Pc71fVnuHIoXkguDBm6a5Qbj/D7/1bAro0JOPNUadMI+MswEmUlEQsqJkqiUSttvzEzfe1z5njB4TNNLaKy8gsOseKBruNF1I7noP4+4Cq51zL52KD+31E/AIBxhFydfCwHnWo3lQdPp4IMWbPEZRmKsNTTXuxe1a14WvRn/4fn9xZDvAFJEOy64TSoVlwRBF/r4/E+8RGo/EX3RRvA//onZ9uk3gj/533EktZz4NMAyMiZ/sgAAAAA=","1f4fb":"data:image/webp;base64,UklGRn4FAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSBMBAAABkKv9//lln2zbdqPbbLumTsEabW6c+p9A9gEYk12Ta/r7/8l8V4+fiDCQtk36mbgE+hLSDrLH5nPI8iYlZLPMzN3Id/KAm4AJHpHb4TJbf3SBoHQDTMjy4Q60MMWcsTCfzAQnM76YSxAzs9CYiAh4zH64Ez3aqQ74xDGoixU+XtKvx8X8kpmye3haZmat5NGkjZkfXVqYm/LzQgQ3DNf1QPBTegLGTDGg+4jxKsO2bPRgmIEbvJfH0GWT0ja2XaVwBi+0C137PLq5c3SnCnTwY/7vvx9AUvjh/83W0K30o+tNRhevtottW5WSoV+LigQiqkVWRQ8VC1EJC+hxHuNyRPIxD3omp8qxIzES8dFYhRM9RABWUDggRAQAADAYAJ0BKmAAYAA+VSKPRSOiIZv73jg4BUSzgGQY//eJt/RO0f/KWRH7YRJrwT+WbqdyzhW0gU65/leOXUDWKb3B+EEAyJQaxDLDlsuRNjkczqyTMpj6D2maC+jA5NKa7ChsXRIAx+eolQEfhpm+KFWEV+5xwlsmD82f48kqUgaTRyEJ7ozUKqbwJNL8IvY60eY/efu8esHVXnuwcnCZjRQzbkjc1D34keZkHaHAdcuoWQDoCY/4otVnA614eXc1DCLIW/fhJ43S3gAA/v4G0SYYIEjJbcnxdQbt7UKtVB/wmoyOwC+0B6wvtvbxhGHZTOMZQ9WWkBEPehOlw10axMzpNHemrSXkCfnrxA3L9pkRHflclYIqYPUQqXuaK///hi4AIRGCj8ANABj0/xbzl70vmS7qcgnEvtsyl52e4XrnyMoKYnw6mWThApD/vKVw8FQOE/LonSMvy+/lbWt7LJ0MLn+RfnPMT+cPmf8T68OHmrvntfLCWVp6D5jlVcayH5N+oLiIvXaXts3x/+hDapN8uSH7YW4scxyxrrIAJw3yXSUgv2ZHOOlLGmJjDDZTvYnGApNDZu+GHiNEF5cS2geq9muIOeh8MznPt9iTFB3+goQ/FSiLlNUhJZgCpRnA5Dop94LJNpaLUFeftHj10BwaQy7WloHSIRp0E1z/i3G7o5WREsmD9bRm16kS1KGTvJv/L73JdQkZ3P5fMXYlZf8SK55nypsakLg321/LzQaVUQEQAAdfk029UPbvVuTr1y0KlSYcT+Tep9t0s54pVkKSNpANWMRlmtD0TK6FYmVXJ5woIfEB4gRnopznJqJbbVbH2Wxteh01V5JHFzraeHji7sBGRw5MYIsKfDDFFWPy0Witdd1Unmoqs2YPyiiVam1ja6RLeXiftBb+4I/R4UiMb5p4ZGfo7MPM40x0UBgN2XbcbR9eG+f/5fC3Ml0IZ5DGHkjyQr3KTYv9CHyPYGfMinrf+WjinZLwe2E1e76LwVhwkyLqtsHZcBTiaw0zNv+8pu069ARbPz1fXbdNlISyfndADw8IYzgJRinfovsNNqztZSmNyucNYV2HUxwDIIC4fdV5/kX5zzE/nD5n/E+vCoQcv+lrrdnIrGyul2Zso82K6/napUPnupOZeIAbzjGOum1bMaDm58SWf+2FuLI4MqtOGv47HaCKXRpVuoPIAPdeWz5x6FVcTmiBSDQmQQEJ0foW4b7U2go9U6MwBgUet6YllYAOUzfYnWDfS7W8IiGxXtnGT6mw80PTZBcTpXeGN+5g428gc0KlDMY73+1gSmZBuS3Y5U16yVf3IFNsduuAFErtYItowqFdGAy8EYGLr81pYRIEfsjTKDxsmA+1qmC6A6h5e64LyWxrNg9UzccmDnMFQmwl4MLT1t86GebqV8Jxxfz1rWseMQjZgrO9piGObv1a/JTQnf0xm4zeWAAAAA==","1f382":"data:image/webp;base64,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","1f3a4":"data:image/webp;base64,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","1f393":"data:image/webp;base64,UklGRn4FAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSKcCAAABkIRtkyFJMV7btm3btm3btu092bZO3j6ubYztVlUcurs6MyKeZ68RMQHwX93plR3R/rKTVIEP0OfDQJGKh6PFmLICdbejZddocQ6g38dkyWJDhR9yCFI/BZWmNxNjpoGKjcVCnEKNj4IFKPwXtUaVZtfFjpodfZhtMlG7uYdTFhuS/JCNTZV4JJpch8kUN5I15rE4haTv0svzBYn/KkSsfSaSd/QktdZEhuYOOqGPkOmrLEQqxiHbxBokhrmQsXsCgaPI/KquPJ+Q/Y8CWhqnoYAZrTWsNFFEc7OqwLsopi1YSfEIFDSmvILBThTVPdqvwyjuCWu5XqHA3/NZaJiKIqe38NHbQKGN3l6yOFBsexaPZSj4Yo/Tkp3yWCTZfI/QTLkyQz2gk1sqd0fwXiVepuQ64DuLTaIP2cDyJlMacw/428Uui6MP+F/0rySRpUFl4FU5HgWB4pmGDMZiUF8/RYL0ZqAzi43fhxyg+RC3Y6B/oJOTaxRQLB7OJ7os0Mxt52ILBqJLkWlMIFB9zwV7USlssrlGpSOydRYg0pcPjiYykNFF8cKJLGOERSiUOG9yakKgXgSy7q6vRCTy7qLvPDIvq62syewNaJ+FzCfrO8QsPIe+U8wGgv6dvG4DwYGs/hSkkDORkbM5kFzExxwJNANvsZkPVLNx2Qx0rXygtA1YXNxEZz0wgdkGDXMNsIG+GRTsg4ERNI7WF98CWEG5T7q+VwZmUOCZnqcFgB0Eb9FxNBQEABiapipjDHBUAlXeq/lSE8SA3NdUXMkFggCMSvcnc3YAyALVXlt7XxvYqoMse00LJ7MBX9PCBX8AekZ6i+gBnCMs7PEP8hz1uJgfWJ+z0EcBQPfw6P7AvInh40uIEihYENgv8RZXH8TucPtv5scDpUFKAFZQOCCwAgAAcBAAnQEqYABgAD5hMJRHpCMiIaK6qPiADAlAGUQ+banCjbhH0AP7X1Ge8S/uP+xVaSygEexbWsDrgTiYi0DavPD3vuRXdNZ9URtq58ZxOCrT15nsIBi/hxn2mcwkFJGgC7T5wlsRNGssk+ZnGlBMAZ1EhfB1PuBLpj580j2ssV2GIBkfGYGPwMIGPyAA/v4G0Zv26DH2Nr6rxYFKVllQAGxkydMvakrhAHtAtkaV/n+UFWl4aDpDvqiObf9IepsVEr/vtq6mmkoBPgvb8vd6gADat1cYKf2dVo4dwTrbF+za0Clr5oFgyjj0zZmxY5o8vBvGsqn2pzDx5NgqOt/6olrleDCsh+c2hLaldsvi4OjPnteMUGHHpd6eD90VXxwenfDmf1u7bbo62UyCEAAxWhTg1NrnHWVQ5yAL8VkKmH5g31v21N+cd/yPokFo4CBH4Nlrz87m3PupKDY5heZkBZ70d8m/Zg/2U//9K9//lB7//yUOhZoVq/oEKZqU+hY0Ob4polhBAqTdaSRdueGQOR6aoRruI8JCN5dfuaJK0wqrbSom3k46fNIhbfX01EIP0tPNbbEskXese6Cu/sKz+teWQCl/xVlBpewSjFDwQ0L9I7+boqN8NHGhseIDWzFYD0roYUl8jZUtVMQYCDYBXGUJKDDdQpLmtVHZeTFOAKGycpfSUL2DpEf/TudQOqV8VBfwkp14gZTOqPciJSVE/0N5K9YTd7+iS9snHzuXnpCsuDziP/f3GwGfRZQ5mYM3vdJF1HsAnKe7+9Ryw2jEqDDwWQ3Csn90SWeRFxYetHMgh3AznzLzN48f/RA1qCbFHCIns9ZbmfydQ0QC4rTF71VcV5sn9OCM8aJl/pDnT6/r3L6FUzd/mRNXIH1eI5rn//TG/+xmP/9kM69ohQAAAA==","1f3ce":"data:image/webp;base64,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","1f6a8":"data:image/webp;base64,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","1f527":"data:image/webp;base64,UklGRvQDAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSHgCAAABkINts2k7c2116nzL2OqM2k66a9suY9u2zdZJdW3bNxOeWefM36WJCEduGzmSrEV7863DzA/IIH7l1T+66p7uWxdImPH9xv/kx8utrogkscU0xjjhkcFCPs2GI6hVcizZDs25vSzlmCO8lx3g3U9omdMjuo3Q62AEXhV9RPB1BaHX94SXOGmYgUeExC487McF6gCf9khDmNo6k5QZZIjzD4l1Svh9Z26ba8Y0lshXooKZudfMbJHjStSwse6NIleVGGNj01nkjhL/zg79i8R5aVjmrBK1zGY1uIVl9inxnNmozm1mAxKV2MdsUN3TR9iEJUqsY4vGRdiR87TsRjZLrhKB0uww0c1WJFPJl2zDZOuw1ZZwhgouDYxeYxi9On5g9Dp7DL4mM7p2hxn9TcfL8NVhP7y0sR/+f8IfwVda8R5emrmrDl2i8PWFJ68+uLAvaXGe9QKc8K026z+qmVabuzh534X7V04VbojQ03Zp2DMTXeb3q+Dlx5EqP2Zbh2LgK+93gPeyI/qbfMoOviYTuqOz4P/nsxN8jSL02uhK6HULoddneLN455h0mcBfyVxD6jImOxKFx/WxpaxRYqkRw8lu9HfmWXSPEikmtC00vKT9RImDBrQEk8XMs2C1EhcNpqC/ulHtVuKu4RRqVkeVuC7/kRsZW6XEKZMjlLGlShSJTDK889LG/MVHiY0SE6ZLcFBavNaDIsXJiPDSIP2qHR57pSEUj1kSsYBP3wr0L8JjtTT0zsXzCaPXyEH4upPh6wFGrw5X4HU8Dq9d8phkayDe/PFRMo3g4hTdYJk4AozL1uc/LBwEvAkz/mv3PKnunKgs8SEZAlZQOCBWAQAAUAoAnQEqYABgAD5hKo5FJCKhITD6GPCADAlnAM18s8kV3ksAbywRABY51cU6deZe+jH5AovzWvkYYnUMXFAi4EOVWfXMrvO7EJQ7r+uKQeWDX4oSVr0C6Q+yQAD+/PhwPdPeC3kc+L6SVVm/+EkciRd+4cADPQ02VLb2p81l8Ls73/kfgznAJ1zh/iiV0Rf0Zr0xh2vzjekpefkPvWRzMQaBhTmmUO1EMkIaCuL0z4AiqiARR/FaI9n/+cyojO2jvINuXRI2hIOA6LKS4XG4Cnp81rIAHERhQXdsIkhKf5HfXeMFB18RI6G3l3F9PkU2BaH9xKEuwOFn3Eiy7gOfan9DB5EL3lACQyXVCQVQqsW40SqWxCqYckX3X9zU299d6PXwfVHZbgAu+tyaSFFaAxSfl1dIMOY6Zxqw/Kc6dEYSrbN6s82nFWNZQ5W+/8JBrTssAAAA","1f9fe":"data:image/webp;base64,UklGRvQCAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSGcBAAABkAP9//k379i2s9m2jTGXLZuTMW3HZq87urMx2bbdyUbsvO/6+3z+9/3/rnsiwkzbNkn3B8AQwIFt1VC2HPOGsm+3K6SeB7ugTLiaAmX1KT9IIy9kQlnWAiO7p9Wa5njKRzKwwl0uAq+TXOiQJL/j+2RJ+yzPegkinvJbtrqJbkMoVzVN8rK/xdAqye0WvmdJzjZYpHwg+TbWomeR5FF3AMH3Sf4ulEdjxCqmaHklABijcCvgd14UzNQB6Z9FwqsooHdJJBxwQdBdUfCnWJw51somKb0WuIHKTX4XSbma/B+UPgodXaV0Z9BtSv+W/jun4MQEte/pwA/UTvw1iuFH0aW6neE/cc1/1nxmYsLsb+CDwK4uJ5koLfituBeyQbMx8CZJ2tblFBOlgAq/EQhsUNmA32WS9nWZI7KscJUNbFDZMtzGLmOsLBkmskW4yFbhdnYZ0lIGZdmpQCjHx6EMPGVnV4sDAABWUDggZgEAAFAMAJ0BKmAAYAA+TSCLRSKiIR1UACgExLSG28LIlL3ACOVK1T97SUG0y9j9HhBU0/EM7MAUrA2XZSr4JVvkDvpz46H55r0PPX3JzYtTmgK8+UKgw8dEkS5V+zkYrnvKhDtsZccWeXPIjKdAAP7r+v//kaUkjXbsWt+L5Y/QpKV5ZyP8BdHkuQp4zUCNl9vLZiYUPqMoJO5sypmUB4v9iESFkKT+c7dqwix0/vist4v6D//+RA/PVoYu6DFFQJ5a5SpICnaMoNnbHRwUr9ybyKn8Gl2l+5uG0PjLoMNs1jYAQ3bYURpWfMTKU5wRTTEL9fhVIK+HVH4c5fS7IVnFV/pvvcPJ3r48r9lJ/ruxaPC4NqIewuqVhbCYJJThscggn4KKOlMLkI2oKWZswWead2rW8s0cQamI2gbC6T9eDcgOSgQC2xJjEmwNZd/CVozjNpiWeQ5J6hkjOqyWmr9Y9o4QBjsAAAA=","1f3e5":"data:image/webp;base64,UklGRrYEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJkAAAABcFtr25p8OX+VDkaAOicbZAfcV3HpdQSHKZwSWi8Dtbv7938lEhETAK/WRjvrI+J1J6wB3PrhEX1fh4q1jxy2GCbTkUsDphQfCUyxJpcxTKUjl6XPDaJifbrJR9P6tCJeMf/0SPbEy0DIH0nPCp4j8a4qdeUpdZPj3/+/Xx6oO4ypG2WpS8tr2lYSuNaUrZwAIGdUqtS0BAAAVlA4IPYDAACQGwCdASpgAGAAPmEkj0UkIiEZyL9sQAYEsxuAAdw6p6djRnfeWR5J8Uc/nQHmJcb/4bxAP4B8K/oA+AD/Afx79IuvL/APQB/AP9P6B/qA9ADzAP8z7Bm8o/xP/TejNmh3926sddD/ie0AuI29Z/GfKA4desSpdv75bePWTc+0EYMOB2ptQB8kP8z2Eweip4BFohX2diHMOO2i9Kii2Z64POFIKF7qXQ+4WXWOZg67a+QDNXlIWxoOAbG4ugcSPh0x1xxAu3QoDz8BpeDiYqYnnribsxkSS/oQuF1JpFpjwU8ofk4AAP7+BtTPoHuP2UixiT94ViHVXslUVQYZIeRjepM8wSBqdc94nfR9Ni3AaynGzb1VdXVf2lfm9DtNGF2cgOOtYTjEMGmqABo3zbK45FndGcau80ZXZwN+X1hce6DjdN3DwGtV53z2hg//KdNjvRP/Z1R/81h0OnmH/+3Zru3T1XSYW10zg39UM8LbCobHupBGgAI6tZL+rZ4wDP1NQFq5WdUoY8HPaZG1k4v2xr39ugApvb40zXyVxRvguCbJgmWwCOSulUQmgA2QS1oufOPcpT3AqNdcLdU56JHa0FI5Q+muDXfPmLFwI7zbDCjdISD7hW2Cpg1FLvQIO0WOeLI/g/ZB2PZs5SjTdm7cJIKGP+oykGIqaSVam2A848/nk+Ol4Lvae7RdUFudE/hy6QzGsxUYLoIoJpKC+45zWjW9Ztgh/BGGufBmT4etjf2JE3DJwj2zdktflW7cppJHo/mr/qazSMiABXoFmk0kp6MP1fwyLRaXeNjcfzC25VB6C1qnXxZx4HEOsOY6XxBHXGsS1hlqJvf97mV924Nw4iAa4usKkSN0UrktRgtTLAhZ3kclzy4oMyl0F0iQPYBSfBDs7V3X6Gx5FAAbCnduruRK85FK/bASlH7ec8herv6udiGJZK4CDbxe3MVj9aWBARjb6rd/IO8ez7l8fXYT/k4xMTeqU0dvaG8Ogi4XML5GSSKQtsw74fHeI95g6bxLHBVHynyY0CwTOaLc/JAZVBjAMF6ebeJ3UCi0WodZ1IWyO90fdomd97iTfDy+tDuDCgVFQXrXgq/HRhtZp+VqaTvo78l3++X44hDrO7WQnJ9OWk2Ubo7E/RifJ0SZGzjQ5I68YmSYzeBOX8EaSEuneESZUjZmVVZpanmKqJmofFIgLk5NqG/FwFRzRw+EgMm22yFWA1OnYLVmaVlyzsee9LKeolvHB/usxF8giBmSrcgBXgeh9Q8VG+Mp3zzrxZtb/a5qHBy4fQ1id7q3gaWL2KcgnorIHoMgH9yyakDjMV+HzS9/P2XR2GWuewgLc4faDnAAAAA=","1f519":"data:image/webp;base64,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","1f6e3":"data:image/webp;base64,UklGRlgFAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJUAAAABcFpt27K8uKzhjEH7E/yRQdxdlnAWcKvWOTTXpvX/cSc9nYiYAPqo8jbXxzvQ676fMknou6F5uyOemr/Y+TvoW/xD8g7cSkTsHTmnJ+kM2r1B7B37TZUGd3cP0DX26JZndMf73///D97QnTl0myG6VhydUXnCtiGKY2OIqIesSO8VXG36zGwxnUL0o2V0RHM9FBT0DgBWUDggnAQAADAZAJ0BKmAAYAA+XSSPRSOiIZqqrag4BcSzAGV22n+S/IDtEtc9d/KroxeBzOntSyAeoDbj+Yf9lP1093vTKvQl8tf2aHBRGycKNOLNM8v8g8soGUuhYTVrTAGfEreNu1Zt2J3Rg8L0JZnmfk/tFTpaMEVek7muLAdd7ap7iW7qYG6MN1VX8B7iIs3ep0wMHVekI5MDMxDnM5tgggmp7u1hFAQM8IXNQeBILNzf90ZxmeV2F3+TPDzj9lYOJBSs0q9bUwPocusjDk0jXvtu9IbIAAD+8/v8qR3uEZlmwG4NZdFmRoUkzpYCnAATtlr4s8gRK96bYZmcBaqBYl6P0jgL3QJfQ9dfNJtU0EtazRy5Qt0PMJp0we5v1OPqOrU5Em2hGxkRT/QKGxyjPYPaO8M1lPchviG1hWJ+vJAGhuoq4FXtTU063P3JgoCwbSpdWAFYIu+hDNNrN4QW2e9xKfvlBqnKEV9dM6ZoJlN39IBMkORD+fml9eJyi1GXFe1/T6VPrlZBr4qP1tvD2WO7VwGu4e4rN9mLL4Qqi0FnN2tgpjz6UDGsZ8ZnETv5+JKPEJSb73NOVTsF1lVYByeSvmdYaNqlhIGgVWFKZ5lGFizRmobNSn+xTRbad3LkCoBrTzXJZvYaVU4FyWs6asluabgiZlNkJ9M/MLWpULq1qRA+F7PMA8RVmFcWOV74Am+Lwo+TunNxC6J+/MZ7W1XqAxVnl6YrFil75cAn/fLgTJZkbbzOVIuqa1Fx4gzOTpSziED8sQUVMOwaz3MzogxCFLuPCGPZL43N2HMXPQCtDRHg7SXYoQ3mObggvTPG/7Caml4A0Ac7eyPB92b+BWqotgUhPiI/gdG+x9GIL2wX+q2/xzlZJe3QxDca3x9zmv62X1LXLzKx4RpWse2Aookl3dcCwLg2b9EjEzlIW+cq3+wvrMmkbs6hqu70cz5QI12aMfF+xSPP5gf5HYT5miWh4Y2zb5LbGYdVvXMympreBzIOOWwVVdD1aJ0SvqOcJGsuwZiJOKFsQs29ZN2Vug1iX6OkENbwKOhmkAb/IQR+E9exWIr/DoaMpNAfQDeo7vql68cKfobsWZKLL5HTVyuf7Y2rpBRv1giqjolqojw3d/eCuTsNlmw1vHHPr3nAPlsVz8eJlZYE6m7yTibhGBrdH8HOVHfKKTAPN2z9XoC86rRwJ5Ahf8EWbCsyGZ9PYZtkQ0adTv3pWOIYRcQ+LeFaHdEdBG0e2HgxW4jc885xGw98OwwG9S/8xbw4WpwUSsIo9CjYw4xY0+P9eBuLH4ikCbPzPF/zVtJndrqIkDENBgyPyKU+hU5d3d5mJSyMdsRgVr7mSDGIlg7QHxpjC5Gw8uBllynLGFs8ei4OHUb/po7gOLpVZaWBsDsXHfJRUgDM90ge3/ytPSMzspANrgE0VWXNun2ycpqh6T2q5Niu5WtpQRmzMeaGWenWvt/lyiG8EQji8jGE0EnTXTx7qfE4WqblyezV0DpoY7rwyRHg7v1OMheCwE9ml4NPtny1RNL/havfnM1Oh9QOTcfqnwAMUVPK37MiKNH23zsAAAA=","1f30f":"data:image/webp;base64,UklGRugHAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSIcCAAABkKxt2xlJX3FYGtvY27ZtczlL2+bK9hxE27bHnmkrnalKvkEh+f/3ACJiAkhQz8gNp14n572pVtXqN3nJr09tGOkhmO1nnMvQ2Mg3t1b6AHh3xQXYxEDsTq9U1vmvFDZdeTXPKot1YSYLWrDJLoPzViULXL7dLtzOJhY8Z7xYA4tZfP1xF4HOaCxl5WJR2mWyrPp1pxATG1ni1H4CbNJY6qqxph3UWfLGOSZdZvnVtabcYITaGhMOM8bfsw3byiibxho0SYPBP/sZ4mpkoGlOI/IY6mUDzjJWfUlEQzUwXNkpkjcM904EuxmvNjasVgogzrOH84QhbwujjR9ThT3UHQa9NoRNRVVoDXaUYc8N9gXXiyBDGbfi/e8FMN7+Xy2yaCIayMj9bqIL0Hg+US62S0Qt2LKoJ2PXXDvA8fD76NaloDv+Cd3LenQJKrrcALq3OrpfjL4Fn47uVwDdWxVdbj26hI/oXqagO34P3bqt6IZ3A6e5SMGWRZSF7SLRGWzziHpD87uJqApZFBHRY2Tb/usPTPH+Rx9wvaCge3DNDWZRUBVag9ENVGsopEPFVG4LRTcxbaEw7Y2IMm3h0FYNjzaWwr+H5zZF2KkSza+OkdB8HYu+mCK/guUiGehIQpLqNIL6/cTxow8ZO6IeRf0wMnpaCwZ1Fhm/RkOgrSYzlynyqWvI3Gl1sjXMJrOH/5Dr+3Ayv3eiTGn9SUT7MU0W/bqTBF1UKcevhSSu77omnv64Mwk9PE207HEkum1bmUilW2wkoXVhpij5m+wkqWXuy2bzml/MtZDMnu3RfjP80ds8JH+7GecyNEPe3FrpJZiuEetOvErMfVOlqlVvchNfnlg33EWCAgBWUDggOgUAANAYAJ0BKmAAYAA+XSaORSOiIRo5vnQ4BcS2AGE/AK3/D/8T5wNcft+9DoHhD/QxwIPMP+0XrC+hz0AP266x70AOlA/sv/W9JnNXf65OF74MqJhFpYmd0z8ZzM3MUNGOUT/2XQTJJWpRH0USfrV3coVWobQInZww3eQLfkqCvIlVvi9+EQB42XuPZInH5e2RUuPDLiVkxWD+LD02mHmdekzWYqB1dG4sU4p47DtZcgKf8HcCykKkBNkv5Yz5/hlsJdd+ok4lSCUUL/PPRpQMAAD+/Hr//7////f67//v0Dp2fGgLkO+VD5kgtMaxl9hXFEVFkgHTT0hqj6dmxt038RiOeajcVdlu19e0lct8jwwVNQT1mZQejtTPmzEHuLWHsBQRfnQ8iDY3T+K+qsDMKzP8MZg91F857LFbgFvn58nyg0eKZEUT5VzxiXBD18Z6souT0JrF7vQOwzxzMUQCF4yAZ2e5wjQAO+QS63N0wmJk96FLIO9MJ6TzVvWd54tbJxP4xVN9iDsqFloVV/y9X/w/6UFFfaCAln8eoA0ON4E7QT8nSysReLTjeQke8+v9VWwnMDLcKzeourQ8V5wSNjTAvmP/WV+x7gAElRRC5lVBrcZlP6rPkRqft0sMsSmv2WDlC4gxO96+Y/md0rEk+FuPG1fNDFAuCxLaRoKEvPc4s7hqKV9EQ1qh0t4Aw6U8nec9FqCG4PA2Outtlau8mKSdUYExzakd4enYIz8H8Szp5ldS425TF0+4WJeXx3YRR9SBuNYq7MqAxoJAet1IteZfQNUy1ttAxrTAbqM/DsBv1ZbJTgYfi0Gq+Gw4frwRxjd7L/wHWI7pX8GhJSo0sHOxg+l2N8FQG2WKaHMXjYiciL/v5q0RBLwvfh9ESRsaTLvCaQvhEgykUviD/8a2vAR46e9lKPWWj99Pi7ImjpvRMa59+zy051I3RMKQWvXGZDuenP6LWUoa3PIuqA/Xlvm5FjnnY5iC+aJqAUpMI5jXkuSae7gWxK3NghasGqEr9cXdhY7IQ+AYxLV27yhcPTJ0mX6EPoZQgM5F/PQrtZlRraSWmTd0RoeuKX3hyFcoyeaC/KHVVzRvvR4x5RL3+GxtrSeStji3lDHgNF7FebsbwO0I2xKrPmQJvfkE3lCaSbgzlRiAYXlr2QKvzkgbG+3NU0UjbPlTWAjpxiexsHEbnOPfNshodTujzNeYC/uym0uQ1vwh7SJknL6GxtfHDU9HJ0YQlbF4Q948Y1g9rW6sjlLtwXKkIdA+jF0Zf7L0gVKzy+D+eYj7w3tdGcZO05XsO7F7Lij55zynrwgEcYOpTVjRf1KFUvQ8le3z9qwKF6PVCcTnRgeeHCh/zSPL6dhgbQojhv50j53tfwN3BLoPZnzmX1jt0u7/lXrf2TC8+C+R/jXOAT2cf84/9pYqz4s7eOXP+TwieMP3B+4IF9biGiijJONbMxvADIFJNKckaLsvIt/iVuES9vpK+BDlM4VGdQtv2+juHq0N8E5nVJlAeW+1E29YXaNeva2NYrjOrT/pIJA4xVZxQx/c7ecHqGMBS5V9oRKJ+Vy30H2orZE7nhmDjaj6w3ajhUCm/SWEGeYIZTR+ixiQgcCvcsBlGUc28EAwBn+tNSv7pta0OwoDVBiuxBfjzKu4r6lyikHGNwctbW9xjr7RbHbvW2eeI15ncXLgWHw/q74HjQ3UF+uHDE08+FOdDK9/5s0aic+FTw/XzQNRljMBvSsWPArYnXrQln9gP/8iZKZ2QId87ZifbVdezwcrMAAAAA==","1f3e6":"data:image/webp;base64,UklGRkgEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSHIBAAABgIP//znll23b00235dE1WuOt2ZxuD7Pdf7wtuyY32XaX9c34fb9ZEUEgaTM7/B0YZ1YNMntGmEqcHOAoX41s3mNwz7gPzcwqruAhmTW9FGM34VG7cUrEEvfDkwZcKaVfcAHPcFlhRKaQVXimTYkCiVwa4QU6RPhp5J/Ai5wVaCMXPAMvthiLmVUDcCGzx1whLvCWynsMOBr3wVkhvmTW/FeIC7ylEvcDigFXnivEBd5ShawCoi2JAo8VQtYhevkKcYG3VMEzQMJiLO4K8VoqxBXiuFRIK8R3qVBWCGmpjPxDi/eBpMPSMH9D5r0DpG17jQJxI5fUu4Q33zL1FjOol8ZC2yjXGsIYC6FcCPsKykhKOelr+J0hIG7ggnoXn4HfKW24Q6+GOyUh7CF6sfv+yyhREOglCImPJQBJwscpDa/yvr6t59mT3zo6f4Ej+a29refp6yv30rhLKU8OZO3nKDGFOiCtRiEaiIvsol6HnHr7VlA4ILACAABwEgCdASpgAGAAPmEmkUWkIiGVWq78QAYEs4MUAH30uHoBbIH97/EnuCyL+fDGh+XOx2Af4Vf6l0dbSz6D/70rk2T8QHzq0tMjAr6RuDeLHU3eP+oCyx/vAaZTZtnupSgjZGW1PWvLCI0CdRB7uNUA4J734EwXsHzaw2mEVh9nYOm9MLNdNuwuxCgUG5veKAgROvDnnN9CCb8TsIAA/v1uT81Hu3/9yxBJ/Ou+DiS/y3cQdYKaUG9c/AWa8eETq2lhjz/67vC70XNy7jXHqsPHby6SpR9pb/IN07VxzWQSzVVViAabWpL0RjkYN1g8Km4BxVPD/+n3vAXFIUY87P83i/aw3TCR4e57EGj8uwUTc8jdx6j7XTcFyHN5u1uScFof1yIS/FDoJa79VTEkudyul1Ti1vTZmMUg/c/Mp2GEwwgNN5DhFzBxKBmvH1n67ukof/CVJniaTgOazgjKCUKtSRxvY3HOZ6En92RfbQtPHcuyAH/m237md3NOyLGY7o3E8Fss4NRQN65000o0HAthtqvWos9uiCRPNkfWTJY5rhSd/ve3hPRCJCkZragOjb831E7uugUIB2mxCRoxuYVQoKZcsxbOZLFRUXFDroyfx5EIdt4buRl7a3oAyYsXH5Ld8+AjW818IxBVDno/FfZXIilx+VsGP+oHS+t9yIa3kg4AI/4rUwKQ3kFoQg4pA5ijsBRAydBE0/VC7Fp/zPOGAfGLbLpNtE9G6wT3Lpo7/0/zMhG8LOQ7PDXGRG1nC1sUsvIEZvDvaiAK3o8FIzgDq1MihG51TAaOvlW+u7Bd1S1YnyrhiQUh8Dt5EKn/bZHhkaRB0j8hn50f9i7rdPEyEwh+tuJovE16HZMW6zyRLRhA3wpjutMa9fIB1h6J09zkmCpACuuSvtt/SRWrOAAA","1f3d6":"data:image/webp;base64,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","1f6ec":"data:image/webp;base64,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","1f697":"data:image/webp;base64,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","1f4b5":"data:image/webp;base64,UklGRqACAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSE4AAAABYBRJtpN1xeecJEU/8AXAV5RcvH0G9gpExATgBXBOhS6ZJU0ADpe+oTdtFqKLv5q6SnX03//fX6mOTV2N6s5g2qzDJo0LgPHJ1MR8DwBWUDggLAIAAJARAJ0BKmAAYAA+YSaRRSQiIZcZBvxABgSxgGXRJ7+A0PG93iAP4Bu/+cAPJdmQ1ex70sU4uu9Lja3toL/54HFNkGGrP0rI/7LfurmHDeK4hZubBldNS25z46re+iMv96GPn2kzP3fumCb/cOBCwo/7QvSvL/t7NlBsSE/gVhdneLyGJ6P2IaLRAtqsv7SjWzTkLDKoAP79bkgAArv1otWeOBYeO5wAEb1s+5PhWu9n2Bf2lWU7B7EMSaMRAx6oRbeeuTrzM1MOMBKNLDBxbVx+toEr9qrcBrtRQzwCsQKf5LugP7itlbrD4VHmHovFJ4qsjKhtNRNmXT+luRsZKVdyzZhLB96kKy4gAl8GvpgMEwzVDlLDEfizx+R+Pm5wZjfTQb8CiFohU/DpfQxTZWDgY7NZxSU+afzTYYkg0pGA+/2y5PCfa4bYHWxV3fSR78KrxI/7shdxouUcDBJZHqKoWALxVYNBGGs//IbHw+eZxol6KM+9GPKkuXBAJLKPOP6pjYqS+AX+FK4KT+g8KxvDxgkovip2+cApqCxZnCJsUQpsGREHpKqc10XxmUm0R+4jBTZBBYna7I30qAn64nbuFpAlcfe4qsSduelIBYVvqM1ZHHfDZ2oo86H21DrItjNwER50vHRg8e3sZFRAEG93Zih2kwC13CMlfbN255M4zD3lD6nwLQOilelEOVZZBjwPa8lgBC9mthtSKvB8QYa8PGWbNlgBfV8kAAA=","1f3e9":"data:image/webp;base64,UklGRuIFAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSHcBAAABkAMAkCFJdbatyLZtRHjbtm3btm3btv0f2vbUY7pmdqY+U0RMAPxOPXrtOrO5pbXAd+DeM2sbWHBS9zX+ei9ept4b/PV6pArGgVlVDV6W4q5CfQnlX0YCQCMJ5Z/6Kwmafh81KZ3paqPA7x2Kr5hB2AcUH6BZTPqM2r1flTYSqU1hA1KTKG5HUdPSYNJl0tUgidSXYHYAtd6V8paEK5E8nzARNf81k/CGpnCOKOiz9vCUkeiKAfqKpqMec0UTDZAmML6viwmiOPVuGgsCUZfnRLBLtUYgzNXHI0LYZ5VOG4t66gMJ0E6d16EgHqc7mK+GVAk4sT6lQm+gDtUfOJxQNALIXRgAh+MKRgC9Dgdgs57ytR0orMoCGA0QPS8AVvxbj1u6Svb4Z5nn21YpPqan0jPINwDYrkHOAZzOI28m25C5jsi8/RPu6iP3a9i7xd4b9v77/w/wEnfSQ+4eLONuSdQn3j5GQK1PnH2sCQBRS+9zdX9JBAAAVlA4IEQEAACQIACdASpgAGAAPl0ij0UjoiGdWI9UOAXEtgBe5tO/RvyA7ayn/RvyP/qv7D9Mtuj3V/KLoWTu9KH5X7xfdr/M/Yh5gH6GdNXzAfxD/Afsr7qv9Z/ZbsAP236y/0fPLZ/Zn4S/2a/aX4jf1yzSb/Dfht8teKzDC/EfsA4SeQd/FP0n/ieqA/i/6AXlRMKPKbfIaYeMU//mOG+xGODpwmc2KX5ZRhkkRspziTYSpejGmiK5siMDB/KkJsXplZwsUewyTxJk8wTZ6o/z6s/lOocRVWjKXxyv/f90cslHw3U8KlmjdEz+XRu/vR/5XHE8uugwM7ULi+E28rohxyZ0iVze4xuMXmn/HDsXbefrAAD+9qT//5G76btr6RPDvqUmJom6Vii3mqaOe049sYpjbmcP4XheSJc5DU3xKNQquhB7+LfxDAMBbxSZLWSicJ25C0IlCdvgIQ8SSZ9JuS4uLzNI//FBiAQ+Qmxys608R0JEE9/nO3vRKysuGlvERWlIitIQqWLpQFb51UvqG+jJ51Uvprkf2dNR/jt1Sbxflcsh//uoe1UOV8lQ04VzM2Ldi/kNBije3BfdcufjWUhyrH3wiH70Soj2hSG/SeDAfOjW6Ndk+i4YlQkUhcHBYaOW+YpjsV11+o3WlfyQr/Y/LE5+p/rysZA7T1pS5XdthYfz3Cg+ec3DKE2i7oxrw6zxj/Pod4ythEwizbnU70+cM5uT38stwkUEuFIdJ+YR5IZJjKjz90qjzOhnsDmmPXc9QEtn98moWZTRcKXJhv5XEAxYRsv/O+cJQogeTgktqB500jqyzhmMcFydn+6B2kKa4VAD8mM0+85tE2lheNi0M2GzwKR/T0YIuxLvjugoRuFkHcDrr5UgyHNejyKzypd0GSoIQSr2oemsvVKxE7b5pC1iPOl9qAylMfB5WjKj0AINxYpPZ7gBWciiY519bvyj3UOTDfyuIBlCWlNTSMZVMpJPAmxghJjpvL8z8122QchdQVqQlwR9KLhrtv3EDCen44IGV8LyIgKfza+7ZhOfwsCfW0LgLgTYwxM8ZXCrFZtsOKR9U58zmWHH5ZwMjDLQmUm+oemrefnjtcffRFrup7a0wGUpmUfMHTb6GTKL962WfudrvjLJB4cyvlABSXz3r3a8xUOJRipCQDp8zKrqcF5b1LnUrj7AhwNuZ5aPYb/SryIH6L0b3cRTsCHhJ/OIulEiNypMZRivah6aoY/y6adFHYDye0zV1pSlLewk7ZwGd44ruU3e6fUooXDpX1u/JR9QGuYqGEsdgT3vmcyw4/LOBkYZba2H935+e801UgDP0uMjcvyrLANBCOlEAtHxkK6YeO2Ax3UtfUDinTB+r0jtMkOaITAJUdKmY+GbUo2W+NVqqOJAQJEiYA7rcNBjZ9mev2njTvNOkjsCQsXIbTdGkkf/VCcP8xdK07f3/I7E5W4AAAA=","1f3db":"data:image/webp;base64,UklGRhYEAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSJ4BAAABkINt27E3T2zbtu1kwvSNsTV/e2yrW7saa7DV7WTbtq2nfN8v73f36NiImABS27b57FIe4XbW7zAzH9QsMPkMPuU/nmi2xhO+7i0LX9MdsCRv/MzSjwY9cRQvfWNDX68LwVC8xMZ/3JhoOkvtMK/t16VCU9k1X2QFD2oWZnHR77Kip5ptzOA7+JwVvqE7qRax7h0r/njQS6XUjZ/ZhB82xqhSvPSNTfp1KVsBC+0Qm/qgtkY2zWfY9EebrYyza77MEC/r9sa46vcY5oNBd7mAudcM9dlYsET5U4b7rkso7A0D/pIqMsSQJ0RWMa2IXMZ0SWQdpgWR5PeI3iWJUPLiVzRfFpNI8i6aGyS9Fc0GuYyPWJ5HyFHLZySvysjI9UgWydB5JPN/p24k3cZUIan6LyurnUi2WxlgsZ2hbrWQa2Sw9XIH0OyTe43mlZhF4/43DPfNvnqLP1htZ9BbrX43wLB7f+PwGtcr+19KGXgJEVnMIJu1IpsVhr7LZoDB999Gd+sDuvfH0B2uAvetglpfIHvRQkRulVWwK1zpHxBWUDggUgIAAPARAJ0BKmAAYAA+VSSPRSOiIZnKN2w4BUSzgYwB+gH8AQq+36Fjx40EuAef072QXysZxHMBUDhC73Knf/4qzP58JTNFNg2Dks74rsyk+6OSNYnoReJG+QQ5t/cKiwFlr3hUEX5sqHKVDeJ5t6DV7p2bSkziXb6zW4nYxKNbP+kl3ihsXPgQepFrWP3yRn64AEIPTWYpPSaAAP76Fftt//99R///e8H+nBb6ULDT8KJB3vhTe8trXQcZbMarzIh0JuBc+OOId0MuvTjxf5elvg1qOGp7Eu7XP4mlCI7KpYBTD60whVcxLRZdZDwevTiPf6RnnJ//97RP//ercxibDA7kAESp5+Oe+PBuPKvwusMANgPBhH4o5CniEZPPZeJFyS7ZRECPFghR8Fia47cSO8UgHl8eFxM/j7Eh+4+ht9hqn/N7+5O7vv94/5/n4r6UkLcfsk2X8xmv/vhWAzKl2PKv9Wv3CZDOiPhAUAwob/r3B/puoILpvpAtt3xD+6Thn5PtR8kfBJi5s/rjvv/07xp0V4HIujNTuyu/X/8RET9GDqlN+8lY7P3WJoBKQpOSVd5DRLtVafHKJ4RK0IdJkvVcvA12twpUVqwmv3dNoRHRI1Jg8Z36vmTh01eeJ4o/bFiIDRZtF5I3m1Rv3+Vo/NWj/6pG08/exVAUwvyvSmCsGGKdifCATn7dCyp3a2rvK01nw0lfmAme/yfP/l+x2HX5oAHe3n36nSAiBnRd+619Ez/lsAzuy2OiCODKABJSWuaXV9g9nzDh04acrpHtmxsAAA==","1f30e":"data:image/webp;base64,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"});
/* =========================================================
   세계 일주 2 (한국식 세계여행 땅따먹기, 2~4인)
   40칸 · 도시 22곳(4개 지역) · 한국 3곳 · 탈것 3곳 · 행운 열쇠 30장(6칸)
   무인도(3턴) · 복지기금(내는 곳 15만 → 받는 곳) · 우주여행(왕복선 탑승료 20만)
   한 바퀴 돌아야 건물(별장 2 · 빌딩 1 · 호텔 1 한 땅에 모두 가능, 통행료는 합계)
   돈 단위: 천 원 (출발 자금 293만 · 월급 20만)
   ========================================================= */
const B2_SAL = 200, B2_FUND_IN = 150, B2_FARE = 200, B2_LOAN = 1000, B2_LOAN_T = 3, B2_RADIO_SELL = 200, B2_SHORT_BONUS = 1000;
const B2_ISL = 10, B2_FOUT = 20, B2_SPACE = 30, B2_FIN = 38, B2_SHUTTLE = 32, B2_ISL_TURNS = 3;
const B2_TAL_MS = 9000, B2_SAFETY_R = 300;
const B2_START = n => n <= 2 ? 5860 : 2930; // 3~4인 293만, 2인은 두 배
const B2_G = [ // 지역: 이름 · 색 · 건설비 [별장, 빌딩, 호텔]
  { n: '아시아·아프리카', c: '#e5484d', b: [50, 150, 250] },
  { n: '유럽·북아메리카', c: '#f0b400', b: [100, 300, 500] },
  { n: '명승지', c: '#1f9d55', b: [150, 450, 750] },
  { n: '대도시', c: '#2f5fd0', b: [200, 600, 1000] },
];
const B2_FL = { TW: '1f1f9-1f1fc', CN: '1f1e8-1f1f3', PH: '1f1f5-1f1ed', SG: '1f1f8-1f1ec', EG: '1f1ea-1f1ec', TR: '1f1f9-1f1f7', GR: '1f1ec-1f1f7', DK: '1f1e9-1f1f0', SE: '1f1f8-1f1ea', CH: '1f1e8-1f1ed', DE: '1f1e9-1f1ea', CA: '1f1e8-1f1e6', AR: '1f1e6-1f1f7', BR: '1f1e7-1f1f7', AU: '1f1e6-1f1fa', US: '1f1fa-1f1f8', PT: '1f1f5-1f1f9', ES: '1f1ea-1f1f8', JP: '1f1ef-1f1f5', FR: '1f1eb-1f1f7', IT: '1f1ee-1f1f9', GB: '1f1ec-1f1e7', KR: '1f1f0-1f1f7' };
const B2_CELLS = (() => {
  // 통행료 r: [대지료, 별장 1채, 별장 2채, 빌딩, 호텔] — 지은 것을 모두 더해서 받음
  const C = (name, g, p, r, fl, short) => ({ t: 'city', name, short: short || name, g, p, r, em: B2_FL[fl] });
  const K = (name, p, toll) => ({ t: 'kor', name, short: name, p, toll, em: B2_FL.KR });
  const V = (name, short, p, toll, em) => ({ t: 'veh', name, short, p, toll, em });
  const KEY = () => ({ t: 'key', name: '행운 열쇠', short: '행운 열쇠', em: '1f511' });
  const A1 = [4, 20, 60, 180, 450], A2 = [6, 30, 90, 270, 550], E1 = [12, 60, 180, 500, 900], E2 = [14, 70, 200, 500, 950];
  const M1 = [20, 100, 300, 750, 1100], M2 = [22, 110, 330, 800, 1150], D1 = [28, 150, 450, 1000, 1400], D2 = [35, 170, 500, 1100, 1500];
  return [
    { t: 'go', name: '출발', short: '출발', em: '1f6a9' },
    C('타이베이', 0, 50, [2, 10, 30, 90, 250], 'TW'), KEY(), C('베이징', 0, 80, A1, 'CN'), C('마닐라', 0, 80, A1, 'PH'),
    K('제주도', 200, 300), C('싱가포르', 0, 100, A2, 'SG'), KEY(), C('카이로', 0, 100, A2, 'EG'), C('이스탄불', 0, 120, [8, 40, 100, 300, 600], 'TR'),
    { t: 'isl', name: '무인도', short: '무인도', em: '1f3dd' },
    C('아테네', 1, 140, [10, 50, 150, 450, 750], 'GR'), KEY(), C('코펜하겐', 1, 160, E1, 'DK'), C('스톡홀름', 1, 160, E1, 'SE'),
    V('초음속 여객기', '여객기', 200, 300, '2708'), C('베른', 1, 180, E2, 'CH'), KEY(), C('베를린', 1, 180, E2, 'DE'), C('오타와', 1, 200, [16, 80, 220, 550, 1000], 'CA'),
    { t: 'fout', name: '복지기금 받는 곳', short: '기금 받기', em: '1f381' },
    C('부에노스아이레스', 2, 220, [18, 90, 250, 700, 1050], 'AR', '부에노스'), KEY(), C('상파울루', 2, 240, M1, 'BR'), C('시드니', 2, 240, M1, 'AU'),
    K('부산', 500, 600), C('하와이', 2, 260, M2, 'US'), C('리스본', 2, 260, M2, 'PT'), V('호화 유람선', '유람선', 300, 250, '1f6f3'), C('마드리드', 2, 280, [24, 120, 360, 850, 1200], 'ES'),
    { t: 'space', name: '우주여행', short: '우주여행', em: '1f30f' },
    C('도쿄', 3, 300, [26, 130, 390, 900, 1270], 'JP'), V('우주왕복선', '왕복선', 450, 400, '1f680'), C('파리', 3, 320, D1, 'FR'), C('로마', 3, 320, D1, 'IT'),
    KEY(), C('런던', 3, 350, D2, 'GB'), C('뉴욕', 3, 350, D2, 'US'), { t: 'fin', name: '복지기금 내는 곳', short: '기금 내기', em: '1f4b8' }, K('서울', 1000, 2000),
  ];
})();
const B2_BUY = k => ['city', 'kor', 'veh'].includes(B2_CELLS[k].t);
const B2_KEYS = [
  { x: '항공 여행: 초음속 여객기를 타고 타이베이로 가요. 여객기에 주인이 있으면 탑승료(통행료)를 내요', f: 'air', em: '2708' },
  { x: '유람선 여행: 호화 유람선을 타고 베이징으로 가요. 유람선에 주인이 있으면 승선료(통행료)를 내요', f: 'cruise', em: '1f6f3' },
  { x: '고속도로: 출발로 곧장 가서 월급을 받아요', f: 'goto', v: 0, em: '1f6e3' },
  { x: '국내 관광: 제주도로 가요', f: 'goto', v: 5, em: '1f3d6' },
  { x: '국내 관광: 부산으로 가요', f: 'goto', v: 25, em: '1f3d6' },
  { x: '국내 관광: 서울로 가요', f: 'goto', v: 39, em: '1f3d6' },
  { x: '이사: 뒤로 두 칸 가요', f: 'back', v: 2, em: '1f519' },
  { x: '이사: 뒤로 세 칸 가요', f: 'back', v: 3, em: '1f519' },
  { x: '폭풍우를 만났어요! 곧장 무인도로 가요 (출발을 지나도 월급 없음)', f: 'isl', em: '2614' },
  { x: '복지기금 배당: 복지기금 받는 곳으로 가서 모인 기금을 받아요', f: 'goto', v: 20, em: '1f381' },
  { x: '세계 일주 초대권: 판을 한 바퀴 돌아 제자리로 와요. 월급과 복지기금을 받아요', f: 'world', em: '1f30f' },
  { x: '우주여행 초대권: 우주여행 칸으로 가요. 다음 차례에 탑승료 없이 원하는 곳으로 날아가요', f: 'space', em: '1f680' },
  { x: '노벨 평화상 수상! 상금 30만을 받아요', f: 'cash', v: 300, em: '1f3c6' },
  { x: '노후 연금 5만을 받아요', f: 'cash', v: 50, em: '1f3e6' },
  { x: '복권 당첨! 20만을 받아요', f: 'cash', v: 200, em: '1f3b0' },
  { x: '자동차 경주 우승! 상금 10만을 받아요', f: 'cash', v: 100, em: '1f3ce' },
  { x: '장학금 10만을 받아요', f: 'cash', v: 100, em: '1f393' },
  { x: '생일 축하! 모든 사람에게 축하금 1천씩 받아요', f: 'collect', v: 1, em: '1f382' },
  { x: '파티 초대권: 장기자랑을 해요! 다른 사람들이 심사해서 상금을 줘요', f: 'talent', em: '1f3a4' },
  { x: '건물 방범비: 내 건물마다 호텔 5만 · 빌딩 3만 · 별장 1만을 은행에 내요', f: 'bills', v: [10, 30, 50], em: '1f6a8' },
  { x: '건물 수리비: 내 건물마다 호텔 10만 · 빌딩 6만 · 별장 3만을 은행에 내요', f: 'bills', v: [30, 60, 100], em: '1f527' },
  { x: '정기 종합 소득세: 내 건물마다 호텔 15만 · 빌딩 10만 · 별장 5만을 은행에 내요', f: 'bills', v: [50, 100, 150], em: '1f9fe' },
  { x: '과속 운전 벌금 5만을 내요', f: 'cash', v: -50, em: '1f697' },
  { x: '병원비 5만을 내요', f: 'cash', v: -50, em: '1f3e5' },
  { x: '해외 유학비 10만을 내요', f: 'cash', v: -100, em: '1f393' },
  { x: '무인도 탈출용 무전기! 쓸 때까지 가지고 있어요 (은행에 20만에 팔아도 돼요)', f: 'radio', em: '1f4fb' },
  { x: '반액 대매출: 가장 비싼 내 땅을 건물과 함께 은행에 반값에 팔아요', f: 'half', em: '1f4b5' },
  { x: '반액 대매출: 가장 비싼 내 땅을 건물과 함께 은행에 반값에 팔아요', f: 'half', em: '1f4b5' },
  { x: '우대권: 남의 땅 통행료를 한 번 안 내요. 쓸 때까지 가지고 있어요', f: 'cpn', em: '1f3ab' },
  { x: '우대권: 남의 땅 통행료를 한 번 안 내요. 쓸 때까지 가지고 있어요', f: 'cpn', em: '1f3ab' },
];
const B2_RADIO_IDX = B2_KEYS.findIndex(c => c.f === 'radio');
const B2_CPN_IDX = B2_KEYS.map((c, j) => c.f === 'cpn' ? j : -1).filter(j => j >= 0);
const b2F = v => { const s = v < 0 ? '-' : ''; v = Math.abs(Math.round(v)); const m = Math.floor(v / 10), c = v % 10; return s + (m ? m.toLocaleString('ko-KR') + '만' : '') + (c ? c + '천' : '') + (!m && !c ? '0' : ''); };
const B2_COL = ['#ef476f', '#118ab2', '#06d6a0', '#ffb703'];
/** 팀전: 1·3번째 자리 = 청팀(0), 2·4번째 = 홍팀(1) */
const b2Mate = (S, a, b) => a === b || (!!S.team && typeof a === 'number' && typeof b === 'number' && a >= 0 && b >= 0 && a % 2 === b % 2);
const b2Col = (V, i) => (V.team ? BD_TCOL : B2_COL)[i];
const b2TeamOut = (S, t) => S.p.every((q, i) => i % 2 !== t || q.out);
const B2_KIND = { v: '별장', b: '빌딩', h: '호텔' };

/* ---------- 계산 ---------- */
const b2Cost = (k, kind) => B2_G[B2_CELLS[k].g].b[{ v: 0, b: 1, h: 2 }[kind]];
function b2Toll(S, k) {
  const c = B2_CELLS[k]; if (S.own[k] < 0) return 0;
  if (c.t !== 'city') return c.toll;
  return c.r[0] + (S.v[k] ? c.r[S.v[k]] : 0) + (S.b[k] ? c.r[3] : 0) + (S.h[k] ? c.r[4] : 0);
}
function b2TollWhy(S, k) {
  const c = B2_CELLS[k]; if (c.t !== 'city') return c.t === 'kor' ? '한국 관광지' : '탈것 이용료';
  const parts = [`대지 ${b2F(c.r[0])}`]; if (S.v[k]) parts.push(`별장 ${S.v[k]}채 ${b2F(c.r[S.v[k]])}`); if (S.b[k]) parts.push(`빌딩 ${b2F(c.r[3])}`); if (S.h[k]) parts.push(`호텔 ${b2F(c.r[4])}`);
  return parts.join(' + ');
}
const b2BldVal = (S, k) => B2_CELLS[k].t === 'city' ? S.v[k] * b2Cost(k, 'v') + S.b[k] * b2Cost(k, 'b') + S.h[k] * b2Cost(k, 'h') : 0;
const b2FaceV = (S, k) => B2_CELLS[k].p + b2BldVal(S, k);
const b2SaleV = (S, k) => Math.floor(b2FaceV(S, k) * S.sellR);
const b2PieceV = (S, k, kind) => Math.floor(b2Cost(k, kind) * S.sellR);
const b2Mine = (S, i) => B2_CELLS.map((_, k) => k).filter(k => S.own[k] === i);
function b2Raisable(S, i) { const p = S.p[i]; return p.cash + p.radio * B2_RADIO_SELL + b2Mine(S, i).reduce((t, k) => t + b2SaleV(S, k), 0); }
/** 총자산 = 현금 + 땅·건물을 모두 은행에 팔았을 때 받는 돈 − 갚을 대출 */
function b2Worth(S, i) { const p = S.p[i]; if (p.out) return 0; return p.cash + b2Mine(S, i).reduce((t, k) => t + b2SaleV(S, k), 0) - p.loan; }
const b2TeamWorth = (S, t) => S.p.reduce((s, _, i) => s + (i % 2 === t ? b2Worth(S, i) : 0), 0);
const b2Half2 = (S, i) => S.mode === 'short' || S.p[i].half2;
/** 지금 i가 건물을 지을 수 있는 칸 */
function b2BuildSpots(S, i) {
  const p = S.p[i]; if (!p || p.out || S.turn !== i || !b2Half2(S, i)) return [];
  if (S.bmode === 'land') return S.phase === 'bld' && S.own[p.pos] === i && B2_CELLS[p.pos].t === 'city' ? [p.pos] : [];
  return ['pre', 'space'].includes(S.phase) ? b2Mine(S, i).filter(k => B2_CELLS[k].t === 'city') : [];
}
function b2CanBuild(S, i, k, kind) {
  if (!b2BuildSpots(S, i).includes(k)) return false;
  if (kind === 'v' ? S.v[k] >= 2 : kind === 'b' ? S.b[k] : kind === 'h' ? S.h[k] : true) return false;
  return S.p[i].cash >= b2Cost(k, kind);
}
/** 팔 수 있는 때: 내 차례 시작(굴리기 전) · 빚 갚는 중 · 건물 짓는 중 */
const b2SellOK = (S, i, ctx) => ctx === 'debt' ? !!S.debts[0] && S.debts[0].seat === i : S.turn === i && ['pre', 'space', 'bld'].includes(S.phase);
function b2Log(S, x, c = '') { S.log.push({ x, c, r: S.round }); if (S.log.length > 80) S.log.splice(0, S.log.length - 80); }

GAMES.board2 = {
  id: 'board2', name: '세계 일주 2', icon: '1f30f', color: 'green', minP: 2, maxP: 4, hidden: false, ready: true,
  tag: '2~4인 · 세계여행', goal: '혼자 남을 때까지 (단축·시간 제한도 골라요)', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, mode = o.bdMode || (o.short ? 'short' : 'full');
    const start = B2_START(n) + (mode === 'short' ? B2_SHORT_BONUS : 0);
    const S = {
      mode, endAt: mode === 'time' ? Date.now() + (o.bdMin || 45) * 60000 : 0, bmode: o.b2Build === 'land' ? 'land' : 'turn', sellR: o.b2Sell === 'half' ? .5 : 1,
      n, names: P.map(p => p.name), human: P.map(p => p.kind !== 'ai'),
      p: P.map(() => ({ pos: 0, cash: start, out: false, outAt: 0, isl: 0, radio: 0, cpn: 0, space: false, spaceFree: false, half2: false, loan: 0, loanT: 0, loanUsed: false })),
      own: Array(40).fill(-1), v: Array(40).fill(0), b: Array(40).fill(0), h: Array(40).fill(0), fund: 0,
      deck: RNG.shuffle(B2_KEYS.map((_, j) => j)), turn: 0, phase: 'pre', rollN: 1, round: 1, dice: [1, 1], roll: null, again: false, walk: null, fx: null, msg: '', card: null, log: [],
      debts: [], debtBack: null, over: false, outN: 0, act: 0, mg: 0, cpn: null, tal: null, lq: null, pk: null,
    };
    let cand = P.map((_, i) => i);
    for (let g = 0; g < 12 && cand.length > 1; g++) {
      const r = cand.map(i => ({ i, d: [RNG.int(6) + 1, RNG.int(6) + 1] })); r.forEach(x => { x.s = x.d[0] + x.d[1]; });
      b2Log(S, `${g ? '다시 ' : ''}순서 정하기: ${r.map(x => `${S.names[x.i]} ${x.d[0]}+${x.d[1]}=${x.s}`).join(' · ')}`);
      const mx = Math.max(...r.map(x => x.s)); cand = r.filter(x => x.s === mx).map(x => x.i);
    }
    S.turn = cand[0]; S.first = S.turn;
    b2Log(S, `${S.names[S.turn]}부터 시작 · 모두 ${b2F(start)}${mode === 'short' ? ' (단축 게임: 처음부터 건물을 지어요)' : ''}`);
    S._ev = [{ t: 'banner', x: `${P[S.turn].name} 먼저! (주사위가 가장 커요)` }];
    return S;
  },
  next(S) {
    if (S.over) return null;
    switch (S.phase) {
      case 'debt': return { seat: S.debts[0].seat, type: 'debt' };
      case 'talent': return { type: 'talent', seat: S.tal.q[0], race: { seats: S.tal.q.slice(), timeout: B2_TAL_MS } };
      case 'loanq': return { seat: S.lq.to, type: 'loanq' };
      case 'coupon': return { seat: S.cpn.seat, type: 'coupon' };
      case 'pick': return { seat: S.pk.seat, type: 'pick' };
    }
    return { seat: S.turn, type: S.phase, quiet: !['pre', 'space'].includes(S.phase) };
  },
  think(pr) { return pr.type === 'pre' ? 600 : 800; },
  aiDelay(S, s, pr) {
    const b = TURBO ? 20 : (pr.type === 'pre' ? 600 : pr.type === 'talent' ? 900 + RNG.int(1500) : 750) * (.85 + RNG.float() * .4);
    return b + bdBusyMs(S) / speedF();
  },
  act(S, seat, a) { return b2Act(S, seat, a); },
  ai(S, seat, pr, lv) {
    const a = b2Ai(S, seat, pr, lv);
    if (a && a.t === 'roll' && !TURBO && typeof Dice3D !== 'undefined' && Dice3D.aiThrow(seat, [false, false], false)) return null; // 컵을 던져 나온 눈으로 (물리)
    return a;
  },
  dxm(S, me, pr) { if (!pr || pr.seat !== me || ['pre', 'talent'].includes(pr.type)) return null; const a = b2Ai(S, me, pr, 3); return a ? { rec: a } : null; },
  view(S) {
    return {
      team: !!S.team, teamW: S.team ? [0, 1].map(t => b2TeamWorth(S, t)) : null, n: S.n, p: S.p.map(x => ({ ...x, jail: x.isl > 0 })), own: S.own.slice(), v: S.v.slice(), b: S.b.slice(), h: S.h.slice(), fund: S.fund, sellR: S.sellR, bmode: S.bmode,
      turn: S.turn, phase: S.phase, rollN: S.rollN, round: S.round, dice: S.dice.slice(), roll: S.roll, rolled: !!(S.roll && S.roll.k === S.rollN),
      walk: S.walk, fx: S.fx, msg: S.msg, card: S.card, log: S.log.slice(-40), over: S.over, again: S.again, mode: S.mode, endAt: S.endAt,
      debt: S.debts[0] ? { ...S.debts[0], then: undefined } : null, cpn: S.cpn ? { ...S.cpn, then: undefined } : null, tal: S.tal ? { seat: S.tal.seat, q: S.tal.q.slice(), tips: { ...S.tal.tips }, t0: S.tal.t0 } : null,
      lq: S.lq ? { ...S.lq } : null, pk: S.pk ? { ...S.pk } : null,
      worth: S.p.map((_, i) => b2Worth(S, i)), raise: S.p.map((_, i) => b2Raisable(S, i)), toll: B2_CELLS.map((_, k) => b2Toll(S, k)),
      spots: S.p.map((_, i) => b2BuildSpots(S, i)), half2: S.p.map((_, i) => b2Half2(S, i)),
    };
  },
  result(S) {
    const as = S.p.map((_, i) => b2Worth(S, i));
    if (S.team) {
      const ta = [0, 1].map(t => b2TeamOut(S, t) ? -1 : b2TeamWorth(S, t)), w = ta[0] >= ta[1] ? 0 : 1;
      const order = S.p.map((_, i) => i).sort((a, b) => ((b % 2 === w) - (a % 2 === w)) || (as[b] - as[a]));
      return { places: order, draw: false, winTeam: w, scores: as, fmt: as.map((v, i) => S.p[i].out ? '파산' : b2F(v)), note: `청팀 ${ta[0] < 0 ? '파산' : b2F(ta[0])} · 홍팀 ${ta[1] < 0 ? '파산' : b2F(ta[1])}` };
    }
    const order = S.p.map((_, i) => i).sort((a, b) => (S.p[a].out - S.p[b].out) || (S.p[a].out ? S.p[b].outAt - S.p[a].outAt : as[b] - as[a]));
    return { places: order, draw: false, scores: as, fmt: as.map((v, i) => S.p[i].out ? '파산' : b2F(v)), note: order.map(i => `${S.names[i]} ${S.p[i].out ? '파산' : b2F(as[i])}`).join(' · ') };
  },
};

/* ---------- 행동 ---------- */
function b2Act(S, seat, a) {
  if (S.over || !a || typeof a.t !== 'string') return false;
  const pr = GAMES.board2.next(S); if (!pr) return false;
  const fx = [];
  const fresh = () => { S.act++; S.fx = { id: RNG.u32().toString(36), list: fx }; };
  if (pr.type === 'talent') { // 장기자랑 심사: 순서 없이 각자 상금을 고름
    const T = S.tal;
    if (seat === -1 && a.t === 'timeout') { fresh(); T.q.forEach(j => { T.tips[j] = 1; }); T.q = []; b2TalentDone(S, fx); return []; }
    if (a.t !== 'tip' || !T.q.includes(seat)) return false;
    const v = [0, 1, 10].includes(a.v) ? a.v : 1; fresh();
    T.tips[seat] = v; T.q = T.q.filter(j => j !== seat);
    fx.push({ t: 'say', s: seat, x: v ? `상금 ${b2F(v)}` : '박수만 짝짝' });
    if (!T.q.length) b2TalentDone(S, fx);
    return [];
  }
  if (pr.seat !== seat) return false;
  const p = S.p[seat];
  if (['build', 'sellb', 'selll', 'sellr', 'give', 'loan', 'repay'].includes(a.t)) {
    if (!['pre', 'space', 'bld', 'debt'].includes(pr.type)) return false;
    fresh();
    const r = b2Manage(S, seat, a, fx, pr.type);
    if (r !== false) S.mg++;
    return r;
  }
  switch (pr.type) {
    case 'pre': return b2Pre(S, seat, a, fx, fresh);
    case 'space': {
      if (a.t !== 'fly') return false;
      const k = a.k | 0; if (k < 0 || k > 39 || k === B2_SPACE) return false;
      fresh(); b2WalkNew(S, seat); S.card = null; S.msg = '';
      const free = p.spaceFree, o = S.own[B2_SHUTTLE]; p.space = false; p.spaceFree = false; S.phase = 'post'; S.again = false;
      const go = f => { b2Log(S, `${S.names[seat]}: 우주여행 → ${B2_CELLS[k].name}`, 'good'); f.push({ t: 'fx', k: 'mid', x: `${B2_CELLS[k].name}(으)로!`, e: '1f680' }); b2MoveTo(S, seat, k, f); };
      if (!free && o >= 0 && !b2Mate(S, o, seat)) b2Charge(S, seat, B2_FARE, o, '우주왕복선 탑승료', fx, go);
      else { if (free) b2Log(S, `${S.names[seat]}: 초대권이라 탑승료 없음`); else if (o >= 0 && o !== seat) b2Log(S, `${S.names[seat]}: 같은 팀 왕복선이라 탑승료 없음`); go(fx); }
      return [];
    }
    case 'buy': {
      const k = p.pos, c = B2_CELLS[k]; fresh();
      if (a.t === 'buy') {
        if (S.own[k] >= 0 || p.cash < c.p) return false;
        p.cash -= c.p; S.own[k] = seat;
        S.card = { k, kind: 'deed', title: `${c.name} 구입!`, body: `${S.names[seat]}의 땅이 됐어요 (-${b2F(c.p)})` };
        b2Log(S, `${S.names[seat]}: ${c.name} 구입 (-${b2F(c.p)})`, 'buy');
        fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `-${b2F(c.p)}`, c: 'bad' });
        S.phase = 'post'; return [];
      }
      if (a.t === 'pass') { b2Log(S, `${S.names[seat]}: ${c.name} 안 사요`); S.card = null; S.phase = 'post'; return []; }
      return false;
    }
    case 'bld': { if (a.t !== 'bdone') return false; fresh(); S.phase = 'post'; return []; }
    case 'post': { if (a.t !== 'end') return false; fresh(); b2EndTurn(S, fx); return []; }
    case 'debt': {
      const D = S.debts[0]; fresh();
      if (a.t === 'pay') { if (p.cash < D.amt) return false; S.debts.shift(); b2Transfer(S, seat, D.to, D.amt, D.why, fx); b2DebtDone(S, D, fx); return []; }
      if (a.t === 'bankrupt') { if (b2Raisable(S, seat) >= D.amt) return false; S.debts.shift(); b2Bankrupt(S, seat, D, fx); b2DebtDone(S, D, fx); return []; }
      return false;
    }
    case 'coupon': {
      if (a.t !== 'cpn') return false;
      fresh(); const C = S.cpn; S.cpn = null; S.phase = C.back;
      b2CpnResolve(S, seat, !!a.use, C, fx);
      return [];
    }
    case 'loanq': {
      if (a.t !== 'lok' && a.t !== 'lno') return false;
      fresh(); const L = S.lq; S.lq = null; S.phase = L.back;
      b2LoanAnswer(S, L.from, seat, a.t === 'lok', fx); return [];
    }
    case 'pick': {
      if (a.t !== 'pick') return false;
      const k = a.k | 0; if (!S.pk.ks.includes(k)) return false;
      fresh(); const K = S.pk; S.pk = null; S.phase = K.back;
      b2HalfSell(S, seat, k, fx); return [];
    }
  }
  return false;
}
/** 건물 짓기·팔기 · 땅 팔기 · 무전기 팔기 · 땅 넘기기(빚) · 대출 */
function b2Manage(S, seat, a, fx, ctx) {
  const p = S.p[seat], k = a.k | 0;
  if (a.t === 'build') {
    const kind = a.kind; if (!B2_KIND[kind] || !b2CanBuild(S, seat, k, kind)) return false;
    const cost = b2Cost(k, kind); p.cash -= cost;
    if (kind === 'v') S.v[k]++; else if (kind === 'b') S.b[k] = 1; else S.h[k] = 1;
    b2Log(S, `${S.names[seat]}: ${B2_CELLS[k].name}에 ${B2_KIND[kind]}${kind === 'v' ? ` ${S.v[k]}채째` : ''} (-${b2F(cost)})`, 'bld');
    fx.push({ t: 'sfx', n: 'coin' }, { t: 'float', s: seat, x: `-${b2F(cost)}`, c: 'bad' });
    if (kind === 'h') fx.push({ t: 'fx', k: 'mid', x: '호텔!', e: '1f3e8' });
    return [];
  }
  if (a.t === 'sellb') {
    const kind = a.kind; if (!b2SellOK(S, seat, ctx) || S.own[k] !== seat || !B2_KIND[kind]) return false;
    if (kind === 'v' ? !S.v[k] : kind === 'b' ? !S.b[k] : !S.h[k]) return false;
    const v = b2PieceV(S, k, kind); p.cash += v;
    if (kind === 'v') S.v[k]--; else if (kind === 'b') S.b[k] = 0; else S.h[k] = 0;
    b2Log(S, `${S.names[seat]}: ${B2_CELLS[k].name} ${B2_KIND[kind]} 팔기 (+${b2F(v)})`, 'sell');
    fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `+${b2F(v)}`, c: 'good' });
    return [];
  }
  if (a.t === 'selll') {
    if (!b2SellOK(S, seat, ctx) || S.own[k] !== seat) return false;
    const v = b2SaleV(S, k); p.cash += v; S.own[k] = -1; S.v[k] = S.b[k] = S.h[k] = 0;
    b2Log(S, `${S.names[seat]}: ${B2_CELLS[k].name} 땅을 은행에 팔기 (+${b2F(v)})`, 'sell');
    fx.push({ t: 'sfx', n: 'chip' }, { t: 'float', s: seat, x: `+${b2F(v)}`, c: 'good' });
    return [];
  }
  if (a.t === 'sellr') {
    if (!b2SellOK(S, seat, ctx) || !p.radio) return false;
    p.radio--; p.cash += B2_RADIO_SELL; S.deck.push(B2_RADIO_IDX);
    b2Log(S, `${S.names[seat]}: 무전기를 은행에 팔기 (+${b2F(B2_RADIO_SELL)})`, 'sell'); fx.push({ t: 'float', s: seat, x: `+${b2F(B2_RADIO_SELL)}`, c: 'good' });
    return [];
  }
  if (a.t === 'give') { // 빚 대신 땅 문서를 넘김 (거스름돈 없음)
    const D = S.debts[0]; if (ctx !== 'debt' || !D || D.seat !== seat || typeof D.to !== 'number' || D.to < 0 || S.own[k] !== seat) return false;
    const val = b2FaceV(S, k); S.own[k] = D.to;
    b2Log(S, `${S.names[seat]} → ${S.names[D.to]}: ${B2_CELLS[k].name} 문서로 대신 갚기 (${b2F(val)})`, 'trade');
    fx.push({ t: 'float', s: D.to, x: `+${B2_CELLS[k].name}`, c: 'good' });
    D.amt -= val;
    if (D.amt <= 0) { S.debts.shift(); S.card = { k, kind: 'deed', title: '땅 문서로 갚았어요', body: `${B2_CELLS[k].name}(${b2F(val)})이(가) ${S.names[D.to]}에게 넘어갔어요${D.amt < 0 ? ` · 거스름돈 ${b2F(-D.amt)}은 없어요` : ''}` }; b2DebtDone(S, D, fx); }
    return [];
  }
  if (a.t === 'loan') {
    const to = a.to | 0; if (p.loanUsed || b2Mate(S, seat, to) || to < 0 || to >= S.n || S.p[to].out || !['pre', 'space', 'debt'].includes(ctx)) return false;
    if (S._lnAsk && S._lnAsk[`${seat}>${to}`] === S.rollN) return false; // 같은 사람에게 이번 차례에 또 묻지 않기
    S._lnAsk = S._lnAsk || {}; S._lnAsk[`${seat}>${to}`] = S.rollN;
    b2Log(S, `${S.names[seat]} → ${S.names[to]}: 대출 ${b2F(B2_LOAN)} 동의를 부탁해요`, 'trade');
    if (!S.human[to]) { b2LoanAnswer(S, seat, to, b2AiLoanOk(S, to, seat), fx); return []; }
    S.lq = { from: seat, to, back: S.phase }; S.phase = 'loanq'; fx.push({ t: 'sfx', n: 'pop' });
    return [];
  }
  if (a.t === 'repay') {
    if (!p.loan || p.cash < p.loan || !['pre', 'space'].includes(ctx)) return false;
    const v = p.loan; p.cash -= v; p.loan = 0; p.loanT = 0;
    b2Log(S, `${S.names[seat]}: 대출 ${b2F(v)} 갚음`, 'pay'); fx.push({ t: 'float', s: seat, x: `-${b2F(v)}`, c: 'bad' });
    return [];
  }
  return false;
}
function b2LoanAnswer(S, from, to, ok, fx) {
  const p = S.p[from];
  if (!ok) { b2Log(S, `${S.names[to]}: 대출 동의 거절`); fx.push({ t: 'say', s: to, x: '안 돼요' }); S.card = { em: '1f3e6', kind: 'bad', title: '대출 거절', body: `${S.names[to]}이(가) 동의하지 않았어요` }; return; }
  p.cash += B2_LOAN; p.loan = B2_LOAN; p.loanT = B2_LOAN_T; p.loanUsed = true;
  b2Log(S, `${S.names[from]}: ${S.names[to]}의 동의로 은행 대출 ${b2F(B2_LOAN)} (3턴 안에 갚기)`, 'good');
  fx.push({ t: 'say', s: to, x: '좋아요' }, { t: 'float', s: from, x: `+${b2F(B2_LOAN)} 대출`, c: 'good' }, { t: 'sfx', n: 'coin' });
  S.card = { em: '1f3e6', kind: 'good', title: '대출 성공', body: `${S.names[from]}: 은행에서 ${b2F(B2_LOAN)}을 빌렸어요. 내 차례 3번째에 자동으로 갚아요` };
}
/** 내 차례 시작: 주사위 · 무전기 */
function b2Pre(S, seat, a, fx, fresh) {
  const p = S.p[seat];
  if (a.t === 'radio') {
    if (!p.isl || !p.radio) return false; fresh();
    p.radio--; p.isl = 0; S.deck.push(B2_RADIO_IDX);
    b2Log(S, `${S.names[seat]}: 무전기로 구조 요청! 무인도 탈출`, 'good'); S.msg = `${S.names[seat]}: 무전기로 무인도를 나왔어요`;
    fx.push({ t: 'banner', x: '무전기로 탈출!', c: 'good' }, { t: 'sfx', n: 'good' });
    return [];
  }
  if (a.t !== 'roll') return false;
  const ok = Array.isArray(a.vals) && a.vals.length >= 2 && a.vals.slice(0, 2).every(v => Number.isInteger(v) && v >= 1 && v <= 6);
  const d = ok ? a.vals.slice(0, 2) : [RNG.int(6) + 1, RNG.int(6) + 1];
  fresh(); S.dice = d.slice(); S.roll = { id: RNG.u32().toString(36), which: [0, 1], vals: d.slice(), tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.rollN, seat };
  b2WalkNew(S, seat); S.msg = ''; S.card = null;
  const dbl = d[0] === d[1], sum = d[0] + d[1];
  S.phase = 'post';
  if (p.isl) {
    S.again = false;
    if (dbl) { p.isl = 0; b2Log(S, `${S.names[seat]}: 더블(${d[0]}·${d[1]})! 무인도 탈출 (한 번 더는 없어요)`, 'good'); fx.push({ t: 'banner', x: '더블! 무인도 탈출', c: 'good' }); b2Move(S, seat, sum, fx); return []; }
    p.isl--;
    S.msg = p.isl ? `${S.names[seat]}: 더블이 안 나왔어요 (무인도 ${B2_ISL_TURNS - p.isl}/${B2_ISL_TURNS}번째)` : `${S.names[seat]}: 세 번 쉬었어요. 다음 차례부터 나가요`;
    b2Log(S, S.msg); fx.push({ t: 'sfx', n: 'bad' });
    S.card = { em: '1f3dd', kind: '', title: '무인도', body: S.msg };
    return [];
  }
  S.again = dbl; if (dbl) fx.push({ t: 'float', s: seat, x: '더블! 한 번 더', c: 'good' });
  b2Move(S, seat, sum, fx);
  return [];
}
function b2WalkNew(S, i) { S.walk = { id: RNG.u32().toString(36), seat: i, from: S.p[i].pos, path: [], act: S.act }; }
/** 한 칸씩 이동 (앞으로 출발을 지나거나 서면 월급) */
function b2Move(S, i, steps, fx, o = {}) {
  const p = S.p[i];
  if (!S.walk || S.walk.seat !== i || S.walk.act !== S.act) b2WalkNew(S, i);
  for (let s = 0; s < steps; s++) {
    p.pos = (p.pos + (o.back ? 39 : 1)) % 40; S.walk.path.push(p.pos);
    if (!o.back && p.pos === 0 && !o.noSal) {
      p.cash += B2_SAL; if (!p.half2) { p.half2 = true; if (S.mode !== 'short') { b2Log(S, `${S.names[i]}: 한 바퀴! 이제 건물을 지을 수 있어요`, 'good'); fx.push({ t: 'toast', x: `${S.names[i]}: 이제 건물을 지을 수 있어요` }); } }
      b2Log(S, `${S.names[i]}: 출발 · 월급 +${b2F(B2_SAL)}`, 'good'); fx.push({ t: 'float', s: i, x: `+${b2F(B2_SAL)} 월급`, c: 'good' });
    }
    if (o.fundPass && p.pos === B2_FOUT) b2FundGet(S, i, fx);
  }
  if (!o.noLand) b2Land(S, i, fx);
}
function b2MoveTo(S, i, to, fx, o) { const st = (to - S.p[i].pos + 40) % 40 || 40; b2Move(S, i, st, fx, o); }
function b2FundGet(S, i, fx) {
  const v = S.fund; S.fund = 0;
  if (v > 0) { S.p[i].cash += v; b2Log(S, `${S.names[i]}: 복지기금 ${b2F(v)}을 받았어요!`, 'good'); fx.push({ t: 'float', s: i, x: `+${b2F(v)} 기금`, c: 'good' }, { t: 'sfx', n: 'coin' }); }
  else b2Log(S, `${S.names[i]}: 복지기금이 비어 있어요`);
  return v;
}
function b2ToIsl(S, i, fx) {
  const p = S.p[i]; p.isl = B2_ISL_TURNS; S.again = false;
  S.card = { em: '1f3dd', kind: 'bad', title: '무인도에 갇혔어요', body: `${S.names[i]} · ${B2_ISL_TURNS}번 쉬어요. 내 차례마다 <b>더블</b>이 나오면 바로 나가요${p.radio ? ' · 무전기를 쓰면 바로 탈출' : ''}` };
  b2Log(S, `${S.names[i]}: 무인도에 갇힘 (${B2_ISL_TURNS}번 쉬기)`, 'bad'); fx.push({ t: 'sfx', n: 'bad' });
}
/** 도착한 칸 */
function b2Land(S, i, fx) {
  const p = S.p[i], k = p.pos, c = B2_CELLS[k];
  if (B2_BUY(k)) {
    const o = S.own[k];
    if (o < 0) { S.phase = 'buy'; S.card = { k, kind: 'deed', title: `${c.name} · 주인 없음`, body: `${b2F(c.p)}에 살 수 있어요. 안 사면 그대로 빈 땅으로 남아요` }; return; }
    if (o === i) {
      S.card = { k, kind: 'deed', title: `${c.name} · 내 땅`, body: '내 땅이라 그냥 쉬어요' };
      if (S.bmode === 'land' && c.t === 'city' && b2Half2(S, i)) { S.phase = 'bld'; S.card.body = '내 땅에 왔어요! 건물을 지을 수 있어요'; }
      return;
    }
    if (b2Mate(S, o, i)) { S.card = { k, kind: 'deed', title: `${c.name} · 같은 팀 땅`, body: `${S.names[o]}의 땅이에요. 같은 팀이라 통행료가 없어요` }; return; }
    const amt = b2Toll(S, k);
    S.card = { k, kind: 'rent', title: `${c.name} · ${S.names[o]}의 땅`, body: `${b2TollWhy(S, k)} → 통행료 <b>${b2F(amt)}</b>` };
    fx.push({ t: 'sfx', n: 'bad' });
    b2PayToll(S, i, o, amt, `${c.name} 통행료`, fx);
    return;
  }
  switch (c.t) {
    case 'key': b2Draw(S, i, fx); return;
    case 'isl': b2ToIsl(S, i, fx); return;
    case 'fout': { const v = b2FundGet(S, i, fx); S.card = { em: c.em, kind: v ? 'good' : '', title: '복지기금 받는 곳', body: v ? `모인 기금 <b>${b2F(v)}</b>을 받았어요!` : '모인 기금이 없어요. 쉬어 가요' }; if (v) fx.push({ t: 'banner', x: `복지기금 ${b2F(v)}!`, c: 'good' }); return; }
    case 'fin': S.card = { em: c.em, kind: 'bad', title: '복지기금 내는 곳', body: `${b2F(B2_FUND_IN)}을 복지기금으로 내요. 받는 곳에 서는 사람이 모두 가져가요` }; b2Charge(S, i, B2_FUND_IN, 'fund', '복지기금', fx); return;
    case 'space': p.space = true; p.spaceFree = !!S._spaceFree; S._spaceFree = false; S.again = false;
      S.card = { em: c.em, kind: 'good', title: '우주여행', body: `다음 차례에 주사위 대신 <b>원하는 칸</b>으로 날아가요${p.spaceFree ? ' (초대권: 탑승료 없음)' : S.own[B2_SHUTTLE] >= 0 && !b2Mate(S, S.own[B2_SHUTTLE], i) ? ` · 왕복선 주인(${S.names[S.own[B2_SHUTTLE]]})에게 탑승료 ${b2F(B2_FARE)}` : ' · 왕복선 주인이 없어 무료'}` };
      b2Log(S, `${S.names[i]}: 우주여행 칸 도착 — 다음 차례에 원하는 곳으로`); return;
    case 'go': S.card = { em: c.em, kind: 'good', title: '출발', body: `월급 ${b2F(B2_SAL)}을 받았어요` }; return;
  }
}
/** 통행료: 우대권이 있으면 쓸지 고름 */
function b2PayToll(S, i, o, amt, why, fx, then) {
  const p = S.p[i];
  if (p.cpn > 0 && amt > 0) {
    if (!S.human[i]) return b2CpnResolve(S, i, b2AiUseCpn(S, i, amt), { o, amt, why, then }, fx);
    S.cpn = { seat: i, o, amt, why, then, back: S.phase }; S.phase = 'coupon'; return;
  }
  b2Charge(S, i, amt, o, why, fx, then);
}
function b2CpnResolve(S, i, use, C, fx) {
  const p = S.p[i];
  if (use && p.cpn > 0) {
    p.cpn--; S.deck.push(B2_CPN_IDX[p.cpn % B2_CPN_IDX.length]);
    b2Log(S, `${S.names[i]}: 우대권으로 ${C.why} ${b2F(C.amt)} 면제`, 'good'); fx.push({ t: 'banner', x: '우대권 사용!', c: 'good' });
    S.card = { em: '1f3ab', kind: 'good', title: '우대권 사용', body: `${C.why} ${b2F(C.amt)}을 안 냈어요` };
    if (C.then) C.then(fx);
  } else b2Charge(S, i, C.amt, C.o, C.why, fx, C.then);
}
function b2Draw(S, i, fx) {
  const idx = S.deck.shift(), card = B2_KEYS[idx], p = S.p[i];
  if (!['radio', 'cpn'].includes(card.f)) S.deck.push(idx);
  const mine = { em: card.em, kind: 'key', title: '행운 열쇠', body: card.x }; S.card = mine;
  b2Log(S, `${S.names[i]}: [행운 열쇠] ${card.x}`, 'card');
  fx.push({ t: 'banner', x: '행운 열쇠!' }, { t: 'sfx', n: 'flip' });
  switch (card.f) {
    case 'cash': if (card.v > 0) { p.cash += card.v; fx.push({ t: 'float', s: i, x: `+${b2F(card.v)}`, c: 'good' }); } else b2Charge(S, i, -card.v, -1, '행운 열쇠', fx); break;
    case 'goto': b2MoveTo(S, i, card.v, fx); break;
    case 'back': b2Move(S, i, card.v, fx, { back: true }); break;
    case 'isl': { p.pos = B2_ISL; S.walk.path.push(B2_ISL); b2ToIsl(S, i, fx); S.card.pre = '행운 열쇠: 폭풍우'; break; }
    case 'world': {
      b2Move(S, i, 40, fx, { noLand: true, fundPass: true });
      S.card = { em: card.em, kind: 'good', title: '세계 일주!', body: `한 바퀴를 돌아 제자리로 왔어요. 월급 ${b2F(B2_SAL)}과 복지기금을 받았어요` };
      break;
    }
    case 'space': S._spaceFree = true; b2MoveTo(S, i, B2_SPACE, fx); break;
    case 'air': case 'cruise': {
      const via = card.f === 'air' ? 15 : 28, to = card.f === 'air' ? 1 : 3, nm = card.f === 'air' ? '탑승료' : '승선료';
      b2MoveTo(S, i, via, fx, { noLand: true });
      const o = S.own[via], go = f => b2MoveTo(S, i, to, f);
      if (o >= 0 && !b2Mate(S, o, i)) { S.card = { k: via, kind: 'rent', title: `${B2_CELLS[via].name} · ${S.names[o]}`, body: `${nm} <b>${b2F(B2_CELLS[via].toll)}</b>를 내고 ${B2_CELLS[to].name}(으)로 가요` }; b2PayToll(S, i, o, B2_CELLS[via].toll, `${B2_CELLS[via].name} ${nm}`, fx, go); }
      else go(fx);
      break;
    }
    case 'collect': S.p.forEach((q, j) => { if (!b2Mate(S, i, j) && !q.out) b2Charge(S, j, card.v, i, `${S.names[i]} 생일 축하금`, fx); }); break;
    case 'talent': {
      const q = S.p.map((_, j) => j).filter(j => !b2Mate(S, i, j) && !S.p[j].out);
      if (q.length) { S.tal = { seat: i, q, tips: {}, back: S.phase, t0: Date.now() }; S.phase = 'talent'; S.card.body += '<br><small>다른 사람이 상금(없음 · 1천 · 1만)을 골라요</small>'; }
      break;
    }
    case 'bills': {
      let nv = 0, nb = 0, nh = 0; b2Mine(S, i).forEach(k => { nv += S.v[k]; nb += S.b[k]; nh += S.h[k]; });
      const cost = nv * card.v[0] + nb * card.v[1] + nh * card.v[2];
      S.card.body += `<br>→ 별장 ${nv} · 빌딩 ${nb} · 호텔 ${nh} = <b>${b2F(cost)}</b>`;
      if (cost) b2Charge(S, i, cost, -1, '행운 열쇠: 건물 비용', fx); break;
    }
    case 'radio': p.radio++; break;
    case 'cpn': p.cpn++; break;
    case 'half': {
      const ks = b2Mine(S, i); if (!ks.length) { S.card.body += '<br><small>가진 땅이 없어서 그냥 넘어가요</small>'; break; }
      const mx = Math.max(...ks.map(k => B2_CELLS[k].p)), top = ks.filter(k => B2_CELLS[k].p === mx);
      if (top.length > 1 && S.human[i] && new Set(top.map(k => b2BldVal(S, k))).size > 1) { S.pk = { seat: i, ks: top, back: S.phase }; S.phase = 'pick'; S.card.body += '<br><small>값이 같은 땅이 여러 곳이라 직접 골라요</small>'; break; }
      b2HalfSell(S, i, top.sort((a, b) => b2BldVal(S, a) - b2BldVal(S, b))[0], fx); break;
    }
  }
  if (S.card && S.card !== mine) S.card.pre = S.card.pre || `행운 열쇠: ${card.x.split(':')[0].split('!')[0]}`;
}
function b2HalfSell(S, i, k, fx) {
  const v = Math.floor(b2FaceV(S, k) / 2); S.p[i].cash += v; S.own[k] = -1; S.v[k] = S.b[k] = S.h[k] = 0;
  b2Log(S, `${S.names[i]}: 반액 대매출 — ${B2_CELLS[k].name}을(를) 반값 ${b2F(v)}에 은행에 팔았어요`, 'bad');
  S.card = { k, kind: 'rent', pre: '행운 열쇠: 반액 대매출', title: `${B2_CELLS[k].name} 반값 매각`, body: `땅과 건물 값의 절반 <b>${b2F(v)}</b>을 받고 은행에 넘겼어요` };
  fx.push({ t: 'float', s: i, x: `+${b2F(v)}`, c: 'good' }, { t: 'sfx', n: 'bad' });
}
function b2TalentDone(S, fx) {
  const T = S.tal; S.tal = null; S.phase = T.back;
  const tot = Object.values(T.tips).reduce((a, b) => a + b, 0);
  b2Log(S, `${S.names[T.seat]} 장기자랑 상금: ${Object.entries(T.tips).map(([j, v]) => `${S.names[j]} ${v ? b2F(v) : '박수'}`).join(' · ')}`, 'card');
  S.card = { em: '1f3a4', kind: 'good', title: '장기자랑 끝!', body: `상금 모두 <b>${b2F(tot)}</b>` };
  Object.entries(T.tips).forEach(([j, v]) => { if (v > 0 && !S.p[+j].out) b2Charge(S, +j, v, T.seat, '장기자랑 상금', fx); });
}
/** 돈 내기: 현금이 있으면 바로, 모자라면 빚(직접 팔 것을 고르는 단계)으로. to: 사람 번호 · -1 은행 · 'fund' 복지기금 */
function b2Charge(S, i, amt, to, why, fx, then) {
  amt = Math.round(amt);
  if (amt <= 0) { if (then) then(fx); return true; }
  const p = S.p[i];
  if (p.cash < amt && S.team) { // 팀전: 같은 팀이 현금으로 먼저 도와줌
    const m = (i + 2) % 4, q = S.p[m], give = q && !q.out && m !== to ? Math.min(amt - p.cash, q.cash) : 0;
    if (give > 0) { q.cash -= give; p.cash += give; b2Log(S, `${S.names[m]} → ${S.names[i]}: 팀 도움 ${b2F(give)}`, 'good'); fx.push({ t: 'float', s: m, x: `-${b2F(give)} 도움`, c: 'bad' }); }
  }
  if (p.cash >= amt) { b2Transfer(S, i, to, amt, why, fx); if (then) then(fx); return true; }
  if (!S.debts.length && S.phase !== 'debt') S.debtBack = S.phase;
  S.debts.push({ seat: i, amt, to, why, then: then || null });
  S.phase = 'debt';
  b2Log(S, `${S.names[i]}: ${why} ${b2F(amt)} — 현금 ${b2F(p.cash)}로는 ${b2F(amt - p.cash)} 모자라요`, 'bad');
  S.msg = `${S.names[i]}: ${why} ${b2F(amt)} · 현금이 모자라요`;
  return false;
}
function b2Transfer(S, i, to, amt, why, fx) {
  S.p[i].cash -= amt;
  if (to === 'fund') { S.fund += amt; fx.push({ t: 'toast', x: `복지기금 ${b2F(S.fund)}` }); }
  else if (to >= 0) { S.p[to].cash += amt; fx.push({ t: 'float', s: to, x: `+${b2F(amt)}`, c: 'good' }); }
  fx.push({ t: 'float', s: i, x: `-${b2F(amt)}`, c: 'bad' });
  b2Log(S, `${S.names[i]}${to === 'fund' ? ' → 복지기금' : to >= 0 ? ` → ${S.names[to]}` : ' → 은행'}: ${why} -${b2F(amt)}`, 'pay');
  S.msg = `${S.names[i]}: ${why} ${b2F(amt)}`;
}
function b2DebtDone(S, D, fx) {
  if (S.over) return;
  if (!S.debts.length) S.phase = S.debtBack && S.debtBack !== 'debt' ? S.debtBack : 'post';
  if (D.then && !S.p[D.seat].out) D.then(fx);
  if (S.debts.length) S.phase = 'debt';
  if (S.p[S.turn].out && !['debt', 'talent', 'loanq', 'coupon', 'pick'].includes(S.phase) && !S.over) { S.again = false; b2EndTurn(S, fx); }
}
/** 파산: 땅·건물을 은행에 팔아 생긴 돈까지 모두 빚진 곳으로, 땅은 은행으로 */
function b2Bankrupt(S, i, D, fx) {
  const p = S.p[i], could = b2Raisable(S, i);
  b2Mine(S, i).forEach(k => { p.cash += b2SaleV(S, k); S.own[k] = -1; S.v[k] = S.b[k] = S.h[k] = 0; });
  for (; p.radio > 0; p.radio--) S.deck.push(B2_RADIO_IDX);
  for (; p.cpn > 0; p.cpn--) S.deck.push(B2_CPN_IDX[(p.cpn - 1) % B2_CPN_IDX.length]);
  const left = Math.max(0, p.cash);
  if (D.to === 'fund') S.fund += left; else if (D.to >= 0) { S.p[D.to].cash += left; if (left) fx.push({ t: 'float', s: D.to, x: `+${b2F(left)}`, c: 'good' }); }
  p.cash = 0; p.loan = 0; p.out = true; p.outAt = ++S.outN; p.isl = 0; p.space = false;
  const toNm = D.to === 'fund' ? '복지기금' : D.to >= 0 ? S.names[D.to] : '은행';
  S.card = { em: '1f4a5', kind: 'bk', title: `${S.names[i]} 파산!`, body: `${D.why} ${b2F(D.amt)}을 낼 수 없었어요<br><small>땅과 건물을 다 팔아도 ${b2F(could)}뿐</small><br>남은 돈 ${b2F(left)}은 ${toNm}(으)로 · 땅은 은행으로 돌아가요` };
  b2Log(S, `${S.names[i]} 파산 — ${D.why} ${b2F(D.amt)}을 못 냄 · 남은 돈 ${b2F(left)}은 ${toNm}(으)로`, 'bk');
  fx.push({ t: 'banner', x: `${S.names[i]} 파산!`, c: 'bad' }, { t: 'sfx', n: 'lose' });
  S.debts = S.debts.filter(x => x.seat !== i);
  if (S.tal) { S.tal.q = S.tal.q.filter(j => j !== i); delete S.tal.tips[i]; }
  const humansOut = S.human.some(Boolean) && S.p.every((q, j) => !S.human[j] || q.out);
  if (humansOut || (S.team ? b2TeamOut(S, 0) || b2TeamOut(S, 1) : S.p.filter(x => !x.out).length <= 1)) { S.over = true; return; }
  if (i === S.turn) S.again = false;
}
function b2EndTurn(S, fx) {
  const p = S.p[S.turn];
  S.mg = 0;
  if (!p.out && S.again && !p.isl && !p.space) { S.phase = 'pre'; S.rollN++; S.card = null; return; }
  let k = S.turn;
  do { k = (k + 1) % S.n; if (k === S.first) S.round++; } while (S.p[k].out);
  if (S.mode === 'time' && S.endAt && Date.now() >= S.endAt) { S.over = true; b2Log(S, '약속한 시간이 됐어요! 총자산으로 순위를 정해요'); return; }
  if (S.round > B2_SAFETY_R) { S.over = true; b2Log(S, `${B2_SAFETY_R}바퀴가 넘어서 총자산으로 순위를 정해요`); return; }
  S.turn = k; S.again = false; S.rollN++; S.card = null; S.msg = '';
  const q = S.p[k];
  S.phase = q.space ? 'space' : 'pre';
  if (q.loan > 0 && --q.loanT <= 0) {
    const amt = q.loan; q.loan = 0; q.loanT = 0;
    S.card = { em: '1f3e6', kind: 'bad', title: '대출 갚는 날', body: `${S.names[k]}: 빌린 ${b2F(amt)}을 은행에 갚아요` };
    b2Charge(S, k, amt, -1, '대출 상환', fx);
  }
}

/* ---------- AI ---------- */
function b2Danger(S, i, from) {
  let worst = 0, exp = 0;
  for (let s = 2; s <= 12; s++) { const k = (from + s) % 40, o = S.own[k]; if (o >= 0 && !b2Mate(S, o, i)) { const r = b2Toll(S, k); worst = Math.max(worst, r); exp += r * (6 - Math.abs(7 - s)) / 36; } }
  return { worst, exp };
}
function b2Reserve(S, i, lv) {
  const dz = b2Danger(S, i, S.p[i].pos);
  const late = B2_CELLS.some((c, k) => S.own[k] >= 0 && !b2Mate(S, S.own[k], i) && (S.h[k] || S.b[k]));
  return lv === 0 ? 80 : Math.round(Math.max(lv >= 2 ? 120 : 160, dz.exp * 1.3 + dz.worst * (lv >= 2 ? .3 : .4)) * (late ? 1.2 : 1));
}
function b2AiUseCpn(S, i, amt) { return amt >= 150 || S.p[i].cash < amt * 1.5; }
function b2AiLoanOk(S, who, from) { const a = b2Worth(S, who), b = b2Worth(S, from); return b <= a * 1.05 || RNG.chance(.25); }
/** 빚 갚을 돈: 무전기 → 덜 벌어 주는 건물부터 → 덜 벌어 주는 땅부터 */
function b2AiRaise(S, i) {
  const p = S.p[i];
  if (p.radio) return { t: 'sellr' };
  const pieces = [];
  b2Mine(S, i).forEach(k => {
    const c = B2_CELLS[k]; if (c.t !== 'city') return;
    if (S.h[k]) pieces.push({ k, kind: 'h', loss: c.r[4] / b2Cost(k, 'h') });
    if (S.b[k]) pieces.push({ k, kind: 'b', loss: c.r[3] / b2Cost(k, 'b') });
    if (S.v[k]) pieces.push({ k, kind: 'v', loss: (c.r[S.v[k]] - (S.v[k] > 1 ? c.r[1] : 0)) / b2Cost(k, 'v') });
  });
  if (pieces.length) { pieces.sort((a, b) => a.loss - b.loss); return { t: 'sellb', k: pieces[0].k, kind: pieces[0].kind }; }
  const ks = b2Mine(S, i).sort((a, b) => b2Toll(S, a) / B2_CELLS[a].p - b2Toll(S, b) / B2_CELLS[b].p);
  if (ks.length) return { t: 'selll', k: ks[0] };
  return null;
}
function b2AiBuild(S, i, reserve) {
  const p = S.p[i], spots = b2BuildSpots(S, i); if (!spots.length) return null;
  let best = null;
  spots.forEach(k => {
    const c = B2_CELLS[k], hit = 1 + (k >= 20 ? .1 : 0) + ([1, 3, 6, 8, 11].includes(k) ? .1 : 0);
    const opts = [];
    if (S.v[k] < 2) opts.push({ kind: 'v', gain: c.r[S.v[k] + 1] - (S.v[k] ? c.r[S.v[k]] : 0) });
    if (!S.b[k]) opts.push({ kind: 'b', gain: c.r[3] });
    if (!S.h[k]) opts.push({ kind: 'h', gain: c.r[4] });
    opts.forEach(o => { const cost = b2Cost(k, o.kind); if (p.cash - cost < reserve) return; const sc = o.gain / cost * hit; if (!best || sc > best.sc) best = { k, kind: o.kind, sc }; });
  });
  return best && best.sc > .5 ? { t: 'build', k: best.k, kind: best.kind } : null;
}
function b2AiSpace(S, i, lv) {
  const p = S.p[i], reserve = b2Reserve(S, i, lv);
  let best = { k: 0, sc: B2_SAL * 1.2 + (S.fund > 0 ? 0 : 0) }; // 기본: 출발(월급)
  if (S.fund >= 200) best = { k: B2_FOUT, sc: S.fund + (p.pos > B2_FOUT ? B2_SAL : 0) };
  B2_CELLS.forEach((c, k) => {
    if (k === B2_SPACE) return;
    const o = S.own[k];
    if (B2_BUY(k) && o < 0 && p.cash - c.p >= reserve * .6) { const sc = (c.t === 'kor' ? c.toll * 1.2 : c.t === 'veh' ? c.toll : c.r[4] * .5) + (k < B2_SPACE ? B2_SAL : 0); if (sc > best.sc) best = { k, sc }; }
    if (o === i && S.bmode === 'land' && c.t === 'city' && b2Half2(S, i) && !S.h[k]) { const sc = c.r[4] * .6 + B2_SAL; if (sc > best.sc) best = { k, sc }; }
  });
  return { t: 'fly', k: best.k };
}
function b2Ai(S, i, pr, lv) {
  const p = S.p[i], reserve = b2Reserve(S, i, lv);
  switch (pr.type) {
    case 'talent': return { t: 'tip', v: RNG.chance(.15) ? 0 : RNG.chance(.25) ? 10 : 1 };
    case 'loanq': return { t: b2AiLoanOk(S, i, S.lq.from) ? 'lok' : 'lno' };
    case 'coupon': return { t: 'cpn', use: b2AiUseCpn(S, i, S.cpn.amt) };
    case 'pick': return { t: 'pick', k: S.pk.ks.slice().sort((a, b) => b2BldVal(S, a) - b2BldVal(S, b))[0] };
    case 'debt': {
      const D = S.debts[0];
      if (p.cash >= D.amt) return { t: 'pay' };
      if (b2Raisable(S, i) >= D.amt) return b2AiRaise(S, i);
      if (!p.loanUsed && b2Raisable(S, i) + B2_LOAN >= D.amt) {
        const asked = S._lnAsk || {};
        const g = S.p.map((_, j) => j).filter(j => !b2Mate(S, i, j) && !S.p[j].out && asked[`${i}>${j}`] !== S.rollN).sort((a, b) => b2Worth(S, b) - b2Worth(S, a))[0];
        if (g != null) return { t: 'loan', to: g };
      }
      return { t: 'bankrupt' };
    }
    case 'buy': {
      const c = B2_CELLS[p.pos];
      if (p.cash < c.p) return { t: 'pass' };
      const left = p.cash - c.p, early = !b2Half2(S, i) || S.round <= 4;
      const want = lv === 0 ? left >= 50 && RNG.chance(.8) : left >= reserve * (early ? .45 : .8) || (c.t === 'kor' && left >= reserve * .5);
      return { t: want ? 'buy' : 'pass' };
    }
    case 'bld': { if (S.mg < 6) { const b = b2AiBuild(S, i, reserve); if (b) return b; } return { t: 'bdone' }; }
    case 'post': return { t: 'end' };
    case 'pre': case 'space': {
      if (p.loan && p.cash - p.loan >= reserve * 1.5) return { t: 'repay' };
      if (S.mg < 12) { const b = b2AiBuild(S, i, reserve * (lv >= 2 ? 1 : 1.2)); if (b) return b; }
      if (pr.type === 'space') return b2AiSpace(S, i, lv);
      if (p.isl && p.radio) { const risky = B2_CELLS.filter((c, k) => S.own[k] >= 0 && !b2Mate(S, S.own[k], i) && (S.h[k] || S.b[k])).length >= 4; if (!risky || lv === 0) return { t: 'radio' }; }
      return { t: 'roll' };
    }
  }
  return null;
}

/* ---------- 화면 ---------- */
function b2Bld(V, k) {
  return Array.from({ length: V.v[k] }, () => '<i class="mb-house"></i>').join('') + (V.b[k] ? '<i class="b2-bldg"></i>' : '') + (V.h[k] ? '<i class="mb-hotel"></i>' : '');
}
function b2CellHTML(V, k, o) {
  const c = B2_CELLS[k], xy = bdXY(k), own = V.own[k], corner = k % 10 === 0;
  const gc = c.t === 'city' ? B2_G[c.g].c : c.t === 'kor' ? '#7b2cbf' : c.t === 'veh' ? '#495057' : '';
  const st = `grid-column:${xy.c};grid-row:${xy.r};${own >= 0 ? `--oc:${b2Col(V, own)};` : ''}${gc ? `--gc:${gc};` : ''}`;
  const band = gc ? `<i class="mb-band">${c.t === 'city' ? b2Bld(V, k) : ''}</i>` : '';
  const price = B2_BUY(k) ? `<small class="mb-pr${own >= 0 ? ' rent' : ''}">${b2F(own >= 0 ? V.toll[k] : c.p)}</small>` : c.t === 'fout' ? `<small class="mb-pr rent">${b2F(V.fund)}</small>` : c.t === 'fin' ? `<small class="mb-pr">${b2F(B2_FUND_IN)}</small>` : '';
  const cls = `mb-cell b2c s-${xy.side} t-${c.t}${corner ? ' corner' : ''}${own >= 0 ? ' owned' : ''}${o.hl && o.hl.has(k) ? ' hl' : ''}${o.here === k ? ' here' : ''}${o.pick === k ? ' pick' : ''}`;
  return `<div class="${cls}" data-c="${k}" style="${st}" data-ui="cell:${k}">${band}<span class="mb-in">${img(c.em, 'mb-em')}<b>${c.short}</b>${price}</span>${own >= 0 ? '<i class="mb-own"></i>' : ''}</div>`;
}
function b2DeedHTML(V, k, cls = '') {
  const c = B2_CELLS[k], own = V.own[k];
  const zone = c.t === 'city' ? B2_G[c.g] : null;
  const head = zone ? `<div class="mb-dh" style="background:${zone.c}"><small>${zone.n}</small><b>${img(c.em, 'ic')} ${c.name}</b></div>` : `<div class="mb-dh plain">${img(c.em, 'ic')}<b>${c.name}</b></div>`;
  let body;
  if (zone) {
    const on = j => own >= 0 && (j === 0 || (j === 1 && V.v[k] === 1) || (j === 2 && V.v[k] === 2) || (j === 3 && V.b[k]) || (j === 4 && V.h[k]));
    body = `<table>${['대지료', '별장 1채', '별장 2채', '빌딩', '호텔'].map((l, j) => `<tr${on(j) ? ' class="on"' : ''}><td>${l}</td><td>${j ? '+' : ''}${b2F(c.r[j])}</td></tr>`).join('')}</table><p>통행료 = 대지료 + 지은 건물 통행료를 <b>모두 더한 값</b> (최대 ${b2F(c.r[0] + c.r[2] + c.r[3] + c.r[4])})<br>건설비 별장 ${b2F(zone.b[0])} · 빌딩 ${b2F(zone.b[1])} · 호텔 ${b2F(zone.b[2])}</p>`;
  } else body = `<table><tr class="${own >= 0 ? 'on' : ''}"><td>${c.t === 'veh' ? '이용료' : '통행료'}</td><td>${b2F(c.toll)}</td></tr></table><p>${c.t === 'kor' ? '한국 관광지 · 건물을 지을 수 없어요' : k === B2_SHUTTLE ? `탈것 · 건물 없음 · 우주여행 탑승료 ${b2F(B2_FARE)}도 주인이 받아요` : '탈것 · 건물을 지을 수 없어요'}</p>`;
  const foot = `<div class="mb-df"><span>값 ${b2F(c.p)}</span><span>팔면 ${b2F(Math.floor(c.p * (V.sellR || 1)))}</span></div>`;
  const ow = own >= 0 ? `<div class="mb-dow" style="--oc:${b2Col(V, own)}">${esc(V.P[own].name)}</div>` : '';
  return `<div class="mb-deed ${cls}">${head}${ow}${body}${foot}</div>`;
}
function b2Render(V, ui) {
  const busy = bdBusy(V), me = V.me, pr = busy ? null : V.prompt, L = ui.local;
  const rec = V.dxm && !busy ? V.dxm.rec : null;
  const G = BD_GEO || { bs: Math.min(innerWidth, innerHeight - 140), land: innerWidth > innerHeight };
  const myPr = !!pr, pt = pr ? pr.type : '';
  const spaceMe = myPr && pt === 'space';
  if (!spaceMe) L.b2Fly = null;
  const hl = new Set(); if (spaceMe) B2_CELLS.forEach((_, k) => { if (k !== B2_SPACE) hl.add(k); });
  const here = V.p[V.turn] ? V.p[V.turn].pos : -1;
  const cells = B2_CELLS.map((_, k) => b2CellHTML(V, k, { hl, here: pr && (pt === 'buy' || pt === 'bld') ? here : -1, pick: spaceMe ? L.b2Fly : null })).join('');
  const toks = V.p.map((p, i) => p.out ? '' : `<i class="bd-tok mb-tok${p.isl ? ' jailed' : ''}" data-pl="${i}" data-keep="tok${i}" data-keep-style style="--pc:${b2Col(V, i)}">${img(V.P[i].av)}</i>`).join('');
  const cd = V.card;
  let evc = '';
  if (cd && !busy) {
    if (cd.k != null) evc = `<div class="mb-ev k-${cd.kind}">${b2DeedHTML(V, cd.k, 'mini')}<div class="mb-evt">${cd.pre ? `<em>${cd.pre}</em>` : ''}<b>${cd.title}</b><span>${cd.body}</span></div></div>`;
    else evc = `<div class="mb-ev k-${cd.kind}"><div class="mb-card ${cd.kind}">${cd.pre ? `<em>${cd.pre}</em>` : ''}${cd.em ? img(cd.em) : ''}<b>${cd.title}</b><span>${cd.body}</span></div></div>`;
  }
  if (evc) evc = evc.replace('<div class="mb-ev', `<div data-keep="ev${keyHash(evc)}" class="mb-ev`);
  const center = `<div class="mb-center b2"><div class="mb-title">${img('1f30f', 'ic')} 세계 일주 2 <small>${V.mode === 'short' ? '단축 게임 · ' : V.mode === 'time' ? `남은 시간 ${Math.max(0, Math.ceil((V.endAt - Date.now()) / 60000))}분 · ` : ''}${V.round}바퀴째</small></div>
    <div class="mb-deck ch b2k">${img('1f511')}<small>행운 열쇠</small></div><div class="mb-deck cc b2f">${img('1f381')}<small>복지기금<br><b>${b2F(V.fund)}</b></small></div>
    ${G.land ? '' : '<div class="mb-tray" id="bd-host" data-keep="bd-host"></div>'}${evc}</div>`;
  const board = `<div class="mb-board b2" style="--bs:${G.bs.toFixed(1)}px">${cells}${center}<div class="bd-toks">${toks}</div></div>`;
  const pl = V.p.map((p, i) => {
    const props = B2_CELLS.map((c, k) => V.own[k] === i ? k : -1).filter(k => k >= 0);
    const chips = props.map(k => { const c = B2_CELLS[k]; return `<i class="mb-chip" style="background:${c.t === 'city' ? B2_G[c.g].c : c.t === 'kor' ? '#7b2cbf' : '#495057'}"></i>`; }).join('');
    const nm = `${V.team ? `<em class="bd-tm t${i % 2}">${i % 2 ? '홍' : '청'}</em>` : ''}${esc(V.P[i].name)}${i === me && V.P.filter(x => x.kind === 'local').length === 1 ? ' (나)' : ''}`;
    const extra = `${!V.half2[i] && !p.out ? '<em class="b2-h1">전반</em>' : ''}${p.isl ? ` ${img('1f3dd', 'ic')}${B2_ISL_TURNS - p.isl + 1}/${B2_ISL_TURNS}` : ''}${p.space ? ` ${img('1f680', 'ic')}` : ''}${p.radio ? ` ${img('1f4fb', 'ic')}${p.radio}` : ''}${p.cpn ? ` ${img('1f3ab', 'ic')}${p.cpn}` : ''}${p.loan ? ` ${img('1f3e6', 'ic')}${p.loanT}` : ''}`;
    if (G.land) return `<div class="mb-pl row${i === V.turn && !V.over ? ' cur' : ''}${p.out ? ' out' : ''}" data-seat="${i}" data-ui="pl:${i}"><i class="pc" style="background:${b2Col(V, i)}">${img(V.P[i].av)}</i><b class="nm">${nm}</b><span class="chips">${chips}</span>${extra ? `<small>${extra}</small>` : ''}<span class="cash">${p.out ? '파산' : b2F(p.cash)}</span></div>`;
    return `<div class="mb-pl${i === V.turn && !V.over ? ' cur' : ''}${p.out ? ' out' : ''}" data-seat="${i}" data-ui="pl:${i}"><i class="pc" style="background:${b2Col(V, i)}">${img(V.P[i].av)}</i><div class="pi"><b>${nm}</b><span class="cash">${p.out ? '파산' : b2F(p.cash)}</span><small>${p.out ? '' : `총 ${b2F(V.worth[i])}`}${extra}</small><span class="chips">${chips}</span></div></div>`;
  }).join('');
  const log = V.log.slice(G.land ? -4 : -7).map(l => `<li class="${l.c}">${esc(l.x)}</li>`).join('');
  const side = `<div class="mb-side">${G.land ? '<div class="mb-tray side" id="bd-host" data-keep="bd-host"></div>' : ''}<div class="mb-pls">${pl}</div>${V.team ? `<div class="mb-team"><em class="bd-tm t0">청</em> ${b2F(V.teamW[0])} · <em class="bd-tm t1">홍</em> ${b2F(V.teamW[1])}</div>` : ''}<ul class="mb-log" data-ui="log">${log}</ul></div>`;
  // 겹쳐 뜨는 창
  let over = '';
  const canManage = myPr && ['pre', 'space', 'bld'].includes(pt);
  if (myPr && pt === 'debt') over = b2DebtHTML(V, ui);
  else if (myPr && pt === 'pick') over = b2PickHTML(V);
  else if (L.b2Ln && myPr && ['pre', 'space', 'debt'].includes(pt)) over = b2LoanHTML(V);
  else if ((L.mbMg && canManage) || (myPr && pt === 'bld')) over = b2ManageHTML(V, ui, pt);
  const table = `<div class="mb b2${G.land ? ' land' : ''}">${board}${side}${over}</div>`;
  // 아래 버튼
  let bar = '';
  const mgB = btn(`${img('1f3d9', 'ic')} 내 땅`, null, 'white', { ui: 'mg' });
  const p = V.p[me];
  const lnB = p && !p.loanUsed && !p.out ? btn(`${img('1f3e6', 'ic')} 대출`, null, 'white', { ui: 'ln', sub: `${b2F(B2_LOAN)} · 1번` }) : '';
  if (V.over) bar = '';
  else if (!myPr) bar = `<div class="hint-line">${busy ? '이동 중…' : V.phase === 'talent' ? '장기자랑 심사 중…' : waitMsg(V) || '…'}</div>`;
  else {
    const k = p.pos, c = B2_CELLS[k];
    if (pt === 'pre') {
      const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null;
      if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
      const bt = V.spots[me].length ? `<br><small>굴리기 전에 <b>내 땅</b>에서 건물을 지을 수 있어요</small>` : !V.half2[me] ? '<br><small>아직 전반: 출발을 한 번 지나야 건물을 지어요</small>' : '';
      if (p.isl) {
        bar += `<div class="hint-line">${img('1f3dd', 'ic')} <b>무인도</b> ${B2_ISL_TURNS - p.isl + 1}/${B2_ISL_TURNS}번째<br><small>컵을 던져 <b>더블</b>이면 탈출 · 세 번 쉬면 다음 차례부터 나가요</small></div>`;
        if (p.radio) bar += btn(`${img('1f4fb', 'ic')} 무전기`, { t: 'radio' }, 'green half', { sub: '바로 탈출' });
        bar += btn(`${img('1f3b2', 'ic')} 더블 도전`, null, 'pink half', { ui: 'throw', sub: '컵을 던져도 돼요' });
      } else bar += `<div class="hint-line">컵을 <b>잡고 흔들다가 휙</b> 던지거나 버튼을 눌러요${V.again ? '<br><b>더블!</b> 한 번 더' : ''}${bt}</div>` + btn(`${img('1f3b2', 'ic')} 굴리기`, null, 'pink', { big: true, ui: 'throw' });
      bar += mgB + lnB;
      if (p.loan) bar += btn('대출 갚기', { t: 'repay' }, 'blue', { disabled: p.cash < p.loan, sub: `-${b2F(p.loan)} · ${p.loanT}턴 남음` });
    } else if (pt === 'space') {
      const o = V.own[B2_SHUTTLE], fee = !p.spaceFree && o >= 0 && !(V.team ? o % 2 === me % 2 : o === me) ? B2_FARE : 0, t = L.b2Fly;
      if (rec && rec.t === 'fly') bar += dxmBox(V.dxm, `<b>${B2_CELLS[rec.k].name}</b>(으)로 가면 좋아요`);
      bar += `<div class="hint-line">${img('1f680', 'ic')} <b>우주여행</b> · 판에서 <b>갈 칸을 누르세요</b><br><small>${fee ? `왕복선 주인 ${esc(V.P[o].name)}에게 탑승료 ${b2F(fee)}` : p.spaceFree ? '초대권: 탑승료 없음' : '왕복선 주인이 없어 무료'} · 출발을 지나면 월급</small></div>`;
      bar += btn(t != null ? `${B2_CELLS[t].name}(으)로 날아가기` : '갈 곳을 고르세요', t != null ? { t: 'fly', k: t } : null, 'pink', { big: true, disabled: t == null });
      bar += mgB + lnB;
    } else if (pt === 'buy') {
      if (rec) bar += dxmBox(V.dxm, rec.t === 'buy' ? `<b>${c.name}</b>을(를) 사는 게 좋아요` : '이번엔 <b>안 사는</b> 게 좋아요');
      bar += `<div class="hint-line"><b>${c.name}</b> ${b2F(c.p)}${p.cash < c.p ? `<br><small>현금 ${b2F(p.cash)} · 돈이 모자라요</small>` : ''}</div>`;
      bar += btn(`${img('1f3f7', 'ic')} 사기`, { t: 'buy' }, 'yellow' + (rec && rec.t === 'buy' ? ' hint' : ''), { big: true, disabled: p.cash < c.p, sub: `남는 돈 ${b2F(p.cash - c.p)}` });
      bar += btn('안 사기', { t: 'pass' }, 'white' + (rec && rec.t === 'pass' ? ' hint' : ''), { sub: '빈 땅으로 남아요' });
    } else if (pt === 'bld') {
      bar += `<div class="hint-line"><b>${c.name}</b>에 지을 건물을 고르세요</div>` + btn('다 지었어요', { t: 'bdone' }, 'yellow', { big: true });
    } else if (pt === 'post') {
      bar += btn(V.again ? '한 번 더 굴리기' : '차례 끝내기', { t: 'end' }, V.again ? 'pink' : 'yellow', { big: true, sub: V.again ? '더블!' : '' });
    } else if (pt === 'debt') {
      const D = V.debt, can = p.cash >= D.amt;
      bar += `<div class="hint-line"><b>${esc(D.why)}</b> ${b2F(D.amt)}<br><small>현금 ${b2F(p.cash)}${can ? '' : ` · <b>${b2F(D.amt - p.cash)}</b> 더 필요`}</small></div>`;
      bar += btn('갚기', { t: 'pay' }, 'yellow', { big: true, disabled: !can });
      if (V.raise[me] < D.amt) bar += btn('파산 선언', { t: 'bankrupt' }, 'red', { sub: '다 팔아도 모자라요' });
      bar += lnB;
    } else if (pt === 'coupon') {
      const C = V.cpn;
      if (rec) bar += dxmBox(V.dxm, rec.use ? '<b>우대권</b>을 쓰는 게 좋아요' : '이번엔 <b>아껴 두는</b> 게 좋아요');
      bar += `<div class="hint-line">${img('1f3ab', 'ic')} <b>${esc(C.why)}</b> ${b2F(C.amt)}<br><small>우대권 ${p.cpn}장 · 쓰면 이번 통행료를 안 내요</small></div>`;
      bar += btn('우대권 쓰기', { t: 'cpn', use: true }, 'green', { big: true }) + btn('그냥 내기', { t: 'cpn', use: false }, 'white', { disabled: false, sub: `-${b2F(C.amt)}` });
    } else if (pt === 'talent') {
      const T = V.tal;
      bar += `<div class="hint-line">${img('1f3a4', 'ic')} <b>${esc(V.P[T.seat].name)}</b>의 장기자랑! 상금을 주세요<br><small>${B2_TAL_MS / 1000}초 안에 안 고르면 1천</small></div>`;
      bar += btn('박수만', { t: 'tip', v: 0 }, 'white half') + btn('1천', { t: 'tip', v: 1 }, 'yellow half') + btn('1만', { t: 'tip', v: 10 }, 'green half', { disabled: p.cash < 10 });
    } else if (pt === 'loanq') {
      const Q = V.lq;
      bar += `<div class="hint-line">${img('1f3e6', 'ic')} <b>${esc(V.P[Q.from].name)}</b>이(가) 은행 대출 ${b2F(B2_LOAN)}에 <b>동의</b>해 달래요<br><small>게임에서 한 번만 · 3턴 안에 갚아요 · 내 돈은 안 나가요</small></div>`;
      bar += btn('동의', { t: 'lok' }, 'yellow', { big: true }) + btn('거절', { t: 'lno' }, 'white', { big: true });
    } else if (pt === 'pick') bar += `<div class="hint-line">반값에 팔 땅을 고르세요</div>`;
  }
  return { table, bar };
}
function b2Rows(V, me, mode) {
  const ks = B2_CELLS.map((_, k) => k).filter(k => V.own[k] === me);
  if (!ks.length) return '<p class="mb-empty">가진 땅이 없어요</p>';
  const p = V.p[me], spots = V.spots[me], sellOK = mode === 'debt' || ['pre', 'space', 'bld'].includes(mode);
  const D = mode === 'debt' ? V.debt : null, canGive = D && typeof D.to === 'number' && D.to >= 0;
  return ks.map(k => {
    const c = B2_CELLS[k], b = [];
    if (c.t === 'city' && spots.includes(k)) {
      [['v', V.v[k] < 2, `별장+${V.v[k] ? ` (${V.v[k] + 1}채째)` : ''}`], ['b', !V.b[k], '빌딩+'], ['h', !V.h[k], '호텔+']].forEach(([kind, ok, lb]) => { if (ok) b.push(btn(lb, { t: 'build', k, kind }, 'green sm', { disabled: p.cash < b2Cost(k, kind), sub: `-${b2F(b2Cost(k, kind))}` })); });
    }
    if (sellOK && c.t === 'city') {
      if (V.h[k]) b.push(btn('호텔 팔기', { t: 'sellb', k, kind: 'h' }, 'orange sm', { sub: `+${b2F(Math.floor(b2Cost(k, 'h') * V.sellR))}` }));
      if (V.b[k]) b.push(btn('빌딩 팔기', { t: 'sellb', k, kind: 'b' }, 'orange sm', { sub: `+${b2F(Math.floor(b2Cost(k, 'b') * V.sellR))}` }));
      if (V.v[k]) b.push(btn('별장 팔기', { t: 'sellb', k, kind: 'v' }, 'orange sm', { sub: `+${b2F(Math.floor(b2Cost(k, 'v') * V.sellR))}` }));
    }
    const face = c.p + (c.t === 'city' ? V.v[k] * b2Cost(k, 'v') + V.b[k] * b2Cost(k, 'b') + V.h[k] * b2Cost(k, 'h') : 0);
    if (sellOK) b.push(btn('땅 팔기', { t: 'selll', k }, 'purple sm', { sub: `+${b2F(Math.floor(face * V.sellR))}${face > c.p ? ' (건물 포함)' : ''}` }));
    if (canGive) b.push(btn('문서로 갚기', { t: 'give', k }, 'blue sm', { sub: `${b2F(face)} 셈` }));
    const st = c.t === 'city' && (V.v[k] || V.b[k] || V.h[k]) ? `<em>${[V.v[k] ? `별장 ${V.v[k]}` : '', V.b[k] ? '빌딩' : '', V.h[k] ? '호텔' : ''].filter(Boolean).join(' · ')}</em>` : '';
    const col = c.t === 'city' ? B2_G[c.g].c : c.t === 'kor' ? '#7b2cbf' : '#495057';
    return `<div class="mb-row"><span class="nm" data-ui="cell:${k}"><i style="background:${col}"></i>${c.name} ${st}<small>통행료 ${b2F(V.toll[k])}</small></span><span class="bt">${b.join('')}</span></div>`;
  }).join('');
}
function b2ManageHTML(V, ui, phase) {
  const me = V.me, p = V.p[me], half2 = V.half2[me];
  const tip = phase === 'bld' ? '내 땅에 왔어요. 지을 건물을 고르세요(여러 개 가능). 한 땅에 <b>별장 2채 · 빌딩 1 · 호텔 1</b>까지 지을 수 있고, 통행료는 <b>모두 더해서</b> 받아요.'
    : V.bmode === 'land' ? `건물은 <b>한 바퀴 돈 뒤 내 땅에 섰을 때</b> 지어요. ${['pre', 'space'].includes(phase) ? '굴리기 전에는 <b>팔기</b>만 할 수 있어요.' : ''}`
      : !half2 ? '아직 <b>전반</b>이에요. 출발을 한 번 지나야(한 바퀴) 건물을 지을 수 있어요.' : ['pre', 'space'].includes(phase) ? '굴리기 전에 <b>내 땅 어디에든</b> 건물을 짓거나 팔 수 있어요. 한 땅에 <b>별장 2채 · 빌딩 1 · 호텔 1</b>까지, 통행료는 <b>모두 더해서</b> 받아요.' : '건물은 <b>내 차례 시작(굴리기 전)</b>에 지어요.';
  return `<div data-keep="over" class="mb-over"><div class="mb-pan"><div class="mb-ph"><b>${img('1f3d9', 'ic')} 내 땅</b><span>현금 <b>${b2F(p.cash)}</b>${p.radio ? ` · ${img('1f4fb', 'ic')} 무전기 ${p.radio}` : ''}</span>${phase === 'bld' ? '' : '<button class="ibtn" data-ui="mg">✕</button>'}</div>
    <p class="mb-tip">${tip} 은행에 팔면 산 값의 <b>${V.sellR < 1 ? '절반' : '전부'}</b>를 돌려받아요.</p>
    ${p.radio && ['pre', 'space'].includes(phase) ? `<div class="mb-tgo">${btn(`${img('1f4fb', 'ic')} 무전기 팔기`, { t: 'sellr' }, 'white sm', { sub: `+${b2F(B2_RADIO_SELL)}` })}</div>` : ''}
    <div class="mb-list" data-scroll="mbl">${b2Rows(V, me, phase)}</div></div></div>`;
}
function b2DebtHTML(V) {
  const D = V.debt, me = V.me, p = V.p[me], short = Math.max(0, D.amt - p.cash), can = V.raise[me] >= D.amt;
  const toNm = D.to === 'fund' ? '복지기금' : D.to >= 0 ? esc(V.P[D.to].name) : '은행';
  return `<div data-keep="over" class="mb-over debt"><div class="mb-pan"><div class="mb-ph"><b>${img('26a0-fe0f', 'ic')} 돈이 모자라요</b></div>
    <div class="mb-dbt"><div><small>내야 할 돈</small><b>${b2F(D.amt)}</b><span>${esc(D.why)} → ${toNm}</span></div><div><small>지금 현금</small><b>${b2F(p.cash)}</b></div><div class="${short ? 'neg' : 'ok'}"><small>${short ? '모자란 돈' : '갚을 수 있어요'}</small><b>${short ? b2F(short) : '✓'}</b></div></div>
    <p class="mb-tip">${can ? `아래에서 <b>팔 건물</b>이나 <b>땅</b>을 직접 골라 돈을 마련한 뒤 <b>갚기</b>를 누르세요.${typeof D.to === 'number' && D.to >= 0 ? ' 상대에게 <b>땅 문서</b>를 넘겨 갚을 수도 있어요(거스름돈 없음).' : ''}` : `땅과 건물을 다 팔아도 <b>${b2F(V.raise[me])}</b>밖에 안 돼요. ${p.loanUsed ? '' : '<b>대출</b>(다른 사람 동의)을 받거나 '}<b>파산 선언</b>을 해요.`}</p>
    ${p.radio ? `<div class="mb-tgo">${btn(`${img('1f4fb', 'ic')} 무전기 팔기`, { t: 'sellr' }, 'white sm', { sub: `+${b2F(B2_RADIO_SELL)}` })}</div>` : ''}
    <div class="mb-list" data-scroll="mbl">${b2Rows(V, me, 'debt')}</div></div></div>`;
}
function b2LoanHTML(V) {
  const me = V.me, others = V.p.map((_, i) => i).filter(i => i !== me && !V.p[i].out && !(V.team && i % 2 === me % 2));
  return `<div data-keep="over" class="mb-over"><div class="mb-pan sm"><div class="mb-ph"><b>${img('1f3e6', 'ic')} 은행 대출</b><button class="ibtn" data-ui="ln">✕</button></div>
    <p class="mb-tip">게임에서 <b>한 번</b>, 다른 사람 <b>한 명의 동의</b>를 받아 은행에서 <b>${b2F(B2_LOAN)}</b>을 빌려요. 내 차례 <b>3번째</b>가 되면 자동으로 갚아요(못 갚으면 땅을 팔아야 해요). 누구에게 동의를 부탁할까요?</p>
    <div class="mb-tgo">${others.map(j => btn(`${img(V.P[j].av, 'ic')} ${esc(V.P[j].name)}`, { t: 'loan', to: j }, 'yellow')).join('')}</div></div></div>`;
}
function b2PickHTML(V) {
  return `<div data-keep="over" class="mb-over"><div class="mb-pan sm"><div class="mb-ph"><b>${img('1f4b5', 'ic')} 반액 대매출</b></div><p class="mb-tip">가장 비싼 땅이 여러 곳이에요. <b>반값</b>에 은행에 팔 땅을 고르세요.</p>
    <div class="mb-tgo">${V.pk.ks.map(k => btn(B2_CELLS[k].name, { t: 'pick', k }, 'yellow', { sub: `+${b2F(Math.floor((B2_CELLS[k].p + V.v[k] * b2Cost(k, 'v') + V.b[k] * b2Cost(k, 'b') + V.h[k] * b2Cost(k, 'h')) / 2))}` })).join('')}</div></div></div>`;
}
GAMES.board2.render = b2Render;
GAMES.board2.afterRender = bdAfterRender;
GAMES.board2.onUi = function (n, t, ui, V) {
  const L = ui.local;
  const re = () => { Sound.play('click'); ui.rerender(); };
  if (n === 'motion') { Sound.play('click'); Dice3D.askPerm(false); return; }
  if (n === 'throw') { Sound.play('click'); if (!(typeof Dice3D !== 'undefined' && Dice3D.throwNow && Dice3D.throwNow())) ui.send({ t: 'roll' }); return; }
  if (n === 'mg') { L.mbMg = !L.mbMg; L.b2Ln = false; return re(); }
  if (n === 'ln') { L.b2Ln = !L.b2Ln; L.mbMg = false; return re(); }
  if (n === 'log') {
    Sound.play('click');
    UI.modal({ icon: '1f4dc', title: '기록', html: `<ul class="mb-logall">${V.log.slice().reverse().map(l => `<li class="${l.c}"><small>${l.r}바퀴</small> ${esc(l.x)}</li>`).join('')}</ul>`, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true, cls: 'mb-logm' });
    return;
  }
  if (n.startsWith('pl:')) {
    const i = +n.slice(3), ks = B2_CELLS.map((_, k) => k).filter(k => V.own[k] === i), p = V.p[i]; Sound.play('click');
    UI.modal({ icon: V.P[i].av, title: `${esc(V.P[i].name)}의 재산`, html: `<p>현금 <b>${b2F(p.cash)}</b> · 총자산 <b>${b2F(V.worth[i])}</b>${p.radio ? ` · 무전기 ${p.radio}` : ''}${p.cpn ? ` · 우대권 ${p.cpn}` : ''}${p.loan ? ` · 대출 ${b2F(p.loan)} (${p.loanT}턴 남음)` : ''}</p><div class="mb-deeds">${ks.map(k => b2DeedHTML(V, k, 'mini')).join('') || '<p>가진 땅이 없어요</p>'}</div>`, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true, cls: 'mb-pm' });
    return;
  }
  if (n.startsWith('cell:')) {
    const k = +n.slice(5), c = B2_CELLS[k];
    if (V.prompt && V.prompt.type === 'space' && !bdBusy(V)) { if (k === B2_SPACE) { UI.toast('우주여행 칸으로는 갈 수 없어요'); return; } L.b2Fly = k; return re(); }
    Sound.play('click');
    let h;
    if (B2_BUY(k)) h = b2DeedHTML(V, k);
    else h = `<p>${{
      go: `지나가거나 서면 월급 ${b2F(B2_SAL)}을 받아요. 처음 한 바퀴를 돌면(<b>후반</b>) 건물을 지을 수 있어요.`,
      isl: `서면 <b>${B2_ISL_TURNS}번</b> 쉬어요. 내 차례마다 주사위를 던져 <b>더블</b>이면 바로 나가요(한 번 더는 없음). <b>무전기</b>가 있으면 바로 나와요. 갇혀 있어도 통행료는 받아요.`,
      fout: `서면 <b>복지기금</b>에 모인 돈을 모두 가져가요. 지금 <b>${b2F(V.fund)}</b>`,
      fin: `서면 <b>${b2F(B2_FUND_IN)}</b>을 복지기금으로 내요. 받는 곳에 서는 사람이 가져가요.`,
      space: `서면 차례가 끝나요(더블이어도). <b>다음 차례</b>에 주사위 대신 <b>원하는 칸</b>으로 날아가요. 우주왕복선 주인이 있으면 탑승료 ${b2F(B2_FARE)}를 내요(주인 본인·초대권은 무료). 출발을 지나면 월급을 받아요.`,
      key: '행운 열쇠 30장 중 한 장을 뽑아요. 이동 12 · 받기 7 · 내기 6 · 무전기 1 · 반액 대매출 2 · 우대권 2.',
    }[c.t]}</p>`;
    UI.modal({ icon: c.em || '1f3d9', title: c.name, html: h, buttons: [{ label: '닫기', v: true, cls: 'yellow' }], dismiss: true, cls: 'mb-cm' });
  }
};

const B2_RULES_F = team => [
  ['목표', team ? '<p>4명이 <b>2:2</b>로 편을 나눠요. 1·3번째 자리가 <b>청팀</b>, 2·4번째 자리가 <b>홍팀</b>이에요. 상대 팀 두 사람을 모두 <b>파산</b>시키면 이겨요. 시간 제한이면 팀 총자산이 많은 팀이 이겨요.</p><ul><li>같은 팀 땅은 <b>통행료가 없어요</b>(같은 팀의 여객기·유람선·우주왕복선도 무료).</li><li>돈이 모자라면 <b>같은 팀이 현금으로 먼저</b> 도와줘요. 그래도 모자라면 내가 팔 것을 골라요.</li><li>생일 축하금·장기자랑 상금은 <b>상대 팀</b>만 줘요.</li><li>대출 동의는 <b>상대 팀</b> 한 명에게 받아요.</li></ul>' : '<p>주사위로 세계를 돌며 도시를 사고 건물을 지어 통행료를 받아요. 다른 사람이 모두 <b>파산</b>하고 혼자 남으면 이겨요. 시간 제한이면 총자산(현금 + 땅·건물을 모두 은행에 팔았을 때 받는 돈 − 대출)이 가장 많은 사람이 이겨요.</p>'],
  ['게임 방식 (시작할 때 고름)', `<table class="rb-tbl"><tr><td>기본: 끝까지</td><td>한 사람만 남을 때까지 해요.</td></tr><tr><td>단축 게임</td><td>모두 ${b2F(B2_SHORT_BONUS)}을 더 받고 <b>전반 없이</b> 처음부터 건물을 지어요.</td></tr><tr><td>시간 제한 45분</td><td>시간이 되면 총자산으로 순위를 정해요.</td></tr><tr><td>건물 짓는 때</td><td><b>내 차례 시작</b>(굴리기 전, 내 땅 어디에든 · 설명서 방식) 또는 <b>내 땅에 섰을 때</b>(그 땅에만) 중에서 골라요.</td></tr><tr><td>은행에 팔 때</td><td><b>제값</b>(기본) 또는 <b>반값</b> 중에서 골라요.</td></tr></table><p class="small">내가 파산하면 그 판은 바로 끝나고 남은 사람은 총자산으로 순위를 정해요.</p>`],
  ['시작 · 월급', `<p>3~4명이면 한 사람에 <b>${b2F(B2_START(4))}</b>(50만 3장 · 10만 10장 · 5만·2만·1만·5천·1천 5장씩), 2명이면 두 배 <b>${b2F(B2_START(2))}</b>으로 시작해요. 모두 주사위를 굴려 가장 큰 사람부터 시작해요. <b>출발</b>을 지나거나 서면 월급 <b>${b2F(B2_SAL)}</b>을 받아요(무인도로 가라는 열쇠는 예외).</p>`],
  ['내 차례', '<ol><li>컵을 <b>잡고 흔들다가 휙</b> 던져요. 두 눈의 합만큼 한 칸씩 가요. 나온 눈은 주사위가 <b>실제로 굴러 멈춘 대로</b>예요.</li><li><b>더블</b>이면 한 번 더 굴려요. 단, 무인도·우주여행 칸에 서면 거기서 끝나요.</li><li>도착한 칸의 일을 해요. 돈이 나가면 왜, 누구에게, 얼마를 냈는지 가운데 카드와 기록에 남아요.</li></ol>'],
  ['전반 · 후반 (건물)', '<ul><li><b>전반</b>: 처음 한 바퀴를 돌기 전에는 <b>땅만</b> 살 수 있어요.</li><li><b>후반</b>: 출발을 한 번 지나면 건물을 지을 수 있어요(사람마다 따로).</li><li>한 땅에 <b>별장 2채 · 빌딩 1채 · 호텔 1채</b>까지 지을 수 있고, 아무 순서로 지어도 돼요.</li><li>통행료는 <b>대지료 + 별장(1채/2채) + 빌딩 + 호텔</b>을 모두 더한 값이에요. 칸을 누르면 땅 문서를 볼 수 있어요.</li><li>건설비(지역별): 아시아·아프리카 별장 5만·빌딩 15만·호텔 25만 · 유럽·북아메리카 10/30/50만 · 명승지 15/45/75만 · 대도시 20/60/100만.</li><li>한국 관광지(제주도·부산·서울)와 탈것(여객기·유람선·우주왕복선)에는 건물을 못 지어요.</li></ul>'],
  ['땅 사기 · 통행료', '<ul><li>주인 없는 땅에 서면 문서 값을 은행에 내고 살 수 있어요. 안 사면 <b>빈 땅</b>으로 남아요(경매 없음).</li><li>남의 땅에 서면 문서에 적힌 통행료를 바로 내요.</li><li>대표 통행료: 제주도 30만 · 부산 60만 · <b>서울 200만</b> · 여객기 30만 · 유람선 25만 · 우주왕복선 40만.</li></ul>'],
  ['돈이 모자라면 · 대출 · 파산', `<ul><li>낼 돈이 모자라면 <b>빚 갚기 창</b>이 떠요. <b>어떤 건물·땅을 팔지 직접 골라요.</b> 은행은 산 값(설정에 따라 반값)으로 사 줘요.</li><li>사람에게 진 빚이면 <b>땅 문서를 넘겨</b> 갚을 수도 있어요. 땅값 + 건물값으로 셈하고 <b>거스름돈은 없어요</b>.</li><li><b>대출</b>: 게임에서 한 번, 다른 사람 한 명의 <b>동의</b>를 받아 은행에서 ${b2F(B2_LOAN)}을 빌려요. 내 차례 3번째에 자동으로 갚아요.</li><li>다 팔아도 모자라면 <b>파산</b>: 남은 돈은 빚진 곳으로, 땅은 은행으로 돌아가요. 먼저 파산한 순서대로 아래 순위예요.</li></ul>`],
  ['특별한 칸', `<ul><li>${img('1f3dd', 'ic')} <b>무인도</b>: 서면 <b>3번</b> 쉬어요. 내 차례마다 <b>더블</b>이 나오면 바로 나가요(한 번 더는 없음). <b>무전기</b>가 있으면 바로 탈출. 갇혀 있어도 통행료는 받아요.</li><li>${img('1f4b8', 'ic')} <b>복지기금 내는 곳</b>(서울 앞): ${b2F(B2_FUND_IN)}을 기금으로 내요.</li><li>${img('1f381', 'ic')} <b>복지기금 받는 곳</b>: 모인 기금을 <b>모두</b> 가져가요.</li><li>${img('1f30f', 'ic')} <b>우주여행</b>: 서면 차례가 끝나요. 다음 차례에 주사위 대신 <b>원하는 칸</b>으로 날아가요. 우주왕복선 주인에게 탑승료 ${b2F(B2_FARE)}(주인이 없거나 본인이면 무료). 출발을 지나면 월급.</li></ul>`],
  ['행운 열쇠 (30장)', `<table class="rb-tbl"><tr><td>이동 12</td><td>항공 여행(여객기 → 타이베이) · 유람선 여행(유람선 → 베이징) · 고속도로(출발) · 국내 관광 3(제주·부산·서울) · 뒤로 2칸 · 뒤로 3칸 · 무인도(월급 없음) · 복지기금 배당 · 세계 일주(한 바퀴: 월급 + 기금) · 우주여행 초대권(탑승료 없음)</td></tr><tr><td>받기 7</td><td>노벨 평화상 30만 · 복권 20만 · 자동차 경주 10만 · 장학금 10만 · 연금 5만 · 생일 축하(모두에게 1천씩) · 파티 초대권(장기자랑: 다른 사람이 0/1천/1만 상금)</td></tr><tr><td>내기 6</td><td>방범비(호텔 5만·빌딩 3만·별장 1만씩) · 수리비(10/6/3만) · 종합 소득세(15/10/5만) · 과속 벌금 5만 · 병원비 5만 · 유학비 10만</td></tr><tr><td>간직 5</td><td>무전기 1(무인도 탈출 · 은행에 20만에 팔기) · 반액 대매출 2(가장 비싼 땅을 건물과 함께 반값에 은행에) · 우대권 2(통행료 한 번 면제, 쓸지 직접 고름)</td></tr></table><p class="small">이동 열쇠로 출발을 지나면 월급을 받아요(뒤로 가기·무인도는 제외). 무전기·우대권은 쓰면 열쇠 더미 맨 아래로 돌아가요.</p>`],
];
const B2_RULES = B2_RULES_F(false);

/* ---------- 2:2 팀전 (1·3번째 = 청팀, 2·4번째 = 홍팀) ---------- */
GAMES.board2team = Object.assign({}, GAMES.board2, {
  id: 'board2team', name: '세계 일주 2 팀전', color: 'purple', minP: 4, maxP: 4, team: true,
  tag: '4인 · 2:2 팀전', goal: '상대 팀 두 사람을 모두 파산시키면 승리', payout: '이긴 팀 판돈 × 2',
  setup(P, o = {}) { const S = GAMES.board2.setup(P, o); S.team = true; return S; },
});
