/*
 * hub-link.js — 공허항로를 게임 센터에 잇는 스크립트
 * 게임패드와 키보드는 게임이 직접 읽고, 여기서는 게임 센터가 읽은 오른쪽 조이콘과 준비 신호를 전합니다. 기록은 게임이 records.js로 저장합니다.
 */
(function(){
  if (!window.Hub || !Hub.inHub) return;
  Hub.usesEscape = () => true;            // 게임에서 Esc는 일시정지와 뒤로 가기
  let keyAt = -1e9, last = null;
  addEventListener('keydown', () => { keyAt = performance.now(); });

  Hub.on('side', d => { if (window.VL) VL.pad.hub = { id: 'Joy-Con (R)', buttons: d.buttons, axes: d.axes, at: performance.now() }; });

  Hub.on('form', d => { if (window.VL) VL.submitName(d.values.sid); });

  setInterval(() => {
    const VL = window.VL, S = VL && VL.S;
    if (!S) return;
    if (S.mode === 'play' && !S.demo && !S.tut && S !== last){ last = S; Hub.begin(); }        // 본게임을 시작할 때마다 S가 새로 만들어짐
    // 실제로 플레이하는 동안에는 자동으로 홈에 돌아가지 않게 (데모와 대기 화면은 제외)
    const raw = VL.pad.st.raw || [];
    if (raw.length || performance.now() - keyAt < 1000 || (S.mode === 'play' && !S.demo && !S.tut)) Hub.activity();
  }, 200);

  addEventListener('load', () => Hub.ready());
})();
