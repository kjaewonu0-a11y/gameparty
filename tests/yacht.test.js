// 야추 규칙·AI·기계 신·난수 테스트 (node, DOM 없음)
const load = require('./ctx');
const X = load();
const { GAMES, RNG, yScore, yTotal, YM, Y_CATS } = X;
const G = GAMES.yacht;
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL:', msg); } };
const d = s => s.split('').map(Number);
const sc = (s, c) => yScore(d(s), c);

/* ---- 1. 칸 점수 ---- */
ok(sc('11345', 'c1') === 2, 'ones');
ok(sc('66612', 'c6') === 18, 'sixes');
ok(sc('12345', 'ch') === 15, 'choice');
ok(sc('44442', 'fk') === 18, 'four of a kind = sum of 5');
ok(sc('44444', 'fk') === 20, 'yacht counts as four of a kind');
ok(sc('44432', 'fk') === 0, 'three is not four');
ok(sc('22333', 'fh') === 13, 'full house = sum');
ok(sc('55555', 'fh') === 25, 'yacht counts as full house');
ok(sc('22334', 'fh') === 0, 'two pair not full house');
ok(sc('12346', 'ss') === 15 && sc('23451', 'ss') === 15 && sc('34566', 'ss') === 15 && sc('11346', 'ss') === 0, 'small straight');
ok(sc('12345', 'ls') === 30 && sc('65432', 'ls') === 30 && sc('12346', 'ls') === 0, 'large straight');
ok(sc('33333', 'ya') === 50 && sc('33332', 'ya') === 0, 'yacht');
ok(yTotal({ c1: 3, c2: 6, c3: 9, c4: 12, c5: 15, c6: 18 }) === 63 + 35, 'bonus at 63');
ok(yTotal({ c1: 3, c2: 6, c3: 9, c4: 12, c5: 15, c6: 17 }) === 62, 'no bonus at 62');
ok(yTotal({ ch: 20, ya: 50, ls: 30 }) === 100, 'lower sum');

/* ---- 2. 조합 표 ---- */
ok(YM.all.length === 462, 'multisets 0..5 = 462');
for (let k = 0; k <= 5; k++) { const s = YM.bySize[k].reduce((a, i) => a + YM.prob[i], 0); ok(Math.abs(s - 1) < 1e-9, 'prob sum size ' + k); }

/* ---- 3. 게임 진행 헬퍼 ---- */
function play(levels, { dxmSeat = -1, check = false } = {}) {
  const P = levels.map((lv, i) => ({ name: 'P' + i, kind: 'ai', level: lv }));
  const S = G.setup(P, {}); let steps = 0;
  while (true) {
    const pr = G.next(S); if (!pr) break;
    const s = pr.seat; let a;
    if (s === dxmSeat) {
      const D = S.rolled ? G.dxm(S, s, pr) : null;
      if (!S.rolled) a = { t: 'roll' };
      else if (D.rec.score) a = { t: 'score', c: D.rec.score };
      else if (D.rec.mask.every((m, i) => m === S.keep[i])) a = { t: 'roll' };
      else a = { t: 'keepset', m: D.rec.mask };
    } else a = G.ai(S, s, pr, levels[s]);
    const r = G.act(S, s, a, pr);
    if (r === false) throw new Error('invalid action ' + JSON.stringify(a));
    if (++steps > 5000) throw new Error('no end');
  }
  if (check) { for (let i = 0; i < S.n; i++) ok(Object.keys(S.sc[i]).length === 12, 'all 12 filled'); }
  return G.result(S);
}

/* ---- 4. 혼자 하기 평균 점수 (난이도 차이) ---- */
const avg = lv => { let s = 0; const N = lv === 2 ? +(process.env.YN || 800) : 600; for (let i = 0; i < N; i++) s += play([lv], { check: i < 5 }).scores[0]; return s / N; };
const a0 = avg(0), a1 = avg(1), a2 = avg(2);
console.log(`평균 점수 — 쉬움 ${a0.toFixed(1)}, 보통 ${a1.toFixed(1)}, 어려움 ${a2.toFixed(1)}`);
ok(a0 < a1 && a1 < a2, 'difficulty ordering');
ok(a2 > 178, 'hard AI avg > 178'); // 3000판 평균 183 · 800판 표준오차 약 1.5

/* ---- 5. 4인전 승률 (쉬움·보통·어려움·어려움) ---- */
{ const W = [0, 0, 0, 0]; const N = 700; for (let i = 0; i < N; i++) { const r = play([0, 1, 2, 2]); W[r.places[0]]++; }
  console.log('4인전 1등 비율 [쉬움,보통,어려움,어려움]:', W.map(w => (w / N * 100).toFixed(0) + '%').join(' '));
  ok(W[0] < W[1] && W[1] < (W[2] + W[3]) / 2, '4p win rates follow difficulty'); }

/* ---- 6. 기계 신 (기대값 조언) vs 보통 AI — 결과는 굴리는 순간 정해지므로 앞날은 못 봄 ---- */
{ let w = 0, s = 0, s1 = 0; const N = 800; for (let i = 0; i < N; i++) { const r = play([2, 1], { dxmSeat: 0 }); if (r.places[0] === 0 && !r.draw) w++; s += r.scores[0]; s1 += r.scores[1]; }
  console.log(`기계 신(기대값 조언) vs 보통 1:1 승률 ${(w / N * 100).toFixed(0)}%, 평균 ${(s / N).toFixed(0)}점 (보통 ${(s1 / N).toFixed(0)}점)`);
  ok(s / N > s1 / N, 'dxm advice scores more than medium'); } // 승률은 주사위 운으로 52~56%를 오가서 평균 점수로 비교

/* ---- 7. 앞으로 나올 눈을 담아 두는 곳이 없어야 함 (미리 정하지 않음) ---- */
{ const S = G.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'ai' }], {});
  ok(!('q' in S), 'no pre-drawn queue');
  const me = S.turn; G.act(S, me, { t: 'roll', vals: [6, 6, 6, 6, 6] }); ok(S.dice.join('') === '66666', 'physics values accepted');
  G.act(S, me, { t: 'keep', i: 0 }); G.act(S, me, { t: 'roll', vals: [1, 2, 3, 4, 5] }); ok(S.dice.join('') === '62345', 'kept die unchanged, others from physics');
  ok(G.act(S, me, { t: 'roll', vals: [9, 9, 9, 9, 9] }) !== false && S.dice.slice(1).every(v => v >= 1 && v <= 6), 'invalid physics values fall back to random'); }

/* ---- 8. 무작위: 주사위 눈 분포 (카이제곱), 위치별 ---- */
{ const N = 100000, cnt = [[], [], [], [], []].map(() => [0, 0, 0, 0, 0, 0, 0]);
  const S = G.setup([{ name: 'a', kind: 'ai' }], {});
  for (let i = 0; i < N / 5; i++) { S.rolled = false; S.left = 3; G.act(S, 0, { t: 'roll' }); S.dice.forEach((v, j) => cnt[j][v]++); }
  let worst = 0;
  for (let j = 0; j < 5; j++) { const e = N / 5 / 6; let x2 = 0; for (let v = 1; v <= 6; v++) x2 += (cnt[j][v] - e) ** 2 / e; worst = Math.max(worst, x2); }
  console.log('주사위 위치별 카이제곱 최댓값:', worst.toFixed(2), '(자유도 5, 0.1% 기준 20.5)');
  ok(worst < 20.5, 'dice chi-square'); }
{ // 새로 시작할 때마다 첫 굴림이 다른지 (컨텍스트를 새로 20번)
  const firsts = new Set();
  for (let k = 0; k < 20; k++) { const Y = load(); const g = Y.GAMES.yacht, S = g.setup([{ name: 'a', kind: 'ai' }], {}); let f = ''; for (let j = 0; j < 3; j++) { S.rolled = false; S.left = 3; g.act(S, 0, { t: 'roll' }); f += S.dice.join(''); } firsts.add(f); }
  ok(firsts.size === 20, 'fresh runs differ'); }
{ // 거부 샘플링 정수 균등성
  const c = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 70000; i++) c[RNG.int(7)]++;
  const e = 10000; let x2 = 0; for (const v of c) x2 += (v - e) ** 2 / e; ok(x2 < 22.5, 'RNG.int(7) chi-square ' + x2.toFixed(1)); }

/* ---- 9. 잘못된 동작 거부 ---- */
{ const S = G.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'ai' }], {});
  const me = S.turn;
  ok(G.act(S, 1 - me, { t: 'roll' }) === false, 'not your turn');
  ok(G.act(S, me, { t: 'score', c: 'ch' }) === false, 'score before roll');
  ok(G.act(S, me, { t: 'keep', i: 0 }) === false, 'keep before roll');
  G.act(S, me, { t: 'roll' }); G.act(S, me, { t: 'roll' }); G.act(S, me, { t: 'roll' });
  ok(G.act(S, me, { t: 'roll' }) === false, 'max 3 rolls');
  ok(G.act(S, me, { t: 'score', c: 'zz' }) === false, 'bad category');
  ok(G.act(S, me, { t: 'score', c: 'ch' }) !== false, 'score ok');
  ok(S.turn !== me, 'turn passes'); }

console.log(`\n야추 테스트: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
