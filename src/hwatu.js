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
/* 보너스패(조커): 한게임식 — 맞고(2인) 쌍피·쓰리피 1장씩, 고스톱(3인 이상) 쌍피 2장 + 쓰리피 1장
   · 손에서 내면 바로 내 것 + 상대 피 1장씩 받고, 더미에서 한 장 가져와 한 번 더 냄
   · 더미에서 뒤집히면 내가 낸 패 위에 얹고 한 장 더 뒤집음 (낸 패를 먹으면 같이 먹고, 뻑이면 묶여서 바닥에 남음)
   · 처음 바닥에 깔리면 선이 가져가고 더미에서 채움 */
function hwBonusCards(n) { return (n <= 2 ? [2, 3] : [2, 2, 3]).map(v => ({ id: cardId(), m: 0, k: 'p', v, bonus: 1 })); }
const hwName = c => c.bonus ? `보너스 ${c.v === 3 ? '쓰리피' : '쌍피'}` : `${c.m}월 ${c.k === 'p' && c.v === 2 ? '쌍피' : c.k === 't' ? ({ hong: '홍단', cheong: '청단', cho: '초단', bi: '띠' })[c.set] : HW_KIND[c.k]}`;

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
  if (c.dummy) return `<div class="${cls} bombd"${at}><span>${img('1f4a3')}</span><small>폭탄</small></div>`;
  if (c.bonus) return `<div class="${cls} bonus v${c.v}"${at}><span class="bn-top">BONUS</span><span class="bn-v">${c.v}</span><span class="bn-t">${c.v === 3 ? '쓰리피' : '쌍피'}</span><span class="bn-star">★</span></div>`;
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
/** 인원별 규칙: 2인 = 맞고식(10장·7점), 3인 = 기본, 4~5인 = 3인 규칙 + 광 팔기 */
const HW_SETS = {
  2: { hand: 10, floor: 8, target: 7, pibak: 7, gobak: 'x2', chongtong: 10, threePpeok: 10 },
  3: { hand: 7, floor: 6, target: 3, pibak: 5, gobak: 'dok', chongtong: 5, threePpeok: 5 },
};
const hwDummy = () => ({ id: cardId(), dummy: 1, m: 0, k: 'x' });
const HW_ANIM = 1150; // 착(내기) → 착(뒤집기) → 먹기 연출 시간
function makeHwatu(cfg) {
  const H = {
    id: cfg.id, name: cfg.name, icon: cfg.icon, color: cfg.color, minP: cfg.minP, maxP: cfg.maxP, hidden: true, ready: true,
    tag: cfg.tag, goal: cfg.goal, payout: '점수 × 점당 코인', perPoint: true, cfg,
    setup(P, o) {
      const n = P.length, R = HW_SETS[Math.min(3, n)];
      for (let tries = 0; tries < 50; tries++) {
        const deck = RNG.shuffle(hwNewDeck().concat(hwBonusCards(n))), hands = [], floor = [];
        for (let i = 0; i < n; i++) hands.push(deck.splice(0, R.hand));
        floor.push(...deck.splice(0, R.floor));
        // 바닥에 같은 달 4장이 깔리면 다시 섞음
        const fm = {}; floor.forEach(c => fm[c.m] = (fm[c.m] || 0) + 1);
        if (Object.values(fm).some(v => v >= 4)) continue;
        const sun = o.sun != null && o.sun < n ? o.sun : -1;
        const S = { n, rule: R, deck, hands, floor, cap: hands.map(() => []), turn: sun, sun, phase: 'play', pend: null, go: hands.map(() => 0), goAt: hands.map(() => 0),
          shake: hands.map(() => 0), ppeok: [], ppeokN: hands.map(() => 0), over: false, winner: -1, nagari: false, carry: o.carry || 1,
          last: null, mark: null, limbo: [], lv: P.map(p => p.level ?? 1), names: P.map(p => p.name), firstTurn: true, instant: null, gj: hands.map(() => null),
          out: hands.map(() => false), sold: hands.map(() => 0), soldCards: hands.map(() => []), sitCards: [], human: P.map(p => p.kind !== 'ai'), wish: hands.map(() => null), bon: {}, mission: hwPickMission() };
        if (sun < 0) { // 첫 판: 엎어 둔 패를 한 장씩 뽑아 선을 정함 (밤일낮장)
          const h = new Date().getHours(), day = h >= 6 && h < 18, cards = RNG.shuffle(hwNewDeck()).slice(0, Math.max(6, n + 3));
          S.phase = 'sunpick'; S.turn = 0; S.spick = { cards, by: cards.map(() => -1), q: P.map((_, i) => i), day, win: -1 };
          S._ev = [{ t: 'sfx', n: 'shuffle' }, { t: 'toast', x: day ? '선 뽑기: 낮이라 높은 달이 선 (낮장)' : '선 뽑기: 밤이라 낮은 달이 선 (밤일)' }];
          return S;
        }
        S._ev = [{ t: 'sfx', n: 'shuffle' }, { t: 'banner', x: `${P[sun].name} 선!` }];
        this.begin(S, S._ev);
        return S;
      }
      throw new Error('deal failed');
    },
    /** 총통: 손에 같은 달 4장 (치는 사람만) */
    chong(S, ev) {
      for (let i = 0; i < S.n; i++) {
        if (S.out[i]) continue;
        const hm = {}; S.hands[i].forEach(c => { if (!c.bonus && !c.dummy) hm[c.m] = (hm[c.m] || 0) + 1; });
        if (Object.values(hm).some(v => v === 4)) { S.instant = { seat: i, why: '총통', pts: S.rule.chongtong }; S.over = true; S.winner = i; ev.push({ t: 'banner', x: `${S.names[i]} 총통!`, c: 'good' }); return; }
      }
    },
    /** 선이 정해진 뒤: 4~5명이면 광 팔기, 아니면 바로 시작 */
    /** 처음 바닥에 깔린 보너스패는 선이 가져가고, 빈자리는 더미에서 채움 */
    floorBonus(S, ev) {
      const got = [];
      for (let g = 0; g < 12; g++) {
        const b = S.floor.filter(c => c.bonus); if (!b.length) break;
        S.floor = S.floor.filter(c => !c.bonus); got.push(...b);
        b.forEach(() => { const d = S.deck.shift(); if (d) S.floor.push(d); });
      }
      if (got.length && S.sun >= 0) { S.cap[S.sun].push(...got); ev.push({ t: 'toast', x: `바닥에 깔린 보너스패 ${got.length}장은 선(${S.names[S.sun]})이 가져가요` }, { t: 'float', s: S.sun, x: `보너스 +${got.reduce((a, c) => a + c.v, 0)}피`, c: 'good' }); }
    },
    begin(S, ev) {
      S.turn = S.sun;
      this.floorBonus(S, ev);
      if (S.n > 3) { S.phase = 'sell'; S.wish = S.out.map(() => null); ev.push({ t: 'toast', x: `${S.n}명이라 ${S.n - 3}명은 광을 팔고 쉬어요 · 각자 골라요` }); return; }
      S.phase = 'play'; this.chong(S, ev);
    },
    sellSeats(S) { const r = []; for (let k = 1; k < S.n; k++) r.push((S.sun + k) % S.n); return r; },
    /** 모두(선 빼고) 동시에 고른 뒤 정리: 원하는 사람이 많으면 사람 → 선 다음 순서로, 모자라면 AI → 뒤 순서부터 쉼 */
    sellResolve(S, ev) {
      const need = S.n - 3, order = this.sellSeats(S);
      const want = order.filter(s => S.wish[s]), rest = order.filter(s => !S.wish[s]);
      let sit;
      if (want.length >= need) sit = want.slice().sort((a, b) => (S.human[b] - S.human[a]) || order.indexOf(a) - order.indexOf(b)).slice(0, need);
      else sit = want.concat(rest.slice().sort((a, b) => (S.human[a] - S.human[b]) || order.indexOf(b) - order.indexOf(a)).slice(0, need - want.length));
      for (const s of order) {
        if (sit.includes(s)) this.sitOut(S, s, ev, !S.wish[s]);
        else ev.push({ t: 'say', s, x: S.wish[s] ? '자리가 남아서 칠게요' : '칠게요!' });
      }
      this.sellDone(S, ev);
    },
    sitOut(S, s, ev, forced) {
      const g = S.hands[s].filter(c => c.k === 'g');
      S.out[s] = true; S.sold[s] = g.length; S.soldCards[s] = g.map(c => Object.assign({}, c, { id: 'sold-' + c.id })); S.sitCards.push(...S.hands[s]); S.hands[s] = []; // 판 광은 그림만 (더미로 섞인 진짜 패와 id가 겹치지 않게)
      ev.push({ t: 'say', s, x: (forced ? '자리가 없어서 ' : '') + (g.length ? `광 ${g.length}장 팔게요` : '쉴게요') }, { t: 'sfx', n: g.length ? 'coin' : 'click' });
    },
    sellDone(S, ev) {
      S.deck = RNG.shuffle(S.deck.concat(S.sitCards)); S.sitCards = [];
      S.phase = 'play'; S.turn = S.sun;
      const who = []; for (let i = 0; i < S.n; i++) if (!S.out[i]) who.push(S.names[i]);
      ev.push({ t: 'banner', x: `${who.join(' · ')} 시작!` }, { t: 'sfx', n: 'flip' });
      this.chong(S, ev);
    },
    next(S) {
      if (S.over) return null;
      if (S.phase === 'sunpick') return { seat: S.spick.q[0], type: 'sunpick' };
      if (S.phase === 'sunshow') return { type: 'sunshow', race: { seats: [] }, auto: 1900 };
      if (S.phase === 'sell') return { type: 'sell', race: { seats: this.sellSeats(S).filter(s => S.wish[s] == null) } };
      if (S.phase === 'pick') return { seat: S.turn, type: 'pick', opts: { ids: S.pend.opts.map(c => c.id) } };
      if (S.phase === 'go') return { seat: S.turn, type: 'go' };
      if (S.phase === 'gj') return { seat: S.turn, type: 'gj' };
      return { seat: S.turn, type: 'play' };
    },
    think(pr) { return pr.type === 'go' ? 1000 : pr.type === 'pick' ? 600 : pr.type === 'sell' ? 900 : 650; },
    /** 행동 + 연출 정보 (낸 패·뒤집은 패·먹은 패) + 특수 효과 */
    act(S, seat, a) {
      S._fx = null;
      const pre = S.phase === 'sell' || !S.hands[seat] ? null : { floor: S.floor.concat(S.limbo || []), cap: S.cap.map(c => c.slice()), deckN: S.deck.length, hand: S.hands[seat].slice() };
      const ev = this._act(S, seat, a);
      if (ev && ev.length !== undefined) {
        const SP = { '폭탄!': ['bomb', '1f4a3'], '쓸!': ['small', '1f9f9'], '따닥!': ['small', '1f44f'], '쪽!': ['small', '1f48b'] };
        ev.forEach((e, i) => { if ((e.t === 'banner' || e.t === 'float') && SP[e.x]) ev[i] = { t: 'fx', k: SP[e.x][0], x: e.x, e: SP[e.x][1] }; });
        if (S._fx) ev.push(...S._fx);
        if (pre) {
          const now = new Set(S.hands[seat].map(c => c.id)), played = pre.hand.filter(c => !now.has(c.id));
          const flipped = S.deck.length < pre.deckN ? S.flipped : null;
          const had = new Set(pre.cap[seat].map(c => c.id)), got = S.cap[seat].filter(c => !had.has(c.id)).map(c => c.id);
          const onFloor = new Set(S.floor.concat(S.limbo || []).map(c => c.id)), put = [...played, ...(flipped ? [flipped] : [])].filter(c => onFloor.has(c.id)).map(c => c.id);
          if (played.length || flipped || got.length) {
            ev.unshift({ t: 'hws', s: seat, floor: pre.floor, cap: pre.cap, deckN: pre.deckN, played: played.filter(c => !c.dummy), dummy: played.some(c => c.dummy), flipped });
            S.mark = { seat, got, put };
            S._pause = Math.max(S._pause || 0, HW_ANIM);
          }
        }
      }
      S._fx = null; return ev;
    },
    _act(S, seat, a) {
      if (S.over || !a) return false;
      const ev = [];
      if (S.phase === 'sunpick') {
        const P = S.spick, k = a.k | 0;
        if (a.t !== 'sunpick' || seat !== P.q[0] || k < 0 || k >= P.cards.length || P.by[k] >= 0) return false;
        P.by[k] = seat; P.q.shift(); const c = P.cards[k];
        ev.push({ t: 'say', s: seat, x: `${c.m}월` }, { t: 'sfx', n: 'flip' });
        if (!P.q.length) { // 낮엔 높은 달, 밤엔 낮은 달 · 같은 달이면 광 > 열끗 > 띠 > 피 · 그래도 같으면 먼저 뽑은 사람
          const key = s => { const c2 = P.cards[P.by.indexOf(s)]; return (P.day ? c2.m : 13 - c2.m) * 10 + (3 - 'gytp'.indexOf(c2.k)); };
          let w = 0; for (let i = 1; i < S.n; i++) if (key(i) > key(w)) w = i;
          P.win = w; S.sun = w; S.phase = 'sunshow';
          ev.push({ t: 'banner', x: `${S.names[w]} 선!`, c: 'good' }, { t: 'sfx', n: 'good' });
        }
        return ev;
      }
      if (S.phase === 'sunshow') { if (a.t !== 'auto') return false; S.spick = null; ev.push({ t: 'sfx', n: 'shuffle' }); this.begin(S, ev); return ev; }
      if (S.phase === 'sell') {
        if (a.t !== 'sell' || S.out[seat] || seat === S.sun || S.wish[seat] != null) return false;
        S.wish[seat] = !!a.out; ev.push({ t: 'float', s: seat, x: '정했어요', c: 'good' }, { t: 'sfx', n: 'chip' });
        if (this.sellSeats(S).every(s => S.wish[s] != null)) this.sellResolve(S, ev);
        return ev;
      }
      if (seat !== S.turn) return false;
      const R = S.rule;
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
      if (a.t !== 'play') return false;
      const hand = S.hands[seat], c = hand.find(x => x.id === a.id); if (!c) return false;
      S.firstTurn = false;
      if (c.bonus) { // 보너스패: 바로 내 것 + 피 1장씩 받기 → 더미에서 한 장 가져와 한 번 더 냄 (차례 그대로)
        S.hands[seat] = hand.filter(x => x.id !== c.id);
        this.capture(S, seat, [c]);
        ev.push({ t: 'fx', k: 'small', x: `보너스 ${c.v === 3 ? '쓰리피' : '쌍피'}!`, e: '1f0cf' }, { t: 'say', s: seat, x: '보너스!' });
        this.steal(S, seat, 1, ev);
        const d = S.deck.shift(); S.flipped = null;
        if (d) { S.hands[seat].push(d); ev.push({ t: 'float', s: seat, x: '한 장 더!', c: 'good' }); }
        if (!S.hands[seat].length) this.endTurn(S, seat, ev);
        return ev;
      }
      if (c.dummy) { // 폭탄 카드: 손패 대신 더미만 뒤집기
        S.hands[seat] = hand.filter(x => x.id !== c.id);
        ev.push({ t: 'float', s: seat, x: '폭탄 카드', c: 'good' });
        S.step = { kind: 'none' }; this.flip(S, seat, ev); return ev;
      }
      const sameHand = hand.filter(x => !x.dummy && x.m === c.m), fm = S.floor.filter(x => x.m === c.m);
      if (a.bomb) {
        if (sameHand.length !== 3 || fm.length !== 1) return false;
        S.hands[seat] = hand.filter(x => x.dummy || x.m !== c.m);
        S.floor = S.floor.filter(x => x.m !== c.m);
        this.capture(S, seat, [...sameHand, ...fm]); S.shake[seat]++;
        S.hands[seat].push(hwDummy(), hwDummy()); // 3장을 한꺼번에 냈으니 원할 때 쓰는 폭탄 카드 2장
        ev.push({ t: 'banner', x: '폭탄!', c: 'good' }, { t: 'say', s: seat, x: '폭탄!' }, { t: 'sfx', n: 'good' });
        this.steal(S, seat, 1, ev);
        S.step = { kind: 'done' }; this.flip(S, seat, ev); return ev;
      }
      if (a.shake) { if (sameHand.length < 3) return false; S.shake[seat]++; ev.push({ t: 'say', s: seat, x: '흔들고!' }, { t: 'float', s: seat, x: '흔들기 ×2', c: 'good' }); }
      S.hands[seat] = hand.filter(x => x.id !== c.id);
      if (fm.length === 0) { S.floor.push(c); S.step = { kind: 'placed', c }; this.flip(S, seat, ev); }
      else if (fm.length === 1) { S.step = { kind: 'pair', c, f: fm[0] }; this.flip(S, seat, ev); }
      else if (fm.length === 3) { // 뻑 먹기 (자뻑이면 2장씩)
        S.floor = S.floor.filter(x => x.m !== c.m); this.capture(S, seat, [c, ...fm]);
        const pk = S.ppeok.find(p => p.m === c.m); S.ppeok = S.ppeok.filter(p => p.m !== c.m);
        ev.push({ t: 'float', s: seat, x: pk && pk.seat === seat ? '자뻑 먹기!' : '뻑 먹기!', c: 'good' }); this.steal(S, seat, pk && pk.seat === seat ? 2 : 1, ev);
        S.step = { kind: 'done' }; this.flip(S, seat, ev);
      } else { // 바닥에 같은 달 2장 → 고르기
        const opts = this.pickOpts(fm);
        if (opts.length === 1) { S.step = { kind: 'pick', c, f: opts[0], other: fm.find(x => x.id !== opts[0].id) }; this.flip(S, seat, ev); }
        else { S.phase = 'pick'; S.limbo = [c]; S.pend = { opts, resume: (f, e2) => { S.limbo = []; S.step = { kind: 'pick', c, f, other: fm.find(x => x.id !== f.id) }; this.flip(S, seat, e2); } }; }
      }
      return ev;
    },
    /** 고를 필요가 있는지: 두 장 가치가 같으면 아무거나 */
    pickOpts(fm) { const [a, b] = fm; return hwVal1(a) === hwVal1(b) && a.k === b.k ? [a] : fm; },
    flip(S, seat, ev) {
      const st = S.step; let D = S.deck.shift();
      while (D && D.bonus) { // 뒤집은 보너스패: 낸 패 위에 얹고(낸 패가 없으면 바로 내 것) 한 장 더 뒤집기
        if (st.c && (st.kind === 'placed' || st.kind === 'pair' || st.kind === 'pick')) (S.bon[st.c.id] = S.bon[st.c.id] || []).push(D);
        else this.capture(S, seat, [D]);
        ev.push({ t: 'fx', k: 'small', x: `보너스 ${D.v === 3 ? '쓰리피' : '쌍피'}!`, e: '1f0cf' }, { t: 'float', s: seat, x: '한 장 더 뒤집기', c: 'good' });
        D = S.deck.shift();
      }
      if (!D) { // 더미가 다 떨어짐: 낸 패만 처리
        if (st.kind === 'pair' || st.kind === 'pick') { S.floor = S.floor.filter(x => x.id !== st.f.id); this.capture(S, seat, [st.c, st.f]); }
        return this.after(S, seat, ev);
      }
      S.flipped = D;
      const m = st.c ? st.c.m : -1;
      if (st.kind === 'placed' && D.m === m) { // 쪽
        S.floor = S.floor.filter(x => x.id !== st.c.id); this.capture(S, seat, [st.c, D]);
        ev.push({ t: 'float', s: seat, x: '쪽!', c: 'good' }, { t: 'sfx', n: 'good' }); this.steal(S, seat, 1, ev); return this.after(S, seat, ev);
      }
      if (st.kind === 'pair' && D.m === m) { // 뻑
        S.floor.push(st.c, D); S.ppeok.push({ m, seat }); S.ppeokN[seat]++;
        ev.push({ t: 'banner', x: '뻑!', c: 'bad' }, { t: 'say', s: seat, x: '뻑…' }, { t: 'sfx', n: 'bad' });
        if (S.ppeokN[seat] >= 3) { S.instant = { seat, why: '쓰리뻑', pts: S.rule.threePpeok }; S.over = true; S.winner = seat; ev.push({ t: 'banner', x: '쓰리뻑!', c: 'good' }); return; }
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
      const can = sc >= S.rule.target && (S.go[seat] === 0 || sc > S.goAt[seat]);
      if (can) {
        const lastTurn = !this.anyMoves(S);
        if (lastTurn) { S.over = true; S.winner = seat; ev.push({ t: 'banner', x: '마지막 패 · 스톱!' }); return; }
        S.phase = 'go'; S._pause = 450; return;
      }
      this.nextTurn(S, ev);
    },
    anyMoves(S) { return S.hands.some(h => h.length); },
    nextTurn(S, ev) {
      S.phase = 'play'; S.step = null;
      for (let k = 1; k <= S.n; k++) {
        const s = (S.turn + k) % S.n;
        if (S.hands[s].length) { S.turn = s; S._pause = Math.max(S._pause || 0, 380); return; }
      }
      // 아무도 낼 패가 없음 → 나가리
      S.over = true; S.nagari = true; S.winner = -1; ev.push({ t: 'banner', x: '나가리! 다음 판 2배' });
    },
    canGo(S) { return this.anyMoves(S); },
    capture(S, seat, cards) {
      if (S.bon) { const extra = []; for (const c of cards) if (S.bon[c.id]) { extra.push(...S.bon[c.id]); delete S.bon[c.id]; } if (extra.length) cards = cards.concat(extra); } // 얹혀 있던 보너스패도 같이
      const before = S._sim ? null : new Set(hwScoreS(S, seat).parts.map(p => p[0].replace(/ \d+장/, '')));
      S.cap[seat].push(...cards); S.last = { seat, ids: cards.map(c => c.id) };
      if (S._sim) return;
      const FX = { 고도리: ['godori', '1f426'], 홍단: ['dan', '1f380'], 청단: ['dan', '1f380'], 초단: ['dan', '1f380'], 삼광: ['gwang', '2728'], 비삼광: ['gwang', '2728'], 사광: ['gwang', '2728'], 오광: ['ogwang', '1f31f'] };
      for (const p of hwScoreS(S, seat).parts) { const k = p[0]; if (FX[k] && !before.has(k)) (S._fx = S._fx || []).push({ t: 'fx', k: FX[k][0], x: k + '!', e: FX[k][1] }); }
    },
    /** 피 뺏기: 치는 사람마다 n장씩 (보통 피 먼저) */
    steal(S, seat, n, ev) {
      for (let o = 0; o < S.n; o++) {
        if (o === seat || S.out[o]) continue;
        for (let k = 0; k < n; k++) {
          const ps = S.cap[o].filter(c => c.k === 'p').sort((a, b) => a.v - b.v); if (!ps.length) break;
          const c = ps[0]; S.cap[o] = S.cap[o].filter(x => x.id !== c.id); S.cap[seat].push(c);
          ev.push({ t: 'float', s: o, x: '피 -' + c.v, c: 'bad' });
        }
      }
    },
    /** 정산: 이긴 사람 점수 × 배수, 진 사람마다 피박·광박·고박. 광 판 사람은 광값(광 1장당 1점, 선 아닌 두 사람이 냄) */
    settle(S) {
      const n = S.n, pts = new Array(n).fill(0), lines = [], R = S.rule;
      for (let s = 0; s < n; s++) {
        if (!S.out[s] || !S.sold[s]) continue;
        let k = 0; for (let p = 0; p < n; p++) if (!S.out[p] && p !== S.sun) { pts[p] -= S.sold[s]; pts[s] += S.sold[s]; k++; }
        lines.push(`${S.names[s]} 광 팔기: 광 ${S.sold[s]}장 × ${k}명 = ${S.sold[s] * k}점`);
      }
      if (S.nagari || S.winner < 0) { lines.unshift('나가리 — 다음 판 점수 2배'); return { pts, lines, base: 0 }; }
      const w = S.winner, sw = hwScoreS(S, w);
      let base, mult = S.carry;
      if (S.instant) { base = S.instant.pts; lines.unshift(`${S.instant.why} ${base}점`); }
      else {
        const g = S.go[w]; base = sw.total + Math.min(g, 2); const L = [];
        L.push(`${sw.parts.map(p => `${p[0]} ${p[1]}`).join(' · ')}${g ? ` · ${g}고 +${Math.min(g, 2)}` : ''}`);
        if (g >= 3) { mult *= Math.pow(2, g - 2); L.push(`${g}고 ×${Math.pow(2, g - 2)}`); }
        if (S.shake[w]) { mult *= Math.pow(2, S.shake[w]); L.push(`흔들기·폭탄 ×${Math.pow(2, S.shake[w])}`); }
        if (sw.yeol >= 7) { mult *= 2; L.push('멍따 ×2'); }
        if (S.mission && hwMissionOk(S.mission, S.cap[w], sw.gjAsPi)) { mult *= S.mission.x; L.push(`미션 ${S.mission.n} ×${S.mission.x}`); }
        lines.unshift(...L);
      }
      if (S.carry > 1) lines.push(`나가리 이월 ×${S.carry}`);
      const owe = new Array(n).fill(0);
      for (let o = 0; o < n; o++) {
        if (o === w || S.out[o]) continue;
        let m = mult; const so = hwScoreS(S, o), tags = [];
        if (!S.instant && sw.piPts && hwPiCount(S.cap[o], so.gjAsPi) <= R.pibak) { m *= 2; tags.push('피박'); }
        if (!S.instant && sw.gwangPts && !S.cap[o].some(c => c.k === 'g')) { m *= 2; tags.push('광박'); }
        if (S.go[o] > 0 && R.gobak === 'x2') { m *= 2; tags.push('고박'); }
        owe[o] = base * m; if (tags.length) lines.push(`${S.names[o]}: ${tags.join('·')}`);
      }
      // 고스톱: 고를 불렀다가 진 사람이 혼자 다 물어냄 (독박)
      if (R.gobak === 'dok') { const gb = owe.findIndex((v, o) => o !== w && !S.out[o] && S.go[o] > 0); if (gb >= 0) { const sum = owe.reduce((a, b) => a + b, 0); owe.fill(0); owe[gb] = sum; lines.push(`${S.names[gb]} 고박 독박`); } }
      for (let o = 0; o < n; o++) { pts[o] -= owe[o]; pts[w] += owe[o]; }
      return { pts, lines, base };
    },
    result(S) {
      const st = this.settle(S), order = st.pts.map((p, i) => i).sort((a, b) => st.pts[b] - st.pts[a]);
      return { places: order, draw: !!S.nagari, nagari: !!S.nagari, pts: st.pts, scores: st.pts, note: st.lines.join('<br>'), winner: S.winner, sat: S.out.slice() };
    },
    /* ---------- AI (남의 손패·더미는 안 봄) ---------- */
    ai(S, seat, pr, lv) {
      if (pr.type === 'gj') return { t: 'gj', pi: hwGjBest(S, seat) };
      if (pr.type === 'sell') return { t: 'sell', out: hwSellAi(S, seat, lv) };
      if (pr.type === 'sunpick') { const f = []; S.spick.by.forEach((b, k) => { if (b < 0) f.push(k); }); return { t: 'sunpick', k: f[RNG.int(f.length)] }; }
      return hwAi(this, S, seat, pr, lv);
    },
    view(S, seat) {
      const sell = S.phase === 'sell', pre = S.phase === 'sunpick' || S.phase === 'sunshow', P = S.spick;
      return { n: S.n, hand: pre ? [] : S.hands[seat].slice(), handN: S.hands.map(h => pre ? 0 : h.length), floor: sell || pre ? [] : S.floor.slice(), floorN: pre ? 0 : S.floor.length, sell, wish: S.wish.map(w => w != null),
        spick: pre ? { day: P.day, win: P.win, cards: P.cards.map((c, k) => P.by[k] >= 0 ? { c, by: P.by[k] } : { by: -1 }) } : null,
        deckN: S.deck.length, cap: S.cap, turn: pre ? (P.q.length ? P.q[0] : P.win) : sell ? S.sun : S.turn, phase: S.phase,
        pick: S.phase === 'pick' && S.turn === seat ? S.pend.opts : null, go: S.go, shake: S.shake, ppeok: S.ppeok, ppeokN: S.ppeokN, over: S.over, winner: S.winner,
        mark: S.mark, limbo: S.limbo, target: S.rule.target, sc: S.cap.map((c, i) => hwScoreS(S, i)), gj: S.gj.slice(), gjOpt: S.phase === 'gj' && S.turn === seat ? [hwScoreWith(S.cap[seat], false).total, hwScoreWith(S.cap[seat], true).total] : null,
        carry: S.carry, sun: S.sun, out: S.out.slice(), sold: S.sold.slice(), soldCards: S.soldCards, bon: S.bon || {},
        mission: S.mission || null, misMine: !!(S.mission && S.cap[seat] && hwMissionOk(S.mission, S.cap[seat], hwScoreS(S, seat).gjAsPi)),
        goInfo: S.phase === 'go' && S.turn === seat ? (() => { try { const st = this.settle(Object.assign({}, S, { over: true, winner: seat, nagari: false })); return { stop: st.pts[seat], mult: Math.round(st.pts[seat] / Math.max(1, st.base) / Math.max(1, S.out.filter((o, i) => !o && i !== seat).length)) }; } catch (e) { return null; } })() : null };
    },
  };
  return H;
}

/** 광 팔기 판단: 패가 약하고 광이 있으면 판다 */
function hwSellAi(S, seat, lv) {
  const h = S.hands[seat], g = h.filter(c => c.k === 'g').length;
  if (lv === 0) return RNG.chance(g ? .55 : .3);
  const cnt = {}; h.forEach(c => cnt[c.m] = (cnt[c.m] || 0) + 1);
  let st = h.reduce((a, c) => a + hwVal1(c), 0) + Object.values(cnt).reduce((a, k) => a + (k >= 2 ? (k - 1) * 2.2 : 0), 0);
  if (h.filter(c => c.bird).length >= 2) st += 3;
  return g >= 1 ? st < 17 + g * 1.5 : st < 14;
}

/* ---------- AI ---------- */
function hwVal1(c) { return c.bonus ? 1.6 + c.v : c.k === 'g' ? 6 : c.k === 'y' ? (c.bird ? 4 : c.gj ? 3 : 2.4) : c.k === 't' ? (c.set === 'bi' ? 1.6 : 2.6) : c.v === 2 ? 2.4 : 1.2; }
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
  const mine = S.cap[seat], opps = S.cap.filter((_, i) => i !== seat && !S.out[i]), hand = S.hands[seat], real = hand.filter(c => !c.dummy), dummy = hand.find(c => c.dummy);
  const nAct = S.out.filter(x => !x).length;
  if (pr.type === 'play') { const bc = real.find(c => c.bonus); if (bc) return { t: 'play', id: bc.id }; } // 보너스패는 공짜라 먼저 냄
  if (pr.type === 'pick') { const opts = S.pend.opts; if (lv === 0) return { t: 'pick', id: RNG.pick(opts).id }; return { t: 'pick', id: opts.slice().sort((a, b) => hwGain([b], mine, opps, lv) - hwGain([a], mine, opps, lv))[0].id }; }
  if (pr.type === 'go') {
    const my = hwScore(mine), left = hand.length, cfg = S.rule;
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
  // 내가 볼 수 없는 패 = 더미 + 남의 손패 (어느 쪽인지는 모름)
  const kc = {}; for (const c of [...real, ...S.floor, ...S.cap.flat(), ...(S.limbo || [])]) { const k = hwKey(c); kc[k] = (kc[k] || 0) + 1; }
  const unseen = hwNewDeckCache().filter(c => { const k = hwKey(c); if (kc[k]) { kc[k]--; return false; } return true; });
  const U = unseen.length || 1, oppH = S.hands.reduce((x, h, i) => i === seat ? x : x + h.filter(c => !c.dummy).length, 0);
  const unM = m => unseen.filter(c => c.m === m).length;
  const gain = cs => hwGain(cs, mine, opps, lv);
  /** 바닥에 남긴 패를 상대가 가져갈 위험 */
  const expose = fl => { let r = 0; const by = {}; fl.forEach(c => (by[c.m] = by[c.m] || []).push(c)); for (const m in by) { const k = unM(+m); if (!k) continue; const p = Math.min(1, k * (oppH / Math.max(1, nAct - 1)) / U); r += p * hwGainFor(by[m], opps, mine, lv); } return r; };
  const evalPlay = (c, bomb, shake) => {
    const same = real.filter(x => x.m === c.m), fm = S.floor.filter(x => x.m === c.m);
    let v = 0, fl = S.floor.slice(), captured = [];
    if (bomb) { captured = [...same, ...fm]; fl = fl.filter(x => x.m !== c.m); v += gain(captured) + 2.5 * (nAct - 1) + 3; }
    else if (fm.length === 0) { fl.push(c); }
    else if (fm.length === 3) { captured = [c, ...fm]; fl = fl.filter(x => x.m !== c.m); v += gain(captured) + 1.5 * (nAct - 1); }
    else { const take = fm.slice().sort((a, b) => gain([b]) - gain([a]))[0]; captured = [c, take]; fl = fl.filter(x => x.id !== take.id); v += gain(captured); }
    if (lv >= 1) { // 더미 뒤집기 기대값 (남은 패 중 무엇이 나올지는 모름)
      let e = 0;
      for (const u of unseen) {
        if (u.m === c.m && !bomb && fm.length !== 3) {
          if (fm.length === 0) e += gain([c, u]) + 1.2 * (nAct - 1);            // 쪽
          else if (fm.length === 1) e -= gain(captured) + 1;                     // 뻑: 잡은 걸 도로 놓음
          else e += gain([u, ...fm.filter(x => !captured.includes(x))]) + 1.2 * (nAct - 1); // 따닥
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
  if (dummy) { // 폭탄 카드: 손패를 아끼고 더미만 뒤집기
    let e = 0; for (const u of unseen) { const um = S.floor.filter(x => x.m === u.m); if (um.length) e += gain([u, um.slice().sort((a, b) => gain([b]) - gain([a]))[0]]) * (um.length === 3 ? 1.6 : 1); }
    const v = lv === 0 ? RNG.float() * 5 : e / U - (lv >= 2 ? expose(S.floor) * .8 : 0) - (real.length > 2 ? .6 : 0);
    best = { r: v + RNG.float() * .25, a: { t: 'play', id: dummy.id } };
  }
  for (const c of real) {
    const same = real.filter(x => x.m === c.m), fm = S.floor.filter(x => x.m === c.m), cands = [];
    if (same.length === 3 && fm.length === 1 && lv >= 1) cands.push({ a: { t: 'play', id: c.id, bomb: true }, v: evalPlay(c, true) });
    const sh = same.length === 3 && fm.length === 0 && lv >= 1;
    cands.push({ a: { t: 'play', id: c.id, shake: sh }, v: evalPlay(c, false, sh) });
    for (const o of cands) { const r = lv === 0 ? (fm.length ? gain([c, fm[0]]) : 0) + RNG.float() * 5 : o.v + RNG.float() * .25; if (!best || r > best.r) best = { r, a: o.a }; }
  }
  return best ? best.a : null;
}

/** 상대 입장에서의 가치 (상대가 가져가면 잃는 것) */
function hwGainFor(cards, who, me, lv) { let v = 0; for (const o of who) v = Math.max(v, hwGain(cards, o, [me], lv)); return v; }
let HW_REF = null;
const hwKey = c => c.m + c.k + (c.v || '');
/** 48장 목록(내용만) — 아직 보지 못한 패를 셀 때 사용 */
function hwNewDeckCache() { if (!HW_REF) HW_REF = hwNewDeck(); return HW_REF; }

/* ---------- 기계 신: 더미 순서와 상대 손패를 다 알고, 실제 AI 정책으로 끝까지 해 봄 ---------- */
function hwClone(S) {
  const C = JSON.parse(JSON.stringify(Object.assign({}, S, { pend: null, _ev: null, mark: null })));
  C._sim = true;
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
    if (H._act(C, pr.seat, act) === false) { const alt = H.ai(C, pr.seat, pr, 1); if (H._act(C, pr.seat, alt) === false) break; }
  }
  return H.settle(C).pts[me];
}
/** 국진: 지금 점수가 높은 쪽, 같으면 피가 7장 넘으면 쌍피 */
function hwGjBest(S, i) { const a = hwScoreWith(S.cap[i], false).total, b = hwScoreWith(S.cap[i], true).total; return b > a || (b === a && hwPiCount(S.cap[i], false) >= 7); }
function hwDxm(H, S, me, pr) {
  if (!pr || pr.seat !== me) return null;
  if (pr.type === 'sunpick' || pr.type === 'sunshow') return {};
  if (pr.type === 'sell') return { rec: { t: 'sell', out: hwSellAi(S, me, 2) }, hands: S.hands.map((h, i) => i === me ? null : h.slice()) };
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
    const dm = S.hands[me].find(c => c.dummy); if (dm) acts.push({ t: 'play', id: dm.id });
    for (const c of S.hands[me]) {
      if (c.dummy) continue;
      const same = S.hands[me].filter(x => !x.dummy && x.m === c.m), fm = S.floor.filter(x => x.m === c.m);
      acts.push({ t: 'play', id: c.id }); if (same.length === 3 && fm.length === 0) acts.push({ t: 'play', id: c.id, shake: true });
      if (same.length === 3 && fm.length === 1) acts.push({ t: 'play', id: c.id, bomb: true });
    }
  }
  let best = null;
  for (const a of acts) { const v = hwPlayout(H, S, me, a); if (v == null) continue; if (!best || v > best.v) best = { a, v }; }
  return best ? { rec: best.a, v: best.v, next: S.deck[0] || null, hands: S.hands.map((h, i) => i === me ? null : h.slice()) } : { hands: S.hands.map((h, i) => i === me ? null : h.slice()), next: S.deck[0] || null };
}

/* ---------- 화면 ---------- */
function hwCapHTML(cards, size, sc, got) {
  const grp = k => cards.filter(c => c.k === k), pi = hwPiCount(cards, sc && sc.gjAsPi), gs = got && got.length ? new Set(got) : null;
  const row = (k, lb, list) => list.length ? `<div class="hc-g k-${k}">${list.map(c => HW(c, size, { cls: gs && gs.has(c.id) ? 'got' : '' })).join('')}<b>${lb} ${k === 'p' ? pi : list.length}</b></div>` : '';
  return `<div class="hw-cap">${row('g', '광', grp('g'))}${row('y', '열', grp('y'))}${row('t', '띠', grp('t'))}${row('p', '피', grp('p'))}</div>`;
}
const hwSortHand = h => h.slice().sort((a, b) => (a.dummy ? 99 : a.m) - (b.dummy ? 99 : b.m) || 'gytp'.indexOf(a.k) - 'gytp'.indexOf(b.k));
/* ---------- 판 미션 (피망·한게임식 '특급 미션'): 이긴 사람이 조건을 채웠으면 점수 배수 ---------- */
const HW_MISSIONS = [
  { k: 'free', n: '무조건', x: 2 }, { k: 'hong', n: '홍단', x: 2 }, { k: 'cheong', n: '청단', x: 2 }, { k: 'cho', n: '초단', x: 2 },
  { k: 'godori', n: '고도리', x: 2 }, { k: 'gw', n: '광 3장', x: 2 }, { k: 'month', n: '', x: 3 }, { k: 'pi', n: '피 15장', x: 2 },
];
function hwPickMission() { if (RNG.chance(.3)) return null; const m = Object.assign({}, RNG.pick(HW_MISSIONS)); if (m.k === 'month') { m.m = RNG.int(12) + 1; m.n = `${m.m}월 4장`; } return m; }
function hwMissionOk(M, cards, gjAsPi) {
  if (!M) return false;
  switch (M.k) {
    case 'free': return true;
    case 'hong': case 'cheong': case 'cho': return cards.filter(c => c.k === 't' && c.set === M.k).length === 3;
    case 'godori': return cards.filter(c => c.k === 'y' && c.bird).length === 3;
    case 'gw': return cards.filter(c => c.k === 'g').length >= 3;
    case 'month': return cards.filter(c => c.m === M.m).length === 4;
    case 'pi': return hwPiCount(cards, gjAsPi) >= 15;
  }
  return false;
}

/* ---------- 화면: 피망 뉴맞고식 배치 ----------
   상대는 왼쪽·오른쪽 기둥(프로필 + 먹은 패 4줄) · 가운데 초록 판(달마다 자리가 정해진 바닥 + 가운데 더미) ·
   아래 왼쪽 큰 손패 · 그 위 내가 먹은 패 · 아래 오른쪽 점수판(1고 2고 3고)과 자동치기 */
let HW_GEO = null;
function gsGeo(W, H, n) {
  W = Math.max(280, W); H = Math.max(240, H); const hs = n === 2 ? 10.8 : 7.8;
  const land = W > H * 1.2;
  if (land) {
    const sw = clamp(W * .17, 118, 240), handH = H * .27, capH = H * .16, floorW = W - 2 * sw - 12, floorH = H - handH - capH - 6;
    const hwH = Math.min(handH * .84 / 1.64, (W - sw - 20) / hs);
    const hwF = Math.min(floorW * .085, floorH * .28 / 1.64);
    const hwC = Math.min(capH * .78 / 1.64, floorW / 21);
    const hwO = Math.min(sw / 5, (H - handH - 96) / (4 * 1.64 * 1.12));
    return { W, H, n, land, sw, handH, capH, hwH, hwF, hwC, hwO };
  }
  const oppH = H * .23, handH = H * .16, capH = H * .1, floorH = H - oppH - handH - capH - 8;
  return { W, H, n, land, sw: W / 2, handH, capH, oppH, hwH: Math.min(handH * .84 / 1.64, W / (hs - .2)), hwF: Math.min(W * .085, floorH * .28 / 1.64), hwC: Math.min(capH * .8 / 1.64, W * .66 / 19), hwO: Math.min((W / 2 - 60) / 6.2, oppH / (4 * 1.64 * 1.1)) };
}
/** 바닥 자리: 달마다 고정 (위 5 · 가운데 양옆 2 · 아래 5) */
const GS_SLOT = [[11, 17], [30.5, 15], [50, 14], [69.5, 15], [89, 17], [11, 50], [89, 50], [11, 83], [30.5, 85], [50, 86], [69.5, 85], [89, 83]];
function hwTable(V, ui, st) {
  const me = V.me, n = V.n, L = ui.local, live = !st;
  const myTurn = live && !!V.prompt && V.prompt.type === 'play';
  const D = live ? V.dxm : null, rec = D && D.rec;
  const sel = myTurn && L.sel && V.hand.find(c => c.id === L.sel);
  const mk = live && V.mark || {}, put = new Set(mk.put || []);
  const limbo = new Set((V.limbo || []).map(c => c.id)), pickS = new Set(live && V.pick ? V.pick.map(p => p.id) : []);
  const fl = V.floor.concat(V.limbo || []), byM = {}; fl.forEach(c => (byM[c.m] = byM[c.m] || []).push(c));
  const handMs = new Set(V.hand.filter(c => !c.dummy && !c.bonus).map(c => c.m));
  const G = HW_GEO || gsGeo(innerWidth, innerHeight - 50, n), px = v => v.toFixed(1) + 'px';
  const nm = i => esc(V.P[i].name);
  const sp = V.spick, canPick = live && V.prompt && V.prompt.type === 'sunpick';
  // 바닥
  let floorIn;
  if (sp) floorIn = `<div class="hw-spick gs-spick">${sp.cards.map((x, k) => x.by >= 0 ? `<div class="sp-c${sp.win === x.by ? ' win' : ''}">${HW(x.c, 'f')}<small>${nm(x.by)}</small></div>` : `<div class="sp-c">${HW(null, 'f', { act: canPick ? { t: 'sunpick', k } : null, cls: canPick ? 'pickable' : '' })}<small>&nbsp;</small></div>`).join('')}</div>`;
  else floorIn = Object.keys(byM).map(Number).sort((a, b) => a - b).map(m => {
    const [x, y] = GS_SLOT[(m - 1 + 12) % 12];
    return `<div class="hf-g gs-slot${myTurn && handMs.has(m) ? ' can' : ''}${sel && sel.m === m ? ' tgt' : ''}${V.ppeok.some(p => p.m === m) ? ' ppeok' : ''}" data-m="${m}" style="left:${x}%;top:${y}%">${byM[m].map(c => HW(c, 'f', { act: pickS.has(c.id) ? { t: 'pick', id: c.id } : null, cls: (pickS.has(c.id) ? 'pickable' : '') + (rec && rec.pick === c.id ? ' dxrec' : '') + (put.has(c.id) ? ' new' : '') + (limbo.has(c.id) ? ' limbo' : '') }) + (V.bon && V.bon[c.id] ? V.bon[c.id].map(b => HW(b, 'f', { cls: 'bon-att' })).join('') : '')).join('')}${V.ppeok.some(p => p.m === m) ? '<i class="gs-pk">뻑</i>' : ''}</div>`;
  }).join('');
  const turnOf = st ? st.actor : V.turn;
  const mis = V.mission ? `<div class="gs-mis"><small>MISSION</small><b>${esc(V.mission.n)}</b><em>×${V.mission.x}</em>${V.misMine ? '<i>달성!</i>' : ''}</div>` : '';
  let msg = '';
  if (st) msg = st.msg;
  else if (V.over) msg = V.winner >= 0 ? `${nm(V.winner)} 승리!` : '나가리';
  else if (sp) msg = sp.win >= 0 ? `<b>${nm(sp.win)}</b> 선! (${sp.day ? '낮장: 높은 달' : '밤일: 낮은 달'})` : canPick ? `엎어 둔 패를 한 장 골라요 · ${sp.day ? '낮이라 <b>높은 달</b>' : '밤이라 <b>낮은 달</b>'}이 선` : `<b>${nm(V.turn)}</b> 뽑는 중…`;
  else if (V.prompt) msg = V.prompt.type === 'pick' ? '가져갈 패를 고르세요' : V.prompt.type === 'play' ? '패를 <b>끌어서</b> 바닥에 놓거나 <b>두 번</b> 누르세요' : '';
  else { const last = mk.seat != null && mk.seat !== V.turn ? `${nm(mk.seat)} ${mk.got && mk.got.length ? `<b>${mk.got.length}장</b> 먹음` : '못 먹음'} · ` : ''; msg = `${last}<b>${nm(V.turn)}</b> 차례`; }
  const floor = `<div class="hw-mid gs-floor"><div class="gs-felt"></div>${mis}<div class="hw-deck gs-deck">${HW(null, 'f')}${HW(null, 'f')}<small>${V.deckN}</small></div>${floorIn}${msg ? `<div class="msg gs-msg">${msg}</div>` : ''}</div>`;
  // 상대 기둥
  const badges = i => [V.go[i] ? `<i class="gs-b go">${V.go[i]}고</i>` : '', V.shake[i] ? `<i class="gs-b sh">×${Math.pow(2, V.shake[i])}</i>` : '', V.ppeokN && V.ppeokN[i] ? `<i class="gs-b pk">뻑${V.ppeokN[i]}</i>` : ''].join('');
  const oppCol = (i, side) => {
    const sc = V.sc[i], xray = live && V.dxm && V.dxm.hands && V.dxm.hands[i] ? `<div class="hw-xray">${hwSortHand(V.dxm.hands[i]).map(c => HW(c, 'c', { cls: 'xray' })).join('')}</div>` : '';
    return `<div class="gs-side ${side}"><div class="hw-opp gs-prof${turnOf === i && !V.over ? ' turn' : ''}" data-seat="${i}"><span class="av">${img(V.P[i].av)}${V.sun === i ? '<i class="gs-sun">선</i>' : ''}</span><span class="who"><b>${nm(i)}</b><span class="hn">${HW(null, 'c')}×${V.handN[i]}</span></span><span class="gs-pt${sc.total >= V.target ? ' hot' : ''}"><b>${sc.total}</b>점</span><span class="gs-bs">${badges(i)}</span></div>${xray}<div class="gs-ocap">${hwCapHTML(V.cap[i], 'c', sc, mk.seat === i ? mk.got : null)}</div></div>`;
  };
  const ops = others(V, n);
  const left = ops.length >= 1 ? oppCol(ops[0], 'l') : '<div class="gs-side l"></div>';
  const right = ops.length >= 2 ? oppCol(ops[1], 'r') : '<div class="gs-side r empty"></div>';
  // 내 패 · 먹은 패 · 점수판
  const slots = Math.max(n === 2 ? 10 : 7, V.hand.length);
  const handCards = hwSortHand(V.hand).map(c => HW(c, 'h', { ui: myTurn ? 'sel:' + c.id : null, cls: `${!c.dummy && !c.bonus && V.floor.some(f => f.m === c.m) ? 'match' : ''}${sel && sel.id === c.id ? ' sel' : ''}${rec && rec.t === 'play' && rec.id === c.id ? ' dxrec' : ''}` }));
  const hand = `<div class="hw-hand gs-hand">${handCards.join('')}${Array.from({ length: Math.max(0, slots - V.hand.length) }, () => '<i class="gs-empty"></i>').join('')}</div>`;
  const myS = V.sc[me];
  const mine = `<div class="hw-mine gs-mine${turnOf === me && !V.over ? ' turn' : ''}" data-seat="${me}">${hwCapHTML(V.cap[me], 'c', myS, mk.seat === me ? mk.got : null)}${myS.parts.length ? `<div class="hw-parts">${myS.parts.map(p => `<i>${p[0]} <b>${p[1]}</b></i>`).join('')}</div>` : ''}</div>`;
  const goL = [1, 2, 3].map(g => `<i class="${V.go[me] >= g ? 'on' : ''}">${g}고</i>`).join('');
  const score = `<div class="gs-score" data-seat="${me}"><div class="gs-sbox${myS.total >= V.target ? ' hot' : ''}"><b>${myS.total}</b><small>점</small></div><div class="gs-gol">${goL}</div><div class="gs-bs">${badges(me)}</div>
    <div class="gs-me">${img(V.P[me].av)}<span>${nm(me)}${V.sun === me ? ' <i class="gs-sun">선</i>' : ''}</span></div>${live && CUR && CUR.S ? `<button class="gs-auto${L.auto ? ' on' : ''}" data-ui="auto">${img('1f504', 'ic')} 자동치기</button>` : ''}</div>`;
  // 겹쳐 뜨는 창 (고·스톱, 국진, 내기 고르기)
  let pop = '';
  if (live && V.prompt) {
    const r = rec;
    if (V.prompt.type === 'go') {
      const gi = V.goInfo || {};
      pop = `<div class="gs-pop"><div class="gs-pbox"><h3>${img('26a0-fe0f', 'ic')} <b>${myS.total}점</b> 났어요!</h3><p>지금 스톱하면 <b>${gi.stop != null ? `+${gi.stop}점` : `${myS.total}점`}</b><br><small>고를 하면 1·2고 +1점, 3고부터 ×2 · 지면 고박</small></p><div class="gs-pbtn">${btn(`${V.go[me] + 1}고`, { t: 'go', go: true }, 'orange gs-go' + (r && r.t === 'go' && r.go ? ' hint' : ''), { big: true, sub: V.go[me] + 1 >= 3 ? `×${Math.pow(2, V.go[me] - 1)}` : '+1점' })}${btn('스톱', { t: 'go', go: false }, 'red gs-stop' + (r && r.t === 'go' && !r.go ? ' hint' : ''), { big: true })}</div></div></div>`;
    } else if (V.prompt.type === 'gj') {
      const gjc = V.cap[me].find(c => c.gj), o = V.gjOpt || [0, 0];
      pop = `<div class="gs-pop"><div class="gs-pbox"><h3>국진(9월 술잔)</h3>${gjc ? HW(gjc, 'f') : ''}<p>열끗으로 쓸까요, 쌍피로 쓸까요?</p><div class="gs-pbtn">${btn('열끗으로', { t: 'gj', pi: false }, 'orange' + (r && r.t === 'gj' && !r.pi ? ' hint' : ''), { big: true, sub: `지금 ${o[0]}점` })}${btn('쌍피로', { t: 'gj', pi: true }, 'green' + (r && r.t === 'gj' && r.pi ? ' hint' : ''), { big: true, sub: `지금 ${o[1]}점` })}</div></div></div>`;
    } else if (V.prompt.type === 'play' && sel) {
      const same = sel.dummy || sel.bonus ? [] : V.hand.filter(x => !x.dummy && !x.bonus && x.m === sel.m), fm = sel.dummy || sel.bonus ? [] : V.floor.filter(x => x.m === sel.m);
      let b = '';
      if (sel.dummy) b = btn('폭탄 카드 쓰기', { t: 'play', id: sel.id }, 'red', { sub: '더미만 뒤집기' });
      else if (sel.bonus) b = btn('보너스패 내기', { t: 'play', id: sel.id }, 'orange', { sub: '피 받고 한 장 더' });
      else {
        if (same.length === 3 && fm.length === 1) b += btn('폭탄!', { t: 'play', id: sel.id, bomb: true }, 'red' + (r && r.bomb ? ' hint' : ''), { sub: '3장 한꺼번에 · ×2' });
        if (same.length === 3 && fm.length === 0) b += btn('흔들고 내기', { t: 'play', id: sel.id, shake: true }, 'purple' + (r && r.shake ? ' hint' : ''), { sub: '이기면 ×2' });
        b += btn('내기', { t: 'play', id: sel.id }, 'yellow', { sub: fm.length ? `바닥 ${fm.length}장과 짝` : '바닥에 놓기' });
      }
      pop = `<div class="gs-selbar">${b}</div>`;
    }
  }
  const dx = live && V.dxm && V.prompt ? `<div class="gs-dxm">${hwDxmBox(V)}</div>` : '';
  const style = `--hwH:${px(G.hwH)};--hwF:${px(G.hwF)};--hwC:${px(G.hwC)};--hwO:${px(G.hwO)};--sw:${px(G.sw)};--handH:${px(G.handH)};--capH:${px(G.capH)}${G.oppH ? `;--oppH:${px(G.oppH)}` : ''}`;
  return `<div class="hw-wrap gs n${n}${G.land ? ' land' : ' port'}${st ? ' anim' : ''}" style="${style}">${left}${right}${floor}${mine}${score}${hand}${pop}${dx}</div>`;
}
function hwRender(H, V, ui) {
  const L = ui.local;
  if (L.animT) { L.animT.forEach(clearTimeout); L.animT = null; const r = L.animRest; L.animRest = null; if (r && r.length) setTimeout(() => showEvents(r, V), 0); }
  L.rects = hwMeasure(L);
  return { table: hwTable(V, ui, null), bar: '' };
}
/** 지금 화면 카드들의 자리 (다음 장면에서 날아오는 출발점) */
function hwMeasure(L) {
  const r = {}; if (typeof document === 'undefined') return r;
  document.querySelectorAll('#table .hw[data-cid]').forEach(el => { const b = el.getBoundingClientRect(); if (b.width) r[el.dataset.cid] = { x: b.left, y: b.top, w: b.width, h: b.height }; });
  if (L && L.dropAt) { r[L.dropAt.id] = L.dropAt.r; L.dropAt = null; }
  return r;
}
function hwRectOf(sel) { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? { x: b.left, y: b.top, w: b.width, h: b.height } : null; }
/** 카드가 이전 자리(prev)에서 새 자리로 날아오게. src: 처음 보이는 카드의 출발점, kind: slam(착 내려침)·flip(더미에서 뒤집힘) */
function hwFly(root, prev, src, kind, dur) {
  root.querySelectorAll('.hw[data-cid]').forEach(el => {
    if (!el.animate) return;
    const id = el.dataset.cid; let p = prev[id], k = 'move';
    if (src[id]) { p = p || src[id]; k = kind[id] || 'slam'; }
    if (!p) return;
    const b = el.getBoundingClientRect(); if (!b.width) return;
    const dx = p.x + p.w / 2 - (b.left + b.width / 2), dy = p.y + p.h / 2 - (b.top + b.height / 2), s = p.w / b.width;
    if (k === 'move' && Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5 && Math.abs(s - 1) < .03) return;
    const from = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${s.toFixed(3)})`;
    const kf = k === 'slam' ? [{ transform: from }, { transform: 'translate(0,-12px) scale(1.25) rotate(-4deg)', offset: .7 }, { transform: 'none' }]
      : k === 'flip' ? [{ transform: from + ' scaleX(.05)' }, { transform: `translate(${(dx * .45).toFixed(1)}px,${(dy * .45 - 16).toFixed(1)}px) scale(1.2)`, offset: .55 }, { transform: 'translate(0,-6px) scale(1.12)', offset: .8 }, { transform: 'none' }]
        : [{ transform: from }, { transform: 'none' }];
    el.style.zIndex = 40;
    const an = el.animate(kf, { duration: dur, easing: k === 'move' ? 'cubic-bezier(.25,.8,.3,1)' : 'cubic-bezier(.5,0,.75,.4)' });
    an.onfinish = () => { el.style.zIndex = ''; if (k !== 'move') { el.classList.remove('slam'); void el.offsetWidth; el.classList.add('slam'); } };
  });
}
/** 착(낸 패가 바닥에) → 착(더미에서 뒤집은 패) → 먹은 패가 내 앞으로 → 다음 차례 */
function hwSeq(V, ui, e, rest) {
  const L = ui.local, root = document.querySelector('#table'), sp = Math.max(.35, speedF()), T = [];
  const scOf = cap => cap.map((c, i) => V.gj[i] != null ? hwScoreWith(c, V.gj[i]) : hwScore(c));
  const name = esc(V.P[e.s].name);
  const base = Object.assign({}, V, { prompt: null, cap: e.cap, sc: scOf(e.cap), limbo: [], pick: null, mark: null, over: false });
  const VA = Object.assign({}, base, { floor: e.floor.concat(e.played), deckN: e.deckN });
  const VB = Object.assign({}, VA, { floor: VA.floor.concat(e.flipped ? [e.flipped] : []), deckN: e.deckN - (e.flipped ? 1 : 0) });
  const handSrc = s => s === V.me ? (hwRectOf('#table .hw-hand') || hwRectOf('#table .hw-mine')) : (hwRectOf(`#table .hw-opp[data-seat="${s}"] .hn .hw`) || hwRectOf(`#table [data-seat="${s}"]`));
  let prev = L.rects || {}, t = 0;
  L.animRest = rest; L.animT = T;
  const at = (ms, fn) => T.push(setTimeout(() => { if (L.animT !== T) return; prev = hwMeasure(null); fn(); }, ms * sp));
  // 1) 착: 낸 패
  if (e.played.length) {
    const s0 = handSrc(e.s), src = {}, kind = {};
    e.played.forEach(c => { if (s0) src[c.id] = s0; kind[c.id] = 'slam'; });
    root.innerHTML = hwTable(VA, ui, { actor: e.s, msg: `${name}: <b>착!</b>` });
    hwFly(root, prev, src, kind, 300 * sp); T.push(setTimeout(() => Sound.play('card'), 210 * sp));
    t = 470;
  } else if (e.dummy) { root.innerHTML = hwTable(VA, ui, { actor: e.s, msg: `${name}: 폭탄 카드!` }); hwFly(root, prev, {}, {}, 200 * sp); t = 260; }
  // 2) 착: 더미 뒤집기
  if (e.flipped) {
    at(t, () => {
      const d = hwRectOf('#table .hw-deck .hw');
      root.innerHTML = hwTable(VB, ui, { actor: e.s, msg: `${name}: 뒤집어서 <b>착!</b>` });
      hwFly(root, prev, d ? { [e.flipped.id]: d } : {}, { [e.flipped.id]: 'flip' }, 330 * sp);
      T.push(setTimeout(() => Sound.play('flip'), 230 * sp));
    });
    t += 500;
  }
  // 3) 먹기 → 다음 차례
  at(t, () => {
    root.innerHTML = hwTable(V, ui, null);
    hwFly(root, prev, {}, {}, 360 * sp);
    const mk = V.mark || {}; if (mk.got && mk.got.length) Sound.play('chip');
    L.animT = null; L.animRest = null; hwBindDrag(V, ui); if (rest.length) showEvents(rest, V);
  });
}
function hwDxmBox(V) {
  const d = V.dxm; if (!d || !V.prompt) return '';
  let h = d.next ? `다음 더미: <b>${hwName(d.next)}</b><br>` : '';
  const r = d.rec;
  if (!r) return dxmBox(d, h + '상대 패가 다 보여요');
  if (r.pick) h += '빛나는 패를 가져가세요';
  else if (r.t === 'sell') h += r.out ? '<b>광 팔기</b>가 이득이에요' : '<b>치는 게</b> 좋아요';
  else if (r.t === 'gj') h += `국진은 <b>${r.pi ? '쌍피' : '열끗'}</b>로 쓰는 게 좋아요`;
  else if (r.t === 'go') h += r.go ? `<b>고!</b> 끝까지 해 보면 <b>${d.v > 0 ? '+' : ''}${d.v}점</b>` : `<b>스톱</b>이 최선 (${d.v > 0 ? '+' : ''}${d.v}점)`;
  else h += `빛나는 패${r.bomb ? '로 <b>폭탄</b>' : r.shake ? '를 <b>흔들고</b>' : '를'} 내세요 → 끝까지 해 보면 <b>${d.v > 0 ? '+' : ''}${d.v}점</b>`;
  return dxmBox(d, h);
}
function hwOnUi(H, n, t, ui, V) {
  if (n === 'auto') { ui.local.auto = !ui.local.auto; Sound.play('click'); UI.toast(ui.local.auto ? '자동치기 켬: AI가 대신 쳐요' : '자동치기 끔'); ui.rerender(); return; }
  if (n.startsWith('sel:')) {
    const id = n.slice(4), c = V.hand.find(x => x.id === id); if (!c) return;
    const same = c.dummy || c.bonus ? [] : V.hand.filter(x => !x.dummy && x.m === c.m), fm = c.dummy || c.bonus ? [] : V.floor.filter(x => x.m === c.m);
    const special = same.length === 3 && fm.length <= 1;
    if (ui.local.sel === id && !special) { ui.local.sel = null; Sound.play('card'); ui.send({ t: 'play', id }); return; }
    if (ui.local.sel === id && special) return;
    ui.local.sel = id; Sound.play('click'); ui.rerender();
  }
}

/** 손패를 끌어서 바닥 쪽에 놓으면 냄 (흔들기·폭탄을 고를 수 있는 패는 골라 두고 버튼으로) */
let hwNoClick = 0;
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { if (performance.now() < hwNoClick) { e.stopPropagation(); e.preventDefault(); } }, true);
function hwBindDrag(V, ui) {
  const hand = document.querySelector('#table .hw-hand'); if (!hand || !(V.prompt && V.prompt.type === 'play')) return;
  hand.querySelectorAll('.hw[data-cid]').forEach(card => {
    card.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const id = card.dataset.cid, c = V.hand.find(x => x.id === id); if (!c) return;
      const r = card.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let ghost = null, moved = false;
      const grp = c.dummy || c.bonus ? null : document.querySelector(`#table .hf-g[data-m="${c.m}"]`), floor = document.querySelector('#table .hw-mid');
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
        const gr = ghost ? ghost.getBoundingClientRect() : null;
        if (ghost) ghost.remove(); card.classList.remove('dragging'); if (grp) grp.classList.remove('tgt'); if (floor) floor.classList.remove('drop');
        if (ev.type === 'pointercancel' || !over(ev)) return;
        const same = c.dummy || c.bonus ? [] : V.hand.filter(x => !x.dummy && x.m === c.m), fm = c.dummy || c.bonus ? [] : V.floor.filter(x => x.m === c.m);
        if (same.length === 3 && fm.length <= 1) { ui.local.sel = id; Sound.play('click'); ui.rerender(); UI.toast('흔들기·폭탄을 고를 수 있어요'); return; }
        ui.local.sel = null; if (gr && gr.width) ui.local.dropAt = { id, r: { x: gr.left, y: gr.top, w: gr.width, h: gr.height } };
        ui.send({ t: 'play', id });
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  });
}

/* ---------- 두 게임 등록 ---------- */
GAMES.gostop = makeHwatu({ id: 'gostop', name: '고스톱', icon: '1f3b4', color: 'red', tag: '2~3인 · 화투', minP: 2, maxP: 3, goal: '먼저 3점(2인은 7점) 내고 스톱' });
GAMES.matgo = makeHwatu({ id: 'matgo', name: '맞고', icon: '1f3b4', color: 'orange', tag: '2인 · 화투', minP: 2, maxP: 2, goal: '먼저 7점 내고 스톱' });
for (const id of ['gostop', 'matgo']) {
  const H = GAMES[id];
  H.render = (V, ui) => hwRender(H, V, ui);
  H.noBar = true;
  H.onUi = (n, t, ui, V) => hwOnUi(H, n, t, ui, V);
  H.dxm = (S, me, pr) => hwDxm(H, S, me, pr);
  H.afterRender = (V, ui, ev) => {
    if (!V.prompt || V.prompt.type !== 'play') ui.local.sel = null;
    const tb = document.getElementById('table');
    if (tb) { const r = tb.getBoundingClientRect(); if (r.width && (!HW_GEO || HW_GEO.n !== V.n || Math.abs(HW_GEO.W - r.width) > 1 || Math.abs(HW_GEO.H - r.height) > 1)) { HW_GEO = gsGeo(r.width, r.height, V.n); setTimeout(() => ui.rerender(), 0); } }
    const L = ui.local; clearTimeout(L.autoT);
    if (L.auto && V.prompt && V.prompt.type !== 'sunshow') L.autoT = setTimeout(() => { const m = CUR; if (!m || !m.S || m.ui !== ui || !m.prompt || L.animT) return; let a = null; try { a = m.G.ai(m.S, V.me, m.prompt, 1); } catch (e) { } if (a) ui.send(a); }, 900 * speedF());
    const e = ev && ev.find(x => x.t === 'hws');
    if (e && typeof document !== 'undefined' && speedF() > .1 && document.querySelector('#table .hw-wrap')) {
      const rest = ev.filter(x => x.t !== 'hws'); ev.length = 0; hwSeq(V, ui, e, rest);
    } else hwBindDrag(V, ui);
  };
}
