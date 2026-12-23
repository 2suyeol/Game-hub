// 통합 사이트 설정. 여기 값만 바꾸면 됩니다.
window.HUB_CONFIG = {
  title: '동아리 카지노',

  // 한 사람이 할 수 있는 게임 수. 처음에 학번을 한 번 넣으면 그 학번으로 기록됨 (turns.js)
  // 0으로 하면 제한이 없고, 게임이 끝날 때마다 학번을 물음
  plays: 3,

  // 조준 감도: 좌우/상하로 몇 도 돌리면 화면 끝까지 가는지
  aim: { yawDeg: 40, pitchDeg: 26, smooth: 0.6 },

  // 조이콘. 조준이 반대로 움직이면 flip 값을 true로 바꾸세요
  joycon: {
    gyroScale: 1,         // 모션 감도 (크게 하면 조금만 돌려도 많이 움직임)
    flipYaw: false,       // 좌우 반대로
    flipPitch: false,     // 상하 반대로
    stickYawSpeed: 60,    // 스틱 조준 속도 (도/초)
    stickPitchSpeed: 40
  },

  holdToExitMs: 1200,   // + (왼쪽 조이콘은 −)를 이만큼 누르고 있으면 홈으로
  idleSeconds: 90,      // 컨트롤러 게임에서 입력이 없으면 홈으로 (카메라 게임은 제외)
  readyTimeoutMs: 20000 // 게임이 준비 신호를 안 보내도 이 시간이 지나면 로딩 화면을 걷음 (카메라 모델 로딩 고려)
};
