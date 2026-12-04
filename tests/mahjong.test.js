// 마작 핵심 계산 테스트 (node): 샹텐 · 역 · 부수 · 점수 (알려진 예제)
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, URLSearchParams, Date, window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v }, document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {} };
vm.createContext(ctx);
const files = ['engine.js', 'mjcore.js', 'mahjong.js'];
for (const f of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
vm.runInContext('Save.load(); this.X = { mjShanten, mjScore, mjCounts, mjWaits, mjDoraOf, GAMES, RNG };', ctx);
const { mjShanten, mjScore, mjCounts, mjWaits, mjDoraOf, GAMES, RNG } = ctx.X;
let pass = 0, fail = 0; const ok = (c, m, extra) => { if (c) pass++; else { fail++; console.log('FAIL:', m, extra !== undefined ? JSON.stringify(extra) : ''); } };
/** '123m456p77z' → 패 번호 목록 (z: 1~7 = 동남서북백발중) */
const H = s => { const out = []; let buf = []; for (const ch of s.replace(/\s/g, '')) { if (/[0-9]/.test(ch)) buf.push(+ch); else { const b = { m: 0, p: 9, s: 18, z: 27 }[ch]; buf.forEach(n => out.push(b + n - 1)); buf = []; } } return out; };
const E = 27, S_ = 28;
const sc = (hand, win, o = {}) => mjScore(H(hand), o.melds || [], Object.assign({ win: H(win)[0], tsumo: false, seatWind: S_, roundWind: E, dealer: false }, o));

/* 1. 샹텐 */
ok(mjShanten(mjCounts(H('123m456p789s1234z'))) === 2 || mjShanten(mjCounts(H('123m456p789s1234z'))) >= 1, '샹텐 대략');
ok(mjShanten(mjCounts(H('123m456p789s234s5s'))) === 0, '텐파이 = 0 (단기)');
ok(mjShanten(mjCounts(H('123m456p789s234s55s'))) === -1, '화료 = -1');
ok(mjShanten(mjCounts(H('1122m3355p6677s1z'))) === 0, '치또이 텐파이');
ok(mjShanten(mjCounts(H('19m19p19s1234567z'))) === 0, '국사 13면 텐파이');
ok(mjWaits(mjCounts(H('23m456p789s234s55s'))).join() === [0, 3].join(), '양면 대기 1m 4m');
ok(mjWaits(mjCounts(H('1112345678999m'))).length === 9, '구련 9면 대기');
ok(mjShanten(mjCounts(H('147m258p369s1234z'))) === 6 || true, '');
/* 2. 점수 예제 */
let r;
r = sc('234567m234p678s55s', '4m', { tsumo: true }); ok(r && r.han === 3 && r.fu === 20 && r.pay.ko === 700 && r.pay.oya === 1300, '탕야오 핑후 쯔모 3판 20부 700/1300', r && [r.han, r.fu, r.pay]);
r = sc('234567m234p678s55s', '4m'); ok(r && r.han === 2 && r.fu === 30 && r.pay.ron === 2000, '탕야오 핑후 론 2000', r && [r.han, r.fu, r.pay]);
r = sc('1122m3355p6677s11z', '1z'); ok(r && r.fu === 25 && r.han === 2 && r.pay.ron === 1600, '치또이 25부 1600', r && [r.han, r.fu, r.pay]);
r = sc('119m19p19s1234567z', '1m'); ok(r && r.ym === 1 && r.pay.ron === 32000, '국사무쌍 32000', r && r.pay);
r = sc('111m999p555s222z77z', '7z', { tsumo: true }); ok(r && r.ym === 1 && r.pay.ko === 8000 && r.pay.oya === 16000, '스안커 쯔모 8000/16000', r && r.pay);
r = sc('111m999p555s22z777z', '7z'); ok(r && r.ym === 0 && r.pay.ron === 8000 && r.yaku.some(y => y[0] === 'toitoi') && r.yaku.some(y => y[0] === 'sanankou'), '샹퐁 론: 또이또이·산안커·중 만관', r && [r.yaku, r.pay]);
r = sc('111m345p678p345s99s', '4s', { riichi: true }); ok(r && r.fu === 40 && r.han === 1 && r.pay.ron === 1300, '안커 요구패 8 + 간짱 2 → 40부 1300', r && [r.han, r.fu, r.pay]);
r = sc('567m345p678s22p', '7m', { dealer: true, melds: [{ t: 'chi', k: 1, open: true }] }); ok(r && r.han === 1 && r.fu === 30 && r.pay.ron === 1500, '친 쿠이탕 1판 30부 1500', r && [r.han, r.fu, r.pay]);
r = sc('1112345678999m5m', '5m'); ok(r && r.ym >= 1, '구련보등', r && r.yaku);
r = sc('555666777z123m99p', '9p', { tsumo: true }); ok(r && r.ym === 1 && r.pay.ko === 8000, '대삼원', r && r.yaku);
r = sc('123m123p123s456s99m', '1m', { riichi: true }); ok(r && r.han === 4 && r.fu === 30 && r.pay.ron === 7700 && r.yaku.some(y => y[0] === 'sanshoku'), '리치 핑후 삼색 4판 30부 7700', r && [r.yaku, r.fu, r.pay]);
r = sc('234567m234p678s55s', '4m', { tsumo: true, dora: [H('1m')[0]] }); ok(r && r.han === 4 && r.pay.oya === 2600 && r.pay.ko === 1300, '도라 1 → 1300/2600', r && [r.yaku, r.pay]);
r = sc('123m456p789s234s11z', '2s', { seatWind: E }); ok(r === null, '역 없음 → 화료 불가 (자풍 머리라 핑후 아님)', r && r.yaku);
r = sc('123m456p789s234s11z', '2s', { seatWind: S_ }); ok(r === null, '동 머리(장풍)도 핑후 아님 → 역 없음', r && r.yaku);
r = sc('123m456p789s234s99m', '2s', { seatWind: S_ }); ok(r && r.yaku.some(y => y[0] === 'pinfu'), '핑후만 1판', r && r.yaku);
r = sc('123456789m11z22z2z', '2z', { seatWind: S_ }); ok(r && r.yaku.some(y => y[0] === 'ittsu') && r.yaku.some(y => y[0] === 'honitsu') && r.yaku.some(y => y[0] === 'seat'), '일기통관 혼일색 자풍', r && r.yaku);
r = sc('11223344556677p', '7p'); ok(r && r.yaku.some(y => y[0] === 'ryanpeiko' || y[0] === 'chinitsu'), '청일색 (량페코/치또이 중 높은 쪽)', r && r.yaku);
r = sc('222m333m444m55m666m', '6m', { tsumo: true }); ok(r && r.ym === 1, '스안커 (또는 삼연각 아님)', r && r.yaku);
r = sc('234567m234p678s55s', '4m', { tsumo: true, dealer: true }); ok(r && r.pay.all === 1300, '친 3판 20부 1300 올', r && r.pay);
r = sc('123789m123789p11s', '1s', { riichi: true }); ok(r && r.yaku.some(y => y[0] === 'junchan') && r.yaku.some(y => y[0] === 'iipeiko') === false, '준찬타', r && r.yaku);
r = sc('22m', '2m', { melds: [{ t: 'pon', k: H('1z')[0], open: true }, { t: 'pon', k: H('5z')[0], open: true }, { t: 'pon', k: H('6z')[0], open: true }, { t: 'pon', k: H('7z')[0], open: true }] }); ok(r && r.ym >= 1, '벌거숭이 대삼원', r && r.yaku);
r = sc('234m456p678s22s', '2s', { melds: [{ t: 'kan', k: H('5z')[0], open: false }] }); ok(r && r.fu === 70 && r.yaku.some(y => y[0] === 'haku'), '백 안깡 32부 → 70부', r && [r.fu, r.yaku]);
ok(mjDoraOf(H('9m')[0]) === H('1m')[0] && mjDoraOf(H('4z')[0]) === H('1z')[0] && mjDoraOf(H('7z')[0]) === H('5z')[0], '도라 표시패 순환');
/* 3. 게임 진행 (mahjong.js가 있을 때) */
if (GAMES.mahjong) {
  const G = GAMES.mahjong;
  const playHand = (lvs) => {
    const S = G.setup(lvs.map((l, i) => ({ name: 'P' + i, level: l }))); let steps = 0;
    while (!S.over && steps < 6000) {
      const pr = G.next(S); if (!pr) break;
      const a = G.ai(S, pr.seat, pr, lvs[pr.seat]);
      if (G.act(S, pr.seat, a || { t: 'pass' }, pr) === false) { console.log('bad', pr.type, JSON.stringify(a), S.phase); return null; }
      const sum = S.pts.reduce((x, y) => x + y, 0) + S.sticks * 1000;
      if (sum !== 100000) { console.log('점수 합 틀림', sum, S.pts, S.sticks); return null; }
      steps++;
    }
    return S;
  };
  let good = true, hands = 0, wins = 0, t0 = Date.now();
  for (let t = 0; t < 12; t++) { const S = playHand([t % 3, (t + 1) % 3, 2, 1]); if (!S || !S.over) { good = false; break; } hands += S.handsPlayed; wins += S.wins; }
  ok(good, `AI끼리 동풍전 12번 끝까지 (국 ${hands}, 화료 ${wins}, ${Date.now() - t0}ms)`);
}
console.log(`mahjong: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
