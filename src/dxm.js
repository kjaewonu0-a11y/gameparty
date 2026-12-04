'use strict';
/* =========================================================
   이스터에그: 데우스 엑스 마키나 (기계 신)
   닉네임이 정확히 '박진감'일 때, 혼자 하는 모드(일반·스토리)에서만 켜짐.
   숨은 정보(앞으로 나올 눈·상대 패)를 꿰뚫어 보고, 실제 AI 정책으로 끝까지 계산해 최선의 수를 알려 줌.
   게임별 계산은 각 게임 파일의 GAMES.<id>.dxm 에 있음.
   ========================================================= */
const DXM_NAME = '박진감';
const dxmOn = () => (Save.d.name || '').trim() === DXM_NAME;
function dxmBox(d, html) {
  if (!d || !html) return '';
  return `<div class="dxm"><div class="dxm-h">${img('1f52e', 'ic')}<b>데우스 엑스 마키나</b></div><div class="dxm-b">${html}</div></div>`;
}
