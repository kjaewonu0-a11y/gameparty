// 세계 일주 보드 규칙·AI 테스트 (node, DOM 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {} };
vm.createContext(ctx);
for (const f of ['engine.js', 'board.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, BD_CELLS, bdRent, bdXY, bdAssets, BD_START };', ctx);
const { GAMES, RNG, BD_CELLS, bdRent, bdXY, bdAssets } = ctx.X;
const G = GAMES.board;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

/* 1. 판 */
ok(BD_CELLS.length === 40, '40칸');
ok(BD_CELLS.filter(c => c.t === 'city').length === 24 && BD_CELLS.filter(c => c.t === 'tour').length === 4 && BD_CELLS.filter(c => c.t === 'luck').length === 7, '도시 24 · 관광지 4 · 행운 7');
for (let g = 0; g < 8; g++) ok(BD_CELLS.filter(c => c.t === 'city' && c.g === g).length === 3, '색 묶음 ' + g + ' 3개');
const seen = new Set(BD_CELLS.map((_, k) => { const p = bdXY(k); return p.c + ',' + p.r; }));
ok(seen.size === 40 && [...seen].every(s => { const [c, r] = s.split(',').map(Number); return c === 1 || c === 14 || r === 1 || r === 8; }), '가로 판 테두리 40칸이 겹치지 않음');
const seenP = new Set(BD_CELLS.map((_, k) => { const p = bdXY(k); return p.pc + ',' + p.pr; }));
ok(seenP.size === 40, '세로 판도 겹치지 않음');
for (let k = 0; k < 40; k++) { const a = bdXY(k), b = bdXY((k + 1) % 40); ok(Math.abs(a.c - b.c) + Math.abs(a.r - b.r) === 1, '이웃 칸 ' + k); }

/* 2. 통행료 · 독점 */
{
  const S = G.setup([{ name: 'A' }, { name: 'B' }]);
  S.own[1] = 0; ok(bdRent(S, 1) === Math.round(60 * .12), '땅만');
  S.own[3] = 0; S.own[4] = 0; ok(bdRent(S, 1) === Math.round(60 * .12) * 2, '독점 2배');
  S.lv[1] = 3; ok(bdRent(S, 1) === Math.round(Math.round(60 * 3.2) * 1.5), '독점 호텔 1.5배');
  S.own[6] = 1; S.own[17] = 1; ok(bdRent(S, 6) === 50, '관광지 2개 50만');
}
/* 3. 사고 · 짓기 · 통행료 · 파산 */
{
  const S = G.setup([{ name: 'A' }, { name: 'B' }]); S.turn = 0; S.phase = 'roll'; S.first = 0;
  ok(G.act(S, 0, { t: 'roll', vals: [1, 3] }) && S.p[0].pos === 4 && S.phase === 'buy', '굴려서 마닐라 · 살지 묻기');
  ok(G.act(S, 0, { t: 'buy', yes: true }) && S.own[4] === 0 && S.p[0].cash === 1500 - 80 && S.phase === 'build', '사고 바로 짓기 묻기');
  ok(G.act(S, 0, { t: 'build', to: 4 }) === false, '호텔 위는 못 지음');
  ok(G.act(S, 0, { t: 'build', to: 3 }) && S.lv[4] === 3 && S.p[0].cash === 1500 - 80 - 150, '호텔까지 한 번에');
  ok(S.turn === 1 && S.phase === 'roll', '다음 사람');
  const before = S.p[1].cash;
  G.act(S, 1, { t: 'roll', vals: [1, 3] });
  ok(S.p[1].cash === before - Math.round(80 * 3.2) && S.p[0].cash === 1500 - 230 + Math.round(80 * 3.2), '통행료 주고받기');
  // 파산
  S.p[0].cash = 1500; S.p[1].cash = 10; S.own[1] = 1; S.lv[1] = 0; S.turn = 1; S.phase = 'roll'; S.p[1].pos = 0;
  S.own[36] = 0; S.own[37] = 0; S.own[39] = 0; S.lv[39] = 3; S.p[1].pos = 30;
  G.act(S, 1, { t: 'roll', vals: [4, 5] });
  ok(S.p[1].out && S.over && S.own[1] === -1, '못 내면 땅을 팔고도 모자라 파산 → 게임 끝');
}
/* 4. 더블 · 무인도 · 우주여행 */
{
  const S = G.setup([{ name: 'A' }, { name: 'B' }]); S.turn = 0; S.first = 0; S.p[0].pos = 1;
  const no = i => { if (S.phase === 'buy') G.act(S, i, { t: 'buy', yes: false }); };
  G.act(S, 0, { t: 'roll', vals: [1, 1] }); ok(S.p[0].pos === 3, '더블 이동'); no(0);
  ok(S.turn === 0 && S.phase === 'roll', '더블이면 한 번 더');
  G.act(S, 0, { t: 'roll', vals: [2, 2] }); no(0); ok(S.turn === 0 && S.p[0].pos === 7, '두 번째 더블');
  G.act(S, 0, { t: 'roll', vals: [3, 3] });
  ok(S.p[0].pos === 13 && S.p[0].island === 3 && S.turn === 1, '더블 3번 → 무인도');
  G.act(S, 1, { t: 'roll', vals: [1, 2] }); no(1);
  G.act(S, 0, { t: 'roll', vals: [1, 2] }); ok(S.p[0].pos === 13 && S.p[0].island === 2 && S.turn === 1, '무인도에서 더블 아니면 그대로');
  G.act(S, 1, { t: 'roll', vals: [1, 2] }); no(1);
  G.act(S, 0, { t: 'roll', vals: [4, 4] }); ok(S.p[0].pos === 21 && S.p[0].island === 0, '더블이면 탈출해서 이동'); no(0);
  ok(S.turn === 1, '탈출한 더블은 한 번 더가 아님');
  const T = G.setup([{ name: 'A' }, { name: 'B' }]); T.turn = 0; T.first = 0; T.p[0].pos = 14;
  G.act(T, 0, { t: 'roll', vals: [2, 4] }); ok(T.p[0].pos === 20 && T.p[0].fly && T.turn === 1, '우주여행 칸');
  G.act(T, 1, { t: 'roll', vals: [1, 2] }); if (T.phase === 'buy') G.act(T, 1, { t: 'buy', yes: false });
  ok(T.phase === 'fly' && T.turn === 0, '다음 차례는 날아가기');
  const c0 = T.p[0].cash; ok(G.act(T, 0, { t: 'fly', to: 5 }) && T.p[0].pos === 5 && T.p[0].cash === c0 + 200, '출발을 지나 날아가면 월급');
}
/* 5. AI끼리 끝까지 */
function play(lv, n) {
  const S = G.setup(Array.from({ length: n }, (_, i) => ({ name: 'P' + i, level: lv[i] }))); let steps = 0;
  while (!S.over && steps < 20000) {
    const pr = G.next(S); if (!pr) break;
    const a = G.ai(S, pr.seat, pr, lv[pr.seat]);
    if (!a || G.act(S, pr.seat, a, pr) === false) { console.log('bad', pr, a, S.p[pr.seat]); return null; }
    if (S.p.some(p => !p.out && (p.cash < 0 || !Number.isFinite(p.cash)))) { console.log('cash<0'); return null; }
    if (S.own.some((o, k) => o >= 0 && S.p[o].out)) { console.log('파산자 땅'); return null; }
    steps++;
  }
  return { S, steps, res: G.result(S) };
}
{
  let good = true, ends = { bankrupt: 0, rounds: 0 };
  for (let t = 0; t < 300; t++) { const n = 2 + t % 3, r = play(Array.from({ length: n }, () => t % 3), n); if (!r || !r.S.over) { good = false; break; } if (r.S.p.filter(p => !p.out).length === 1) ends.bankrupt++; else ends.rounds++; }
  ok(good, 'AI 300판 정상 종료');
  console.log('끝난 방식', JSON.stringify(ends));
}
/* 6. 난이도 */
function duel(a, b, N) { let w = 0; for (let t = 0; t < N; t++) { const sw = t % 2, r = play(sw ? [b, a] : [a, b], 2); if (r.res.places[0] === (sw ? 1 : 0)) w++; } return w / N; }
const h0 = duel(2, 0, 500), h1 = duel(2, 1, 500);
console.log('어려움 vs 쉬움', h0.toFixed(3), '· 어려움 vs 보통', h1.toFixed(3));
ok(h0 > .6, '어려움 > 쉬움'); ok(h1 > .46, '어려움이 보통보다 약하지 않음 (운이 큰 게임)');
/* 7. 기계 신 추천은 둘 수 있는 수 */
{
  let good = true;
  for (let t = 0; t < 40 && good; t++) {
    const S = G.setup([{ name: 'A' }, { name: 'B' }]); let k = 0;
    while (!S.over && k++ < 3000) { const pr = G.next(S); if (pr.seat === 0 && pr.type !== 'roll') { const d = G.dxm(S, 0, pr); if (!d || G.act(S, 0, d.rec, pr) === false) { good = false; break; } continue; } G.act(S, pr.seat, G.ai(S, pr.seat, pr, 1), pr); }
  }
  ok(good, '기계 신 추천은 언제나 둘 수 있는 수');
}
console.log(`board: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
