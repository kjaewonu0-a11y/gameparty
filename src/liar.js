'use strict';
/* =========================================================
   거짓말 주사위 (2~6인): 내 주사위만 보고 모두의 주사위를 어림해 부르고, 의심하고, 속이기
   - 내 주사위는 내가 직접 컵으로 던짐(물리로 멈춘 눈). 상대 주사위는 가려져 있음
   - "4가 3개" → 다음 사람은 더 높게 부르거나 "거짓말!" 하거나 "딱 맞아!"
   - 1은 조커: 어떤 눈으로도 쳐 줌
   ========================================================= */
/** 전체 주사위에서 눈 f의 개수 (1은 조커) */
const lrCount = (dice, f) => dice.reduce((a, d) => a + d.filter(v => v === f || v === 1).length, 0);
const lrG = f => f + (f === 3 || f === 6 ? '이' : '가');
/** 부르기가 규칙에 맞는지 */
const lrValid = (bid, c, f, total) => Number.isInteger(c) && Number.isInteger(f) && f >= 2 && f <= 6 && c >= 1 && c <= total && (!bid || c > bid.c || (c === bid.c && f > bid.f));
/** 모르는 주사위 n개 중 조건에 맞는 게 k개 이상일 확률 (한 개당 1/3) */
function lrProb(n, k) { if (k <= 0) return 1; if (k > n) return 0; let p = Math.pow(2 / 3, n), s = 0; for (let i = 0; i <= n; i++) { if (i >= k) s += p; p = p * (n - i) / (i + 1) / 2; } return Math.min(1, s); }
const lrPeq = (n, k) => k < 0 || k > n ? 0 : lrProb(n, k) - lrProb(n, k + 1);

const LIAR = {
  id: 'liar', name: '거짓말 주사위', icon: '1f925', color: 'red', minP: 2, maxP: 6, hidden: true, ready: true,
  tag: '2~6인 · 속이고 의심하기', goal: '마지막까지 주사위를 지키기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, d0 = o.lrDice === 3 ? 3 : 5;
    const S = { n, d0, cnt: new Array(n).fill(d0), dice: [], rolls: [], rolled: [], human: P.map(p => p.kind !== 'ai'), hot: o.mode === 'hot' || P.filter(p => p.kind === 'local').length > 1, online: o.mode === 'online', turn: RNG.int(n), round: 0, phase: 'roll', bid: null, bids: [], rev: null, dead: [], over: false, winner: -1, names: P.map(p => p.name), msg: '' };
    this.deal(S); S._ev = [{ t: 'banner', x: `${P[S.turn].name}부터!` }];
    return S;
  },
  /** 새 판: AI는 이 순간 굴리고, 사람은 직접 던짐 */
  deal(S) {
    S.round++; S.phase = 'roll'; S.bid = null; S.bids = new Array(S.n).fill(null); S.rev = null; S.rolls = new Array(S.n).fill(null);
    S.dice = S.cnt.map((c, s) => S.human[s] ? [] : Array.from({ length: c }, () => RNG.int(6) + 1)); S.rolled = S.cnt.map((c, s) => !S.human[s] || !c);
    if (S.rolled.every(Boolean)) S.phase = 'bid';
  },
  total(S) { return S.cnt.reduce((a, b) => a + b, 0); },
  next(S) {
    if (S.over) return null;
    if (S.phase === 'roll') { const w = S.rolled.map((r, s) => r ? -1 : s).filter(s => s >= 0); return S.hot || w.length === 1 ? { seat: w[0], type: 'roll', quiet: S.round > 1 } : { seat: null, type: 'roll', race: { seats: w } }; }
    if (S.phase === 'reveal') return { seat: null, type: 'reveal', race: { seats: S.online ? [] : S.human.map((h, s) => h ? s : -1).filter(s => s >= 0) }, quiet: true, auto: (S.online ? 6500 : S.human.some((h, s) => h && S.cnt[s]) ? 60000 : 3200) / speedF() * (TURBO ? .02 : 1) };
    return { seat: S.turn, type: 'bid' };
  },
  aiDelay(S, s, pr) { if (pr.type === 'reveal') return null; return TURBO ? 15 : pr.type === 'roll' ? 300 : (1300 + RNG.float() * 1300) * (S.human.some((h, i) => h && S.cnt[i]) ? 1 : .4); },
  act(S, seat, a) {
    if (S.over || !a) return false; const ev = [], N = S.names;
    if (S.phase === 'roll') {
      if (a.t !== 'roll' || !(seat >= 0) || S.rolled[seat]) return false; const k = S.cnt[seat];
      const v = Array.isArray(a.vals) && a.vals.length === k && a.vals.every(x => Number.isInteger(x) && x >= 1 && x <= 6) ? a.vals.slice() : Array.from({ length: k }, () => RNG.int(6) + 1);
      S.dice[seat] = v; S.rolled[seat] = true; S.rolls[seat] = { id: RNG.u32().toString(36), which: v.map((_, i) => i), vals: v, tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.round, seat };
      if (S.rolled.every(Boolean)) { S.phase = 'bid'; S.msg = `모두 굴렸어요. ${N[S.turn]}부터 불러요`; }
      if (S.human[seat] && !TURBO) S._pause = (typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0) / speedF() + 150;
      return ev;
    }
    if (S.phase === 'reveal') {
      if (a.t !== 'auto' && a.t !== 'next') return false; const R = S.rev;
      let nx = R.gain ? R.who : R.loser; while (!S.cnt[nx]) nx = (nx + 1) % S.n;
      S.turn = nx; this.deal(S); S.msg = `새 판! ${N[nx]}부터 불러요`; return [{ t: 'sfx', n: 'rattle' }];
    }
    if (seat !== S.turn) return false; const total = this.total(S);
    if (a.t === 'bid') {
      const c = a.c | 0, f = a.f | 0; if (!lrValid(S.bid, c, f, total)) return false;
      S.bid = { c, f, by: seat }; S.bids[seat] = { c, f }; S.msg = `${N[seat]}: ${lrG(f)} ${c}개!`;
      do { S.turn = (S.turn + 1) % S.n; } while (!S.cnt[S.turn]);
      ev.push({ t: 'sfx', n: 'chip' }); return ev;
    }
    if (a.t !== 'liar' && a.t !== 'exact' || !S.bid) return false;
    const { c, f, by } = S.bid, count = lrCount(S.dice, f), cntB = S.cnt.slice(); let loser = -1, gain = false, good;
    if (a.t === 'liar') { good = count < c; loser = good ? by : seat; }
    else { good = count === c; if (good) gain = S.cnt[seat] < S.d0; else loser = seat; }
    if (loser >= 0) { S.cnt[loser]--; if (!S.cnt[loser]) S.dead.push(loser); } else if (gain) S.cnt[seat]++;
    S.rev = { bid: { c, f, by }, who: seat, type: a.t, count, good, loser, gain: a.t === 'exact' && good, plus: gain, dice: S.dice.map(d => d.slice()), before: cntB, out: loser >= 0 && !S.cnt[loser] };
    if (loser < 0) S.rev.loser = seat;
    S.msg = ''; S.phase = 'reveal'; ev.push({ t: 'say', s: seat, x: a.t === 'liar' ? '거짓말!' : '딱 맞아!' }, { t: 'sfx', n: 'turn' });
    if (S.n - S.dead.length <= 1) { S.over = true; S.winner = S.cnt.findIndex(x => x > 0); S._pause = TURBO ? 0 : 5200; }
    return ev;
  },
  ai(S, seat, pr, lv) { if (pr.type === 'roll') return { t: 'roll' }; if (pr.type === 'reveal') return { t: 'next' }; return lrAi(this, S, seat, lv); },
  dxm(S, me, pr) {
    if (S.phase !== 'bid' || !S.bid && (!pr || pr.seat !== me)) return null;
    const cnt = S.bid ? lrCount(S.dice, S.bid.f) : null, r = { count: cnt, lie: S.bid ? cnt < S.bid.c : false, rec: null };
    if (pr && pr.seat === me) {
      if (S.bid && r.lie) r.rec = { t: 'liar' }; else if (S.bid && cnt === S.bid.c) r.rec = { t: 'exact' };
      else { let b = null; for (let f = 2; f <= 6; f++) { const c = lrCount(S.dice, f); if (lrValid(S.bid, c, f, this.total(S)) && (!b || c > b.c || (c === b.c && f > b.f))) b = { t: 'bid', c, f }; } r.rec = b || lrAi(this, S, me, 2); }
    }
    return r;
  },
  view(S, seat) {
    const me = seat >= 0 && seat < S.n;
    return { n: S.n, d0: S.d0, cnt: S.cnt.slice(), total: this.total(S), turn: S.turn, round: S.round, phase: S.phase, bid: S.bid ? { ...S.bid } : null, bids: S.bids.map(b => b ? { ...b } : null), rolled: S.rolled.slice(), mine: me ? S.dice[seat].slice() : [], roll: me ? S.rolls[seat] : null, rev: S.rev, dead: S.dead.slice(), over: S.over, winner: S.winner, msg: S.msg };
  },
  result(S) {
    const order = [...Array(S.n).keys()].sort((a, b) => S.cnt[b] - S.cnt[a] || S.dead.indexOf(b) - S.dead.indexOf(a));
    return { places: order, draw: false, scores: S.cnt.slice(), fmt: S.cnt.map(c => c ? `주사위 ${c}개` : '탈락') };
  },
};

/* ---------- AI: 내 주사위와 남들이 부른 걸 보고 어림 (남의 주사위는 보지 않음) ---------- */
function lrAi(G, S, seat, lv) {
  const my = S.dice[seat], total = G.total(S), un = total - my.length, own = f => my.filter(v => v === f || v === 1).length;
  // 남이 부른 눈은 실제로 가지고 있을 가능성이 조금 높음
  const lean = f => lv === 0 ? 0 : S.bids.reduce((a, b, s) => a + (b && s !== seat && b.f === f ? (lv >= 2 ? .55 : .3) : 0), 0);
  const pGe = (c, f) => { const k = c - own(f) - lean(f), lo = Math.floor(k), t = k - lo; return lrProb(un, lo) * (1 - t) + lrProb(un, lo + 1) * t; };
  const nz = [.3, .14, .06, .01][lv], R = () => (RNG.float() - .5) * 2 * nz;
  let best = null; const add = (v, a) => { if (!best || v > best.v) best = { v, a }; };
  if (S.bid) { const p = pGe(S.bid.c, S.bid.f); add(1 - p + R(), { t: 'liar' }); if (lv >= 1) { const q = lrPeq(un, S.bid.c - own(S.bid.f)); add(q * (S.cnt[seat] < S.d0 ? 1.35 : 1) + R() * .5, { t: 'exact' }); } }
  const bluff = lv >= 1 && RNG.chance(.16), tell = RNG.int(5) + 2; // 가끔은 없는 눈을 불러 속임
  for (let f = 2; f <= 6; f++) {
    let c0 = S.bid ? (f > S.bid.f ? S.bid.c : S.bid.c + 1) : Math.max(1, Math.round((own(f) + un / 3) * (.55 + RNG.float() * .35)));
    for (let c = c0; c <= Math.min(total, c0 + (lv >= 2 ? 2 : 1)); c++) {
      if (!lrValid(S.bid, c, f, total)) continue; const p = pGe(c, f), pub = lrProb(total, c); // pub: 남들이 보기에 그럴듯한 정도 → 안 잡힐 가능성
      const v = p + (1 - p) * pub * .75 + (own(f) - 1) * .03 + (c - c0) * (p > .75 ? .06 : -.02) + (bluff && f === tell ? .22 : 0) + (S.bid ? 0 : c * .02) + R(); add(v, { t: 'bid', c, f });
    }
  }
  return best.a;
}

/* ---------- 화면 ---------- */
const lrDie = (v, cls = '') => dieSvg(v, 'lr-d ' + cls);
function lrFace(f, c) { return `<span class="lr-bid">${lrDie(f, 'big')}<b>× ${c}</b></span>`; }
LIAR.render = function (V, ui) {
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null, L = ui.local, R = V.phase === 'reveal' ? V.rev : null, rolling = V.phase === 'roll';
  const busy = !!(D3 && V.roll && !R && D3.pending(V.roll)), myRoll = !!(V.prompt && V.prompt.type === 'roll') && !busy, myBid = !!(V.prompt && V.prompt.type === 'bid') && !busy;
  let hit = 0; const total = R ? R.before.reduce((a, b) => a + b, 0) : V.total, order = V.me >= 0 ? [...others(V, V.n), V.me] : [...Array(V.n).keys()];
  const box = s => {
    const c = R ? R.before[s] : V.cnt[s], me = s === V.me; let dice = '';
    if (R) dice = R.dice[s].map(v => { const ok = v === R.bid.f || v === 1; if (ok) hit++; return `<span class="lr-r${ok ? ' ok' : ''}" style="animation-delay:${ok ? 500 + hit * 260 : 260}ms">${lrDie(v)}</span>`; }).join('');
    else if (me && !busy && V.mine.length) dice = V.mine.map(v => `<span${V.bid && (v === V.bid.f || v === 1) ? ' class="mk"' : ''}>${lrDie(v)}</span>`).join('');
    else dice = Array.from({ length: c }, () => '<span class="lr-q">?</span>').join('');
    const b = V.bids[s], last = V.bid && V.bid.by === s;
    return `<div class="lr-seat${me ? ' me' : ''}${!V.over && !R && !rolling && s === V.turn ? ' cur' : ''}${c ? '' : ' dead'}" data-seat="${s}" data-keep="lr-s${s}-${V.round}-${R ? 'r' : 'p'}"><div class="lr-h">${img(V.P[s].av)}<b>${esc(V.P[s].name)}</b>${rolling ? (V.rolled[s] ? '<i>준비</i>' : '<i class="w">굴리는 중</i>') : b && !R ? `<i class="${last ? 'l' : 'o'}">${b.f}×${b.c}</i>` : ''}</div><div class="lr-ds">${c ? dice : '<small>탈락</small>'}</div></div>`;
  };
  const seats = order.map(box);
  let mid;
  if (R) {
    const N = V.P, t0 = 700 + hit * 260, who = esc(N[R.who].name), by = esc(N[R.bid.by].name);
    const res = R.type === 'liar' ? (R.good ? `거짓말이었어요! <b>${by}</b> 주사위 −1` : `진짜였어요! <b>${who}</b> 주사위 −1`) : R.good ? `딱 맞았어요! <b>${who}</b> ${R.plus ? '주사위 +1' : '(이미 주사위가 가득)'}` : `딱이 아니에요! <b>${who}</b> 주사위 −1`;
    mid = `<div class="lr-mid rev" data-keep="lr-rev${V.round}"><div class="lr-t">${by}: ${lrG(R.bid.f)} ${R.bid.c}개 → ${who}: <b>${R.type === 'liar' ? '거짓말!' : '딱 맞아!'}</b></div><div class="lr-cmp"><span>${lrDie(R.bid.f, 'big')}<em>부른 수</em><b>${R.bid.c}</b></span><span class="lr-real" style="animation-delay:${t0}ms"><em>실제로</em><b class="${R.count >= R.bid.c ? 'good' : 'bad'}">${R.count}</b></span></div><div class="lr-res ${R.good ? 'good' : 'bad'}" style="animation-delay:${t0 + 350}ms">${res}${R.out ? '<br>탈락!' : ''}</div></div>`;
  } else mid = `<div class="lr-mid" data-keep="lr-mid">${V.bid ? `<div class="lr-t">${esc(V.P[V.bid.by].name)}</div>${lrFace(V.bid.f, V.bid.c)}<div class="lr-t2">${lrG(V.bid.f)} <b>${V.bid.c}개</b> 이상 있다!</div>` : `<div class="lr-t">${rolling ? '컵을 던져 내 주사위를 굴려요' : '첫 번째로 부를 차례'}</div><div class="lr-t2">${rolling ? '내 눈은 나만 볼 수 있어요' : `${esc(V.P[V.turn].name)}${V.turn === V.me ? ' (나)' : ''}`}</div>`}<div class="lr-tot">남은 주사위 모두 <b>${total}개</b> · 1은 조커</div></div>`;
  const show3 = !R && V.me >= 0 && V.cnt[V.me] > 0;
  const table = `<div class="lr n${V.n}"><div class="lr-opps">${seats.slice(0, V.me >= 0 ? -1 : undefined).join('')}</div><div class="lr-main">${mid}<div class="lr-tray${show3 ? '' : ' off'}" id="lr-host" data-keep="lr-host"></div></div>${V.me >= 0 ? seats[seats.length - 1] : ''}</div>`;
  let bar = '';
  if (R) bar = `<div class="hint-line lr-wait">컵을 모두 열었어요</div>${V.prompt ? btn(V.over ? '결과 보기' : '다음 판', { t: 'next' }, 'yellow', { big: true }) : ''}`;
  else if (V.over) bar = '';
  else if (myRoll) {
    if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
    bar += `<div class="hint-line">컵을 <b>잡고 흔들다가 휙</b> 던지거나 버튼을 눌러요</div>` + btn(`${img('1f3b2', 'ic')} 굴리기`, null, 'yellow', { ui: 'throw', big: true });
  } else if (myBid) {
    const b = V.bid; if (!L.lr || L.lr.r !== V.round + ':' + (b ? b.c + ',' + b.f : '-')) { const f = b ? (b.f < 6 ? b.f + 1 : 2) : [2, 3, 4, 5, 6].sort((x, y) => V.mine.filter(v => v === y).length - V.mine.filter(v => v === x).length)[0]; L.lr = { r: V.round + ':' + (b ? b.c + ',' + b.f : '-'), f, c: b ? (b.f < 6 ? b.c : b.c + 1) : Math.max(1, Math.round(V.total * .2)) }; }
    const q = L.lr, ok = lrValid(b, q.c, q.f, V.total), X = V.dxm;
    if (X) bar += dxmBox(X, `${b ? `${b.f}(+1)은 실제로 <b>${X.count}개</b> → ${X.lie ? '<b>거짓말</b>이에요' : X.count === b.c ? '<b>딱 맞아요</b>' : '진짜예요'}<br>` : ''}추천: <b>${X.rec.t === 'liar' ? '거짓말!' : X.rec.t === 'exact' ? '딱 맞아!' : `${X.rec.f} × ${X.rec.c}`}</b>`);
    const my = V.mine.filter(v => v === q.f || v === 1).length, p = Math.round(lrProb(V.total - V.mine.length, q.c - my) * 100);
    bar += `<div class="lr-pick"><div class="lr-fs">${[2, 3, 4, 5, 6].map(f => `<button class="${q.f === f ? 'on' : ''}" data-ui="f${f}">${lrDie(f)}</button>`).join('')}</div><div class="lr-ct"><button data-ui="c-"${q.c > 1 && lrValid(b, q.c - 1, q.f, V.total) ? '' : ' disabled'}>−</button><b>${q.c}개</b><button data-ui="c+"${q.c < V.total ? '' : ' disabled'}>+</button></div>${V.easy ? `<small>진짜일 가능성 약 ${p}%</small>` : `<small>내가 가진 것 ${my}개</small>`}</div>`;
    bar += btn(`${q.f} × ${q.c} 부르기`, ok ? { t: 'bid', c: q.c, f: q.f } : null, ok ? 'yellow' : 'gray', { disabled: !ok });
    if (b) bar += btn('거짓말!', { t: 'liar' }, 'pink half') + btn('딱 맞아!', { t: 'exact' }, 'purple half');
  } else bar = `<div class="hint-line">${busy ? '데구르르…' : rolling ? '다른 사람이 굴리는 중…' : waitMsg(V)}${V.msg && !busy ? `<br><small>${esc(V.msg)}</small>` : ''}</div>${V.dxm && V.bid ? dxmBox(V.dxm, `실제로 <b>${V.dxm.count}개</b> — ${V.dxm.lie ? '거짓말' : '진짜'}`) : ''}`;
  return { table, bar };
};
LIAR.afterRender = function (V, ui) {
  const host = document.getElementById('lr-host'), D3 = typeof Dice3D !== 'undefined' ? Dice3D : null; if (!host || !D3 || V.me < 0 || V.phase === 'reveal') return;
  const n = V.cnt[V.me]; if (!n) return; D3.attach(host); const can = V.prompt && V.prompt.type === 'roll', done = !!V.roll;
  D3.sync({ prompt: can ? V.prompt : null, over: V.over, turn: V.me, round: V.round, left: done ? 0 : 1, rolled: done, keep: new Array(n).fill(false), dice: V.mine.length ? V.mine : new Array(n).fill(1), roll: V.roll }, ui, { n, noShelf: true, onSettle: () => ui.rerender() });
};
LIAR.onUi = function (n, t, ui, V) {
  if (n === 'motion') { Sound.play('click'); Dice3D.askPerm(false); return; }
  if (n === 'throw') { Sound.play('click'); if (!(typeof Dice3D !== 'undefined' && Dice3D.throwNow && Dice3D.throwNow())) ui.send({ t: 'roll' }); return; }
  const q = ui.local.lr; if (!q) return; Sound.play('click');
  if (n[0] === 'f') { q.f = +n[1]; const lo = V.bid ? (q.f > V.bid.f ? V.bid.c : V.bid.c + 1) : 1; q.c = Math.min(V.total, Math.max(q.c, lo)); }
  if (n === 'c-') q.c = Math.max(1, q.c - 1); if (n === 'c+') q.c = Math.min(V.total, q.c + 1);
  ui.rerender();
};
GAMES.liar = LIAR;

const LIAR_RULES = [
  ['목표', '<p>질 때마다 주사위를 하나씩 잃어요. <b>마지막까지 주사위가 남은 사람</b>이 이겨요. (2~6인, 처음에 5개씩 · 빠른 게임은 3개씩)</p>'],
  ['굴리기', '<p>판마다 모두 자기 주사위를 굴려요. <b>내 눈은 나만</b> 볼 수 있어요. 남의 주사위는 개수만 보여요.</p>'],
  ['부르기', '<p>차례가 되면 <b>모든 사람의 주사위를 합쳐서</b> 어떤 눈이 몇 개 이상 있을지 불러요. 예: "4가 3개!"</p><ul><li>다음 사람은 더 높게 불러야 해요: <b>개수를 늘리거나</b>, 개수가 같으면 <b>더 큰 눈</b>으로.</li><li>꼭 진짜가 아니어도 돼요. 속여도 되는 게임이에요!</li></ul>'],
  ['1은 조커', '<p><b>1</b>은 어떤 눈으로도 쳐 줘요. "4가 3개"라면 4와 1을 모두 세요. 그래서 1은 부를 수 없어요.</p>'],
  ['거짓말!', '<p>앞사람이 부른 게 못 미더우면 <b>거짓말!</b>을 눌러요. 모두 컵을 열고 세어 봐요.</p><ul><li>부른 것보다 <b>적으면</b> 부른 사람이 주사위 1개를 잃어요.</li><li>부른 만큼 <b>있거나 더 많으면</b> 의심한 사람이 1개를 잃어요.</li></ul>'],
  ['딱 맞아!', '<p>부른 개수와 <b>정확히 같다</b>고 생각하면 <b>딱 맞아!</b>를 눌러요. 맞으면 주사위 1개를 되찾고(처음 개수까지만), 틀리면 1개를 잃어요.</p>'],
  ['다음 판', '<p>주사위를 잃은 사람부터 다음 판을 시작해요. 딱 맞힌 사람이 있으면 그 사람부터예요.</p>'],
  ['팁', '<p>모르는 주사위 3개마다 1개꼴로 원하는 눈(또는 1)이 나와요. 모두 합쳐 15개면 5개쯤이 보통이에요. 내 손에 많은 눈을 부르면 든든하지만, 너무 솔직하면 들켜요.</p>'],
];
