'use strict';
/* =========================================================
   화면: 타이틀 · 홈 · 일반 플레이 · 스토리 · 함께하기 · 규칙서 · 설정
   ========================================================= */
const APP_VER = '1.5.0';
const DIFF_KO = ['쉬움', '보통', '어려움'];
const App = { back: null };
let DLG = null;
const setBack = fn => { App.back = fn; };
const coinPill = () => `<div class="coin">${img('1fa99')}<b>${fmt(Save.d.coins)}</b></div>`;
const BACK_ICON = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function head(title, { back = null, right = '' } = {}) {
  setBack(back);
  return `<header class="topbar">${back ? `<button class="ibtn" id="h-back" aria-label="뒤로">${BACK_ICON}</button>` : '<span class="ibtn ghost"></span>'}<div class="ttl">${title}</div><div class="right">${right}</div></header>`;
}
function mount(html) { if (CUR) { CUR.kill && CUR.kill(); CUR = null; } $('#app').innerHTML = html; const b = $('#h-back'); if (b) b.onclick = () => { Sound.play('click'); App.back && App.back(); }; $('#app').scrollTop = 0; }
function seg(name, opts, val) { return `<div class="seg" data-seg="${name}">${opts.map((o, i) => `<button class="${i === val ? 'on' : ''}" data-v="${i}">${o}</button>`).join('')}</div>`; }
function bindSeg(root, fn) { $$('.seg', root).forEach(s => s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', s).forEach(x => x.classList.remove('on')); b.classList.add('on'); Sound.play('click'); fn && fn(s.dataset.seg, +b.dataset.v); })); }
function copyText(t, msg) {
  const done = () => UI.toast(msg);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => fallback());
  else fallback();
  function fallback() { const a = el('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { UI.toast('복사하지 못했어요. 길게 눌러 복사해 주세요'); } a.remove(); }
}

window.onAndroidBack = function () {
  if (DLG) { DLG.next(); return; }
  const md = UI._modal;
  if (md) {
    if (md.back !== undefined) { md.done(md.back); return; } // 창마다 정한 뒤로가기 (결과 창 = 목록, 점수 기록 = 닫기, 가리개 = 나가기)
    if (md.dismiss !== null) { md.done(md.dismiss); return; }
    if (CUR && App.back) { App.back(); return; } // 닫을 수 없는 창이 떠 있는 게임 중: 그 위에 나가기 확인
    return;
  }
  if (App.back) { App.back(); return; }
  UI.modal({ icon: '1f44b', title: '게임을 종료할까요?', buttons: [{ label: '계속하기', v: false, cls: 'white' }, { label: '종료', v: true, cls: 'pink' }], dismiss: false })
    .then(v => { if (v && window.Android && Android.exit) Android.exit(); });
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') window.onAndroidBack(); });

/* ---------- 타이틀 / 홈 ---------- */
function scrTitle() {
  setBack(null);
  $('#app').innerHTML = `<div class="screen title">
    <div class="logo-cards">${[...new Set(GAME_LIST.map(g => g.icon))].map((c, i) => `<span style="--i:${i}">${img(c)}</span>`).join('')}</div>
    <h1 class="logo">게임 <b>파티!</b></h1>
    <p class="sub">AI와 친구와 함께하는 주사위·화투·보드 게임</p>
    <button class="btn yellow big pulse" id="go">시작하기</button>
    <p class="foot">${GAME_LIST.length}가지 게임 · 혼자서도, 한 기기로도, 온라인으로도</p>
    ${IS_IOS && !IS_STANDALONE && location.protocol === 'https:' ? '<p class="a2hs">Safari <b>···</b> → <b>공유</b> → <b>홈 화면에 추가</b>하면 앱처럼 쓸 수 있어요</p>' : ''}</div>`;
  $('#go').onclick = () => { Sound.init(); Sound.play('pop'); scrHome(); };
}
function scrHome() {
  const nReady = GAME_LIST.filter(g => gameReady(g.id)).length;
  mount(`<div class="screen home">${head('', { right: coinPill() })}
    <div class="home-hero"><div class="prof" id="prof">${img(Save.d.av, 'pav')}<div><b>${esc(Save.d.name)}</b><small>난이도 ${DIFF_KO[Save.d.diff]}${dxmOn() ? ' · <span class="dxm-tag">기계 신</span>' : ''}</small></div></div><h1 class="logo sm">게임 <b>파티!</b></h1></div>
    <div class="menu">
      <button class="mbtn blue" data-go="free">${img('1f3b2')}<div><b>일반 플레이</b><small>AI 대전 · ${nReady}가지 게임</small></div></button>
      <button class="mbtn pink" data-go="story">${img('1f4d6')}<div><b>스토리 모드</b><small>25개 이야기 × 5가지 전개 · 7장 격파</small></div></button>
      <button class="mbtn purple" data-go="together">${img('1f91d')}<div><b>함께하기</b><small>한 기기로 같이 · 온라인 방</small></div></button>
      <div class="menu-row">
        <button class="mbtn green sm" data-go="rules">${img('1f4dc')}<div><b>규칙 설명서</b></div></button>
        <button class="mbtn orange sm" data-go="settings">${img('2699-fe0f')}<div><b>설정</b></div></button>
      </div>
    </div></div>`);
  setBack(null);
  $$('[data-go]').forEach(b => b.onclick = () => { Sound.play('click'); ({ free: scrFree, story: scrStory, together: scrTogether, rules: () => scrRules(), settings: scrSettings })[b.dataset.go](); });
  $('#prof').onclick = scrSettings;
}
function comingModal(id) {
  const g = gameMeta(id);
  return UI.modal({ icon: g.icon, title: g.name, html: `<p>${COMING[id] || ''}</p><p class="m-note">지금 만들고 있어요. 다 만들면 잠금 없이 바로 할 수 있어요.</p>`, buttons: [{ label: '확인', v: true, cls: 'yellow' }], dismiss: true });
}

/* ---------- 게임 화면 공통 ---------- */
function tableShell(gid, title, onBack, right = '') {
  $('#app').innerHTML = `<div class="screen game g-${gid}${GAMES[gid].noBar ? ' nobar' : ''}">${head(esc(title), { back: onBack, right: right + `<button class="ibtn help" id="h-help" aria-label="규칙">?</button>` })}<div id="table" class="table"></div><div id="bar" class="bar"></div></div>`;
  $('#h-back').onclick = () => { Sound.play('click'); App.back && App.back(); };
  $('#h-help').onclick = () => { Sound.play('click'); rulesModal(gid); };
}
async function runMatch(gid, players, opts, { title, onBack, right = '' } = {}) {
  if (CUR && CUR.kill) CUR.kill();
  const m = new Match(gid, players, opts); CUR = m;
  if (opts.dxm) right = `<span class="pill dxm-pill" title="데우스 엑스 마키나">${img('1f52e', 'ic')}</span>` + right;
  tableShell(gid, title || GAMES[gid].name, () => (onBack ? onBack(m) : leaveConfirm(m)), right);
  try { return await m.run(); }
  catch (e) { if (e === ABORT) return null; console.error(e); UI.toast('오류가 났어요: ' + e.message); return null; }
  finally { if (CUR === m) CUR = null; BGM.stop(); }
}
async function leaveConfirm(m, msg = '지금 나가면 이번 판은 무효예요.') {
  if (leaveConfirm.open) return; leaveConfirm.open = true;
  let v; try { v = await UI.modal({ icon: '1f6aa', title: '게임에서 나갈까요?', html: `<p>${msg}</p>`, buttons: [{ label: '계속하기', v: false, cls: 'white' }, { label: '나가기', v: true, cls: 'pink' }], dismiss: false, over: true }); } finally { leaveConfirm.open = false; }
  if (!v) return;
  m.kill(); UI.closeAll();
  setTimeout(() => { if (CUR === m) { CUR = null; scrHome(); } }, 1500); // 안전망: 그래도 화면이 안 바뀌면 홈으로
}
function rulesModal(gid) {
  const G = GAMES[gid];
  UI.modal({ icon: G.icon, title: `${G.name} 규칙`, html: rulesHTML(gid), cls: 'rules-m', dismiss: true, buttons: [{ label: '닫기', v: true, cls: 'yellow' }] });
}
const rulesHTML = gid => (RULES[gid] || []).map(([t, h]) => `<section class="rb"><h3>${t}</h3>${h}</section>`).join('');

/* ---------- 일반 플레이 ---------- */
function scrFree() {
  mount(`<div class="screen list">${head('일반 플레이', { back: scrHome, right: coinPill() })}
    <div class="grid">${GAME_LIST.map(g => { const ready = gameReady(g.id), st = Save.d.stats[g.id] || { w: 0, l: 0 }; return `<button class="gtile ${g.color}${ready ? '' : ' soon'}" data-g="${g.id}"><span class="gt-ic">${img(g.icon)}</span><b>${g.name}</b><small>${g.tag}</small><i class="gt-st">${ready ? `${st.w}승 ${st.l}패` : '제작 중'}</i></button>`; }).join('')}</div>
    ${Save.d.coins < 50 ? `<button class="btn yellow refill row" id="refill">${img('1f381', 'ic')} 응원 코인 받기 (+500)</button>` : ''}</div>`);
  $$('.gtile').forEach(b => b.onclick = () => { Sound.play('click'); gameReady(b.dataset.g) ? freeSetup(b.dataset.g) : comingModal(b.dataset.g); });
  const r = $('#refill'); if (r) r.onclick = () => { Save.addCoins(500); Sound.play('coin'); UI.toast('코인 500개를 받았어요!'); scrFree(); };
}
function pickRoster(n) { return RNG.shuffle(ROSTER.slice()).slice(0, n); }
async function freeSetup(gid) {
  const G = GAMES[gid], pp = !!G.perPoint;
  const nOpts = []; for (let k = Math.max(1, G.minP - 1); k <= G.maxP - 1; k++) nOpts.push(k);
  const stakes = pp ? [5, 10, 20, 50] : [50, 100, 200, 500];
  const n0 = Math.max(0, nOpts.indexOf((G.defN || 0) - 1)), cfg = { lv: Save.d.diff, n: nOpts[n0], stake: stakes[1] };
  const html = `<p class="m-desc">${G.goal} · ${G.tag}</p>
    <div class="field"><label>AI 난이도</label>${seg('lv', DIFF_KO, cfg.lv)}</div>
    ${nOpts.length > 1 ? `<div class="field"><label>AI 상대 수</label>${seg('n', nOpts.map(x => x + '명'), n0)}</div>` : `<p class="m-note">${G.team ? 'AI 짝꿍 1명과 한 팀 · 상대 팀 AI 2명' : `AI ${nOpts[0]}명과 함께해요`}</p>`}
    ${gid === 'board' || gid === 'boardteam' ? `<div class="field"><label>게임 방식 <small>(공식 규칙)</small></label>${seg('bdm', ['기본: 끝까지', '짧은 게임', '시간 제한 45분'], 0)}</div>` : ''}
    ${gid === 'board2' || gid === 'board2team' ? `<div class="field"><label>게임 방식</label>${seg('bdm', ['기본: 끝까지', '단축(+100만)', '시간 제한 45분'], 0)}</div><div class="field"><label>건물 짓는 때 <small>(한 바퀴 돈 뒤)</small></label>${seg('b2b', ['내 차례 시작에 (설명서)', '내 땅에 섰을 때'], 0)}</div><div class="field"><label>은행에 팔 때</label>${seg('b2s', ['제값', '반값'], 0)}</div>` : ''}
    ${gid === 'ludo' ? `<div class="field"><label>말 수</label>${seg('ldq', ['4개 (정식)', '2개 (빠른 게임)'], 0)}</div>` : ''}
    ${gid === 'diamond' ? `<div class="field"><label>구슬 수</label>${seg('dmb', ['10개 (정식)', '6개 (빠른 게임)'], 0)}</div>` : ''}
    ${gid === 'domino' ? `<div class="field"><label>목표 점수</label>${seg('dog', ['61점 (정식)', '35점 (빠른 게임)'], 0)}</div>` : ''}
    ${gid === 'alkkagi' ? `<div class="field"><label>판</label>${seg('akm', ['나무 판', '기둥 판', '얼음 판'], 0)}</div><div class="field"><label>알 수</label>${seg('akc', ['5개', '7개'], 0)}</div>` : ''}
    ${gid === 'liar' ? `<div class="field"><label>주사위 수</label>${seg('lrd', ['5개 (정식)', '3개 (빠른 게임)'], 0)}</div>` : ''}
    ${gid === 'isle' ? `<div class="field"><label>목표 점수</label>${seg('isg', ['10점 (정식)', '8점 (빠른 게임)'], 0)}</div>` : ''}
    ${gid === 'mole' ? `<div class="field"><label>판 수</label>${seg('mlr', ['3판 (정식)', '1판만'], 0)}</div>` : ''}
    ${gid === 'mystery' ? `<div class="field"><label>사건 <small>(★ = 내 최고 기록)</small></label><div class="my-pick">${[['rand', '무작위 (안 푼 사건 먼저)', '1f3b2'], ...MY_CASES.map((c, i) => [c.id, `${i + 1}. ${c.title}`, c.icon])].map(([id, t, ic]) => { const st = (Save.d.mystery || {})[id] || 0; return `<button class="${id === (cfg.myCase || 'rand') ? 'on' : ''}" data-myc="${id}">${img(ic)}<span>${esc(t)}</span>${id === 'rand' ? '' : `<i>${st ? '★'.repeat(st) : '새 사건'}</i>`}</button>`; }).join('')}</div></div>` : ''}
    <div class="field"><label>${pp ? '점당 코인' : '판돈'} <small>(${G.payout})</small></label>${seg('stake', stakes.map(fmt), 1)}</div>`;
  const v = await UI.modal({
    icon: G.icon, title: G.name, html, dismiss: false, cls: 'setup',
    buttons: [{ label: '규칙', v: 'rules', cls: 'white' }, { label: '취소', v: false, cls: 'gray' }, { label: '시작!', v: true, cls: 'yellow' }],
    onOpen: w => { $$('[data-myc]', w).forEach(b => b.onclick = () => { Sound.play('click'); cfg.myCase = b.dataset.myc; $$('[data-myc]', w).forEach(x => x.classList.toggle('on', x === b)); }); bindSeg(w, (k, i) => { if (k === 'lv') cfg.lv = i; if (k === 'n') cfg.n = nOpts[i]; if (k === 'stake') cfg.stake = stakes[i]; if (k === 'bdm') cfg.bdMode = ['full', 'short', 'time'][i]; if (k === 'b2b') cfg.b2Build = ['turn', 'land'][i]; if (k === 'b2s') cfg.b2Sell = ['full', 'half'][i]; if (k === 'dmb') cfg.dmBig = i === 0; if (k === 'ldq') cfg.ldQuick = i === 1; if (k === 'dog') cfg.doGoal = i === 0 ? 61 : 35; if (k === 'akm') cfg.akMap = ['wood', 'post', 'ice'][i]; if (k === 'akc') cfg.akCnt = i ? 7 : 5; if (k === 'lrd') cfg.lrDice = i ? 3 : 5; if (k === 'isg') cfg.isGoal = i ? 8 : 10; if (k === 'mlr') cfg.mlR = i ? 1 : 3; }); },
  });
  if (v === 'rules') { await UI.modal({ icon: G.icon, title: `${G.name} 규칙`, html: rulesHTML(gid), cls: 'rules-m', buttons: [{ label: '확인', v: true, cls: 'yellow' }] }); return freeSetup(gid); }
  if (!v) return;
  if (Save.d.coins < (pp ? cfg.stake * 10 : cfg.stake)) { UI.toast('코인이 부족해요'); return; }
  playFree(gid, cfg);
}
async function playFree(gid, cfg) {
  const G = GAMES[gid], pp = !!G.perPoint, me = { name: Save.d.name, av: Save.d.av, kind: 'local' };
  const opps = pickRoster(cfg.n).map(r => ({ name: r[1], av: r[0], kind: 'ai', pers: r[2], level: cfg.lv }));
  const players = [me, ...opps];
  const opts = { solo: true, mode: 'free', easy: cfg.lv === 0, dxm: dxmOn(), carry: cfg.carry || 1, sun: cfg.sun, bdMode: cfg.bdMode || 'full', bdMin: 45, b2Build: cfg.b2Build || 'turn', b2Sell: cfg.b2Sell || 'full', dmBig: cfg.dmBig !== false, doGoal: cfg.doGoal || 61, ldQuick: !!cfg.ldQuick, myCase: cfg.myCase || 'rand', akMap: cfg.akMap || 'wood', akCnt: cfg.akCnt || 5, lrDice: cfg.lrDice || 5, isGoal: cfg.isGoal || 10, mlR: cfg.mlR || 3 };
  if (!pp) Save.addCoins(-cfg.stake);
  const res = await runMatch(gid, players, opts, { onBack: m => leaveConfirm(m, pp ? '나가면 이번 판은 무효예요.' : '나가면 판돈은 돌려받지 못해요.') });
  if (!res) return scrFree();
  const place = res.places.indexOf(0) + 1, n = players.length;
  let net, title;
  if (pp) {
    net = Math.max(-Save.d.coins, Math.round(res.pts[0] * cfg.stake)); Save.addCoins(net);
    cfg.carry = res.nagari ? (cfg.carry || 1) * 2 : 1; cfg.sun = res.nagari ? cfg.sun : res.winner;
    title = res.nagari ? '나가리!' : res.winner === 0 ? '승리!' : res.sat && res.sat[0] ? '광 팔고 구경' : '패배…';
  } else {
    const team = res.winTeam != null, won = team ? res.winTeam === 0 : place === 1; // 팀전: 나는 0번 자리 = 청팀
    const top = topTie(res), tied = !team && top.length > 1 && top.includes(0), mult = tied ? n / top.length : won ? (team ? 2 : n) : 0; // 공동 우승이면 판돈을 나눔
    const pay = Math.round(cfg.stake * mult); net = pay - cfg.stake; Save.addCoins(pay);
    title = res.coop ? (won ? '사건 해결!' : '미해결…') : team ? (won ? '우리 팀 승리!' : '우리 팀 패배…') : tied ? (top.length === n ? '무승부' : '공동 우승!') : won ? (n === 2 ? '승리!' : '우승!') : n === 2 ? '패배…' : `${place}등…`;
  }
  if (net !== 0) Save.stat(gid, net > 0);
  if (net > 0) { Sound.play('win'); UI.confetti(); } else if (net < 0) Sound.play('lose');
  const v = await UI.modal({
    icon: net > 0 ? '1f3c6' : net >= 0 ? '1f642' : '1f62d', title, cls: 'result', sticky: true, back: false,
    html: `${(pp || res.winTeam != null) && res.note ? `<p class="res-note">${res.note}</p>` : ''}${placesList(res, players, 0)}<p class="big-num ${net >= 0 ? 'good' : 'bad'}">${net >= 0 ? '+' : ''}${fmt(net)}</p><p>보유 코인 ${fmt(Save.d.coins)}${pp && cfg.carry > 1 ? ` · 다음 판 ×${cfg.carry}` : ''}</p>`,
    buttons: [{ label: '목록', v: false, cls: 'white' }, { label: '한 판 더!', v: true, cls: 'yellow' }],
  });
  const need = pp ? cfg.stake * 10 : cfg.stake;
  if (v && Save.d.coins >= need) return playFree(gid, cfg);
  if (v) UI.toast('코인이 부족해요');
  scrFree();
}
/** 공동 1등인 자리들 (비기지 않았으면 1등 한 명) */
function topTie(res) { return res.draw && res.scores ? res.places.filter(s => res.scores[s] === res.scores[res.places[0]]) : res.places ? [res.places[0]] : []; }
function placesList(res, players, me = -1) {
  if (res.coop) return ''; // 협동: 순위 없음 (결과 문구만)
  if (!res.places || players.length < 2) return res.note ? `<p class="res-note">${res.note}</p>` : '';
  return `<ol class="places${res.places.length >= 4 ? ' many' : ''}">${res.places.map((s, k) => `<li class="${s === me ? 'me' : ''}"><i>${k < topTie(res).length ? 1 : k + 1}</i>${img(players[s].av)}<span>${esc(players[s].name)}</span>${res.fmt ? `<b>${res.fmt[s]}</b>` : res.scores ? `<b>${res.scores[s]}점</b>` : ''}</li>`).join('')}</ol>`;
}

/* 스토리 모드는 story.js */

/* ---------- 함께하기 ---------- */
function scrTogether() {
  mount(`<div class="screen together">${head('함께하기', { back: scrHome })}
    <div class="menu">
      <button class="mbtn green" id="hot">${img('1f4f1')}<div><b>한 기기로 같이 하기</b><small>폰 하나를 돌려 가며 · 인터넷 필요 없음</small></div></button>
      <button class="mbtn blue" id="host">${img('1f3e0')}<div><b>온라인 방 만들기</b><small>방 코드를 친구에게 보내요</small></div></button>
      <button class="mbtn pink" id="join">${img('1f6aa')}<div><b>온라인 방 참가</b><small>친구에게 받은 5자리 코드</small></div></button>
    </div>
    <div class="note">${img('1f4a1', 'ic')} 함께하기에서는 기계 신 힌트가 나오지 않아요. 온라인 방은 무료 공개 중계 서버를 거쳐 방 코드로 연결돼요. 방장 폰이 게임을 돌리고, 잠깐 끊겨도 다시 이어져요.</div></div>`);
  $('#hot').onclick = hotSetup;
  $('#host').onclick = () => { Sound.play('click'); onlineHost(); };
  $('#join').onclick = () => { Sound.play('click'); onlineJoin(); };
}
async function hotSetup() {
  const ready = GAME_LIST.filter(g => gameReady(g.id));
  const cfg = { g: ready[0].id, h: 2, ai: 0 };
  const draw = w => {
    const G = GAMES[cfg.g], maxH = G.maxP;
    cfg.h = clamp(cfg.h, 2, maxH); cfg.ai = clamp(cfg.ai, Math.max(0, G.minP - cfg.h), G.maxP - cfg.h);
    $('.hs-body', w).innerHTML = `<div class="field"><label>게임</label><div class="gpick">${GAME_LIST.map(g => `<button class="${g.id === cfg.g ? 'on' : ''}" data-g="${g.id}" ${gameReady(g.id) ? '' : 'disabled'}>${img(g.icon)}<span>${g.name}</span></button>`).join('')}</div></div>
      <div class="field"><label>사람 수</label><div class="stepper"><button data-s="h-">−</button><b>${cfg.h}명</b><button data-s="h+">+</button></div></div>
      <p class="m-note">${G.name}: ${G.minP === G.maxP ? G.minP + '명' : G.minP + '~' + G.maxP + '명'}${G.team ? '<br>1·3번째 = 청팀 · 2·4번째 = 홍팀 (AI는 사람 뒤에 앉아요)' : ''}</p>
      ${G.maxP > 2 && G.maxP > cfg.h ? `<div class="field"><label>AI 추가</label><div class="stepper"><button data-s="a-">−</button><b>${cfg.ai}명</b><button data-s="a+">+</button></div></div>` : ''}
      <div class="field"><label>이름</label>${Array.from({ length: cfg.h }, (_, i) => `<input class="name-in" maxlength="8" data-i="${i}" value="${esc(cfg.names?.[i] ?? (i === 0 ? Save.d.name : '플레이어' + (i + 1)))}">`).join('')}</div>`;
  };
  const v = await UI.modal({
    icon: '1f4f1', title: '한 기기로 같이 하기', html: '<div class="hs-body"></div><p class="m-note">손패를 숨겨야 하는 게임은 차례마다 가림막이 나와요.</p>', dismiss: false, cls: 'setup',
    buttons: [{ label: '취소', v: false, cls: 'gray' }, { label: '시작!', v: w => { cfg.names = $$('.name-in', w).map(x => x.value.trim() || '플레이어'); return true; }, cls: 'yellow' }],
    onOpen: w => {
      draw(w);
      w.addEventListener('click', e => {
        const g = e.target.closest('[data-g]'), s = e.target.closest('[data-s]'); if (!g && !s) return;
        cfg.names = $$('.name-in', w).map(x => x.value);
        if (g && !g.disabled) { cfg.g = g.dataset.g; const d = GAMES[cfg.g].defN; if (d) cfg.ai = Math.max(0, d - cfg.h); }
        if (s) { const k = s.dataset.s; if (k === 'h-') cfg.h--; if (k === 'h+') cfg.h++; if (k === 'a-') cfg.ai--; if (k === 'a+') cfg.ai++; }
        Sound.play('click'); draw(w);
      });
    },
  });
  if (!v) return;
  const avs = RNG.shuffle(AVATARS.filter(a => a !== Save.d.av));
  const players = cfg.names.slice(0, cfg.h).map((n, i) => ({ name: n.slice(0, 8), av: i === 0 ? Save.d.av : avs[i], kind: 'local' }));
  pickRoster(cfg.ai).forEach(r => players.push({ name: r[1], av: r[0], kind: 'ai', pers: r[2], level: Save.d.diff }));
  const res = await runMatch(cfg.g, players, { mode: 'hot', easy: Save.d.diff === 0 }, { title: GAMES[cfg.g].name + ' · 같이 하기' });
  if (res) await showPlaces(cfg.g, res, players);
  scrTogether();
}
async function showPlaces(gid, res, players, me = -1) {
  const win = res.coop ? res.success : res.places && res.places[0] === me;
  if (win || (me < 0 && !res.coop)) { Sound.play('win'); UI.confetti(); } else if (res.coop) Sound.play('lose');
  await UI.modal({ icon: '1f3c6', title: res.coop ? (res.success ? '사건 해결!' : '미해결…') : res.draw ? (topTie(res).length === players.length ? '무승부!' : `${topTie(res).map(s => esc(players[s].name)).join(' · ')} 공동 우승!`) : res.winTeam != null ? `${res.winTeam === 0 ? '청팀' : '홍팀'} 승리!` : `${esc(players[res.places[0]].name)} 우승!`, html: res.coop ? `<p class="res-note">${res.note}</p>` : placesList(res, players, me), cls: 'result', buttons: [{ label: '확인', v: true, cls: 'yellow' }] });
}

/* ---------- 설정 ---------- */
function scrSettings() {
  const d = Save.d;
  mount(`<div class="screen settings">${head('설정', { back: scrHome })}
    <div class="panel">
      <div class="field"><label>이름</label><input id="nm" maxlength="8" value="${esc(d.name)}"></div>
      <div class="field"><label>아바타</label><div class="avpick">${AVATARS.map(a => `<button class="${a === d.av ? 'on' : ''}" data-av="${a}">${img(a)}</button>`).join('')}</div></div>
      <div class="field"><label>AI 난이도 <small>(스토리·일반 기본값)</small></label>${seg('diff', DIFF_KO, d.diff)}</div>
      <div class="field"><label>게임 속도</label>${seg('speed', ['보통', '빠르게'], d.speed === 2 ? 1 : 0)}</div>
      <div class="field"><label>효과음</label>${seg('sound', ['켜기', '끄기'], d.sound ? 0 : 1)}</div>
      <div class="field"><label>배경음악 <small>(야추)</small></label>${seg('bgm', ['켜기', '끄기'], d.bgm !== false ? 0 : 1)}</div>
      ${window.Android ? '' : `<div class="field"><label>야추 음악 <small>(내 파일은 이 기기에만 저장돼요)</small></label>${seg('bgmsrc', ['기본 곡', '내 파일'], d.bgmMine ? 1 : 0)}<div class="data-row"><button class="btn white sm" id="bgm-pick">음악 파일 고르기</button><span id="bgm-name" class="small"></span></div><input type="file" id="bgm-file" accept="audio/*" hidden></div>`}
      <div class="field"><label>흔들어서 굴리기 <small>(동작 센서)</small></label>${seg('shake', ['켜기', '끄기'], d.shake ? 0 : 1)}</div>
      <div class="field"><label>마작 패 한글 이름 <small>(1만·5통·동·중… 한자를 몰라도 OK)</small></label>${seg('mjko', ['보이기', '숨기기'], d.mjKo === false ? 1 : 0)}</div>
      <div class="field data"><label>데이터 <small>(다른 기기로 옮기기)</small></label><div class="data-row">
        <button class="btn blue sm" id="bk-out">백업 코드 만들기</button><button class="btn green sm" id="bk-in">백업 코드 넣기</button><button class="btn white sm" id="reset">초기화</button></div></div>
    </div>
    <div class="credits"><b>게임 파티! v${APP_VER}</b><br><b>무료 에셋 · 라이선스</b><br>캐릭터·아이콘: Microsoft Fluent Emoji 3D (MIT)<br>세계 일주 2 국기·일부 아이콘: Twemoji (CC BY 4.0)<br>글꼴: 주아체 Jua (SIL Open Font License 1.1)<br>3D: three.js (MIT) · 물리: cannon-es (MIT)<br>화투 그림: Louie Mantia의 하나후다 덱(위키백과), dotty-dev 색 보정판 (CC BY-SA 4.0, 크기만 줄임)<br>마작패 그림: FluffyStuff riichi-mahjong-tiles (CC0 퍼블릭 도메인)<br>주사위·윷·말판·숫자 타일 그림·효과음·배경음악: 앱 안에서 직접 그리고 작곡·합성</div></div>`);
  $('#nm').addEventListener('change', e => {
    const was = dxmOn(); d.name = e.target.value.trim().slice(0, 8) || '플레이어'; Save.save();
    if (!was && dxmOn()) { Sound.play('win'); UI.confetti(); UI.modal({ icon: '1f52e', title: '데우스 엑스 마키나 강림', html: '<p>기계 신이 당신 편이 되었습니다.<br>혼자 하는 게임(일반·스토리)에서 앞으로 나올 눈과 숨은 패를 꿰뚫어 보고 최선의 수를 알려 줘요.</p><p class="m-note">함께하기(한 기기·온라인)에서는 잠들어 있어요.</p>', buttons: [{ label: '신의 가호를!', v: true, cls: 'purple' }], cls: 'dxm-reveal' }); }
    else if (was && !dxmOn()) UI.toast('기계 신이 떠났다…');
  });
  $$('.avpick button').forEach(b => b.onclick = () => { d.av = b.dataset.av; Save.save(); $$('.avpick button').forEach(x => x.classList.toggle('on', x === b)); Sound.play('pop'); });
  bindSeg($('.settings'), (k, i) => { if (k === 'mjko') { d.mjKo = i === 0; if (typeof mjKoApply === 'function') mjKoApply(); } if (k === 'diff') d.diff = i; if (k === 'speed') d.speed = i ? 2 : 1; if (k === 'sound') d.sound = i === 0; if (k === 'bgm') { d.bgm = i === 0; if (!d.bgm) BGM.stop(); } if (k === 'bgmsrc') { d.bgmMine = i === 1; const bn = $('#bgm-name'); if (d.bgmMine && !(bn && bn.dataset.has)) $('#bgm-pick').click(); } if (k === 'shake') { d.shake = i === 0; if (d.shake && typeof Dice3D !== 'undefined') Dice3D.askPerm(false); } Save.save(); });
  const bn = $('#bgm-name'), bf = $('#bgm-file');
  if (bn) BGM.idb('get', 'bgm').then(r => { if (r && r.name) { bn.textContent = r.name; bn.dataset.has = '1'; } else bn.textContent = '고른 파일 없음'; }).catch(() => { bn.textContent = ''; });
  if (bf) {
    $('#bgm-pick').onclick = () => bf.click();
    bf.onchange = async () => {
      const f = bf.files && bf.files[0]; if (!f) return;
      if (f.size > 20e6) return UI.toast('20MB 이하 파일만 돼요');
      try { await BGM.saveMine(f); d.bgmMine = true; Save.save(); UI.toast('야추 배경음악을 바꿨어요'); scrSettings(); }
      catch (e) { UI.toast('재생할 수 없는 파일이에요'); }
    };
  }
  $('#bk-out').onclick = () => backupOut();
  $('#bk-in').onclick = () => backupIn();
  $('#reset').onclick = async () => {
    const v = await UI.modal({ icon: '26a0-fe0f', title: '모든 데이터를 지울까요?', html: '<p>코인, 전적, 스토리 진행, 엔딩 도감이 모두 초기화돼요.</p>', buttons: [{ label: '취소', v: false, cls: 'white' }, { label: '초기화', v: true, cls: 'pink' }], dismiss: false });
    if (v) { const keep = { sound: d.sound }; Save.d = Object.assign(Save.def(), keep); Save.save(); UI.toast('초기화했어요'); scrSettings(); }
  };
}

/* ---------- 진행 상황 백업 코드 (다른 기기로 옮기기) ---------- */
const Backup = {
  hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); },
  make() {
    const j = JSON.stringify(Save.d), u = new TextEncoder().encode(j);
    let bin = ''; for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
    return 'GP1.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.' + this.hash(j);
  },
  read(code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^GP1\.([A-Za-z0-9_-]+)\.([0-9a-z]+)$/);
    if (!m) return null;
    try {
      let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
      const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const j = new TextDecoder().decode(u); if (this.hash(j) !== m[2]) return null;
      const d = JSON.parse(j);
      if (!d || typeof d !== 'object' || typeof d.coins !== 'number' || !isFinite(d.coins)) return null;
      return d;
    } catch (e) { return null; }
  },
};
const saveSummary = d => `코인 ${fmt(Math.max(0, Math.round(d.coins)))} · 전적 ${Object.values(d.stats || {}).reduce((a, s) => a + s.w + s.l, 0)}판`;
function backupOut() {
  Sound.play('click');
  const code = Backup.make();
  UI.modal({
    icon: '1f4be', title: '백업 코드', cls: 'bk',
    html: `<p>코드를 복사해서 다른 기기의 <b>설정 → 백업 코드 넣기</b>에 붙여 넣으세요.</p><textarea class="bk-code" readonly>${code}</textarea><p class="bk-sum">${esc(Save.d.name)} · ${saveSummary(Save.d)}</p>`,
    buttons: [{ label: '닫기', v: false, cls: 'white' }, { label: '복사하기', v: () => { copyText(code, '백업 코드를 복사했어요'); return true; }, cls: 'yellow' }],
    dismiss: false,
    onOpen: w => { const t = $('.bk-code', w); t.addEventListener('focus', () => { try { t.setSelectionRange(0, code.length); } catch (e) { } }); },
  });
}
async function backupIn() {
  Sound.play('click');
  const v = await UI.modal({
    icon: '1f4e5', title: '백업 코드 넣기', cls: 'bk',
    html: '<p>다른 기기에서 만든 백업 코드를 붙여 넣으세요.</p><textarea class="bk-code" id="bk-paste" placeholder="GP1. 으로 시작하는 코드" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>',
    buttons: [{ label: '취소', v: '', cls: 'white' }, { label: '불러오기', v: w => $('#bk-paste', w).value, cls: 'yellow' }],
    dismiss: '',
  });
  if (!v || !v.trim()) return;
  const d = Backup.read(v);
  if (!d) { Sound.play('bad'); UI.toast('코드가 올바르지 않아요. 끝까지 다 복사됐는지 확인해 주세요', 2800); return; }
  const ok = await UI.modal({
    icon: '26a0-fe0f', title: '지금 데이터를 덮어쓸까요?',
    html: `<p>불러올 데이터<br><b>${esc(String(d.name || '플레이어'))}</b> · ${saveSummary(d)}</p><p>이 기기의 현재 진행 상황은 사라져요.</p>`,
    buttons: [{ label: '취소', v: false, cls: 'white' }, { label: '불러오기', v: true, cls: 'pink' }], dismiss: false,
  });
  if (!ok) return;
  try { localStorage.setItem(Save.key, JSON.stringify(d)); } catch (e) { }
  Save.load(); Save.d.name = String(Save.d.name || '플레이어').slice(0, 8); Save.save();
  Sound.play('win'); UI.toast('불러왔어요!'); scrSettings();
}

/* ---------- 아이폰·웹 설치판 보조 ---------- */
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_STANDALONE = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
function rotateHint() {
  if (window.Android || !matchMedia('(pointer: coarse)').matches) return;
  const mq = matchMedia('(orientation: portrait)');
  const tell = () => { if (mq.matches) UI.toast(`${img('1f504')} 가로로 돌리면 더 크게 보여요`, 2600); };
  if (mq.addEventListener) mq.addEventListener('change', tell); else if (mq.addListener) mq.addListener(tell);
  setTimeout(tell, 600);
}
function registerSW() {
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return;
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

/* ---------- 규칙 설명서 ---------- */
function scrRules(gid = 'yacht') {
  const g = gameMeta(gid), ready = gameReady(gid);
  mount(`<div class="screen rules">${head('규칙 설명서', { back: scrHome })}
    <div class="tabs">${GAME_LIST.map(x => `<button class="${x.id === gid ? 'on' : ''}" data-g="${x.id}">${img(x.icon)}<span>${x.name}</span></button>`).join('')}</div>
    <div class="rules-body"><div class="rb-head">${img(g.icon)}<div><b>${g.name}</b><small>${g.tag}${ready ? ' · 목표: ' + GAMES[gid].goal : ''}</small></div></div>${ready ? rulesHTML(gid) : `<section class="rb"><h3>준비 중</h3><p>${COMING[gid]}</p><p class="small">${g.stage}단계에서 규칙 설명서와 함께 열려요.</p></section>`}</div></div>`);
  $$('.tabs button').forEach(b => b.onclick = () => { Sound.play('click'); scrRules(b.dataset.g); });
  const on = $('.tabs .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
}

/* ---------- 시작 ---------- */
function boot() {
  Save.load();
  if (typeof mjKoApply === 'function') mjKoApply(); // 마작 패 한글 이름표 (설정)
  bindTableClicks();
  document.addEventListener('visibilitychange', () => { if (document.hidden && Sound.ctx) Sound.ctx.suspend(); else if (!document.hidden) Sound.init(); });
  document.addEventListener('contextmenu', e => { if (e.target.closest('.btn, img, canvas')) e.preventDefault(); });
  scrTitle();
  rotateHint();
  const jc = (QS.get('join') || '').toUpperCase();
  if (/^[A-Z0-9]{5}$/.test(jc)) { $('#go') && $('#go').click(); setTimeout(() => onlineJoin(jc), 60); } // 초대 링크로 열면 바로 그 방으로
}
registerSW();
window.addEventListener('DOMContentLoaded', boot);
