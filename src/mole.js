'use strict';
/* =========================================================
   훼방꾼 두더지 (3~10인): 땅굴을 이어 황금 고구마를 찾는 일꾼 vs 몰래 방해하는 훼방꾼
   - 규칙(인원별 역할·손패, 길 40장+행동 27장, 금 28장, 배치·점수)은 카드 게임 '사보타지' 공식 규칙서(AMIGO)를 그대로 따름.
     사용자가 "규칙은 건들지 마"라고 정했으니 장수·점수·인원을 바꾸지 말 것
   - 이름·캐릭터·그림·글은 이 앱에서 새로 만든 것
   ========================================================= */
const ML_GW = 23, ML_GH = 19, ML_OX = 7, ML_OY = 7, ML_N = ML_GW * ML_GH; // 기본 9×5 바깥으로도 뻗을 수 있게 넉넉한 판
const mlAt = (x, y) => (y + ML_OY) * ML_GW + x + ML_OX, mlX = i => i % ML_GW - ML_OX, mlY = i => (i / ML_GW | 0) - ML_OY;
const ML_ST = mlAt(0, 2), ML_MD = [mlAt(8, 0), mlAt(8, 2), mlAt(8, 4)]; // 두더지 집 · 고구마 싹 3곳 (사이 7칸, 싹끼리 1칸)
const ML_ROLES = { 3: [1, 3], 4: [1, 4], 5: [2, 4], 6: [2, 5], 7: [3, 5], 8: [3, 6], 9: [3, 7], 10: [4, 7] }; // [훼방꾼, 일꾼] 쪽지: 인원보다 한 장 많음 → 한 장은 남김
const mlHandN = n => n <= 5 ? 6 : n <= 7 ? 5 : 4;
/** 이웃 칸 [칸, 나가는 쪽, 들어오는 쪽] — 쪽: 위1 오른2 아래4 왼8 */
const ML_NB = Array.from({ length: ML_N }, (_, i) => { const x = i % ML_GW, y = i / ML_GW | 0, r = []; if (y > 0) r.push([i - ML_GW, 1, 4]); if (x < ML_GW - 1) r.push([i + 1, 2, 8]); if (y < ML_GH - 1) r.push([i + ML_GW, 4, 1]); if (x > 0) r.push([i - 1, 8, 2]); return r; });
/** 타일을 반 바퀴 돌리기 (위↔아래, 왼↔오른) */
const mlRot = m => ((m & 3) << 2) | (m >> 2);
const mlShut = c => c.md != null && !c.o;
/** 집에서 이어진 땅굴: seen = 이어진 칸, front = 새로 팔 수 있는 칸(어느 쪽이 뚫려 있어야 하는지) */
function mlNet(C) {
  const seen = new Uint8Array(ML_N), front = new Uint8Array(ML_N), q = [ML_ST]; seen[ML_ST] = 1;
  while (q.length) {
    const i = q.pop(), c = C[i]; if (c.b) continue;
    for (const [j, o, n] of ML_NB[i]) { if (!(c.m & o)) continue; const d = C[j]; if (!d || mlShut(d)) { front[j] |= n; continue; } if (!(d.m & n) || seen[j]) continue; seen[j] = 1; q.push(j); }
  }
  return { seen, front };
}
/** 옆 타일과 길은 길끼리, 흙은 흙끼리 맞는지 (안 열린 싹은 상관없음) */
function mlFit(C, i, m) { for (const [j, o, n] of ML_NB[i]) { const d = C[j]; if (!d || mlShut(d)) continue; if (!!(m & o) !== !!(d.m & n)) return false; } return true; }
const mlCan = (C, net, i, m) => !C[i] && (net.front[i] & m) !== 0 && mlFit(C, i, m);
/** 집에서 싹까지 앞으로 몇 칸을 더 파야 하는지 (세 곳) */
function mlDist(C) {
  const dist = new Int16Array(ML_N).fill(99), done = new Uint8Array(ML_N); let cur = [ML_ST], d = 0; dist[ML_ST] = 0;
  while (cur.length && d < 24) {
    const nx = [];
    while (cur.length) {
      const i = cur.pop(); if (done[i] || dist[i] !== d) continue; done[i] = 1; const c = C[i]; if (c && c.b) continue;
      for (const [j, o, n] of ML_NB[i]) {
        if (c && !(c.m & o)) continue; const e = C[j];
        if (e) { if (e.b || (!mlShut(e) && !(e.m & n))) continue; if (d < dist[j]) { dist[j] = d; cur.push(j); } }
        else if (d + 1 < dist[j]) { dist[j] = d + 1; nx.push(j); }
      }
    }
    if (ML_MD.every(i => done[i])) break; d++; cur = nx;
  }
  return ML_MD.map(i => dist[i]);
}
/** 집에서 목표 칸까지 이어진 가장 짧은 길(놓인 타일들) */
function mlPath(C, goal) {
  const from = new Int16Array(ML_N).fill(-1), q = [ML_ST]; from[ML_ST] = ML_ST;
  for (let k = 0; k < q.length; k++) { const i = q[k], c = C[i]; if (i === goal) break; if (c.b) continue; for (const [j, o, n] of ML_NB[i]) { const e = C[j]; if (!(c.m & o) || !e || mlShut(e) || !(e.m & n) || from[j] >= 0) continue; from[j] = i; q.push(j); } }
  if (from[goal] < 0) return []; const r = []; for (let i = goal; i !== ML_ST; i = from[i]) r.unshift(i); return r;
}
/** 길 카드 40장 [뚫린 쪽, 막힘, 장수] · 행동 카드 27장 (훼방 9, 치료 6, 겸용 치료 3, 무너짐 3, 킁킁 6) */
const ML_TILES = [[15, 0, 5], [14, 0, 5], [7, 0, 5], [10, 0, 3], [5, 0, 4], [12, 0, 5], [6, 0, 4], [2, 1, 1], [4, 1, 1], [10, 1, 1], [5, 1, 1], [12, 1, 1], [6, 1, 1], [14, 1, 1], [7, 1, 1], [15, 1, 1]];
function mlDeck() {
  const out = [], put = (c, k) => { for (let j = 0; j < k; j++) out.push(c); }; for (const [m, b, k] of ML_TILES) put({ k: 't', m, b }, k);
  for (let a = 0; a < 3; a++) { put({ k: 'h', a }, 3); put({ k: 'c', as: [a] }, 2); } for (const as of [[0, 1], [0, 2], [1, 2]]) put({ k: 'c', as }, 1); put({ k: 'x' }, 3); put({ k: 'p' }, 6);
  return RNG.shuffle(out).map(c => ({ id: cardId(), ...c }));
}
/** 금 카드 28장: 1짜리 16 · 2짜리 8 · 3짜리 4 */
const mlGoldPile = () => RNG.shuffle([...Array(16).fill(1), ...Array(8).fill(2), ...Array(4).fill(3)]);
const ML_AIL = [{ n: '졸음', e: '1f4a4', c: '커피', ce: '2615', v: '졸려서' }, { n: '배탈', e: '1f922', c: '약', ce: '1f48a', v: '배가 아파서' }, { n: '꽈당', e: '1f915', c: '반창고', ce: '1fa79', v: '다쳐서' }];
/** 카드 이름 */
const mlName = c => c.k === 't' ? (c.b ? '막힌 길' : '길') : c.k === 'h' ? ML_AIL[c.a].n : c.k === 'c' ? c.as.map(a => ML_AIL[a].c).join('·') : { x: '무너짐', p: '킁킁' }[c.k];
const ML_POS = ['위쪽', '가운데', '아래쪽'];

const MOLE = {
  id: 'mole', name: '훼방꾼 두더지', icon: 'x-mole', color: 'orange', minP: 3, maxP: 10, defN: 5, hidden: true, ready: true,
  tag: '3~10인 · 숨은 훼방꾼 찾기', goal: '일꾼은 황금 고구마까지 길을 잇고, 훼방꾼은 몰래 막기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, S = { n, rounds: o.mlR === 1 ? 1 : 3, round: 0, names: P.map(p => p.name), human: P.map(p => p.kind !== 'ai'), hot: o.mode === 'hot' || P.filter(p => p.kind === 'local').length > 1, online: o.mode === 'online', nS: ML_ROLES[n][0], lv: [...P.map(p => p.kind === 'ai' ? p.level ?? 1 : 2), 2], score: new Array(n).fill(0), gc: new Array(n).fill(0), pile: mlGoldPile(), hist: [], turn: RNG.int(n), lastBy: -1, over: false };
    this.deal(S); return S;
  },
  /** 새 판: 역할 쪽지·싹·카드를 새로 섞음. 다음 판은 마지막 카드를 쓴 사람의 왼쪽(다음 차례)부터 */
  deal(S) {
    const n = S.n, [a, b] = ML_ROLES[n]; S.round++; S.phase = 'role'; if (S.lastBy >= 0) S.turn = (S.lastBy + 1) % n;
    S.role = RNG.shuffle([...Array(a).fill(1), ...Array(b).fill(0)]).slice(0, n); S.seen = S.human.map(h => !h); if (S.seen.every(Boolean)) S.phase = 'play';
    const C = S.cell = new Array(ML_N).fill(null); C[ML_ST] = { m: 15, st: 1 }; S.goal = RNG.shuffle(['g', '7', 'r']); S.gold = S.goal.indexOf('g'); ML_MD.forEach((i, k) => { C[i] = { m: 0, md: k, o: 0 }; });
    S.deck = mlDeck(); S.total = S.deck.length; S.hands = Array.from({ length: n }, () => S.deck.splice(0, mlHandN(n)));
    S.ail = Array.from({ length: n }, () => [0, 0, 0]); S.claims = []; S.know = Array.from({ length: n + 1 }, () => ({})); // n번 줄 = 공개된 것만 아는 구경꾼
    S.marks = Array.from({ length: n }, () => new Array(n).fill(0)); S.ev = Array.from({ length: n + 1 }, () => new Array(n).fill(0)); S.stat = Array.from({ length: n }, () => ({ dig: 0, bad: 0, harm: 0, cure: 0, drop: 0, fall: 0 }));
    S.log = []; S.last = null; S.peek = null; S.end = null; S.seq = 0; S.msg = `${S.round}번째 판`;
  },
  next(S) {
    if (S.over) return null;
    if (S.phase === 'role') { const w = S.seen.map((r, s) => r ? -1 : s).filter(s => s >= 0); return S.hot || w.length === 1 ? { seat: w[0], type: 'role', quiet: true } : { seat: null, type: 'role', race: { seats: w }, quiet: true, auto: S.online ? 45000 : null }; }
    if (S.phase === 'end') return { seat: null, type: 'end', race: { seats: S.online ? [] : S.human.map((h, s) => h ? s : -1).filter(s => s >= 0) }, quiet: true, auto: (S.online ? 13000 : S.human.some(Boolean) ? 120000 : 2500) / speedF() * (TURBO ? .02 : 1) };
    if (S.phase === 'claim') return { seat: S.turn, type: 'claim', opts: { m: S.peek }, quiet: true };
    return { seat: S.turn, type: 'play', quiet: !!S.hush };
  },
  aiDelay(S, s, pr) { if (pr.type === 'end' || pr.type === 'role') return null; return TURBO ? 12 : pr.type === 'claim' ? 900 : (1050 + RNG.float() * 900) * (S.human.some(Boolean) ? 1 : .4); },
  act(S, seat, a) {
    if (S.over || !a) return false; const N = S.names, ev = []; if (a.t === 'mark') { const r = this.side(S, seat, a); if (r) S.hush = true; return r; } S.hush = false;
    if (S.phase === 'role') {
      if (a.t === 'auto') S.seen.fill(true); else { if (a.t !== 'ok' || !(seat >= 0) || S.seen[seat]) return false; S.seen[seat] = true; }
      if (S.seen.every(Boolean)) { S.phase = 'play'; S.msg = `${N[S.turn]}부터 시작해요`; ev.push({ t: 'banner', x: `${S.round}번째 판 시작!` }); }
      return ev;
    }
    if (S.phase === 'end') { if (a.t !== 'auto' && a.t !== 'next') return false; if (S.round >= S.rounds) { S.over = true; return ev; } this.deal(S); return [{ t: 'sfx', n: 'shuffle' }]; }
    if (seat !== S.turn) return false;
    if (S.phase === 'claim') { // 본 뒤의 말은 규칙이 아니라 수다: 참말·거짓말·침묵 모두 자유
      if (a.t !== 'claim' || ![1, 0, -1].includes(a.v)) return false; const m = S.peek; S.claims.push({ s: seat, m, v: a.v }); S.peek = null; S.phase = 'play';
      if (a.v >= 0) ev.push({ t: 'say', s: seat, x: a.v ? '여기 있어요!' : '여긴 없어요' }); mlLog(S, seat, `${ML_POS[m]} 싹을 엿보고 ${a.v === 1 ? '"있어요"' : a.v === 0 ? '"없어요"' : '아무 말도 안 했어요'}`);
      mlJudge(S, seat, { k: 'claim', m, v: a.v }); mlChat(S, ev, seat); this.endTurn(S, ev); return ev;
    }
    const H = S.hands[seat], c = H.find(q => q.id === a.c), use = () => { H.splice(H.indexOf(c), 1); S.lastBy = seat; }; if (!c) return false;
    if (a.t === 'drop') { use(); S.stat[seat].drop++; mlLog(S, seat, '카드 1장을 버렸어요'); ev.push({ t: 'sfx', n: 'flip' }); S.last = { k: 'drop', s: seat, id: ++S.seq }; mlJudge(S, seat, { k: 'drop' }); mlChat(S, ev, seat, 'drop'); this.endTurn(S, ev); return ev; }
    if (a.t === 'dig') {
      if (c.k !== 't' || S.ail[seat].some(Boolean)) return false; const i = a.i | 0, m = a.f ? mlRot(c.m) : c.m, net = mlNet(S.cell); if (i < 0 || i >= ML_N || !mlCan(S.cell, net, i, m)) return false;
      const D0 = mlDist(S.cell); use(); S.cell[i] = { m, b: c.b, by: seat, id: c.id }; S.stat[seat].dig++; if (c.b) S.stat[seat].bad++; S.last = { k: 'dig', s: seat, i, id: ++S.seq };
      mlLog(S, seat, c.b ? '막힌 길을 놓았어요' : '길을 놓았어요'); ev.push({ t: 'sfx', n: c.b ? 'keep' : 'card' }); mlJudge(S, seat, { k: 'dig', D0, D1: mlDist(S.cell), b: c.b });
      if (this.reveal(S, seat, ev)) return ev; mlChat(S, ev, seat, 'dig'); this.endTurn(S, ev); return ev;
    }
    if (a.t === 'harm') {
      const t = a.s | 0; if (c.k !== 'h' || t === seat || t < 0 || t >= S.n || S.ail[t][c.a]) return false; use(); S.ail[t][c.a] = 1; S.stat[seat].harm++; S.last = { k: 'harm', s: seat, to: t, a: c.a, id: ++S.seq };
      mlLog(S, seat, `${N[t]}에게 ${ML_AIL[c.a].n}`); ev.push({ t: 'float', s: t, x: ML_AIL[c.a].n + '!', c: 'bad' }, { t: 'sfx', n: 'bad' }); mlJudge(S, seat, { k: 'harm', t }); mlChat(S, ev, seat, 'harm', t); this.endTurn(S, ev); return ev;
    }
    if (a.t === 'cure') {
      const t = a.s | 0, w = a.a | 0; if (c.k !== 'c' || !c.as.includes(w) || t < 0 || t >= S.n || !S.ail[t][w]) return false; use(); S.ail[t][w] = 0; S.stat[seat].cure++; S.last = { k: 'cure', s: seat, to: t, id: ++S.seq };
      mlLog(S, seat, t === seat ? `${josa(ML_AIL[w].n, '이')} 나았어요` : `${N[t]}의 ${josa(ML_AIL[w].n, '을')} 고쳐 줬어요`); ev.push({ t: 'float', s: t, x: '나았어요!', c: 'good' }, { t: 'sfx', n: 'good' }); if (t !== seat) mlJudge(S, seat, { k: 'cure', t }); mlChat(S, ev, seat, 'cure', t); this.endTurn(S, ev); return ev;
    }
    if (a.t === 'fall') {
      const i = a.i | 0, e = S.cell[i]; if (c.k !== 'x' || !e || e.by == null) return false; const D0 = mlDist(S.cell); use(); S.cell[i] = null; S.stat[seat].fall++; S.last = { k: 'fall', s: seat, i, id: ++S.seq };
      mlLog(S, seat, e.b ? '막힌 길을 무너뜨렸어요' : '길을 무너뜨렸어요'); ev.push({ t: 'sfx', n: 'lose' }); mlJudge(S, seat, { k: 'fall', D0, D1: mlDist(S.cell) }); mlChat(S, ev, seat, 'fall', e.b); this.endTurn(S, ev); return ev;
    }
    if (a.t === 'sniff') { const m = a.m | 0; if (c.k !== 'p' || m < 0 || m > 2 || S.cell[ML_MD[m]].o) return false; use(); S.know[seat][m] = m === S.gold; S.peek = m; S.phase = 'claim'; S.last = { k: 'sniff', s: seat, m, id: ++S.seq }; ev.push({ t: 'sfx', n: 'flip' }); return ev; }
    return false;
  },
  /** 차례와 상관없이: 수상해요 / 믿어요 표시 (수다) */
  side(S, seat, a) {
    if (!a || a.t !== 'mark' || S.phase === 'end' || S.phase === 'role' || S.over) return false; const t = a.s | 0; if (t === seat || t < 0 || t >= S.n || ![1, 0, -1].includes(a.v)) return false;
    if (S.marks[seat][t] === a.v) return false; S.marks[seat][t] = a.v; const ev = []; if (a.v) { ev.push({ t: 'say', s: seat, x: a.v > 0 ? `${S.names[t]}, 수상해요!` : `${S.names[t]}, 믿어요` }); mlLog(S, seat, `${josa(S.names[t], '을')} ${a.v > 0 ? '의심해요' : '믿어요'}`); }
    return ev;
  },
  /** 이어진 싹을 열어 봄. 황금 고구마면 판 끝, 감자면 길이 맞게 돌려 놓고 계속 (안 맞는 쪽이 있어도 싹만은 괜찮음) */
  reveal(S, seat, ev) {
    for (;;) {
      const net = mlNet(S.cell), k = [0, 1, 2].find(m => !S.cell[ML_MD[m]].o && net.front[ML_MD[m]]); if (k == null) return false; const i = ML_MD[k], base = { g: 15, 7: 12, r: 6 }[S.goal[k]];
      const fit = m => [1, 2, 4, 8].filter(b => m & net.front[i] & b).length * 10 + ML_NB[i].reduce((a, [j, o, n]) => { const d = S.cell[j]; return a + (d && !mlShut(d) ? (!!(m & o) === !!(d.m & n) ? 1 : -1) : 0); }, 0); const r = mlRot(base); S.cell[i] = { md: k, o: 1, m: fit(r) > fit(base) ? r : base };
      if (k === S.gold) { this.finish(S, 'w', seat); ev.push({ t: 'fx', k: 'gwang', x: '황금 고구마!', e: '1f360' }, { t: 'sfx', n: 'win' }); return true; }
      mlLog(S, seat, '싹을 팠더니 그냥 감자였어요'); ev.push({ t: 'banner', x: '그냥 감자였어요!' }, { t: 'sfx', n: 'bad' }); mlJudge(S, seat, { k: 'open', m: k }); if (!TURBO) S._pause = 700;
    }
  },
  /** 차례 넘기기: 더미가 있으면 1장 뽑음. 모두 카드를 다 쓰면 훼방꾼 승리 (길 카드가 한 장도 안 남으면 결과가 같으니 바로 끝냄) */
  endTurn(S, ev) {
    if (S.deck.length) S.hands[S.turn].push(S.deck.pop()); const any = S.hands.some(h => h.length), dig = S.deck.some(c => c.k === 't') || S.hands.some(h => h.some(c => c.k === 't'));
    if (!any || !dig) { this.finish(S, 's', -1); ev.push({ t: 'banner', x: any ? '길 카드가 다 떨어졌어요!' : '카드가 다 떨어졌어요!', c: '' }, { t: 'sfx', n: 'lose' }); return; }
    do { S.turn = (S.turn + 1) % S.n; } while (!S.hands[S.turn].length);
  },
  /** 금 나누기. 일꾼 승리: 일꾼 수만큼 금 카드를 뽑아 찾은 사람부터 시계 반대 방향으로 한 장씩 고름(늘 큰 것부터) / 훼방꾼 승리: 혼자 4, 2~3명 3씩, 4명 2씩 */
  finish(S, win, finder) {
    const n = S.n, pts = new Array(n).fill(0), got = new Array(n).fill(0), sab = S.role.filter(r => r).length, path = win === 'w' ? mlPath(S.cell, ML_MD[S.gold]) : [];
    if (win === 'w') { const ord = []; for (let k = 0; k < n; k++) { const s = (finder - k + n * 2) % n; if (!S.role[s]) ord.push(s); } const g = S.pile.splice(0, ord.length).sort((a, b) => b - a); ord.forEach((s, k) => { if (g[k]) { pts[s] = g[k]; got[s] = 1; } }); }
    else if (sab) { const v = sab === 1 ? 4 : sab <= 3 ? 3 : 2; for (let s = 0; s < n; s++) if (S.role[s]) { let left = v; while (left > 0) { let i = -1; for (let q = left; q > 0 && i < 0; q--) i = S.pile.indexOf(q); if (i < 0) break; left -= S.pile[i]; S.pile.splice(i, 1); got[s]++; } pts[s] = v; } }
    pts.forEach((p, s) => { S.score[s] += p; S.gc[s] += got[s]; }); S.end = { win, finder, path, pts, got, role: S.role.slice(), gold: S.gold, sab }; S.hist.push({ win, pts, role: S.role.slice() }); S.phase = 'end'; S.msg = win === 'w' ? '일꾼 두더지 승리!' : sab ? '훼방꾼 두더지 승리!' : '훼방꾼이 없었는데도 못 찾았어요!';
    if (!TURBO) S._pause = win === 'w' ? 2300 : 1200;
  },
  ai(S, seat, pr, lv) { return mlAi(S, seat, pr, lv); },
  view(S, seat) {
    const me = seat >= 0 && seat < S.n, fin = S.phase === 'end' || S.over, E = S.end;
    return {
      n: S.n, round: S.round, rounds: S.rounds, phase: S.phase, turn: S.turn, nS: S.nS, over: S.over, msg: S.msg,
      cell: S.cell.map(c => c && c.md != null ? { ...c, g: fin || c.o ? (c.md === S.gold ? 1 : 0) : me && c.md in S.know[seat] ? (S.know[seat][c.md] ? 1 : 0) : null } : c),
      deck: S.deck.length, hand: me ? S.hands[seat].slice() : [], hn: S.hands.map(h => h.length), hmax: mlHandN(S.n), role: me ? S.role[seat] : null, seenRole: me ? S.seen[seat] : true,
      ail: S.ail.map(a => a.slice()), claims: S.claims.map(c => ({ ...c })), marks: S.marks.map(m => m.slice()), stat: S.stat.map(x => ({ ...x })),
      peek: S.phase === 'claim' && seat === S.turn ? { m: S.peek, g: S.peek === S.gold } : null, peeking: S.phase === 'claim' ? S.peek : null,
      score: S.score.map((x, s) => s === seat || S.over ? x : null), gc: S.gc.slice(), log: S.log.slice(-40), last: S.last, // 남이 받은 금은 끝까지 비밀 (장수만 보임)
      end: fin && E ? { ...E, pts: E.pts.map((p, s) => s === seat || S.over || E.win === 's' || E.role[s] ? p : null) } : null,
    };
  },
  dxm(S, me, pr) {
    if (S.phase !== 'play' && S.phase !== 'claim') return null; const r = { role: S.role.slice(), gold: S.gold, rec: null };
    if (pr && pr.seat === me && pr.type === 'play') r.rec = mlAi(S, me, pr, 3, { gold: S.gold, role: S.role });
    return r;
  },
  result(S) {
    const o = [...Array(S.n).keys()].sort((a, b) => S.score[b] - S.score[a]);
    return { places: o, draw: S.score[o[0]] === S.score[o[1]], scores: S.score.slice(), fmt: S.score.map(x => `금 ${x}`) };
  },
};
function mlLog(S, s, x) { S.log.push({ s, x, k: ++S.seq }); S.msg = `${josa(S.names[s], '이')} ${x}`; }

/* ---------- 짐작: 공개된 행동(과 자기가 본 것)만으로 누가 훼방꾼인지, 고구마가 어디인지 ---------- */
const mlSig = x => 1 / (1 + Math.exp(-x)), ML_TRUST = [.25, .36, .5, .68]; // AI 단계마다 단서를 얼마나 믿는지
/** v가 보기에 다른 두더지가 훼방꾼일 가능성. 남은 쪽지 한 장도 셈에 넣음. v = n이면 공개된 것만 아는 구경꾼 */
function mlSus(S, v, noMark) {
  const n = S.n, p = new Array(n).fill(0), un = []; for (let t = 0; t < n; t++) if (t !== v) un.push(t); if (v < n) p[v] = S.role[v];
  const T = clamp((S.nS - (v < n ? S.role[v] : 0)) * un.length / (un.length + 1), .02, un.length - .02), k0 = ML_TRUST[S.lv[v]], solve = L => { let lo = -9, hi = 9; for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (L.reduce((a, x) => a + mlSig(x + mid), 0) > T) hi = mid; else lo = mid; } return L.map(x => mlSig(x + (lo + hi) / 2)); };
  let q = solve(un.map(t => S.ev[v][t] * k0));
  if (!noMark) { const P0 = new Array(n).fill(0); un.forEach((t, i) => { P0[t] = q[i]; }); q = solve(un.map(t => { let e = S.ev[v][t] * k0; for (let u = 0; u < n; u++) if (u !== v && u !== t && S.marks[u][t]) e += S.marks[u][t] * .75 * (1 - 2.2 * P0[u]); return e; })); }
  un.forEach((t, i) => { p[t] = q[i]; }); return p;
}
/** v가 보기에 황금 고구마가 있을 자리 (세 싹의 가능성) */
function mlGuess(S, v, p) {
  const w = ML_MD.map(i => S.cell[i].o ? 0 : 1), K = S.know[v];
  for (const c of S.claims) { if (c.s === v || !w[c.m]) continue; const q = 1 - p[c.s]; if (c.v === 1) w[c.m] *= 1 + 8 * q * q; else if (c.v === 0) w[c.m] *= 1 - .9 * q; }
  for (const m in K) if (w[m]) w[m] = K[m] ? 1e7 : 0;
  const s = w[0] + w[1] + w[2]; return s ? w.map(x => x / s) : ML_MD.map(i => S.cell[i].o ? 0 : 1 / 3);
}
const mlE = (D, w) => w.reduce((a, x, m) => a + (x ? x * Math.min(D[m], 15) : 0), 0);
/** 모두가 방금 행동을 보고 마음속 의심을 고침 */
function mlJudge(S, t, x) {
  for (let v = 0; v <= S.n; v++) {
    if (v === t && x.k !== 'open') continue; const p = mlSus(S, v), w = mlGuess(S, v, p), bad = v < S.n && S.role[v]; let e = 0;
    if (x.k === 'dig') { const d = mlE(x.D0, w) - mlE(x.D1, w); e = d >= .85 ? -.6 : d > .25 ? -.3 : d > -.2 ? (x.b ? .55 : .25) : Math.min(2.4, .9 + -d * .5); }
    else if (x.k === 'fall') { const d = mlE(x.D0, w) - mlE(x.D1, w); e = d >= .5 ? -.9 : d < -.25 ? Math.min(2.8, 1.5 - d * .4) : .45; }
    else if (x.k === 'harm') e = x.t === v ? (bad ? -1 : 1.5) : (.42 - p[x.t]) * 3;
    else if (x.k === 'cure') e = x.t === v ? (bad ? .5 : -.7) : (p[x.t] - .35) * 1.6;
    else if (x.k === 'drop') e = S.ail[t].some(Boolean) ? .03 : .16;
    else if (x.k === 'claim') {
      if (x.v < 0) e = .2; else {
        if (x.m in S.know[v]) e = !!x.v === S.know[v][x.m] ? -1 : 3.2; else if (x.v && Object.values(S.know[v]).some(Boolean)) e = 3.2; // 내가 직접 본 것과 다르면 거짓말
        for (const c of S.claims) if (c.s !== t && c.s !== v && c.v >= 0 && ((c.m === x.m && c.v !== x.v) || (c.m !== x.m && c.v === 1 && x.v === 1))) { e += .55; S.ev[v][c.s] += .45; } // 두 말이 어긋남
      }
    } else if (x.k === 'open') { for (const c of S.claims) if (c.m === x.m && c.s !== v) S.ev[v][c.s] += c.v === 1 ? 2.6 : c.v === 0 ? -.8 : .3; continue; }
    S.ev[v][t] = Math.max(-5, Math.min(6, S.ev[v][t] + e));
  }
}
const ML_SAY = {
  dig: ['영차, 영차!', '길 이었어요!', '이쪽이에요!', '착착 되고 있어요'], idle: ['음… 맞는 게 이것뿐이라…', '돌아가는 길도 필요해요', '나중에 쓸모 있을 거예요'], drop: ['맞는 카드가 없네요…', '패가 꼬였어요', '다음엔 꼭!', '이건 필요 없어요'],
  harm: ['수상해서 막았어요!', '잠깐 쉬고 있어요', '딱 걸렸어요!'], cure: ['힘내요!', '얼른 파러 가요', '이제 괜찮죠?'], thank: ['고마워요!', '살았다!'], fallGood: ['막힌 길은 치워야죠', '다시 뚫어 봐요'], fallBad: ['앗, 손이 미끄러졌어요', '여긴 아닌 것 같아서요', '이 길은 위험해 보였어요'],
  doubt: ['방금 그거 뭐예요?', '어? 왜 거기를…', '수상한데…', '흠… 지켜볼게요'], hit: ['저 일꾼이라고요!', '왜 저를?!', '억울해요!'],
};
/** AI끼리 한마디씩: 의심이 커지면 표시도 함 */
function mlChat(S, ev, t, k, to) {
  const ai = s => !S.human[s], L = S.last; let spoke = false; const say = (s, x) => { ev.push({ t: 'say', s, x }); spoke = true; };
  if (ai(t)) {
    if (k === 'drop' && RNG.chance(.4)) say(t, RNG.pick(ML_SAY.drop)); else if (k === 'dig' && RNG.chance(.3)) say(t, RNG.pick(S.cell[L.i] && S.cell[L.i].b ? ML_SAY.idle : ML_SAY.dig)); else if (k === 'harm' && RNG.chance(.6)) say(t, RNG.pick(ML_SAY.harm)); else if (k === 'cure' && to !== t && RNG.chance(.6)) say(t, RNG.pick(ML_SAY.cure)); else if (k === 'fall' && RNG.chance(.7)) say(t, RNG.pick(to ? ML_SAY.fallGood : ML_SAY.fallBad)); // 말로 역할이 새지 않게, 무엇을 무너뜨렸는지로만 정함
  }
  if (k === 'harm' && ai(to) && RNG.chance(.5)) say(to, RNG.pick(ML_SAY.hit)); if (k === 'cure' && to !== t && ai(to) && RNG.chance(.6)) say(to, RNG.pick(ML_SAY.thank));
  // 표시: 일꾼은 정말 의심하는 두더지를, 훼방꾼은 (일꾼인 척) 모두가 수상해하는 두더지를 가리킴
  for (let v = 0; v < S.n; v++) {
    if (!ai(v)) continue; const p = mlSus(S, S.role[v] ? S.n : v, true);
    for (let u = 0; u < S.n; u++) { if (u === v) continue; const q = p[u], m = S.marks[v][u]; if (m <= 0 && q > .7) { S.marks[v][u] = 1; if (!spoke) say(v, u === t && RNG.chance(.5) ? RNG.pick(ML_SAY.doubt) : `${S.names[u]}, 수상해요!`); } else if (m > 0 && q < .45) S.marks[v][u] = 0; }
  }
}

/* ---------- AI ---------- */
const ML_KEEP = { 15: 5, 14: 4, 11: 4, 7: 3.6, 13: 3.6, 10: 3.4, 3: 2.4, 6: 2.4, 12: 2.4, 9: 2.4, 5: 1.6 };
function mlAi(S, seat, pr, lv, X) {
  if (pr.type === 'role') return { t: 'ok' }; if (pr.type === 'end') return { t: 'next' };
  const sab = S.role[seat] === 1, p = X ? X.role.slice() : mlSus(S, seat), w = X ? [0, 1, 2].map(m => +(m === X.gold)) : mlGuess(S, seat, p);
  if (pr.type === 'claim') {
    const m = S.peek, g = m === S.gold; if (!sab) return { t: 'claim', v: g ? 1 : 0 };
    const said = S.claims.some(c => c.s === seat && c.v === 1 && !S.cell[ML_MD[c.m]].o); // 훼방꾼: 진짜는 감추고 빈 곳을 있다고 함 (앞뒤는 맞게)
    if (g) return { t: 'claim', v: RNG.chance(.72) ? 0 : RNG.chance(.6) ? -1 : 1 }; return { t: 'claim', v: !said && RNG.chance(.6) ? 1 : 0 };
  }
  const C = S.cell, H = S.hands[seat], net = mlNet(C), D0 = mlDist(C), E0 = mlE(D0, w), out = [], nz = [3.2, 1.6, .7, .25][lv], sick = S.ail[seat].some(Boolean), spots = []; for (let i = 0; i < ML_N; i++) if (!C[i] && net.front[i]) spots.push(i);
  const add = (v, a) => out.push({ v: v + (RNG.float() - .5) * 2 * nz, a }), near = Math.max(.15, Math.min(1.25, 1.3 - E0 / 8)), left = S.deck.length + S.hands.reduce((a, h) => a + h.length, 0);
  const heat = sab ? mlSus(S, S.n)[seat] : 0; let agg = [.25, .28, .3, .3][lv] + (E0 <= 3 ? .3 : 0) + (E0 <= 1.5 ? .25 : 0) + (heat > .65 ? .35 : 0) - (left < S.n * 3 && E0 > 4 ? .3 : 0); agg = Math.max(.1, Math.min(1, agg));
  const shown = d => d > .25 ? -.4 : d > -.2 ? .25 : Math.min(2.4, .9 - d * .5); // 이 행동이 남들 눈에 얼마나 수상해 보이는지
  for (const c of H) {
    if (c.k === 't') {
      if (sick) continue;
      for (const i of spots) for (const f of c.m === mlRot(c.m) ? [0] : [0, 1]) {
        const m = f ? mlRot(c.m) : c.m; if (!mlCan(C, net, i, m)) continue;
        C[i] = { m, b: c.b, by: seat }; const E1 = mlE(mlDist(C), w), d = E0 - E1, more = c.b ? 0 : [1, 2, 4, 8].filter(b => m & b).length; C[i] = null;
        if (!sab) add(d > .2 ? d * 10 + more * .5 : (c.b ? -7 : -1.2 + more * .25) + d * 10, { t: 'dig', c: c.id, i, f });
        else add(d > 0 ? -d * 6 * near + 3.4 * (1 - agg) - more * .3 : -d * 7 * (.5 + near) + (c.b ? .8 : .3) - Math.max(0, shown(d)) * 3.4 * (1 - agg), { t: 'dig', c: c.id, i, f });
      }
    } else if (c.k === 'h') {
      for (let t = 0; t < S.n; t++) { if (t === seat || S.ail[t][c.a] || !S.hands[t].length) continue; const had = S.ail[t].some(Boolean) ? .3 : 1;
        if (!sab) add((p[t] - .5) * 19 * had - 1, { t: 'harm', c: c.id, s: t }); else add((4.4 + 3.4 * agg + near * 1.6) * had * (1 - 1.7 * p[t]) - (1 - agg) * 2.6, { t: 'harm', c: c.id, s: t }); }
    } else if (c.k === 'c') {
      for (let t = 0; t < S.n; t++) for (const a of c.as) { if (!S.ail[t][a]) continue; const sc = S.ail[t].filter(Boolean).length === 1 ? 1 : .55, pen = c.as.length > 1 && H.some(q => q.k === 'c' && q.as.length === 1 && q.as[0] === a) ? .6 : 0;
        if (t === seat) add((sab ? 5.5 : 10) * sc - pen, { t: 'cure', c: c.id, s: t, a }); else if (!sab) add((.42 - p[t]) * 16 * sc - pen, { t: 'cure', c: c.id, s: t, a }); else add((p[t] > .5 ? 7 * (p[t] - .35) : -3 + 2.4 * (1 - agg)) * sc, { t: 'cure', c: c.id, s: t, a }); }
    } else if (c.k === 'x') {
      for (let i = 0; i < ML_N; i++) { const e = C[i]; if (!e || e.by == null) continue; C[i] = null; const d = E0 - mlE(mlDist(C), w); C[i] = e; if (!sab) { if (d > .2) add(d * 9 - 1, { t: 'fall', c: c.id, i }); } else if (d < -.2) add(-d * 7 * (.4 + near) - 4.8 * (1 - agg), { t: 'fall', c: c.id, i }); }
    } else if (c.k === 'p') { const wm = Math.max(...w); for (let m = 0; m < 3; m++) { if (C[ML_MD[m]].o || m in S.know[seat] || wm > .97) continue; add(((sab ? 6.5 : 10.5) * (1 - wm) + (sab ? 1 : .6)) * (.75 + .25 * w[m] / wm) * (.8 + near * .3), { t: 'sniff', c: c.id, m }); } }
  }
  // 버리기: 나에게 쓸모없는 카드부터 (훼방꾼은 좋은 길을 몰래 버림)
  const known = Math.max(...w) > .97, val = c => sab ? (c.k === 't' ? (c.b ? 4.5 : 2.6 - ML_KEEP[c.m] * .5) : c.k === 'h' ? 5 : c.k === 'x' ? 5 : c.k === 'c' ? 1.4 : known ? .6 : 2.4) : (c.k === 't' ? (c.b ? .1 : ML_KEEP[c.m]) : c.k === 'h' ? 2.6 : c.k === 'c' ? 1.8 + c.as.length * .4 : c.k === 'x' ? 2.8 : known ? .3 : 4);
  const low = H.slice().sort((a, b) => val(a) - val(b))[0]; add((sab ? .5 : 0) - val(low) * .35, { t: 'drop', c: low.id });
  out.sort((a, b) => b.v - a.v); return out[0].a;
}

/* ---------- 그림: 흙 타일 · 두더지 · 고구마 (모두 직접 그린 SVG) ---------- */
const ML_COL = ['#e63946', '#3a86ff', '#ffb703', '#06c48f', '#9b5de5', '#fb7a1e', '#00b4d8', '#f15bb5', '#8a5a2b', '#7a8b99'];
const ML_ARM = { 1: 'M50 50V-1', 2: 'M50 50H101', 4: 'M50 50V101', 8: 'M50 50H-1' }, ML_STUB = { 1: 'M50 30V-1', 2: 'M70 50H101', 4: 'M50 70V101', 8: 'M30 50H-1' };
const ML_BEND = { 3: 'M50 -1Q50 50 101 50', 6: 'M101 50Q50 50 50 101', 12: 'M50 101Q50 50 -1 50', 9: 'M-1 50Q50 50 50 -1', 10: 'M-1 50H101', 5: 'M50 -1V101' };
const mlWay = (m, b) => b ? [1, 2, 4, 8].filter(d => m & d).map(d => ML_STUB[d]).join('') : ML_BEND[m] || [1, 2, 4, 8].filter(d => m & d).map(d => ML_ARM[d]).join('');
const ML_ROCK = '<path class="ml-rk" d="M26 60Q20 40 38 30Q58 18 72 33Q84 48 76 64Q62 82 42 76Q30 72 26 60Z"/><path class="ml-rk2" d="M34 46Q42 32 58 33"/><path class="ml-rk3" d="M50 40L57 52L50 60L58 70"/>';
/** 땅굴 타일 (100×100) */
function mlTileArt(m, b, lit) { const d = mlWay(m, b), hub = !b && !ML_BEND[m]; return `<rect x="2.5" y="2.5" width="95" height="95" rx="11" class="ml-tb"/><g class="ml-tn${lit ? ' lit' : ''}"><path d="${d}" class="o"/>${hub ? '<circle cx="50" cy="50" r="27" class="oc"/>' : ''}<path d="${d}" class="i"/>${hub ? '<circle cx="50" cy="50" r="21" class="ic2"/>' : ''}<path d="${d}" class="f"/></g>${b ? ML_ROCK : ''}`; }
/** 두더지: 일꾼은 노란 안전모, 훼방꾼은 보라 복면 */
function mlMole(r, cls = '') {
  return `<svg class="ml-mole ${cls}" viewBox="0 0 100 100"><ellipse cx="50" cy="93" rx="30" ry="5" fill="rgba(0,0,0,.18)"/><path d="M20 90Q14 44 50 34Q86 44 80 90Q50 99 20 90Z" fill="#6d5a54"/><path d="M34 91Q32 66 50 64Q68 66 66 91Q50 95 34 91Z" fill="#a58f85"/><ellipse cx="50" cy="45" rx="29" ry="26" fill="#7d6a63"/>
  ${r ? '<path d="M20 38Q50 28 80 38Q83 47 79 53Q50 45 21 53Q17 47 20 38Z" fill="#7b2cbf"/><path d="M79 40L95 33L91 44L97 52L79 50Z" fill="#7b2cbf"/><path d="M31 41L45 45Q41 51 34 49Z" fill="#fff"/><path d="M69 41L55 45Q59 51 66 49Z" fill="#fff"/><circle cx="39" cy="46.4" r="2.4" fill="#1b1020"/><circle cx="61" cy="46.4" r="2.4" fill="#1b1020"/>' : '<circle cx="38" cy="44" r="4.4" fill="#1f1512"/><circle cx="62" cy="44" r="4.4" fill="#1f1512"/><circle cx="39.6" cy="42.4" r="1.5" fill="#fff"/><circle cx="63.6" cy="42.4" r="1.5" fill="#fff"/>'}
  <ellipse cx="50" cy="59" rx="16" ry="11" fill="#e8d3c5"/><ellipse cx="50" cy="53" rx="7" ry="5" fill="#ff7f94"/><ellipse cx="48" cy="51.6" rx="2" ry="1.2" fill="#ffd3da"/>${r ? '<path d="M41 62Q52 70 61 60" stroke="#4a332a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' : '<path d="M42 62Q50 69 58 62" stroke="#4a332a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M47 65.4V69.6H53V65.4Z" fill="#fff"/>'}
  <g fill="#f0b7a4" stroke="#b9796a" stroke-width="1.4"><path d="M12 66Q6 76 14 84Q26 86 30 78Q30 66 22 63Z"/><path d="M88 66Q94 76 86 84Q74 86 70 78Q70 66 78 63Z"/></g><g stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M10 78L6 83M15 83L12 89M21 85L20 91"/><path d="M90 78L94 83M85 83L88 89M79 85L80 91"/></g>
  ${r ? '' : '<path d="M18 33Q20 8 50 7Q80 8 82 33Q50 24 18 33Z" fill="#ffc933" stroke="#d99a00" stroke-width="2"/><path d="M12 34Q50 20 88 34Q89 39 84 39Q50 28 16 39Q11 39 12 34Z" fill="#ffb000"/><circle cx="50" cy="17" r="7.6" fill="#fff7d0" stroke="#d99a00" stroke-width="2"/>'}</svg>`;
}
IMG['x-mole'] = 'data:image/svg+xml,' + encodeURIComponent(mlMole(1).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); // 게임 목록 그림 (직접 그린 두더지)
const mlTuber = k => k === 'gold' ? '<g class="ml-gold"><path d="M14 56Q14 36 36 30Q66 22 82 38Q92 50 78 62Q56 78 32 72Q16 68 14 56Z" fill="#ffc21f" stroke="#c97f00" stroke-width="3"/><path d="M26 46Q38 34 58 34" stroke="#fff3b8" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M40 60l7 2M58 54l8-2M66 44l5-3" stroke="#c97f00" stroke-width="2.6" stroke-linecap="round"/><path d="M88 14l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5zM12 16l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z" fill="#fff"/></g>'
  : k === 'spud' ? '<g><path d="M22 54Q20 34 44 30Q72 28 78 48Q80 68 56 72Q28 74 22 54Z" fill="#d9ab6c" stroke="#8d6230" stroke-width="3"/><path d="M34 42Q42 36 52 37" stroke="#f6dcae" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="#8d6230"><circle cx="40" cy="55" r="2"/><circle cx="60" cy="48" r="2"/><circle cx="58" cy="62" r="2"/></g></g>'
  : '<g><path d="M50 30Q44 14 28 12Q34 26 50 30Q56 12 72 10Q68 26 50 30Z" fill="#5fbf4a" stroke="#357a28" stroke-width="2"/><path d="M50 30V40" stroke="#357a28" stroke-width="4"/><path d="M16 60Q16 42 38 38Q66 32 82 46Q90 56 78 67Q56 82 34 77Q18 73 16 60Z" fill="#8c3f73" stroke="#4d1d3f" stroke-width="3"/><path d="M28 52Q38 43 54 43" stroke="#c987b2" stroke-width="5" stroke-linecap="round" fill="none"/></g>';
/** 땅속 판: 기본 9×5칸. 길이 바깥으로 뻗으면 그만큼 넓게 보여 줌 */
function mlBox(C, ghost) {
  let x0 = 0, x1 = 8, y0 = 0, y1 = 4; const inc = i => { const x = mlX(i), y = mlY(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }; C.forEach((c, i) => { if (c && c.by != null) inc(i); }); if (ghost != null) inc(ghost);
  const net = mlNet(C), m = { l: 8, r: 8, t: 30, b: 8 }; for (let i = 0; i < ML_N; i++) if (net.front[i] && !C[i]) { const x = mlX(i), y = mlY(i); if (x < x0) m.l = 38; if (x > x1) m.r = 38; if (y < y0) m.t = 44; if (y > y1) m.b = 38; } // 바깥 칸은 가장자리만 살짝
  return { x0, x1, y0, y1, net, X: x0 * 100 - m.l, Y: y0 * 100 - m.t, W: (x1 - x0 + 1) * 100 + m.l + m.r, H: (y1 - y0 + 1) * 100 + m.t + m.b };
}
function mlBoard(V, o) {
  const C = V.cell, B = o.box, net = B.net, at = i => `translate(${mlX(i) * 100} ${mlY(i) * 100})`, L = V.last, age = o.age; let s = '';
  const av = new Set(); if (L && L.k === 'dig') av.add(L.s); V.claims.forEach(c => av.add(c.s)); if (V.end) av.add(Math.max(0, V.end.finder));
  s += `<svg class="ml-svg" viewBox="${B.X} ${B.Y} ${B.W} ${B.H}"><defs>${[...av].map(k => `<image id="mlav${k}" href="${IMG[V.P[k].av] || IMG['2753']}" width="40" height="40"/>`).join('')}</defs>`;
  const gy = B.Y + 26; let gr = `M${B.X} ${gy}V${gy - 16}`; for (let x = B.X, k = 0; x < B.X + B.W; x += 46, k++) gr += `q23 ${-11 - k * 7 % 5} 46 0`; s += `<g data-keep="ml-soil${[B.X, B.Y, B.W, B.H].join('_')}"><rect x="${B.X}" y="${gy - 8}" width="${B.W}" height="${B.H - 18}" rx="18" class="ml-soil"/><path d="${gr}V${gy}Z" class="ml-grass"/>`;
  for (let y = Math.floor(B.Y / 100 + .5); y <= B.y1 + 1; y++) for (let x = Math.floor(B.X / 100); x <= B.x1 + 1; x++) { const h = ((y + 9) * 71 + (x + 9) * 7919 + 13) % 97; if (x * 100 >= B.X + B.W - 8 || y * 100 >= B.Y + B.H - 8 || x * 100 + 100 <= B.X + 8) continue; s += `<rect x="${x * 100 + 4}" y="${y * 100 + 4}" width="92" height="92" rx="12" class="ml-cell"/><circle cx="${x * 100 + 18 + h % 60}" cy="${y * 100 + 20 + h * 3 % 60}" r="${2 + h % 4}" class="ml-peb"/><circle cx="${x * 100 + 24 + h * 5 % 56}" cy="${y * 100 + 28 + h * 11 % 52}" r="${1.6 + h % 3}" class="ml-peb b"/>`; }
  s += '</g>';
  const pk = V.end && V.end.win === 'w' ? V.end.path : [], hit = o.fall || new Set();
  C.forEach((c, i) => {
    if (!c) return; const lit = !!net.seen[i];
    if (c.st) { s += `<g transform="${at(i)}">${mlTileArt(15, 0, true)}<circle cx="50" cy="50" r="33" fill="#7a4a24" stroke="#3b2010" stroke-width="4"/><circle cx="50" cy="50" r="27" fill="#ffe9b8"/><svg x="23" y="22" width="54" height="54" viewBox="0 0 100 100">${mlMole(0)}</svg></g>`; return; }
    if (c.md != null) {
      const cl = V.claims.filter(x => x.m === c.md).slice(-4), pick = o.sniff && !c.o && c.g == null, rec = o.rec && o.rec.t === 'sniff' && o.rec.m === c.md, op = c.o || (V.end && c.g != null), run = pk.length && c.g === 1 && c.o;
      s += `<g transform="${at(i)}" class="ml-md${pick ? ' tap' : ''}${rec ? ' rec' : ''}" data-ui="m${c.md}">${c.o ? mlTileArt(c.m, 0, lit) : '<rect x="2.5" y="2.5" width="95" height="95" rx="11" class="ml-mb"/>'}<g class="${run ? 'ml-win' : ''}"${run ? ` style="animation-delay:${(o.runT - age) | 0}ms"` : ''}><g transform="${c.o && c.g !== 1 ? 'translate(27 28) scale(.46)' : `translate(10 ${c.o ? 12 : 4}) scale(.8)`}">${mlTuber(c.g === 1 ? 'gold' : c.g === 0 ? 'spud' : '')}</g></g>${!op && c.g == null ? '<text x="50" y="58" class="ml-q">?</text>' : ''}${!op && c.g != null ? '<g><rect x="52" y="4" width="44" height="22" rx="11" fill="#1d70d6"/><text x="74" y="20" class="ml-saw">봤음</text></g>' : ''}${V.peeking === c.md ? '<circle cx="50" cy="50" r="44" class="ml-peek"/>' : ''}`;
      if (!op) cl.forEach((x, k) => { const big = cl.length < 3 ? 1.3 : 1, cx = 50 + (k - (cl.length - 1) / 2) * 25 * big, col = x.v === 1 ? '#06a877' : x.v === 0 ? '#e63946' : '#8a8f9c'; s += `<g transform="translate(${cx} ${84 - big * 3}) scale(${big})"><circle r="14" fill="#fff" stroke="${col}" stroke-width="3.4"/><use href="#mlav${x.s}" transform="translate(-10 -10) scale(.5)"/><g transform="translate(9 -10)"><circle r="7.4" fill="${col}"/>${x.v === 1 ? '<circle r="3.1" fill="none" stroke="#fff" stroke-width="2"/>' : x.v === 0 ? '<path d="M-2.8 -2.8L2.8 2.8M2.8 -2.8L-2.8 2.8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' : '<circle r="1.7" fill="#fff"/>'}</g></g>`; });
      s += '</g>'; return;
    }
    const nw = L && L.k === 'dig' && L.i === i, k = pk.indexOf(i), tap = hit.has(i), rec = o.rec && o.rec.t === 'fall' && o.rec.i === i;
    s += `<g transform="${at(i)}" class="ml-tl${tap ? ' tap' : ''}${rec ? ' rec' : ''}" data-ui="t${i}"><g class="${nw && age < 700 ? 'ml-new' : k >= 0 ? 'ml-way' : ''}"${nw && age < 700 ? ` style="animation-delay:${-age | 0}ms"` : k >= 0 ? ` style="animation-delay:${(k * 130 - age) | 0}ms"` : ''}>${mlTileArt(c.m, c.b, lit)}<circle cx="15" cy="15" r="7.5" fill="${ML_COL[c.by]}" stroke="#fff" stroke-width="2.4"/>${nw ? `<g transform="translate(62 2)"><circle cx="17" cy="17" r="17" fill="#fff" stroke="${ML_COL[c.by]}" stroke-width="3.4"/><use href="#mlav${c.by}" transform="translate(4 4) scale(.65)"/></g>` : ''}${tap ? '<rect x="3" y="3" width="94" height="94" rx="11" class="ml-bomb"/>' : ''}</g></g>`;
  });
  if (L && L.k === 'fall' && age < 800 && !C[L.i]) s += `<g transform="${at(L.i)}" class="ml-dust" style="animation-delay:${-age | 0}ms">${[[20, 30, 13], [50, 22, 16], [78, 36, 13], [30, 66, 15], [62, 60, 18], [80, 76, 11]].map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}"/>`).join('')}</g>`;
  if (o.cells) for (const i in o.cells) { const rec = o.rec && o.rec.t === 'dig' && o.rec.i === +i, x = mlX(+i), y = mlY(+i), out = x < B.x0 ? 'l' : x > B.x1 ? 'r' : y < B.y0 ? 't' : y > B.y1 ? 'b' : ''; s += `<g transform="${at(+i)}" class="ml-spot${rec ? ' rec' : ''}" data-ui="c${i}"><rect x="6" y="6" width="88" height="88" rx="13"/><path transform="${{ l: 'translate(31 0)', r: 'translate(-31 0)', t: 'translate(0 26)', b: 'translate(0 -31)' }[out] || ''}" d="${out ? 'M50 40V60M40 50H60' : 'M50 34V66M34 50H66'}"/></g>`; }
  if (o.ghost) s += `<g transform="${at(o.ghost.i)}" class="ml-ghost" data-ui="c${o.ghost.i}">${mlTileArt(o.ghost.m, o.ghost.b, true)}<rect x="3" y="3" width="94" height="94" rx="11" class="ml-gb"/></g>`;
  if (pk.length) s += `<g class="ml-run" data-keep="ml-run${V.round}" data-keep-style style="transform:translate(20px,220px)"><circle cx="30" cy="30" r="29" fill="#fff" stroke="${ML_COL[Math.max(0, V.end.finder)]}" stroke-width="4"/><use href="#mlav${Math.max(0, V.end.finder)}" transform="translate(8 8) scale(1.1)"/></g>`;
  return s + '</svg>';
}
/** 손에 든 카드 */
function mlCardArt(c, flip) {
  if (c.k === 't') return `<svg viewBox="0 0 100 100">${mlTileArt(flip ? mlRot(c.m) : c.m, c.b, true)}</svg>`;
  return `<span class="ml-ce${c.k === 'c' && c.as.length > 1 ? ' two' : ''}">${c.k === 'h' ? img(ML_AIL[c.a].e) : c.k === 'c' ? c.as.map(a => img(ML_AIL[a].ce)).join('') : img({ x: '1f4a5', p: '1f443' }[c.k])}</span>`;
}
const ML_WHAT = { t: '빛나는 칸을 눌러 길을 놓아요', b: '바위로 막힌 길이에요. 지나갈 수 없어요', h: '누구에게 쓸까요? 걸린 두더지는 길을 못 놓아요', c: '누구를 낫게 할까요?', x: '무너뜨릴 길을 눌러요', p: '엿볼 고구마 싹을 눌러요' };

/* ---------- 화면 ---------- */
MOLE.render = function (V, ui) {
  const L = ui.local, pt = V.prompt ? V.prompt.type : null, my = pt === 'play', X = V.dxm, rec = X && my ? X.rec : null, me = V.me, now = performance.now();
  const q = L.ml || (L.ml = { c: null, i: null, f: 0 }); if (V.last && L.mlId !== V.last.id) { L.mlId = V.last.id; L.mlT = now; } if (V.phase === 'end' && L.mlEnd !== V.round) { L.mlEnd = V.round; L.mlT = now; L.mlShow = false; }
  const age = (now - (L.mlT || -9999)) / speedF(), sick = me >= 0 ? V.ail[me].map((x, a) => x ? a : -1).filter(a => a >= 0) : []; if (!my) { q.c = null; q.i = null; }
  const card = V.hand.find(c => c.id === q.c) || null; if (!card) { q.c = null; q.i = null; }
  // 고른 카드로 할 수 있는 것
  let cells = null, ghost = null, tg = null, fall = null; const T = V.P.map((_, s) => s);
  if (my && card) {
    if (card.k === 't' && !sick.length) { cells = {}; const net = mlNet(V.cell); for (let i = 0; i < ML_N; i++) { if (!net.front[i]) continue; const fs = [0, 1].filter(f => (f === 0 || card.m !== mlRot(card.m)) && mlCan(V.cell, net, i, f ? mlRot(card.m) : card.m)); if (fs.length) cells[i] = fs; } if (q.i != null && !(cells[q.i] || []).includes(q.f)) q.i = null; if (q.i != null) ghost = { i: q.i, m: q.f ? mlRot(card.m) : card.m, b: card.b }; }
    else if (card.k === 'h') tg = T.filter(s => s !== me && !V.ail[s][card.a]); else if (card.k === 'c') tg = T.filter(s => card.as.some(a => V.ail[s][a])); else if (card.k === 'x') fall = new Set(V.cell.map((c, i) => c && c.by != null ? i : -1).filter(i => i >= 0));
  }
  L.mlC = cells; L.mlTg = tg; const pathT = V.end ? V.end.path.length * 130 + 200 : 0, box = mlBox(V.cell, ghost ? ghost.i : null);
  const board = mlBoard(V, { box, cells: cells && ghost ? Object.fromEntries(Object.entries(cells).filter(([i]) => +i !== ghost.i)) : cells, ghost, fall, sniff: !!(my && card && card.k === 'p'), rec, age, runT: pathT });
  const role = s => V.end ? V.end.role[s] : s === me ? V.role : X ? X.role[s] : null, coin = img('1fa99');
  const seat = s => {
    const sus = V.marks.filter((m, v) => v !== s && m[s] > 0).length, tru = V.marks.filter((m, v) => v !== s && m[s] < 0).length, r = role(s), t = tg && tg.includes(s), rc = rec && rec.s === s && ['harm', 'cure'].includes(rec.t) && card && card.id === rec.c;
    return `<button class="ml-seat${s === me ? ' me' : ''}${s === V.turn && ['play', 'claim'].includes(V.phase) ? ' cur' : ''}${t ? ' tg' : tg ? ' ntg' : ''}${rc ? ' rec' : ''}${V.ail[s].some(Boolean) ? ' sick' : ''}" data-seat="${s}" data-ui="s${s}"><i class="ml-dot" style="background:${ML_COL[s]}"></i><span class="ml-av">${img(V.P[s].av)}${r != null && (s !== me || V.phase !== 'role') ? mlMole(r, 'sm') : ''}</span><span class="ml-nm"><b>${esc(V.P[s].name)}</b><small>${V.ail[s].map((x, a) => x ? img(ML_AIL[a].e) : '').join('')}${V.ail[s].filter(Boolean).length + (V.gc[s] ? 1 : 0) < 3 ? `<s>${V.hn[s]}장</s>` : ''}${s === me && V.score[s] ? ` ${coin}<em>${V.score[s]}</em>` : V.gc[s] ? ` ${coin}${V.gc[s]}장` : ''}</small></span>${sus || tru ? `<span class="ml-mk">${sus ? `<u>수상${sus}</u>` : ''}${tru ? `<u class="g">믿음${tru}</u>` : ''}</span>` : ''}</button>`;
  };
  const hand = me >= 0 ? `<div class="ml-hand n${V.hmax}${V.phase === 'end' ? ' off' : ''}">${V.hand.map((c, k) => { const on = q.c === c.id, dis = my && c.k === 't' && sick.length; return `<button class="ml-c k-${c.k}${c.k === 't' && c.b ? ' bad' : ''}${on ? ' on' : ''}${dis ? ' off' : ''}${rec && rec.c === c.id ? ' rec' : ''}" data-ui="h${k}">${mlCardArt(c, on && c.k === 't' && q.f)}<small>${mlName(c)}</small></button>`; }).join('') || `<span class="ml-none">${V.phase === 'end' ? '' : '카드를 다 썼어요'}</span>`}</div>` : '';
  let over = '';
  if (V.phase === 'role' && me >= 0) over = `<div class="ml-role ${V.role ? 'sab' : 'dig'}" data-keep="ml-role${V.round}">${mlMole(V.role)}<div><h3>${V.role ? '훼방꾼 두더지' : '일꾼 두더지'}</h3><p>${V.role ? '일꾼인 척하면서 <b>몰래 방해</b>해요. 카드가 다 떨어질 때까지 황금 고구마를 못 찾게 하면 이겨요!' : '집에서 <b>황금 고구마</b>까지 길을 이어요. 몰래 방해하는 두더지가 누군지도 찾아보세요!'}</p><p class="m">역할 쪽지 ${V.n + 1}장 중 훼방꾼은 <b>${V.nS}장</b> (한 장은 남아요)</p></div></div>`;
  if (V.phase === 'end' && V.end && L.mlShow) {
    const E = V.end, o = T.slice().sort((a, b) => (b === E.finder) - (a === E.finder) || (E.win === 's' ? E.role[b] - E.role[a] : E.role[a] - E.role[b]) || a - b);
    over = `<div class="ml-over" data-keep="ml-over${V.round}"><h3 class="${E.win}">${E.win === 'w' ? '일꾼 두더지 승리!' : E.sab ? '훼방꾼 두더지 승리!' : '아무도 못 찾았어요'}</h3><p>${E.win === 'w' ? `${esc(V.P[E.finder].name)}의 길이 ${ML_POS[E.gold]} 황금 고구마에 닿았어요` : E.sab ? `고구마는 ${ML_POS[E.gold]}에 있었어요` : `훼방꾼이 없는 판이었어요! 고구마는 ${ML_POS[E.gold]}`}</p><div class="ml-res n${V.n}">${o.map(s => `<div class="${E.role[s] ? 'sab' : ''}${s === me ? ' me' : ''}">${img(V.P[s].av)}<b>${esc(V.P[s].name)}</b>${mlMole(E.role[s], 'sm')}<em>${E.pts[s] != null ? (E.pts[s] ? `금 ${E.pts[s]}` : '–') : E.got[s] ? '금 ?' : '–'}</em></div>`).join('')}</div><small>${E.win === 'w' ? '찾은 두더지부터 시계 반대 방향으로 금 카드를 한 장씩 골랐어요 · 남의 금은 끝까지 비밀' : E.sab ? `훼방꾼 ${E.sab}명: ${E.sab === 1 ? '금 4' : `금 ${E.sab === 4 ? 2 : 3}씩`}` : '아무도 금을 받지 못해요'}</small></div>`;
  }
  const info = `<button class="ml-info" data-ui="log">${img('1f0cf', 'ic')}<b>${V.deck}</b><i>${V.round}/${V.rounds}판</i><span>${esc(V.msg || '')}</span></button>`;
  const table = `<div class="ml n${V.n}"><div class="ml-seats">${(me >= 0 ? [...others(V, V.n), me] : T).map(seat).join('')}</div><div class="ml-bw" style="--ar:${box.W}/${box.H}">${board}${over}</div>${info}${hand}</div>`;
  let bar = '';
  if (pt === 'role') bar = `<div class="hint-line">역할은 <b>나만</b> 볼 수 있어요</div>` + btn('확인했어요', { t: 'ok' }, 'yellow', { big: true });
  else if (V.phase === 'role') bar = '<div class="hint-line">다른 사람이 역할을 보고 있어요…</div>';
  else if (V.phase === 'end') bar = V.over ? '' : L.mlShow ? `${V.prompt ? btn(V.round >= V.rounds ? '최종 결과' : '다음 판', { t: 'next' }, 'yellow', { big: true }) : '<div class="hint-line">잠시 뒤 이어져요…</div>'}` + btn('땅굴 보기', null, 'white', { ui: 'peekb' }) : `<div class="hint-line">${esc(V.msg)}</div>` + (age > 900 ? btn('결과 보기', null, 'yellow', { ui: 'peekb' }) : '');
  else if (pt === 'claim' && V.peek) { const g = V.peek.g; bar = `<div class="ml-see ${g ? 'g' : ''}"><svg viewBox="0 0 100 86">${mlTuber(g ? 'gold' : 'spud')}</svg><p>${ML_POS[V.peek.m]} 싹은<br><b>${g ? '황금 고구마!' : '그냥 감자'}</b></p></div><div class="hint-line">뭐라고 말할까요?<br><small>참말도 거짓말도 자유예요</small></div>` + btn('여기 있어요!', { t: 'claim', v: 1 }, 'green') + btn('여긴 없어요', { t: 'claim', v: 0 }, 'pink') + btn('말 안 하기', { t: 'claim', v: -1 }, 'white'); }
  else if (my) {
    if (X && rec) bar += dxmBox(X, mlRecTxt(rec, V, X)); const none = cells && !Object.keys(cells).length;
    if (!card) bar += `<div class="hint-line">${sick.length ? `<b>${sick.map(a => ML_AIL[a].v).join(', ')}</b> 길을 못 놓아요!<br><small>${sick.map(a => ML_AIL[a].c).join('·')} 카드로 나을 수 있어요</small>` : '<b>내 차례!</b> 카드 한 장을 골라요'}</div>`;
    else if (card.k === 't' && sick.length) bar += `<div class="hint-line"><b>${ML_AIL[sick[0]].v}</b> 길을 놓을 수 없어요</div>`;
    else if (ghost) bar += btn('여기 놓기', { t: 'dig', c: card.id, i: ghost.i, f: q.f }, 'yellow', { big: true }) + ((cells[ghost.i] || []).length > 1 ? btn(`${img('1f504', 'ic')} 돌리기`, null, 'blue', { ui: 'flip' }) : '');
    else bar += `<div class="hint-line">${none ? '이 길을 놓을 수 있는 칸이 없어요' : card.k === 't' && card.b ? ML_WHAT.b + '<br><small>빛나는 칸에 놓을 수는 있어요</small>' : tg && !tg.length ? (card.k === 'c' ? '지금 고쳐 줄 두더지가 없어요' : '쓸 수 있는 상대가 없어요') : card.k === 'x' && !fall.size ? '아직 무너뜨릴 길이 없어요' : `<b>${mlName(card)}</b> — ${ML_WHAT[card.k]}`}</div>`;
    if (card) bar += btn(`${img('1f5d1-fe0f', 'ic')} 이 카드 버리기`, { t: 'drop', c: card.id }, 'white', { sub: '차례를 넘겨요' });
  } else bar = `<div class="hint-line">${V.phase === 'claim' ? `${esc(V.P[V.turn].name)}, 킁킁… 엿보는 중` : waitMsg(V)}<br><small>두더지를 누르면 기록을 보고 의심 표시를 할 수 있어요</small></div>${X ? dxmBox(X, mlRecTxt(null, V, X)) : ''}`;
  return { table, bar };
};
function mlRecTxt(r, V, X) {
  const nm = s => esc(V.P[s].name), sab = X.role.map((x, s) => x ? nm(s) : '').filter(Boolean).join(', '), c = r && V.hand.find(h => h.id === r.c);
  const t = !r ? '' : r.t === 'dig' ? '빛나는 <b>보라 칸</b>에 길 놓기' : r.t === 'harm' ? `${nm(r.s)}에게 <b>${mlName(c)}</b>` : r.t === 'cure' ? `${nm(r.s)} <b>치료</b>` : r.t === 'fall' ? '보라 표시 길을 <b>무너뜨리기</b>' : r.t === 'sniff' ? '<b>킁킁</b> 쓰기' : '표시된 카드 <b>버리기</b>';
  return `훼방꾼: <b>${sab || '없음'}</b><br>황금: <b>${ML_POS[X.gold]}</b>${t ? `<br>추천: ${t}` : ''}`;
}
MOLE.afterRender = function (V, ui) {
  const L = ui.local; if (V.phase !== 'end' || !V.end || L.mlRunK === V.round) return; L.mlRunK = V.round;
  const E = V.end, k = speedF(), done = () => { if (L.mlEnd === V.round && !L.mlShow) { L.mlShow = true; if (document.querySelector('#table .ml')) ui.rerender(); } };
  if (E.win !== 'w' || TURBO) { setTimeout(done, TURBO ? 10 : 1500 * k); return; }
  // 찾은 두더지가 이어진 길을 달려가서 황금 고구마를 캠
  const pt = [ML_ST, ...E.path].map(i => [mlX(i) * 100 + 20, mlY(i) * 100 + 20]), T = 130 * E.path.length + 200, t0 = performance.now();
  const step = () => { const g = document.querySelector('#table .ml-run'); if (!g) return; const u = Math.min(1, (performance.now() - t0) / k / T) * (pt.length - 1), a = Math.min(pt.length - 2, u | 0), f = u - a; if (pt.length > 1) g.style.transform = `translate(${(pt[a][0] + (pt[a + 1][0] - pt[a][0]) * f).toFixed(1)}px,${(pt[a][1] + (pt[a + 1][1] - pt[a][1]) * f - Math.abs(Math.sin(u * Math.PI * 2)) * 10).toFixed(1)}px)`; if (u < pt.length - 1) requestAnimationFrame(step); else g.classList.add('done'); };
  requestAnimationFrame(step); setTimeout(done, (T + 1500) * k);
};
MOLE.onUi = function (n, t, ui, V) {
  const L = ui.local, q = L.ml, my = V.prompt && V.prompt.type === 'play', k = +n.slice(1), H = V.hand; if (!q) return; Sound.play('click');
  if (n === 'log') return mlLogModal(V); if (n === 'peekb') { L.mlShow = !L.mlShow; return ui.rerender(); }
  const card = H.find(c => c.id === q.c), send = a => { q.c = null; q.i = null; q.f = 0; ui.send(a); };
  if (n === 'flip') { q.f = q.f ? 0 : 1; return ui.rerender(); }
  if (n[0] === 'h') {
    const c = H[k]; if (!c) return; if (!my) { UI.toast(`${mlName(c)}${c.k === 't' ? '' : ': ' + ({ h: '걸린 두더지는 길을 못 놓아요', c: '아픈 두더지를 고쳐요', x: '길 하나를 무너뜨려요', p: '고구마 싹 하나를 엿봐요' })[c.k]}`); return; }
    if (q.c === c.id) { if (c.k === 't' && c.m !== mlRot(c.m) && q.i == null) { q.f = q.f ? 0 : 1; } else { q.c = null; q.i = null; } } else { q.c = c.id; q.i = null; q.f = 0; } return ui.rerender();
  }
  if (n[0] === 'c' && card && L.mlC && L.mlC[k]) { if (q.i === k) return send({ t: 'dig', c: card.id, i: k, f: q.f }); q.i = k; if (!L.mlC[k].includes(q.f)) q.f = L.mlC[k][0]; return ui.rerender(); }
  if (n[0] === 'm') { const c = V.cell[ML_MD[k]]; if (my && card && card.k === 'p' && !c.o) return c.g != null ? UI.toast('이미 본 싹이에요') : send({ t: 'sniff', c: card.id, m: k }); const cl = V.claims.filter(x => x.m === k); return UI.toast(c.g === 1 ? '황금 고구마!' : c.g === 0 ? '그냥 감자예요' : cl.length ? cl.map(x => `${V.P[x.s].name}: ${x.v === 1 ? '있어요' : x.v === 0 ? '없어요' : '(말 안 함)'}`).join(' · ') : '황금 고구마일까요? 킁킁 카드로 엿볼 수 있어요'); }
  if (n[0] === 't') { const c = V.cell[k]; if (!c || c.by == null) return; if (my && card && card.k === 'x') return send({ t: 'fall', c: card.id, i: k }); return UI.toast(`${josa(V.P[c.by].name, '이')} 놓은 ${c.b ? '막힌 ' : ''}길`); }
  if (n[0] === 's') {
    if (my && card && L.mlTg && L.mlTg.includes(k)) { if (card.k === 'h') return send({ t: 'harm', c: card.id, s: k }); const as = card.as.filter(a => V.ail[k][a]); return as.length > 1 ? mlPickAil(as).then(a => { if (a != null) send({ t: 'cure', c: card.id, s: k, a }); }) : send({ t: 'cure', c: card.id, s: k, a: as[0] }); }
    return mlSeatModal(V, ui, k);
  }
};
function mlPickAil(as) { return UI.modal({ icon: '1fa79', title: '무엇을 낫게 할까요?', html: '<p>한 가지만 나아요</p>', buttons: as.map(a => ({ label: ML_AIL[a].n, v: a, cls: 'green' })), dismiss: null, back: null }); }
function mlLogModal(V) {
  return UI.modal({ icon: '1f4dc', title: '이번 판 기록', html: `<div class="ml-log">${V.log.slice().reverse().map(x => `<div><i class="ml-dot" style="background:${ML_COL[x.s]}"></i>${img(V.P[x.s].av)}<p><b>${esc(V.P[x.s].name)}</b> ${esc(x.x)}</p></div>`).join('') || '<p>아직 아무 일도 없었어요</p>'}</div>`, dismiss: true, buttons: [{ label: '닫기', v: true, cls: 'yellow' }] });
}
async function mlSeatModal(V, ui, s) {
  const a = V.stat[s], P = V.P[s], cl = V.claims.filter(c => c.s === s), who = V.marks.map((m, v) => m[s] ? [v, m[s]] : null).filter(x => x && x[0] !== s), my = V.me >= 0 && s !== V.me && ['play', 'claim'].includes(V.phase), mk = V.me >= 0 ? V.marks[V.me][s] : 0;
  const v = await UI.modal({ icon: P.av, title: esc(P.name), cls: 'ml-sm', html: `<p class="ml-st"><i class="ml-dot" style="background:${ML_COL[s]}"></i>놓은 길 <b>${a.dig}</b>${a.bad ? ` (막힌 길 ${a.bad})` : ''} · 훼방 <b>${a.harm}</b> · 치료 <b>${a.cure}</b> · 무너뜨림 <b>${a.fall}</b> · 버림 <b>${a.drop}</b></p>${cl.length ? `<p>엿본 뒤 한 말: ${cl.map(c => `${ML_POS[c.m]} ${c.v === 1 ? '"있어요"' : c.v === 0 ? '"없어요"' : '(말 안 함)'}`).join(', ')}</p>` : ''}${who.length ? `<p>${who.map(([w, k]) => `${img(V.P[w].av, 'ic')} ${k > 0 ? '수상' : '믿음'}`).join(' · ')}</p>` : ''}<div class="ml-log s">${V.log.filter(x => x.s === s).slice(-6).reverse().map(x => `<div><p>${esc(x.x)}</p></div>`).join('')}</div>`, dismiss: null, back: null, buttons: my ? [{ label: mk > 0 ? '의심 거두기' : '수상해요', v: mk > 0 ? 0 : 1, cls: 'pink' }, { label: mk < 0 ? '믿음 거두기' : '믿어요', v: mk < 0 ? 0 : -1, cls: 'green' }, { label: '닫기', v: null, cls: 'white' }] : [{ label: '닫기', v: null, cls: 'yellow' }] });
  if (v != null && my) ui.send({ t: 'mark', s, v });
}
GAMES.mole = MOLE;

const MOLE_RULES = [
  ['목표', '<p>두더지들이 땅굴을 파서 <b>황금 고구마</b>를 찾아요. 그런데 그중 몇 마리는 <b>훼방꾼</b>이에요!</p><ul><li><b>일꾼</b>: 집에서 황금 고구마까지 길을 이으면 이겨요.</li><li><b>훼방꾼</b>: 모두 카드를 다 쓸 때까지 못 찾게 하면 이겨요. 일꾼인 척하는 게 중요해요.</li></ul><p>3판을 해서 <b>금</b>을 가장 많이 모은 두더지가 1등이에요. 같으면 함께 1등!</p>'],
  ['역할', '<p>인원보다 <b>한 장 많은</b> 역할 쪽지를 섞어 한 장씩 나누고, 남은 한 장은 아무도 안 봐요. 그래서 훼방꾼이 몇 명인지 정확히는 몰라요. 역할은 나만 볼 수 있어요.</p><table class="rb-tbl"><tr><td>3 · 4명</td><td>쪽지에 훼방꾼 1장</td></tr><tr><td>5 · 6명</td><td>훼방꾼 2장</td></tr><tr><td>7 · 8 · 9명</td><td>훼방꾼 3장</td></tr><tr><td>10명</td><td>훼방꾼 4장</td></tr></table>'],
  ['내 차례', '<p>셋 중 하나를 하고, 더미에서 한 장을 뽑아요. 더미가 떨어지면 뽑지 않고 손에 든 카드로만 해요.</p><ul><li>길 카드 놓기</li><li>행동 카드 쓰기</li><li>넘기기: 카드 한 장을 안 보이게 버려요</li></ul><p>손패는 3~5명 6장, 6·7명 5장, 8~10명 4장이에요.</p>'],
  ['길 놓기', '<ul><li>집에서부터 <b>끊기지 않고 이어진</b> 자리에만 놓을 수 있어요.</li><li>옆 타일과 <b>길은 길끼리, 흙은 흙끼리</b> 맞아야 해요. 타일은 반 바퀴 돌릴 수 있어요.</li><li><b>바위로 막힌 길</b>은 놓을 수는 있지만 지나갈 수 없어요.</li><li>판 바깥으로도 뻗을 수 있어요. 가장자리에 보이는 +를 눌러요.</li><li>싹까지 길이 이어지면 파 봐요. <b>그냥 감자</b>면 굽은 길이 되고 계속해요. <b>황금 고구마</b>면 일꾼 승리!</li></ul>'],
  ['행동 카드 27장', '<table class="rb-tbl"><tr><td>졸음 · 배탈 · 꽈당</td><td>(3장씩) 다른 두더지에게 걸어요. 나을 때까지 <b>길을 못 놓아요</b>. 다른 카드는 쓸 수 있어요. 같은 건 한 번에 하나만 걸려요</td></tr><tr><td>커피 · 약 · 반창고</td><td>(2장씩) 졸음은 커피, 배탈은 약, 꽈당은 반창고로 나아요. 나에게도 남에게도 쓸 수 있어요</td></tr><tr><td>그림 두 개짜리</td><td>(1장씩) 둘 중 <b>하나</b>를 고쳐요</td></tr><tr><td>무너짐</td><td>(3장) 놓인 길 하나를 없애요. 집과 싹은 안 돼요</td></tr><tr><td>킁킁</td><td>(6장) 싹 하나를 몰래 엿봐요. 본 걸 말하는 건 자유예요. 거짓말해도 돼요!</td></tr></table>'],
  ['길 카드 40장', '<table class="rb-tbl"><tr><td>네거리</td><td>5장</td></tr><tr><td>세 갈래</td><td>가로 5장 · 세로 5장</td></tr><tr><td>곧은길</td><td>가로 3장 · 세로 4장</td></tr><tr><td>굽은 길</td><td>5장 · 4장</td></tr><tr><td>막힌 길</td><td>모양마다 1장씩 9장</td></tr></table>'],
  ['금 나누기', '<table class="rb-tbl"><tr><td>일꾼 승리</td><td>일꾼 수만큼 금 카드(1~3)를 뽑아, 찾은 두더지부터 <b>시계 반대 방향</b>으로 일꾼끼리 한 장씩 골라요. 앱은 가장 큰 것부터 골라 줘요</td></tr><tr><td>훼방꾼 승리</td><td>훼방꾼이 1명이면 금 4, 2~3명이면 3씩, 4명이면 2씩</td></tr><tr><td>훼방꾼이 없었다면</td><td>못 찾아도 아무도 못 받아요</td></tr></table><p>금 카드는 28장이에요(1이 16장, 2가 8장, 3이 4장). 남이 받은 금은 <b>끝날 때까지 비밀</b>이에요. 다음 판은 마지막 카드를 쓴 두더지의 다음 차례부터 시작해요.</p>'],
  ['의심하기', '<p>두더지를 누르면 지금까지 한 일을 볼 수 있고, <b>수상해요 / 믿어요</b> 표시를 할 수 있어요. 말로 하는 수다를 대신하는 거라 규칙에는 영향이 없어요. AI도 내 표시를 참고하지만, 내가 수상해 보이면 안 믿어요!</p><p>타일 구석의 색 점은 누가 놓았는지 알려 줘요.</p>'],
  ['팁', '<ul><li>일꾼: 엿본 두더지끼리 말이 다르면 한 명은 거짓말쟁이예요.</li><li>훼방꾼: 처음엔 착한 척 길을 놓다가, 고구마 근처에서 막는 게 잘 먹혀요. 좋은 길 카드를 몰래 버리는 것도 방법이에요.</li></ul>'],
];
