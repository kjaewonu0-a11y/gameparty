// 숫자 타일 규칙·풀이·AI 테스트 (node, DOM 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, Date, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {} };
vm.createContext(ctx);
for (const f of ['engine.js', 'rummy.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, rmCheck, rmPartition, rmNewPool, rmHandSets, rmBestCombo, rmSum };', ctx);
const { GAMES, RNG, rmCheck, rmPartition, rmNewPool } = ctx.X, G = GAMES.rummy;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
let uid = 0; const T = (c, n) => ({ id: 'x' + (uid++), c, n }), J = () => ({ id: 'j' + (uid++), j: 1 });

/* 1. 타일 */
const P = rmNewPool(); ok(P.length === 106 && P.filter(t => t.j).length === 2, '106개 · 조커 2');
/* 2. 세트 판정 */
ok(rmCheck([T(0, 4), T(0, 5), T(0, 6)]).ok && rmCheck([T(0, 4), T(0, 5), T(0, 6)]).val === 15, '런');
ok(!rmCheck([T(0, 12), T(0, 13), T(0, 1)]).ok, '13→1 안 이어짐');
ok(!rmCheck([T(0, 4), T(1, 5), T(0, 6)]).ok, '색 다르면 런 아님');
ok(rmCheck([T(1, 9), T(2, 9), T(3, 9)]).val === 27 && rmCheck([T(0, 9), T(1, 9), T(2, 9), T(3, 9)]).ok, '그룹 3·4');
ok(!rmCheck([T(1, 9), T(1, 9), T(3, 9)]).ok, '같은 색 겹치면 그룹 아님');
ok(!rmCheck([T(0, 9), T(1, 9), T(2, 9), T(3, 9), J()]).ok, '그룹 5개 안 됨');
ok(rmCheck([T(3, 11), J(), T(3, 13)]).ok && rmCheck([T(3, 11), J(), T(3, 13)]).val === 36, '조커 빈칸');
ok(rmCheck([T(2, 12), T(2, 13), J()]).ok && rmCheck([T(2, 12), T(2, 13), J()]).val === 36, '조커 앞쪽(11)으로');
ok(!rmCheck([T(0, 4), T(0, 5)]).ok, '2개는 안 됨');
/* 3. 나누기 풀이 */
ok(!!rmPartition([T(0, 1), T(0, 2), T(0, 3), T(1, 3), T(2, 3), T(3, 3), T(0, 4), T(0, 5)]) || !!rmPartition([T(0, 1), T(0, 2), T(0, 3), T(1, 3), T(2, 3), T(3, 3), T(0, 4), T(0, 5), T(0, 6)]), '섞인 묶음 나누기');
ok(rmPartition([T(0, 1), T(0, 2), T(0, 3), T(0, 3), T(0, 4), T(0, 5)]) !== null, '같은 색 1-2-3 / 3-4-5');
ok(rmPartition([T(0, 1), T(0, 2)]) === null, '못 나누면 null');
{ const p = rmPartition([T(1, 7), J(), T(1, 9), T(2, 5), T(3, 5), T(0, 5)]); ok(p && p.every(s => rmCheck(s).ok) && p.flat().length === 6, '조커 섞어 나누기'); }
/* 4. 첫 내기 · 확정 검사 */
{
  const S = G.setup([{ name: 'A' }, { name: 'B' }]); S.turn = 0;
  S.hands[0] = [T(0, 10), T(1, 10), T(2, 10), T(3, 1), T(3, 2)];
  const h = S.hands[0];
  ok(G.act(S, 0, { t: 'commit', sets: [[h[3].id, h[4].id, h[0].id]] }) === false, '틀린 세트는 안 됨');
  S.hands[0] = [T(0, 5), T(1, 5), T(2, 5), T(3, 1)];
  ok(G.act(S, 0, { t: 'commit', sets: [S.hands[0].slice(0, 3).map(t => t.id)] }) === false, '첫 내기 30점 미만 안 됨');
  S.hands[0] = [T(0, 10), T(1, 10), T(2, 10), T(3, 1)];
  ok(G.act(S, 0, { t: 'commit', sets: [S.hands[0].slice(0, 3).map(t => t.id)] }) && S.melded[0] && S.table.length === 1 && S.hands[0].length === 1, '첫 내기 30점');
  // B: 첫 내기 전엔 바닥을 건드릴 수 없음
  S.hands[1] = [T(3, 10), T(0, 11), T(0, 12), T(0, 13)];
  const tb = S.table[0].map(t => t.id);
  ok(G.act(S, 1, { t: 'commit', sets: [[...tb, S.hands[1][0].id]] }) === false, '첫 내기 전 바닥에 붙이기 금지');
  ok(G.act(S, 1, { t: 'commit', sets: [tb, S.hands[1].slice(1).map(t => t.id)] }), '첫 내기 36점');
  // A: 바닥에 붙이기, 바닥 타일을 손으로 가져오기는 금지
  S.hands[0].push(T(3, 10));
  ok(G.act(S, 0, { t: 'commit', sets: [S.table[1].map(t => t.id)] }) === false, '바닥 타일을 빼면 안 됨');
  ok(G.act(S, 0, { t: 'commit', sets: [[...S.table[0].map(t => t.id), S.hands[0][1].id], S.table[1].map(t => t.id)] }) && S.table[0].length === 4, '바닥 그룹에 붙이기');
  ok(G.act(S, 1, { t: 'draw' }) && S.hands[1].length === 2, '뽑기');
}
/* 5. AI끼리 끝까지 (규칙 위반 없음) */
function play(lv, n) {
  const S = G.setup(Array.from({ length: n }, (_, i) => ({ name: 'P' + i }))); let steps = 0;
  const total = () => S.hands.flat().length + S.table.flat().length + S.pool.length;
  while (!S.over && steps < 3000) {
    const pr = G.next(S); const a = G.ai(S, pr.seat, pr, lv[pr.seat]);
    const before = total();
    if (!a || G.act(S, pr.seat, a, pr) === false) { console.log('bad move', JSON.stringify(a).slice(0, 200)); return null; }
    if (total() !== before || total() !== 106) { console.log('타일 수 변함'); return null; }
    if (!S.table.every(s => rmCheck(s).ok)) { console.log('바닥 세트 틀림'); return null; }
    steps++;
  }
  return { S, res: G.result(S) };
}
{
  let good = true, t0 = Date.now();
  for (let t = 0; t < 40; t++) { const n = 2 + t % 3, r = play(Array.from({ length: n }, (_, i) => (t + i) % 3), n); if (!r || !r.S.over) { good = false; break; } }
  ok(good, 'AI 40판 정상 종료 (' + (Date.now() - t0) + 'ms)');
}
/* 6. 난이도 */
{
  const duel = (a, b, N) => { let w = 0; for (let t = 0; t < N; t++) { const sw = t % 2, r = play(sw ? [b, a] : [a, b], 2); if (r.res.places[0] === (sw ? 1 : 0)) w++; } return w / N; };
  const h0 = duel(2, 0, 60), h1 = duel(2, 1, 60);
  console.log('어려움 vs 쉬움', h0.toFixed(2), '· 어려움 vs 보통', h1.toFixed(2));
  ok(h0 > .6, '어려움 > 쉬움'); ok(h1 >= .5, '어려움 ≥ 보통');
}
console.log(`rummy: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
