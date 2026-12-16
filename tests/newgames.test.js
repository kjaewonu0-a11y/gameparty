// 루도 · 다이아몬드 게임 · 도미노: 규칙 검사 + AI끼리 끝까지 (node, DOM 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, hidden: false }, navigator: {}, performance };
vm.createContext(ctx);
for (const f of ['engine.js', 'ludo.js', 'diamond.js', 'domino.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, LD_TRACK, LD_SAFE, LD_END, DM_CELLS, dmMoves, dmTipCells, DO_TILES };', ctx);
const X = ctx.X, { GAMES, RNG } = X;
let pass = 0, fail = 0; const ok = (c, m, extra) => { if (c) pass++; else { fail++; console.log('FAIL:', m, extra ?? ''); } };

function play(id, n, opts = {}, lvs = null, check = null) {
  const G = GAMES[id], P = Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'ai', level: lvs ? lvs[i] : i % 4 }));
  const S = G.setup(P, opts); let steps = 0;
  while (true) {
    const pr = G.next(S); if (!pr) break;
    if (pr.race && !pr.race.seats.length) { if (G.act(S, -1, { t: 'auto' }) === false) throw new Error(id + ' auto rejected ' + pr.type); continue; }
    if (pr.auto != null && pr.type === 'move' && id === 'ludo') { if (G.act(S, -1, { t: 'auto' }) === false) throw new Error('ludo auto'); if (check) check(S); continue; }
    const a = G.ai(S, pr.seat, pr, P[pr.seat].level);
    if (!a) throw new Error(id + ' AI nothing ' + pr.type);
    if (G.act(S, pr.seat, a, pr) === false) throw new Error(id + ' invalid ' + JSON.stringify(a) + ' ' + pr.type);
    if (check) check(S);
    if (++steps > 20000) throw new Error(id + ' no end');
  }
  return { S, r: G.result(S), steps };
}

/* ---------- 루도 ---------- */
ok(X.LD_TRACK.length === 52 && new Set(X.LD_TRACK.map(String)).size === 52, '루도 길 52칸, 겹침 없음');
ok(X.LD_TRACK.every(([x, y], i) => { const [a, b] = X.LD_TRACK[(i + 1) % 52]; return Math.abs(a - x) + Math.abs(b - y) === 1 || (Math.abs(a - x) === 1 && Math.abs(b - y) === 1); }), '루도 길이 이어짐');
{
  const G = GAMES.ludo, S = G.setup([{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }]);
  S.turn = 0; S.phase = 'roll';
  G.act(S, 0, { t: 'roll', vals: [3] }); ok(S.phase === 'roll' && S.turn === 1, '루도: 마당에만 있는데 3 → 넘어감');
  S.turn = 0; S.phase = 'roll'; S.sixes = 0;
  G.act(S, 0, { t: 'roll', vals: [6] }); ok(S.phase === 'move' && G.legal(S, 0).length === 1, '루도: 6이면 꺼낼 수 있음');
  G.act(S, 0, { t: 'move', pid: G.legal(S, 0)[0] }); ok(S.pcs[0].rel === 0 && S.phase === 'roll' && S.turn === 0, '루도: 꺼내고 6이라 한 번 더');
  // 잡기: 초록 말이 빨강 말 앞 3칸에
  const g = S.pcs.find(p => p.own === 1); g.rel = (3 - 13 + 52) % 52; // 초록 기준 rel → 전역 3
  G.act(S, 0, { t: 'roll', vals: [3] }); G.act(S, 0, { t: 'move', pid: 0 });
  ok(g.rel === -1 && S.turn === 0 && S.phase === 'roll', '루도: 잡으면 상대는 마당으로, 나는 한 번 더');
  // 안전칸(별)에서는 못 잡음
  const g2 = S.pcs.find(p => p.own === 1 && p.id !== g.id); g2.rel = (8 - 13 + 52) % 52;
  G.act(S, 0, { t: 'roll', vals: [5] }); G.act(S, 0, { t: 'move', pid: 0 });
  ok(g2.rel !== -1 && S.pcs[0].rel === 8, '루도: 별 칸에서는 못 잡음');
  // 딱 맞아야 집
  const p0 = S.pcs[0]; p0.rel = 54; S.turn = 0; S.phase = 'roll'; S.sixes = 0; S.pcs.filter(p => p.own === 0 && p.id).forEach(p => p.rel = -1);
  G.act(S, 0, { t: 'roll', vals: [4] }); ok(S.turn === 1, '루도: 집까지 2칸인데 4 → 못 움직임');
  S.turn = 0; S.phase = 'roll'; G.act(S, 0, { t: 'roll', vals: [2] }); G.act(S, 0, { t: 'move', pid: 0 }); ok(p0.rel === 56 && S.turn === 0, '루도: 딱 맞으면 집 + 한 번 더');
  // 6 세 번 연속
  S.turn = 0; S.phase = 'roll'; S.sixes = 2; G.act(S, 0, { t: 'roll', vals: [6] }); ok(S.turn === 1 && S.sixes === 0, '루도: 6 세 번이면 차례 끝');
}
for (const n of [2, 3, 4]) {
  let wins = new Array(n).fill(0), steps = 0, err = 0; const N = 120;
  for (let i = 0; i < N; i++) {
    try {
      const { r, S, steps: st } = play('ludo', n, {}, [3, 0, 1, 2].slice(0, n), S => { if (S.pcs.some(p => p.rel < -1 || p.rel > 56)) throw new Error('rel'); });
      steps += st; wins[r.places[0]]++; ok(S.winner >= 0 && S.pcs.filter(p => p.own === S.winner).every(p => p.rel === 56), 'ludo winner all home');
    } catch (e) { err++; if (err < 3) console.log('ERR ludo', e.message); }
  }
  ok(err === 0, `루도 ${n}인 오류 없음`);
  console.log(`루도 ${n}인: ${N}판 평균 ${Math.round(steps / N)}수 · 1등 ${wins.join('/')} (0번=어려움)`);
}

/* ---------- 다이아몬드 ---------- */
ok(X.DM_CELLS.length === 121, '다이아몬드 판 121칸', X.DM_CELLS.length);
for (let t = 0; t < 6; t++) ok(X.dmTipCells(t, 10).length === 10, '진지 10칸 ' + t);
{
  const G = GAMES.diamond, S = G.setup([{ name: 'A' }, { name: 'B' }], {});
  ok(S.board.filter(x => x === 0).length === 10 && S.board.filter(x => x === 1).length === 10, '다이아몬드 2인: 10개씩');
  const S6 = G.setup(Array.from({ length: 6 }, (_, i) => ({ name: 'P' + i })), { dmBig: false });
  ok(S6.board.filter(x => x >= 0).length === 36, '다이아몬드 6인 6개씩 = 36');
  // 남의 진지에서 멈출 수 없음
  let bad = 0; S.board.forEach((o, i) => { if (o !== 0) return; X.dmMoves(S, i, 0).forEach((p, to) => { const tip = vm.runInContext(`dmTip(${to})`, ctx); if (tip >= 0 && tip !== S.home[0] && tip !== S.goal[0]) bad++; }); });
  ok(bad === 0, '다이아몬드: 남의 진지에 멈추는 수 없음');
}
for (const [n, big] of [[2, true], [3, true], [3, false], [4, true], [6, false]]) {
  let wins = new Array(n).fill(0), steps = 0, err = 0, timeout = 0; const N = n >= 4 ? 12 : 25;
  for (let i = 0; i < N; i++) {
    try { const { r, S, steps: st } = play('diamond', n, { dmBig: big }, [3, 1, 2, 0, 1, 2].slice(0, n)); steps += st; wins[r.places[0]]++; if (!GAMES.diamond.won(S, S.winner)) timeout++; }
    catch (e) { err++; if (err < 3) console.log('ERR diamond', e.message); }
  }
  ok(err === 0, `다이아몬드 ${n}인 오류 없음`);
  ok(timeout <= N * .1, `다이아몬드 ${n}인 대부분 진짜로 끝남`, timeout);
  console.log(`다이아몬드 ${n}인(${big ? 10 : 6}개): ${N}판 평균 ${Math.round(steps / N)}수 · 1등 ${wins.join('/')} · 수 제한으로 끝 ${timeout}`);
}

/* ---------- 도미노 ---------- */
ok(X.DO_TILES.length === 28, '도미노 28장');
{
  const G = GAMES.domino, S = G.setup([{ name: 'A' }, { name: 'B' }], {});
  S.hands = [[X.DO_TILES.findIndex(t => t[0] === 4 && t[1] === 6), X.DO_TILES.findIndex(t => t[0] === 1 && t[1] === 4)], [X.DO_TILES.findIndex(t => t[0] === 5 && t[1] === 5)]]; S.turn = 0; S.c = null; S.L = []; S.R = []; S.score = [0, 0];
  G.act(S, 0, { t: 'play', id: S.hands[0][0], side: 'C' }); ok(S.score[0] === 10, '도미노: 첫 타일 4|6 = 10점', S.score);
  S.turn = 0; const id14 = S.hands[0][0]; G.act(S, 0, { t: 'play', id: id14, side: 'L' }); ok(G.ends(S).l === 1 && G.ends(S).r === 6, '도미노: 4|6 왼쪽에 1|4 → 끝 1·6');
}
for (const [n, goal] of [[2, 61], [3, 61], [4, 61], [4, 35]]) {
  let wins = new Array(n).fill(0), steps = 0, err = 0; const N = 60;
  for (let i = 0; i < N; i++) {
    try {
      const { r, S, steps: st } = play('domino', n, { doGoal: goal }, [3, 0, 1, 2].slice(0, n), S => {
        const all = [...S.hands.flat(), ...S.bone, ...(S.c ? [S.c.id] : []), ...S.L.map(x => x.id), ...S.R.map(x => x.id)];
        if (all.length !== 28 || new Set(all).size !== 28) throw new Error('타일 수 ' + all.length);
      });
      steps += st; wins[r.places[0]]++; ok(S.score[S.winner] >= goal, 'domino goal');
    } catch (e) { err++; if (err < 3) console.log('ERR domino', e.message); }
  }
  ok(err === 0, `도미노 ${n}인 오류 없음`);
  console.log(`도미노 ${n}인 ${goal}점: ${N}판 평균 ${Math.round(steps / N)}수 · 1등 ${wins.join('/')} (0번=어려움)`);
}
console.log(`\nnewgames: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
