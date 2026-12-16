// 협동 추리: 사건마다 "단서를 다 모으면 답이 하나", "혼자 든 단서로는 못 풂", AI 팀 성공률 (node)
// 사용: node tests/mystery.test.js [사건id] [-v]
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, hidden: false }, navigator: {}, performance };
vm.createContext(ctx);
for (const f of ['engine.js', 'mysterycases.js', 'mystery.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, MY_CASES, myWorlds, myFilter, myTriples, myCands };', ctx);
const X = ctx.X, { GAMES, MY_CASES, myWorlds, myFilter, myTriples, myCands } = X;
const only = process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2] : null, verbose = process.argv.includes('-v');
let pass = 0, fail = 0; const ok = (c, m, extra) => { if (c) pass++; else { fail++; console.log('FAIL:', m, extra ?? ''); } };

function combos(arr, k, f) { const a = []; (function rec(i) { if (a.length === k) return f(a); for (let j = i; j < arr.length; j++) { a.push(arr[j]); rec(j + 1); a.pop(); } })(0); }

for (const C of MY_CASES) {
  if (only && C.id !== only) continue;
  const W = myWorlds(C), all = C.C.map((_, i) => i), tag = `[${C.id}]`;
  ok(C.S.length === 5 && C.M.length === 4 && C.P.length === 4, tag + ' 용의자5·수단4·장소4');
  ok(C.C.length >= 15 && C.C.length <= 18, tag + ' 단서 15~18장', C.C.length);
  ok(C.C.every(c => typeof c[0] === 'string' && typeof c[1] === 'function'), tag + ' 단서 형식');
  const T = myTriples(myFilter(C, W, all));
  ok(T.length === 1 && T[0].join() === C.ans.join(), tag + ' 단서 전부 → 답 하나 = 진실', JSON.stringify(T));
  // 단서 하나만으로 한 항목이 다 정해지면 안 됨
  all.forEach(i => { const c = myCands(myFilter(C, W, [i])); ok(c.s.length > 1 && c.m.length > 1 && c.p.length > 1, `${tag} 단서 ${i} 하나로 항목 확정`, C.C[i][0]); });
  // 사건 파일
  const Tp = myTriples(myFilter(C, W, C.pub)).length; ok(Tp > 8, tag + ' 사건 파일만으론 멀었음', Tp);
  // 꼭 필요한 단서
  const ess = all.filter(i => myTriples(myFilter(C, W, all.filter(j => j !== i))).length > 1);
  // 손패만으로 풀리는 비율 (사건 파일 + 손패 k장 + 조사 1장)
  const rest = all.filter(i => !C.pub.includes(i)), info = [];
  for (const n of [3, 4, 5]) {
    const k = Math.ceil((rest.length - 2) / n); let solved = 0, tot = 0;
    combos(rest, k, h => { tot++; if (myTriples(myFilter(C, W, [...C.pub, ...h])).length === 1) solved++; });
    info.push(`${n}인 ${k}장: ${(solved / tot * 100).toFixed(1)}%`);
    ok(solved / tot < 0.02, `${tag} ${n}인: 혼자 든 단서로 풀리는 경우가 너무 많음`, (solved / tot * 100).toFixed(1) + '%');
  }
  // 답을 내는 데 꼭 필요한 최소 단서 수 (사건 파일 빼고)
  let minN = 0;
  for (let k = 1; k <= rest.length && !minN; k++) { let found = false; combos(rest, k, h => { if (!found && myTriples(myFilter(C, W, [...C.pub, ...h])).length === 1) found = true; }); if (found) minN = k; }
  const have = { length: minN + C.pub.length };
  // AI 팀 시뮬
  const sims = [];
  for (const n of [3, 4, 5]) for (const lv of [1, 2]) {
    let win = 0, star = 0, games = verbose ? 300 : 120;
    for (let g = 0; g < games; g++) {
      const G = GAMES.mystery, P = Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: 'ai', level: lv }));
      const S = G.setup(P, { myCase: C.id }); let steps = 0;
      while (true) { const pr = G.next(S); if (!pr) break; if (pr.type === 'read') { G.side(S, 0, { t: 'done' }); continue; } const a = G.ai(S, pr.seat, pr, lv); if (!a || G.act(S, pr.seat, a, pr) === false) throw new Error('AI invalid ' + JSON.stringify(a)); if (++steps > 200) throw new Error('no end'); }
      const r = G.result(S); if (r.success) win++; star += r.stars;
    }
    sims.push(`${n}인 Lv${lv} ${Math.round(win / games * 100)}% ★${(star / games).toFixed(1)}`);
  }
  console.log(`${tag} 단서 ${C.C.length} · 필수 ${ess.length} ${JSON.stringify(ess)} · 최소 약 ${have.length - C.pub.length}장 공개 · 파일만 ${Tp}조합 · ${info.join(' / ')}\n     AI: ${sims.join(' | ')}`);
}
console.log(`mystery: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
