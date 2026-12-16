'use strict';
/* =========================================================
   협동 추리 (3~5인): 모두 한 팀. 각자 비밀 단서를 나눠 들고 범인·수단·장소를 함께 맞힘
   - 시작할 때 모두가 보는 '사건 파일' 단서 몇 장 + 각자 비밀 단서
   - 내 차례(시계 한 칸)에 하나: 단서 공개 · 현장 조사(더미에서 단서 1장) · 지목하기
   - 언제든 공짜로: 추리 노트(나만 보임) · 내 생각 표시(모두에게 보임)
   - 시계가 다 되거나 누가 지목하면 모두 차례로 비밀 투표 → 항목마다 많이 나온 답(같으면 지목한 사람 답)
   - 사건 내용은 MY_CASES(mysterycases.js)에. 단서마다 '세계'(범인·수단·장소·숨은 사실)에 대한 조건 함수가 있어
     AI가 그 조건으로 추리하고, 검사 도구가 "다 합치면 답이 하나 / 혼자선 못 풂"을 확인함
   ========================================================= */
/** 사건의 가능한 세계 전부: {s,m,p,a:{속성:참/거짓}} */
function myWorlds(C) {
  const keys = C.A ? Object.keys(C.A) : [], out = [];
  for (let s = 0; s < C.S.length; s++) for (let m = 0; m < C.M.length; m++) for (let p = 0; p < C.P.length; p++) {
    for (let b = 0; b < 1 << keys.length; b++) { const a = {}; keys.forEach((k, i) => { a[k] = !!(b >> i & 1); }); out.push({ s, m, p, a }); }
  }
  return out;
}
/** 단서 목록(번호)로 남는 세계 */
function myFilter(C, W, ids) { const fs = ids.map(i => C.C[i][1]); return W.filter(w => fs.every(f => f(w))); }
/** 남은 (범인,수단,장소) 조합 */
function myTriples(W) { const m = new Map(); W.forEach(w => { const k = w.s + ',' + w.m + ',' + w.p; m.set(k, (m.get(k) || 0) + 1); }); return [...m.keys()].map(k => k.split(',').map(Number)); }
/** 항목별로 아직 가능한 후보 */
function myCands(W) { const c = { s: new Set(), m: new Set(), p: new Set() }; W.forEach(w => { c.s.add(w.s); c.m.add(w.m); c.p.add(w.p); }); return { s: [...c.s].sort(), m: [...c.m].sort(), p: [...c.p].sort() }; }
function myCase(id) { return MY_CASES.find(c => c.id === id) || MY_CASES[0]; }
/** 인원별 시계(행동 수) */
const myClock = n => n === 3 ? 10 : 11;
const MY_DECK = 2;

const MYSTERY = {
  id: 'mystery', name: '협동 추리', icon: '1f50d', color: 'purple', minP: 3, maxP: 5, hidden: true, ready: true, coop: true,
  tag: '3~5인 · 모두 한 팀', goal: '흩어진 단서를 모아 범인·수단·장소를 함께 맞히기', payout: '해결하면 판돈 × 2',
  setup(P, o = {}) {
    const n = P.length;
    // 사건 고르기: 지정 없으면 아직 못 푼 사건 중에서 무작위
    let C = o.myCase && o.myCase !== 'rand' ? myCase(o.myCase) : null;
    if (!C) { const done = (typeof Save !== 'undefined' && Save.d && Save.d.mystery) || {}, fresh = MY_CASES.filter(c => !done[c.id]); C = RNG.pick(fresh.length ? fresh : MY_CASES); }
    const pub = C.pub.slice(), rest = RNG.shuffle(C.C.map((_, i) => i).filter(i => !pub.includes(i)));
    // 더미에 2장만 남기고 돌아가며 나눔 (사람마다 1장 차이 날 수 있음)
    const hands = Array.from({ length: n }, () => []), give = rest.length - MY_DECK;
    const off = RNG.int(n); for (let i = 0; i < give; i++) hands[(i + off) % n].push(rest.shift());
    const S = {
      n, cid: C.id, pub, hands, deck: rest, shared: [], clock: myClock(n), clock0: myClock(n), turn: RNG.int(n), phase: 'play',
      notes: Array.from({ length: n }, () => ({})), pins: Array.from({ length: n }, () => ({ s: -1, m: -1, p: -1 })),
      votes: [], vq: [], accuser: -1, final: null, over: false, log: [], names: P.map(p => p.name), shareBy: {},
    };
    S._ev = [{ t: 'banner', x: C.title }];
    return S;
  },
  next(S) {
    // 끝나면 진실과 해설을 읽을 시간을 줌: 누구든 '결과 보기'를 누르면 닫힘 (차례 밖 행동 → side)
    if (S.over) return S.read ? null : { seat: null, type: 'read', race: { seats: [] }, quiet: true, auto: 15 * 60 * 1000 };
    if (S.phase === 'vote') return { seat: S.vq[0], type: 'vote' };
    return { seat: S.turn, type: 'turn' };
  },
  think(pr) { return pr.type === 'vote' ? 1200 : 1600; },
  aiDelay(S, s, pr) { return TURBO ? 20 : (pr.type === 'vote' ? 1100 : 1700) * (.85 + RNG.float() * .4); },
  act(S, seat, a) {
    if (S.over && a && a.t === 'auto') { S.read = true; return []; }
    if (S.over || !a) return false;
    const C = myCase(S.cid), ev = [];
    if (S.phase === 'vote') {
      if (a.t !== 'vote' || seat !== S.vq[0]) return false;
      const ok = k => Number.isInteger(a[k]) && a[k] >= 0;
      if (!ok('s') || !ok('m') || !ok('p') || a.s >= C.S.length || a.m >= C.M.length || a.p >= C.P.length) return false;
      S.votes[seat] = { s: a.s, m: a.m, p: a.p }; S.vq.shift();
      ev.push({ t: 'sfx', n: 'chip' });
      if (!S.vq.length) this.finish(S, ev);
      return ev;
    }
    if (a.t === 'note' || a.t === 'pin') return this.side(S, seat, a); // 온라인 손님이 자기 차례에 보낸 메모·핀
    if (seat !== S.turn) return false;
    if (a.pin && typeof a.pin === 'object') { const q = a.pin, v = (x, n) => Number.isInteger(x) && x >= -1 && x < n ? x : -1; S.pins[seat] = { s: v(q.s, C.S.length), m: v(q.m, C.M.length), p: v(q.p, C.P.length) }; }
    if (a.t === 'share') {
      const h = S.hands[seat], i = h.indexOf(a.c); if (i < 0) return false;
      h.splice(i, 1); S.shared.push(a.c); S.shareBy[a.c] = seat;
      this.log(S, `${S.names[seat]}: 단서 공개`); ev.push({ t: 'sfx', n: 'flip' }, { t: 'float', s: seat, x: '단서 공개!' });
    } else if (a.t === 'dig') {
      if (!S.deck.length) return false;
      S.hands[seat].push(S.deck.shift());
      this.log(S, `${S.names[seat]}: 현장 조사 (단서 1장)`); ev.push({ t: 'sfx', n: 'card' }, { t: 'float', s: seat, x: '조사!' });
    } else if (a.t === 'accuse') {
      this.log(S, `${S.names[seat]}: 지목하자!`); ev.push({ t: 'banner', x: `${S.names[seat]}: 이제 지목해요!` });
      this.startVote(S, seat); return ev;
    } else return false;
    S.clock--;
    if (S.clock <= 0) { ev.push({ t: 'banner', x: '시간이 다 됐어요! 지목해요' }); this.startVote(S, seat); return ev; }
    S.turn = (S.turn + 1) % S.n;
    return ev;
  },
  /** 차례와 상관없이: 추리 노트(나만) · 내 생각 표시(모두) */
  side(S, seat, a) {
    if (a && a.t === 'done') { if (!S.over || S.read) return false; S.read = true; return []; }
    if (S.over || seat < 0 || seat >= S.n || !a) return false;
    if (a.t === 'note') { const k = String(a.k || '').slice(0, 4); if (!/^[smp]\d$/.test(k)) return false; const v = a.v | 0; if (v) S.notes[seat][k] = v % 3; else delete S.notes[seat][k]; return []; }
    if (a.t === 'pin') { const k = a.k; if (!['s', 'm', 'p'].includes(k)) return false; const v = a.v | 0; S.pins[seat][k] = S.pins[seat][k] === v ? -1 : v; return [{ t: 'sfx', n: 'click' }]; }
    return false;
  },
  startVote(S, by) { S.phase = 'vote'; S.accuser = by; S.vq = Array.from({ length: S.n }, (_, k) => (by + k) % S.n); S.votes = []; },
  finish(S, ev) {
    const C = myCase(S.cid), pick = k => {
      const cnt = {}; S.votes.forEach(v => { cnt[v[k]] = (cnt[v[k]] || 0) + 1; });
      const mx = Math.max(...Object.values(cnt)), top = Object.keys(cnt).filter(x => cnt[x] === mx).map(Number);
      return top.length === 1 ? top[0] : (top.includes(S.votes[S.accuser][k]) ? S.votes[S.accuser][k] : top[0]);
    };
    const f = { s: pick('s'), m: pick('m'), p: pick('p') }, [ts, tm, tp] = C.ans;
    const hit = [f.s === ts, f.m === tm, f.p === tp], stars = hit.filter(Boolean).length + (hit.every(Boolean) && S.clock >= 2 ? 1 : 0);
    S.final = { ...f, hit, stars, ok: hit.every(Boolean), clock: S.clock }; S.over = true; S.phase = 'end';
    ev.push(S.final.ok ? { t: 'fx', k: 'big', x: '사건 해결!', e: '1f50d' } : { t: 'banner', x: '미해결… 진실이 밝혀졌어요', c: 'bad' });
  },
  log(S, x) { S.log.push(x); if (S.log.length > 40) S.log.shift(); },
  ai(S, seat, pr, lv) { return myAi(S, seat, pr, lv); },
  view(S, seat) {
    const C = myCase(S.cid), me = seat >= 0 && seat < S.n;
    return {
      n: S.n, cid: S.cid, pub: S.pub.slice(), shared: S.shared.slice(), shareBy: { ...S.shareBy }, hand: me ? S.hands[seat].slice() : [], counts: S.hands.map(h => h.length),
      deck: S.deck.length, clock: S.clock, clock0: S.clock0, turn: S.turn, phase: S.phase, notes: me ? { ...S.notes[seat] } : {}, pins: S.pins.map(p => ({ ...p })),
      voted: S.votes.map(v => !!v), vq: S.vq.slice(), accuser: S.accuser, over: S.over, final: S.final ? { ...S.final } : null, log: S.log.slice(-6),
      // 끝나면 모두의 단서와 투표를 공개
      reveal: S.over ? { hands: S.hands.map(h => h.slice()), deck: S.deck.slice(), votes: S.votes.map(v => ({ ...v })) } : null,
    };
  },
  result(S) {
    const ok = !!(S.final && S.final.ok);
    return { places: Array.from({ length: S.n }, (_, i) => i), draw: false, scores: new Array(S.n).fill(S.final ? S.final.stars : 0), winTeam: ok ? 0 : 1, coop: true, success: ok, stars: S.final ? S.final.stars : 0, note: S.final ? `범인 ${S.final.hit[0] ? '⭕' : '❌'} · 수단 ${S.final.hit[1] ? '⭕' : '❌'} · 장소 ${S.final.hit[2] ? '⭕' : '❌'}${S.final.stars ? ' · ' + '★'.repeat(S.final.stars) : ''}` : '' };
  },
};

/* ---------- AI 탐정 ---------- */
function myKnown(S, seat) { return [...S.pub, ...S.shared, ...S.hands[seat]]; }
/** 내가 아는 것으로 항목마다 하나로 정해진 것 → 핀 */
function myPinOf(W) { const c = myCands(W); return { s: c.s.length === 1 ? c.s[0] : -1, m: c.m.length === 1 ? c.m[0] : -1, p: c.p.length === 1 ? c.p[0] : -1 }; }
function myAi(S, seat, pr, lv) {
  const C = myCase(S.cid), W = myWorlds(C);
  const pubIds = [...S.pub, ...S.shared], Wpub = myFilter(C, W, pubIds), Wme = myFilter(C, Wpub, S.hands[seat]);
  const Tpub = myTriples(Wpub).length, Tme = myTriples(Wme), pin = lv >= 1 ? myPinOf(Wme) : undefined;
  const agree = t => S.pins.reduce((a, pn, k) => a + (k === seat ? 0 : (pn.s === t[0]) + (pn.m === t[1]) + (pn.p === t[2])), 0);
  if (pr.type === 'vote') {
    if (Tme.length === 1) { const [s, m, p] = Tme[0]; return { t: 'vote', s, m, p }; }
    // 남은 후보 중 다른 사람들이 핀으로 꽂은 생각과 많이 맞는 것
    const best = Tme.slice().sort((x, y) => agree(y) - agree(x) || RNG.float() - .5)[0] || [0, 0, 0];
    return { t: 'vote', s: best[0], m: best[1], p: best[2] };
  }
  const h = S.hands[seat];
  // 모두가 아는 것만으로 답이 하나 → 지목
  if (Tpub === 1) return { t: 'accuse', pin };
  // 나는 답을 알고, 다른 사람들 핀도 모두 같은 답 → 지목
  if (Tme.length === 1 && lv >= 1) {
    const t = Tme[0], all = S.pins.every((pn, k) => k === seat || (pn.s === t[0] && pn.m === t[1] && pn.p === t[2]));
    if (all || S.clock <= 1 || !h.length) return { t: 'accuse', pin };
  }
  if (lv === 0 && h.length && RNG.chance(.35)) return { t: 'share', c: RNG.pick(h), pin };
  if (h.length) {
    // 바로 줄어드는 정도 + 내 다른 단서와 짝을 이루면 줄어드는 정도 + 내 추리에 기여한 정도
    let best = null;
    for (const c of h) {
      const W1 = myFilter(C, Wpub, [c]), t1 = myTriples(W1).length;
      let pair = t1; for (const d of h) if (d !== c) pair = Math.min(pair, myTriples(myFilter(C, W1, [d])).length);
      const marg = myTriples(myFilter(C, Wpub, h.filter(d => d !== c))).length - Tme.length;
      const g = (Tpub - t1) * 10 + (t1 - pair) * 3 + marg + RNG.float() * (lv >= 2 ? .5 : 4);
      if (!best || g > best.g) best = { g, c };
    }
    if (best.g >= 1 || !S.deck.length) return { t: 'share', c: best.c, pin };
  }
  if (S.deck.length) return { t: 'dig', pin };
  if (h.length) return { t: 'share', c: h[0], pin };
  return { t: 'accuse', pin };
}

/* ---------- 화면 ---------- */
const MY_NOTE = ['', '✕', '?'];
function myClueCard(C, i, o = {}) {
  return `<div class="my-card${o.cls ? ' ' + o.cls : ''}"${o.ui ? ` data-ui="${o.ui}"` : ''}><span class="my-cn">${o.tag || ''}</span><p>${esc(C.C[i][0])}</p>${o.by != null ? `<small>${o.by}</small>` : ''}</div>`;
}
function myRender(V, ui) {
  const C = myCase(V.cid), L = ui.local, myTurn = !!(V.prompt && V.prompt.type === 'turn'), myVote = !!(V.prompt && V.prompt.type === 'vote');
  const tab = L.myTab || 'case';
  const clock = `<div class="my-clock" title="남은 시간">${Array.from({ length: V.clock0 }, (_, i) => `<i class="${i < V.clock ? 'on' : ''}"></i>`).join('')}<b>${V.clock}</b></div>`;
  const seats = Array.from({ length: V.n }, (_, s) => {
    const pin = V.pins[s], pinTxt = [pin.s >= 0 ? C.S[pin.s][0] : '', pin.m >= 0 ? C.M[pin.m][0] : '', pin.p >= 0 ? C.P[pin.p][0] : ''].filter(Boolean).join(' · ');
    return `<div class="my-seat${s === V.turn && V.phase === 'play' && !V.over ? ' cur' : ''}${s === V.me ? ' me' : ''}${V.phase === 'vote' && V.vq[0] === s ? ' cur' : ''}" data-seat="${s}">${img(V.P[s].av)}<span class="ld-nm">${esc(V.P[s].name)}</span><span class="my-hc">${img('1f4dc', 'ic')}${V.counts[s]}</span>${V.voted[s] ? '<i class="my-vd">투표</i>' : ''}${pinTxt ? `<span class="my-pin">${esc(pinTxt)}</span>` : ''}</div>`;
  }).join('');
  const tabs = [['case', '사건 파일'], ['clue', `단서 ${V.pub.length + V.shared.length}`], ['mine', `내 단서 ${V.hand.length}`], ['note', '추리 노트']]
    .map(([k, t]) => `<button class="my-tab${tab === k ? ' on' : ''}" data-ui="tab:${k}">${t}</button>`).join('');
  let body = '';
  if (V.over && V.final) body = myEnd(C, V);
  else if (tab === 'case') {
    body = `<div class="my-case"><h3>${esc(C.title)}</h3><p class="my-where">${esc(C.where)}</p>${C.intro.map(x => `<p>${esc(x)}</p>`).join('')}
      <h4>용의자</h4><div class="my-list">${C.S.map(([n, r, d, cl]) => `<div class="my-sus"><b>${esc(n)}</b> <small>${esc(r)}</small><br>${esc(d)}<br><i>“${esc(cl)}”</i></div>`).join('')}</div>
      <h4>수단 후보</h4><div class="my-chips">${C.M.map(m => `<span>${esc(m[0])}</span>`).join('')}</div><h4>장소 후보</h4><div class="my-chips">${C.P.map(p => `<span>${esc(p[0])}</span>`).join('')}</div></div>`;
  } else if (tab === 'clue') {
    body = `<div class="my-cards">${V.pub.map(i => myClueCard(C, i, { tag: '사건 파일', cls: 'pub' })).join('')}${V.shared.map(i => myClueCard(C, i, { tag: '공개', by: esc(V.P[V.shareBy[i]].name) + ' 공개' })).join('')}</div>${V.shared.length ? '' : '<p class="my-empty">아직 공개한 단서가 없어요</p>'}`;
  } else if (tab === 'mine') {
    const sel = myTurn ? L.mySel : null;
    body = V.hand.length ? `<div class="my-cards">${V.hand.map(i => myClueCard(C, i, { tag: '비밀', cls: 'sec' + (sel === i ? ' sel' : '') + (myTurn ? ' tap' : ''), ui: myTurn ? `pick:${i}` : '' })).join('')}</div>` : '<p class="my-empty">비밀 단서가 없어요. 현장 조사로 얻을 수 있어요</p>';
  } else {
    const row = (k, arr) => arr.map((x, i) => { const v = V.notes[k + i] || 0, pin = V.pins[V.me] && V.pins[V.me][k] === i; return `<button class="my-nt v${v}${pin ? ' pin' : ''}" data-ui="note:${k}${i}"><span>${esc(x[0])}</span><b>${MY_NOTE[v]}</b></button><button class="my-pinb${pin ? ' on' : ''}" data-ui="pin:${k}:${i}" title="내 생각으로 표시">${img('1f4cc', 'ic')}</button>`; }).join('');
    body = `<div class="my-note"><p class="small">눌러서 <b>✕</b>(아님) · <b>?</b>(수상) 표시는 나만 봐요. ${img('1f4cc', 'ic')}을 누르면 <b>내 생각</b>이 모두에게 보여요.</p><h4>범인</h4><div class="my-ng">${row('s', C.S)}</div><h4>수단</h4><div class="my-ng">${row('m', C.M)}</div><h4>장소</h4><div class="my-ng">${row('p', C.P)}</div></div>`;
  }
  const table = `<div class="my"><div class="my-top">${clock}<div class="my-seats">${seats}</div></div><div class="my-tabs">${V.over ? '' : tabs}</div><div class="my-body" data-scroll="my-${V.over ? 'end' : tab}">${body}</div></div>`;
  let bar = '';
  if (V.over) bar = `<div class="hint-line">진실과 모든 단서를 확인해 보세요</div>${btn(`${img('1f3c6', 'ic')} 결과 보기`, { t: 'done' }, 'yellow', { big: true })}`;
  else if (myVote) {
    const vs = L.myVote || (L.myVote = { s: -1, m: -1, p: -1 });
    const pick = (k, arr, lab) => `<div class="my-vrow"><b>${lab}</b>${arr.map((x, i) => `<button class="my-vb${vs[k] === i ? ' on' : ''}" data-ui="vote:${k}:${i}">${esc(x[0])}</button>`).join('')}</div>`;
    bar += `<div class="my-vote"><div class="hint-line">비밀 투표: 범인·수단·장소를 하나씩</div>${pick('s', C.S, '범인')}${pick('m', C.M, '수단')}${pick('p', C.P, '장소')}</div>`;
    const done = vs.s >= 0 && vs.m >= 0 && vs.p >= 0;
    bar += btn(`${img('1f5f3-fe0f', 'ic')} 투표하기`, done ? { t: 'vote', ...vs } : null, done ? 'yellow' : 'gray', { disabled: !done, big: true });
  } else if (myTurn) {
    const sel = L.mySel != null && V.hand.includes(L.mySel) ? L.mySel : null;
    bar += `<div class="hint-line">내 차례 (시계 ${V.clock})<br><small>하나를 골라요</small></div>`;
    bar += btn(`${img('1f4e2', 'ic')} 단서 공개`, sel != null ? { t: 'share', c: sel } : null, sel != null ? 'yellow' : 'white', sel != null ? { sub: '고른 단서를 모두에게' } : { ui: 'tab:mine', sub: '내 단서에서 고르기' });
    bar += btn(`${img('1f50e', 'ic')} 현장 조사`, V.deck ? { t: 'dig' } : null, 'green', { disabled: !V.deck, sub: `새 비밀 단서 1장 (남은 ${V.deck})` });
    bar += btn(`${img('1f446', 'ic')} 지목하기`, { t: 'accuse' }, 'pink', { sub: '지금 다 같이 투표' });
  } else bar = `<div class="hint-line">${V.phase === 'vote' ? `${esc(V.P[V.vq[0]].name)}의 투표…` : waitMsg(V)}<br><small>추리 노트와 ${img('1f4cc', 'ic')} 내 생각 표시는 언제든 돼요</small></div>`;
  return { table, bar };
}
function myEnd(C, V) {
  const F = V.final, [ts, tm, tp] = C.ans, R = V.reveal;
  const row = (lab, arr, k, t) => `<tr><td>${lab}</td><td class="${F.hit[k] ? 'ok' : 'no'}">${esc(arr[F[['s', 'm', 'p'][k]]][0])} ${F.hit[k] ? '⭕' : '❌'}</td><td>${esc(arr[t][0])}</td></tr>`;
  const votes = R ? R.votes.map((v, s) => `<div>${img(V.P[s].av)}${esc(C.S[v.s][0])} · ${esc(C.M[v.m][0])} · ${esc(C.P[v.p][0])}</div>`).join('') : '';
  return `<div class="my-end"><h3>${F.ok ? '사건 해결!' : '미해결…'} <span class="my-stars">${'★'.repeat(F.stars)}${'☆'.repeat(Math.max(0, 4 - F.stars))}</span></h3>
    <table class="rb-tbl my-res"><tr><td></td><td>우리 답</td><td>진실</td></tr>${row('범인', C.S, 0, ts)}${row('수단', C.M, 1, tm)}${row('장소', C.P, 2, tp)}</table>
    <h4>동기</h4><p>${esc(C.motive)}</p><h4>어떻게</h4><p>${esc(C.trick)}</p>${C.outro.map(x => `<p>${esc(x)}</p>`).join('')}
    <h4>투표</h4><div class="my-votes">${votes}</div>
    <h4>모든 단서</h4><div class="my-cards">${C.C.map((c, i) => myClueCard(C, i, { tag: V.pub.includes(i) ? '사건 파일' : V.shared.includes(i) ? '공개됨' : '못 본 단서', cls: V.pub.includes(i) || V.shared.includes(i) ? '' : 'unseen' })).join('')}</div>
    <p class="small">★ 3개 = 범인·수단·장소 모두 맞힘 · 시계를 2칸 이상 남기고 해결하면 ★ 하나 더</p></div>`;
}
MYSTERY.render = myRender;
MYSTERY.afterRender = function (V, ui) {
  if (!(V.prompt && V.prompt.type === 'vote')) ui.local.myVote = null;
  if (V.over && V.final && !ui.local.mySaved && V.mode !== 'online-guest') { ui.local.mySaved = 1; try { const d = Save.d.mystery || (Save.d.mystery = {}); d[V.cid] = Math.max(d[V.cid] || 0, V.final.ok ? V.final.stars : 0); Save.save(); } catch (e) { } }
};
MYSTERY.onUi = function (n, t, ui, V) {
  const L = ui.local; Sound.play('click');
  if (n.startsWith('tab:')) { L.myTab = n.slice(4); return ui.rerender(); }
  if (n.startsWith('pick:')) { const i = +n.slice(5); L.mySel = L.mySel === i ? null : i; return ui.rerender(); }
  // 메모·핀은 차례와 상관없는 행동: 이 기기 판이면 바로, 온라인 손님이면 방장에게 보냄
  const side = a => { if (typeof Match !== 'undefined' && CUR instanceof Match) CUR.side(V.me, a); else ui.send(a); };
  if (n.startsWith('note:')) { const k = n.slice(5), v = ((V.notes[k] || 0) + 1) % 3; return side({ t: 'note', k, v }); }
  if (n.startsWith('pin:')) { const [, k, i] = n.split(':'); return side({ t: 'pin', k, v: +i }); }
  if (n.startsWith('vote:')) { const [, k, i] = n.split(':'); const vs = L.myVote || (L.myVote = { s: -1, m: -1, p: -1 }); vs[k] = +i; return ui.rerender(); }
};
GAMES.mystery = MYSTERY;

const MYSTERY_RULES = [
  ['목표', '<p>모두 <b>한 팀</b>이에요. 흩어진 단서를 모아 <b>범인 · 수단 · 장소</b>를 함께 맞히면 사건 해결! (3~5인)</p>'],
  ['단서', '<ul><li><b>사건 파일</b>: 모두가 처음부터 보는 단서예요.</li><li><b>비밀 단서</b>: 각자 몇 장씩 받아요. 나만 볼 수 있어요.</li><li>단서 하나로는 답이 잘 안 나와요. 여러 사람의 단서를 <b>합쳐야</b> 풀려요.</li></ul>'],
  ['내 차례 (시계 한 칸)', '<p>아래 셋 중 하나를 해요. 할 때마다 <b>시계</b>가 한 칸 줄어요.</p><ul><li><b>단서 공개</b>: 내 비밀 단서 하나를 모두에게 보여 줘요.</li><li><b>현장 조사</b>: 남은 단서 더미에서 1장을 몰래 가져와요.</li><li><b>지목하기</b>: 이제 됐다 싶으면 바로 투표로 넘어가요.</li></ul>'],
  ['언제든 공짜로', '<ul><li><b>추리 노트</b>: 후보를 눌러 ✕(아님) · ?(수상)를 표시해요. 나만 봐요.</li><li><b>내 생각</b> 📌: 범인·수단·장소마다 하나씩 핀을 꽂으면 모두에게 보여요. 말로 못 하는 대신 생각을 나누는 방법이에요.</li></ul>'],
  ['투표와 결과', '<p>시계가 다 되거나 누가 지목하면 모두 차례로 <b>비밀 투표</b>를 해요. 항목마다 표가 가장 많은 답이 팀의 답이고, 같으면 지목한 사람의 답을 따라요.</p><p>맞힌 항목마다 ★, 셋 다 맞히고 시계가 2칸 이상 남으면 ★ 하나 더! 끝나면 진실과 모든 단서가 공개돼요.</p>'],
  ['팁', '<p>공개할 단서는 <b>남이 모를 것 같은</b> 것부터. "범인은 ○○한 사람" 같은 단서와 "○○한 사람은 누구누구" 같은 단서는 짝을 이뤄요. 혼자 다 풀렸으면 핵심 단서를 공개해서 모두가 같은 답에 투표하게 하세요.</p>'],
];
