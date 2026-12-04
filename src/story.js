'use strict';
/* =========================================================
   스토리 모드: 이야기 25개 × 전개 5가지를 추첨 → 7장 동안 게임을 하나씩 격파하며 엔딩으로
   ========================================================= */
// [제목, 아이콘, 장소, 보스 아바타, 보스 이름, 동료, 되찾을 것, 시작 문장]
const ST_STORIES = [
  ['사라진 황금 주사위', '1f3b2', '라스베이거스 뒷골목', '1f9db', '백작 블라드', '고양이 미유', '황금 주사위', '{ally:이} 지키던 {goal:이} 하룻밤 사이에 사라졌다.'],
  ['달빛 카지노의 비밀', '1f319', '달빛 카지노', '1f98a', '여우 폭스', '판다 바오', '카지노 열쇠', '{place}의 주인이 {goal:을} 걸고 승부를 제안했다.'],
  ['우주 정거장 토너먼트', '1f680', '궤도 위 정거장', '1f47d', '외계인 조르그', '로봇 R-7', '귀환 티켓', '지구로 돌아가려면 {goal:이} 필요하다.'],
  ['해적선의 보물 지도', '1f3f4-200d-2620-fe0f', '해적선 갑판', '1f920', '카우보이 잭', '인어 마린', '보물 지도', '바다 한가운데서 {goal:을} 두고 내기가 시작됐다.'],
  ['마법 학교 졸업 시험', '1f9d9', '구름 위 마법 학교', '1f9d9', '마법사 멀린', '부엉이 박사', '졸업 지팡이', '졸업하려면 일곱 과목의 승부를 모두 이겨야 한다.'],
  ['닌자 마을의 두루마리', '1f977', '안개 낀 닌자 마을', '1f977', '닌자 카게', '개구리 개굴', '비전 두루마리', '마을의 {goal:이} 도둑맞았다.'],
  ['서커스의 마지막 공연', '1f3aa', '떠돌이 서커스단', '1f921', '광대 피코', '유니콘 솜사탕', '천막 소유권', '빚 때문에 서커스가 문을 닫게 생겼다.'],
  ['사막의 소원 램프', '1f9de', '모래 폭풍 속 오아시스', '1f9de', '지니 자파', '곰돌이 토니', '소원 램프', '{ally:이} 사막에서 낡은 램프를 주웠다.'],
  ['로봇 공장 대반란', '1f916', '고철 공장', '1f916', '로봇 R-7', '고양이 미유', '중앙 제어칩', '공장 로봇들이 놀이를 멈추지 않는다.'],
  ['겨울 왕국의 눈 결정', '2744', '얼음 성', '1f9db', '백작 블라드', '판다 바오', '눈 결정', '{goal:이} 녹으면 왕국이 사라진다.'],
  ['유령 저택 하룻밤', '1f47b', '삐걱대는 저택', '1f47b', '유령 부우', '부엉이 박사', '저택 열쇠', '비 오는 밤, {place}에 갇혔다.'],
  ['요리 왕 결정전', '1f373', '야시장 주방', '1f43b', '곰돌이 토니', '개구리 개굴', '전설의 레시피', '{goal:을} 놓고 요리 대신 게임으로 겨루기로 했다.'],
  ['기차 강도 사건', '1f682', '대륙 횡단 열차', '1f920', '카우보이 잭', '여우 폭스', '금고 번호', '달리는 열차에서 {goal:이} 사라졌다.'],
  ['용의 둥지', '1f409', '불꽃 산', '1f409', '용 화룡', '유니콘 솜사탕', '용의 알', '{ally:이} {goal:을} 지키겠다고 약속했다.'],
  ['비밀 정원의 열쇠', '1f337', '잠긴 정원', '1f9da', '요정 릴리', '고양이 미유', '정원 열쇠', '봄이 오지 않는 {place}.'],
  ['인어 왕국 대회', '1f9dc', '산호초 궁전', '1f9dc', '인어 마린', '개구리 개굴', '진주 왕관', '바닷속 대회에 초대장이 왔다.'],
  ['시간 여행자의 시계', '23f0', '멈춘 시계탑', '1f9d9', '마법사 멀린', '로봇 R-7', '시간 태엽', '시계탑이 멈추자 하루가 반복되기 시작했다.'],
  ['외계인 손님', '1f6f8', '시골 옥수수밭', '1f47d', '외계인 조르그', '곰돌이 토니', '우주선 연료', '옥수수밭에 비행접시가 내려앉았다.'],
  ['왕실 무도회', '1f451', '반짝이는 궁전', '1f478', '공주 아리', '판다 바오', '왕실 반지', '무도회 날 {goal:이} 없어졌다.'],
  ['탐정 사무소 첫 사건', '1f575', '안개 낀 거리', '1f98a', '여우 폭스', '부엉이 박사', '사건 파일', '탐정 사무소에 첫 의뢰가 들어왔다.'],
  ['산꼭대기 수련', '1f3d4', '구름 위 산사', '1f43c', '판다 바오', '닌자 카게', '수련 증표', '산꼭대기 스승이 일곱 가지 시험을 냈다.'],
  ['놀이공원 폐장 소동', '1f3a1', '반짝 놀이공원', '1f921', '광대 피코', '유니콘 솜사탕', '자유이용권', '폐장 시간이 지나도 문이 열리지 않는다.'],
  ['해저 기지 탈출', '1f30a', '깊은 바다 기지', '1f916', '로봇 R-7', '인어 마린', '탈출정 열쇠', '기지에 물이 차오르기 시작했다.'],
  ['별빛 축제', '1f320', '별똥별 언덕', '1f984', '유니콘 솜사탕', '고양이 미유', '별 조각', '축제의 {goal:이} 하늘에서 떨어졌다.'],
  ['전설의 게임 마스터', '1f3c6', '게임의 전당', '1f3a9', '마스터 하트', '부엉이 박사', '마스터 왕관', '모든 게임의 왕을 가리는 대회가 열렸다.'],
];
// 전개: [이름, 아이콘, 시작에 덧붙는 말, 4장 뒤 반전, 엔딩]
const ST_VARS = [
  ['배신', '1f40d', '{ally:이} 끝까지 함께하겠다고 웃었다.', '알고 보니 {ally:은} {boss:와} 한패였다! 하지만 여기서 멈출 수는 없다.', '{boss:을} 꺾자 {ally:이} 고개를 숙였다. "미안해… 다시 친구가 되어 줄래?" {goal:은} 제자리로 돌아왔다.'],
  ['기억', '1f9e0', '눈을 떠 보니 아무것도 기억나지 않는다. 이길 때마다 기억이 하나씩 돌아온다.', '조각난 기억 속에서 {boss:이} 보인다. 모든 일의 시작은 {boss:이}었다.', '마지막 기억이 돌아왔다. 처음부터 {goal:을} 지키던 사람은 바로 나였다.'],
  ['시한', '23f3', '해가 지기 전, 일곱 판 안에 {goal:을} 되찾아야 한다!', '벌써 해가 기울기 시작했다. 서둘러야 한다!', '마지막 햇살이 사라지기 직전, {goal:을} 손에 넣었다. 아슬아슬했다!'],
  ['라이벌', '1f94a', '하지만 언제나 한발 앞서는 라이벌 {rival:이} 있다.', '{rival:이} 나타났다. "여기까지 온 건 칭찬해 주지."', '{rival:이} 손을 내밀었다. "다음엔 내가 이긴다." 우리는 웃으며 {goal:을} 나눠 들었다.'],
  ['후원자', '1f381', '정체를 숨긴 후원자가 판마다 응원 코인을 보내 준다고 한다.', '후원자의 쪽지가 왔다. "{boss:을} 조심해. 그리고 계속 가!"', '후원자의 정체는… {ally:이}었다! 둘이서 {goal:을} 높이 들어 올렸다.'],
];
const ST_CH = [
  { g: 'yacht', n: 1, lv: 0, where: '주사위 골목' }, { g: 'matgo', n: 1, lv: 1, where: '화투 사랑방' }, { g: 'yut', n: 1, lv: 1, where: '마을 장터' },
  { g: 'board', n: 1, lv: 1, where: '세계 지도 방', o: { short: true } }, { g: 'rummy', n: 1, lv: 1, where: '타일 도서관' }, { g: 'mahjong', n: 3, lv: 1, where: '비밀 마작장', o: { short: true } },
  { g: null, n: 1, lv: 2, where: '최후의 승부', boss: true },
];
const ST_FIN = ['yacht', 'matgo', 'yut', 'rummy', 'board'];
const stVars = st => { const s = ST_STORIES[st.id], r = ROSTER[st.rival]; return { place: s[2], boss: s[4], ally: s[5], goal: s[6], rival: r ? r[1] : '라이벌', me: Save.d.name }; };
const stKey = st => st.id + '-' + st.v;
const stGame = (st, k) => ST_CH[k].g || ST_FIN[st.id % ST_FIN.length];

function scrStory() {
  const st = Save.d.story, done = Object.keys(Save.d.endings || {}).length;
  let body;
  if (!st) body = `<div class="st-card empty">${img('1f4d6')}<h2>새 이야기를 뽑아요</h2><p>이야기 <b>25개</b> 중 하나와 전개 <b>5가지</b> 중 하나가 무작위로 나와요. 일곱 판을 이기면 엔딩!</p><button class="btn yellow big" id="st-new">${img('1f3b2', 'ic')} 이야기 뽑기</button></div>`;
  else {
    const s = ST_STORIES[st.id], v = ST_VARS[st.v], vars = stVars(st);
    const chs = ST_CH.map((c, k) => { const g = gameMeta(stGame(st, k)); return `<li class="${k < st.ch ? 'ok' : k === st.ch ? 'now' : ''}"><i>${k < st.ch ? img('2705', 'ic') : k + 1}</i>${img(g.icon, 'ic')}<span>${c.boss ? `<b>${s[4]}</b> · ` : ''}${g.name}</span></li>`; }).join('');
    body = `<div class="st-card"><div class="st-top">${img(s[1])}<div><h2>${s[0]}</h2><small>${img(v[1], 'ic')} ${v[0]} 전개 · 패배 ${st.loss}번</small></div></div>
      <p class="sty-intro">${fill(s[7], vars)} ${fill(v[2], vars)}</p><ol class="st-ch">${chs}</ol>
      <div class="st-btns"><button class="btn yellow big" id="st-go">${img('25b6', 'ic')} ${st.ch + 1}장 시작</button><button class="btn white" id="st-new">새 이야기</button></div></div>`;
  }
  mount(`<div class="screen story">${head('스토리 모드', { back: scrHome, right: coinPill() })}${body}
    <button class="btn white row" id="st-book">${img('1f4da', 'ic')} 엔딩 도감 <small>${done} / ${ST_STORIES.length * ST_VARS.length}</small></button></div>`);
  const n = $('#st-new'); if (n) n.onclick = async () => { Sound.play('click'); if (Save.d.story && !(await UI.modal({ icon: '1f4d6', title: '새 이야기를 뽑을까요?', html: '<p>지금 이야기는 처음부터 다시 해야 해요.</p>', buttons: [{ label: '취소', v: false, cls: 'white' }, { label: '뽑기', v: true, cls: 'yellow' }], dismiss: false }))) return; stDraw(); };
  const g = $('#st-go'); if (g) g.onclick = () => { Sound.play('click'); stChapter(); };
  $('#st-book').onclick = () => { Sound.play('click'); stBook(); };
}
/** 추첨 연출: 제목이 빠르게 돌다가 멈춤 */
async function stDraw() {
  const id = RNG.int(ST_STORIES.length), v = RNG.int(ST_VARS.length);
  let k = 0, timer = 0;
  const p = UI.modal({ icon: '1f3b0', title: '이야기 뽑기', html: `<div class="st-slot"><b id="st-s1">…</b><span id="st-s2">…</span></div>`, buttons: [{ label: '시작!', v: true, cls: 'yellow' }], dismiss: null, onOpen: w => {
    const b = w.querySelector('.m-btns .btn'); b.disabled = true;
    const s1 = w.querySelector('#st-s1'), s2 = w.querySelector('#st-s2'); const t0 = performance.now();
    timer = setInterval(() => {
      const el2 = performance.now() - t0;
      if (el2 < 1500) { k++; s1.innerHTML = `${img(ST_STORIES[k % 25][1], 'ic')} ${ST_STORIES[k % 25][0]}`; s2.innerHTML = `${img(ST_VARS[k % 5][1], 'ic')} ${ST_VARS[k % 5][0]}`; Sound.play('click'); }
      else { clearInterval(timer); s1.innerHTML = `${img(ST_STORIES[id][1], 'ic')} ${ST_STORIES[id][0]}`; s2.innerHTML = `${img(ST_VARS[v][1], 'ic')} ${ST_VARS[v][0]} 전개`; s1.parentNode.classList.add('done'); Sound.play('good'); b.disabled = false; }
    }, 80);
  } });
  await p; clearInterval(timer);
  Save.d.story = { id, v, ch: 0, loss: 0, rival: RNG.int(ROSTER.length) }; Save.save();
  scrStory();
}
async function stChapter() {
  const st = Save.d.story; if (!st) return scrStory();
  const k = st.ch, C = ST_CH[k], s = ST_STORIES[st.id], v = ST_VARS[st.v], vars = stVars(st), gid = stGame(st, k);
  // 상대: 보스 · 라이벌(라이벌 전개 5장) · 무작위
  const pool = RNG.shuffle(ROSTER.filter((r, i) => r[1] !== s[4] && r[1] !== s[5] && i !== st.rival));
  const opps = [];
  if (C.boss) opps.push([s[3], s[4], 'proud']);
  else if (st.v === 3 && k === 4) opps.push(ROSTER[st.rival]);
  while (opps.length < C.n) opps.push(pool.pop());
  const lv = clamp(C.lv + (Save.d.diff - 1), 0, 2);
  const o0 = opps[0], greet = (PERS[o0[2]] || PERS.cool).greet;
  let story = `<p><b>${k + 1}장 · ${C.where}</b></p>`;
  if (k === 0) story += `<p>${fill(s[7], vars)} ${fill(v[2], vars)}</p>`;
  if (k === 4) story += `<p class="st-twist">${fill(v[3], vars)}</p>`;
  if (st.v === 2) story += `<p class="small">남은 판: ${7 - k}</p>`;
  story += `<div class="st-say">${img(o0[0])}<span><b>${esc(o0[1])}</b> “${esc(RNG.pick(greet))}”</span></div>`;
  const go = await UI.modal({ icon: gameMeta(gid).icon, title: `${C.boss ? '최종 보스 · ' : ''}${gameMeta(gid).name}`, html: story, buttons: [{ label: '나중에', v: false, cls: 'white' }, { label: '승부!', v: true, cls: 'yellow' }], dismiss: false });
  if (!go) return scrStory();
  const players = [{ name: Save.d.name, av: Save.d.av, kind: 'local' }, ...opps.map(r => ({ name: r[1], av: r[0], kind: 'ai', pers: r[2], level: lv }))];
  const res = await runMatch(gid, players, Object.assign({ solo: true, mode: 'story', easy: Save.d.diff === 0, dxm: dxmOn() }, C.o || {}), { title: `${k + 1}장 · ${gameMeta(gid).name}`, onBack: m => leaveConfirm(m, '나가면 이번 장은 다시 해야 해요.') });
  if (!res) return scrStory();
  const win = res.nagari ? null : res.places[0] === 0 || res.winTeam === 0;
  if (win === null) { await UI.modal({ icon: '1f504', title: '무승부', html: '<p>다시 한 번 겨뤄요!</p>', buttons: [{ label: '확인', v: true, cls: 'yellow' }] }); return stChapter(); }
  if (!win) {
    st.loss++; Save.save(); Sound.play('lose');
    const again = await UI.modal({ icon: '1f62d', title: '졌어요…', html: `<p>${esc(o0[1])}: “${esc(RNG.pick((PERS[o0[2]] || PERS.cool).win))}”</p><p class="small">몇 번이든 다시 도전할 수 있어요. (엔딩 별은 패배가 적을수록 많아요)</p>`, buttons: [{ label: '목록', v: false, cls: 'white' }, { label: '다시 도전', v: true, cls: 'yellow' }] });
    return again ? stChapter() : scrStory();
  }
  const prize = 100 * (k + 1) + (st.v === 4 ? 200 : 0); Save.addCoins(prize); Sound.play('win'); UI.confetti();
  st.ch++; Save.save();
  if (st.ch >= ST_CH.length) return stEnding();
  await UI.modal({ icon: '1f3c6', title: `${k + 1}장 클리어!`, html: `<p>${esc(o0[1])}: “${esc(RNG.pick((PERS[o0[2]] || PERS.cool).lose))}”</p><p class="big-num good">+${prize}</p>${st.v === 4 ? '<p class="small">후원자가 응원 코인 200개를 더 보냈어요!</p>' : ''}${st.v === 1 ? `<p class="small">기억 조각 ${st.ch}/7이 돌아왔다.</p>` : ''}`, cls: 'result', sticky: true, buttons: [{ label: '다음 장으로', v: true, cls: 'yellow' }] });
  scrStory();
}
async function stEnding() {
  const st = Save.d.story, s = ST_STORIES[st.id], v = ST_VARS[st.v], vars = stVars(st);
  const stars = st.loss === 0 ? 3 : st.loss <= 2 ? 2 : 1, key = stKey(st);
  Save.d.endings[key] = Math.max(Save.d.endings[key] || 0, stars); Save.d.story = null; Save.addCoins(1000); Save.save();
  UI.fx('yakuman', '엔딩!', '1f3c6');
  await UI.modal({ icon: s[1], title: `${s[0]} · ${v[0]} 엔딩`, html: `<p>${fill(v[4], vars)}</p><p class="st-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p><p class="big-num good">+1,000</p><p class="small">엔딩 도감에 기록됐어요.</p>`, cls: 'result', sticky: true, buttons: [{ label: '확인', v: true, cls: 'yellow' }] });
  scrStory();
}
function stBook() {
  const E = Save.d.endings || {};
  const rows = ST_STORIES.map((s, i) => `<tr><td>${img(s[1], 'ic')} ${s[0]}</td>${ST_VARS.map((v, j) => { const x = E[i + '-' + j]; return `<td class="${x ? 'got' : ''}" title="${v[0]}">${x ? '★'.repeat(x) : '·'}</td>`; }).join('')}</tr>`).join('');
  UI.modal({ icon: '1f4da', title: '엔딩 도감', html: `<div class="st-book"><table><tr><th></th>${ST_VARS.map(v => `<th>${img(v[1], 'ic')}<br>${v[0]}</th>`).join('')}</tr>${rows}</table></div>`, cls: 'rules-m', dismiss: true, buttons: [{ label: '닫기', v: true, cls: 'yellow' }] });
}
