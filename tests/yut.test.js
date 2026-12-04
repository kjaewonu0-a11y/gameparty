// 윷놀이 규칙·AI·기계 신 테스트 (node, DOM 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {} };
vm.createContext(ctx);
for (const f of ['engine.js', 'yut.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, yutMove, yutNode, yutResult, YP, yutAi, yutProg };', ctx);
const { GAMES, RNG, yutMove, yutNode, yutResult, YP } = ctx.X;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const at = (path, i) => ({ path, i, out: false, home: false });
const nodeAfter = (pc, k) => { const r = yutMove(pc, k); return r ? (r.home ? 'home' : YP[r.path][r.i]) : null; };

/* 1. 말판 길 */
ok(Object.values(YP).every(p => p[0] === 0 && p[p.length - 1] === 0), '모든 길은 참먹이에서 시작해 참먹이로');
ok(new Set([].concat(...Object.values(YP))).size === 29, '29밭');
for (let k = 1; k <= 5; k++) ok(nodeAfter({ path: 'O', i: 0 }, k) === k, '출발 ' + k);
ok(nodeAfter(at('O', 5), 1) === 20 && nodeAfter(at('O', 5), 3) === 22 && nodeAfter(at('O', 5), 5) === 24, '모 자리에 멈추면 지름길');
ok(nodeAfter(at('O', 4), 3) === 7, '모 자리를 지나치면 바깥길');
ok(nodeAfter(at('O', 10), 3) === 22 && nodeAfter(at('O', 10), 5) === 28, '뒷모 자리에 멈추면 지름길');
ok(nodeAfter(at('A', 8), 1) === 27 && nodeAfter(at('A', 8), 2) === 28 && nodeAfter(at('A', 8), 3) === 0 && nodeAfter(at('A', 8), 4) === 'home', '방에 멈추면 참먹이 쪽 지름길');
ok(nodeAfter(at('A', 7), 2) === 23, '방을 지나치면 왼쪽 아래로');
ok(nodeAfter(at('B', 13), 2) === 28, '뒷모 길로 방을 지나 참먹이 쪽');
ok(nodeAfter(at('O', 19), 1) === 0 && nodeAfter(at('O', 19), 2) === 'home', '참먹이에 딱 서면 아직, 지나가야 남');
ok(nodeAfter(at('O', 20), 1) === 'home', '참먹이에 서 있으면 다음에 무엇이 나와도 남');
ok(nodeAfter(at('O', 1), -1) === 0 && yutMove(at('O', 1), -1).i === 20, '도 자리 뒷도 → 참먹이');
ok(nodeAfter(yutMove(at('O', 1), -1), 1) === 'home', '뒷도로 참먹이 간 말은 다음에 바로 남');
ok(nodeAfter(at('A', 6), -1) === 5 && nodeAfter(at('A', 9), -1) === 22 && nodeAfter(at('AC', 9), -1) === 22, '뒷도 한 칸 뒤로');
ok(nodeAfter(at('O', 6), -1) === 5 && nodeAfter(yutMove(at('O', 6), -1), 3) === 22, '뒷도로 모 자리에 서도 지름길');

/* 2. 결과 */
ok(yutResult([false, false, false, false]) === 5, '모');
ok(yutResult([true, true, true, true]) === 4, '윷');
ok(yutResult([true, false, false, false]) === -1, '표시 가락만 배 → 뒷도');
ok(yutResult([false, true, false, false]) === 1, '도');
ok(yutResult([true, true, false, false]) === 2 && yutResult([true, true, true, false]) === 3, '개·걸');

/* 3. 업기 · 잡기 · 한 번 더 · 버리기 */
{
  const G = GAMES.yut, S = G.setup([{ name: 'A' }, { name: 'B' }]); S.turn = 0;
  const P = id => S.pieces.find(p => p.id === id);
  Object.assign(P(0), { out: false, path: 'O', i: 3 }); Object.assign(P(1), { out: false, path: 'O', i: 3 });
  Object.assign(P(4), { out: false, path: 'O', i: 5 });
  S.res = [2]; S.phase = 'move';
  ok(G.legal(S, 0).filter(m => m.pid === 0 || m.pid === 1).length === 1, '업힌 말은 하나로');
  const ev = G.act(S, 0, { t: 'move', ri: 0, pid: 0 });
  ok(ev && P(0).i === 5 && P(1).i === 5, '업은 말 같이 이동');
  ok(P(4).out, '상대 말 잡기');
  ok(S.phase === 'throw' && S.turn === 0, '잡으면 한 번 더');
  ok(G.act(S, 0, { t: 'throw', up: [false, true, false, false] }) && S.phase === 'move', '도 던지고 이동 단계');
  ok(G.act(S, 0, { t: 'move', ri: 0, pid: 0 }) && yutNode(P(0)) === 20 && yutNode(P(1)) === 20, '모 자리에서 지름길로 같이');
  ok(S.turn === 1 && S.phase === 'throw', '다 쓰면 차례 넘김');
  // 판에 말이 없을 때 뒷도는 버림
  const S2 = G.setup([{ name: 'A' }, { name: 'B' }]); S2.turn = 0;
  G.act(S2, 0, { t: 'throw', up: [true, false, false, false] });
  ok(S2.turn === 1 && S2.res.length === 0 && S2.thr.r === -1 && S2.thr.waste.length === 1, '말 없을 때 뒷도는 버리고 다음 사람');
  // 윷·모는 한 번 더, 결과를 모아서 씀
  const S3 = G.setup([{ name: 'A' }, { name: 'B' }]); S3.turn = 0;
  G.act(S3, 0, { t: 'throw', up: [true, true, true, true] }); ok(S3.phase === 'throw' && S3.res[0] === 4, '윷 한 번 더');
  G.act(S3, 0, { t: 'throw', up: [false, false, false, false] }); ok(S3.phase === 'throw' && S3.res[1] === 5, '모 한 번 더');
  G.act(S3, 0, { t: 'throw', up: [false, true, true, false] }); ok(S3.phase === 'move' && S3.res.join() === '4,5,2', '결과 모아 두기');
  ok(G.act(S3, 0, { t: 'move', ri: 1, pid: 0 }) && yutNode(S3.pieces[0]) === 5 && S3.res.join() === '4,2', '원하는 결과부터 쓰기');
  ok(G.act(S3, 1, { t: 'move', ri: 0, pid: 4 }) === false, '남의 차례엔 못 둠');
  ok(G.act(S3, 0, { t: 'move', ri: 0, pid: 4 }) === false, '상대 말은 못 움직임');
}
/* 4. 팀전: 같은 팀 두 사람이 말 4개를 같이 씀 */
{
  const G = GAMES.yutteam, S = G.setup([{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }]);
  ok(S.pieces.length === 8 && S.owners === 2, '팀전 말 8개');
  S.turn = 2; G.act(S, 2, { t: 'throw', up: [false, true, true, false] });
  ok(G.legal(S, 2).every(m => S.pieces.find(p => p.id === m.pid).own === 0), '2번 자리는 청팀 말');
  Object.assign(S.pieces[4], { out: false, path: 'O', i: 2 });
  ok(G.act(S, 2, { t: 'move', ri: 0, pid: 0 }) && S.pieces[4].out, '상대 팀 말 잡기');
}
/* 5. 끝까지: AI끼리 (규칙 위반·무한 반복 없음) */
function play(G, n, lv, seedTeam) {
  const S = G.setup(Array.from({ length: n }, (_, i) => ({ name: 'P' + i, level: lv[i] })));
  let steps = 0;
  while (!S.over && steps < 4000) {
    const pr = G.next(S); if (!pr) break;
    const a = pr.type === 'throw' ? { t: 'throw' } : G.ai(S, pr.seat, pr, lv[pr.seat]);
    if (!a || G.act(S, pr.seat, a, pr) === false) { console.log('bad', pr, a, S.res); return null; }
    const ow = new Map(); S.pieces.forEach(p => { if (!p.out && !p.home) { const k = yutNode(p); if (ow.has(k) && ow.get(k) !== p.own) throw new Error('두 편이 한 칸'); ow.set(k, p.own); } });
    steps++;
  }
  return { S, steps, res: G.result(S) };
}
{
  let okAll = true, stepsMax = 0;
  for (let t = 0; t < 200; t++) { const n = 2 + (t % 3), r = play(GAMES.yut, n, Array.from({ length: n }, () => t % 3)); if (!r || !r.S.over) okAll = false; else stepsMax = Math.max(stepsMax, r.steps); }
  ok(okAll, '개인전 200판 정상 종료 (최대 ' + stepsMax + '수)');
  let okT = true;
  for (let t = 0; t < 100; t++) { const r = play(GAMES.yutteam, 4, [2, 1, 2, 1]); if (!r || !r.S.over || r.res.winTeam == null) okT = false; else { const w = r.res.places.slice(0, 2).map(i => i % 2); if (w[0] !== r.res.winTeam || w[1] !== r.res.winTeam) okT = false; } }
  ok(okT, '팀전 100판 정상 종료 · 이긴 팀 두 사람이 1·2등');
}
/* 6. AI 강도 (운이 큰 게임이라 차이는 작음) */
function duel(a, b, N) { let w = 0; for (let t = 0; t < N; t++) { const sw = t % 2, lv = sw ? [b, a] : [a, b], r = play(GAMES.yut, 2, lv); if (r.S.winner === (sw ? 1 : 0)) w++; } return w / N; }
const h0 = duel(2, 0, 600), h1 = duel(2, 1, 600);
console.log('어려움 vs 쉬움', h0.toFixed(3), '· 어려움 vs 보통', h1.toFixed(3));
ok(h0 > .58, '어려움이 쉬움보다 강함');
ok(h1 > .46, '어려움이 보통보다 약하지 않음 (운이 큰 게임)');
/* 7. 기계 신 추천은 언제나 둘 수 있는 수 */
{
  let good = true;
  for (let t = 0; t < 60; t++) {
    const G = GAMES.yut, S = G.setup([{ name: 'A' }, { name: 'B' }]); let k = 0;
    while (!S.over && k++ < 300) {
      const pr = G.next(S);
      if (pr.type === 'move' && pr.seat === 0) { const d = G.dxm(S, 0, pr); if (!d || !G.legal(S, 0).some(m => m.ri === d.rec.ri && m.pid === d.rec.pid)) good = false; G.act(S, 0, d.rec); continue; }
      G.act(S, pr.seat, pr.type === 'throw' ? { t: 'throw' } : G.ai(S, pr.seat, pr, 1));
    }
  }
  ok(good, '기계 신 추천은 둘 수 있는 수');
}
/* 8. 2D(물리 없음) 결과 분포: 가락마다 반반 → 도 4/16 · 개 6/16 · 걸 4/16 · 윷 1/16 · 모 1/16 (뒷도는 도의 1/4) */
{
  const G = GAMES.yut, cnt = {}; const N = 32000;
  for (let t = 0; t < N; t++) { const S = G.setup([{ name: 'A' }, { name: 'B' }]); G.act(S, S.turn, { t: 'throw' }); cnt[S.thr.r] = (cnt[S.thr.r] || 0) + 1; }
  const exp = { '-1': 1 / 16, 1: 3 / 16, 2: 6 / 16, 3: 4 / 16, 4: 1 / 16, 5: 1 / 16 };
  let chi = 0; for (const k in exp) chi += (cnt[k] - N * exp[k]) ** 2 / (N * exp[k]);
  ok(chi < 20.5, '난수 결과 분포 chi² ' + chi.toFixed(1));
}
console.log(`yut: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
