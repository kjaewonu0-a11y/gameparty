'use strict';
/* =========================================================
   마작 (일본식 리치 마작 4인 · 동풍전 · 적도라 3장)
   치·퐁·깡(대명깡/안깡/가깡), 리치·일발·더블 리치, 쯔모·론, 후리텐, 도라·뒷도라·깡도라, 영상개화·창깡·해저·하저,
   본장·공탁, 유국(텐파이 정산), 친 연장, 들통(0점 미만) 종료
   ========================================================= */
const MJ_START = 25000;
function mjNewTiles() { const t = []; for (let k = 0; k < 34; k++) for (let c = 0; c < 4; c++) t.push({ id: cardId(), k, red: c === 0 && k < 27 && k % 9 === 4 }); return t; }
const mjSort = (a, b) => a.k - b.k || (b.red ? 1 : 0) - (a.red ? 1 : 0);

GAMES.mahjong = {
  id: 'mahjong', name: '마작', icon: '1f004', color: 'purple', minP: 4, maxP: 4, hidden: true, ready: true,
  tag: '4인 · 리치 마작', goal: '동풍전 4국이 끝났을 때 점수 1등', payout: '1등 판돈 × 인원 수',
  setup(P, o = {}) {
    const S = { lastR: o.short ? 1 : 3, n: 4, names: P.map(p => p.name), pts: [MJ_START, MJ_START, MJ_START, MJ_START], dealer: RNG.int(4), round: 0, honba: 0, sticks: 0, over: false, handsPlayed: 0, wins: 0, hr: null };
    S.first = S.dealer;
    mjStartHand(S);
    S._ev = [{ t: 'banner', x: '동1국 시작!' }];
    return S;
  },
  next(S) {
    if (S.over) return null;
    if (S.phase === 'end') return { type: 'end', race: { seats: [0, 1, 2, 3] } };
    if (S.phase === 'call') { const q = S.callQ[0]; return { seat: q.seat, type: 'call', opts: q }; }
    const P = S.p[S.turn];
    const auto = P.riichi && S.drawn && !mjCanTsumo(S, S.turn) && !mjKanOpts(S, S.turn).length ? 650 : undefined; // 리치 중이라도 안깡할 수 있으면 직접 고르게
    return { seat: S.turn, type: 'turn', auto, quiet: !S.drawn };
  },
  think(pr) { return pr.type === 'call' ? 500 : 750; },
  aiDelay(S, s, pr) { if (pr.type === 'end') return TURBO ? 20 : 5200; if (TURBO) return 20; return pr.type === 'call' ? 350 + RNG.int(300) : 500 + RNG.int(500); },
  act(S, seat, a) { return mjAct(S, seat, a); },
  ai(S, seat, pr, lv) { return mjAi(S, seat, pr, lv); },
  dxm(S, me, pr) { return mjDxm(S, me, pr); },
  view(S, seat) { return mjView(S, seat); },
  result(S) {
    const order = [0, 1, 2, 3].sort((a, b) => S.pts[b] - S.pts[a] || ((a - S.first + 4) % 4) - ((b - S.first + 4) % 4));
    return { places: order, draw: false, scores: S.pts.slice(), note: order.map(i => `${S.names[i]} ${S.pts[i].toLocaleString()}`).join(' · ') };
  },
};
function mjStartHand(S) {
  const tiles = RNG.shuffle(mjNewTiles());
  S.dead = tiles.splice(0, 14); S.wall = tiles; // 앞 14장 = 왕패 (도라 표시 0~4, 뒷도라 5~9, 영상 10~13)
  S.doraN = 1; S.kans = 0; S.rinshanUsed = 0;
  S.p = [0, 1, 2, 3].map(() => ({ hand: [], melds: [], disc: [], riichi: false, dbl: false, ippatsu: false, tmpFuri: false, permFuri: false, discarded: false }));
  for (let r = 0; r < 13; r++) for (let i = 0; i < 4; i++) S.p[(S.dealer + i) % 4].hand.push(S.wall.pop());
  S.turn = S.dealer; S.noCall = true; S.kuikae = null; S.callQ = []; S.last = null; S.rinshan = false; S.chankan = null;
  S.drawn = S.wall.pop(); S.p[S.turn].hand.push(S.drawn); S.phase = 'turn';
}
const mjSeatWind = (S, i) => 27 + (i - S.dealer + 4) % 4;
const mjAka = tiles => tiles.filter(t => t.red).length;
function mjCtx(S, i, win, tsumo, extra = {}) {
  const P = S.p[i];
  return Object.assign({
    win, tsumo, seatWind: mjSeatWind(S, i), roundWind: 27, dealer: i === S.dealer, riichi: P.riichi, dbl: P.dbl, ippatsu: P.ippatsu,
    haitei: tsumo && S.wall.length === 0, houtei: !tsumo && S.wall.length === 0, rinshan: tsumo && S.rinshan,
    tenhou: tsumo && S.noCall && !P.discarded && i === S.dealer, chiihou: tsumo && S.noCall && !P.discarded && i !== S.dealer,
    dora: S.dead.slice(0, S.doraN).map(t => t.k), ura: S.dead.slice(5, 5 + S.doraN).map(t => t.k),
  }, extra);
}
const mjMeldsOf = P => P.melds.map(m => ({ t: m.t, k: m.k, open: m.open }));
const mjMeldTiles = P => P.melds.flatMap(m => m.tiles);
function mjCanTsumo(S, i) {
  if (!S.drawn || S.turn !== i) return null;
  const P = S.p[i];
  const r = mjScore(P.hand.map(t => t.k), mjMeldsOf(P), mjCtx(S, i, S.drawn.k, true, { aka: mjAka([...P.hand, ...mjMeldTiles(P)]) }));
  return r;
}
function mjFuriten(S, i) {
  const P = S.p[i]; if (P.tmpFuri || P.permFuri) return true;
  const w = mjWaits(mjCounts(P.hand), P.melds.length); const mine = new Set(P.disc.map(d => d.k));
  return w.some(k => mine.has(k));
}
function mjRonScore(S, i, tile, extra = {}) {
  const P = S.p[i];
  return mjScore([...P.hand.map(t => t.k), tile.k], mjMeldsOf(P), mjCtx(S, i, tile.k, false, Object.assign({ aka: mjAka([...P.hand, ...mjMeldTiles(P), tile]) }, extra)));
}
/** 버린 패에 대해 누가 무엇을 할 수 있는지 (론 > 퐁·깡 > 치 순서로 묻기) */
function mjCallQueue(S, from, tile, chankan) {
  const q = [];
  for (let d = 1; d < 4; d++) {
    const i = (from + d) % 4, P = S.p[i], o = { seat: i };
    const r = mjRonScore(S, i, tile, chankan ? { chankan: true } : {});
    if (r && !mjFuriten(S, i)) { o.ron = true; o.score = r.total; }
    else if (r) o.furiRon = true; // 후리텐이라 못 하는 론 → 넘기면 동순 후리텐
    if (!chankan && !P.riichi && S.wall.length > 0) {
      const same = P.hand.filter(t => t.k === tile.k).length;
      if (same >= 2) o.pon = true;
      if (same >= 3 && S.kans < 4) o.kan = true;
      if (d === 1 && tile.k < 27) {
        const has = k => k >= 0 && mjSuit(k) === mjSuit(tile.k) && P.hand.some(t => t.k === k), k = tile.k, ch = [];
        if (mjNum(k) >= 3 && has(k - 2) && has(k - 1)) ch.push([k - 2, k - 1]);
        if (mjNum(k) >= 2 && mjNum(k) <= 8 && has(k - 1) && has(k + 1)) ch.push([k - 1, k + 1]);
        if (mjNum(k) <= 7 && has(k + 1) && has(k + 2)) ch.push([k + 1, k + 2]);
        if (ch.length) o.chi = ch;
      }
    }
    if (o.ron || o.pon || o.kan || o.chi || o.furiRon) q.push(o);
  }
  const rank = o => o.ron ? 0 : (o.pon || o.kan) ? 1 : o.chi ? 2 : 3;
  return q.filter(o => o.ron || o.pon || o.kan || o.chi).sort((a, b) => rank(a) - rank(b)).concat(q.filter(o => o.furiRon && !o.ron && !o.pon && !o.kan && !o.chi));
}
function mjDraw(S, i, fromDead) {
  let t;
  if (fromDead) { const j = 10 + S.rinshanUsed; t = S.dead[j]; S.dead[j] = S.wall.shift(); S.rinshanUsed++; S.doraN = Math.min(5, S.doraN + 1); } // 영상패 · 왕패 14장 유지 · 깡도라 하나 더
  else t = S.wall.pop();
  S.drawn = t; S.p[i].hand.push(t); S.turn = i; S.phase = 'turn'; S.rinshan = !!fromDead;
}
function mjAdvance(S) { // 다음 사람이 뽑기 (없으면 유국)
  S.kuikae = null;
  const i = (S.turn + 1) % 4;
  if (!S.wall.length) return mjRyuukyoku(S);
  mjDraw(S, i, false);
}
function mjAct(S, seat, a) {
  if (S.over || !a) return false;
  const ev = [];
  if (S.phase === 'end') { if (a.t !== 'ok' && a.t !== 'auto') return false; mjNextHand(S); if (!S.over) ev.push({ t: 'banner', x: `동${S.round + 1}국${S.honba ? ` ${S.honba}본장` : ''}` }); return ev; }
  if (S.phase === 'call') {
    const q = S.callQ[0]; if (!q || q.seat !== seat) return false;
    const tile = S.last.tile, from = S.last.seat, P = S.p[seat];
    if (a.t === 'pass') {
      if (q.ron || q.furiRon) { P.tmpFuri = true; if (P.riichi) P.permFuri = true; }
      S.callQ.shift();
      if (!S.callQ.length || !S.callQ.some(o => o.ron || o.pon || o.kan || o.chi)) { S.callQ.forEach(o => { if (o.furiRon) { S.p[o.seat].tmpFuri = true; if (S.p[o.seat].riichi) S.p[o.seat].permFuri = true; } }); S.callQ = []; mjAfterCalls(S, ev); }
      return ev;
    }
    if (a.t === 'ron') { if (!q.ron) return false; mjAgari(S, seat, from, tile, false, ev); return ev; }
    const take = (kinds) => { const used = []; for (const k of kinds) { const j = P.hand.findIndex(t => t.k === k && !used.includes(t)); if (j < 0) return null; used.push(P.hand[j]); } return used; };
    if (a.t === 'pon' || a.t === 'kan') {
      if (!(a.t === 'pon' ? q.pon : q.kan)) return false;
      const used = take(Array(a.t === 'pon' ? 2 : 3).fill(tile.k)); if (!used) return false;
      P.hand = P.hand.filter(t => !used.includes(t)); P.melds.push({ t: a.t, k: tile.k, tiles: [...used, tile], open: true, from });
      mjCalled(S, from, seat); ev.push({ t: 'say', s: seat, x: a.t === 'pon' ? '퐁!' : '깡!' }, { t: 'sfx', n: 'chip' });
      if (a.t === 'kan') { S.kans++; mjDraw(S, seat, true); } else { S.kuikae = { ks: [tile.k] }; S.phase = 'turn'; S.drawn = null; }
      return ev;
    }
    if (a.t === 'chi') {
      const opt = (q.chi || []).find(o => Array.isArray(a.with) && o[0] === a.with[0] && o[1] === a.with[1]); if (!opt) return false;
      const used = take(opt); if (!used) return false;
      P.hand = P.hand.filter(t => !used.includes(t)); const lo = Math.min(tile.k, ...opt);
      P.melds.push({ t: 'chi', k: lo, tiles: [...used, tile].sort(mjSort), open: true, from, called: tile.id });
      mjCalled(S, from, seat); ev.push({ t: 'say', s: seat, x: '치!' }, { t: 'sfx', n: 'chip' });
      const ks = [tile.k]; // 쿠이카에: 같은 패 · 반대쪽 스지 금지
      if (opt[0] === tile.k + 1 && mjNum(tile.k) <= 6) ks.push(tile.k + 3);
      if (opt[1] === tile.k - 1 && mjNum(tile.k) >= 4) ks.push(tile.k - 3);
      S.kuikae = { ks }; S.phase = 'turn'; S.drawn = null;
      return ev;
    }
    return false;
  }
  // 내 차례 (리치 뒤 자동 버림은 시간이 되면 자리 -1로 옴)
  if (a.t === 'auto' && seat === -1) seat = S.turn;
  if (S.phase !== 'turn' || seat !== S.turn) return false;
  const P = S.p[seat];
  if (a.t === 'tsumo') { if (!mjCanTsumo(S, seat)) return false; mjAgari(S, seat, -1, S.drawn, true, ev); return ev; }
  if (a.t === 'auto') { if (!P.riichi || !S.drawn) return false; return mjDiscard(S, seat, S.drawn, false, ev); }
  if (a.t === 'kyuushu') { if (!mjKyuushuOk(S, seat)) return false; mjAbort(S, seat, ev); return ev; }
  if (a.t === 'ankan' || a.t === 'kakan') {
    if (!S.drawn || S.kans >= 4 || !S.wall.length) return false;
    const opts = mjKanOpts(S, seat); const o = opts.find(x => x.t === a.t && x.k === a.k); if (!o) return false;
    if (a.t === 'ankan') {
      const used = P.hand.filter(t => t.k === a.k); P.hand = P.hand.filter(t => t.k !== a.k);
      P.melds.push({ t: 'kan', k: a.k, tiles: used, open: false }); S.kans++; mjCalled(S, -1, seat, true);
      ev.push({ t: 'say', s: seat, x: '깡!' }); mjDraw(S, seat, true); return ev;
    }
    const t4 = P.hand.find(t => t.k === a.k), m = P.melds.find(x => x.t === 'pon' && x.k === a.k);
    // 창깡 확인
    S.last = { seat, tile: t4 }; S.chankan = { seat, k: a.k };
    const q = mjCallQueue(S, seat, t4, true).filter(o => o.ron);
    if (q.length) { S.callQ = q; S.phase = 'call'; return ev; }
    mjFinishKakan(S, ev); return ev;
  }
  if (a.t === 'discard') {
    const t = P.hand.find(x => x.id === a.id); if (!t) return false;
    if (P.riichi && t !== S.drawn) return false;
    if (S.kuikae && S.kuikae.ks.includes(t.k) && P.hand.some(x => !S.kuikae.ks.includes(x.k))) return false;
    if (a.riichi) { if (!mjRiichiOpts(S, seat).includes(t.id)) return false; }
    return mjDiscard(S, seat, t, !!a.riichi, ev);
  }
  return false;
}
function mjFinishKakan(S, ev) {
  const { seat, k } = S.chankan, P = S.p[seat]; S.chankan = null;
  const t4 = P.hand.find(t => t.k === k), m = P.melds.find(x => x.t === 'pon' && x.k === k);
  P.hand = P.hand.filter(t => t !== t4); m.t = 'kan'; m.tiles.push(t4); m.added = t4.id; S.kans++; mjCalled(S, -1, seat, true);
  ev.push({ t: 'say', s: seat, x: '깡!' }); mjDraw(S, seat, true);
}
function mjCalled(S, from, seat, self) {
  S.noCall = false; S.p.forEach(p => { p.ippatsu = false; });
  if (!self && from >= 0) { const d = S.p[from].disc[S.p[from].disc.length - 1]; if (d) d.called = true; }
  S.turn = seat;
}
function mjDiscard(S, seat, t, riichi, ev) {
  const P = S.p[seat];
  P.hand = P.hand.filter(x => x !== t); P.hand.sort(mjSort);
  const tsumogiri = t === S.drawn;
  if (P.ippatsu && !riichi) P.ippatsu = false; // 리치 뒤 한 바퀴가 지나면 일발 끝
  if (riichi) { P.riichi = true; P.dbl = S.noCall && !P.discarded; P.ippatsu = true; S.pts[seat] -= 1000; S.sticks++; ev.push({ t: 'say', s: seat, x: P.dbl ? '더블 리치!' : '리치!' }, { t: 'fx', k: 'small', x: P.dbl ? '더블 리치!' : '리치!', e: '1f525' }); }
  P.disc.push({ k: t.k, id: t.id, red: t.red, riichi, tg: tsumogiri });
  P.discarded = true; if (!P.riichi) P.tmpFuri = false;
  S.drawn = null; S.rinshan = false; S.kuikae = null;
  S.last = { seat, tile: t };
  ev.push({ t: 'sfx', n: 'card' });
  const q = mjCallQueue(S, seat, t, false);
  if (q.some(o => o.ron || o.pon || o.kan || o.chi)) { S.callQ = q; S.phase = 'call'; return ev; }
  q.forEach(o => { if (o.furiRon) { S.p[o.seat].tmpFuri = true; if (S.p[o.seat].riichi) S.p[o.seat].permFuri = true; } });
  mjAfterCalls(S, ev); return ev;
}
function mjAfterCalls(S, ev) {
  S.phase = 'turn';
  if (S.chankan) { S.turn = S.chankan.seat; mjFinishKakan(S, ev); return; }
  S.turn = S.last.seat; mjAdvance(S);
}
/** 리치하며 버릴 수 있는 패 (버린 뒤 텐파이) */
function mjRiichiOpts(S, i) {
  const P = S.p[i];
  if (P.riichi || P.melds.some(m => m.open) || S.pts[i] < 1000 || S.wall.length < 4 || !S.drawn) return [];
  const out = [], c = mjCounts(P.hand.map(t => t.k)), done = {};
  for (const t of P.hand) { if (done[t.k] !== undefined) { if (done[t.k]) out.push(t.id); continue; } c[t.k]--; const ok = mjShanten(c, P.melds.length) === 0; c[t.k]++; done[t.k] = ok; if (ok) out.push(t.id); }
  return out;
}
function mjKanOpts(S, i) {
  const P = S.p[i], out = []; if (!S.drawn || S.kans >= 4 || !S.wall.length) return out;
  const c = mjCounts(P.hand.map(t => t.k));
  for (let k = 0; k < 34; k++) {
    if (c[k] === 4) { // 리치 중 안깡은 대기가 바뀌지 않을 때만
      if (P.riichi) { if (S.drawn.k !== k) continue; const h = P.hand.filter(t => t !== S.drawn).map(t => t.k), w0 = mjWaits(mjCounts(h), P.melds.length).join(); const h2 = h.filter(x => x !== k); if (mjWaits(mjCounts(h2), P.melds.length + 1).join() !== w0 || !w0) continue; }
      out.push({ t: 'ankan', k });
    }
    if (c[k] >= 1 && !P.riichi && P.melds.some(m => m.t === 'pon' && m.k === k)) out.push({ t: 'kakan', k });
  }
  return out;
}
function mjAgari(S, w, from, tile, tsumo, ev) {
  const P = S.p[w];
  const r = tsumo ? mjCanTsumo(S, w) : mjRonScore(S, w, tile, S.chankan ? { chankan: true } : {});
  const deltas = [0, 0, 0, 0], hb = S.honba;
  if (tsumo) {
    if (r.pay.all) { for (let i = 0; i < 4; i++) if (i !== w) { deltas[i] -= r.pay.all + 100 * hb; deltas[w] += r.pay.all + 100 * hb; } }
    else for (let i = 0; i < 4; i++) if (i !== w) { const v = (i === S.dealer ? r.pay.oya : r.pay.ko) + 100 * hb; deltas[i] -= v; deltas[w] += v; }
  } else { const v = r.pay.ron + 300 * hb; deltas[from] -= v; deltas[w] += v; }
  deltas[w] += S.sticks * 1000; S.sticks = 0;
  for (let i = 0; i < 4; i++) S.pts[i] += deltas[i];
  S.hr = { kind: 'agari', seat: w, from, tsumo, res: r, hand: (tsumo ? P.hand : [...P.hand, tile]).slice().sort(mjSort), win: tile, melds: P.melds.map(m => ({ ...m })), deltas, ura: P.riichi ? S.dead.slice(5, 5 + S.doraN).map(t => t.k) : [], dora: S.dead.slice(0, S.doraN).map(t => t.k) };
  S.renchan = w === S.dealer; S.wins++;
  ev.push({ t: 'say', s: w, x: tsumo ? '쯔모!' : '론!' }, r.ym ? { t: 'fx', k: 'yakuman', x: `${r.limit}!`, e: '1f004' } : r.limit ? { t: 'fx', k: 'mid', x: `${r.limit}!`, e: '1f4b0' } : { t: 'banner', x: `${S.names[w]} ${tsumo ? '쯔모' : '론'}! ${r.han}판 ${r.fu}부`, c: 'good' }, { t: 'sfx', n: 'win' });
  S.phase = 'end'; S.callQ = []; S.chankan = null;
}
function mjRyuukyoku(S) {
  const ten = S.p.map((P, i) => mjShanten(mjCounts(P.hand.map(t => t.k)), P.melds.length) === 0);
  const n = ten.filter(Boolean).length, deltas = [0, 0, 0, 0];
  if (n > 0 && n < 4) for (let i = 0; i < 4; i++) deltas[i] = ten[i] ? 3000 / n : -3000 / (4 - n);
  for (let i = 0; i < 4; i++) S.pts[i] += deltas[i];
  S.hr = { kind: 'draw', ten, deltas, hands: S.p.map((P, i) => ten[i] ? P.hand.slice().sort(mjSort) : null) };
  S.renchan = ten[S.dealer]; S.drawRound = true;
  S.phase = 'end'; S.callQ = [];
}
/** 구종구패: 첫 차례(그 전에 아무도 치·퐁·깡을 안 했을 때)에 1·9·글자패가 9종류 이상이면 패를 보여 주고 유국을 선언할 수 있음 */
function mjYaoKinds(P) { return new Set(P.hand.filter(t => mjYao(t.k)).map(t => t.k)).size; }
function mjKyuushuOk(S, i) {
  const P = S.p[i];
  return S.phase === 'turn' && S.turn === i && S.noCall && !P.discarded && !!S.drawn && !P.melds.length && mjYaoKinds(P) >= 9;
}
function mjAbort(S, seat, ev) {
  S.hr = { kind: 'draw', abort: '구종구패', who: seat, ten: [false, false, false, false], deltas: [0, 0, 0, 0], hands: S.p.map((Q, i) => i === seat ? Q.hand.slice().sort(mjSort) : null) };
  S.renchan = true; S.drawRound = true; S.phase = 'end'; S.callQ = []; // 선은 그대로, 본장 +1
  ev.push({ t: 'say', s: seat, x: '구종구패!' }, { t: 'banner', x: '구종구패 · 유국' });
}
function mjNextHand(S) {
  S.handsPlayed++;
  const draw = S.hr && S.hr.kind === 'draw';
  if (S.renchan) S.honba++; else { S.dealer = (S.dealer + 1) % 4; S.round++; S.honba = draw ? S.honba + 1 : 0; }
  if (S.pts.some(p => p < 0) || S.round > S.lastR) { S.over = true; S.phase = 'over'; if (S.sticks) { const top = [0, 1, 2, 3].sort((a, b) => S.pts[b] - S.pts[a])[0]; S.pts[top] += S.sticks * 1000; S.sticks = 0; } return; }
  S.hr = null; S.renchan = false; mjStartHand(S);
}

/* ---------- AI ---------- */
function mjVisible(S, me) {
  const v = Array(34).fill(0);
  S.p[me].hand.forEach(t => v[t.k]++);
  S.p.forEach(P => { P.disc.forEach(d => { if (!d.called) v[d.k]++; }); P.melds.forEach(m => m.tiles.forEach(t => v[t.k]++)); });
  S.dead.slice(0, S.doraN).forEach(t => v[t.k]++);
  return v;
}
/** 버릴 후보별: 샹텐 · 유효패 수 */
function mjEvalDiscards(S, me, deep) {
  const P = S.p[me], c = mjCounts(P.hand.map(t => t.k)), nm = P.melds.length, vis = deep ? mjVisible(S, me) : null, res = [];
  const kinds = [...new Set(P.hand.map(t => t.k))];
  for (const k of kinds) { c[k]--; res.push({ k, sh: mjShanten(c, nm), uke: 0 }); c[k]++; }
  const best = Math.min(...res.map(r => r.sh));
  if (deep) for (const r of res) {
    if (r.sh !== best) continue;
    c[r.k]--;
    for (let x = 0; x < 34; x++) {
      if (x === r.k) continue;
      const near = c[x] || (x < 27 && [-2, -1, 1, 2].some(d => { const y = x + d; return y >= 0 && y < 27 && mjSuit(y) === mjSuit(x) && c[y]; }));
      if (!near) continue;
      c[x]++; if (mjShanten(c, nm) < r.sh) r.uke += Math.max(0, 4 - vis[x] - (x === r.k ? 1 : 0)); c[x]--;
    }
    c[r.k]++;
  }
  return res;
}
/** 리치한 상대에게 얼마나 위험한가 (0 = 안전) */
function mjDanger(S, me, k) {
  let d = 0;
  for (let i = 0; i < 4; i++) {
    if (i === me || !S.p[i].riichi) continue;
    const gen = new Set(S.p[i].disc.map(x => x.k));
    if (gen.has(k)) continue; // 현물
    if (k >= 27) { const vis = mjVisible(S, me)[k]; d += vis >= 3 ? 1 : vis === 2 ? 2 : 4; continue; }
    const n = mjNum(k), suji = [n - 3, n + 3].filter(x => x >= 1 && x <= 9).map(x => k - n + x);
    if (suji.length && suji.every(s => gen.has(s))) { d += 2; continue; }
    if (suji.some(s => gen.has(s))) { d += 4; continue; }
    d += mjTerm(k) ? 5 : 8;
  }
  return d;
}
function mjYakuhaiK(S, i, k) { return k >= 31 || k === mjSeatWind(S, i) || k === 27; }
function mjAi(S, me, pr, lv) {
  if (pr.type === 'end') return { t: 'ok' };
  const P = S.p[me];
  if (pr.type === 'call') {
    const q = S.callQ[0]; if (!q || q.seat !== me) return { t: 'pass' };
    if (q.ron) return { t: 'ron' };
    const tile = S.last.tile, c = mjCounts(P.hand.map(t => t.k)), sh0 = mjShanten(c, P.melds.length);
    const hasYakuMeld = P.melds.some(m => m.t !== 'chi' && mjYakuhaiK(S, me, m.k));
    const tanyaoOK = k => !mjYao(k) && P.melds.every(m => m.tiles.every(t => !mjYao(t.k))) && P.hand.filter(t => mjYao(t.k)).length <= 1;
    if (q.pon && (mjYakuhaiK(S, me, tile.k) && c[tile.k] === 2 && (lv > 0 || RNG.chance(.6)))) return { t: 'pon' };
    if (lv >= 1 && (q.pon || q.chi)) {
      const tryCall = (kinds) => { const c2 = c.slice(); kinds.forEach(k => c2[k]--); let best = 9; for (let k = 0; k < 34; k++) if (c2[k]) { c2[k]--; best = Math.min(best, mjShanten(c2, P.melds.length + 1)); c2[k]++; } return best; };
      if (q.pon && (hasYakuMeld || tanyaoOK(tile.k)) && tryCall([tile.k, tile.k]) < sh0) return { t: 'pon' };
      if (q.chi && (hasYakuMeld || tanyaoOK(tile.k))) for (const o of q.chi) if ((hasYakuMeld || o.every(k => !mjYao(k))) && tryCall(o) < sh0) return { t: 'chi', with: o };
    }
    return { t: 'pass' };
  }
  // 내 차례
  if (S.drawn && mjCanTsumo(S, me)) return { t: 'tsumo' };
  if (P.riichi) { const rk = S.drawn && lv >= 1 && mjKanOpts(S, me).find(o => o.t === 'ankan'); if (rk) return { t: 'ankan', k: rk.k }; return S.drawn ? { t: 'auto' } : { t: 'discard', id: P.hand[P.hand.length - 1].id }; }
  if (mjKyuushuOk(S, me) && mjYaoKinds(P) < (lv >= 1 ? 11 : 10)) return { t: 'kyuushu' };
  if (lv >= 1) { const ko = mjKanOpts(S, me).find(o => o.t === 'ankan'); if (ko) { const c = mjCounts(P.hand.map(t => t.k)); c[ko.k] = 0; const shK = mjShanten(c, P.melds.length + 1); c[ko.k] = 4; const shN = Math.min(...mjEvalDiscards(S, me, false).map(r => r.sh)); if (shK <= shN) return { t: 'ankan', k: ko.k }; } }
  const ev = mjEvalDiscards(S, me, lv >= 1).filter(r => !(S.kuikae && S.kuikae.ks.includes(r.k)));
  const doras = new Set(S.dead.slice(0, S.doraN).map(t => mjDoraOf(t.k)));
  const threat = S.p.some((Q, i) => i !== me && Q.riichi);
  const minSh = Math.min(...ev.map(r => r.sh));
  const score = r => {
    let v = -r.sh * 100 + r.uke * (lv >= 1 ? 1 : 0);
    if (doras.has(r.k)) v -= lv >= 2 ? 5 : lv >= 1 ? 3 : 0;
    if (lv >= 2 && S.p[me].hand.some(t => t.red && t.k === r.k) && S.p[me].hand.filter(t => t.k === r.k).length === 1) v -= 3;
    if (r.k >= 27 && r.k !== 27 && !mjYakuhaiK(S, me, r.k)) v += 1.5; else if (mjTerm(r.k)) v += .8;
    if (threat && lv >= 1) {
      const dg = mjDanger(S, me, r.k), fold = minSh >= 2;
      v -= dg * (fold ? 60 : lv >= 2 ? (minSh === 0 ? .5 : 1.5) : 2);
    }
    return v + RNG.float() * (lv === 0 ? 3 : .2);
  };
  ev.sort((a, b) => score(b) - score(a));
  const k = ev[0].k, cand = P.hand.filter(t => t.k === k).sort((a, b) => (a.red ? 1 : 0) - (b.red ? 1 : 0))[0];
  const ro = mjRiichiOpts(S, me);
  const riichi = ro.includes(cand.id) && (lv > 0 || RNG.chance(.7));
  return { t: 'discard', id: cand.id, riichi };
}
/* 기계 신: 산(뽑을 패 순서)과 상대 손패를 다 앎 → 위험패·다음에 뽑을 패를 알려 주고, 쏘이지 않으면서 가장 빨리 나는 패를 권함 */
function mjDxm(S, me, pr) {
  if (!pr || pr.type === 'end') return null;
  const waits = {}; for (let i = 0; i < 4; i++) if (i !== me) { const P = S.p[i]; if (mjShanten(mjCounts(P.hand.map(t => t.k)), P.melds.length) === 0) waits[i] = mjWaits(mjCounts(P.hand.map(t => t.k)), P.melds.length).filter(k => mjRonScore(S, i, { k, red: false }) && !mjFuriten(S, i)); }
  const danger = new Set(Object.values(waits).flat());
  const nextDraws = []; const off = pr.type === 'turn' && pr.seat === me ? 4 : ((me - S.turn + 4) % 4 || 4);
  for (let j = 0; j < 2; j++) { const idx = S.wall.length - off - 4 * j; if (idx >= 0) nextDraws.push(S.wall[idx].k); }
  if (pr.type === 'call') {
    const a = mjAi(S, me, pr, 2); return { rec: a, danger: [...danger], next: nextDraws, waits };
  }
  if (pr.seat !== me) return null;
  const P = S.p[me];
  if (S.drawn && mjCanTsumo(S, me)) return { rec: { t: 'tsumo' }, danger: [...danger], next: nextDraws, waits };
  if (P.riichi) return { rec: { t: 'auto' }, danger: [...danger], next: nextDraws, waits };
  const ev = mjEvalDiscards(S, me, true).filter(r => !(S.kuikae && S.kuikae.ks.includes(r.k)));
  const c = mjCounts(P.hand.map(t => t.k));
  const sc = r => { let v = -r.sh * 100 + r.uke; if (danger.has(r.k)) v -= 10000; c[r.k]--; for (const nd of nextDraws.slice(0, 1)) { c[nd]++; if (mjShanten(c, P.melds.length) < r.sh) v += 40; c[nd]--; } c[r.k]++; return v; };
  ev.sort((a, b) => sc(b) - sc(a));
  const k = ev[0].k, t = P.hand.filter(x => x.k === k).sort((a, b) => (a.red ? 1 : 0) - (b.red ? 1 : 0))[0];
  return { rec: { t: 'discard', id: t.id, riichi: mjRiichiOpts(S, me).includes(t.id) }, danger: [...danger], next: nextDraws, waits };
}

/* ---------- 보기 ---------- */
function mjView(S, me) {
  const P = S.p[me], my = S.phase === 'turn' && S.turn === me;
  const ct = my ? mjCanTsumo(S, me) : null;
  return {
    n: 4, me, pts: S.pts.slice(), dealer: S.dealer, round: S.round, honba: S.honba, sticks: S.sticks, wallN: S.wall.length, turn: S.turn, phase: S.phase, over: S.over,
    dora: S.dead.slice(0, S.doraN).map(t => ({ k: t.k, red: t.red })), seatWind: [0, 1, 2, 3].map(i => mjSeatWind(S, i)),
    hand: P.hand.slice().sort(mjSort), drawnId: my && S.drawn ? S.drawn.id : null,
    p: S.p.map(Q => ({ n: Q.hand.length, melds: Q.melds.map(m => ({ t: m.t, k: m.k, open: m.open, tiles: m.tiles.map(t => ({ k: t.k, red: t.red, id: t.id })), from: m.from, called: m.called, added: m.added })), disc: Q.disc.slice(), riichi: Q.riichi })),
    canTsumo: !!ct, riichiOpts: my ? mjRiichiOpts(S, me) : [], kanOpts: my ? mjKanOpts(S, me) : [], kyuushu: my && mjKyuushuOk(S, me), kuikae: my && S.kuikae ? S.kuikae.ks : [],
    call: S.phase === 'call' && S.callQ[0] && S.callQ[0].seat === me ? S.callQ[0] : null, last: S.last ? { seat: S.last.seat, k: S.last.tile.k, red: S.last.tile.red } : null,
    waits: P.hand.length % 3 === 1 && mjShanten(mjCounts(P.hand.map(t => t.k)), P.melds.length) === 0 ? mjWaits(mjCounts(P.hand.map(t => t.k)), P.melds.length) : [],
    furiten: mjFuriten(S, me), hr: S.hr, endsGame: S.phase === 'end' && ((!S.renchan && S.round >= S.lastR) || S.pts.some(p => p < 0)), lastR: S.lastR,
  };
}

/* ---------- 패 그림 (직접 그린 SVG, 시작할 때 스타일로 한 번만 넣음) ---------- */
function mjTileSvg(k, red) {
  const R = '#d62839', Gn = '#1f8a4c', B = '#1d4fa3', K = '#1a1a1a';
  let g = '';
  const ring = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="${(r * .42).toFixed(2)}" fill="${c}"/>`;
  const stick = (x, y, h, c) => `<rect x="${x - 1.9}" y="${y - h / 2}" width="3.8" height="${h}" rx="1.9" fill="${c}"/><rect x="${x - 1.9}" y="${y - .4}" width="3.8" height=".8" fill="#fff" opacity=".8"/>`;
  if (k < 9) {
    const nums = ['一', '二', '三', '四', '伍', '六', '七', '八', '九'];
    g = `<text x="15" y="18" font-size="14" text-anchor="middle" font-family="serif" font-weight="bold" fill="${red ? R : K}">${nums[k]}</text><text x="15" y="35" font-size="14.5" text-anchor="middle" font-family="serif" font-weight="bold" fill="${R}">萬</text>`;
  } else if (k < 18) {
    const n = k - 8, P = {
      2: [[15, 11, Gn], [15, 29, B]], 3: [[8, 9, B], [15, 20, R], [22, 31, Gn]], 4: [[9, 11, B], [21, 11, Gn], [9, 29, Gn], [21, 29, B]],
      5: [[9, 10, B], [21, 10, Gn], [15, 20, R], [9, 30, Gn], [21, 30, B]], 6: [[9, 8, Gn], [21, 8, Gn], [9, 21, R], [21, 21, R], [9, 32, R], [21, 32, R]],
      7: [[7, 7, Gn], [15, 10, Gn], [23, 13, Gn], [9, 23, R], [21, 23, R], [9, 33, R], [21, 33, R]], 8: [[9, 6, B], [21, 6, B], [9, 15.5, B], [21, 15.5, B], [9, 25, B], [21, 25, B], [9, 34, B], [21, 34, B]],
      9: [[7, 9, B], [15, 9, B], [23, 9, B], [7, 20, R], [15, 20, R], [23, 20, R], [7, 31, Gn], [15, 31, Gn], [23, 31, Gn]],
    };
    if (n === 1) g = `<circle cx="15" cy="20" r="11" fill="none" stroke="${Gn}" stroke-width="2"/><circle cx="15" cy="20" r="7.5" fill="${R}"/><circle cx="15" cy="20" r="4" fill="#fff"/><circle cx="15" cy="20" r="2" fill="${B}"/>`;
    else { const r = n >= 7 ? 3.6 : n >= 5 ? 4.2 : 5; g = P[n].map(([x, y, c]) => ring(x, y, r, red && n === 5 ? R : c)).join(''); }
  } else if (k < 27) {
    const n = k - 17, P = {
      2: [[15, 12, Gn], [15, 28, Gn]], 3: [[15, 12, Gn], [9, 28, Gn], [21, 28, Gn]], 4: [[9, 12, Gn], [21, 12, Gn], [9, 28, Gn], [21, 28, Gn]],
      5: [[8, 12, Gn], [22, 12, Gn], [15, 20, R], [8, 28, Gn], [22, 28, Gn]], 6: [[8, 12, Gn], [15, 12, Gn], [22, 12, Gn], [8, 28, Gn], [15, 28, Gn], [22, 28, Gn]],
      7: [[15, 8, R], [8, 20, Gn], [15, 20, Gn], [22, 20, Gn], [8, 32, Gn], [15, 32, Gn], [22, 32, Gn]], 8: [[6, 12, Gn], [12, 12, Gn], [18, 12, Gn], [24, 12, Gn], [6, 28, Gn], [12, 28, Gn], [18, 28, Gn], [24, 28, Gn]],
      9: [[8, 9, Gn], [15, 9, R], [22, 9, Gn], [8, 20, Gn], [15, 20, R], [22, 20, Gn], [8, 31, Gn], [15, 31, R], [22, 31, Gn]],
    };
    if (n === 1) g = `<ellipse cx="15" cy="23" rx="7" ry="10" fill="${Gn}"/><path d="M10 30 L5 37 M15 32 L15 38 M20 30 L25 37" stroke="${Gn}" stroke-width="2"/><circle cx="15" cy="11" r="4.5" fill="${R}"/><path d="M19 11 l4 1.5 -4 1.5z" fill="#f0a500"/><circle cx="16.2" cy="10" r="1" fill="#fff"/><path d="M11 21 q4 -4 8 0 M11 26 q4 -4 8 0" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/>`;
    else { const h = n >= 7 ? 9.5 : 12; g = P[n].map(([x, y, c]) => stick(x, y, h, red && n === 5 ? R : c)).join(''); }
  } else if (k < 31) g = `<text x="15" y="28.5" font-size="21" text-anchor="middle" font-family="serif" font-weight="bold" fill="${K}">${'東南西北'[k - 27]}</text>`;
  else if (k === 31) g = `<rect x="7" y="8" width="16" height="24" rx="1.5" fill="none" stroke="#1d70d6" stroke-width="2"/>`;
  else g = `<text x="15" y="28.5" font-size="21" text-anchor="middle" font-family="serif" font-weight="bold" fill="${k === 32 ? Gn : R}">${k === 32 ? '發' : '中'}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 40"><rect x=".8" y=".8" width="28.4" height="38.4" rx="4" fill="#fffdf4" stroke="#cbbf9f" stroke-width="1.2"/>${g}${red ? `<circle cx="25.5" cy="4.5" r="2" fill="${R}"/>` : ''}</svg>`;
}
if (typeof document !== 'undefined' && document.head && document.createElement) {
  const st = document.createElement('style'), rule = (cls, svg) => `.mt.${cls}{background-image:url("data:image/svg+xml,${encodeURIComponent(svg)}")}`;
  const css = [];
  if (typeof MJ_IMG !== 'undefined' && MJ_IMG.k0) { // 공개 마작패 그림 (FluffyStuff riichi-mahjong-tiles, CC0)
    Object.keys(MJ_IMG).forEach(key => css.push(key === 'back' ? `.mt.bk.img{background-image:url(${MJ_IMG.back})}` : `.mt.${key}{background-image:url(${MJ_IMG[key]})}`));
    css.push('.mt{background-color:transparent;box-shadow:0 calc(var(--w) * .05) calc(var(--w) * .1) rgba(0,0,0,.35)} .mt.bk.img{background-color:transparent;box-shadow:0 calc(var(--w) * .05) calc(var(--w) * .1) rgba(0,0,0,.35)}');
    document.documentElement.classList.add('mj-img');
  } else { for (let k = 0; k < 34; k++) css.push(rule('k' + k, mjTileSvg(k, false))); [4, 13, 22].forEach(k => css.push(rule('k' + k + 'r', mjTileSvg(k, true)))); }
  // 패 아래 한글 이름표: 1만·5통·9삭·동·남·서·북·백·발·중 (설정·게임 안 '한글' 버튼으로 끄고 켬)
  const KO_COL = ['#d62839', '#1d6fb8', '#1f8a4c'], HON_COL = ['#3a3f5c', '#3a3f5c', '#3a3f5c', '#3a3f5c', '#6c757d', '#1f8a4c', '#d62839'];
  for (let k = 0; k < 34; k++) css.push(`html:not(.mj-noko) .mt.k${k}::after,html:not(.mj-noko) .mt.k${k}r::after{content:"${mjName(k)}";background:${k < 27 ? KO_COL[mjSuit(k)] : HON_COL[k - 27]}}`);
  st.textContent = css.join('\n'); document.head.appendChild(st);
}
/** 한글 이름표 켜기/끄기 (기본 켬) */
const mjKoOn = () => !(typeof Save !== 'undefined' && Save.d && Save.d.mjKo === false);
function mjKoApply() { if (typeof document !== 'undefined' && document.documentElement) document.documentElement.classList.toggle('mj-noko', !mjKoOn()); }
const MT = (t, o = {}) => {
  if (!t) return `<i class="mt bk${typeof MJ_IMG !== 'undefined' && MJ_IMG.back ? ' img' : ''} ${o.cls || ''}"></i>`;
  const cls = `mt k${t.k}${t.red ? 'r' : ''}${o.cls ? ' ' + o.cls : ''}`;
  return `<i class="${cls}"${o.keep ? ` data-keep="${o.keep}"` : ''}${o.ui ? ` data-ui="${o.ui}"` : o.act ? ` data-act='${JSON.stringify(o.act)}'` : ''} title="${mjName(t.k)}"></i>`;
};
const mjMeldHTML = (m, size) => `<span class="mj-meld ${size}">${m.t === 'kan' && !m.open ? [MT(null), MT(m.tiles[1]), MT(m.tiles[2]), MT(null)].join('') : m.tiles.map((t, i) => MT(t, { cls: m.open && (t.id === m.called || (m.t !== 'chi' && i === m.tiles.length - 1)) ? 'side' : '' })).join('')}</span>`;
const mjDiscHTML = (d, last) => d.map((x, i) => MT(x, { cls: `${x.riichi ? 'side' : ''}${x.called ? ' gone' : ''}${last && i === d.length - 1 ? ' last' : ''}` })).join('');

/* ---------- 화면: 입체 탁자 (가운데 점수판 · 네 방향 버림패 · 상대 손패 뒷면 · 아래 큰 손패) ---------- */
let MJ_GEO = null; // 마지막으로 잰 탁자 크기 (다시 그릴 때 깜빡이지 않게 HTML에 바로 넣음)
const MJ_KANJI_H = ['東', '南', '西', '北'], MJ_KANJI_K = ['동', '남', '서', '북'];
let MJ_KANJI = MJ_KANJI_H;
function mjGeo(W, H) {
  W = Math.max(240, W); H = Math.max(220, H);
  const land = W > H * 1.15;
  const hw = Math.max(16, Math.min(W * .95 / 16.6, H * (land ? .118 : .072)));
  const handH = Math.round(hw * 1.42 + 12);
  const K = .79, under = handH * .5, avail = H - under - 2;
  const B = Math.max(160, Math.min(W * .985, avail / K));
  const bottom = avail;
  return { W, H, land, hw, handH, B, dt: B / 20.4, bottom, ang: 24, persp: B * 2.6 };
}
/** 탁자 위 점(x: 0~B, s: 아래 모서리에서 떨어진 거리) → 화면 좌표 */
function mjProj(G, x, s) {
  const a = G.ang * Math.PI / 180, w = 1 + s * Math.sin(a) / G.persp;
  return { x: G.W / 2 + (x - G.B / 2) / w, y: G.bottom - s * Math.cos(a) / w };
}
function mjMeld2(m, seat) {
  if (m.t === 'kan' && !m.open) return `<span class="mjs-meld">${MT(null)}${MT(m.tiles[1])}${MT(m.tiles[2])}${MT(null)}</span>`;
  const tiles = m.tiles, rel = m.from == null || m.from < 0 ? 3 : (m.from - seat + 4) % 4;
  let ci = m.t === 'chi' ? tiles.findIndex(t => t.id === m.called) : tiles.findIndex(t => t.id === m.calledId);
  if (ci < 0) ci = m.added ? tiles.length - 2 : tiles.length - 1;
  const called = tiles[ci], add = m.added ? tiles.find(t => t.id === m.added) : null;
  const rest = tiles.filter((t, j) => j !== ci && t !== add);
  const pos = m.t === 'chi' || rel === 3 ? 0 : rel === 2 ? 1 : rest.length;
  const seq = rest.map(t => MT(t)); seq.splice(pos, 0, `<span class="mjs-sd">${MT(called, { cls: 'side' })}${add ? MT(add, { cls: 'side' }) : ''}</span>`);
  return `<span class="mjs-meld">${seq.join('')}</span>`;
}
/** 버림패: 6장씩 두 줄, 셋째 줄부터는 옆으로 길게 (울어 간 패는 빠짐) */
function mjPondHTML(d, isLast) {
  const list = d.filter(x => !x.called), rows = [list.slice(0, 6), list.slice(6, 12), list.slice(12)];
  const lastId = isLast && d.length && !d[d.length - 1].called ? d[d.length - 1].id : null;
  return rows.filter(r => r.length).map(r => `<div class="mjs-row">${r.map(x => MT(x, { cls: `${x.riichi ? 'side' : ''}${x.id === lastId ? ' last' : ''}${x.tg ? ' tg' : ''}`, keep: x.id === lastId ? 'mjl' + x.id : null })).join('')}</div>`).join('');
}
function mjRender(V, ui) {
  mjKoApply(); const ko = mjKoOn(); MJ_KANJI = ko ? MJ_KANJI_K : MJ_KANJI_H;
  const me = V.me, L = ui.local, pr = V.prompt, myTurn = pr && pr.type === 'turn' && V.turn === me, rec = V.dxm && V.dxm.rec;
  const G = MJ_GEO || mjGeo(innerWidth, innerHeight - 60), dt = G.dt, C = dt * 6.4, B = G.B;
  const px = v => v.toFixed(1) + 'px';
  const dangerS = new Set(V.dxm && V.dxm.danger || []);
  const live = V.phase !== 'end' && !V.over;
  const rel = i => (i - me + 4) % 4, ROT = [0, -90, 180, 90];
  // 가운데 점수판: 자리마다 바람 · 점수 (그 사람 쪽을 보게 돌려 놓음)
  const sides = [0, 1, 2, 3].map(i => {
    const r = rel(i), on = live && V.turn === i;
    return `<div class="mjs-ps${on ? ' on' : ''}" style="transform:translate(-50%,-50%) rotate(${ROT[r]}deg) translateY(${px(C / 2 - dt * .55)})"><span class="w${i === V.dealer ? ' oya' : ''}"${ko && ROT[r] ? ` style="transform:rotate(${-ROT[r]}deg)"` : ''}>${MJ_KANJI[V.seatWind[i] - 27]}</span><b>${V.pts[i]}</b></div>`;
  }).join('');
  const panel = `<div class="mjs-pan" style="left:${px(B / 2 - C / 2)};top:${px(B / 2 - C / 2)};width:${px(C)};height:${px(C)}">${sides}
    <div class="mjs-pc"><b>${MJ_KANJI[0]}${V.round + 1}${ko ? '국' : '局'}</b><span>남은 패 <em>${V.wallN}</em></span>${V.honba || V.sticks ? `<small>${V.honba ? `${V.honba}본장` : ''}${V.sticks ? ` · 공탁 ${V.sticks}` : ''}</small>` : ''}</div></div>`;
  // 네 방향 (탁자 가운데를 기준으로 돌림): 버림패 · 리치봉 · (상대) 손패 뒷면과 운 패
  const frames = [0, 1, 2, 3].map(i => {
    const r = rel(i), P = V.p[i];
    let h = `<div class="mjs-pond" style="left:${px(-3 * dt)};top:${px(C / 2 + dt * .5)}">${mjPondHTML(P.disc, V.last && V.last.seat === i)}</div>`;
    if (P.riichi) h += `<i class="mjs-rstick" style="top:${px(C / 2 + dt * .1)}"></i>`;
    if (r !== 0) {
      const n = P.n, drew = live && V.turn === i && n % 3 === 2;
      const backs = Array.from({ length: n }, (_, j) => `<i class="mjs-st${drew && j === n - 1 ? ' drew' : ''}"></i>`).join('');
      const xr = V.dxm && V.dxm.hands && V.dxm.hands[i];
      h += `<div class="mjs-oh${V.turn === i && live ? ' cur' : ''}" style="top:${px(B / 2 - dt * 2.05)}">${xr ? `<span class="mjs-xr">${xr.map(t => MT(t)).join('')}</span>` : `<span class="mjs-backs">${backs}</span>`}${P.melds.length ? `<span class="mjs-oms">${P.melds.map(m => mjMeld2(m, i)).join('')}</span>` : ''}</div>`;
    }
    return `<div class="mjs-f r${r}" style="transform:rotate(${ROT[r]}deg)">${h}</div>`;
  }).join('');
  const plane = `<div class="mjs-plane" style="--dt:${px(dt)};width:${px(B)};height:${px(B)};left:${px(G.W / 2 - B / 2)};top:${px(G.bottom - B)};transform:perspective(${px(G.persp)}) rotateX(${G.ang}deg)">
    <svg class="mjs-lines" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0L${50 - 3.2 * 100 / 20.4} ${50 - 3.2 * 100 / 20.4}M100 0L${50 + 3.2 * 100 / 20.4} ${50 - 3.2 * 100 / 20.4}M0 100L${50 - 3.2 * 100 / 20.4} ${50 + 3.2 * 100 / 20.4}M100 100L${50 + 3.2 * 100 / 20.4} ${50 + 3.2 * 100 / 20.4}"/><rect x="2" y="2" width="96" height="96"/></svg>
    ${frames}${panel}</div>`;
  // 사람 카드 (평면): 상대 3명 + 나
  const avSz = G.land ? Math.min(64, Math.max(40, G.H * .085)) : 34;
  const avPos = r => {
    let p;
    if (r === 2) { p = mjProj(G, B * .8, B); p = { x: p.x + 4, y: Math.max(2, p.y - avSz * .7) }; }
    else if (r === 3) { p = mjProj(G, 0, B * .5); p = { x: p.x - avSz - 14, y: p.y - avSz * .6 }; }
    else if (r === 1) { p = mjProj(G, B, B * .74); p = { x: p.x + 10, y: p.y - avSz * .6 }; }
    else { p = mjProj(G, 0, B * .1); p = p.x - avSz - 16 >= 4 ? { x: p.x - avSz - 16, y: p.y - avSz - 10 } : { x: p.x + 4, y: p.y - avSz * 1.4 }; }
    return { x: clamp(p.x, 4, G.W - avSz - 30), y: clamp(p.y, 2, G.H - G.handH - avSz - 26) };
  };
  const avs = [0, 1, 2, 3].map(i => {
    const r = rel(i), p = avPos(r), P = V.p[i], Pl = V.P[i];
    const tag = Pl.kind === 'ai' || Pl.drop ? 'AI' : Pl.kind === 'remote' ? '온라인' : '';
    const w = V.dxm && V.dxm.waits && V.dxm.waits[i] && V.dxm.waits[i].length ? `<span class="mjs-xw">${V.dxm.waits[i].map(k => MT({ k })).join('')}</span>` : '';
    return `<div class="mjs-av r${r}${live && V.turn === i ? ' cur' : ''}${P.riichi ? ' rch' : ''}" data-seat="${i}" style="left:${px(p.x)};top:${px(p.y)};--av:${px(avSz)}"><span class="pic">${img(Pl.av)}${i === V.dealer ? `<i class="oya">${ko ? '선' : '親'}</i>` : ''}</span><span class="nm">${esc(Pl.name)}${tag && i !== me ? `<small>${tag}</small>` : ''}</span>${P.riichi ? '<span class="rc">리치</span>' : ''}${w}</div>`;
  }).join('');
  // 왼쪽 위: 도라 표시패 · 본장 · 공탁
  const doraSlots = [0, 1, 2, 3, 4].map(j => V.dora[j] ? MT(V.dora[j]) : MT(null)).join('');
  const hud = `<div class="mjs-hud"><div class="mjs-dora">${doraSlots}</div><div class="mjs-sticks"><span><i class="mjs-hb"></i>× ${V.honba}</span><span><i class="mjs-rb"></i>× ${V.sticks}</span></div><div class="mjs-mode">4인 동풍전</div><button class="mjs-ko${ko ? ' on' : ''}" data-ui="ko">한글 ${ko ? '켬' : '끔'}</button></div>`;
  // 내 손패 (평면, 크게)
  const P = V.p[me], riichiMode = myTurn && L.mjRiichi && V.riichiOpts.length;
  const sel = myTurn ? L.mjSel : null;
  const handT = V.hand.filter(t => t.id !== V.drawnId).map(t => mjHandTile(V, t, sel, riichiMode, rec, dangerS)).join('');
  const drawnT = V.drawnId ? `<span class="mjs-gap"></span>${mjHandTile(V, V.hand.find(t => t.id === V.drawnId), sel, riichiMode, rec, dangerS)}` : '';
  const myMelds = P.melds.length ? `<span class="mjs-mms">${P.melds.map(m => mjMeld2(m, me)).join('')}</span>` : '';
  const hand = `<div class="mjs-hand" style="--hw:${px(G.hw)};height:${px(G.handH)}">${handT}${drawnT}${myMelds}</div>`;
  const waits = V.waits.length && (V.easy || P.riichi) && live ? `<div class="mjs-wait">대기 ${V.waits.map(k => MT({ k })).join('')}${V.furiten ? ' <em>후리텐</em>' : ''}</div>` : '';
  // 행동 버튼 (손패 오른쪽 위, 비스듬한 버튼)
  let acts = '', note = '';
  const A = (label, act, cls, o = {}) => `<button class="mjs-btn ${cls}${o.hint ? ' hint' : ''}"${act ? ` data-act='${JSON.stringify(act)}'` : ` data-ui="${o.ui}"`}><span>${label}</span></button>`;
  if (live && pr && pr.type === 'call' && V.call) {
    const c = V.call;
    if (c.chi) c.chi.forEach(o => { acts += A(`치${c.chi.length > 1 ? ` <span class="mini">${o.map(k => MT({ k })).join('')}</span>` : ''}`, { t: 'chi', with: o }, 'g', { hint: rec && rec.t === 'chi' && rec.with[0] === o[0] }); });
    if (c.pon) acts += A('퐁', { t: 'pon' }, 'g', { hint: rec && rec.t === 'pon' });
    if (c.kan) acts += A('깡', { t: 'kan' }, 'g', { hint: rec && rec.t === 'kan' });
    if (c.ron) acts += A('론', { t: 'ron' }, 'r', { hint: rec && rec.t === 'ron' });
    acts += A('스킵', { t: 'pass' }, 's', { hint: rec && rec.t === 'pass' });
    note = `${MT(V.last)} ${esc(V.P[V.last.seat].name)}의 버림패`;
  } else if (live && myTurn) {
    V.kanOpts.forEach(o => { acts += A(`깡 <span class="mini">${MT({ k: o.k })}</span>`, { t: o.t, k: o.k }, 'g', { hint: rec && (rec.t === 'ankan' || rec.t === 'kakan') && rec.k === o.k }); }); // 같은 패 4장(안깡) · 퐁 + 1장(가깡) — 리치 중에도 대기가 안 바뀌면 안깡
    if (V.kyuushu) acts += A('구종구패<small>유국</small>', { t: 'kyuushu' }, 's', { hint: rec && rec.t === 'kyuushu' });
    if (!P.riichi) {
      if (V.riichiOpts.length) acts += A(riichiMode ? '리치 취소' : '리치', null, riichiMode ? 's' : 'o', { ui: 'riichi', hint: rec && rec.riichi });
    }
    if (V.canTsumo) acts += A('쯔모', { t: 'tsumo' }, 'r', { hint: rec && rec.t === 'tsumo' });
    note = V.kyuushu ? '<b>1·9·글자패가 9종류 이상</b>! 원하면 <b>구종구패</b>로 이번 판을 무르고 다시 해요' : P.riichi && V.kanOpts.length ? '리치 중 · <b>깡</b>을 하거나 뽑은 패를 두 번 눌러 버려요' : P.riichi ? '리치 중 · 뽑은 패를 자동으로 버려요' : riichiMode ? '<b>리치</b>: 빛나는 패 중 하나를 버려요' : '버릴 패를 <b>두 번</b> 누르세요';
  } else if (live) note = waitMsg(V);
  const actBox = `<div class="mjs-side" style="bottom:${px(G.handH + 4)}">${acts ? `<div class="mjs-acts">${acts}</div>` : ''}${note ? `<div class="mjs-note">${note}</div>` : ''}${waits}</div>`;
  // 기계 신 · 한 국 결과
  let dx = '';
  if (V.dxm && live) {
    const d = V.dxm; let h = d.next && d.next.length ? `다음에 뽑을 패 ${d.next.map(k => MT({ k })).join('')}<br>` : '';
    h += rec ? (rec.t === 'tsumo' ? '<b>쯔모!</b>' : rec.t === 'discard' ? `빛나는 패를 버리세요${rec.riichi ? ' (<b>리치</b>)' : ''}` : rec.t === 'ron' ? '<b>론!</b>' : rec.t === 'pass' ? '<b>스킵</b>이 좋아요' : rec.t === 'kyuushu' ? '<b>구종구패</b>로 무르는 게 좋아요' : `<b>${{ pon: '퐁', chi: '치', kan: '깡', ankan: '깡', kakan: '깡' }[rec.t] || ''}</b>이 좋아요`) : '';
    if (d.danger && d.danger.length) h += '<br><small>빨간 테두리 = 상대가 기다리는 패</small>';
    dx = `<div class="mjs-dxm">${dxmBox(d, h)}</div>`;
  }
  let res = '';
  if (V.phase === 'end' && V.hr) res = `<div class="mjs-resw">${mjResultHTML(V)}${pr && pr.type === 'end' ? btn(V.endsGame ? '최종 결과' : '다음 국', { t: 'ok' }, 'yellow', { big: true }) : ''}</div>`;
  const table = `<div class="mjs${G.land ? ' land' : ''}" style="--dt:${px(dt)}">${plane}${avs}${hud}${hand}${actBox}${dx}${res}</div>`;
  return { table, bar: '' };
}
function mjHandTile(V, t, sel, riichiMode, rec, danger) {
  const P = V.p[V.me], myTurn = V.prompt && V.prompt.type === 'turn' && V.turn === V.me && !P.riichi;
  const ban = V.kuikae.includes(t.k) || (riichiMode && !V.riichiOpts.includes(t.id));
  const cls = `lg${sel === t.id ? ' sel' : ''}${ban && myTurn ? ' ban' : ''}${riichiMode && !ban ? ' rch' : ''}${rec && rec.t === 'discard' && rec.id === t.id ? ' rec' : ''}${danger.has(t.k) ? ' dgr' : ''}${t.id === V.drawnId ? ' drawn' : ''}`;
  return MT(t, { cls, ui: myTurn && !ban ? 'mt:' + t.id : null, keep: t.id === V.drawnId ? 'mjd' + t.id : null });
}
function mjResultHTML(V) {
  const h = V.hr; let body = '';
  if (h.kind === 'agari') {
    const r = h.res, w = h.seat;
    body = `<div class="mj-rh">${img(V.P[w].av)}<b>${esc(V.P[w].name)} ${h.tsumo ? '쯔모' : `론 ← ${esc(V.P[h.from].name)}`}</b></div>
      <div class="mj-rt">${h.hand.map(t => MT(t, { cls: 'sm' + (t.id === h.win.id ? ' last' : '') })).join('')}<span class="mj-rm">${h.melds.map(m => mjMeld2(m, w)).join('')}</span></div>
      <div class="mj-rdora">도라 표시 ${h.dora.map(k => MT({ k }, { cls: 'xs' })).join('')}${h.ura && h.ura.length ? ` · 뒷도라 표시 ${h.ura.map(k => MT({ k }, { cls: 'xs' })).join('')}` : ''}</div>
      <div class="mj-ry">${r.yaku.map(y => `<span>${MJ_YAKU_NAME[y[0]] || y[0]} <b>${r.ym ? '역만' : y[1] + '판'}</b></span>`).join('')}</div>
      <div class="mj-rs">${r.ym ? '' : `${r.han}판 ${r.fu}부 `}${r.limit ? `<b>${r.limit}</b> ` : ''}${r.pay.ron ? r.pay.ron.toLocaleString() + '점' : r.pay.all ? `${r.pay.all.toLocaleString()} 올` : `${r.pay.ko.toLocaleString()} / ${r.pay.oya.toLocaleString()}`}</div>`;
  } else if (h.abort) body = `<div class="mj-rh">${img(V.P[h.who].av)}<b>유국 · ${h.abort}</b> <small>${esc(V.P[h.who].name)}: 1·9·글자패 9종류 이상</small></div><div class="mj-rt">${h.hands[h.who].map(t => MT(t, { cls: 'sm' + (mjYao(t.k) ? ' last' : '') })).join('')}</div><p class="small">점수는 그대로, 선은 한 번 더 (본장 +1)</p>`;
  else body = `<div class="mj-rh"><b>유국</b> · 텐파이: ${h.ten.map((t, i) => t ? esc(V.P[i].name) : '').filter(Boolean).join(', ') || '없음'}</div>${h.hands.map((x, i) => x ? `<div class="mj-rt"><small>${esc(V.P[i].name)}</small>${x.map(t => MT(t, { cls: 'xs' })).join('')}</div>` : '').join('')}`;
  const d = `<div class="mj-rd">${h.deltas.map((v, i) => `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${esc(V.P[i].name)} ${v > 0 ? '+' : ''}${v.toLocaleString()}</span>`).join('')}</div>`;
  return `<div class="mj-res">${body}${d}</div>`;
}
GAMES.mahjong.noBar = true;
GAMES.mahjong.render = mjRender;
GAMES.mahjong.afterRender = function (V, ui) {
  if (!(V.prompt && V.prompt.type === 'turn')) { ui.local.mjSel = null; ui.local.mjRiichi = false; }
  const t = document.getElementById('table'); if (!t) return;
  const r = t.getBoundingClientRect(); if (!r.width || !r.height) return;
  const G = MJ_GEO;
  if (!G || Math.abs(G.W - r.width) > 1 || Math.abs(G.H - r.height) > 1) { MJ_GEO = mjGeo(r.width, r.height); ui.rerender(); }
};
GAMES.mahjong.onUi = function (n, t, ui, V) {
  const L = ui.local;
  if (n === 'riichi') { L.mjRiichi = !L.mjRiichi; L.mjSel = null; Sound.play('click'); ui.rerender(); return; }
  if (n === 'ko') { Save.d.mjKo = !mjKoOn(); Save.save(); Sound.play('click'); UI.toast(Save.d.mjKo ? '패 아래 한글 이름을 보여 줘요' : '한글 이름을 껐어요 (한자 그대로)'); ui.rerender(); return; }
  if (n.startsWith('mt:')) {
    const id = n.slice(3);
    if (L.mjSel === id) { L.mjSel = null; Sound.play('card'); const r = !!L.mjRiichi; L.mjRiichi = false; ui.send({ t: 'discard', id, riichi: r }); return; }
    L.mjSel = id; Sound.play('click'); ui.rerender();
  }
};
if (typeof window !== 'undefined' && window.addEventListener) { let bdRz = 0; window.addEventListener('resize', () => { clearTimeout(bdRz); bdRz = setTimeout(() => { if (document.querySelector('#table .mb-board') && CUR && CUR.alive && CUR.ui) CUR.ui.rerender(); }, 120); }); } // 화면을 돌리면 판을 다시 맞춤 (내 선택을 기다리는 중에도)
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', () => { if (document.querySelector('#table .mjs') && CUR && CUR.ui) { MJ_GEO = null; CUR.ui.rerender(); } });
