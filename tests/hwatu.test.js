// 고스톱·맞고 규칙·AI·기계 신 테스트 (node, DOM 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {} };
vm.createContext(ctx);
for (const f of ['engine.js', 'hwatu.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { GAMES, RNG, hwNewDeck, hwScore, hwPiCount, hwDxm, hwAi, hwBonusCards };', ctx);
const { GAMES, RNG, hwNewDeck, hwScore, hwPiCount, hwBonusCards } = ctx.X;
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
    if (pr.race) { if (!pr.race.seats.length) { if (G.act(St, -1, { t: 'auto' }) === false) throw new Error('auto'); continue; } pr.seat = pr.race.seats[RNG.int(pr.race.seats.length)]; }
    let a = null;
    if (pr.seat === dxm) { const d = G.dxm(St, pr.seat, pr); if (d && d.rec) a = d.rec.pick ? { t: 'pick', id: d.rec.pick } : d.rec; }
    if (!a) a = G.ai(St, pr.seat, pr, lvs[pr.seat]);
    if (G.act(St, pr.seat, a, pr) === false) throw new Error('invalid ' + JSON.stringify(a) + ' phase ' + St.phase);
    if (check) { const tot = St.deck.length + St.floor.length + St.hands.reduce((x, h) => x + h.filter(c => !c.dummy).length, 0) + St.cap.reduce((x, c) => x + c.length, 0) + St.limbo.length + (St.sitCards || []).length + Object.values(St.bon || {}).reduce((x, l) => x + l.length, 0); const want = 48 + hwBonusCards(St.hands.length).length; if (tot !== want) throw new Error('card count ' + tot + ' / ' + want); }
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

/* 3-2. 고스톱 인원 2·4·5명 (광 팔기) */
for (const n of [2, 4, 5]) {
  let zero = true, bad = 0, nag = 0, sold = 0, N = 600, sunOut = 0, gw = 0;
  const lv = [2, 1, 1, 0, 0].slice(0, n);
  for (let i = 0; i < N; i++) {
    const { r, S: St } = play('gostop', lv);
    if (r.pts.reduce((a, b) => a + b, 0) !== 0) zero = false;
    if (r.nagari) nag++;
    const outs = St.out.filter(Boolean).length; if (outs !== Math.max(0, n - 3)) bad++;
    if (St.out[St.sun]) sunOut++;
    if (St.out.some((o, k) => o && St.sold[k])) sold++;
    if (n > 3 && St.out.some((o, k) => o && r.pts[k] !== St.sold[k] * 2)) gw++;
  }
  ok(zero, `gostop ${n}p zero-sum`); ok(!bad, `gostop ${n}p sitters = ${n - 3}`); ok(!sunOut, `gostop ${n}p 선은 안 쉼`); ok(!gw, `gostop ${n}p 광값 = 광 × 2명`);
  console.log(`gostop ${n}명: 나가리 ${(nag / N * 100).toFixed(1)}% · 광 판 판 ${(sold / N * 100).toFixed(0)}%`);
  ok(GAMES.gostop.setup(lv.map((l, k) => ({ name: 'p' + k, kind: 'ai', level: l })), {}).rule.target === (n === 2 ? 7 : 3), `gostop ${n}p target`);
}
/* 3-2b. 선 뽑기 · 동시 광 팔기에서 사람 뜻 우선 */
{ const G = GAMES.gostop; let good = 0, T = 200;
  for (let t = 0; t < T; t++) {
    const St = G.setup([0, 1, 2].map(k => ({ name: 'p' + k, kind: 'ai', level: 1 })), {});
    if (St.phase !== 'sunpick') continue;
    while (St.phase === 'sunpick') { const pr = G.next(St); G.act(St, pr.seat, G.ai(St, pr.seat, pr, 1)); }
    const P = St.spick, ms = [0, 1, 2].map(s => P.cards[P.by.indexOf(s)].m), best = P.day ? Math.max(...ms) : Math.min(...ms);
    if (St.phase === 'sunshow' && ms[St.sun] === best && G.next(St).auto) { G.act(St, -1, { t: 'auto' }); if (St.phase === 'play' || St.over) good++; }
  }
  ok(good === T, '선 뽑기: ' + (good) + '/' + T + ' (밤일낮장)');
  let honored = 0, N2 = 300;
  for (let t = 0; t < N2; t++) {
    const P5 = [0, 1, 2, 3, 4].map(k => ({ name: 'p' + k, kind: k ? 'ai' : 'local', level: 1 })), St = G.setup(P5, { sun: 1 + RNG.int(4) });
    const want = RNG.chance(.5);
    while (St.phase === 'sell') { const pr = G.next(St), s = pr.race.seats.includes(0) && RNG.chance(.5) ? 0 : pr.race.seats[RNG.int(pr.race.seats.length)]; G.act(St, s, s === 0 ? { t: 'sell', out: want } : G.ai(St, s, pr, 1)); }
    if (St.out[0] === want && St.out.filter(Boolean).length === 2 && !St.out[St.sun]) honored++;
  }
  ok(honored === N2, '5인 광 팔기: 사람이 고른 대로 ' + honored + '/' + N2);
}
/* 3-3. 폭탄 → 폭탄 카드 2장, 원할 때 쓰기 · 연출 이벤트 */
{ const G = GAMES.gostop; let done = 0, dummyUsed = 0, hws = 0;
  for (let t = 0; t < 400 && done < 20; t++) {
    const St = G.setup([0, 1, 2].map(k => ({ name: 'p' + k, kind: 'ai', level: 2 })), { sun: 0 }); if (St.over) continue;
    // 0번에게 폭탄 패를 만들어 줌: 바닥 첫 패와 같은 달 3장을 손에
    const f = St.floor[0], all = [...St.deck, ...St.hands[1], ...St.hands[2], ...St.hands[0]];
    const same = all.filter(c => c.m === f.m && c.id !== f.id); if (same.length !== 3) continue;
    const rest = all.filter(c => c.m !== f.m);
    St.hands[0] = [...same, ...rest.splice(0, 4)]; St.hands[1] = rest.splice(0, 7); St.hands[2] = rest.splice(0, 7); St.deck = rest; St.turn = 0; St.instant = null; St.over = false;
    const ev = G.act(St, 0, { t: 'play', id: same[0].id, bomb: true });
    if (ev === false) continue;
    done++;
    ok(St.hands[0].filter(c => c.dummy).length === 2 && St.hands[0].length === 6, 'bomb gives 2 dummy cards');
    if (ev.some(e => e.t === 'hws' && e.played.length === 3)) hws++;
    // 끝까지: 더미·손패 수가 맞아 멈추지 않아야
    let steps = 0;
    while (!St.over && steps++ < 200) { const pr = G.next(St); const a = G.ai(St, pr.seat, pr, 2); if (pr.seat === 0 && a.t === 'play' && St.hands[0].find(c => c.id === a.id && c.dummy)) dummyUsed++; if (G.act(St, pr.seat, a) === false) throw new Error('bad act'); }
    ok(St.over && St.hands.every(h => !h.length || St.winner >= 0), 'bomb game ends cleanly');
  }
  ok(done >= 10 && hws === done, 'bomb scenarios ' + done + ' hws ' + hws); ok(dummyUsed > 0, 'AI uses dummy cards ' + dummyUsed);
  // 사람이 원할 때 폭탄 카드 쓰기
}
/* 4. AI가 남의 손패·더미를 안 보는지: 그것만 바꿔도 결정이 같아야 함 */
{ const G = GAMES.matgo; let same = 0, T = 300; const f0 = RNG.float; RNG.float = () => .5;
  for (let t = 0; t < T; t++) {
    const St = G.setup([{ name: 'a', kind: 'ai' }, { name: 'b', kind: 'ai' }], { sun: t % 2 }); if (St.over) { same++; continue; }
    const pr = G.next(St), a1 = JSON.stringify(G.ai(St, pr.seat, pr, 2));
    const o = 1 - pr.seat, pool = RNG.shuffle([...St.deck, ...St.hands[o]]); St.hands[o] = pool.slice(0, St.hands[o].length); St.deck = pool.slice(St.hands[o].length);
    if (JSON.stringify(G.ai(St, pr.seat, pr, 2)) === a1) same++;
  }
  RNG.float = f0; ok(same === T, 'AI ignores hidden info ' + same + '/' + T);
  const St = GAMES.gostop.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'ai' }, { name: 'c', kind: 'ai' }], { sun: 0 });
  const v = GAMES.gostop.view(St, 0); ok(!('hands' in v) && !('deck' in v) && v.hand.length === St.hands[0].length, 'view hides others'); }

/* 5. 무작위: 첫 패 분포 (위치별 카이제곱) */
{ const N = 24000, c = Array.from({ length: 10 }, () => new Array(13).fill(0));
  for (let i = 0; i < N; i++) { const d = RNG.shuffle(hwNewDeck()); for (let j = 0; j < 10; j++) c[j][d[j].m]++; }
  let worst = 0; for (let j = 0; j < 10; j++) { const e = N / 12; let x = 0; for (let m = 1; m <= 12; m++) x += (c[j][m] - e) ** 2 / e; worst = Math.max(worst, x); }
  ok(worst < 32.9, 'shuffle chi-square (df 11, 0.1%) ' + worst.toFixed(1)); }

console.log(`\n화투 테스트: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
