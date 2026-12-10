// 세계 일주 보드 · 세계 일주 2 (개인전·팀전) AI 끝까지 시뮬레이션 (node, DOM 없음)
// v1.2부터 규칙이 바뀌어(세계 일주 = 공식 규칙, 세계 일주 2 = 부루마불식) 예전 경제 테스트 대신
// 모든 방식이 끝까지 가는지 · 잘못된 행동이 없는지 · 돈이 숫자로 남는지 · 결과가 맞는지를 본다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, hidden: false }, navigator: {}, performance };
vm.createContext(ctx);
for (const f of ['engine.js', 'board.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG };', ctx);
const { GAMES, RNG } = ctx.X;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

function play(id, n, opts = {}, lvs = null) {
  const G = GAMES[id], P = Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'ai', level: lvs ? lvs[i] : i % 3 }));
  const S = G.setup(P, opts); let steps = 0, races = 0, bad = '';
  while (true) {
    const pr = G.next(S); if (!pr) break;
    let seat = pr.seat, a = null;
    if (pr.race) {
      races++;
      for (const s of RNG.shuffle(pr.race.seats.slice())) { a = G.ai(S, s, pr, P[s].level); if (a) { seat = s; break; } }
      if (!a) { if (G.act(S, -1, { t: pr.race.timeout ? 'timeout' : 'auto' }) === false) throw new Error(id + ' timeout rejected ' + pr.type); continue; }
    } else {
      if (pr.auto != null && seat == null) { if (G.act(S, -1, { t: 'auto' }) === false) throw new Error('auto'); continue; }
      a = G.ai(S, seat, pr, P[seat].level);
      if (!a) throw new Error(id + ' AI gave nothing for ' + pr.type);
    }
    if (G.act(S, seat, a, pr) === false) throw new Error(id + ' invalid ' + JSON.stringify(a) + ' at ' + pr.type);
    if (S.p.some(q => !Number.isFinite(q.cash))) bad = 'cash NaN at step ' + steps;
    if (++steps > 60000) throw new Error(id + ' no end (round ' + S.round + ')');
  }
  return { r: G.result(S), S, steps, races, bad };
}

const cases = [
  ['board', 2, {}], ['board', 3, {}], ['board', 4, {}], ['board', 4, { bdMode: 'short' }], ['board', 3, { bdMode: 'time', bdMin: 0.0001 }],
  ['boardteam', 4, {}], ['boardteam', 4, { bdMode: 'short' }],
  ['board2', 2, {}], ['board2', 3, {}], ['board2', 4, {}], ['board2', 4, { bdMode: 'short' }], ['board2', 4, { b2Build: 'land', b2Sell: 'half' }], ['board2', 3, { bdMode: 'time', bdMin: 0.0001 }],
  ['board2team', 4, {}], ['board2team', 4, { b2Build: 'land' }],
];
for (const [id, n, o] of cases) {
  const N = id.includes('team') ? 25 : 40, wins = new Array(n).fill(0); let steps = 0, err = 0, badN = 0, rounds = 0, team = [0, 0];
  for (let i = 0; i < N; i++) {
    try {
      const { r, S, steps: st, bad } = play(id, n, o);
      steps += st; rounds += S.round || 0; if (bad) badN++;
      wins[r.places[0]]++;
      ok(r.places.length === n && new Set(r.places).size === n, `${id} places`);
      if (S.team) { ok(r.winTeam === 0 || r.winTeam === 1, `${id} winTeam`); team[r.winTeam]++; ok(r.places.slice(0, 2).every(s => s % 2 === r.winTeam), `${id} 이긴 팀이 1·2등`); }
      else if (o.bdMode !== 'time' && o.bdMode !== 'short') ok(S.p.filter(q => !q.out).length === 1 || S.over, `${id} 끝까지 하면 한 명만 남거나 안전장치로 끝`);
    } catch (e) { err++; if (err <= 2) console.log('ERR', id, n, JSON.stringify(o), e.message); }
  }
  ok(err === 0, `${id} ${n}인 ${JSON.stringify(o)} 오류 없음`);
  ok(badN === 0, `${id} 돈이 숫자로 남음`);
  console.log(`${id} ${n}인 ${JSON.stringify(o)}: ${N}판 · 평균 ${Math.round(steps / N)}수 · ${(rounds / N).toFixed(1)}바퀴 · 1등 ${wins.join('/')}${team[0] + team[1] ? ' · 청/홍 ' + team.join('/') : ''}`);
}

console.log(`\nboard: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
