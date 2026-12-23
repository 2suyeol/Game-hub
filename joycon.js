/*
 * joycon.js — 조이콘 입력 (index.html이 불러옴)
 *
 * 두 가지 길로 읽습니다.
 *   1. WebHID  : 버튼 + 스틱 + 자이로. 크롬·엣지에서 "모션 연결"로 한 번 허용하면 다음부터 자동 연결
 *   2. Gamepad : 버튼 + 스틱. 허용 절차가 없음. 조준은 스틱으로 (다른 게임패드도 됨)
 *
 * 조이콘은 세워서 쥡니다 (어깨 버튼이 화면 쪽).
 *   A·ZR = A,  B = B,  X = 조준 맞추기,  + = 홈
 *   왼쪽 조이콘은 같은 자리 버튼: ▶·ZL = A,  ▼ = B,  ▲ = 조준 맞추기,  − = 홈
 *
 *   JoyCon.poll(dt) → { connected, motion, left, keys:Set('A','B','CAL','HOME','UP','DOWN','LEFT','RIGHT'), a, b }
 *   a, b는 폰 방향 센서와 같은 약속의 각도(도): a는 왼쪽으로 돌리면 +, b는 위로 들면 +
 */
(function(){
  const NINTENDO = 0x057e, LEFT = 0x2006, RIGHT = 0x2007;
  const opt = Object.assign({ gyroScale: 1, flipYaw: false, flipPitch: false, stickYawSpeed: 60, stickPitchSpeed: 40 },
    (window.HUB_CONFIG || {}).joycon);
  const DEAD = .35, STALE_MS = 1500;
  const pads = new Map();                 // HIDDevice → 상태
  let yaw = 0, pitch = 0, left = false;  // left: 마지막에 누른 조이콘이 왼쪽인지
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- WebHID ---------- */
  let packet = 0;
  function command(dev, sub, arg){
    // 앞 8바이트는 진동 없음을 뜻하는 기본값
    const data = new Uint8Array([packet++ & 15, 0, 1, 64, 64, 0, 1, 64, 64, sub, arg]);
    return dev.sendReport(1, data);
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function setup(dev){
    for (const [sub, arg] of [[0x40, 1], [0x03, 0x30], [0x30, 1]]){   // 자이로 켜기, 60Hz 전체 보고, 1번 불
      await command(dev, sub, arg); await wait(60);
    }
  }
  async function open(dev){
    if (pads.has(dev) || dev.vendorId !== NINTENDO || (dev.productId !== LEFT && dev.productId !== RIGHT)) return;
    const st = { left: dev.productId === LEFT, at: 0, setupAt: performance.now(), keys: new Set(), sx: 0, sy: 0,
                 up: null, bias: [0, 0, 0], win: [] };
    pads.set(dev, st);
    try{
      if (!dev.opened) await dev.open();
      dev.addEventListener('inputreport', e => { if (e.reportId === 0x30) onReport(st, e.data); });
      await setup(dev);
    }catch(e){ console.warn('[JoyCon]', e); pads.delete(dev); throw e; }
  }

  function readButtons(st, d){
    const r = d.getUint8(2), m = d.getUint8(3), l = d.getUint8(4), k = new Set();
    if (st.left){
      if (l & 4 || l & 128) k.add('A');            // ▶, ZL
      if (l & 1) k.add('B');                       // ▼
      if (l & 2) k.add('CAL');                     // ▲
      if (m & 1) k.add('HOME');                    // −
    } else {
      if (r & 8 || r & 128) k.add('A');            // A, ZR
      if (r & 4) k.add('B');
      if (r & 2) k.add('CAL');                     // X
      if (m & 2) k.add('HOME');                    // +
    }
    const o = st.left ? 5 : 8;
    const x = d.getUint8(o) | (d.getUint8(o + 1) & 15) << 8, y = d.getUint8(o + 1) >> 4 | d.getUint8(o + 2) << 4;
    if (!st.mid) st.mid = Math.hypot(x - 2048, y - 2048) < 500 ? [x, y] : [2048, 2048];   // 연결할 때 위치를 가운데로
    st.sx = clamp((x - st.mid[0]) / 1300, -1, 1);
    st.sy = clamp((y - st.mid[1]) / 1300, -1, 1);
    st.keys = k;
  }

  // 손을 멈추고 있을 때의 자이로 값을 0점으로 삼아 조준이 흘러가지 않게 함
  function removeBias(st, w){
    st.win.push(w);
    if (st.win.length >= 100){                                       // 0.5초
      const mean = [0, 1, 2].map(i => st.win.reduce((s, v) => s + v[i], 0) / st.win.length);
      const still = [0, 1, 2].every(i => {
        const c = st.win.map(v => v[i]); return Math.max(...c) - Math.min(...c) < 2.5 && Math.abs(mean[i]) < 10;
      });
      if (still) st.bias = mean;
      st.win = [];
    }
    return w.map((v, i) => v - st.bias[i]);
  }

  function readMotion(st, d){
    const RAD = Math.PI / 180, dt = .005, s = st.left ? 1 : -1;      // 오른쪽 조이콘은 센서가 뒤집혀 있음
    for (let i = 0; i < 3; i++){
      const o = 12 + i * 12, v = n => d.getInt16(o + n * 2, true);
      // 축: 앞(어깨 버튼 쪽), 왼쪽, 위(버튼 면)
      const acc = [v(0), s * v(1), s * v(2)].map(n => n / 4096);
      const w = removeBias(st, [v(3), s * v(4), s * v(5)].map(n => n * .06103 * opt.gyroScale));
      const len = Math.hypot(...acc);
      if (!st.up){ if (len < .5) continue; st.up = acc.map(n => n / len); }
      // 위쪽 방향을 자이로로 돌리고, 가만히 있을 때만 중력으로 조금씩 바로잡음
      const u = st.up, r = w.map(n => n * RAD * dt);
      let n = [u[0] - (r[1]*u[2] - r[2]*u[1]), u[1] - (r[2]*u[0] - r[0]*u[2]), u[2] - (r[0]*u[1] - r[1]*u[0])];
      if (Math.abs(len - 1) < .15) n = n.map((c, j) => c + (acc[j] / len - c) * .02);
      const nl = Math.hypot(...n) || 1; st.up = n = n.map(c => c / nl);
      // 손목이 돌아가 있어도 화면의 좌우·상하로 나눔
      const side = Math.hypot(n[1], n[2]);
      yaw += (w[0]*n[0] + w[1]*n[1] + w[2]*n[2]) * dt * (opt.flipYaw ? -1 : 1);
      if (side > .2) pitch += (w[2]*n[1] - w[1]*n[2]) / side * dt * (opt.flipPitch ? -1 : 1);
    }
    pitch = clamp(pitch, -80, 80);
  }
  function onReport(st, d){
    if (d.byteLength < 48) return;
    st.at = performance.now();
    readButtons(st, d); readMotion(st, d);
  }

  const hid = navigator.hid;
  if (hid){
    hid.getDevices().then(l => l.forEach(d => open(d).catch(() => {}))).catch(() => {});
    hid.addEventListener('connect', e => open(e.device).catch(() => {}));
    hid.addEventListener('disconnect', e => pads.delete(e.device));
  }

  /* ---------- Gamepad API ---------- */
  // 크롬은 조이콘 한 쪽을 가로로 쥔 것으로 보고 버튼·스틱을 돌려서 주므로, 세워 쥔 방향으로 되돌림
  function readGamepad(g, keys){
    const id = (g.id || '').toLowerCase(), B = i => !!(g.buttons[i] && g.buttons[i].pressed);
    const nin = /057e|joy-con|nintendo|pro controller/.test(id);
    let map = nin ? { A: [1, 7], B: [0], CAL: [3] } : { A: [0, 7], B: [1], CAL: [3] };
    let x = g.axes[0] || 0, y = g.axes[1] || 0;
    if (/joy-con \(r\)|2007/.test(id)){ map = { A: [0, 7], B: [2], CAL: [1] }; [x, y] = [y, -x]; }
    else if (/joy-con \(l\)|2006/.test(id)){ map = { A: [3, 6], B: [1], CAL: [2] }; [x, y] = [-y, x]; }
    else {
      if (B(12)) y = -1; if (B(13)) y = 1; if (B(14)) x = -1; if (B(15)) x = 1;
    }
    for (const k in map) if (map[k].some(B)) keys.add(k);
    if (B(8) || B(9)) keys.add('HOME');
    return [x, -y];
  }

  /* ---------- 매 프레임 ---------- */
  function poll(dt){
    const now = performance.now(), keys = new Set();
    let sx = 0, sy = 0, motion = false, connected = false;
    const stick = (x, y) => { if (Math.hypot(x, y) > Math.hypot(sx, sy)){ sx = x; sy = y; } };
    for (const [dev, st] of pads){
      if (now - st.at < STALE_MS){
        motion = connected = true;
        st.keys.forEach(k => keys.add(k)); stick(st.sx, st.sy); if (st.keys.size) left = st.left;
      } else if (dev.opened && now - st.setupAt > 3000){             // 보고가 멈추면 다시 켜봄
        st.setupAt = now; setup(dev).catch(() => {});
      }
    }
    let list = [];
    try{ list = [...navigator.getGamepads()]; }catch(e){}
    for (const g of list){
      if (!g || !g.connected) continue;
      if (motion && /057e|joy-con/i.test(g.id)) continue;            // WebHID로 이미 읽는 조이콘
      const n = keys.size; connected = true; stick(...readGamepad(g, keys)); if (keys.size > n) left = /joy-con \(l\)|2006/i.test(g.id);
    }
    const mag = Math.hypot(sx, sy);
    if (mag > DEAD){
      const f = Math.min(1, (mag - DEAD) / (1 - DEAD)) / mag;
      yaw -= sx * f * opt.stickYawSpeed * dt;
      pitch = clamp(pitch + sy * f * opt.stickPitchSpeed * dt, -80, 80);
      if (sx > .5) keys.add('RIGHT'); if (sx < -.5) keys.add('LEFT');
      if (sy > .5) keys.add('UP');    if (sy < -.5) keys.add('DOWN');
    }
    return { connected, motion, left, keys, a: ((yaw % 360) + 360) % 360, b: pitch };
  }

  window.JoyCon = {
    poll,
    canMotion: !!hid,
    recenter(){ yaw = 0; pitch = 0; },
    // 사용자가 클릭했을 때만 부를 수 있음 (브라우저 규칙)
    async request(){
      const got = await hid.requestDevice({ filters: [LEFT, RIGHT].map(productId => ({ vendorId: NINTENDO, productId })) });
      for (const d of got) await open(d);
      return got.length > 0;
    }
  };
})();
