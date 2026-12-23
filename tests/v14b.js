// v14.test.js가 불러 씀: 거짓말 주사위 · 섬 개척 검사
module.exports = ({ X, GAMES, RNG, ok, mk, play, avg, only }) => {
  if (GAMES.liar && (!only || only === 'liar')) {
    const G = GAMES.liar, { lrCount, lrValid, lrProb } = X;
    ok(lrCount([[4, 1, 2], [4, 4, 6]], 4) === 4, '1은 조커로 셈');
    ok(lrValid(null, 1, 2, 10) && !lrValid(null, 1, 1, 10) && !lrValid(null, 11, 2, 10), '첫 부르기');
    ok(lrValid({ c: 3, f: 4 }, 3, 5, 10) && lrValid({ c: 3, f: 4 }, 4, 2, 10) && !lrValid({ c: 3, f: 4 }, 3, 4, 10) && !lrValid({ c: 3, f: 4 }, 3, 3, 10) && !lrValid({ c: 3, f: 4 }, 2, 6, 10), '더 높게 부르기');
    { let s = 0; const N = 40000; for (let i = 0; i < N; i++) { let k = 0; for (let j = 0; j < 10; j++) { const v = RNG.int(6) + 1; if (v === 1 || v === 4) k++; } if (k >= 4) s++; } ok(Math.abs(s / N - lrProb(10, 4)) < .012, '확률 계산', [s / N, lrProb(10, 4)]); }
    const fix = (bid, dice, turn) => { const S = G.setup(mk(3, 1)); S.dice = dice; S.cnt = dice.map(d => d.length); S.bid = bid; S.turn = turn; S.phase = 'bid'; return S; };
    { const S = fix({ c: 4, f: 4, by: 0 }, [[4, 2], [1, 3], [5, 5]], 1); G.act(S, 1, { t: 'liar' }); ok(S.cnt.join() === '1,2,2' && S.rev.count === 2 && S.rev.good, '거짓말 잡힘 → 부른 사람 −1', S.cnt.join()); G.act(S, -1, { t: 'auto' }); ok(S.turn === 0 && S.phase === 'bid' && !S.bid && S.dice[0].length === 1, '잃은 사람부터 새 판'); }
    { const S = fix({ c: 2, f: 4, by: 0 }, [[4, 2], [1, 3], [5, 5]], 1); G.act(S, 1, { t: 'liar' }); ok(S.cnt.join() === '2,1,2' && !S.rev.good, '진짜 → 의심한 사람 −1'); }
    { const S = fix({ c: 2, f: 4, by: 0 }, [[4, 2], [1, 3], [5, 5]], 1); G.act(S, 1, { t: 'exact' }); ok(S.cnt.join() === '2,3,2' && S.rev.gain, '딱 맞아! → +1'); G.act(S, -1, { t: 'auto' }); ok(S.turn === 1, '딱 맞힌 사람부터'); }
    { const S = fix({ c: 3, f: 4, by: 0 }, [[4, 2], [1, 3], [5, 5]], 1); G.act(S, 1, { t: 'exact' }); ok(S.cnt.join() === '2,1,2', '딱 맞아 실패 → −1'); }
    { const S = fix({ c: 5, f: 4, by: 0 }, [[2], [1, 3], [5]], 1); G.act(S, 1, { t: 'liar' }); ok(S.cnt[0] === 0 && S.dead[0] === 0 && !S.over, '0개면 탈락'); G.act(S, -1, { t: 'auto' }); ok(S.turn === 1, '탈락한 사람 다음부터'); }
    { const S = G.setup([{ name: 'a', kind: 'local' }, { name: 'b', kind: 'ai' }, { name: 'c', kind: 'remote' }], { mode: 'online' }); const v = G.view(S, 0), t = JSON.stringify(v); ok(v.mine.length === 0 && S.dice[1].length === 5 && !('dice' in v), '남의 주사위는 화면 정보에 없음'); ok(G.next(S).race.seats.join() === '0,2', '온라인: 사람만 동시에 굴림');
      G.act(S, 2, { t: 'roll', vals: [6, 6, 6, 6, 6] }); ok(G.view(S, 0).mine.length === 0 && G.view(S, 2).mine.join('') === '66666' && !G.view(S, 0).roll, '남이 굴린 눈은 안 보임'); }
    for (const n of [2, 3, 4, 6]) { const st = [], rd = []; let lie = 0, cat = 0, ex = 0, exok = 0; for (let g = 0; g < 250; g++) { const r = play('liar', n, 2, {}, (S, G, pr, a) => { if (S.rev && a && a.t === 'liar') { cat++; if (S.rev.good) lie++; } if (S.rev && a && a.t === 'exact') { ex++; if (S.rev.good) exok++; } const s = S.cnt.reduce((x, y) => x + y, 0); if (s > n * 5 || S.cnt.some(c => c < 0 || c > 5)) ok(false, '주사위 수 이상', S.cnt.join()); }); st.push(r.steps); rd.push(r.S.round); ok(r.S.cnt.filter(x => x).length === 1, '한 명만 남음'); }
      console.log(`  거짓말 주사위 ${n}인: 판 ${avg(rd).toFixed(1)} · 행동 ${avg(st).toFixed(0)} · 의심 성공 ${Math.round(lie / cat * 100)}% · 딱 맞아 ${ex}번 중 ${Math.round(exok / ex * 100)}%`); }
    for (const [a, b] of [[1, 0], [2, 1], [3, 2]]) { let w = 0; const N = 600; for (let g = 0; g < N; g++) { const lv = g % 2 ? [a, b, b] : [b, b, a]; const r = play('liar', 3, lv).r; if (lv[r.places[0]] === a) w++; } console.log(`  거짓말 주사위 Lv${a} 하나 vs Lv${b} 둘: ${Math.round(w / N * 100)}% (기준 33%)`); ok(w / N > (a === 3 ? .28 : .33), `거짓말 주사위 AI ${a}단계 ≥ ${b}단계`, w / N); }
  }
  if (GAMES.isle && (!only || only === 'isle')) {
    const G = GAMES.isle, { IS_GEO, isVp, isLongest, isPlaces } = X;
    ok(IS_GEO.hex.length === 19 && IS_GEO.v.length === 54 && IS_GEO.e.length === 72 && IS_GEO.coast.length === 30, '섬 모양', [IS_GEO.v.length, IS_GEO.e.length, IS_GEO.coast.length]);
    ok(IS_GEO.coast.every((e, i) => { const n = IS_GEO.coast[(i + 1) % 30], A = IS_GEO.e[e], B = IS_GEO.e[n]; return [A.a, A.b].some(v => v === B.a || v === B.b); }), '바닷가 변이 이어진 순서');
    for (let g = 0; g < 60; g++) { const S = G.setup(mk(4, 1)); const hot = x => x === 6 || x === 8; if (!S.tiles.every((t, i) => IS_GEO.near[i].every(j => !(hot(t.num) && hot(S.tiles[j].num))))) { ok(false, '6·8이 붙음'); } if (new Set(S.ports.flatMap(p => p.v)).size !== 18) ok(false, '항구 꼭짓점 겹침'); }
    ok(true, '땅·항구 배치 60번');
    { // 가장 긴 길: 한 줄 + 남의 집이 끊음
      const S = G.setup(mk(3, 1)); const path = [IS_GEO.coast[0]]; for (let i = 1; i < 6; i++) path.push(IS_GEO.coast[i]); path.forEach(e => { S.road[e] = 0; }); ok(isLongest(S, 0) === 6, '길 6칸', isLongest(S, 0));
      const A = IS_GEO.e[path[2]], B = IS_GEO.e[path[3]], v = [A.a, A.b].find(x => x === B.a || x === B.b); S.house[v] = { s: 1, big: false }; ok(isLongest(S, 0) === 3, '남의 집이 길을 끊음', isLongest(S, 0)); S.house[v] = { s: 0 }; ok(isLongest(S, 0) === 6, '내 집은 안 끊음');
      const T = G.setup(mk(3, 1)); IS_GEO.hex[9].e.forEach(e => { T.road[e] = 0; }); ok(isLongest(T, 0) === 6, '고리 6칸', isLongest(T, 0)); }
    const total = S => { const c = S.bank.slice(); S.res.forEach(r => r.forEach((k, i) => { c[i] += k; })); return c; };
    for (const n of [3, 4]) for (const goal of [10, 8]) {
      const tn = [], st = [], vps = [], first = []; let tr = 0, cap = 0, t0 = Date.now(), bigs = 0, lens = 0, arm = 0, N = goal === 10 ? 60 : 30, sev = 0;
      for (let g = 0; g < N; g++) {
        const r = play('isle', n, 2, { isGoal: goal }, (S, G, pr, a) => {
          if (total(S).some(x => x !== 19)) ok(false, '재료 총량이 달라짐', total(S).join() + ' ' + JSON.stringify(a)); if (S.res.some(h => h.some(x => x < 0)) || S.bank.some(x => x < 0)) ok(false, '음수 재료 ' + JSON.stringify(a));
          if (a && a.t === 'yes') tr++; for (let s = 0; s < n; s++) { const h = Object.values(S.house).filter(x => x.s === s); if (S.left[s].house + h.filter(x => !x.big).length !== 5 || S.left[s].big + h.filter(x => x.big).length !== 4 || S.left[s].road + Object.values(S.road).filter(x => x === s).length !== 15) ok(false, '말 개수 안 맞음 ' + JSON.stringify(a)); }
        });
        const S = r.S; tn.push(S.tn); st.push(r.steps); vps.push(r.r.scores[S.winner]); first.push(S.winner === S.first ? 1 : 0); if (S.tn > 400) cap++; if (S.longest >= 0) lens++; if (S.army >= 0) arm++; bigs += Object.values(S.house).filter(x => x.big).length;
        ok(S.tn > 400 || r.r.scores[S.winner] >= goal, '이긴 사람은 목표 점수 이상', r.r.scores.join());
        for (const v in S.house) if (IS_GEO.v[v].n.some(j => S.house[j])) { ok(false, '집이 붙어 있음'); break; }
      }
      ok(cap === 0, `도깨비 섬 ${n}인 ${goal}점: 끝까지 끝남`, cap); console.log(`  도깨비 섬 ${n}인 ${goal}점: 차례 ${avg(tn).toFixed(0)}(한 사람 ${(avg(tn) / n).toFixed(0)}번) · 행동 ${avg(st).toFixed(0)} · 교환 ${(tr / N).toFixed(1)} · 기와집 ${(bigs / N).toFixed(1)} · 긴 길 ${Math.round(lens / N * 100)}% 사냥꾼 ${Math.round(arm / N * 100)}% · 첫 사람 승 ${Math.round(avg(first) * 100)}% · 판당 ${((Date.now() - t0) / N).toFixed(0)}ms`);
    }
    for (const [a, b] of [[1, 0], [2, 1]]) { let w = 0; const N = 180; for (let g = 0; g < N; g++) { const lv = [b, b, b]; lv[g % 3] = a; const r = play('isle', 3, lv, { isGoal: 10 }).r; if (lv[r.places[0]] === a) w++; } console.log(`  도깨비 섬 Lv${a} 하나 vs Lv${b} 둘: ${Math.round(w / N * 100)}% (기준 33%)`); ok(w / N > .36, `도깨비 섬 AI ${a}단계 ≥ ${b}단계`, w / N); }
    { const S = G.setup(mk(3, 1)); S.phase = 'main'; S.turn = 0; S.setq = []; S.res[1] = [2, 0, 1, 0, 0]; S.dev[1] = [{ k: 'gem', tn: 0 }]; const v = JSON.stringify(G.view(S, 0)); ok(!v.includes('gem') && G.view(S, 0).cnt[1] === 3 && G.view(S, 0).vp[1] === 0 && G.view(S, 1).vp[1] === 1, '남의 재료 종류·카드는 화면 정보에 없음'); }
  }
};
