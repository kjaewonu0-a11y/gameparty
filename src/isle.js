'use strict';
/* =========================================================
   도깨비 섬 (3~4인): 육각 땅에서 나는 재료를 모으고 서로 바꿔 길과 집을 지어 섬을 개척
   - 주사위 두 개의 합과 같은 숫자의 땅에서 재료가 나옴 · 7이 나오면 도깨비가 움직임
   - 초가집 1점 · 기와집 2점 · 가장 긴 길 2점 · 도깨비 사냥꾼 2점 · 보물 카드 1점 → 먼저 10점
   이름·그림·카드 문구는 이 앱을 위해 새로 만든 것
   ========================================================= */
const IS_RES = [['나무', '1fab5'], ['벽돌', '1f9f1'], ['쌀', '1f33e'], ['귤', '1f34a'], ['돌', '1faa8']];
const IS_LAND = [['숲', '#2f8f4e', '#247540'], ['흙언덕', '#c4643a', '#a34f2b'], ['논', '#efc94c', '#d9ad2b'], ['귤밭', '#f39a3d', '#d97e20'], ['돌산', '#8d97a8', '#727c8e'], ['모래밭', '#ead9a8', '#d6c188']];
const IS_COST = { road: [1, 1, 0, 0, 0], house: [1, 1, 1, 1, 0], big: [0, 0, 2, 0, 3], dev: [0, 0, 1, 1, 1] };
const IS_NM = { road: '길', house: '초가집', big: '기와집', dev: '행운 카드' };
const IS_DEV = { charm: ['부적', '1f9ff', '도깨비를 옮기고 한 장 빼앗아요'], gem: ['보물', '1f48e', '갖고만 있어도 1점'], road: ['길 닦기', '1f6a7', '길 2개를 공짜로'], rich: ['풍년', '1f381', '원하는 재료 2장'], mono: ['독차지', '1f9f2', '고른 재료를 모두에게서'] };
const IS_COL = ['#e63946', '#1d70d6', '#fdfaf2', '#8338ec'];
/** 섬 모양: 육각 19칸 · 꼭짓점 54 · 변 72 */
const IS_GEO = (() => {
  const R = 10, W = Math.sqrt(3) * R, hex = [], v = [], e = [], vk = {}, ek = {};
  for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) { if (Math.abs(q + r) > 2) continue; hex.push({ q, r, x: W * (q + r / 2), y: 1.5 * R * r, v: [], e: [] }); }
  hex.forEach((h, i) => {
    for (let k = 0; k < 6; k++) { const a = (-90 + 60 * k) * Math.PI / 180, x = h.x + R * Math.cos(a), y = h.y + R * Math.sin(a), key = Math.round(x * 4) + ',' + Math.round(y * 4); if (vk[key] == null) { vk[key] = v.length; v.push({ x, y, h: [], e: [], n: [] }); } h.v.push(vk[key]); v[vk[key]].h.push(i); }
    for (let k = 0; k < 6; k++) { const a = Math.min(h.v[k], h.v[(k + 1) % 6]), b = Math.max(h.v[k], h.v[(k + 1) % 6]), key = a + '-' + b; if (ek[key] == null) { ek[key] = e.length; e.push({ a, b, h: [], x: (v[a].x + v[b].x) / 2, y: (v[a].y + v[b].y) / 2 }); v[a].e.push(ek[key]); v[b].e.push(ek[key]); v[a].n.push(b); v[b].n.push(a); } e[ek[key]].h.push(i); h.e.push(ek[key]); }
  });
  const coast = e.map((x, i) => i).filter(i => e[i].h.length === 1).sort((a, b) => Math.atan2(e[a].y, e[a].x) - Math.atan2(e[b].y, e[b].x));
  const near = hex.map((h, i) => hex.map((_, j) => j).filter(j => j !== i && hex[j].v.filter(x => h.v.includes(x)).length === 2));
  return { R, hex, v, e, coast, near };
})();
const isPips = n => n ? 6 - Math.abs(7 - n) : 0;
const isSum = a => a.reduce((x, y) => x + y, 0);
const isCanPay = (h, c) => h.every((x, i) => x >= c[i]);

/** 가장 긴 길 (남의 집이 있는 꼭짓점에서 끊김) */
function isLongest(S, s) {
  const G = IS_GEO, mine = G.e.map((_, i) => i).filter(i => S.road[i] === s); if (!mine.length) return 0;
  const used = new Set(); let best = 0;
  const go = (v, len) => { if (len > best) best = len; const h = S.house[v]; if (len && h && h.s !== s) return; for (const e of G.v[v].e) { if (S.road[e] !== s || used.has(e)) continue; used.add(e); go(G.e[e].a === v ? G.e[e].b : G.e[e].a, len + 1); used.delete(e); } };
  const vs = new Set(); mine.forEach(e => { vs.add(G.e[e].a); vs.add(G.e[e].b); }); vs.forEach(v => go(v, 0)); return best;
}
function isVp(S, s, pub) { let p = 0; for (const v in S.house) if (S.house[v].s === s) p += S.house[v].big ? 2 : 1; if (S.longest === s) p += 2; if (S.army === s) p += 2; if (!pub) p += S.dev[s].filter(d => d.k === 'gem').length; return p; }
/** 지을 수 있는 자리 */
function isPlaces(S, s, kind) {
  const G = IS_GEO, set = S.phase === 'set', L = S.left[s];
  if (kind === 'house') return !L.house ? [] : G.v.map((_, i) => i).filter(i => !S.house[i] && G.v[i].n.every(j => !S.house[j]) && (set || G.v[i].e.some(e => S.road[e] === s)));
  if (kind === 'big') return !L.big ? [] : Object.keys(S.house).map(Number).filter(v => S.house[v].s === s && !S.house[v].big);
  if (!L.road) return [];
  if (set) return G.v[S.lastV].e.filter(e => S.road[e] == null);
  return G.e.map((_, i) => i).filter(i => { if (S.road[i] != null) return false; const { a, b } = G.e[i]; return [a, b].some(v => { const h = S.house[v]; if (h) return h.s === s; return G.v[v].e.some(e => S.road[e] === s); }); });
}
/** 은행 교환 비율 (항구) */
function isRate(S, s) { const r = [4, 4, 4, 4, 4]; S.ports.forEach(p => { if (!p.v.some(v => S.house[v] && S.house[v].s === s)) return; if (p.t < 0) r.forEach((x, i) => { r[i] = Math.min(x, 3); }); else r[p.t] = 2; }); return r; }
function isBankOk(S, s, g, w) { const r = isRate(S, s); return g.every((x, i) => x >= 0 && x % r[i] === 0 && S.res[s][i] >= x && !(x && w[i])) && w.every((x, i) => x >= 0 && S.bank[i] >= x) && isSum(w) > 0 && g.reduce((a, x, i) => a + x / r[i], 0) === isSum(w); }
const isArr = a => Array.isArray(a) && a.length === 5 && a.every(x => Number.isInteger(x) && x >= 0 && x < 100);
const isTxt = r => r.map((x, i) => x ? `${IS_RES[i][0]} ${x}` : '').filter(Boolean).join(' · ');

const ISLE = {
  id: 'isle', name: '도깨비 섬', icon: '1f3dd-fe0f', color: 'green', minP: 3, maxP: 4, hidden: true, ready: true,
  tag: '3~4인 · 모으고 바꾸고 짓기', goal: '섬에 길과 집을 지어 먼저 10점 모으기', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const n = P.length, G = IS_GEO; let land, num, ok = false;
    for (let k = 0; k < 800 && !ok; k++) { // 6·8은 서로 붙지 않게, 같은 숫자도 붙지 않게
      land = RNG.shuffle([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5]); const ns = RNG.shuffle([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]); num = land.map(t => t === 5 ? 0 : ns.pop());
      const hot = x => x === 6 || x === 8; ok = num.every((x, i) => G.near[i].every(j => !(hot(x) && hot(num[j])) && (x === 0 || x !== num[j])));
    }
    const pt = RNG.shuffle([-1, -1, -1, -1, 0, 1, 2, 3, 4]), off = RNG.int(30), ports = [0, 3, 6, 10, 13, 16, 20, 23, 26].map((k, i) => { const e = G.coast[(k + off) % 30]; return { e, t: pt[i], v: [G.e[e].a, G.e[e].b] }; });
    const f = RNG.int(n), fw = Array.from({ length: n }, (_, i) => (f + i) % n);
    const S = {
      n, goal: o.isGoal || 10, tiles: land.map((t, i) => ({ t, num: num[i] })), gob: land.indexOf(5), ports, house: {}, road: {}, res: P.map(() => [0, 0, 0, 0, 0]), bank: [19, 19, 19, 19, 19],
      dev: P.map(() => []), deck: RNG.shuffle([...Array(14).fill('charm'), ...Array(5).fill('gem'), 'road', 'road', 'rich', 'rich', 'mono', 'mono']), kn: P.map(() => 0), left: P.map(() => ({ road: 15, house: 5, big: 4 })), len: P.map(() => 0),
      longest: -1, army: -1, phase: 'set', setq: [...fw, ...fw.slice().reverse()], sub: 'house', lastV: -1, first: f, turn: f, tn: 0, rollN: 0, roll: null, dice: [1, 1], gain: null, need: {}, free: 0, played: false, offer: null, offered: 0, noAsk: {}, acted: 0, back: 'main', fresh: null,
      over: false, winner: -1, names: P.map(p => p.name), hot: o.mode === 'hot' || P.filter(p => p.kind === 'local').length > 1, online: o.mode === 'online', msg: '첫 초가집과 길을 놓아요',
    };
    S._ev = [{ t: 'banner', x: `${P[f].name}부터 집을 놓아요` }];
    return S;
  },
  multi(S, type, seats, extra = {}) { return S.hot || seats.length === 1 ? { seat: seats[0], type, quiet: true, ...extra } : { seat: null, type, race: { seats, ...(S.online ? { timeout: 30000 } : {}) }, ...extra }; },
  next(S) {
    if (S.over) return null; const t = S.turn;
    switch (S.phase) {
      case 'set': return { seat: t, type: 'set' };
      case 'roll': return { seat: t, type: 'roll' };
      case 'disc': return this.multi(S, 'disc', Object.keys(S.need).map(Number));
      case 'gob': return { seat: t, type: 'gob', quiet: true };
      case 'steal': return { seat: t, type: 'steal', quiet: true };
      case 'offer': return this.multi(S, 'offer', S.offer.wait);
      case 'pick': return { seat: t, type: 'pick', quiet: true };
      default: return { seat: t, type: 'main', quiet: true };
    }
  },
  aiDelay(S, s, pr) {
    if (TURBO) return 12; const D = typeof Dice3D !== 'undefined' ? Dice3D.remaining() / speedF() : 0;
    return ({ set: 900, roll: 500, main: 950, offer: 800, pick: 700, disc: 700, gob: 1000, steal: 700 }[pr.type] || 900) * (.8 + RNG.float() * .4) + D;
  },
  give(S, s, r, k) { S.res[s][r] += k; S.bank[r] -= k; },
  pay(S, s, c) { c.forEach((k, r) => this.give(S, s, r, -k)); },
  relen(S) {
    for (let s = 0; s < S.n; s++) S.len[s] = isLongest(S, s);
    const mx = Math.max(...S.len), h = S.longest; if (h >= 0 && S.len[h] === mx && mx >= 5) return null;
    const top = S.len.map((x, i) => x === mx ? i : -1).filter(i => i >= 0); const nw = mx >= 5 && top.length === 1 ? top[0] : -1; if (nw === h) return null; S.longest = nw; return nw;
  },
  win(S, ev) { const t = S.turn; if (S.phase !== 'set' && isVp(S, t) >= S.goal) { S.over = true; S.winner = t; S.offer = null; ev.push({ t: 'banner', x: `${S.names[t]} ${isVp(S, t)}점! 승리!`, c: 'good' }); S._pause = TURBO ? 0 : 1600; } return ev; },
  produce(S, sum) {
    const want = S.res.map(() => [0, 0, 0, 0, 0]);
    S.tiles.forEach((t, i) => { if (t.num !== sum || i === S.gob) return; IS_GEO.hex[i].v.forEach(v => { const h = S.house[v]; if (h) want[h.s][t.t] += h.big ? 2 : 1; }); });
    for (let r = 0; r < 5; r++) { const tot = want.reduce((a, w) => a + w[r], 0); if (tot > S.bank[r]) { const who = want.map((w, i) => w[r] ? i : -1).filter(i => i >= 0); if (who.length === 1) want[who[0]][r] = S.bank[r]; else want.forEach(w => { w[r] = 0; }); } }
    want.forEach((w, s) => w.forEach((k, r) => { if (k) this.give(S, s, r, k); })); return want;
  },
  build(S, seat, kind, at, free, ev) {
    if (kind === 'road') { S.road[at] = seat; S.left[seat].road--; } else if (kind === 'house') { S.house[at] = { s: seat, big: false }; S.left[seat].house--; } else { S.house[at].big = true; S.left[seat].big--; S.left[seat].house++; }
    if (!free) this.pay(S, seat, IS_COST[kind]); S.fresh = { k: kind, at, id: RNG.u32() }; ev.push({ t: 'sfx', n: kind === 'road' ? 'chip' : 'score' });
    const nl = this.relen(S); if (nl != null && S.phase !== 'set') { if (nl >= 0) ev.push({ t: 'banner', x: `가장 긴 길: ${S.names[nl]} (+2점)`, c: nl === seat ? 'good' : '' }); }
  },
  /** 도깨비를 옮긴 뒤: 빼앗을 사람 고르기 */
  victims(S, h, me) { const o = new Set(); IS_GEO.hex[h].v.forEach(v => { const x = S.house[v]; if (x && x.s !== me && isSum(S.res[x.s])) o.add(x.s); }); return [...o]; },
  steal(S, seat, s, ev) {
    const bag = []; S.res[s].forEach((k, r) => { for (let i = 0; i < k; i++) bag.push(r); }); const r = RNG.pick(bag); S.res[s][r]--; S.res[seat][r]++; S.msg = `${S.names[seat]}: ${S.names[s]}에게서 1장을 빼앗았어요`; S.phase = S.back;
    ev.push({ t: 'sfx', n: 'flip' }, { t: 'float', s, x: '−1장', c: 'bad' }, { t: 'private', s: seat, e: { t: 'toast', x: `${IS_RES[r][0]} 1장을 빼앗았어요` } }, { t: 'private', s, e: { t: 'toast', x: `${S.names[seat]}에게 ${IS_RES[r][0]} 1장을 빼앗겼어요` } });
  },
  act(S, seat, a, pr) {
    if (S.over || !a) return false; const ev = [], t = S.turn, N = S.names, my = seat === t;
    if (a.t === 'timeout') { if (seat !== -1) return false; if (S.phase === 'offer') { S.offer.wait = []; return this.settle(S, ev); } if (S.phase === 'disc') { Object.keys(S.need).map(Number).forEach(s => this.discard(S, s, isAutoDisc(S, s, S.need[s]))); S.phase = 'gob'; return ev; } return false; }
    switch (S.phase) {
      case 'set': {
        if (!my || a.t !== S.sub) return false;
        if (a.t === 'house') { if (!isPlaces(S, seat, 'house').includes(a.at)) return false; S.lastV = a.at; this.build(S, seat, 'house', a.at, true, ev); S.sub = 'road'; if (S.setq.length <= S.n) { IS_GEO.v[a.at].h.forEach(h => { const r = S.tiles[h].t; if (r < 5) this.give(S, seat, r, 1); }); ev.push({ t: 'float', s: seat, x: '첫 재료!' }); } return ev; }
        if (!isPlaces(S, seat, 'road').includes(a.at)) return false; this.build(S, seat, 'road', a.at, true, ev); S.setq.shift(); S.sub = 'house';
        if (S.setq.length) S.turn = S.setq[0]; else { S.turn = S.first; S.phase = 'roll'; S.rollN++; S.tn = 1; S.msg = `${N[S.turn]}부터 시작해요`; ev.push({ t: 'banner', x: '개척 시작!' }); }
        return ev;
      }
      case 'roll': {
        if (!my) return false; if (a.t === 'play' && a.k === 'charm') return this.play(S, seat, a, ev);
        if (a.t !== 'roll') return false;
        const vals = Array.isArray(a.vals) && a.vals.length === 2 && a.vals.every(x => Number.isInteger(x) && x >= 1 && x <= 6) ? a.vals.slice() : [RNG.int(6) + 1, RNG.int(6) + 1], sum = vals[0] + vals[1];
        S.dice = vals; S.roll = { id: RNG.u32().toString(36), which: [0, 1], vals, tok: typeof a.tok === 'string' ? a.tok.slice(0, 16) : null, k: S.rollN, seat }; S.gain = null; S.back = 'main'; S.acted = 0;
        if (sum === 7) {
          S.need = {}; S.res.forEach((r, s) => { if (isSum(r) > 7) S.need[s] = isSum(r) >> 1; }); S.phase = Object.keys(S.need).length ? 'disc' : 'gob'; S.msg = `7! 도깨비가 나타났어요${Object.keys(S.need).length ? ' · 8장 넘게 가진 사람은 절반을 버려요' : ''}`;
        } else { const g = this.produce(S, sum); S.gain = { id: S.roll.id, r: g }; S.phase = 'main'; S.msg = g.some(x => isSum(x)) ? `${sum}! ` + g.map((x, s) => isSum(x) ? `${N[s]} +${isSum(x)}` : '').filter(Boolean).join(' · ') : `${sum}! 아무도 못 받았어요`; }
        S._pause = TURBO ? 0 : (typeof Dice3D !== 'undefined' ? Dice3D.remaining() : 0) / speedF() + 900; return ev;
      }
      case 'disc': { const k = S.need[seat]; if (!k || a.t !== 'disc' || !isArr(a.r) || isSum(a.r) !== k || !isCanPay(S.res[seat], a.r)) return false; this.discard(S, seat, a.r); ev.push({ t: 'float', s: seat, x: `−${k}장`, c: 'bad' }, { t: 'sfx', n: 'card' }); if (!Object.keys(S.need).length) S.phase = 'gob'; return ev; }
      case 'gob': {
        if (!my || a.t !== 'gob' || !Number.isInteger(a.h) || a.h < 0 || a.h > 18 || a.h === S.gob) return false; S.gob = a.h; const v = this.victims(S, a.h, seat); S.msg = `${N[seat]}: 도깨비가 ${IS_LAND[S.tiles[a.h].t][0]}${S.tiles[a.h].num ? ' ' + S.tiles[a.h].num : ''}에 나타났어요`; ev.push({ t: 'sfx', n: 'bad' });
        if (!v.length) S.phase = S.back; else if (v.length === 1) this.steal(S, seat, v[0], ev); else S.phase = 'steal'; return ev;
      }
      case 'steal': if (!my || a.t !== 'steal' || !this.victims(S, S.gob, seat).includes(a.s)) return false; this.steal(S, seat, a.s, ev); return ev;
      case 'offer': {
        if (!S.offer.wait.includes(seat) || (a.t !== 'yes' && a.t !== 'no')) return false; if (a.t === 'yes' && !isCanPay(S.res[seat], S.offer.w)) return false;
        S.offer.wait = S.offer.wait.filter(x => x !== seat); if (a.t === 'yes') S.offer.yes.push(seat); ev.push({ t: 'say', s: seat, x: a.t === 'yes' ? '좋아요!' : '싫어요' }); return S.offer.wait.length ? ev : this.settle(S, ev);
      }
      case 'pick': if (!my) return false; if (a.t === 'cancel') { S.offer = null; S.phase = 'main'; return ev; } if (a.t !== 'deal' || !S.offer.yes.includes(a.s)) return false; this.trade(S, a.s, ev); return ev;
    }
    /* ---------- 내 차례 (짓기·교환·카드) ---------- */
    if (!my) return false; S.acted++;
    const kind = a.t;
    if (kind === 'road' && S.free > 0) { if (!isPlaces(S, seat, 'road').includes(a.at)) return false; this.build(S, seat, 'road', a.at, true, ev); S.free--; if (!isPlaces(S, seat, 'road').length) S.free = 0; return this.win(S, ev); }
    if (S.free > 0) { if (kind === 'skip') { S.free = 0; return ev; } return false; }
    if (kind === 'road' || kind === 'house' || kind === 'big') { if (!isCanPay(S.res[seat], IS_COST[kind]) || !isPlaces(S, seat, kind).includes(a.at)) return false; this.build(S, seat, kind, a.at, false, ev); S.msg = `${N[seat]}: ${josa(IS_NM[kind], '을')} 지었어요`; ev.push({ t: 'float', s: seat, x: kind === 'road' ? '길!' : '+1점', c: 'good' }); return this.win(S, ev); }
    if (kind === 'dev') { if (!S.deck.length || !isCanPay(S.res[seat], IS_COST.dev)) return false; this.pay(S, seat, IS_COST.dev); const k = S.deck.pop(); S.dev[seat].push({ k, tn: S.tn }); S.msg = `${N[seat]}: 행운 카드를 샀어요`; ev.push({ t: 'sfx', n: 'flip' }, { t: 'private', s: seat, e: { t: 'banner', x: `${IS_DEV[k][0]}! ${IS_DEV[k][2]}` } }); return this.win(S, ev); }
    if (kind === 'play') return this.play(S, seat, a, ev);
    if (kind === 'bank') { if (!isArr(a.g) || !isArr(a.w) || !isBankOk(S, seat, a.g, a.w)) return false; a.g.forEach((k, r) => { if (k) this.give(S, seat, r, -k); }); a.w.forEach((k, r) => { if (k) this.give(S, seat, r, k); }); S.msg = `${N[seat]}: 은행에 ${isTxt(a.g)} → ${isTxt(a.w)}`; ev.push({ t: 'sfx', n: 'coin' }); return ev; }
    if (kind === 'offer') {
      if (!isArr(a.g) || !isArr(a.w) || !isSum(a.g) || !isSum(a.w) || a.g.some((x, i) => x && a.w[i]) || !isCanPay(S.res[seat], a.g) || S.offered >= 6) return false;
      S.offered++; const can = S.names.map((_, s) => s).filter(s => s !== seat); S.offer = { by: seat, g: a.g.slice(), w: a.w.slice(), wait: can, yes: [] }; S.phase = 'offer'; S.msg = `${N[seat]}: ${isTxt(a.g)} 줄게, ${isTxt(a.w)} 줘!`; ev.push({ t: 'sfx', n: 'pop' }); return ev;
    }
    if (kind === 'end') { S.turn = (t + 1) % S.n; S.phase = 'roll'; S.rollN++; S.tn++; S.played = false; S.offered = 0; S.gain = null; S.msg = `${N[S.turn]}의 차례`; if (S.tn > 400) { S.over = true; const b = S.names.map((_, s) => isVp(S, s)); S.winner = b.indexOf(Math.max(...b)); } return ev; }
    return false;
  },
  discard(S, s, r) { r.forEach((k, i) => { if (k) this.give(S, s, i, -k); }); delete S.need[s]; },
  settle(S, ev) { const y = S.offer.yes; if (!y.length) { S.offer = null; S.phase = 'main'; S.msg = '아무도 바꾸지 않았어요'; } else if (y.length === 1) this.trade(S, y[0], ev); else S.phase = 'pick'; return ev; },
  trade(S, s, ev) { const o = S.offer, a = o.by; o.g.forEach((k, r) => { S.res[a][r] -= k; S.res[s][r] += k; }); o.w.forEach((k, r) => { S.res[s][r] -= k; S.res[a][r] += k; }); S.msg = `${S.names[a]} ↔ ${S.names[s]}: ${isTxt(o.g)} ⇄ ${isTxt(o.w)}`; S.offer = null; S.phase = 'main'; ev.push({ t: 'sfx', n: 'good' }, { t: 'float', s, x: '교환!', c: 'good' }); },
  play(S, seat, a, ev) {
    const i = S.dev[seat].findIndex(d => d.k === a.k && d.tn < S.tn); if (i < 0 || S.played || a.k === 'gem') return false;
    if (a.k === 'rich' && (!isArr(a.r) || isSum(a.r) !== 2 || !isCanPay(S.bank, a.r))) return false; if (a.k === 'mono' && !(a.r >= 0 && a.r < 5 && Number.isInteger(a.r))) return false; if (a.k === 'road' && !isPlaces(S, seat, 'road').length) return false;
    S.dev[seat].splice(i, 1); S.played = true; ev.push({ t: 'banner', x: `${S.names[seat]}: ${IS_DEV[a.k][0]}!` });
    if (a.k === 'charm') { S.kn[seat]++; const h = S.army; if (S.kn[seat] >= 3 && h !== seat && (h < 0 || S.kn[seat] > S.kn[h])) { S.army = seat; ev.push({ t: 'toast', x: `도깨비 사냥꾼: ${S.names[seat]} (+2점)` }); } S.back = S.phase; S.phase = 'gob'; S.msg = `${S.names[seat]}: 부적으로 도깨비를 쫓아요`; return this.win(S, ev); }
    if (a.k === 'road') { S.free = Math.min(2, S.left[seat].road); S.msg = `${S.names[seat]}: 길 2개를 공짜로 놓아요`; }
    if (a.k === 'rich') { a.r.forEach((k, r) => { if (k) this.give(S, seat, r, k); }); S.msg = `${S.names[seat]}: 풍년! ${isTxt(a.r)}`; }
    if (a.k === 'mono') { let k = 0; S.res.forEach((h, s) => { if (s !== seat) { k += h[a.r]; h[a.r] = 0; } }); S.res[seat][a.r] += k; S.msg = `${S.names[seat]}: ${IS_RES[a.r][0]} 독차지! ${k}장`; }
    return ev;
  },
  ai(S, seat, pr, lv) { if (pr.type === 'roll' && !(lv >= 1 && isAiCharm(S, seat, true)) && !TURBO && typeof Dice3D !== 'undefined' && Dice3D.aiThrow(seat, [false, false], false)) return null; return isAi(this, S, seat, pr, lv); },
  dxm(S, me, pr) { const r = { hands: S.res.map(x => x.slice()), rec: null }; if (pr && (pr.seat === me || (pr.race && pr.race.seats.includes(me))) && pr.type !== 'roll') r.rec = isAi(this, S, me, pr, 3); return r; },
  view(S, seat) {
    const me = seat >= 0 && seat < S.n, my = me && seat === S.turn && !S.over, pl = {};
    if (my && S.phase === 'set') pl[S.sub] = isPlaces(S, seat, S.sub);
    if (my && S.phase === 'main') for (const k of ['road', 'house', 'big']) pl[k] = isPlaces(S, seat, k);
    return {
      n: S.n, goal: S.goal, tiles: S.tiles, gob: S.gob, ports: S.ports, house: S.house, road: S.road, res: me ? S.res[seat].slice() : [0, 0, 0, 0, 0], cnt: S.res.map(isSum), devs: me ? S.dev[seat].map(d => ({ k: d.k, ok: d.tn < S.tn })) : [], devN: S.dev.map(d => d.length), kn: S.kn.slice(), len: S.len.slice(), longest: S.longest, army: S.army,
      vp: S.names.map((_, s) => isVp(S, s, !(s === seat || S.over))), left: me ? { ...S.left[seat] } : null, phase: S.phase, sub: S.sub, turn: S.turn, tn: S.tn, roll: S.roll, rollN: S.rollN, rolled: !!(S.roll && S.roll.k === S.rollN), dice: S.dice, gain: S.gain, need: { ...S.need }, free: S.free, played: S.played, offer: S.offer, rate: me ? isRate(S, seat) : null, bank: S.bank.slice(), deck: S.deck.length,
      places: pl, victims: my && S.phase === 'steal' ? this.victims(S, S.gob, seat) : [], fresh: S.fresh, over: S.over, winner: S.winner, msg: S.msg, offered: S.offered,
    };
  },
  result(S) { const vp = S.names.map((_, s) => isVp(S, s)), o = vp.map((_, i) => i).sort((a, b) => (b === S.winner) - (a === S.winner) || vp[b] - vp[a] || a - b); return { places: o, draw: false, scores: vp }; },
};

/* ---------- AI ---------- */
function isIncome(S, s, noGob) { const inc = [0, 0, 0, 0, 0]; for (const v in S.house) { const h = S.house[v]; if (h.s !== s) continue; IS_GEO.v[v].h.forEach(i => { const t = S.tiles[i]; if (t.t < 5) inc[t.t] += isPips(t.num) / 36 * (h.big ? 2 : 1) * (i === S.gob && !noGob ? .45 : 1); }); } return inc; }
/** 꼭짓점의 가치: 숫자가 잘 나오는 땅 + 없는 재료 + 항구 */
function isSpot(S, s, v, inc, early) {
  let p = 0; const seen = new Set(), W = early ? [1.12, 1.12, 1.05, .95, .95] : [1, 1, 1.1, .9, 1.12];
  IS_GEO.v[v].h.forEach(i => { const t = S.tiles[i]; if (t.t > 4) return; p += isPips(t.num) * W[t.t]; if (!inc[t.t] && !seen.has(t.t)) { p += 1.7; seen.add(t.t); } });
  const port = S.ports.find(q => q.v.includes(v)); if (port) p += port.t < 0 ? 1.1 : .6 + inc[port.t] * 9; return p;
}
const isLegalV = (S, v) => !S.house[v] && IS_GEO.v[v].n.every(j => !S.house[j]);
/** 재료를 모으는 데 걸리는 차례 수 어림 */
function isEta(S, hand, cost, inc, rate) {
  let mx = 0, sum = 0, tr = 0; const spare = hand.map((x, i) => Math.max(0, x - cost[i])); spare.forEach((x, i) => { tr += Math.floor(x / rate[i]); });
  const d = cost.map((c, i) => Math.max(0, c - hand[i])), miss = isSum(d); if (miss <= tr) return miss ? .15 : 0;
  d.forEach((x, i) => { if (!x) return; const alt = inc.reduce((a, y, k) => a + (k === i ? 0 : y / rate[k]), 0), t = x / (inc[i] + alt * .7 + .015); mx = Math.max(mx, t); sum += t; }); return (mx + (sum - mx) * .35) / S.n * 1.6;
}
const isAdd = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);
/** 하고 싶은 일 목록 (좋은 순서) */
function isGoals(S, s, lv, hand) {
  const inc = isIncome(S, s, true), rate = isRate(S, s), out = [], G = IS_GEO, vp = isVp(S, s); hand = hand || S.res[s];
  const put = (kind, at, val, cost, pts) => { const eta = isEta(S, hand, cost, inc, rate); out.push({ kind, at, val, cost, eta, u: (vp + pts >= S.goal && pts ? 99 : val) / (eta + 1.3) }); };
  const bg = isPlaces(S, s, 'big'); if (bg.length) { let b = null; bg.forEach(v => { const p = G.v[v].h.reduce((a, i) => a + (S.tiles[i].t < 5 ? isPips(S.tiles[i].num) : 0), 0); if (!b || p > b.p) b = { v, p }; }); put('big', b.v, 9 + b.p * .55, IS_COST.big, 1); }
  const hs = isPlaces(S, s, 'house'); if (hs.length) { let b = null; hs.forEach(v => { const p = isSpot(S, s, v, inc); if (!b || p > b.p) b = { v, p }; }); put('house', b.v, 9.5 + b.p * .6, IS_COST.house, 1); }
  // 길을 이어 갈 만한 새 자리 (3칸까지)
  if (S.left[s].road && S.left[s].house) {
    const dist = new Map(), q = []; const own = v => S.house[v] && S.house[v].s === s;
    G.v.forEach((x, v) => { if (own(v) || (!S.house[v] && x.e.some(e => S.road[e] === s))) { dist.set(v, { d: 0, e: null }); q.push(v); } });
    let b = null; while (q.length) { const v = q.shift(), D = dist.get(v); if (D.d > 0 && isLegalV(S, v)) { const p = isSpot(S, s, v, inc), u = 9.5 + p * .6 - (hs.length ? 5 : 0), cost = isAdd(IS_COST.house, IS_COST.road, D.d); const eta = isEta(S, hand, cost, inc, rate), w = u / (eta + 1.3); if (!b || w > b.w) b = { w, e: D.e, u, cost, d: D.d, v }; } if (D.d >= Math.min(3, S.left[s].road) || (S.house[v] && !own(v))) continue; for (const e of G.v[v].e) { if (S.road[e] != null) continue; const o = G.e[e].a === v ? G.e[e].b : G.e[e].a; if (dist.has(o) || (S.house[o] && S.house[o].s !== s)) continue; dist.set(o, { d: D.d + 1, e: D.e == null ? e : D.e }); q.push(o); } }
    if (b) { out.push({ kind: 'road', at: b.e, val: b.u, cost: IS_COST.road, eta: isEta(S, hand, IS_COST.road, inc, rate), u: b.w * .96, path: true }); }
    // 가장 긴 길 노리기
    if (lv >= 2 && S.longest !== s && S.len[s] >= 3) { const need = Math.max(5, S.longest >= 0 ? S.len[S.longest] + 1 : 5), k = need - S.len[s]; if (k <= Math.min(3, S.left[s].road)) { let be = null; for (const e of isPlaces(S, s, 'road')) { S.road[e] = s; const l = isLongest(S, s); delete S.road[e]; if (l > S.len[s] && (!be || l > be.l)) be = { e, l }; } if (be) { const cost = IS_COST.road.map(x => x * k); const eta = isEta(S, hand, cost, inc, rate); out.push({ kind: 'road', at: be.e, val: 12, cost: IS_COST.road, eta: isEta(S, hand, IS_COST.road, inc, rate), u: (vp + 2 >= S.goal ? 60 : 11) / (eta + 1.3) }); } } }
  }
  if (S.deck.length) put('dev', null, 5.2 + (S.army !== s && S.kn[s] + S.dev[s].filter(d => d.k === 'charm').length >= 2 ? 2 : 0) + (hs.length || S.left[s].house ? 0 : 2), IS_COST.dev, 0);
  return out.sort((a, b) => b.u - a.u);
}
function isAiCharm(S, s, before) {
  if (S.played || !S.dev[s].some(d => d.k === 'charm' && d.tn < S.tn)) return false; const on = IS_GEO.hex[S.gob].v.some(v => S.house[v] && S.house[v].s === s) && S.tiles[S.gob].t < 5;
  if (on) return true; if (before) return false; const h = S.army; return S.kn[s] >= 2 && h !== s && (h < 0 || S.kn[s] + 1 > S.kn[h]) || RNG.chance(.35);
}
function isAiGob(S, s, lv) {
  let b = null; const vps = S.names.map((_, i) => isVp(S, i, true)), top = Math.max(...vps.filter((_, i) => i !== s));
  S.tiles.forEach((t, i) => { if (i === S.gob) return; let v = lv === 0 ? RNG.float() * 6 : RNG.float() * .6; IS_GEO.hex[i].v.forEach(x => { const h = S.house[x]; if (!h) return; const w = isPips(t.num) * (h.big ? 2 : 1); if (h.s === s) v -= w * 2.2 + 3; else v += w * (vps[h.s] === top ? 1.4 : .8) + (isSum(S.res[h.s]) ? .8 : -.4); }); if (t.t > 4) v -= 1; if (!b || v > b.v) b = { v, i }; }); return b.i;
}
function isAutoDisc(S, s, k) { const need = (isGoals(S, s, 1)[0] || { cost: [0, 0, 0, 0, 0] }).cost, h = S.res[s].slice(), out = [0, 0, 0, 0, 0]; while (k-- > 0) { let b = -1, bv = -99; h.forEach((x, i) => { if (!x) return; const v = x - need[i] + (x > need[i] ? 3 : 0); if (v > bv) { bv = v; b = i; } }); h[b]--; out[b]++; } return out; }
function isAi(G, S, s, pr, lv) {
  const R = S.res[s];
  if (pr.type === 'set') {
    if (S.sub === 'house') { const inc = isIncome(S, s), c = isPlaces(S, s, 'house').map(v => ({ v, p: isSpot(S, s, v, inc, true) + RNG.float() * [6, 2.6, .25, 0][lv] })).sort((a, b) => b.p - a.p); return { t: 'house', at: c[0].v }; }
    const inc = isIncome(S, s), c = isPlaces(S, s, 'road').map(e => { const E = IS_GEO.e[e], o = E.a === S.lastV ? E.b : E.a; let p = 0; IS_GEO.v[o].n.forEach(v => { if (v !== S.lastV && isLegalV(S, v)) p = Math.max(p, isSpot(S, s, v, inc)); }); return { e, p: p + RNG.float() * [5, 1, .2, 0][lv] }; }).sort((a, b) => b.p - a.p); return { t: 'road', at: c[0].e };
  }
  if (pr.type === 'roll') return lv >= 1 && isAiCharm(S, s, true) ? { t: 'play', k: 'charm' } : { t: 'roll' };
  if (pr.type === 'disc') return { t: 'disc', r: isAutoDisc(S, s, S.need[s]) };
  if (pr.type === 'gob') return { t: 'gob', h: isAiGob(S, s, lv) };
  if (pr.type === 'steal') { const v = G.victims(S, S.gob, s); return { t: 'steal', s: v.sort((a, b) => isVp(S, b, true) - isVp(S, a, true) || isSum(S.res[b]) - isSum(S.res[a]))[0] }; }
  if (pr.type === 'pick') return { t: 'deal', s: S.offer.yes.slice().sort((a, b) => isVp(S, a, true) - isVp(S, b, true))[0] };
  if (pr.type === 'offer') {
    const o = S.offer; if (!isCanPay(R, o.w)) return { t: 'no' }; const vb = isVp(S, o.by, true); if (lv >= 1 && vb >= S.goal - 2) return { t: 'no' };
    if (lv === 0) return { t: RNG.chance(isSum(o.g) >= isSum(o.w) ? .55 : .2) ? 'yes' : 'no' };
    const u = h => isGoals(S, s, lv, h).slice(0, 2).reduce((a, g, i) => a + g.u * (i ? .4 : 1), 0), a = u(R), b = u(isAdd(isAdd(R, o.g), o.w, -1)); return { t: b > a + (lv >= 2 && vb > isVp(S, s, true) + 1 ? .5 : .12) || (isSum(o.g) >= isSum(o.w) + 1 && b >= a) ? 'yes' : 'no' };
  }
  /* 내 차례 */
  if (S.free > 0) { const g = isGoals(S, s, lv).find(x => x.kind === 'road'), pl = isPlaces(S, s, 'road'); return pl.length ? { t: 'road', at: g ? g.at : RNG.pick(pl) } : { t: 'skip' }; }
  const goals = isGoals(S, s, lv), rate = isRate(S, s), top = goals[0], has = k => !S.played && S.dev[s].some(d => d.k === k && d.tn < S.tn);
  if (isAiCharm(S, s, false)) return { t: 'play', k: 'charm' };
  if (lv < 2 && RNG.chance(lv ? .09 : .22)) return { t: 'end' };
  if (top && has('rich')) { const d = top.cost.map((c, i) => Math.max(0, c - R[i])); if (isSum(d) >= 1 && isSum(d) <= 2) { while (isSum(d) < 2) d[4]++; if (isCanPay(S.bank, d)) return { t: 'play', k: 'rich', r: d }; } }
  if (top && has('road') && S.left[s].road >= 2 && goals.some(g => g.kind === 'road')) return { t: 'play', k: 'road' };
  if (top && has('mono')) { const est = [0, 0, 0, 0, 0]; S.names.forEach((_, o) => { if (o === s) return; const inc = isIncome(S, o, true), t = isSum(inc) || 1; inc.forEach((x, i) => { est[i] += x / t * isSum(S.res[o]); }); }); const d = top.cost.map((c, i) => Math.max(0, c - R[i])); let b = 0; est.forEach((x, i) => { if (x + d[i] * 1.5 > est[b] + d[b] * 1.5) b = i; }); if (est[b] >= 2.6) return { t: 'play', k: 'mono', r: b }; }
  const etaTop = h => top ? isEta(S, h, top.cost, isIncome(S, s, true), rate) : 9;
  for (let i = 0; i < goals.length; i++) {
    const g = goals[i], act = { t: g.kind, ...(g.at != null ? { at: g.at } : {}) }, pay = h => isAdd(h, g.cost, -1);
    const okLater = i === 0 || isSum(R) >= 8 || etaTop(pay(R).map(x => Math.max(0, x))) <= etaTop(R) + .7;
    if (!okLater) continue; if (isCanPay(R, g.cost)) return act;
    // 은행으로 채울 수 있으면 바꿈
    const d = g.cost.map((c, r) => Math.max(0, c - R[r])), sp = R.map((x, r) => Math.max(0, x - g.cost[r])); let k = isSum(d);
    if (sp.reduce((a, x, r) => a + Math.floor(x / rate[r]), 0) >= k && isCanPay(S.bank, d)) { const give = [0, 0, 0, 0, 0]; [0, 1, 2, 3, 4].sort((a, b) => rate[a] - rate[b] || sp[b] - sp[a]).forEach(r => { while (k > 0 && sp[r] - give[r] >= rate[r]) { give[r] += rate[r]; k--; } }); return { t: 'bank', g: give, w: d }; }
  }
  // 사람들에게 바꾸자고 하기 (한 차례에 한 번)
  if (lv >= 1 && top && !S.offered && S.n > 1) {
    const d = top.cost.map((c, r) => Math.max(0, c - R[r])), sp = R.map((x, r) => Math.max(0, x - top.cost[r])), w = d.map((x, i) => [x, i]).filter(x => x[0]).sort((a, b) => a[0] - b[0])[0], gi = sp.indexOf(Math.max(...sp));
    if (w && isSum(d) <= 3 && sp[gi] > 0) { const key = s + ':' + gi + '>' + w[1]; if (!(S.noAsk[key] > S.tn - S.n * 2) && RNG.chance(lv >= 3 ? 1 : .75)) { S.noAsk[key] = S.tn; const g = [0, 0, 0, 0, 0], q = [0, 0, 0, 0, 0]; g[gi] = sp[gi] >= 4 && RNG.chance(.5) ? 2 : 1; q[w[1]] = 1; return { t: 'offer', g, w: q }; } }
  }
  return { t: 'end' };
}

/* ---------- 화면 ---------- */
function isHouseSvg(big, col, cls = '') {
  const ln = 'stroke="#2b2118" stroke-width=".45" stroke-linejoin="round"';
  return big ? `<g class="${cls}"><path d="M-3.1 3.1V-.2H3.1V3.1Z" fill="#fff6e3" ${ln}/><rect x="-.8" y=".7" width="1.6" height="2.4" fill="#7a4a24"/><path d="M-4.7 .5C-3.4 .1-2.9-.9-2.6-1.9H2.6C2.9-.9 3.4 .1 4.7 .5L4.1 1H-4.1Z" fill="${col}" ${ln}/><path d="M-1.9-1.9V-3H1.9V-1.9Z" fill="#fff6e3" ${ln}/><path d="M-3.4-2.7C-2.4-3-2-3.7-1.8-4.4H1.8C2-3.7 2.4-3 3.4-2.7L3-2.3H-3Z" fill="${col}" ${ln}/></g>`
    : `<g class="${cls}"><path d="M-3.1 3V-.4H3.1V3Z" fill="#fff6e3" ${ln}/><rect x="-2.1" y=".7" width="1.5" height="2.3" fill="#7a4a24"/><rect x=".6" y=".9" width="1.5" height="1.2" fill="#f7c65c" stroke="#7a4a24" stroke-width=".3"/><path d="M-3.9 .3C-3.4-1.5-2.4-2.8-1.2-2.9H1.2C2.4-2.8 3.4-1.5 3.9 .3C2 .8-2 .8-3.9 .3Z" fill="${col}" ${ln}/><path d="M-1.9-2.4L-2.6 .4M0-2.9V.6M1.9-2.4L2.6 .4M-3-1.2H3" fill="none" stroke="rgba(0,0,0,.28)" stroke-width=".35"/></g>`;
}
function isBoard(V, o) {
  const G = IS_GEO, im = (id, c) => `<image id="${id}" href="${IMG[c] || ''}" width="8" height="8"/>`;
  let s = `<svg class="is-svg" viewBox="-55.5 -50.5 111 101"><defs>${IS_RES.map((r, i) => im('isr' + i, r[1])).join('')}${im('isr5', '1f334')}${im('isgob', '1f479')}</defs><g class="is-land" data-keep="is-land-${V.tiles.map(t => t.t + '' + t.num).join('')}">`;
  // 바다에 떠 있는 섬: 모래 테두리 + 항구
  s += `<path class="is-sand" d="${G.hex.map(h => 'M' + h.v.map(v => { const p = G.v[v]; return (h.x + (p.x - h.x) * 1.17).toFixed(1) + ' ' + (h.y + (p.y - h.y) * 1.17).toFixed(1); }).join('L') + 'Z').join('')}"/>`;
  V.ports.forEach(p => { const e = G.e[p.e], h = G.hex[e.h[0]], dx = e.x - h.x, dy = e.y - h.y, l = Math.hypot(dx, dy), x = e.x + dx / l * 6.4, y = e.y + dy / l * 6.4; s += p.v.map(v => `<path class="is-pier" d="M${G.v[v].x.toFixed(1)} ${G.v[v].y.toFixed(1)}L${(x + (G.v[v].x - e.x) * .25).toFixed(1)} ${(y + (G.v[v].y - e.y) * .25).toFixed(1)}"/>`).join('') + `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="4.3" class="is-port"/>${p.t < 0 ? '<text y="1.5" class="is-pt">3:1</text>' : `<use href="#isr${p.t}" transform="translate(-2.4 -3.9) scale(.6)"/><text y="3.4" class="is-pt sm">2:1</text>`}</g>`; });
  V.tiles.forEach((t, i) => { const h = G.hex[i], pt = h.v.map(v => { const p = G.v[v]; return (h.x + (p.x - h.x) * .955).toFixed(2) + ',' + (h.y + (p.y - h.y) * .955).toFixed(2); }).join(' '); s += `<polygon points="${pt}" fill="${IS_LAND[t.t][1]}" stroke="${IS_LAND[t.t][2]}" stroke-width=".9" stroke-linejoin="round"/><use href="#isr${t.t}" transform="translate(${(h.x - 3.4).toFixed(1)} ${(h.y - 7.3).toFixed(1)}) scale(.85)"/>`; });
  s += '</g>';
  V.tiles.forEach((t, i) => { // 숫자표
    const h = G.hex[i]; if (!t.num) return; const hot = t.num === 6 || t.num === 8, k = isPips(t.num), hit = o.hit === t.num && i !== V.gob;
    s += `<g transform="translate(${h.x.toFixed(1)} ${(h.y + 3.4).toFixed(1)})" class="is-num${hot ? ' hot' : ''}${hit ? ' hit' : ''}"><circle r="3.9"/><text y=".9">${t.num}</text>${Array.from({ length: k }, (_, j) => `<circle class="pp" cx="${((j - (k - 1) / 2) * 1).toFixed(2)}" cy="2.3" r=".36"/>`).join('')}</g>`;
  });
  if (o.gob) V.tiles.forEach((t, i) => { if (i === V.gob) return; const h = G.hex[i]; s += `<circle class="is-tap hex${o.rec && o.rec.t === 'gob' && o.rec.h === i ? ' rec' : ''}" cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}" r="7.6" data-act='${JSON.stringify({ t: 'gob', h: i })}'/>`; });
  { const h = G.hex[V.gob]; s += `<g class="is-gob" data-keep="is-gob" style="transform:translate(${(h.x - 4).toFixed(1)}px,${(h.y - (V.tiles[V.gob].num ? 8.6 : 3)).toFixed(1)}px)"><ellipse cx="4" cy="7.6" rx="3.2" ry="1" fill="rgba(0,0,0,.35)"/><use href="#isgob"/></g>`; }
  const fr = V.fresh || {}, seg = e => { const E = G.e[e], a = G.v[E.a], b = G.v[E.b], k = .2; return `M${(a.x + (b.x - a.x) * k).toFixed(2)} ${(a.y + (b.y - a.y) * k).toFixed(2)}L${(b.x + (a.x - b.x) * k).toFixed(2)} ${(b.y + (a.y - b.y) * k).toFixed(2)}`; };
  for (const e in V.road) s += `<g class="is-road${fr.k === 'road' && fr.at === +e ? ' new' : ''}"><path d="${seg(+e)}" stroke="#2b2118" stroke-width="2.7"/><path d="${seg(+e)}" stroke="${IS_COL[V.road[e]]}" stroke-width="1.8"/></g>`;
  if (o.mode === 'road') (V.places.road || []).forEach(e => { const rc = o.rec && o.rec.t === 'road' && o.rec.at === e; s += `<g class="is-tapg${rc ? ' rec' : ''}" data-act='${JSON.stringify({ t: 'road', at: e })}'><path class="hitbox" d="${seg(e)}"/><path class="is-ghost" d="${seg(e)}"/></g>`; });
  for (const v in V.house) { const h = V.house[v], p = G.v[v], up = o.mode === 'big' && h.s === V.me && !h.big && V.places.big.includes(+v), rc = o.rec && o.rec.t === 'big' && o.rec.at === +v; s += `<g transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})"${up ? ` class="is-up${rc ? ' rec' : ''}" data-act='${JSON.stringify({ t: 'big', at: +v })}'` : ''}>${up ? '<circle class="is-tap" r="4.8"/>' : ''}${isHouseSvg(h.big, IS_COL[h.s], (fr.k === 'house' || fr.k === 'big') && fr.at === +v ? 'is-new' : '')}</g>`; }
  if (o.mode === 'house') (V.places.house || []).forEach(v => { const p = G.v[v], rc = o.rec && o.rec.t === 'house' && o.rec.at === v; s += `<g class="is-tapg${rc ? ' rec' : ''}" data-act='${JSON.stringify({ t: 'house', at: v })}'><circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="4.4" class="hitbox"/><circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="2.3" class="is-dot"/></g>`; });
  return s + '</svg>';
}
const isIc = (r, k) => `<span class="is-ic">${img(IS_RES[r][1])}${k > 1 || k === 0 ? `<b>${k}</b>` : ''}</span>`;
const isSet = a => a.map((k, r) => k ? isIc(r, k) : '').join('');
const isRecTxt = (a, V) => !a ? '' : a.t === 'end' ? '이번엔 <b>차례 끝</b>' : a.t === 'dev' ? '<b>행운 카드</b>를 사요' : a.t === 'play' ? `<b>${IS_DEV[a.k][0]}</b> 카드를 써요${a.k === 'mono' ? ` (${IS_RES[a.r][0]})` : a.k === 'rich' ? ` (${isTxt(a.r)})` : ''}` : a.t === 'bank' ? `은행: ${isSet(a.g)} → ${isSet(a.w)}` : a.t === 'offer' ? `제안: ${isSet(a.g)} 주고 ${isSet(a.w)}` : a.t === 'yes' ? '<b>좋아요</b>' : a.t === 'no' ? '<b>싫어요</b>' : a.t === 'disc' ? `버리기: ${isSet(a.r)}` : a.t === 'steal' || a.t === 'deal' ? `<b>${esc(V.P[a.s].name)}</b>` : a.t === 'gob' ? '보라색 칸으로 도깨비를' : `<b>${josa(IS_NM[a.t], '을')}</b> 보라색 자리에`;
ISLE.render = function (V, ui) {
  const D3 = typeof Dice3D !== 'undefined' ? Dice3D : null, L = ui.local, busy = !!(D3 && V.roll && V.rolled && D3.pending(V.roll)), pt = V.prompt && !busy ? V.prompt.type : null, X = V.dxm, rec = X && pt ? X.rec : null;
  const g = busy && V.gain ? V.gain.r : null, res = V.me >= 0 && g ? V.res.map((x, i) => x - g[V.me][i]) : V.res, main = pt === 'main', can = k => isCanPay(V.res, IS_COST[k]);
  if (!main) L.isMode = null; let mode = pt === 'set' ? V.sub : main && V.free ? 'road' : main ? L.isMode : null; if (main && mode && !V.free && (!can(mode) || !V.places[mode].length)) mode = L.isMode = null;
  if (main && rec && !mode && ['road', 'house', 'big'].includes(rec.t)) L.isHint = rec.t; else L.isHint = null;
  if (pt !== 'disc') L.isDisc = null; const disc = pt === 'disc' ? L.isDisc || (L.isDisc = [0, 0, 0, 0, 0]) : null;
  const sum = V.dice[0] + V.dice[1], board = isBoard(V, { mode, gob: pt === 'gob', rec, hit: V.rolled && !busy && V.phase !== 'set' ? sum : 0 });
  const rows = Array.from({ length: V.n }, (_, s) => { const gn = !busy && V.gain ? V.gain.r[s] : null; return `<div class="is-row${s === V.turn && !V.over ? ' cur' : ''}" data-seat="${s}"><i class="ld-dot" style="background:${IS_COL[s]}"></i>${img(V.P[s].av)}<div class="is-nm"><b>${esc(V.P[s].name)}</b><span>${img('1f0cf', 'ic')}${V.cnt[s] - (g ? isSum(g[s]) : 0)}${V.devN[s] ? ` · ${img('1f340', 'ic')}${V.devN[s]}` : ''}${V.kn[s] ? ` · ${img('1f9ff', 'ic')}${V.kn[s]}` : ''}${gn && isSum(gn) ? `<em>+${isSet(gn)}</em>` : ''}</span>${X && s !== V.me ? `<span class="is-x">${isSet(X.hands[s]) || '빈손'}</span>` : ''}</div><div class="is-tg">${V.longest === s ? '<i title="가장 긴 길">긴 길</i>' : ''}${V.army === s ? '<i class="a" title="도깨비 사냥꾼">사냥꾼</i>' : ''}</div><strong>${V.vp[s]}<small>점</small></strong></div>`; }).join('');
  const hand = V.me >= 0 ? `<div class="is-hand">${IS_RES.map((r, i) => `<div class="is-c${res[i] ? '' : ' z'}${disc && disc[i] ? ' dc' : ''}"${disc ? ` data-ui="d${i}"` : ''}>${img(r[1])}<b>${res[i] - (disc ? disc[i] : 0)}</b><small>${r[0]}</small>${disc && disc[i] ? `<em>−${disc[i]}</em>` : ''}</div>`).join('')}<div class="is-c dv${V.devs.length ? '' : ' z'}" data-ui="cards">${img('1f340')}<b>${V.devs.length}</b><small>카드</small></div></div>` : '';
  const table = `<div class="is"><div class="is-board">${board}</div><div class="is-side"><div class="is-tray" id="is-host" data-keep="is-host"></div><div class="is-rows">${rows}</div>${hand}</div></div>`;
  let bar = ''; const box = t => X && rec ? dxmBox(X, isRecTxt(rec, V)) : '';
  if (V.over) bar = '';
  else if (pt === 'set') bar = box() + `<div class="hint-line">${V.sub === 'house' ? '<b>초가집</b>을 놓을 자리를 눌러요<br><small>숫자 밑 점이 많은 땅일수록 재료가 자주 나와요</small>' : '집에 이어지는 <b>길</b>을 눌러요'}</div>`;
  else if (pt === 'roll') {
    if (D3 && D3.needPerm()) bar += btn(`${img('1f4f3', 'ic')} 흔들기 켜기`, null, 'purple', { ui: 'motion' });
    bar += `<div class="hint-line">컵을 <b>잡고 흔들다가 휙</b> 던지거나 버튼을 눌러요</div>` + btn(`${img('1f3b2', 'ic')} 굴리기`, null, 'yellow', { ui: 'throw', big: true }); if (!V.played && V.devs.some(d => d.k === 'charm' && d.ok)) bar += btn(`${img('1f9ff', 'ic')} 부적 먼저`, { t: 'play', k: 'charm' }, 'white');
  } else if (pt === 'disc') { const k = V.need[V.me], c = isSum(disc); bar = box() + `<div class="hint-line">재료 <b>${k}장</b>을 버려요 (${c}/${k})<br><small>내 재료를 눌러 고르기</small></div>` + btn('버리기', c === k ? { t: 'disc', r: disc } : null, c === k ? 'pink' : 'gray', { disabled: c !== k }) + btn('다시 고르기', null, 'white', { ui: 'dclr' }); }
  else if (pt === 'gob') bar = box() + '<div class="hint-line"><b>도깨비</b>를 보낼 땅을 눌러요<br><small>그 땅은 재료가 안 나오고, 옆집에서 한 장 빼앗아요</small></div>';
  else if (pt === 'steal') bar = box() + '<div class="hint-line">누구에게서 빼앗을까요?</div>' + V.victims.map(s => btn(`${img(V.P[s].av, 'ic')} ${esc(V.P[s].name)}`, { t: 'steal', s }, 'white', { sub: `${V.cnt[s]}장` })).join('');
  else if (pt === 'offer') { const o = V.offer, ok = isCanPay(V.res, o.w); bar = box() + `<div class="is-of"><b>${esc(V.P[o.by].name)}</b>의 제안<div>받아요 ${isSet(o.g)}</div><div>줘요 ${isSet(o.w)}</div></div>` + btn('좋아요', ok ? { t: 'yes' } : null, ok ? 'green' : 'gray', { disabled: !ok, sub: ok ? '' : '재료가 없어요' }) + btn('싫어요', { t: 'no' }, 'white'); }
  else if (pt === 'pick') bar = box() + `<div class="hint-line">누구와 바꿀까요?</div>` + V.offer.yes.map(s => btn(`${img(V.P[s].av, 'ic')} ${esc(V.P[s].name)}`, { t: 'deal', s }, 'green')).join('') + btn('그만두기', { t: 'cancel' }, 'white');
  else if (main && V.free) bar = `<div class="hint-line">공짜 <b>길</b> ${V.free}개! 놓을 자리를 눌러요</div>` + btn('그만 놓기', { t: 'skip' }, 'white');
  else if (main) {
    bar = box(); const b = k => { const ok = can(k) && (k === 'dev' ? V.deck : V.places[k].length); return `<button class="is-b${mode === k ? ' on' : ''}${L.isHint === k ? ' rec' : ''}" data-ui="b:${k}"${ok ? '' : ' disabled'}><b>${IS_NM[k]}</b><span>${IS_COST[k].map((c, r) => c ? img(IS_RES[r][1], 'ic').repeat(c) : '').join('')}</span></button>`; };
    if (mode) bar += `<div class="hint-line"><b>${IS_NM[mode]}</b> ${mode === 'big' ? '올릴 초가집' : '지을 자리'}를 눌러요</div>`;
    bar += `<div class="is-bs">${['road', 'house', 'big', 'dev'].map(b).join('')}</div>` + btn(`${img('1f91d', 'ic')} 교환`, null, 'blue half', { ui: 'trade', disabled: !isSum(V.res) }) + btn('차례 끝', { t: 'end' }, 'yellow half');
  } else bar = `<div class="hint-line">${busy ? '데구르르…' : V.phase === 'offer' && V.offer ? `<small>${V.offer.wait.map(s => esc(V.P[s].name)).join(', ')} 생각 중…</small>` : waitMsg(V)}${V.msg && !busy ? `<br><small>${esc(V.msg)}</small>` : ''}</div>`;
  if (V.prompt && !busy && V.msg && ['main', 'roll', 'gob'].includes(pt)) bar = `<div class="hint-line is-msg"><small>${esc(V.msg)}</small></div>` + bar;
  return { table, bar };
};
ISLE.afterRender = function (V, ui) {
  const host = document.getElementById('is-host'), D3 = typeof Dice3D !== 'undefined' ? Dice3D : null; if (!host || !D3) return; D3.attach(host); const canRoll = V.prompt && V.prompt.type === 'roll';
  D3.sync({ prompt: canRoll ? V.prompt : null, over: V.over, turn: V.turn, round: V.rollN, left: 1, rolled: !!V.roll && (V.rolled || D3.pending(V.roll)), keep: [false, false], dice: V.dice, roll: V.roll }, ui, { n: 2, noShelf: true, onSettle: () => ui.rerender() });
};
/** 교환 창: 줄 것·받을 것을 고르고 은행 또는 사람들에게 */
function isTradeModal(V, ui) {
  const g = [0, 0, 0, 0, 0], w = [0, 0, 0, 0, 0], S = { res: [V.res], bank: V.bank, ports: [], house: {} };
  const bankOk = () => g.every((x, i) => x % V.rate[i] === 0 && !(x && w[i])) && isSum(w) > 0 && g.reduce((a, x, i) => a + x / V.rate[i], 0) === isSum(w) && w.every((x, i) => V.bank[i] >= x);
  const row = (a, k) => `<div class="is-tr">${IS_RES.map((r, i) => `<div class="${a[i] ? 'on' : ''}${k === 'g' && !V.res[i] ? ' no' : ''}"><button data-tr="${k}${i}+">${img(r[1])}<b>${a[i] || ''}</b><small>${k === 'g' ? `${V.res[i]}장` : r[0]}</small></button>${a[i] ? `<button class="mn" data-tr="${k}${i}-">−</button>` : ''}</div>`).join('')}</div>`;
  const hint = () => { if (!isSum(g) && !isSum(w)) return `재료를 눌러 골라요 · 은행 비율 ${[...new Set(V.rate)].length === 1 ? V.rate[0] + ':1' : V.rate.map((x, i) => `${IS_RES[i][0]} ${x}:1`).join(' ')}`; if (!isSum(w)) return `은행이라면 ${isTxt(V.rate.map((x, i) => g[i] ? x : 0))}마다 1장`; if (!isSum(g)) return '줄 것도 골라요'; return `${isTxt(g)} → ${isTxt(w)}${bankOk() ? ' · 은행도 돼요!' : ''}`; };
  const draw = m => { $('.is-tm', m).innerHTML = `<p class="is-tl">줄 것</p>${row(g, 'g')}<p class="is-tl">받을 것</p>${row(w, 'w')}<p class="is-th">${hint()}</p>`; const bs = $$('.m-btns .btn', m), ok1 = bankOk(), ok2 = isSum(g) > 0 && isSum(w) > 0 && V.offered < 6; bs[1].classList.toggle('dis', !ok1); bs[2].classList.toggle('dis', !ok2); bs[1].disabled = !ok1; bs[2].disabled = !ok2; };
  return UI.modal({
    html: '<div class="is-tm"></div>', cls: 'is-trade', dismiss: false, buttons: [{ label: '닫기', v: false, cls: 'white' }, { label: '은행과 바꾸기', v: 'bank', cls: 'yellow' }, { label: '사람들에게 제안', v: 'offer', cls: 'blue' }],
    onOpen: m => { draw(m); m.addEventListener('click', e => { const b = e.target.closest('[data-tr]'); if (!b) return; const [k, i, d] = [b.dataset.tr[0], +b.dataset.tr[1], b.dataset.tr[2]], a = k === 'g' ? g : w, o = k === 'g' ? w : g; if (d === '+') { if (k === 'g' && g[i] >= V.res[i]) return; if (a[i] < 9) a[i]++; o[i] = 0; } else a[i] = Math.max(0, a[i] - 1); Sound.play('click'); draw(m); }); },
  }).then(v => { if (v) ui.send({ t: v, g, w }); });
}
async function isPickRes(title, k) { // 재료 k장 고르기 (풍년 2 · 독차지 1)
  const r = [0, 0, 0, 0, 0]; const v = await UI.modal({ title, html: `<div class="is-pr">${IS_RES.map((x, i) => `<button data-r="${i}">${img(x[1])}<b></b><small>${x[0]}</small></button>`).join('')}</div>`, dismiss: false, buttons: [{ label: '취소', v: false, cls: 'white' }, { label: '좋아!', v: true, cls: 'yellow' }], onOpen: m => { const ok = $$('.m-btns .btn', m)[1]; ok.disabled = true; m.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; const i = +b.dataset.r; if (isSum(r) >= k) r.fill(0); r[i]++; $$('[data-r]', m).forEach((x, j) => { x.classList.toggle('on', !!r[j]); $('b', x).textContent = r[j] || ''; }); ok.disabled = isSum(r) !== k; Sound.play('click'); }); } });
  return v ? r : null;
}
async function isCardsModal(V, ui) {
  const cnt = {}; V.devs.forEach(d => { const c = cnt[d.k] || (cnt[d.k] = { n: 0, ok: 0 }); c.n++; if (d.ok) c.ok++; }); const main = V.prompt && V.prompt.type === 'main' && !V.free;
  const v = await UI.modal({ icon: '1f340', title: '내 행운 카드', html: V.devs.length ? `<div class="is-cl">${Object.keys(cnt).map(k => `<div>${img(IS_DEV[k][1])}<p><b>${IS_DEV[k][0]}${cnt[k].n > 1 ? ` ×${cnt[k].n}` : ''}</b><small>${IS_DEV[k][2]}</small></p>${k === 'gem' ? '<i>1점</i>' : `<button class="btn sm ${main && !V.played && cnt[k].ok ? 'yellow' : 'gray'}" data-k="${k}"${main && !V.played && cnt[k].ok ? '' : ' disabled'}>쓰기</button>`}</div>`).join('')}</div><p class="m-note">산 차례에는 못 써요 · 한 차례에 한 장만 써요</p>` : '<p>아직 카드가 없어요.<br>쌀 1 · 귤 1 · 돌 1로 살 수 있어요.</p>', dismiss: null, back: false, buttons: [{ label: '닫기', v: false, cls: 'white' }], onOpen: m => { const me = UI._modal; $$('[data-k]', m).forEach(b => { b.onclick = () => { Sound.play('click'); me.done(b.dataset.k); }; }); } });
  if (!v) return; if (v === 'rich') { const r = await isPickRes('풍년: 받을 재료 2장', 2); if (r) ui.send({ t: 'play', k: 'rich', r }); return; } if (v === 'mono') { const r = await isPickRes('독차지: 재료 하나', 1); if (r) ui.send({ t: 'play', k: 'mono', r: r.indexOf(1) }); return; } ui.send({ t: 'play', k: v });
}
ISLE.onUi = function (n, t, ui, V) {
  const L = ui.local;
  if (n === 'motion') { Sound.play('click'); Dice3D.askPerm(false); return; }
  if (n === 'throw') { Sound.play('click'); if (!(typeof Dice3D !== 'undefined' && Dice3D.throwNow && Dice3D.throwNow())) ui.send({ t: 'roll' }); return; }
  Sound.play('click');
  if (n === 'cards') return isCardsModal(V, ui); if (n === 'trade') return isTradeModal(V, ui);
  if (n === 'dclr') { L.isDisc = null; return ui.rerender(); }
  if (n[0] === 'd' && L.isDisc) { const i = +n[1]; if (isSum(L.isDisc) < V.need[V.me] && L.isDisc[i] < V.res[i]) L.isDisc[i]++; return ui.rerender(); }
  if (n.startsWith('b:')) { const k = n.slice(2); if (k === 'dev') return ui.send({ t: 'dev' }); L.isMode = L.isMode === k ? null : k; return ui.rerender(); }
};
GAMES.isle = ISLE;

const ISLE_RULES = [
  ['목표', '<p>섬에 길과 집을 지어 <b>먼저 10점</b>(빠른 게임 8점)을 모으면 이겨요. (3~4인)</p><ul><li><b>초가집</b> 1점 · <b>기와집</b> 2점</li><li><b>가장 긴 길</b>(5칸 이상) 2점 · <b>도깨비 사냥꾼</b>(부적 3장 이상) 2점</li><li><b>보물</b> 카드 1점씩</li></ul>'],
  ['처음', '<p>돌아가며 <b>초가집 1채 + 길 1개</b>를 놓고, 거꾸로 돌며 한 번 더 놓아요. 두 번째 집에 붙은 땅에서 첫 재료를 받아요. 숫자 밑의 <b>점</b>이 많을수록 자주 나오는 숫자예요(6·8이 최고).</p>'],
  ['내 차례', '<ol><li><b>주사위 2개</b>를 굴려요. 합과 같은 숫자의 땅에 집이 있는 사람은 누구든 재료를 받아요(초가집 1장, 기와집 2장).</li><li>마음껏 <b>짓고 · 바꾸고 · 카드를 써요</b>.</li><li><b>차례 끝</b>을 눌러요.</li></ol>'],
  ['짓기', `<ul>${['road', 'house', 'big', 'dev'].map(k => `<li><b>${IS_NM[k]}</b>: ${isTxt(IS_COST[k])}</li>`).join('')}</ul><p>길은 내 길이나 집에 이어서 놓아요. 초가집은 내 길 끝에, 다른 집과 <b>두 칸 이상</b> 떨어져야 해요. 기와집은 초가집을 올려서 지어요.</p>`],
  ['바꾸기', '<ul><li><b>은행</b>: 같은 재료 4장 → 원하는 재료 1장. <b>항구</b>에 집이 있으면 3:1이나 2:1로 바꿔요.</li><li><b>사람들에게 제안</b>: "나무 1 줄게, 돌 1 줘!" 좋다는 사람과 바꿔요.</li></ul>'],
  ['7과 도깨비', '<p>합이 <b>7</b>이면 재료가 안 나와요. 재료를 <b>8장 이상</b> 가진 사람은 절반을 버리고, 굴린 사람이 <b>도깨비</b>를 다른 땅으로 옮겨요. 도깨비가 있는 땅은 재료가 안 나오고, 옮긴 사람은 그 땅 옆집에서 재료 1장을 빼앗아요.</p>'],
  ['행운 카드', `<ul>${Object.values(IS_DEV).map(d => `<li><b>${d[0]}</b>: ${d[2]}</li>`).join('')}</ul><p>산 차례에는 못 쓰고, 한 차례에 한 장만 써요. 부적은 주사위를 굴리기 전에도 쓸 수 있어요.</p>`],
  ['팁', '<p>처음 두 집은 <b>다른 재료</b>가 골고루 나는 곳에! 나무와 벽돌은 초반에, 쌀과 돌은 후반에 많이 필요해요. 재료를 8장 넘게 들고 있으면 7이 무서워요.</p>'],
];
