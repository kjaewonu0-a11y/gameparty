'use strict';
/* =========================================================
   화투: 고스톱(3인) · 맞고(2인) — 같은 엔진, 설정만 다름
   패: 48장 (광 5 · 열끗 9 · 띠 10 · 피 24(쌍피 2장 포함))
   그림: 달마다 전통 소재를 Fluent 이모지(MIT)와 직접 그린 틀로 표현 (특정 회사 화투 그림을 베끼지 않음)
   ========================================================= */
const HW_M = [null,
  { n: '송학', c: '#2f7d4a', p: '1f332', g: '1f9a2' }, { n: '매조', c: '#c2185b', p: '1f33a', y: '1f424' },
  { n: '벚꽃', c: '#e86a92', p: '1f338', g: '1f3ee' }, { n: '흑싸리', c: '#37474f', p: '1f33f', y: '1f426' },
  { n: '난초', c: '#5e35b1', p: '1f337', y: '1f309' }, { n: '모란', c: '#d81b60', p: '1f339', y: '1f98b' },
  { n: '홍싸리', c: '#b23a2a', p: '1f342', y: '1f417' }, { n: '공산', c: '#6d4c41', p: '1f33e', g: '1f315', y: '1f986' },
  { n: '국화', c: '#c79100', p: '1f33c', y: '1f376' }, { n: '단풍', c: '#d84315', p: '1f341', y: '1f98c' },
  { n: '오동', c: '#1565c0', p: '1f343', g: '1f99a' }, { n: '비', c: '#455a64', p: '2614', g: '2602-fe0f', y: '1f54a-fe0f' },
];
const HW_TTI = { 1: 'hong', 2: 'hong', 3: 'hong', 4: 'cho', 5: 'cho', 7: 'cho', 6: 'cheong', 9: 'cheong', 10: 'cheong', 12: 'bi' };
const HW_KIND = { g: '광', y: '열끗', t: '띠', p: '피' };
function hwNewDeck() {
  const d = [], add = (m, k, x = {}) => d.push(Object.assign({ id: cardId(), m, k }, x));
  for (let m = 1; m <= 12; m++) {
    if ([1, 3, 8, 11, 12].includes(m)) add(m, 'g', m === 12 ? { bi: 1 } : {});
    if ([2, 4, 5, 6, 7, 8, 9, 10, 12].includes(m)) add(m, 'y', [2, 4, 8].includes(m) ? { bird: 1 } : m === 9 ? { gj: 1 } : {});
    if (HW_TTI[m]) add(m, 't', { set: HW_TTI[m] });
    if (m === 11) { add(m, 'p', { v: 2, pn: 3 }); add(m, 'p', { v: 1, pn: 1 }); add(m, 'p', { v: 1, pn: 2 }); }
    else if (m === 12) add(m, 'p', { v: 2 });
    else { add(m, 'p', { v: 1, pn: 1 }); add(m, 'p', { v: 1, pn: 2 }); }
  }
  return d;
}
const hwName = c => `${c.m}월 ${c.k === 'p' && c.v === 2 ? '쌍피' : c.k === 't' ? ({ hong: '홍단', cheong: '청단', cho: '초단', bi: '띠' })[c.set] : HW_KIND[c.k]}`;

/* 실제 화투 그림: Louie Mantia의 하나후다 덱(위키백과) · dotty-dev 색 보정판, CC BY-SA 4.0
   한국 화투는 11월 = 오동(일본 12월), 12월 = 비(일본 11월) */
const HW_JM = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function hwArt(c) {
  const M = HW_JM[c.m <= 10 ? c.m : c.m === 11 ? 12 : 11];
  if (c.k === 'g') return M + '_Hikari'; if (c.k === 'y') return M + '_Tane'; if (c.k === 't') return M + '_Tanzaku';
  return c.m === 12 ? M + '_Kasu' : M + '_Kasu_' + (c.pn || 1);
}
if (typeof document !== 'undefined' && document.head && typeof HW_IMG !== 'undefined') { // 그림은 스타일로 한 번만 (렌더할 때마다 긴 문자열을 쓰지 않게)
  const st = document.createElement('style'); st.textContent = Object.keys(HW_IMG).map(k => `.hwa-${k}{background-image:url(${HW_IMG[k]})}`).join('\n'); document.head.appendChild(st);
}
/** 화투 그림 (HTML). c=null 또는 o.down → 뒷면 */
function HW(c, size = 'm', o = {}) {
  const at = (o.act ? ` data-act='${JSON.stringify(o.act)}'` : o.ui ? ` data-ui="${o.ui}"` : '') + (c && c.id ? ` data-cid="${c.id}"` : '');
  const cls = `hw ${size}${o.cls ? ' ' + o.cls : ''}`;
  if (!c || o.down) return `<div class="${cls} back"${at}><i></i></div>`;
  if (typeof HW_IMG !== 'undefined' && HW_IMG[hwArt(c)]) {
    const mark = c.k === 'g' ? '<b class="hw-gw">光</b>' : c.k === 'p' && c.v === 2 ? '<b class="hw-ss">쌍</b>' : c.gj ? '<b class="hw-gj">국</b>' : c.bird ? '<b class="hw-bird">새</b>' : '';
    return `<div class="${cls} art k-${c.k} hwa-${hwArt(c)}"${at}><em>${c.m}</em>${mark}</div>`;
  }
  const M = HW_M[c.m];
  let art = '', mark = '';
  if (c.k === 'g') { art = `<span class="hw-big">${img(M.g)}</span>${c.m === 12 ? `<span class="hw-sub">${img('1f438')}</span>` : ''}`; mark = '<b class="hw-gw">光</b>'; }
  else if (c.k === 'y') { art = `<span class="hw-big">${img(M.y)}</span><span class="hw-sub">${img(M.p)}</span>`; if (c.bird) mark = '<b class="hw-bird">새</b>'; if (c.gj) mark = '<b class="hw-gj">국</b>'; }
  else if (c.k === 't') { art = `<span class="hw-tp">${img(M.p)}</span><span class="hw-tti ${c.set}">${({ hong: '홍단', cheong: '청단', cho: '', bi: '' })[c.set]}</span>`; }
  else { art = `<span class="hw-pi">${img(M.p)}${c.v === 2 ? img(M.p) : ''}</span>`; if (c.v === 2) mark = '<b class="hw-ss">쌍</b>'; }
  return `<div class="${cls} k-${c.k}" style="--mc:${M.c}"${at}><em>${c.m}</em>${mark}${art}</div>`;
}

/* ---------- 점수 ---------- */
function hwPiCount(cards, gjAsPi) { let p = 0; for (const c of cards) { if (c.k === 'p') p += c.v; else if (gjAsPi && c.gj) p += 2; } return p; }
/** 국진(9월 열끗)을 열끗/쌍피 중 고른 대로 점수 (고르기 전에는 유리한 쪽) */
const hwScoreS = (S, i) => S.gj && S.gj[i] != null ? hwScoreWith(S.cap[i], S.gj[i]) : hwScore(S.cap[i]);
function hwScore(cards) {
  const best = [false, true].map(gj => hwScoreWith(cards, gj)).sort((a, b) => b.total - a.total)[0];
  return best;
}
function hwScoreWith(cards, gjAsPi) {
  const G = cards.filter(c => c.k === 'g'), Y = cards.filter(c => c.k === 'y' && !(gjAsPi && c.gj)), T = cards.filter(c => c.k === 't');
  const pi = hwPiCount(cards, gjAsPi), parts = []; let total = 0;
  const add = (n, x) => { if (x > 0) { parts.push([n, x]); total += x; } };
  const g = G.length, bi = G.some(c => c.bi);
  add(g === 5 ? '오광' : g === 4 ? '사광' : bi ? '비삼광' : '삼광', g >= 5 ? 15 : g === 4 ? 4 : g === 3 ? (bi ? 2 : 3) : 0);
  if (Y.filter(c => c.bird).length === 3) add('고도리', 5);
  if (Y.length >= 5) add(`열끗 ${Y.length}장`, Y.length - 4);
  for (const [s, n] of [['hong', '홍단'], ['cheong', '청단'], ['cho', '초단']]) if (T.filter(c => c.set === s).length === 3) add(n, 3);
  if (T.length >= 5) add(`띠 ${T.length}장`, T.length - 4);
  if (pi >= 10) add(`피 ${pi}장`, pi - 9);
  return { total, parts, g, y: Y.length, t: T.length, pi, gjAsPi, gwangPts: g >= 3, piPts: pi >= 10, yeol: Y.length };
}

/* ---------- 공통 게임 엔진 ---------- */
function makeHwatu(cfg) {
  const H = {
    id: cfg.id, name: cfg.name, icon: cfg.icon, color: cfg.color, minP: cfg.n, maxP: cfg.n, hidden: true, ready: true,
    tag: cfg.tag, goal: `먼저 ${cfg.target}점 내고 스톱`, payout: '점수 × 점당 코인', perPoint: true, cfg,
    setup(P, o) {
      const n = cfg.n;
      for (let tries = 0; tries < 50; tries++) {
        const deck = RNG.shuffle(hwNewDeck()), hands = [], floor = [];
        for (let i = 0; i < n; i++) hands.push(deck.splice(0, cfg.hand));
        floor.push(...deck.splice(0, cfg.floor));
        // 바닥에 같은 달 4장이 깔리면 다시 섞음
        const fm = {}; floor.forEach(c => fm[c.m] = (fm[c.m] || 0) + 1);
        if (Object.values(fm).some(v => v >= 4)) continue;
        const sun = o.sun != null ? o.sun : RNG.int(n);
        const S = { n, deck, hands, floor, cap: hands.map(() => []), turn: sun, sun, phase: 'play', pend: null, go: hands.map(() => 0), goAt: hands.map(() => 0),
          shake: hands.map(() => 0), bombSkip: hands.map(() => 0), ppeok: [], ppeokN: hands.map(() => 0), over: false, winner: -1, nagari: false, carry: o.carry || 1,
          last: null, limbo: [], lv: P.map(p => p.level ?? 1), names: P.map(p => p.name), firstTurn: true, instant: null, gj: hands.map(() => null) };
        S._ev = [{ t: 'sfx', n: 'shuffle' }, { t: 'banner', x: `${P[sun].name} 선!` }];
        // 총통: 손에 같은 달 4장
        for (let i = 0; i < n; i++) { const hm = {}; hands[i].forEach(c => hm[c.m] = (hm[c.m] || 0) + 1); if (Object.values(hm).some(v => v === 4)) { S.instant = { seat: i, why: '총통', pts: cfg.chongtong }; S.over = true; S.winner = i; S._ev.push({ t: 'banner', x: `${P[i].name} 총통!`, c: 'good' }); break; } }
        return S;
      }
      throw new Error('deal failed');
    },
    next(S) {
      if (S.over) return null;
      if (S.phase === 'pick') return { seat: S.turn, type: 'pick', opts: { ids: S.pend.opts.map(c => c.id) } };
      if (S.phase === 'go') return { seat: S.turn, type: 'go' };
      if (S.phase === 'gj') return { seat: S.turn, type: 'gj' };
      return { seat: S.turn, type: 'play' };
    },
    think(pr) { return pr.type === 'go' ? 1100 : pr.type === 'pick' ? 700 : 950; },
    /** 행동 + 특수 효과 (새 족보·폭탄·쓸·따닥·쪽은 화면 가득 효과) */
    act(S, seat, a) {
      S._fx = null; const ev = this._act(S, seat, a);
      if (ev && ev.length !== undefined) {
        const SP = { '폭탄!': ['bomb', '1f4a3'], '쓸!': ['small', '1f9f9'], '따닥!': ['small', '1f44f'], '쪽!': ['small', '1f48b'] };
        ev.forEach((e, i) => { if ((e.t === 'banner' || e.t === 'float') && SP[e.x]) ev[i] = { t: 'fx', k: SP[e.x][0], x: e.x, e: SP[e.x][1] }; });
        if (S._fx) ev.push(...S._fx);
      }
      S._fx = null; return ev;
    },
    _act(S, seat, a) {
      if (seat !== S.turn || S.over || !a) return false;
      const ev = [];
      if (S.phase === 'go') {
        if (a.t !== 'go') return false;
        if (a.go && this.canGo(S, seat)) {
          S.go[seat]++; S.goAt[seat] = hwScoreS(S, seat).total;
          ev.push({ t: 'banner', x: `${S.go[seat]}고!`, c: 'good' }, { t: 'say', s: seat, x: `${S.go[seat]}고!` }, { t: 'sfx', n: 'chip' });
          S.phase = 'play'; this.nextTurn(S, ev);
        } else { ev.push({ t: 'banner', x: '스톱!' }, { t: 'say', s: seat, x: '스톱!' }, { t: 'sfx', n: 'win' }); S.over = true; S.winner = seat; }
        S._pause = 700; return ev;
      }
      if (S.phase === 'gj') {
        if (a.t !== 'gj') return false;
        S.gj[seat] = !!a.pi; S.phase = 'play';
        ev.push({ t: 'float', s: seat, x: a.pi ? '국진 → 쌍피' : '국진 → 열끗', c: 'good' }, { t: 'sfx', n: 'chip' });
        this.endTurn(S, seat, ev); return ev;
      }
      if (S.phase === 'pick') {
        if (a.t !== 'pick') return false;
        const c = S.pend.opts.find(x => x.id === a.id); if (!c) return false;
        const P = S.pend; S.pend = null; S.phase = 'play';
        P.resume(c, ev); return ev;
      }
      if (a.t === 'flip') { // 폭탄 뒤에 남은 차례: 손패 없이 더미만 뒤집기
        if (!S.bombSkip[seat]) return false;
        S.bombSkip[seat]--; S.step = { kind: 'none' }; this.flip(S, seat, ev); return ev;
      }
      if (a.t !== 'play' || S.bombSkip[seat]) return false; // 폭탄 뒤 2번은 더미만 뒤집음
      const hand = S.hands[seat], c = hand.find(x => x.id === a.id); if (!c) return false;
      const sameHand = hand.filter(x => x.m === c.m), fm = S.floor.filter(x => x.m === c.m);
      S.firstTurn = false;
      if (a.bomb) {
        if (sameHand.length !== 3 || fm.length !== 1) return false;
        S.hands[seat] = hand.filter(x => x.m !== c.m);
        S.floor = S.floor.filter(x => x.m !== c.m);
        this.capture(S, seat, [...sameHand, ...fm]); S.shake[seat]++; S.bombSkip[seat] += 2;
        ev.push({ t: 'banner', x: '폭탄!', c: 'good' }, { t: 'say', s: seat, x: '폭탄!' }, { t: 'sfx', n: 'good' });
        this.steal(S, seat, 1, ev);
        S.step = { kind: 'done' }; this.flip(S, seat, ev); return ev;
      }
      if (a.shake) { if (sameHand.length < 3) return false; S.shake[seat]++; ev.push({ t: 'say', s: seat, x: '흔들고!' }, { t: 'float', s: seat, x: '흔들기 ×2', c: 'good' }); }
      S.hands[seat] = hand.filter(x => x.id !== c.id);
      ev.push({ t: 'sfx', n: 'card' });
      if (fm.length === 0) { S.floor.push(c); S.step = { kind: 'placed', c }; this.flip(S, seat, ev); }
      else if (fm.length === 1) { S.step = { kind: 'pair', c, f: fm[0] }; this.flip(S, seat, ev); }
      else if (fm.length === 3) { // 뻑 먹기 (자뻑이면 2장씩)
        S.floor = S.floor.filter(x => x.m !== c.m); this.capture(S, seat, [c, ...fm]);
        const pk = S.ppeok.find(p => p.m === c.m); S.ppeok = S.ppeok.filter(p => p.m !== c.m);
        ev.push({ t: 'float', s: seat, x: pk && pk.seat === seat ? '자뻑 먹기!' : '뻑 먹기!', c: 'good' }); this.steal(S, seat, pk && pk.seat === seat ? 2 : 1, ev);
        S.step = { kind: 'done' }; this.flip(S, seat, ev);
      } else { // 바닥에 같은 달 2장 → 고르기
        const opts = this.pickOpts(fm);
        const go = f => { S.step = { kind: 'pick', c, f, other: fm.find(x => x.id !== f.id) }; this.flip(S, seat, ev); };
        if (opts.length === 1) go(opts[0]);
        else { S.phase = 'pick'; S.limbo = [c]; S.pend = { opts, resume: (f, e2) => { S.limbo = []; S.step = { kind: 'pick', c, f, other: fm.find(x => x.id !== f.id) }; this.flip(S, seat, e2); } }; }
      }
      return ev;
    },
    /** 고를 필요가 있는지: 두 장 가치가 같으면 아무거나 */
    pickOpts(fm) { const [a, b] = fm; return hwVal1(a) === hwVal1(b) && a.k === b.k ? [a] : fm; },
    flip(S, seat, ev) {
      const st = S.step, D = S.deck.shift();
      if (!D) { this.endTurn(S, seat, ev); return; }
      ev.push({ t: 'sfx', n: 'flip' });
      S.flipped = D;
      const m = st.c ? st.c.m : -1;
      if (st.kind === 'placed' && D.m === m) { // 쪽
        S.floor = S.floor.filter(x => x.id !== st.c.id); this.capture(S, seat, [st.c, D]);
        ev.push({ t: 'float', s: seat, x: '쪽!', c: 'good' }, { t: 'sfx', n: 'good' }); this.steal(S, seat, 1, ev); return this.after(S, seat, ev);
      }
      if (st.kind === 'pair' && D.m === m) { // 뻑
        S.floor.push(st.c, D); S.ppeok.push({ m, seat }); S.ppeokN[seat]++;
        ev.push({ t: 'banner', x: '뻑!', c: 'bad' }, { t: 'say', s: seat, x: '뻑…' }, { t: 'sfx', n: 'bad' });
        if (S.ppeokN[seat] >= 3) { S.instant = { seat, why: '쓰리뻑', pts: cfg.threePpeok }; S.over = true; S.winner = seat; ev.push({ t: 'banner', x: '쓰리뻑!', c: 'good' }); return; }
        return this.after(S, seat, ev);
      }
      if (st.kind === 'pick' && D.m === m) { // 따닥
        S.floor = S.floor.filter(x => x.m !== m); this.capture(S, seat, [st.c, st.f, st.other, D]);
        ev.push({ t: 'float', s: seat, x: '따닥!', c: 'good' }, { t: 'sfx', n: 'good' }); this.steal(S, seat, 1, ev); return this.after(S, seat, ev);
      }
      // 낸 패 처리
      if (st.kind === 'pair' || st.kind === 'pick') { S.floor = S.floor.filter(x => x.id !== st.f.id); this.capture(S, seat, [st.c, st.f]); }
      // 뒤집은 패 처리
      const dm = S.floor.filter(x => x.m === D.m);
      if (dm.length === 0) { S.floor.push(D); return this.after(S, seat, ev); }
      if (dm.length === 1) { S.floor = S.floor.filter(x => x.id !== dm[0].id); this.capture(S, seat, [D, dm[0]]); return this.after(S, seat, ev); }
      if (dm.length === 3) {
        S.floor = S.floor.filter(x => x.m !== D.m); this.capture(S, seat, [D, ...dm]);
        const pk = S.ppeok.find(p => p.m === D.m); S.ppeok = S.ppeok.filter(p => p.m !== D.m);
        ev.push({ t: 'float', s: seat, x: '뻑 먹기!', c: 'good' }); this.steal(S, seat, pk && pk.seat === seat ? 2 : 1, ev); return this.after(S, seat, ev);
      }
      const opts = this.pickOpts(dm);
      const fin = (f, e2) => { S.floor = S.floor.filter(x => x.id !== f.id); this.capture(S, seat, [D, f]); this.after(S, seat, e2); };
      if (opts.length === 1) return fin(opts[0], ev);
      S.phase = 'pick'; S.limbo = [D]; S.pend = { opts, resume: (f, e2) => { S.limbo = []; fin(f, e2); } };
    },
    after(S, seat, ev) {
      if (!S.floor.length && (S.deck.length || S.hands.some(h => h.length))) { ev.push({ t: 'banner', x: '쓸!', c: 'good' }, { t: 'sfx', n: 'good' }); this.steal(S, seat, 1, ev); }
      this.endTurn(S, seat, ev);
    },
    endTurn(S, seat, ev) {
      if (S.over) return;
      if (S.gj[seat] === null && S.cap[seat].some(c => c.gj)) { S.phase = 'gj'; S.gjBack = true; return; } // 국진을 먹었으면 먼저 쓰임 고르기
      const sc = hwScoreS(S, seat).total;
      const can = sc >= cfg.target && (S.go[seat] === 0 || sc > S.goAt[seat]);
      if (can) {
        const lastTurn = !this.anyMoves(S);
        if (lastTurn) { S.over = true; S.winner = seat; ev.push({ t: 'banner', x: '마지막 패 · 스톱!' }); return; }
        S.phase = 'go'; S._pause = 450; return;
      }
      this.nextTurn(S, ev);
    },
    anyMoves(S) { return S.hands.some(h => h.length) || (S.bombSkip.some(x => x) && S.deck.length > 0); },
    nextTurn(S, ev) {
      S.phase = 'play'; S.step = null;
      for (let k = 1; k <= S.n; k++) {
        const s = (S.turn + k) % S.n;
        if (S.hands[s].length || (S.bombSkip[s] && S.deck.length)) { S.turn = s; S._pause = Math.max(S._pause || 0, 380); return; }
      }
      // 아무도 낼 패가 없음 → 나가리
      S.over = true; S.nagari = true; S.winner = -1; ev.push({ t: 'banner', x: '나가리! 다음 판 2배' });
    },
    canGo(S) { return this.anyMoves(S); },
    capture(S, seat, cards) {
      const before = new Set(hwScoreS(S, seat).parts.map(p => p[0].replace(/ \d+장/, '')));
      S.cap[seat].push(...cards); S.last = { seat, ids: cards.map(c => c.id) };
      const FX = { 고도리: ['godori', '1f426'], 홍단: ['dan', '1f380'], 청단: ['dan', '1f380'], 초단: ['dan', '1f380'], 삼광: ['gwang', '2728'], 비삼광: ['gwang', '2728'], 사광: ['gwang', '2728'], 오광: ['ogwang', '1f31f'] };
      for (const p of hwScoreS(S, seat).parts) { const k = p[0]; if (FX[k] && !before.has(k)) (S._fx = S._fx || []).push({ t: 'fx', k: FX[k][0], x: k + '!', e: FX[k][1] }); }
    },
    /** 피 뺏기: 다른 사람마다 n장씩 (보통 피 먼저) */
    steal(S, seat, n, ev) {
      for (let o = 0; o < S.n; o++) {
        if (o === seat) continue;
        for (let k = 0; k < n; k++) {
          const ps = S.cap[o].filter(c => c.k === 'p').sort((a, b) => a.v - b.v); if (!ps.length) break;
          const c = ps[0]; S.cap[o] = S.cap[o].filter(x => x.id !== c.id); S.cap[seat].push(c);
          ev.push({ t: 'float', s: o, x: '피 -' + c.v, c: 'bad' });
        }
      }
    },
    /** 정산: 이긴 사람 점수 × 배수, 진 사람마다 피박·광박·고박 */
    settle(S) {
      const n = S.n, pts = new Array(n).fill(0), lines = [];
      if (S.nagari || S.winner < 0) return { pts, lines: ['나가리 — 다음 판 점수 2배'], base: 0 };
      const w = S.winner, sw = hwScoreS(S, w);
      let base, mult = S.carry;
      if (S.instant) { base = S.instant.pts; lines.push(`${S.instant.why} ${base}점`); }
      else {
        const g = S.go[w]; base = sw.total + Math.min(g, 2);
        lines.push(`${sw.parts.map(p => `${p[0]} ${p[1]}`).join(' · ')}${g ? ` · ${g}고 +${Math.min(g, 2)}` : ''}`);
        if (g >= 3) { mult *= Math.pow(2, g - 2); lines.push(`${g}고 ×${Math.pow(2, g - 2)}`); }
        if (S.shake[w]) { mult *= Math.pow(2, S.shake[w]); lines.push(`흔들기·폭탄 ×${Math.pow(2, S.shake[w])}`); }
        if (sw.yeol >= 7) { mult *= 2; lines.push('멍따 ×2'); }
      }
      if (S.carry > 1) lines.push(`나가리 이월 ×${S.carry}`);
      const owe = new Array(n).fill(0);
      for (let o = 0; o < n; o++) {
        if (o === w) continue;
        let m = mult; const so = hwScoreS(S, o), tags = [];
        if (!S.instant && sw.piPts && hwPiCount(S.cap[o], so.gjAsPi) <= cfg.pibak) { m *= 2; tags.push('피박'); }
        if (!S.instant && sw.gwangPts && !S.cap[o].some(c => c.k === 'g')) { m *= 2; tags.push('광박'); }
        if (S.go[o] > 0 && cfg.gobak === 'x2') { m *= 2; tags.push('고박'); }
        owe[o] = base * m; if (tags.length) lines.push(`${S.names[o]}: ${tags.join('·')}`);
      }
      // 고스톱: 고를 불렀다가 진 사람이 혼자 다 물어냄 (독박)
      if (cfg.gobak === 'dok') { const gb = owe.findIndex((v, o) => o !== w && S.go[o] > 0); if (gb >= 0) { const sum = owe.reduce((a, b) => a + b, 0); owe.fill(0); owe[gb] = sum; lines.push(`${S.names[gb]} 고박 독박`); } }
      for (let o = 0; o < n; o++) { pts[o] -= owe[o]; pts[w] += owe[o]; }
      return { pts, lines, base };
    },
    result(S) {
      const st = this.settle(S), order = st.pts.map((p, i) => i).sort((a, b) => st.pts[b] - st.pts[a]);
      return { places: order, draw: !!S.nagari, nagari: !!S.nagari, pts: st.pts, scores: st.pts, note: st.lines.join('<br>'), winner: S.winner };
    },
    /* ---------- AI (남의 손패·더미는 안 봄) ---------- */
    ai(S, seat, pr, lv) { if (pr.type === 'gj') return { t: 'gj', pi: hwGjBest(S, seat) }; return hwAi(this, S, seat, pr, lv); },
    view(S, seat) {
      return { n: S.n, hand: S.hands[seat].slice(), handN: S.hands.map(h => h.length), floor: S.floor.slice(), deckN: S.deck.length, cap: S.cap, turn: S.turn, phase: S.phase,
        pick: S.phase === 'pick' && S.turn === seat ? S.pend.opts : null, go: S.go, shake: S.shake, ppeok: S.ppeok, ppeokN: S.ppeokN, bombSkip: S.bombSkip[seat], over: S.over, winner: S.winner,
        last: S.last, flipped: S.flipped || null, limbo: S.limbo, target: cfg.target, sc: S.cap.map((c, i) => hwScoreS(S, i)), gj: S.gj.slice(), gjOpt: S.phase === 'gj' && S.turn === seat ? [hwScoreWith(S.cap[seat], false).total, hwScoreWith(S.cap[seat], true).total] : null, carry: S.carry, sun: S.sun };
    },
  };
  return H;
}

/* ---------- AI ---------- */
function hwVal1(c) { return c.k === 'g' ? 6 : c.k === 'y' ? (c.bird ? 4 : c.gj ? 3 : 2.4) : c.k === 't' ? (c.set === 'bi' ? 1.6 : 2.6) : c.v === 2 ? 2.4 : 1.2; }
/** 이 패들을 내가 가져갈 때 가치 (내가 모은 것·상대가 노리는 것 반영) */
function hwGain(cards, mine, opps, lv) {
  let v = 0;
  const has = (f) => mine.filter(f).length;
  for (const c of cards) {
    let x = hwVal1(c);
    if (lv >= 1) {
      if (c.k === 'g') x += has(z => z.k === 'g') * 1.5;
      if (c.k === 'y' && c.bird) x += has(z => z.bird) * 2;
      if (c.k === 't' && c.set !== 'bi') x += has(z => z.k === 't' && z.set === c.set) * 1.8;
      if (c.k === 'p') x += has(z => z.k === 'p') >= 7 ? .6 : 0;
    }
    if (lv >= 2) for (const o of opps) { // 상대 족보 막기
      if (c.k === 'g' && o.filter(z => z.k === 'g').length >= 2) x += 2.5;
      if (c.bird && o.filter(z => z.bird).length >= 2) x += 4;
      if (c.k === 't' && c.set !== 'bi' && o.filter(z => z.k === 't' && z.set === c.set).length >= 2) x += 3.5;
    }
    v += x;
  }
  return v;
}
function hwAi(H, S, seat, pr, lv) {
  const mine = S.cap[seat], opps = S.cap.filter((_, i) => i !== seat), hand = S.hands[seat];
  if (pr.type === 'pick') { const opts = S.pend.opts; if (lv === 0) return { t: 'pick', id: RNG.pick(opts).id }; return { t: 'pick', id: opts.slice().sort((a, b) => hwGain([b], mine, opps, lv) - hwGain([a], mine, opps, lv))[0].id }; }
  if (pr.type === 'go') {
    const my = hwScore(mine), left = hand.length, cfg = H.cfg;
    const os = opps.map(o => hwScore(o)), oppMax = Math.max(...os.map(o => o.total));
    if (lv === 0) return { t: 'go', go: RNG.chance(.5) && left >= 1 };
    // 상대가 거의 났거나 족보 직전이면 스톱
    const near = opps.some(o => o.filter(z => z.k === 'g').length >= 2 || o.filter(z => z.bird).length >= 2 || ['hong', 'cheong', 'cho'].some(st => o.filter(z => z.k === 't' && z.set === st).length >= 2));
    const danger = oppMax >= cfg.target - (lv >= 2 ? 3 : 2) || (lv >= 2 && near && oppMax >= cfg.target - 5);
    // 지금 상대가 피박·광박이면 확정해 두는 편이 이득
    const bonus = lv >= 2 && opps.some((o, i) => (my.piPts && hwPiCount(o, os[i].gjAsPi) <= cfg.pibak) || (my.gwangPts && !o.some(z => z.k === 'g')));
    const room = left >= (lv >= 2 ? 3 : 4) && S.go[seat] < (lv >= 2 ? 3 : 2);
    return { t: 'go', go: room && !danger && !(bonus && left <= 4) };
  }
  if (S.bombSkip[seat]) return { t: 'flip' };
  // 내가 볼 수 없는 패 = 더미 + 남의 손패 (어느 쪽인지는 모름)
  const kc = {}; for (const c of [...hand, ...S.floor, ...S.cap.flat(), ...(S.limbo || [])]) { const k = hwKey(c); kc[k] = (kc[k] || 0) + 1; }
  const unseen = hwNewDeckCache().filter(c => { const k = hwKey(c); if (kc[k]) { kc[k]--; return false; } return true; });
  const U = unseen.length || 1, oppH = S.hands.reduce((x, h, i) => i === seat ? x : x + h.length, 0);
  const unM = m => unseen.filter(c => c.m === m).length;
  const gain = cs => hwGain(cs, mine, opps, lv);
  /** 바닥에 남긴 패를 상대가 가져갈 위험 */
  const expose = fl => { let r = 0; const by = {}; fl.forEach(c => (by[c.m] = by[c.m] || []).push(c)); for (const m in by) { const k = unM(+m); if (!k) continue; const p = Math.min(1, k * (oppH / Math.max(1, S.n - 1)) / U); r += p * hwGainFor(by[m], opps, mine, lv); } return r; };
  const evalPlay = (c, bomb, shake) => {
    const same = hand.filter(x => x.m === c.m), fm = S.floor.filter(x => x.m === c.m);
    let v = 0, fl = S.floor.slice(), captured = [];
    if (bomb) { captured = [...same, ...fm]; fl = fl.filter(x => x.m !== c.m); v += gain(captured) + 2.5 * (S.n - 1) + 3; }
    else if (fm.length === 0) { fl.push(c); }
    else if (fm.length === 3) { captured = [c, ...fm]; fl = fl.filter(x => x.m !== c.m); v += gain(captured) + 1.5 * (S.n - 1); }
    else { const take = fm.slice().sort((a, b) => gain([b]) - gain([a]))[0]; captured = [c, take]; fl = fl.filter(x => x.id !== take.id); v += gain(captured); }
    if (lv >= 1) { // 더미 뒤집기 기대값 (남은 패 중 무엇이 나올지는 모름)
      let e = 0;
      for (const u of unseen) {
        if (u.m === c.m && !bomb && fm.length !== 3) {
          if (fm.length === 0) e += gain([c, u]) + 1.2 * (S.n - 1);            // 쪽
          else if (fm.length === 1) e -= gain(captured) + 1;                     // 뻑: 잡은 걸 도로 놓음
          else e += gain([u, ...fm.filter(x => !captured.includes(x))]) + 1.2 * (S.n - 1); // 따닥
          continue;
        }
        const um = fl.filter(x => x.m === u.m);
        if (um.length) e += gain([u, um.slice().sort((a, b) => gain([b]) - gain([a]))[0]]) * (um.length === 3 ? 1.6 : 1);
      }
      v += e / U;
    }
    if (lv >= 2) v -= expose(fl) * .8;
    else if (fm.length === 0) v -= hwVal1(c) * .4;
    if (shake) v += 2.2; // 이기면 2배
    if (lv >= 1 && same.length >= 2 && fm.length === 0 && !bomb) v -= 1; // 같은 달은 모아 두었다 몰아 먹기
    return v;
  };
  let best = null;
  for (const c of hand) {
    const same = hand.filter(x => x.m === c.m), fm = S.floor.filter(x => x.m === c.m), cands = [];
    if (same.length === 3 && fm.length === 1 && lv >= 1) cands.push({ a: { t: 'play', id: c.id, bomb: true }, v: evalPlay(c, true) });
    const sh = same.length === 3 && fm.length === 0 && lv >= 1;
    cands.push({ a: { t: 'play', id: c.id, shake: sh }, v: evalPlay(c, false, sh) });
    for (const o of cands) { const r = lv === 0 ? (fm.length ? gain([c, fm[0]]) : 0) + RNG.float() * 5 : o.v + RNG.float() * .25; if (!best || r > best.r) best = { r, a: o.a }; }
  }
  if (!best) return { t: 'flip' };
  return best.a;
}

/** 상대 입장에서의 가치 (상대가 가져가면 잃는 것) */
function hwGainFor(cards, who, me, lv) { let v = 0; for (const o of who) v = Math.max(v, hwGain(cards, o, [me], lv)); return v; }
let HW_REF = null;
const hwKey = c => c.m + c.k + (c.v || '');
/** 48장 목록(내용만) — 아직 보지 못한 패를 셀 때 사용 */
function hwNewDeckCache() { if (!HW_REF) HW_REF = hwNewDeck(); return HW_REF; }

/* ---------- 기계 신: 더미 순서와 상대 손패를 다 알고, 실제 AI 정책으로 끝까지 해 봄 ---------- */
function hwClone(S) {
  const C = JSON.parse(JSON.stringify(Object.assign({}, S, { pend: null, _ev: null })));
  if (S.pend) { C.pend = { opts: S.pend.opts.map(o => C.floor.find(f => f.id === o.id) || o), resume: null }; }
  return C;
}
function hwPlayout(H, S, me, first) {
  // pick 단계 resume 함수는 복제할 수 없어서 고르기 전 상태에서만 시뮬레이션
  const C = hwClone(S); let a = first, guard = 0;
  if (C.phase === 'pick') return null;
  while (!C.over && guard++ < 400) {
    const pr = H.next(C); if (!pr) break;
    const act = a || H.ai(C, pr.seat, pr, 2); a = null;
    if (H.act(C, pr.seat, act) === false) { const alt = H.ai(C, pr.seat, pr, 1); if (H.act(C, pr.seat, alt) === false) break; }
  }
  return H.settle(C).pts[me];
}
/** 국진: 지금 점수가 높은 쪽, 같으면 피가 7장 넘으면 쌍피 */
function hwGjBest(S, i) { const a = hwScoreWith(S.cap[i], false).total, b = hwScoreWith(S.cap[i], true).total; return b > a || (b === a && hwPiCount(S.cap[i], false) >= 7); }
function hwDxm(H, S, me, pr) {
  if (!pr || pr.seat !== me) return null;
  if (pr.type === 'gj') return { rec: { t: 'gj', pi: hwGjBest(S, me) }, hands: S.hands.map((h, i) => i === me ? null : h.slice()) };
  if (pr.type === 'pick') { // 고르기: 남은 판을 직접 이어 보기 어려워 즉시 가치 + 다음 뒤집기 결과로 판단
    const opts = S.pend.opts, nx = S.deck[0];
    const sc = o => hwGain([o], S.cap[me], S.cap.filter((_, i) => i !== me), 2) + (nx && nx.m === o.m ? 3 : 0);
    const b = opts.slice().sort((x, y) => sc(y) - sc(x))[0];
    return { rec: { pick: b.id }, next: nx, hands: S.hands.map((h, i) => i === me ? null : h.slice()) };
  }
  const acts = [];
  if (pr.type === 'go') acts.push({ t: 'go', go: true }, { t: 'go', go: false });
  else {
    if (S.bombSkip[me]) acts.push({ t: 'flip' });
    else for (const c of S.hands[me]) {
      const same = S.hands[me].filter(x => x.m === c.m), fm = S.floor.filter(x => x.m === c.m);
      acts.push({ t: 'play', id: c.id }); if (same.length === 3 && fm.length === 0) acts.push({ t: 'play', id: c.id, shake: true });
      if (same.length === 3 && fm.length === 1) acts.push({ t: 'play', id: c.id, bomb: true });
    }
  }
  let best = null;
  for (const a of acts) { const v = hwPlayout(H, S, me, a); if (v == null) continue; if (!best || v > best.v) best = { a, v }; }
  return best ? { rec: best.a, v: best.v, next: S.deck[0] || null, hands: S.hands.map((h, i) => i === me ? null : h.slice()) } : { hands: S.hands.map((h, i) => i === me ? null : h.slice()), next: S.deck[0] || null };
}

/* ---------- 화면 ---------- */
function hwCapHTML(cards, size, sc) {
  const grp = k => cards.filter(c => c.k === k), pi = hwPiCount(cards, sc && sc.gjAsPi);
  const row = (k, lb, list) => list.length ? `<div class="hc-g k-${k}">${list.map(c => HW(c, size)).join('')}<b>${lb} ${k === 'p' ? pi : list.length}</b></div>` : '';
  return `<div class="hw-cap">${row('g', '광', grp('g'))}${row('y', '열', grp('y'))}${row('t', '띠', grp('t'))}${row('p', '피', grp('p'))}</div>`;
}
function hwRender(H, V, ui) {
  const me = V.me, n = V.n, L = ui.local; const myTurn = !!V.prompt && V.prompt.type === 'play';
  const D = V.dxm, rec = D && D.rec;
  // 바닥: 달별로 묶기
  const byM = {}; V.floor.forEach(c => (byM[c.m] = byM[c.m] || []).push(c));
  const months = Object.keys(byM).map(Number).sort((a, b) => a - b);
  const handMs = new Set(V.hand.map(c => c.m));
  const lastIds = new Set(V.last ? V.last.ids : []);
  const floor = months.map(m => `<div class="hf-g${myTurn && handMs.has(m) ? ' can' : ''}${V.ppeok.some(p => p.m === m) ? ' ppeok' : ''}">${byM[m].map(c => HW(c, 'f', { act: V.pick && V.pick.some(p => p.id === c.id) ? { t: 'pick', id: c.id } : null, cls: (V.pick && V.pick.some(p => p.id === c.id) ? 'pickable' : '') + (rec && rec.pick === c.id ? ' dxrec' : '') })).join('')}</div>`).join('');
  const scoreBox = (i, big) => {
    const sc = V.sc[i], b = [V.go[i] ? `<i class="badge gold">${V.go[i]}고</i>` : '', V.shake[i] ? `<i class="badge red">×${Math.pow(2, V.shake[i])}</i>` : '', V.ppeokN && V.ppeokN[i] ? `<i class="badge pink">뻑${V.ppeokN[i]}</i>` : ''].join('');
    return `<div class="hw-sc${big ? ' big' : ''}${sc.total >= V.target ? ' hot' : ''}"><b>${sc.total}</b><small>점</small>${b}</div>`;
  };
  const oppSeat = i => {
    const xray = V.dxm && V.dxm.hands && V.dxm.hands[i] ? `<div class="hw-xray">${V.dxm.hands[i].slice().sort((a, b) => a.m - b.m).map(c => HW(c, 'c', { cls: 'xray' })).join('')}</div>` : '';
    return `<div class="hw-opp${V.turn === i && !V.over ? ' turn' : ''}" data-seat="${i}"><div class="hw-who"><span class="av">${img(V.P[i].av)}</span><span class="nm">${esc(V.P[i].name)}</span><span class="hn">${HW(null, 'c')}×${V.handN[i]}</span></div>${scoreBox(i)}<div class="hw-oc">${xray}${hwCapHTML(V.cap[i], 'c', V.sc[i])}</div></div>`;
  };
  const opps = others(V, n).map(oppSeat).join('');
  const sel = L.sel && V.hand.find(c => c.id === L.sel);
  const hand = V.hand.slice().sort((a, b) => a.m - b.m || 'gytp'.indexOf(a.k) - 'gytp'.indexOf(b.k)).map(c => {
    const can = myTurn && !V.bombSkip;
    const match = V.floor.some(f => f.m === c.m);
    const recC = rec && rec.t === 'play' && rec.id === c.id;
    return HW(c, 'h', { ui: can ? 'sel:' + c.id : null, cls: `${match ? 'match' : ''}${sel && sel.id === c.id ? ' sel' : ''}${recC ? ' dxrec' : ''}` });
  }).join('');
  const myS = V.sc[me];
  const msg = V.over ? (V.winner >= 0 ? `${esc(V.P[V.winner].name)} 승리!` : '나가리') : V.prompt ? (V.prompt.type === 'pick' ? '가져갈 패를 고르세요' : V.prompt.type === 'go' ? `${myS.total}점! 고? 스톱?` : V.bombSkip ? '폭탄 뒤 차례: 더미를 뒤집으세요' : '패를 <b>끌어서</b> 바닥에 놓거나 두 번 누르세요') : waitMsg(V);
  const floorHTML = months.map(m => `<div class="hf-g${myTurn && handMs.has(m) ? ' can' : ''}${sel && sel.m === m ? ' tgt' : ''}${V.ppeok.some(p => p.m === m) ? ' ppeok' : ''}" data-m="${m}">${byM[m].map(c => HW(c, 'f', { act: V.pick && V.pick.some(p => p.id === c.id) ? { t: 'pick', id: c.id } : null, cls: (V.pick && V.pick.some(p => p.id === c.id) ? 'pickable' : '') + (rec && rec.pick === c.id ? ' dxrec' : '') + (lastIds.has(c.id) ? ' new' : '') })).join('')}</div>`).join('');
  const table = `<div class="hw-wrap n${n}">
    <div class="hw-opps">${opps}</div>
    <div class="hw-mid"><div class="hw-deck">${HW(null, 'f')}<small>${V.deckN}</small>${V.flipped ? `<div class="hw-flip">${HW(V.flipped, 'f')}</div>` : ''}</div><div class="hw-floor">${floorHTML || '<span class="hw-empty">바닥이 비었어요</span>'}</div><div class="msg">${msg}</div></div>
    <div class="hw-mine${V.turn === me && !V.over ? ' turn' : ''}" data-seat="${me}">${scoreBox(me, true)}${hwCapHTML(V.cap[me], 'c', myS)}${myS.parts.length ? `<div class="hw-parts">${myS.parts.map(p => `<i>${p[0]} <b>${p[1]}</b></i>`).join('')}</div>` : ''}</div>
    <div class="hw-hand" style="--hn:${Math.max(7, V.hand.length)}">${hand}</div></div>`;
  let bar = '';
  const dx = hwDxmBox(V);
  if (V.prompt && V.prompt.type === 'gj') {
    const gjc = V.cap[me].find(c => c.gj), o = V.gjOpt || [0, 0], r = rec && rec.t === 'gj';
    bar = dx + `<div class="hint-line">${gjc ? HW(gjc, 'f') : ''}<br><b>국진</b>(9월 술잔)을 어떻게 쓸까요?</div>` + btn('열끗으로', { t: 'gj', pi: false }, 'orange' + (r && !rec.pi ? ' hint' : ''), { big: true, sub: `지금 ${o[0]}점` }) + btn('쌍피로', { t: 'gj', pi: true }, 'green' + (r && rec.pi ? ' hint' : ''), { big: true, sub: `지금 ${o[1]}점` });
  } else if (V.prompt && V.prompt.type === 'go') {
    const r = rec && rec.t === 'go';
    bar = dx + btn('고!', { t: 'go', go: true }, 'pink' + (r && rec.go ? ' hint' : ''), { big: true, sub: `${V.go[me] + 1}고` }) + btn('스톱', { t: 'go', go: false }, 'yellow' + (r && !rec.go ? ' hint' : ''), { big: true, sub: `${myS.total}점으로 끝내기` });
  } else if (V.prompt && V.prompt.type === 'pick') bar = dx + `<div class="hint-line">바닥에서 <b>가져갈 패</b>를 누르세요</div>` + V.pick.map(c => btn(hwName(c), { t: 'pick', id: c.id }, 'white' + (rec && rec.pick === c.id ? ' hint' : ''))).join('');
  else if (myTurn) {
    if (V.bombSkip) bar += btn('더미 뒤집기', { t: 'flip' }, 'yellow', { big: true, sub: `폭탄 차례 ${V.bombSkip}번` });
    if (sel) {
      const same = V.hand.filter(x => x.m === sel.m), fm = V.floor.filter(x => x.m === sel.m);
      bar += `<div class="hint-line">${hwName(sel)} ${fm.length ? `→ 바닥 ${fm.length}장과 짝` : '→ 바닥에 놓기'}</div>`;
      if (same.length === 3 && fm.length === 1) bar += btn('폭탄!', { t: 'play', id: sel.id, bomb: true }, 'red' + (rec && rec.bomb ? ' hint' : ''), { sub: '3장 한꺼번에 · ×2' });
      if (same.length === 3 && fm.length === 0) bar += btn('흔들고 내기', { t: 'play', id: sel.id, shake: true }, 'purple' + (rec && rec.shake ? ' hint' : ''), { sub: '점수 ×2' });
      bar += btn('내기', { t: 'play', id: sel.id }, 'yellow', { big: true });
    } else bar += `<div class="hint-line">패를 <b>끌어서 바닥에</b> 놓거나<br>눌러 고르고 <b>한 번 더</b> 누르면 내요</div>`;
    bar = dx + bar;
  } else bar = `<div class="hint-line">${waitMsg(V)}</div>`;
  return { table, bar };
}
function hwDxmBox(V) {
  const d = V.dxm; if (!d || !V.prompt) return '';
  let h = d.next ? `다음 더미: <b>${hwName(d.next)}</b><br>` : '';
  const r = d.rec;
  if (!r) return dxmBox(d, h + '상대 패가 다 보여요');
  if (r.pick) h += '빛나는 패를 가져가세요';
  else if (r.t === 'gj') h += `국진은 <b>${r.pi ? '쌍피' : '열끗'}</b>로 쓰는 게 좋아요`;
  else if (r.t === 'go') h += r.go ? `<b>고!</b> 끝까지 해 보면 <b>${d.v > 0 ? '+' : ''}${d.v}점</b>` : `<b>스톱</b>이 최선 (${d.v > 0 ? '+' : ''}${d.v}점)`;
  else if (r.t === 'flip') h += '더미를 뒤집으세요';
  else h += `빛나는 패${r.bomb ? '로 <b>폭탄</b>' : r.shake ? '를 <b>흔들고</b>' : '를'} 내세요 → 끝까지 해 보면 <b>${d.v > 0 ? '+' : ''}${d.v}점</b>`;
  return dxmBox(d, h);
}
function hwOnUi(H, n, t, ui, V) {
  if (n.startsWith('sel:')) {
    const id = n.slice(4), c = V.hand.find(x => x.id === id); if (!c) return;
    const same = V.hand.filter(x => x.m === c.m), fm = V.floor.filter(x => x.m === c.m);
    const special = same.length === 3 && fm.length <= 1;
    if (ui.local.sel === id && !special) { ui.local.sel = null; ui.send({ t: 'play', id }); return; }
    if (ui.local.sel === id && special) return;
    ui.local.sel = id; Sound.play('click'); ui.rerender();
  }
}

/** 손패를 끌어서 바닥 쪽에 놓으면 냄 (흔들기·폭탄을 고를 수 있는 패는 골라 두고 버튼으로) */
let hwNoClick = 0;
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { if (performance.now() < hwNoClick) { e.stopPropagation(); e.preventDefault(); } }, true);
function hwBindDrag(V, ui) {
  const hand = document.querySelector('#table .hw-hand'); if (!hand || !(V.prompt && V.prompt.type === 'play') || V.bombSkip) return;
  hand.querySelectorAll('.hw[data-cid]').forEach(card => {
    card.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const id = card.dataset.cid, c = V.hand.find(x => x.id === id); if (!c) return;
      const r = card.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let ghost = null, moved = false;
      const grp = document.querySelector(`#table .hf-g[data-m="${c.m}"]`), floor = document.querySelector('#table .hw-mid');
      const over = ev => ev.clientY < hand.getBoundingClientRect().top - 6;
      const mv = ev => {
        if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 9) return;
        if (!moved) { moved = true; ghost = card.cloneNode(true); ghost.className += ' hw-ghost'; ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px'; document.body.appendChild(ghost); card.classList.add('dragging'); if (grp) grp.classList.add('tgt'); }
        ghost.style.transform = `translate(${(ev.clientX - r.width / 2).toFixed(1)}px,${(ev.clientY - r.height * .62).toFixed(1)}px) rotate(${((ev.clientX - x0) * .05).toFixed(1)}deg)`;
        if (floor) floor.classList.toggle('drop', over(ev));
      };
      const up = ev => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        if (!moved) return;
        hwNoClick = performance.now() + 350;
        if (ghost) ghost.remove(); card.classList.remove('dragging'); if (grp) grp.classList.remove('tgt'); if (floor) floor.classList.remove('drop');
        if (ev.type === 'pointercancel' || !over(ev)) return;
        const same = V.hand.filter(x => x.m === c.m), fm = V.floor.filter(x => x.m === c.m);
        if (same.length === 3 && fm.length <= 1) { ui.local.sel = id; Sound.play('click'); ui.rerender(); UI.toast('흔들기·폭탄을 고를 수 있어요'); return; }
        ui.local.sel = null; Sound.play('card'); ui.send({ t: 'play', id });
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  });
}

/* ---------- 두 게임 등록 ---------- */
GAMES.gostop = makeHwatu({ id: 'gostop', name: '고스톱', icon: '1f3b4', color: 'red', tag: '3인 · 화투', n: 3, hand: 7, floor: 6, target: 3, pibak: 5, gobak: 'dok', chongtong: 5, threePpeok: 5 });
GAMES.matgo = makeHwatu({ id: 'matgo', name: '맞고', icon: '1f3b4', color: 'orange', tag: '2인 · 화투', n: 2, hand: 10, floor: 8, target: 7, pibak: 7, gobak: 'x2', chongtong: 10, threePpeok: 10 });
for (const id of ['gostop', 'matgo']) {
  const H = GAMES[id];
  H.render = (V, ui) => hwRender(H, V, ui);
  H.onUi = (n, t, ui, V) => hwOnUi(H, n, t, ui, V);
  H.dxm = (S, me, pr) => hwDxm(H, S, me, pr);
  H.afterRender = (V, ui) => { if (!V.prompt || V.prompt.type !== 'play') ui.local.sel = null; hwBindDrag(V, ui); };
}
