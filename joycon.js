/*
 * joycon.js — 조이콘 입력 (index.html이 불러옴)
 *
 * 두 가지 길로 읽습니다.
 *   1. WebHID  : 버튼 + 스틱 + 자이로. 크롬·엣지에서 "오른쪽 연결"로 한 번 허용하면 다음부터 자동 연결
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
 *
 *   움직여서 조준하는 게임 (과일 자르기, 오빗 디펜스): JoyCon.solo(true, true)를 부르면 스틱으로는 조준하지 않음.
 *     오른쪽 조이콘의 움직임이 안 들어오면 말없이 스틱 조준으로 넘어가지 않고 ready가 false가 됨
 *   side: 오른쪽 조이콘을 가로로 눕혀 쥐는 게임용 { buttons, axes }. 번호는 크롬이 한 쪽 조이콘에 매기는 것과 같음 (WebHID일 때만)
 *
 *   hands: { L, R }  양손에 하나씩 쥐는 게임용. 모션이 연결된 조이콘마다 { a, b, va, vb }, 없으면 null
 *     a 왼쪽 +, b 위쪽 + (도).  va, vb는 끝이 그 방향으로 움직이는 빠르기 (도/초).  JoyCon.centerHands()로 지금 방향을 정면으로 맞춤
 *     age는 마지막 움직임 값이 온 지 지난 시간 (ms)
 *   links: { L, R }  '' 고르지 않음, 'wait' 켜는 중, 'fail' 열지 못함, 'sleep' 아무 신호가 없음,
 *                    'stuck' 버튼은 되는데 움직임 신호가 끝내 안 켜짐, 'on' 움직임까지 들어옴
 *   JoyCon.report()  조이콘마다 어디까지 됐는지 (joy-check.js가 씀)
 */
(function(){
  const VERSION = +((document.currentScript || {}).src || '').split('?v=')[1] || 0;     // index.html에 적힌 v 숫자
  const NINTENDO = 0x057e, LEFT = 0x2006, RIGHT = 0x2007;
  const opt = Object.assign({ gyroScale: 1, flipYaw: false, flipPitch: false, stickYawSpeed: 60, stickPitchSpeed: 40 },
    (window.HUB_CONFIG || {}).joycon);
  const DEAD = .35, STALE_MS = 1500;
  const pads = new Map();                 // HIDDevice → 상태
  let yaw = 0, pitch = 0, left = false;  // left: 마지막에 누른 조이콘이 왼쪽인지
  let active = null;                      // 조준에 쓰는 조이콘 (두 개를 연결했을 때 서로 섞이지 않게)
  let solo = false, tilt = false;         // 오른쪽 조이콘만 쓰는 중, 그중에서도 움직임으로만 조준하는 중
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- WebHID ----------
     고르기 → 열기 → 전체 보고(0x03) → 움직임 센서(0x40). 매 프레임 tend가 모자란 것 하나를 골라 채움.
     조이콘은 명령마다 답(0x21)을 보내므로 답이 온 뒤에 다음 명령을 보냄.
     크롬도 같은 조이콘을 게임패드로 읽으려고 따로 명령을 보내는데, 그때 움직임 센서를 끔 → 꺼진 것이 보이면 바로 다시 켬 */
  const hid = navigator.hid;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let listed = !hid;                                     // listed: 허용해 둔 조이콘이 있는지 확인했는지
  // 호환 조이콘은 번호가 다르기도 해서 이름도 봄. 조이콘이 아니면 ''
  const sideOf = dev => dev.productId === LEFT ? 'L' : dev.productId === RIGHT ? 'R' : ((dev.productName || '').match(/joy-?con.*\b([lr])\b/i) || ['', ''])[1].toUpperCase();
  function add(dev, as){                                             // as: 어느 쪽인지 알 수 없는 기기를 이쪽으로 씀
    const side = sideOf(dev) || as, now = performance.now(); if (side !== 'L' && side !== 'R') return '';
    let st = pads.get(dev);
    if (!st){
      pads.set(dev, st = { left: side === 'L', at: -1e9, any: -1e9, imuAt: -1e9, zeroAt: -1e9, keys: new Set(), sx: 0, sy: 0, full: 0, len: 0, packet: 0,
                           up: null, bias: [0, 0, 0], win: [], q: null, va: 0, vb: 0, n: 0, hand: null });
      dev.addEventListener('inputreport', e => { if (pads.get(dev) === st) onInput(st, e.reportId, e.data); });
    }
    return Object.assign(st, { since: now, next: 0, tries: 0, err: '' }), side;
  }
  function onInput(st, id, d){
    const now = performance.now();
    if (now - st.any > 1000){ st.next = st.tries = 0; if (st.asked) st.answer(false); }           // 조용하던 조이콘이 깨어남 → 기다리지 않고 바로 켬
    st.any = now;
    if (id === 0x30){
      st.full++; onReport(st, d);
      if (st.asked === 0x03 || st.asked === 0x40 && st.imuAt === st.at) st.answer(true);     // 답을 놓쳤어도 결과가 보이면 된 것
    }
    else if (id === 0x21 && d.byteLength > 13 && st.asked === d.getUint8(13)) st.answer(true);
  }
  async function ask(dev, st, sub, arg){                             // 답이 오면 true. 처음에는 짧게, 되풀이할수록 오래 기다림
    const answer = new Promise(r => { st.asked = sub; st.answer = r; });
    // 앞 8바이트는 진동 없음을 뜻하는 기본값
    const sent = dev.sendReport(1, new Uint8Array([st.packet++ & 15, 0, 1, 64, 64, 0, 1, 64, 64, sub, arg]));
    const ok = await Promise.race([sent.then(() => answer), wait([500, 800][st.last === sub ? st.tries : 0] || 1500)]);
    st.asked = 0; return !!ok;
  }
  function tend(dev, st, now){
    if (st.busy || now < st.next) return;
    const todo = !dev.opened ? 'open' : now - st.at > 700 ? 0x03 : !st.woke || st.zeroAt > st.imuAt ? 0x40 : st.lit ? 0 : 0x30;
    if (todo) serve(dev, st, todo);
  }
  async function serve(dev, st, todo){
    let ok = false; st.busy = true;
    try{
      if (todo === 'open'){ await Promise.race([dev.open(), wait(6000)]); st.lit = st.woke = false; ok = true; }      // woke: 연 뒤에 움직임 센서를 한 번은 켰는지
      else { ok = await ask(dev, st, todo, todo === 0x03 ? 0x30 : 1); if (todo === 0x30) st.lit = true; if (todo === 0x40 && ok) st.woke = true; }   // 0x30: 1번 불
      st.err = '';
    }catch(e){ st.err = `${e.name}: ${e.message}`; }
    st.tries = todo === st.last ? st.tries + 1 : 1; st.last = todo;  // 같은 일을 되풀이할수록 천천히
    st.next = performance.now() + Math.min(2000, (ok ? 150 : st.tries > 3 ? 300 : 50) * st.tries); st.busy = false;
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
    // 센서가 켜져 있으면 가만히 있어도 값이 조금씩 흔들림. 똑같은 값만 계속 오면 꺼진 것
    let raw = ''; for (let i = 12; i < 48; i += 2) raw += d.getInt16(i) + ',';
    st.same = raw === st.raw ? st.same + 1 : 0; st.raw = raw;
    if (st.same > 20){ st.zeroAt = st.at; return; }
    const RAD = Math.PI / 180, dt = .005, s = st.left ? 1 : -1;      // 오른쪽 조이콘은 센서가 뒤집혀 있음
    for (let i = 0; i < 3; i++){
      const o = 12 + i * 12, v = n => d.getInt16(o + n * 2, true);
      // 축: 앞(어깨 버튼 쪽), 왼쪽, 위(버튼 면)
      const acc = [v(0), s * v(1), s * v(2)].map(n => n / 4096);
      const w = removeBias(st, [v(3), s * v(4), s * v(5)].map(n => n * .06103 * opt.gyroScale));
      const len = Math.hypot(...acc);
      if (len < .1){ st.zeroAt = st.at; continue; }                                      // 자이로가 꺼져 있으면 0만 옴
      st.imuAt = st.at; st.len = len; st.tries = 0;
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

  if (hid){
    hid.getDevices().then(l => { l.forEach(d => add(d)); listed = true; }, () => { listed = true; });
    hid.addEventListener('connect', e => add(e.device));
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
      tend(dev, st, now); if (moving) st.since = now;
      const h = moving && readHand(st), lost = now - st.since;       // lost: 움직임 값 없이 지난 시간
      if (h){ h.age = now - st.imuAt; hands[side] = h; }
      st.link = h ? 'on' : !dev.opened ? (st.tries > 2 ? 'fail' : 'wait') : now - st.any > STALE_MS && lost > 4000 ? 'sleep' : lost > 10000 ? 'stuck' : 'wait';
      if (links[side] !== 'on') links[side] = st.link;
      if (now - st.at < STALE_MS){
        motion = connected = true;
        if (solo && (st.left || tilt && !h)){ leftHome = leftHome || st.keys.has('HOME'); continue; }
        ready = true; if (!st.left) lying = { buttons: st.side, axes: [st.sy, st.sx] };
        st.keys.forEach(k => keys.add(k)); stick(st.sx, st.sy); if (st.keys.size) left = st.left;
      }
    }
    // 게임패드로도 읽으면 크롬이 조이콘의 움직임 센서를 끄므로, 오른쪽을 모션으로 읽고 있으면 묻지 않음
    let list = [];
    if (listed && links.R !== 'on' && links.R !== 'wait') try{ list = [...navigator.getGamepads()]; }catch(e){}
    for (const g of list){
      if (!g || !g.connected) continue;
      const isL = /joy-con \(l\)|2006/i.test(g.id), isR = /joy-con \(r\)|2007/i.test(g.id);
      if (isL !== isR ? hands[isL ? 'L' : 'R'] : (solo && isPair(g.id) ? hands.R : motion) && /057e|joy-con/i.test(g.id)) continue;   // WebHID로 이미 읽는 조이콘
      connected = true;
      if (solo && (isL || tilt && (isR || isPair(g.id)))){ const k = new Set(); readGamepad(g, k); leftHome = leftHome || k.has('HOME'); continue; }
      const n = keys.size; ready = true; stick(...readGamepad(g, keys)); if (keys.size > n) left = isL;
    }
    if (leftHome && !ready) keys.add('HOME');                        // 쓸 수 없는 조이콘으로도 홈으로는 나갈 수 있게
    const mag = Math.hypot(sx, sy);
    if (mag > DEAD){
      const f = Math.min(1, (mag - DEAD) / (1 - DEAD)) / mag;
      if (!(tilt && hands.R)){                                       // 움직임으로 조준하는 동안에는 스틱을 건드려도 조준이 밀리지 않음
        yaw -= sx * f * opt.stickYawSpeed * dt;
        pitch = clamp(pitch + sy * f * opt.stickPitchSpeed * dt, -80, 80);
      }
      if (sx > .5) keys.add('RIGHT'); if (sx < -.5) keys.add('LEFT');
      if (sy > .5) keys.add('UP');    if (sy < -.5) keys.add('DOWN');
    }
    return { connected, ready, motion, left, side: lying, links, keys, a: ((yaw % 360) + 360) % 360, b: pitch, hands };
  }

  window.JoyCon = {
    poll, version: VERSION,                 // 점검 화면에 나오고, 게임이 게임 센터가 예전 것인지 볼 때도 씀
    canMotion: !!hid,
    solo(on, byTilt){                      // 게임을 켜고 끌 때 부름. byTilt: 움직임으로만 조준
      solo = on; tilt = !!(on && byTilt); if (!on) return;
      left = false;
      if (active && active.left) active = [...pads.values()].find(s => !s.left) || null;
    },
    recenter(){ yaw = 0; pitch = 0; },
    centerHands(){ for (const st of pads.values()) if (st.q) st.q = spin(st.q, -heading(st.q)); },
    has: side => [...pads.values()].some(s => s.left === (side === 'L')),
    /* 조이콘 고르는 창. 사용자가 클릭했을 때만 부를 수 있고, 한 번 클릭에 하나만 고를 수 있음 (브라우저 규칙)
       side를 'L'이나 'R'로 주면 반대쪽 조이콘은 목록에서 뺌. 호환 조이콘도 나오도록 번호로 좁히지는 않음. all이면 모든 기기
       고른 쪽 'L'·'R', 안 골랐으면 '', 조이콘이 아니면 'other', 창이 뜨지도 않았으면 'blocked' */
    async request(side, all){
      const t = performance.now(), but = { exclusionFilters: [{ vendorId: NINTENDO, productId: side === 'L' ? RIGHT : LEFT }] };
      const got = await hid.requestDevice(all ? { filters: [] } : Object.assign({ filters: [{ vendorId: NINTENDO }] }, side && but));
      if (!got.length) return performance.now() - t < 200 ? 'blocked' : '';
      return got.map(d => add(d, all && side)).find(Boolean) || 'other';
    },
    // 허용한 것을 모두 지우고 처음 상태로
    async forget(){ for (const d of await hid.getDevices()){ pads.delete(d); try{ await d.forget(); }catch(e){} } },
    report: () => [...pads].map(([dev, st]) => ({ side: st.left ? 'L' : 'R', name: dev.productName, id: dev.vendorId.toString(16).padStart(4, '0') + ':' + dev.productId.toString(16).padStart(4, '0'),
      opened: dev.opened, link: st.link, full: st.full, len: st.imuAt > 0 && performance.now() - st.imuAt < STALE_MS ? st.len : 0, heard: performance.now() - st.any < STALE_MS, keys: [...st.keys], err: st.err }))
  };
})();
