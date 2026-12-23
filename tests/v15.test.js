// v1.5 새 게임(훼방꾼 두더지 · 뻥쟁이 출렁다리): 원작 규칙 그대로인지 검사 + AI끼리 끝까지 (node, DOM 없음)
// node tests/v15.test.js [mole|bridge]
// 두 게임의 장수·인원·점수·움직임은 원작 규칙(사보타지: AMIGO 규칙서 / 챠오챠오: 규칙 정리 여러 곳)과 같아야 함. 바꾸면 이 검사가 실패함
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {}, only = process.argv[2];
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, performance, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector: () => null, getElementById: () => null, createElement: () => ({}) }, matchMedia: () => ({ matches: false }), addEventListener() {}, navigator: {} };
vm.createContext(ctx);
for (const f of ['engine.js', 'mole.js', 'bridge.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, mlAt, mlX, mlY, mlRot, mlNet, mlFit, mlCan, mlDist, mlPath, mlDeck, mlGoldPile, mlHandN, mlBox, ML_N, ML_MD, ML_ST, ML_NB, ML_ROLES, brFace6, BR_L, BR_FOX, BR_GOAL, Br3D };', ctx);
const X = ctx.X, { GAMES, RNG } = X;
let pass = 0, fail = 0; const ok = (c, m, extra) => { if (c) pass++; else { fail++; if (fail < 40) console.log('FAIL:', m, extra ?? ''); } };
const mk = (n, lv = 1) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'ai', level: Array.isArray(lv) ? lv[i] : lv }));
function play(id, n, lv, opts = {}, check = null, cap = 20000) {
  const G = GAMES[id], P = mk(n, lv), S = G.setup(P, opts); let steps = 0; if (check && check.start) check.start(S);
  while (true) {
    const pr = G.next(S); if (!pr) break; if (++steps > cap) throw new Error(id + ' 안 끝남 ' + pr.type);
    const seats = pr.race ? pr.race.seats : [pr.seat]; let s = -1, a = { t: 'auto' };
    if (seats.length) { s = RNG.pick(seats); a = G.ai(S, s, pr, P[s].level); if (!a) throw new Error(id + ' AI가 아무것도 안 함 ' + pr.type); }
    const before = check && check.pre ? check.pre(S, pr, a, s) : null;
    if (G.act(S, s, a, pr) === false) throw new Error(id + ' 잘못된 행동 ' + JSON.stringify(a) + ' ' + pr.type);
    if (check) (check.post || check)(S, G, pr, a, s, before);
  }
  return { S, r: G.result(S), steps };
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, sum = a => a.reduce((x, y) => x + y, 0), cnt = (a, f) => a.filter(f).length;
/** 같은 난수로 두 번 굴려 비교하기 위한 고정 난수 */
const RK = ['u32', 'int', 'float', 'chance', 'pick', 'shuffle'], keep = Object.fromEntries(RK.map(k => [k, RNG[k]]));
function seeded(seed, f) {
  let a = seed >>> 0; const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; };
  RNG.u32 = u; RNG.float = () => u() / 4294967296; RNG.int = n => u() % n; RNG.chance = p => u() / 4294967296 < p; RNG.pick = x => x[u() % x.length];
  try { return f(); } finally { for (const k of RK) RNG[k] = keep[k]; }
}

/* ---------- 훼방꾼 두더지 = 사보타지 규칙 ---------- */
if (!only || only === 'mole') {
  const G = GAMES.mole, { mlAt, mlX, mlY, mlRot, mlNet, mlFit, mlCan, mlDist, mlPath, ML_N, ML_MD, ML_ST, ML_NB } = X, LINE = 10, V = 5, CROSS = 15;
  // 준비물: 길 40장 · 행동 27장 · 금 28장 · 역할 쪽지
  { const D = X.mlDeck(), path = D.filter(c => c.k === 't'), n = (m, b) => cnt(path, c => c.m === m && !!c.b === !!b);
    ok(D.length === 67 && path.length === 40, '길 40장 + 행동 27장', [D.length, path.length]); ok(n(15) === 5 && n(14) + n(11) === 5 && n(7) + n(13) === 5 && n(10) === 3 && n(5) === 4 && n(12) + n(3) === 5 && n(6) + n(9) === 4, '뚫린 길 장수');
    ok(cnt(path, c => c.b) === 9 && new Set(path.filter(c => c.b).map(c => Math.min(c.m, mlRot(c.m)))).size === 9, '막힌 길은 모양마다 1장씩 9장');
    for (let a = 0; a < 3; a++) { ok(cnt(D, c => c.k === 'h' && c.a === a) === 3, '훼방 3장씩'); ok(cnt(D, c => c.k === 'c' && c.as.length === 1 && c.as[0] === a) === 2, '한 가지 치료 2장씩'); ok(cnt(D, c => c.k === 'c' && c.as.length === 2 && !c.as.includes(a)) === 1, '두 가지 치료 1장씩'); }
    ok(cnt(D, c => c.k === 'x') === 3 && cnt(D, c => c.k === 'p') === 6, '무너짐 3 · 킁킁 6'); ok(new Set(D.map(c => c.id)).size === 67, '카드마다 다른 번호');
    const P = X.mlGoldPile(); ok(P.length === 28 && cnt(P, x => x === 1) === 16 && cnt(P, x => x === 2) === 8 && cnt(P, x => x === 3) === 4, '금 카드 28장');
    const R = { 3: [1, 3], 4: [1, 4], 5: [2, 4], 6: [2, 5], 7: [3, 5], 8: [3, 6], 9: [3, 7], 10: [4, 7] }; ok(G.minP === 3 && G.maxP === 10 && JSON.stringify(X.ML_ROLES) === JSON.stringify(R), '인원별 역할 쪽지');
    ok([3, 4, 5, 6, 7, 8, 9, 10].map(X.mlHandN).join() === '6,6,6,5,5,4,4,4', '인원별 손패'); }
  for (let n = 3; n <= 10; n++) { // 한 장은 남으므로 훼방꾼 수가 판마다 다를 수 있음
    const c = {}, [a, b] = X.ML_ROLES[n]; for (let g = 0; g < 500; g++) { const S = G.setup(mk(n)); const k = sum(S.role); c[k] = (c[k] || 0) + 1; ok(S.hands.every(h => h.length === X.mlHandN(n)) && S.deck.length === 67 - n * X.mlHandN(n) && S.cell.filter(Boolean).length === 4 && S.goal.slice().sort().join() === '7,g,r', '나눠 주기'); }
    ok(Object.keys(c).join() === [a - 1, a].join() && Math.abs((c[a - 1] || 0) / 500 - a / (a + b)) < .09, `${n}명 훼방꾼 수`, JSON.stringify(c)); }
  // 판 모양: 집과 싹 사이 7칸, 싹끼리 1칸, 바깥으로도 뻗음
  ok(ML_MD.every((i, k) => mlX(i) - mlX(ML_ST) === 8 && mlY(i) === mlY(ML_ST) + (k - 1) * 2), '집과 싹 자리'); ok(mlRot(1) === 4 && mlRot(2) === 8 && mlRot(3) === 12 && mlRot(14) === 11 && mlRot(15) === 15 && [...Array(16).keys()].every(m => mlRot(mlRot(m)) === m), '반 바퀴 돌리기'); ok(ML_NB[ML_ST].length === 4, '집 옆 네 칸');
  const board = (n = 4, role = [0, 0, 0, 1]) => { const S = G.setup(mk(n)); S.phase = 'play'; S.role = role.slice(); S.goal = ['g', '7', 'r']; S.gold = 0; S.turn = 0; S.hands.forEach((h, s) => { S.hands[s] = Array.from({ length: X.mlHandN(n) }, (_, k) => ({ id: `f${s}_${k}_${Math.random()}`, k: 't', m: 5, b: 0 })); }); return S; };
  const T = (m, b = 0, by = 0) => ({ m, b, by, id: 'x' + m + Math.random() }), give = (S, s, c) => { const k = { id: 'c' + Math.random(), ...c }; S.hands[s][0] = k; return k; }, at = mlAt, row = (S, y, x0, x1, m = LINE) => { for (let x = x0; x <= x1; x++) S.cell[at(x, y)] = T(m, 0, x % S.n); };
  { const S = board(), n = mlNet(S.cell); ok(n.front[at(1, 2)] === 8 && n.front[at(0, 1)] === 4 && n.front[at(0, 3)] === 1 && n.front[at(-1, 2)] === 2 && !n.front[at(2, 2)], '처음엔 집 옆 네 칸'); ok(mlCan(S.cell, n, at(1, 2), LINE) && !mlCan(S.cell, n, at(1, 2), V) && !mlCan(S.cell, n, at(3, 2), LINE), '집에 이어지는 길만');
    const c = give(S, 0, { k: 't', m: 14, b: 0 }); ok(G.act(S, 0, { t: 'dig', c: c.id, i: at(-1, 2), f: 1 }, {}) !== false && S.cell[at(-1, 2)].m === 11 && S.turn === 1, '왼쪽 바깥으로도 뻗고, 돌려 놓을 수 있음'); }
  { const S = board(); S.cell[at(1, 2)] = T(LINE); S.cell[at(2, 2)] = T(14); ok(!mlFit(S.cell, at(2, 1), 5) && mlFit(S.cell, at(2, 1), 10) && mlFit(S.cell, at(2, 3), 5) && !mlFit(S.cell, at(2, 3), 10), '길은 길끼리, 흙은 흙끼리'); S.cell[at(3, 2)] = T(LINE, 1); const n = mlNet(S.cell); ok(n.seen[at(3, 2)] && !n.front[at(4, 2)], '막힌 길 너머로는 못 이음'); }
  { const S = board(); row(S, 2, 1, 6); const c = give(S, 0, { k: 't', m: LINE, b: 0 }), ev = G.act(S, 0, { t: 'dig', c: c.id, i: at(7, 2), f: 0 }, {}); ok(ev && S.cell[ML_MD[1]].o === 1 && S.phase === 'play' && S.turn === 1 && S.cell[ML_MD[1]].m & 8, '감자면 계속, 길이 이어지게 놓임', S.cell[ML_MD[1]].m); ok(S.hands[0].length === 6, '한 장 쓰고 한 장 뽑음'); }
  { const S = board(); row(S, 2, 1, 6); const c = give(S, 0, { k: 't', m: LINE, b: 1 }); G.act(S, 0, { t: 'dig', c: c.id, i: at(7, 2), f: 0 }, {}); ok(!S.cell[ML_MD[1]].o && S.phase === 'play', '막힌 길로는 싹에 못 닿음'); }
  { // 황금 고구마: 일꾼 수만큼 금 카드, 찾은 사람부터 시계 반대 방향
    const S = board(5, [0, 1, 0, 0, 1]); S.pile = [1, 2, 3, 1, 1, 2]; S.gold = 1; S.goal = ['7', 'g', 'r']; row(S, 2, 1, 6); S.turn = 2; const c = give(S, 2, { k: 't', m: LINE, b: 0 }); G.act(S, 2, { t: 'dig', c: c.id, i: at(7, 2), f: 0 }, {});
    ok(S.phase === 'end' && S.end.win === 'w' && S.end.finder === 2 && S.pile.length === 3, '일꾼 수(3)만큼 뽑음', S.pile.join()); ok(S.end.pts.join() === '2,0,3,1,0' && S.gc.join() === '1,0,1,1,0', '찾은 사람 → 오른쪽(시계 반대) 차례로 고름', S.end.pts.join()); ok(S.end.path.length === 8, '이어진 길'); const v = G.view(S, 0); ok(v.score[0] === 2 && v.score[2] === null && v.end.pts[2] === null && v.gc[2] === 1 && v.end.role.join() === '0,1,0,0,1', '남의 금은 비밀, 장수와 역할은 공개');
    G.act(S, -1, { t: 'auto' }, {}); ok(S.round === 2 && S.turn === 3 && S.score[2] === 3, '다음 판은 마지막 카드를 쓴 사람의 다음 차례부터'); }
  { const S = board(5, [0, 1, 0, 0, 1]); S.pile = [3, 2, 1, 1]; S.gold = 1; S.goal = ['7', 'g', 'r']; row(S, 2, 1, 6); S.turn = 1; const c = give(S, 1, { k: 't', m: LINE, b: 0 }); G.act(S, 1, { t: 'dig', c: c.id, i: at(7, 2), f: 0 }, {}); ok(S.end.win === 'w' && S.end.pts.join() === '3,0,1,2,0', '훼방꾼이 이어도 일꾼 승리, 훼방꾼의 오른쪽 일꾼부터', S.end.pts.join()); }
  { // 훼방
    const S = board(), h = give(S, 0, { k: 'h', a: 1 }); ok(G.act(S, 0, { t: 'harm', c: h.id, s: 0 }, {}) === false, '나에게는 못 씀'); ok(G.act(S, 0, { t: 'harm', c: h.id, s: 1 }, {}) !== false && S.ail[1][1] === 1 && S.turn === 1, '남에게 훼방'); const t = give(S, 1, { k: 't', m: LINE, b: 0 }); ok(G.act(S, 1, { t: 'dig', c: t.id, i: at(1, 2), f: 0 }, {}) === false, '걸리면 길을 못 놓음');
    const h2 = give(S, 1, { k: 'h', a: 0 }); ok(G.act(S, 1, { t: 'harm', c: h2.id, s: 2 }, {}) !== false, '걸려도 다른 카드는 씀'); const h3 = give(S, 2, { k: 'h', a: 1 }); ok(G.act(S, 2, { t: 'harm', c: h3.id, s: 1 }, {}) === false, '같은 훼방은 하나만'); const h4 = give(S, 2, { k: 'h', a: 2 }); ok(G.act(S, 2, { t: 'harm', c: h4.id, s: 1 }, {}) !== false && S.ail[1].join() === '0,1,1', '다른 훼방은 겹침'); }
  { // 치료
    const S = board(); S.ail[1] = [1, 1, 0]; const c = give(S, 0, { k: 'c', as: [0, 1] }); ok(G.act(S, 0, { t: 'cure', c: c.id, s: 1, a: 2 }, {}) === false && G.act(S, 0, { t: 'cure', c: c.id, s: 2, a: 0 }, {}) === false, '맞는 것만, 걸린 사람에게만'); ok(G.act(S, 0, { t: 'cure', c: c.id, s: 1, a: 1 }, {}) !== false && S.ail[1].join() === '1,0,0', '두 그림 카드도 하나만 고침'); const d = give(S, 1, { k: 'c', as: [0] }); ok(G.act(S, 1, { t: 'cure', c: d.id, s: 1, a: 0 }, {}) !== false && !S.ail[1].some(Boolean), '나도 고칠 수 있음'); }
  { // 무너짐
    const S = board(); row(S, 2, 1, 2); S.cell[at(3, 2)] = T(LINE, 1, 2); const x = give(S, 0, { k: 'x' }); ok(G.act(S, 0, { t: 'fall', c: x.id, i: ML_ST }, {}) === false && G.act(S, 0, { t: 'fall', c: x.id, i: ML_MD[0] }, {}) === false, '집·싹은 못 무너뜨림'); ok(G.act(S, 0, { t: 'fall', c: x.id, i: at(1, 2) }, {}) !== false && !S.cell[at(1, 2)], '길 하나를 없앰'); const n = mlNet(S.cell); ok(!n.front[at(2, 1)] && n.front[at(1, 2)], '끊긴 길에는 못 이음'); const t = give(S, 1, { k: 't', m: CROSS, b: 0 }); ok(G.act(S, 1, { t: 'dig', c: t.id, i: at(1, 2), f: 0 }, {}) !== false && mlNet(S.cell).seen[at(3, 2)], '빈자리를 다시 메움'); }
  { // 킁킁
    const S = board(), p = give(S, 0, { k: 'p' }); G.act(S, 0, { t: 'sniff', c: p.id, m: 0 }, {}); ok(S.phase === 'claim' && G.view(S, 0).peek.g === true && G.view(S, 1).peek === null && G.view(S, 1).cell[ML_MD[0]].g === null && G.view(S, 0).cell[ML_MD[0]].g === 1, '본 사람만 앎'); ok(!JSON.stringify(G.view(S, 1).last).includes('true'), '남의 화면엔 결과가 없음'); for (const v of [1, 0, -1]) { const Q = JSON.parse(JSON.stringify(S)); ok(G.act(Q, 0, { t: 'claim', v }, {}) !== false && Q.phase === 'play' && Q.turn === 1, '참말·거짓말·침묵 모두 자유'); } }
  { const S = board(), id = S.hands[0].slice(0, 2).map(c => c.id), n0 = S.deck.length; ok(G.act(S, 0, { t: 'drop', c: id }, {}) === false, '한 번에 한 장만 버림'); ok(G.act(S, 0, { t: 'drop', c: id[0] }, {}) !== false && S.hands[0].length === 6 && S.deck.length === n0 - 1 && !JSON.stringify(G.view(S, 1)).includes(id[0]), '버린 카드는 안 보임'); ok(G.act(S, 0, { t: 'drop', c: id[1] }, {}) === false, '차례가 아니면 못 함'); }
  // 판이 끝나는 때와 훼방꾼의 금
  for (const [role, pts] of [[[0, 0, 0, 1], '0,0,0,4'], [[1, 0, 0, 1], '3,0,0,3'], [[1, 0, 1, 0, 0, 1, 0], '3,0,3,0,0,3,0'], [[1, 1, 0, 0, 1, 0, 0, 0, 1, 0], '2,2,0,0,2,0,0,0,2,0'], [[0, 0, 0], '0,0,0']]) {
    const S = board(role.length, role); S.deck = []; S.hands = role.map((_, s) => [{ id: 'z' + s, k: 't', m: 5, b: 0 }]); const p0 = S.pile.length; for (let s = 0; s < role.length; s++) ok(S.phase === 'play' && G.act(S, s, { t: 'drop', c: 'z' + s }, {}) !== false, '카드가 남았으면 계속'); ok(S.phase === 'end' && S.end.win === 's' && S.end.pts.join() === pts, '훼방꾼 금: 1명 4, 2~3명 3씩, 4명 2씩, 없으면 0', S.end.pts.join()); ok(sum(S.pile) + sum(S.score) === 16 + 16 + 12 && S.pile.length + sum(S.gc) === p0, '금 카드 장수가 맞음'); }
  { const S = board(4); S.deck = []; S.hands = [[{ id: 'a', k: 'p' }], [], [{ id: 'b', k: 't', m: 5, b: 0 }], [{ id: 'c', k: 'x' }]]; G.act(S, 0, { t: 'drop', c: 'a' }, {}); ok(S.turn === 2, '카드가 없는 사람은 건너뜀'); G.act(S, 2, { t: 'drop', c: 'b' }, {}); ok(S.phase === 'end' && S.end.win === 's', '길 카드가 다 떨어지면 결과가 같으니 끝'); }
  { const S = board(); S.score = [4, 6, 6, 1]; S.over = true; const r = G.result(S); ok(r.draw && r.places.slice(0, 2).sort().join() === '1,2', '같으면 공동 우승'); }
  { const S = board(); ok(G.side(S, 1, { t: 'mark', s: 3, v: 1 }) !== false && S.marks[1][3] === 1 && G.side(S, 1, { t: 'mark', s: 1, v: 1 }) === false && G.act(S, 0, { t: 'mark', s: 3, v: -1 }, {}) !== false && S.turn === 0 && S.marks[0][3] === -1, '의심 표시는 차례와 무관'); }
  { // 화면 정보에 비밀이 없어야 하고, AI도 비밀을 쓰면 안 됨
    let same = 0, tot = 0;
    for (let g = 0; g < 70; g++) { const n = 3 + g % 8; play('mole', n, g % 4, { mlR: 1 }, { pre: (S, pr, a, s) => {
      if (RNG.chance(.25)) for (let v = 0; v < n; v++) { const w = G.view(S, v), t = JSON.stringify(w); if (S.hands.some((h, q) => q !== v && h.some(c => t.includes(c.id))) || S.deck.some(c => t.includes(c.id))) ok(false, '남의 카드가 보임'); if (S.phase === 'play' && ('gold' in w || 'goal' in w || w.end || w.role !== S.role[v] || ML_MD.some((i, k) => w.cell[i].g != null && !w.cell[i].o && !(k in S.know[v])))) ok(false, '비밀이 보임'); }
      if (pr.type === 'play' && RNG.chance(.35)) { // 남의 역할·손패·더미·(모르는) 고구마 자리를 뒤섞어도 같은 선택을 해야 함
        const Q = JSON.parse(JSON.stringify(S)), oth = [...Array(n).keys()].filter(x => x !== s), rl = RNG.shuffle(oth.map(x => Q.role[x])), pool = RNG.shuffle([...oth.flatMap(x => Q.hands[x]), ...Q.deck]); oth.forEach((x, k) => { Q.role[x] = rl[k]; Q.hands[x] = pool.splice(0, Q.hands[x].length); Q.know[x] = {}; }); Q.deck = pool; if (!Object.values(Q.know[s]).some(Boolean)) { const c = [0, 1, 2].filter(m => !(m in Q.know[s]) && !Q.cell[ML_MD[m]].o); Q.gold = RNG.pick(c); }
        const sd = RNG.u32(), A = seeded(sd, () => JSON.stringify(G.ai(S, s, pr, g % 4))), B = seeded(sd, () => JSON.stringify(G.ai(Q, s, pr, g % 4))); tot++; if (A === B) same++; else ok(false, 'AI가 비밀을 엿봄', [A, B]); }
    }, post() {} }); } ok(tot > 300 && same === tot, 'AI는 자기가 아는 것만 씀', [same, tot]); }
  for (let n = 3; n <= 10; n++) for (const lv of [1, 2]) { // AI끼리 끝까지
    let w = 0, r = 0, tn = 0, dr = 0, big = 0; const N = 30, t0 = Date.now();
    for (let g = 0; g < N; g++) {
      let used = 0; const q = play('mole', n, lv, {}, { pre: S => [S.deck.length, S.hands.map(h => h.length), S.round], post: (S, G, pr, a, s, [d0, h0, rd]) => {
        if (pr.type === 'play') { tn++; const nw = S.phase !== 'end' && S.phase !== 'claim'; if (nw && (S.hands[s].length !== h0[s] - (d0 ? 0 : 1) || S.deck.length !== Math.max(0, d0 - 1))) ok(false, '한 장 쓰고 한 장 뽑기', JSON.stringify(a)); if (S.phase === 'play' && !S.hands[S.turn].length) ok(false, '빈손 차례'); }
        const net = mlNet(S.cell); for (let i = 0; i < ML_N; i++) { const c = S.cell[i]; if (!c || c.by == null) continue; for (const [j, o, k] of ML_NB[i]) { const e = S.cell[j]; if (e && e.by != null && !!(c.m & o) !== !!(e.m & k)) ok(false, '어긋난 타일'); } const x = mlX(i), y = mlY(i); if (ML_NB[i].length < 4) big++; } if (S.phase !== 'end' && ML_MD.some((i, k) => !S.cell[i].o && net.front[i])) ok(false, '이어진 싹을 안 엶');
        if (pr.type !== 'end' && S.phase === 'end') { r++; if (S.end.win === 'w') w++; const sb = sum(S.role); ok(S.end.win === 'w' ? cnt(S.end.got, x => x === 1) === n - sb && S.role.every((x, k) => !x || !S.end.pts[k]) : S.end.pts.every((p, k) => p === (S.role[k] ? (sb === 1 ? 4 : sb <= 3 ? 3 : 2) : 0)), '금 나누기'); }
      } }); if (q.r.draw) dr++; ok(q.S.hist.length === 3 && q.r.places.length === n && q.r.scores[q.r.places[0]] === Math.max(...q.r.scores) && sum(q.S.pile) + sum(q.S.score) === 44, '3판 뒤 순위와 금');
    }
    console.log(`  두더지 ${n}인 Lv${lv}: 일꾼 승 ${Math.round(w / r * 100)}% · 판당 차례 ${(tn / r).toFixed(0)} · 공동 1등 ${Math.round(dr / N * 100)}% · ${((Date.now() - t0) / N).toFixed(0)}ms${big ? ` · 가장자리 ${big}` : ''}`); ok(w / r > .15 && w / r < .99, `${n}인 Lv${lv} 두 편 모두 이길 수 있음`, w / r);
  }
  ok(play('mole', 5, 2, { mlR: 1 }).S.hist.length === 1, '1판만 하기'); ok(Array.from({ length: 40 }, () => G.setup(mk(6)).turn).some((x, i, a) => x !== a[0]), '첫 차례는 무작위');
}

/* ---------- 뻥쟁이 출렁다리 = 챠오챠오 규칙 ---------- */
if (!only || only === 'bridge') {
  const G = GAMES.bridge, { brFace6 } = X; ok([1, 2, 3, 4, 5, 6].map(brFace6).join() === '1,2,3,4,0,0', '눈은 1·2·3·4·뻥·뻥'); ok(X.BR_L === 10 && X.BR_FOX === 7 && X.BR_GOAL === 3 && G.minP === 2 && G.maxP === 5, '다리 10칸 · 여우 7마리 · 3마리면 승리 · 2~5인');
  const at = (n, o) => { const S = G.setup(mk(n)); S.turn = 0; S.phase = 'roll'; for (const k in o) S[k] = JSON.parse(JSON.stringify(o[k])); return S; }, call = (S, die, c) => { G.act(S, S.turn, { t: 'roll', vals: [die] }); return G.act(S, S.turn, { t: 'claim', c, f: 0 }); }, say = (S, v) => { const w = S.ask; return G.act(S, w, { t: 'doubt', v }); };
  { const S = G.setup(mk(4)); ok(S.pos.join() === '0,0,0,0' && S.left.join() === '7,7,7,7' && S.step.every(x => !x.length), '처음 상태'); }
  { const S = at(4, { turn: 2, pos: [2, 0, 5, 1] }); call(S, 6, 3); ok(S.ask === 3 && G.act(S, 0, { t: 'doubt', v: 1 }) === false, '다음 사람부터 차례로'); say(S, 0); ok(S.ask === 0 && S.pass[3]); say(S, 0); ok(S.ask === 1); say(S, 0); ok(S.phase === 'show' && S.pos.join() === '2,0,8,1' && S.rev.die === null && S.rev.lie === null, '모두 믿으면 부른 만큼 앞으로, 진짜 눈은 비밀', S.pos.join()); ok(!JSON.stringify(G.view(S, 1)).includes('"die":6') && G.view(S, 1).mine === 0, '남의 화면에 눈이 없음'); G.act(S, -1, { t: 'auto' }); ok(S.turn === 3 && S.phase === 'roll' && S.die === 0, '다음 차례'); }
  { const S = at(4, { pos: [6, 4, 4, 1] }); call(S, 5, 3); say(S, 0); say(S, 1); ok(S.phase === 'show' && S.rev.who === 2 && S.rev.lie && S.rev.die === 5, '처음 의심한 사람만 확인'); ok(S.pos.join() === '0,4,7,1' && S.left.join() === '6,7,7,7', '들키면 풍덩, 의심한 사람이 부른 칸 수만큼', S.pos.join()); }
  { const S = at(3, { pos: [2, 4, 4] }); call(S, 3, 3); say(S, 1); ok(!S.rev.lie && S.pos.join() === '5,0,4' && S.left.join() === '7,6,7', '진짜면 의심한 사람이 풍덩, 부른 사람은 그대로 앞으로', S.pos.join()); }
  { const S = at(3, { pos: [0, 0, 0] }); call(S, 2, 4); say(S, 1); ok(S.rev.lie && S.left.join() === '6,7,7' && S.pos.join() === '0,4,0', '출발점의 여우도 떨어짐'); }
  { const S = at(3, { pos: [8, 9, 0], step: [[1], [2], [4]] }); call(S, 6, 2); say(S, 0); say(S, 0); ok(S.step[0].join() === '1,3' && S.pos[0] === 0 && S.left[0] === 6, '10칸을 가면 건넘 → 빈 계단 중 가장 낮은 칸, 다음 여우가 바로 출발점', JSON.stringify(S.step)); }
  { const S = at(3, { pos: [9, 8, 0] }); call(S, 6, 4); say(S, 1); ok(S.step[1].join() === '1' && S.pos.join() === '0,0,0', '의심해서도 건널 수 있음 (남는 칸은 버림)'); }
  { const S = at(3, { pos: [9, 8, 0], step: [[1, 5], [2], [3]], left: [1, 3, 3] }); call(S, 1, 1); say(S, 0); say(S, 0); ok(S.done && S.step[0].join() === '1,5,4'); G.act(S, -1, { t: 'auto' }); ok(S.over && G.result(S).places[0] === 0 && G.next(S) === null, '3마리면 바로 승리'); }
  { const S = at(3, { pos: [3, 0, 4], left: [2, 0, 1], step: [[], [2, 5], []] }); call(S, 4, 4); ok(S.ask === 1, '남은 여우가 없어도 계단의 여우를 걸고 의심'); say(S, 1); ok(S.step[1].join() === '5' && S.left[1] === 0 && S.rev.mv[0].k === 'drop' && S.pos[0] === 7, '틀리면 계단의 여우가 풍덩', JSON.stringify(S.step)); G.act(S, -1, { t: 'auto' }); ok(S.turn === 2, '여우가 없으면 굴리지 않음'); }
  { const S = at(3, { pos: [3, 0, 4], left: [2, 0, 1], step: [[], [2], []] }); call(S, 6, 4); say(S, 1); ok(S.pos.join() === '0,0,4' && S.left.join() === '1,0,1' && S.step[1].join() === '2', '맞혀도 움직일 여우가 없으면 그대로'); }
  { const S = at(3, { pos: [3, 0, 4], left: [2, 0, 1], step: [[], [], []] }); call(S, 4, 4); ok(S.ask === 2, '걸 여우가 하나도 없으면 묻지 않음'); }
  { const S = at(2, { pos: [3, 0], left: [1, 0], step: [[4], [1, 2]] }); call(S, 6, 1); say(S, 1); ok(S.done && S.left.join() === '0,0', '모두 떨어지면 끝'); G.act(S, -1, { t: 'auto' }); const r = G.result(S); ok(S.over && r.places[0] === 0 && r.scores.join() === '4,3', '계단 숫자 합이 큰 사람', r.scores.join()); }
  { const S = at(2, { left: [0, 0], step: [[3], [1, 2]] }); S.over = true; ok(G.result(S).draw, '합이 같으면 무승부'); }
  { const S = at(3, {}); G.act(S, 0, { t: 'roll', vals: [2] }); ok([0, 5, -1, 1.5].every(c => G.act(S, 0, { t: 'claim', c, f: 0 }) === false || c === 1.5) , '1~4칸만'); }
  { const S = G.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'local' }, { name: 'c', kind: 'ai' }], { mode: 'hot' }); S.turn = 0; S.phase = 'roll'; G.act(S, 0, { t: 'roll', vals: [5] }); ok(G.view(S, 0).mine === 5 && G.view(S, 1).mine === 0 && !G.view(S, 1).roll, '내 눈은 나만'); G.act(S, 0, { t: 'claim', c: 2, f: 1 }); ok(G.view(S, 0).mine === 0 && !G.view(S, 0).roll, '한 기기: 부른 뒤에는 눈을 가림'); const pr = G.next(S); ok(pr.seat === null && pr.race.seats.join() === '1', '한 기기: 가리개 없이 물어봄'); }
  { let tot = 0; for (let g = 0; g < 400; g++) { const n = 2 + g % 4, r = play('bridge', n, g % 4, {}, { pre: (S, pr, a, s) => { if (pr.type !== 'doubt') return; const sd = RNG.u32(), o = [1, 2, 3, 4, 5, 6].map(d => { const k = S.die; S.die = d; const x = seeded(sd, () => JSON.stringify(G.ai(S, s, pr, g % 4))), v = JSON.stringify(G.view(S, s)); S.die = k; return x + v; }); tot++; if (new Set(o).size !== 1) ok(false, '의심하는 AI나 화면이 남의 눈을 앎'); }, post() {} }); if (g > 60 && tot > 1500) break; } ok(tot > 800, '남의 눈은 아무도 모름', tot); }
  { const S = G.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'ai' }], {}); S.turn = 1; S.phase = 'roll'; const a = G.ai(S, 1, { type: 'roll' }, 2); ok(!('vals' in a), 'AI 눈은 그 순간 무작위'); const c = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 12000; i++) { S.phase = 'roll'; G.act(S, 1, { t: 'roll' }); c[S.die - 1]++; } ok(c.every(x => Math.abs(x / 12000 - 1 / 6) < .015), '고른 주사위', c.join()); }
  for (const n of [2, 3, 4, 5]) {
    const tn = []; let lie = 0, d = 0, okd = 0, c = 0, dr = 0, three = 0, x = 0, xl = 0; const N = 200;
    for (let g = 0; g < N; g++) { const r = play('bridge', n, g % 3 + 1, {}, (S, G, pr, a, s) => {
      const st = S.step.flat(); if (new Set(st).size !== st.length) ok(false, '계단 한 칸에 하나'); for (let q = 0; q < n; q++) if (S.left[q] < 0 || S.pos[q] < 0 || S.pos[q] > 9 || S.step[q].length > 3 || S.step[q].length + S.left[q] > 7 || (!S.left[q] && S.pos[q])) ok(false, '여우 수 이상', JSON.stringify([S.pos, S.left, S.step]));
      if (pr.type === 'claim') { if (!brFace6(S.die)) { x++; if (a.c) xl++; } } if (pr.type === 'doubt' && S.phase === 'show') { c++; const l = brFace6(S.die) !== S.rev.c; if (l) lie++; if (S.rev.who >= 0) { d++; if (l) okd++; } const P = X.Br3D.plan(S.rev); if (!(P.total > 0 && P.total < 9000) || P.out.length !== S.rev.mv.length) ok(false, '연출 순서', P.total); }
    }); tn.push(r.S.tn + 1); if (r.r.draw) dr++; if (r.S.step.some(q => q.length >= 3)) three++; ok(r.S.step.some(q => q.length >= 3) || r.S.left.every(q => q === 0), '끝나는 조건'); }
    console.log(`  출렁다리 ${n}인: 차례 ${avg(tn).toFixed(0)} · 거짓말 ${Math.round(lie / c * 100)}% · 의심받음 ${Math.round(d / c * 100)}%(맞음 ${Math.round(okd / d * 100)}%) · 3마리로 끝 ${Math.round(three / N * 100)}% · 무승부 ${Math.round(dr / N * 100)}%`); ok(avg(tn) < 75, '너무 길지 않음', avg(tn));
  }
  { let w = 0; const N = 500; for (let g = 0; g < N; g++) { const lv = g % 2 ? [2, 0, 0] : [0, 2, 0]; const r = play('bridge', 3, lv).r; if (lv[r.places[0]] === 2) w++; } console.log(`  출렁다리 어려움 하나 vs 쉬움 둘: ${Math.round(w / N * 100)}% (기준 33%)`); ok(w / N > .4, '어려움이 쉬움보다 셈', w / N); }
}
console.log(`v15: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
