/*
 * hub-link.js — 공허항로를 게임 센터에 잇는 스크립트
 * 조이콘·게임패드·키보드는 게임이 직접 읽으므로, 여기서는 준비 신호와 점수만 전합니다.
 */
(function(){
  if (!window.Hub || !Hub.inHub) return;
  Hub.usesEscape = () => true;            // 게임에서 Esc는 일시정지와 뒤로 가기
  let lastMode = '', keyAt = -1e9;
  addEventListener('keydown', () => { keyAt = performance.now(); });

  setInterval(() => {
    const VL = window.VL, S = VL && VL.S;
    if (!S) return;
    if (S.mode === 'ranking' && lastMode === 'name' && S.myEntry) Hub.submitScore({ name: S.myEntry.n, score: S.myEntry.s });
    lastMode = S.mode;
    // 실제로 플레이하는 동안에는 자동으로 홈에 돌아가지 않게 (데모와 대기 화면은 제외)
    const raw = VL.pad.st.raw || [];
    if (raw.length || performance.now() - keyAt < 1000 || (S.mode === 'play' && !S.demo && !S.tut)) Hub.activity();
  }, 200);

  addEventListener('load', () => Hub.ready());
})();
