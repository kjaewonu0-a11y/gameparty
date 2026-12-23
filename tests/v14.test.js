// v1.4 새 게임(알까기 · 섬 개척 · 거짓말 주사위): 규칙 검사 + AI끼리 끝까지 (node, DOM 없음)
// node tests/v14.test.js [alkkagi|isle|liar]
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {}, only = process.argv[2];
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, performance, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, hidden: false, querySelector() { return null; }, querySelectorAll() { return []; } }, navigator: {} };
vm.createContext(ctx);
const have = ['alkkagi.js', 'isle.js', 'liar.js'].filter(f => fs.existsSync(path.join(__dirname, '..', 'src', f)));
for (const f of ['engine.js', ...have]) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext(`Save.load(); this.X = { GAMES, RNG, ${have.includes('alkkagi.js') ? 'akRun, akStart, akStep, akAi, akOut, AK_B, AK_R,' : ''} ${have.includes('isle.js') ? 'IS_GEO, isVp, isLongest, isCanPay, isPlaces,' : ''} ${have.includes('liar.js') ? 'lrCount, lrValid, lrProb,' : ''} };`, ctx);
const X = ctx.X, { GAMES, RNG } = X;
let pass = 0, fail = 0; const ok = (c, m, extra) => { if (c) pass++; else { fail++; console.log('FAIL:', m, extra ?? ''); } };
const mk = (n, lv) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'ai', level: Array.isArray(lv) ? lv[i] : lv }));
/** 끝까지: 레이스 프롬프트는 아무 자리나 골라 처리 */
function play(id, n, lv, opts = {}, check = null, cap = 20000) {
  const G = GAMES[id], P = mk(n, lv), S = G.setup(P, opts); let steps = 0;
  while (true) {
    const pr = G.next(S); if (!pr) break;
    if (++steps > cap) throw new Error(id + ' 안 끝남 ' + pr.type);
    const seats = pr.race ? pr.race.seats : pr.seat != null ? [pr.seat] : [];
    if (!seats.length) { if (G.act(S, -1, { t: 'auto' }, pr) === false) throw new Error(id + ' auto 거절 ' + pr.type); if (check) check(S, G, pr); continue; }
    const s = RNG.pick(seats), a = G.ai(S, s, pr, P[s].level);
    if (!a) throw new Error(id + ' AI가 아무것도 안 함 ' + pr.type);
    if (G.act(S, s, a, pr) === false) throw new Error(id + ' 잘못된 행동 ' + JSON.stringify(a) + ' ' + pr.type);
    if (check) check(S, G, pr, a, s);
  }
  return { S, r: G.result(S), steps };
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

/* ---------- 알까기 ---------- */
if (GAMES.alkkagi && (!only || only === 'alkkagi')) {
  const G = GAMES.alkkagi, { akRun } = X;
  const cfg = { acc: 20, v: 36, posts: [], round: false };
  { // 정면 충돌: 내 알은 거의 멈추고 상대 알이 나감
    const M = akRun(cfg, [{ id: 0, own: 0, x: 0, z: 0 }, { id: 10, own: 1, x: 5, z: 0 }], { id: 0, vx: 24, vz: 0 });
    ok(M.falls.length === 1 && M.falls[0].id === 10, '알까기 정면 충돌 → 상대 알만 떨어짐', JSON.stringify(M.falls));
    ok(M.b[0].on && Math.abs(M.b[0].x - 3.64) < .7, '친 알은 부딪힌 자리 근처에 멈춤', M.b[0].x);
  }
  { const M = akRun(cfg, [{ id: 0, own: 0, x: 0, z: 0 }], { id: 0, vx: 18, vz: 0 }); ok(Math.abs(M.b[0].x - 18 * 18 / 40) < .1, '미끄러진 거리 = v²/2a', M.b[0].x); }
  { const s = [{ id: 0, own: 0, x: 1, z: 7 }, { id: 1, own: 0, x: 3, z: 7 }, { id: 10, own: 1, x: .4, z: -7 }], a = akRun(cfg, s, { id: 0, vx: -1.2, vz: -33.3 }), b = akRun(cfg, JSON.parse(JSON.stringify(s)), { id: 0, vx: -1.2, vz: -33.3 }); ok(JSON.stringify(a.b) === JSON.stringify(b.b), '같은 튕기기 → 같은 결과(온라인 재생)'); }
  for (const n of [2, 3, 4]) for (const map of ['wood', 'post', 'ice']) for (const c of [5, 7]) { // 시작 자리: 판 안, 겹침 없음, 기둥과 안 겹침
    const S = G.setup(mk(n, 1), { akMap: map, akCnt: c }), po = G.cfg(S).posts;
    ok(S.st.length === n * c && S.st.every(a => !X.akOut(S.round, a.x, a.z) && S.st.every(b => a === b || Math.hypot(a.x - b.x, a.z - b.z) > 1.4) && po.every(p => Math.hypot(a.x - p.x, a.z - p.z) > 1.5)), `알까기 시작 자리 ${n}인 ${map} ${c}개`);
  }
  for (const [n, map, c] of [[2, 'wood', 5], [2, 'post', 5], [2, 'ice', 5], [2, 'wood', 7], [3, 'wood', 5], [4, 'wood', 5], [4, 'ice', 7]]) {
    const N = 30, ks = [], first = []; let lim = 0, foeSum = 0, t = 0, shots = 0, tMax = 0;
    for (let g = 0; g < N; g++) {
      let st0; const chk = (S) => { for (const s of S.st) if (X.akOut(S.round, s.x, s.z)) ok(false, '판 밖 알이 남음'); };
      const G0 = GAMES.alkkagi, S = G0.setup(mk(n, 2), { akMap: map, akCnt: c }); st0 = S.turn;
      while (!S.over) { const a0 = performance.now(), a = G0.ai(S, S.turn, { type: 'flick' }, 2), d = performance.now() - a0; t += d; tMax = Math.max(tMax, d); shots++; if (G0.act(S, S.turn, a) === false) throw new Error('알까기 거절'); chk(S); }
      ks.push(S.k); if (S.k >= S.limit) lim++; first.push(G0.result(S).places[0] === st0 ? 1 : 0);
    }
    ok(lim <= 2, `알까기 ${n}인 ${map} ${c}개: 튕기기 제한에 거의 안 걸림`, lim);
    console.log(`  알까기 ${n}인 ${map} ${c}개: 평균 ${avg(ks).toFixed(1)}번 · 먼저 한 사람 승 ${(avg(first) * 100).toFixed(0)}% · AI 생각 평균 ${(t / shots).toFixed(1)}ms 최대 ${tMax.toFixed(0)}ms`);
  }
  for (const [a, b] of [[1, 0], [2, 1], [3, 2]]) { let w = 0; const N = 50; for (let g = 0; g < N; g++) { const lv = g % 2 ? [a, b] : [b, a]; const r = play('alkkagi', 2, lv).r; if (lv[r.places[0]] === a) w++; } ok(w > N * .52, `알까기 AI ${a}단계 > ${b}단계`, w + '/' + N); console.log(`  알까기 Lv${a} vs Lv${b}: ${Math.round(w / N * 100)}%`); }
}
module.exports = { X, GAMES, RNG, ok, mk, play, avg };
if (fs.existsSync(path.join(__dirname, 'v14b.js'))) require('./v14b.js')({ X, GAMES, RNG, ok, mk, play, avg, only });
console.log(`v14: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
