/*
 * hub-sdk.js — 게임 센터에 들어가는 게임이 불러오는 공용 스크립트
 *
 *   <script src="../../hub-sdk.js"></script>
 *
 *   Hub.on('pointer', ({x, y, speed}) => {})   // 조이콘 조준 위치 (0~1), 휘두르는 속도 (화면 비율/초)
 *   Hub.on('button',  ({key, down, left}) => {})  // key: 'A' 'B' 'UP' 'DOWN' 'LEFT' 'RIGHT', left: 왼쪽 조이콘인지
 *   Hub.on('motion',  ({a, b, g}) => {})       // 조이콘 방향 (도). a 좌우, b 상하, g는 항상 0
 *   Hub.on('hands',   ({L, R, links}) => {})   // games.json에서 input이 'pair'인 게임만. 두 조이콘의 { a, b, va, vb, age }, 없는 쪽은 null (joycon.js 참고)
 *   Hub.on('side',    ({buttons, axes}) => {})  // games.json에 hold: 'side'인 게임만. 가로로 눕혀 쥔 오른쪽 조이콘
 *   Hub.on('exit',    () => {})                // 홈으로 나가기 직전
 *   Hub.on('calibrate', ({a, b}) => {})        // X로 조준을 맞췄을 때의 기울기
 *   Hub.on('controller', ({connected}) => {})  // 조이콘 연결이 끊기거나 다시 붙었을 때
 *   Hub.on('hello', ({connected}) => {})       // 게임이 열린 직후, 조이콘 연결 여부
 *   Hub.on('form', ({values}) => {})           // 큰 화면 입력칸에 적은 값 {id: 값}
 *   Hub.on('formSkip', () => {})               // 입력 없이 넘어가기
 *
 *   Hub.ready()                 // 로딩이 끝나면 꼭 호출 (로딩 화면이 걷힘)
 *   Hub.begin()                 // 연습이 끝나고 본게임이 시작될 때 꼭 호출 (이때 기회가 한 번 줄어듦. config.js의 plays)
 *   Hub.player                  // 처음 화면에서 넣은 학번. 있으면 setPad('form')을 부르자마자 'form'으로 이 학번이 오고, 결과는 게임 센터가 보여줌
 *   Hub.exit()                  // 게임이 스스로 홈으로 돌아갈 때
 *   Hub.submitScore({sid, score})   // 게임 센터가 기록을 저장. 게임 안에 순위표도 보여주려면 records.js의 Records.add를 대신 씀
 *   Hub.activity()              // 카메라 게임 등에서 "아직 누가 하고 있음"을 알림
 *   Hub.connect('L')            // 조이콘 고르는 창을 띄움. 'L'이나 'R'을 주면 그쪽만 나옴. 클릭했을 때만 됨
 *   Hub.check()                 // 조이콘 점검 화면을 띄움
 *   Hub.centerHands()           // 두 조이콘이 지금 향한 쪽을 정면으로 맞춤
 *   Hub.usesEscape = () => true // 게임이 Esc를 직접 쓰는 동안 true. 이때도 Esc를 길게 누르면 홈으로 감
 *   Hub.setPad('dpad', '안내 문구')   // 게임 도중 화면 아래 안내 바꾸기
 *   Hub.setPad('motion', { title, hint })
 *   Hub.setPad('form', { title, hint, big, fields:[{id, label, inputmode, maxlength}], submit, skip })
 *
 * 게임 센터 밖에서 파일을 그냥 열면 개발 모드로 동작합니다.
 *   마우스 = 조준, 클릭·Z·스페이스 = A, X·Esc = B, 방향키 = 방향
 */
(function(){
  const inHub = window.parent !== window;
  const NEEDS = 10;           // 게임들이 필요로 하는 게임 센터 버전 (index.html의 v 숫자). 게임이 게임 센터의 새 기능을 쓰게 되면 함께 올림
  const listeners = {};
  const streams = [];

  function emit(type, data){
    (listeners[type] || []).forEach(fn => { try{ fn(data); }catch(e){ console.error('[Hub]', e); } });
  }
  function send(m){
    if (inHub) window.parent.postMessage(Object.assign({ hub: 1 }, m), '*');
  }

  const Hub = {
    inHub,
    on(type, fn){ (listeners[type] = listeners[type] || []).push(fn); return Hub; },
    off(type, fn){ listeners[type] = (listeners[type] || []).filter(f => f !== fn); return Hub; },
    player: '',
    ready(){ send({ type: 'ready' }); },
    begin(){ send({ type: 'begin' }); },
    exit(){ inHub ? send({ type: 'exit' }) : console.info('[Hub] 홈으로 나가기 (개발 모드에서는 무시)'); },
    submitScore(data){ send({ type: 'score', data }); },
    activity(){ send({ type: 'activity' }); },
    connect(side){ send({ type: 'connect', side }); },
    check(){ send({ type: 'check' }); },
    centerHands(){ send({ type: 'center' }); },
    setPad(pad, opts){
      if (typeof opts === 'string') opts = { hint: opts };
      send(Object.assign({}, opts || {}, { type: 'pad', pad }));
    }
  };

  // 노트북 키보드: Esc를 누르면 홈으로. 게임이 Esc를 쓰는 중이면 1초쯤 길게 눌러야 나감
  if (inHub){
    let hold = null;
    const release = () => { clearTimeout(hold); hold = null; };
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (!(Hub.usesEscape && Hub.usesEscape())){ Hub.exit(); return; }
      release(); hold = setTimeout(Hub.exit, 900);
    }, true);
    addEventListener('keyup', e => { if (e.key === 'Escape') release(); }, true);
    addEventListener('blur', release);
  }

  window.addEventListener('message', e => {
    if (e.source !== window.parent) return;
    const d = e.data;
    if (!d || d.hub !== 1) return;
    if (d.type === 'exit') stopCameras();
    if (d.type === 'hello' && !(d.v >= NEEDS) && renew(d.game)) return;
    if (d.type === 'hello') Hub.player = d.player || '';
    emit(d.type, d);
  });

  /* 게임 파일은 켤 때마다 새로 받지만, 게임 센터 화면은 탭을 열어 둔 채면 예전 것이 남아 있음.
     그러면 조이콘 신호를 못 받는 등 짝이 안 맞으므로 게임 센터를 새로 읽게 함. 1분 안에 또 그러면 직접 하도록 알려줌 */
  function renew(game){
    try{
      const last = +sessionStorage.getItem('hub-renewed') || 0;
      if (Date.now() - last > 60000){
        sessionStorage.setItem('hub-renewed', Date.now()); sessionStorage.setItem('hub-reopen', game || '');
        window.parent.location.reload(); return true;
      }
    }catch(e){}
    const p = document.createElement('p');
    p.textContent = '게임 센터가 예전 버전입니다. 첫 화면에서 Ctrl+Shift+R을 눌러주세요';
    p.style.cssText = 'position:fixed;left:50%;top:3vh;transform:translateX(-50%);z-index:99;margin:0;padding:.7em 1.4em;border-radius:99px;background:#c8203a;color:#fff;font:700 max(18px,2.4vh)/1.4 sans-serif;white-space:nowrap';
    document.body.append(p); return false;
  }

  // 게임이 켠 카메라를 기억했다가 나갈 때 자동으로 끔 (다음 카메라 게임이 정상적으로 켜지도록)
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async function(c){
      const s = await orig(c);
      streams.push(s);
      return s;
    };
  }
  function stopCameras(){
    streams.forEach(s => s.getTracks().forEach(t => t.stop()));
    streams.length = 0;
  }
  window.addEventListener('pagehide', stopCameras);

  // 개발 모드: 조이콘 없이 마우스와 키보드로 테스트
  if (!inHub){
    let last = null;
    addEventListener('mousemove', e => {
      const x = e.clientX / innerWidth, y = e.clientY / innerHeight, t = performance.now();
      let speed = 0;
      if (last){ const dt = (t - last.t) / 1000; if (dt > 0) speed = Math.hypot(x - last.x, y - last.y) / dt; }
      last = { x, y, t };
      emit('pointer', { x, y, speed });
    });
    addEventListener('mousedown', () => emit('button', { key: 'A', down: true }));
    addEventListener('mouseup', () => emit('button', { key: 'A', down: false }));
    const KEYS = { KeyZ: 'A', Space: 'A', Enter: 'A', KeyX: 'B', Escape: 'B',
                   ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT' };
    addEventListener('keydown', e => { const k = KEYS[e.code]; if (k && !e.repeat) emit('button', { key: k, down: true }); });
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) emit('button', { key: k, down: false }); });
    console.info('[Hub] 개발 모드: 마우스 = 조준, 클릭·Z·스페이스 = A, X·Esc = B, 방향키 = 방향');
  }

  window.Hub = Hub;
})();
