'use strict';
/* =========================================================
   마작 핵심 계산 (일본식 리치 마작): 패 번호 · 샹텐 · 화료 나누기 · 역 · 부수 · 점수
   패 번호 k: 0~8 만 1~9, 9~17 통 1~9, 18~26 삭 1~9, 27~30 동남서북, 31~33 백발중
   ========================================================= */
const MJ_WIND = ['동', '남', '서', '북'], MJ_HONOR = ['동', '남', '서', '북', '백', '발', '중'];
const mjSuit = k => k < 27 ? (k / 9) | 0 : 3, mjNum = k => k % 9 + 1;
const mjHonor = k => k >= 27, mjTerm = k => k < 27 && (k % 9 === 0 || k % 9 === 8), mjYao = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
const MJ_GREEN = new Set([19, 20, 21, 23, 25, 32]);
const mjName = k => k < 27 ? `${mjNum(k)}${'만통삭'[mjSuit(k)]}` : MJ_HONOR[k - 27];
/** 도라 표시패 → 도라 */
const mjDoraOf = k => k < 27 ? mjSuit(k) * 9 + (k % 9 + 1) % 9 : k < 31 ? 27 + (k - 27 + 1) % 4 : 31 + (k - 31 + 1) % 3;
const mjCounts = tiles => { const c = Array(34).fill(0); for (const t of tiles) c[t.k !== undefined ? t.k : t]++; return c; };

/* ---------- 샹텐 (0 = 텐파이, -1 = 화료) ---------- */
function mjShantenStd(c, nMeld) {
  let best = 8 - 2 * nMeld;
  const total = c.reduce((a, b) => a + b, 0);
  const dfs = (i, m, t, p, left) => {
    while (i < 34 && !c[i]) i++;
    const mm = m + nMeld;
    if (i >= 34) { const tt = Math.min(t, 4 - mm); const s = 8 - 2 * mm - tt - p; if (s < best) best = s; return; }
    // 남은 패로 줄일 수 있는 최대치로 가지치기
    const bound = 8 - 2 * mm - Math.min(t, 4 - mm) - p - Math.min(Math.floor(left / 3) * 2 + 1, 2 * (4 - mm) + 1);
    if (bound >= best) return;
    if (c[i] >= 3) { c[i] -= 3; dfs(i, m + 1, t, p, left - 3); c[i] += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, m + 1, t, p, left - 3); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (!p && c[i] >= 2) { c[i] -= 2; dfs(i, m, t, 1, left - 2); c[i] += 2; }
    if (c[i] >= 2 && mm + t < 4) { c[i] -= 2; dfs(i, m, t + 1, p, left - 2); c[i] += 2; }
    if (mm + t < 4 && i < 27 && i % 9 <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, m, t + 1, p, left - 2); c[i]++; c[i + 1]++; }
    if (mm + t < 4 && i < 27 && i % 9 <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, m, t + 1, p, left - 2); c[i]++; c[i + 2]++; }
    c[i]--; dfs(i + (c[i] ? 0 : 1), m, t, p, left - 1); c[i]++;
  };
  dfs(0, 0, 0, 0, total);
  return best;
}
function mjShantenChiitoi(c) { let pairs = 0, kinds = 0; for (let k = 0; k < 34; k++) { if (c[k]) kinds++; if (c[k] >= 2) pairs++; } return 6 - pairs + Math.max(0, 7 - kinds); }
function mjShantenKokushi(c) { let kinds = 0, pair = 0; for (let k = 0; k < 34; k++) if (mjYao(k) && c[k]) { kinds++; if (c[k] >= 2) pair = 1; } return 13 - kinds - pair; }
function mjShanten(c, nMeld = 0) { let s = mjShantenStd(c, nMeld); if (!nMeld) s = Math.min(s, mjShantenChiitoi(c), mjShantenKokushi(c)); return s; }
/** 텐파이일 때 기다리는 패 (c는 13장 기준) */
function mjWaits(c, nMeld = 0) {
  const w = [];
  for (let k = 0; k < 34; k++) { if (c[k] >= 4) continue; c[k]++; if (mjShanten(c, nMeld) === -1) w.push(k); c[k]--; }
  return w;
}

/* ---------- 화료 나누기 ---------- */
function mjDecomp(c, need) {
  const out = [], seen = new Set();
  const rec = (groups, i) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { if (groups.length === need) { const sig = groups.map(g => g.t + g.k).sort().join(); if (!seen.has(sig)) { seen.add(sig); out.push(groups.slice()); } } return; }
    if (groups.length >= need) return;
    if (c[i] >= 3) { c[i] -= 3; groups.push({ t: 'pon', k: i }); rec(groups, i); groups.pop(); c[i] += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; groups.push({ t: 'run', k: i }); rec(groups, i); groups.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
  };
  const res = [];
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2; out.length = 0; seen.clear(); rec([], 0);
    out.forEach(g => res.push({ pair: p, groups: g })); c[p] += 2;
  }
  return res;
}

/* ---------- 역 · 부수 · 점수 ---------- */
const MJ_YAKU_NAME = {
  riichi: '리치', dbl: '더블 리치', ippatsu: '일발', tsumo: '멘젠 쯔모', pinfu: '핑후', tanyao: '탕야오', iipeiko: '이페코', haku: '역패 백', hatsu: '역패 발', chun: '역패 중', seat: '자풍패', round: '장풍패',
  haitei: '해저로월', houtei: '하저로어', rinshan: '영상개화', chankan: '창깡', sanshoku: '삼색동순', ittsu: '일기통관', chanta: '찬타', junchan: '준찬타', toitoi: '또이또이', sanankou: '산안커', sankantsu: '산깡쯔',
  doukou: '삼색동각', honroutou: '혼노두', shousangen: '소삼원', chiitoi: '치또이쯔', honitsu: '혼일색', chinitsu: '청일색', ryanpeiko: '량페코',
  kokushi: '국사무쌍', suuankou: '스안커', daisangen: '대삼원', shousuushii: '소사희', daisuushii: '대사희', tsuuiisou: '자일색', chinroutou: '청노두', ryuuiisou: '녹일색', chuuren: '구련보등', suukantsu: '스깡쯔', tenhou: '천화', chiihou: '지화',
  dora: '도라', ura: '뒷도라', aka: '적도라',
};
function mjBasePts(han, fu, yakuman) {
  if (yakuman) return 8000 * yakuman;
  if (han >= 13) return 8000; if (han >= 11) return 6000; if (han >= 8) return 4000; if (han >= 6) return 3000; if (han >= 5) return 2000;
  return Math.min(2000, fu * Math.pow(2, han + 2));
}
const mjUp = v => Math.ceil(v / 100) * 100;
/** 점수: ron이면 {ron}, 쯔모면 {oya, ko} (내야 할 몫) */
function mjPay(base, dealer, tsumo) {
  if (!tsumo) return { ron: mjUp(base * (dealer ? 6 : 4)) };
  return dealer ? { all: mjUp(base * 2) } : { oya: mjUp(base * 2), ko: mjUp(base) };
}
const mjLimit = (han, fu, ym) => ym ? (ym > 1 ? `${ym}배 역만` : '역만') : han >= 13 ? '헤아림 역만' : han >= 11 ? '삼배만' : han >= 8 ? '배만' : han >= 6 ? '하네만' : (han >= 5 || mjBasePts(han, fu) >= 2000) ? '만관' : '';
/**
 * 화료 판정과 최고 점수
 * closed: 손 안의 패 번호 목록 (화료패 포함 14 - 3×부로 장), melds: [{t:'chi'|'pon'|'kan', k, open:bool}] (chi의 k는 가장 작은 패)
 * ctx: { win, tsumo, seatWind, roundWind, riichi, dbl, ippatsu, haitei, houtei, rinshan, chankan, tenhou, chiihou, dora:[k], ura:[k], aka, dealer }
 */
function mjScore(closed, melds, ctx) {
  const c = mjCounts(closed), menzen = melds.every(m => !m.open);
  const allK = [...closed, ...melds.flatMap(m => m.t === 'chi' ? [m.k, m.k + 1, m.k + 2] : Array(m.t === 'kan' ? 4 : 3).fill(m.k))];
  const doraN = ks => allK.reduce((a, k) => a + ks.filter(d => d === k).length, 0);
  const extras = (yaku) => {
    if (ctx.dora) { const d = doraN(ctx.dora.map(mjDoraOf)); if (d) yaku.push(['dora', d]); }
    if (ctx.riichi && ctx.ura) { const d = doraN(ctx.ura.map(mjDoraOf)); if (d) yaku.push(['ura', d]); }
    if (ctx.aka) yaku.push(['aka', ctx.aka]);
  };
  const situ = (yaku) => { // 상황 역
    if (ctx.dbl) yaku.push(['dbl', 2]); else if (ctx.riichi) yaku.push(['riichi', 1]);
    if (ctx.ippatsu && ctx.riichi) yaku.push(['ippatsu', 1]);
    if (ctx.tsumo && menzen) yaku.push(['tsumo', 1]);
    if (ctx.haitei && ctx.tsumo && !ctx.rinshan) yaku.push(['haitei', 1]);
    if (ctx.houtei && !ctx.tsumo) yaku.push(['houtei', 1]);
    if (ctx.rinshan && ctx.tsumo) yaku.push(['rinshan', 1]);
    if (ctx.chankan && !ctx.tsumo) yaku.push(['chankan', 1]);
  };
  const results = [];
  const finish = (yaku, fu, ym, desc) => {
    let han = 0; if (!ym) { if (!yaku.length) return; extras(yaku); han = yaku.reduce((a, y) => a + y[1], 0); }
    const base = mjBasePts(han, fu, ym), pay = mjPay(base, ctx.dealer, ctx.tsumo);
    const total = pay.ron || (pay.all ? pay.all * 3 : pay.oya + pay.ko * 2);
    results.push({ yaku, han, fu, ym, base, pay, total, desc, limit: mjLimit(han, fu, ym) });
  };
  const yakumanCommon = (ys) => { if (ctx.tenhou) ys.push(['tenhou', 1]); if (ctx.chiihou) ys.push(['chiihou', 1]); };
  // 1) 국사무쌍
  if (menzen && closed.length === 14 && mjShantenKokushi(c) === -1) { const ys = [['kokushi', 1]]; yakumanCommon(ys); finish(ys.map(y => [y[0], 13]), 0, ys.length, 'kokushi'); return mjBest(results); }
  // 2) 치또이쯔
  if (menzen && closed.length === 14 && mjShantenChiitoi(c) === -1) {
    const yaku = [['chiitoi', 2]]; situ(yaku); const ys = []; yakumanCommon(ys);
    if (allK.every(k => mjHonor(k))) ys.push(['tsuuiisou', 1]);
    if (ys.length) finish(ys.map(y => [y[0], 13]), 0, ys.length);
    else {
      if (allK.every(k => !mjYao(k))) yaku.push(['tanyao', 1]);
      if (allK.every(k => mjYao(k))) yaku.push(['honroutou', 2]);
      const suits = new Set(allK.filter(k => !mjHonor(k)).map(mjSuit)), hon = allK.some(mjHonor);
      if (suits.size === 1) yaku.push(hon ? ['honitsu', 3] : ['chinitsu', 6]);
      finish(yaku, 25, 0, 'chiitoi');
    }
  }
  // 3) 일반형
  const need = 4 - melds.length;
  for (const d of mjDecomp(c, need)) {
    const closedG = d.groups.map(g => ({ t: g.t, k: g.k, open: false, closedG: true }));
    // 화료패가 들어간 자리마다 대기 모양이 다름 → 모두 해 보고 가장 높은 점수
    const waitOpts = [];
    closedG.forEach((g, i) => {
      if (g.t === 'run' && ctx.win >= g.k && ctx.win <= g.k + 2) { const pos = ctx.win - g.k, n = mjNum(g.k); waitOpts.push({ i, w: pos === 1 ? 'kanchan' : (pos === 0 && n === 7) || (pos === 2 && n === 1) ? 'penchan' : 'ryanmen' }); }
      if (g.t === 'pon' && g.k === ctx.win) waitOpts.push({ i, w: 'shanpon' });
    });
    if (d.pair === ctx.win) waitOpts.push({ i: -1, w: 'tanki' });
    for (const wo of waitOpts) {
      const G = closedG.map((g, i) => (i === wo.i && g.t === 'pon' && !ctx.tsumo) ? { ...g, open: true, ronPon: true } : g).concat(melds.map(m => ({ t: m.t === 'chi' ? 'run' : m.t, k: m.k, open: m.open, kan: m.t === 'kan' })));
      mjEvalStd(G, d.pair, wo.w, menzen, ctx, allK, situ, finish);
    }
  }
  return mjBest(results);
}
function mjBest(rs) { if (!rs.length) return null; return rs.sort((a, b) => b.total - a.total || b.han - a.han)[0]; }
function mjEvalStd(G, pair, wait, menzen, ctx, allK, situ, finish) {
  const runs = G.filter(g => g.t === 'run'), trip = G.filter(g => g.t !== 'run'), kans = G.filter(g => g.t === 'kan' || g.kan);
  const yakuhaiK = k => k >= 31 || k === ctx.seatWind || k === ctx.roundWind;
  const conc = trip.filter(g => !g.open).length; // 안커 (닫힌 깡 포함)
  const ys = []; // 역만
  if (ctx.tenhou) ys.push('tenhou'); if (ctx.chiihou) ys.push('chiihou');
  if (conc === 4) ys.push('suuankou');
  const dr = [31, 32, 33].filter(k => trip.some(g => g.k === k)).length;
  if (dr === 3) ys.push('daisangen');
  const wn = [27, 28, 29, 30].filter(k => trip.some(g => g.k === k)).length;
  if (wn === 4) ys.push('daisuushii'); else if (wn === 3 && pair >= 27 && pair <= 30) ys.push('shousuushii');
  if (allK.every(mjHonor)) ys.push('tsuuiisou');
  if (allK.every(mjTerm)) ys.push('chinroutou');
  if (allK.every(k => MJ_GREEN.has(k))) ys.push('ryuuiisou');
  if (kans.length === 4) ys.push('suukantsu');
  if (menzen && allK.every(k => !mjHonor(k)) && new Set(allK.map(mjSuit)).size === 1) {
    const cc = Array(9).fill(0); allK.forEach(k => cc[k % 9]++); const base = [3, 1, 1, 1, 1, 1, 1, 1, 3];
    if (base.every((b, i) => cc[i] >= b)) ys.push('chuuren');
  }
  if (ys.length) { finish(ys.map(y => [y, 13]), 0, ys.length); return; }
  const yaku = []; situ(yaku);
  // 핑후
  const pinfu = menzen && runs.length === 4 && !yakuhaiK(pair) && wait === 'ryanmen';
  if (pinfu) yaku.push(['pinfu', 1]);
  if (allK.every(k => !mjYao(k))) yaku.push(['tanyao', 1]);
  // 이페코 · 량페코
  if (menzen) { const rc = {}; runs.forEach(g => { rc[g.k] = (rc[g.k] || 0) + 1; }); const pairsN = Object.values(rc).reduce((a, n) => a + (n >= 2 ? (n >= 4 ? 2 : 1) : 0), 0); if (pairsN >= 2) yaku.push(['ryanpeiko', 3]); else if (pairsN === 1) yaku.push(['iipeiko', 1]); }
  // 역패
  for (const g of trip) { if (g.k === 31) yaku.push(['haku', 1]); if (g.k === 32) yaku.push(['hatsu', 1]); if (g.k === 33) yaku.push(['chun', 1]); if (g.k === ctx.seatWind) yaku.push(['seat', 1]); if (g.k === ctx.roundWind) yaku.push(['round', 1]); }
  const op = menzen ? 0 : 1;
  // 삼색동순 · 일기통관
  for (let n = 0; n < 7; n++) if ([0, 1, 2].every(s => runs.some(g => g.k === s * 9 + n))) { yaku.push(['sanshoku', 2 - op]); break; }
  for (let s = 0; s < 3; s++) if ([0, 3, 6].every(n => runs.some(g => g.k === s * 9 + n))) { yaku.push(['ittsu', 2 - op]); break; }
  // 찬타 · 준찬타
  const hasYao = g => g.t === 'run' ? (g.k % 9 === 0 || g.k % 9 === 6) : mjYao(g.k);
  if (runs.length && G.every(hasYao) && mjYao(pair)) {
    if (allK.some(mjHonor)) yaku.push(['chanta', 2 - op]); else yaku.push(['junchan', 3 - op]);
  }
  if (trip.length === 4) yaku.push(['toitoi', 2]);
  if (conc === 3) yaku.push(['sanankou', 2]);
  if (kans.length === 3) yaku.push(['sankantsu', 2]);
  for (let n = 0; n < 9; n++) if ([0, 1, 2].every(s => trip.some(g => g.k === s * 9 + n))) { yaku.push(['doukou', 2]); break; }
  if (allK.every(mjYao)) yaku.push(['honroutou', 2]);
  if (dr === 2 && pair >= 31) yaku.push(['shousangen', 2]);
  const suits = new Set(allK.filter(k => !mjHonor(k)).map(mjSuit)), hon = allK.some(mjHonor);
  if (suits.size === 1) yaku.push(hon ? ['honitsu', 3 - op] : ['chinitsu', 6 - op]);
  // 부수
  let fu;
  if (pinfu && ctx.tsumo) fu = 20;
  else {
    fu = 20 + (menzen && !ctx.tsumo ? 10 : 0) + (ctx.tsumo && !pinfu ? 2 : 0);
    for (const g of trip) { let f = 2; if (mjYao(g.k)) f *= 2; if (!g.open) f *= 2; if (g.t === 'kan' || g.kan) f *= 4; fu += f; }
    if (pair >= 31) fu += 2; if (pair === ctx.seatWind) fu += 2; if (pair === ctx.roundWind) fu += 2;
    if (wait === 'kanchan' || wait === 'penchan' || wait === 'tanki') fu += 2;
    fu = Math.ceil(fu / 10) * 10; if (fu === 20 && !ctx.tsumo) fu = 30; if (!menzen && fu < 30) fu = 30;
  }
  finish(yaku, fu, 0, wait);
}
