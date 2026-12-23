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
 *   오른쪽만 쓰는 게임 (비트 슬래셔 말고 모두): JoyCon.solo(true)를 부르면 왼쪽 조이콘은 읽지 않음
 *
 *   JoyCon.poll(dt) → { connected, ready, motion, left, keys:Set('A','B','CAL','HOME','UP','DOWN','LEFT','RIGHT'), a, b, hands }
 *   a, b는 폰 방향 센서와 같은 약속의 각도(도): a는 왼쪽으로 돌리면 +, b는 위로 들면 +
 *   ready는 지금 쓸 수 있는 조이콘이 있는지 (solo일 때는 오른쪽이나 다른 게임패드)
 *   side: 오른쪽 조이콘을 가로로 눕혀 쥐는 게임용 { buttons, axes }. 번호는 크롬이 한 쪽 조이콘에 매기는 것과 같음 (모션 연결일 때만)
 *
 *   hands: { L, R }  양손에 하나씩 쥐는 게임용. 모션이 연결된 조이콘마다 { a, b, va, vb }, 없으면 null
 *     age는 마지막 움직임 값이 온 지 지난 시간 (ms)
 *   links: { L, R }  '' 연결 안 됨, 'wait' 움직임 신호를 켜는 중, 'sleep' 아무 신호가 없음(잠듦),
 *                    'stuck' 버튼은 되는데 움직임 신호가 끝내 안 켜짐, 'on' 움직임까지 들어옴
 *     a 왼쪽 +, b 위쪽 + (도).  va, vb는 끝이 그 방향으로 움직이는 빠르기 (도/초).  JoyCon.centerHands()로 지금 방향을 정면으로 맞춤
 */
(function(){
  const NINTENDO = 0x057e, LEFT = 0x2006, RIGHT = 0x2007;
  const opt = Object.assign({ gyroScale: 1, flipYaw: false, flipPitch: false, stickYawSpeed: 60, stickPitchSpeed: 40 },
    (window.HUB_CONFIG || {}).joycon);
  const DEAD = .35, STALE_MS = 1500;
  const pads = new Map();                 // HIDDevice → 상태
  let yaw = 0, pitch = 0, left = false;  // left: 마지막에 누른 조이콘이 왼쪽인지
  let active = null;                      // 조준에 쓰는 조이콘 (두 개를 연결했을 때 서로 섞이지 않게)
  let solo = false;                       // 오른쪽 조이콘만 쓰는 중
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
  const heard = new WeakSet();
  async function open(dev){
    if (dev.vendorId !== NINTENDO || (dev.productId !== LEFT && dev.productId !== RIGHT)) return;
    if (!dev.opened) await dev.open();
    if (pads.has(dev)) return;                                       // 신호가 없으면 poll이 이미 다시 켜고 있음
    pads.set(dev, { left: dev.productId === LEFT, at: -1e9, imuAt: -1e9, setupAt: 0, since: performance.now(), tries: 0, keys: new Set(), sx: 0, sy: 0,
                    up: null, bias: [0, 0, 0], win: [], q: null, va: 0, vb: 0, n: 0, hand: null });
    if (!heard.has(dev)){
      heard.add(dev);
      dev.addEventListener('inputreport', e => { const st = pads.get(dev); if (st && e.reportId === 0x30) onReport(st, e.data); });
    }
    wake(dev, pads.get(dev));
  }
  // 켜는 명령은 블루투스에서 사라지기도 하고, 브라우저가 자이로를 도로 끄기도 하므로 값이 들어올 때까지 poll에서 다시 부름
  async function wake(dev, st){
    st.setupAt = performance.now(); st.tries++;
    try{
      if (st.tries % 4 === 0 && dev.opened) await dev.close();       // 여러 번 켜도 안 되면 닫았다가 다시 엶
      if (!dev.opened) await dev.open();
      await setup(dev);
    }catch(e){}
  }
  // 허용해 둔 조이콘은 저절로 엶. 막 연결된 직후에는 열기에 실패하기도 해서 몇 번 더 해봄
  async function autoOpen(dev){
    for (let i = 0; i < 6; i++){
      try{ await open(dev); return; }catch(e){ console.warn('[JoyCon]', e); }
      await wait(500 * (i + 1));
    }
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
      // 눕혀 쥐면 A 아래, X 오른쪽, B 왼쪽, Y 위. 그다음 SL SR, ZR, R, +, 스틱 누르기
      st.side = [r & 8, r & 2, r & 4, r & 1, r & 32, r & 16, 0, r & 128, r & 64, m & 2, m & 4].map(Boolean);
    }
    const o = st.left ? 5 : 8;
    const x = d.getUint8(o) | (d.getUint8(o + 1) & 15) << 8, y = d.getUint8(o + 1) >> 4 | d.getUint8(o + 2) << 4;
    if (!st.mid) st.mid = Math.hypot(x - 2048, y - 2048) < 500 ? [x, y] : [2048, 2048];   // 연결할 때 위치를 가운데로
    st.sx = clamp((x - st.mid[0]) / 1300, -1, 1);
    st.sy = clamp((y - st.mid[1]) / 1300, -1, 1);
    st.keys = k;
    if (!(solo && st.left) && (k.size || Math.hypot(st.sx, st.sy) > .5)) active = st;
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

  /* 양손 게임용: 조이콘 하나의 방향을 세계 좌표(앞 = 화면 쪽, 왼쪽, 위)로 따로 계산.
     칼처럼 세워 쥐어도 되도록 "끝이 어디로 움직이는지"로 휘두른 방향을 냄 */
  const mul = (p, q) => [p[0]*q[0]-p[1]*q[1]-p[2]*q[2]-p[3]*q[3], p[0]*q[1]+p[1]*q[0]+p[2]*q[3]-p[3]*q[2],
                         p[0]*q[2]-p[1]*q[3]+p[2]*q[0]+p[3]*q[1], p[0]*q[3]+p[1]*q[2]-p[2]*q[1]+p[3]*q[0]];
  const norm = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); };
  const turn = (q, v) => mul(mul(q, [0, ...v]), [q[0], -q[1], -q[2], -q[3]]).slice(1);
  function heading(q){                                              // 정면에서 왼쪽으로 얼마나 돌아가 있는지 (라디안)
    const f = turn(q, [1, 0, 0]), u = turn(q, [0, 0, 1]), c = Math.hypot(f[0], f[1]);
    return Math.atan2(f[1] * c - u[1] * f[2], f[0] * c - u[0] * f[2]);
  }
  const spin = (q, r) => norm(mul([Math.cos(r / 2), 0, 0, Math.sin(r / 2)], q));   // 위쪽 축으로 r만큼 돌림
  function trackHand(st, w, acc, len, dt){
    const RAD = Math.PI / 180, up = acc.map(n => n / (len || 1));
    if (!st.q){
      if (len < .5) return;
      st.q = norm([1 + up[2], up[1], -up[0], 0]); st.q = spin(st.q, -heading(st.q));
    }
    st.q = norm(mul(st.q, [1, ...w.map(n => n * RAD * dt / 2)]));
    if (Math.abs(len - 1) < .12 && Math.hypot(...w) < 80){          // 천천히 움직일 때만 중력으로 기울기를 바로잡음
      const g = turn(st.q, up); st.q = norm(mul([1, g[1] * .005, -g[0] * .005, 0], st.q));
    }
    st.q = spin(st.q, -heading(st.q) * dt / 15);                    // 평소에 향하는 쪽을 정면으로 조금씩 되돌려 흘러감을 막음
    const f = turn(st.q, [1, 0, 0]), v = turn(st.q, [0, w[2], -w[1]]), c = Math.max(.15, Math.sqrt(1 - f[1] * f[1]));
    st.va += v[1] / c; st.vb += (f[0] * v[2] - f[2] * v[0]) / c; st.n++;
    st.f = f;
  }
  function readHand(st){
    if (st.n){
      const fy = opt.flipYaw ? -1 : 1, fp = opt.flipPitch ? -1 : 1, D = 180 / Math.PI, f = st.f;
      st.hand = { a: Math.asin(clamp(f[1], -1, 1)) * D * fy, b: Math.atan2(f[2], f[0]) * D * fp, va: st.va / st.n * fy, vb: st.vb / st.n * fp };
      st.va = st.vb = st.n = 0;
    }
    return st.hand;
  }

  function readMotion(st, d){
    if (!(solo && st.left) && (!active || performance.now() - active.at > STALE_MS)) active = st;
    const RAD = Math.PI / 180, dt = .005, s = st.left ? 1 : -1;      // 오른쪽 조이콘은 센서가 뒤집혀 있음
    for (let i = 0; i < 3; i++){
      const o = 12 + i * 12, v = n => d.getInt16(o + n * 2, true);
      // 축: 앞(어깨 버튼 쪽), 왼쪽, 위(버튼 면)
      const acc = [v(0), s * v(1), s * v(2)].map(n => n / 4096);
      const w = removeBias(st, [v(3), s * v(4), s * v(5)].map(n => n * .06103 * opt.gyroScale));
      const len = Math.hypot(...acc);
      if (len < .1) continue;                                      // 자이로가 꺼져 있으면 0만 옴
      st.imuAt = st.at; st.tries = 0;
      trackHand(st, w, acc, len, dt);
      if (!st.up){ if (len < .5) continue; st.up = acc.map(n => n / len); }
      // 위쪽 방향을 자이로로 돌리고, 가만히 있을 때만 중력으로 조금씩 바로잡음
      const u = st.up, r = w.map(n => n * RAD * dt);
      let n = [u[0] - (r[1]*u[2] - r[2]*u[1]), u[1] - (r[2]*u[0] - r[0]*u[2]), u[2] - (r[0]*u[1] - r[1]*u[0])];
      if (Math.abs(len - 1) < .15) n = n.map((c, j) => c + (acc[j] / len - c) * .02);
      const nl = Math.hypot(...n) || 1; st.up = n = n.map(c => c / nl);
      // 손목이 돌아가 있어도 화면의 좌우·상하로 나눔
      if (st !== active) continue;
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
    hid.getDevices().then(l => l.forEach(autoOpen)).catch(() => {});
    hid.addEventListener('connect', e => autoOpen(e.device));
    hid.addEventListener('disconnect', e => pads.delete(e.device));
  }

  /* ---------- Gamepad API ---------- */
  // 크롬은 조이콘 한 쪽을 가로로 쥔 것으로 보고 버튼·스틱을 돌려서 주므로, 세워 쥔 방향으로 되돌림
  const isPair = id => /joy-con|200e/i.test(id) && !/\([lr]\)|200[67]/i.test(id);      // 크롬은 양쪽을 다 연결하면 'Joy-Con L+R' 하나로 묶어서 줌
  function readGamepad(g, keys){
    const id = (g.id || '').toLowerCase(), B = i => !!(g.buttons[i] && g.buttons[i].pressed);
    const nin = /057e|joy-con|nintendo|pro controller/.test(id);
    let map = nin ? { A: [1, 7], B: [0], CAL: [3] } : { A: [0, 7], B: [1], CAL: [3] };
    let x = g.axes[0] || 0, y = g.axes[1] || 0;
    if (solo && isPair(id)){                       // 두 개가 하나로 묶여 있으면 오른쪽 절반만
      for (const k in map) if (map[k].some(B)) keys.add(k);
      if (B(9)) keys.add('HOME');
      return [g.axes[2] || 0, -(g.axes[3] || 0)];
    }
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
    const now = performance.now(), keys = new Set(), hands = { L: null, R: null }, links = { L: '', R: '' };
    let sx = 0, sy = 0, motion = false, connected = false, ready = false, lying = null, leftHome = false;
    const stick = (x, y) => { if (Math.hypot(x, y) > Math.hypot(sx, sy)){ sx = x; sy = y; } };
    for (const [dev, st] of pads){
      const side = st.left ? 'L' : 'R', moving = now - st.imuAt < STALE_MS;
      if (moving) st.since = now;
      else if (now - st.setupAt > (st.tries < 4 ? 700 : STALE_MS)) wake(dev, st);           // 움직임 값이 안 오면 다시 켬
      const h = moving && readHand(st), lost = now - st.since;                             // lost: 움직임 값 없이 지난 시간
      if (h){ h.age = now - st.imuAt; hands[side] = h; links[side] = 'on'; }
      else if (links[side] !== 'on') links[side] = now - st.at > STALE_MS && lost > 2500 ? 'sleep' : lost > 7000 ? 'stuck' : 'wait';
      if (now - st.at < STALE_MS){
        motion = connected = true;
        if (solo && st.left){ leftHome = st.keys.has('HOME'); continue; }
        ready = true; if (!st.left) lying = { buttons: st.side, axes: [st.sy, st.sx] };
        st.keys.forEach(k => keys.add(k)); stick(st.sx, st.sy); if (st.keys.size) left = st.left;
      }
    }
    let list = [];
    try{ list = [...navigator.getGamepads()]; }catch(e){}
    for (const g of list){
      if (!g || !g.connected) continue;
      const isL = /joy-con \(l\)|2006/i.test(g.id), isR = /joy-con \(r\)|2007/i.test(g.id);
      if (isL !== isR ? hands[isL ? 'L' : 'R'] : (solo && isPair(g.id) ? hands.R : motion) && /057e|joy-con/i.test(g.id)) continue;   // WebHID로 이미 읽는 조이콘
      connected = true;
      if (solo && isL){ const k = new Set(); readGamepad(g, k); leftHome = leftHome || k.has('HOME'); continue; }
      const n = keys.size; ready = true; stick(...readGamepad(g, keys)); if (keys.size > n) left = isL;
    }
    if (leftHome && !ready) keys.add('HOME');                        // 왼쪽만 켜져 있어도 홈으로는 나갈 수 있게
    const mag = Math.hypot(sx, sy);
    if (mag > DEAD){
      const f = Math.min(1, (mag - DEAD) / (1 - DEAD)) / mag;
      yaw -= sx * f * opt.stickYawSpeed * dt;
      pitch = clamp(pitch + sy * f * opt.stickPitchSpeed * dt, -80, 80);
      if (sx > .5) keys.add('RIGHT'); if (sx < -.5) keys.add('LEFT');
      if (sy > .5) keys.add('UP');    if (sy < -.5) keys.add('DOWN');
    }
    return { connected, ready, motion, left, side: lying, links, keys, a: ((yaw % 360) + 360) % 360, b: pitch, hands };
  }

  window.JoyCon = {
    poll,
    canMotion: !!hid,
    solo(on){                              // 게임을 켜고 끌 때 부름
      solo = on; if (!on) return;
      left = false;
      if (active && active.left) active = [...pads.values()].find(s => !s.left) || null;
    },
    recenter(){ yaw = 0; pitch = 0; },
    centerHands(){ for (const st of pads.values()) if (st.q) st.q = spin(st.q, -heading(st.q)); },
    has: side => [...pads.values()].some(s => s.left === (side === 'L')),
    // 사용자가 클릭했을 때만 부를 수 있음 (브라우저 규칙). side를 'L'이나 'R'로 주면 그쪽만 목록에 나옴
    async request(side){
      const ids = side ? [side === 'L' ? LEFT : RIGHT] : [LEFT, RIGHT];
      const got = await hid.requestDevice({ filters: ids.map(productId => ({ vendorId: NINTENDO, productId })) });
      for (const d of got) await open(d).catch(() => wait(600).then(() => open(d)));
      return got.length ? (got[0].productId === LEFT ? 'L' : 'R') : '';      // 고른 조이콘이 어느 쪽인지
    }
  };
})();
