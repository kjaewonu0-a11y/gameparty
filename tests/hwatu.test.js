// 고스톱·맞고 규칙·AI·기계 신 테스트 (node, DOM 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {} };
vm.createContext(ctx);
for (const f of ['engine.js', 'hwatu.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, hwNewDeck, hwScore, hwPiCount, hwDxm, hwAi };', ctx);
const { GAMES, RNG, hwNewDeck, hwScore, hwPiCount } = ctx.X;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

/* 1. 패 구성 */
const D = hwNewDeck();
ok(D.length === 48, '48 cards');
const cnt = k => D.filter(c => c.k === k).length;
ok(cnt('g') === 5 && cnt('y') === 9 && cnt('t') === 10 && cnt('p') === 24, 'kinds 5/9/10/24');
ok(D.filter(c => c.k === 'p' && c.v === 2).length === 2, 'two ssangpi');
for (let m = 1; m <= 12; m++) ok(D.filter(c => c.m === m).length === 4, 'month ' + m + ' has 4');
ok(D.filter(c => c.bird).length === 3 && D.filter(c => c.k === 't' && c.set === 'hong').length === 3 && D.filter(c => c.k === 't' && c.set === 'cheong').length === 3 && D.filter(c => c.k === 't' && c.set === 'cho').length === 3, 'sets');

/* 2. 점수 */
const pick = (f, n = 99) => D.filter(f).slice(0, n);
const S = cards => hwScore(cards).total;
ok(S(pick(c => c.k === 'g' && !c.bi, 3)) === 3, '3광 = 3');
ok(S([...pick(c => c.k === 'g' && !c.bi, 2), D.find(c => c.bi)]) === 2, '비 포함 3광 = 2');
ok(S(pick(c => c.k === 'g', 4)) === 4 && S(pick(c => c.k === 'g')) === 15, '4광 4 · 5광 15');
ok(S(pick(c => c.bird)) === 5, '고도리 5');
ok(S(pick(c => c.k === 't' && c.set === 'hong')) === 3 && S(pick(c => c.k === 't' && c.set === 'cheong')) === 3 && S(pick(c => c.k === 't' && c.set === 'cho')) === 3, '홍단·청단·초단 3');
ok(S([1, 4, 6, 12, 2].map(m => D.find(c => c.k === 't' && c.m === m))) === 1, '띠 5장 = 1');
ok(S(pick(c => c.k === 'y' && !c.bird && !c.gj, 5)) === 1, '열끗 5장 = 1');
ok(S(pick(c => c.k === 'p' && c.v === 1, 10)) === 1 && S(pick(c => c.k === 'p' && c.v === 1, 12)) === 3, '피 10장 1점, 12장 3점');
ok(hwPiCount(pick(c => c.k === 'p' && c.v === 2)) === 4, '쌍피 2장씩');
{ const cs = [...pick(c => c.k === 'p' && c.v === 1, 8), D.find(c => c.gj)]; ok(S(cs) === 1, '국진을 쌍피로 써서 피 10장'); }
{ const cs = [...pick(c => c.k === 'y' && !c.gj, 4), D.find(c => c.gj)]; ok(hwScore(cs).total >= 1, '국진을 열끗으로 써서 5장'); }

/* 3. 진행 헬퍼 */
function play(id, lvs, { dxm = -1, check = true } = {}) {
  const G = GAMES[id], P = lvs.map((lv, i) => ({ name: 'P' + i, kind: 'ai', level: lv }));
  const St = G.setup(P, {}); let steps = 0;
  while (true) {
    const pr = G.next(St); if (!pr) break;
    let a = null;
    if (pr.seat === dxm) { const d = G.dxm(St, pr.seat, pr); if (d && d.rec) a = d.rec.pick ? { t: 'pick', id: d.rec.pick } : d.rec; }
    if (!a) a = G.ai(St, pr.seat, pr, lvs[pr.seat]);
    if (G.act(St, pr.seat, a, pr) === false) throw new Error('invalid ' + JSON.stringify(a) + ' phase ' + St.phase);
    if (check) { const tot = St.deck.length + St.floor.length + St.hands.reduce((x, h) => x + h.length, 0) + St.cap.reduce((x, c) => x + c.length, 0) + St.limbo.length; if (tot !== 48) throw new Error('card count ' + tot); }
    if (++steps > 500) throw new Error('no end');
  }
  return { r: G.result(St), S: St };
}

for (const [id, n] of [['matgo', 2], ['gostop', 3]]) {
  let nag = 0, zero = true, wins = new Array(n).fill(0), net = new Array(n).fill(0), N = 1500, special = { 총통: 0, 쓰리뻑: 0 };
  const lv = n === 2 ? [2, 0] : [2, 1, 0];
  for (let i = 0; i < N; i++) {
    const { r, S: St } = play(id, lv);
    if (r.nagari) nag++; else wins[r.winner]++;
    if (r.pts.reduce((a, b) => a + b, 0) !== 0) zero = false;
    r.pts.forEach((p, k) => net[k] += p);
    if (St.instant) special[St.instant.why]++;
  }
  ok(zero, id + ' zero-sum');
  console.log(`${id}: 나가리 ${(nag / N * 100).toFixed(1)}% · 승리 ${wins.map(w => (w / N * 100).toFixed(0) + '%').join(' / ')} (난이도 ${lv.join(',')}) · 평균 득실 ${net.map(x => (x / N).toFixed(1)).join(' / ')} · 총통 ${special.총통} 쓰리뻑 ${special.쓰리뻑}`);
  ok(net[0] > net[n - 1] || wins[0] > wins[n - 1], id + ' hard beats easy');
  // 기계 신 vs 어려움
  let dn = 0, dw = 0; const M = 300, dl = new Array(n).fill(2);
  for (let i = 0; i < M; i++) { const { r } = play(id, dl, { dxm: 0, check: false }); dn += r.pts[0]; if (r.winner === 0) dw++; }
  console.log(`${id}: 기계 신 승률 ${(dw / M * 100).toFixed(0)}% (기준 ${(100 / n).toFixed(0)}%), 평균 득실 ${(dn / M).toFixed(1)}`);
  ok(dw / M > 1.3 / n, id + ' dxm strong');
}

/* 4. AI가 남의 손패·더미를 안 보는지: 그것만 바꿔도 결정이 같아야 함 */
{ const G = GAMES.matgo; let same = 0, T = 300; const f0 = RNG.float; RNG.float = () => .5;
  for (let t = 0; t < T; t++) {
    const St = G.setup([{ name: 'a', kind: 'ai' }, { name: 'b', kind: 'ai' }], {}); if (St.over) { same++; continue; }
    const pr = G.next(St), a1 = JSON.stringify(G.ai(St, pr.seat, pr, 2));
    const o = 1 - pr.seat, pool = RNG.shuffle([...St.deck, ...St.hands[o]]); St.hands[o] = pool.slice(0, St.hands[o].length); St.deck = pool.slice(St.hands[o].length);
    if (JSON.stringify(G.ai(St, pr.seat, pr, 2)) === a1) same++;
  }
  RNG.float = f0; ok(same === T, 'AI ignores hidden info ' + same + '/' + T);
  const St = GAMES.gostop.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'ai' }, { name: 'c', kind: 'ai' }], {});
  const v = GAMES.gostop.view(St, 0); ok(!('hands' in v) && !('deck' in v) && v.hand.length === St.hands[0].length, 'view hides others'); }

/* 5. 무작위: 첫 패 분포 (위치별 카이제곱) */
{ const N = 24000, c = Array.from({ length: 10 }, () => new Array(13).fill(0));
  for (let i = 0; i < N; i++) { const d = RNG.shuffle(hwNewDeck()); for (let j = 0; j < 10; j++) c[j][d[j].m]++; }
  let worst = 0; for (let j = 0; j < 10; j++) { const e = N / 12; let x = 0; for (let m = 1; m <= 12; m++) x += (c[j][m] - e) ** 2 / e; worst = Math.max(worst, x); }
  ok(worst < 32.9, 'shuffle chi-square (df 11, 0.1%) ' + worst.toFixed(1)); }

console.log(`\n화투 테스트: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
