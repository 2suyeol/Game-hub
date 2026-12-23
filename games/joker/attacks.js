/*
 * attacks.js — 조커를 뒤집었을 때 카드에서 튀어나와 때리는 장면들
 *
 * 하나하나가 { text, dur, hit, mess, screen, draw } 로 되어 있음. 새 장면은 목록에 하나 더 넣으면 저절로 섞여 나옴
 *   text  자막(연습에서만)            dur  전체 길이(ms)   hit  맞는 순간(ms). 소리와 하트가 깎이는 때
 *   kick  딜러 머리가 밀려나는 정도 (x, y, 기울기, 눌림)
 *   mess  딜러 가면에 남는 자국   screen  내가 맞았을 때 화면에 남는 자국
 *   draw(c, q, E)  q: 지난 시간(ms), E: { me: 내가 맞는지, x, y: 카드 가운데, tx, ty: 맞는 곳, t: 초 }
 */
(function(){
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const at = (q, a, b) => clamp((q - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
  const out = k => 1 - (1 - k) ** 3, inn = k => k * k * k, back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
  const circle = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const line = (c, pts, w, s) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); };
  // 카드에서 나와 맞는 곳까지 날아가는 길. 나를 향하면 화면 앞으로 다가오면서 커짐
  function fly(E, k, lift){
    const e = E.me ? inn(k) : k;
    return { x: mix(E.x, E.tx, k), y: mix(E.y, E.ty, k) - Math.sin(k * Math.PI) * lift, s: E.me ? mix(.55, 7, e) : mix(.7, 1.05, k) };
  }

  /* ---------- 망치 든 조커 ---------- */
  function mallet(c, x, y, a, s){                                    // (x, y)를 쥐고 a 방향으로 뻗음
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    line(c, [[-6, 0], [46, 0]], 6, '#8f5d12'); line(c, [[-6, -1], [46, -1]], 3, '#f2bd3d');
    c.fillStyle = '#7d1230'; c.fillRect(38, -22, 26, 44); c.fillStyle = '#e8365d'; c.fillRect(38, -22, 20, 44); c.fillStyle = '#ffd84d'; c.fillRect(36, -26, 30, 8); c.fillRect(36, 18, 30, 8);
    c.fillStyle = '#ffb3c6'; c.fillRect(41, -15, 4, 30); c.restore();
  }
  function joker(c, x, y, s, a, laugh){                              // 카드 위로 솟은 조커. a: 망치 각도
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#5b2a86'; c.beginPath(); c.moveTo(-24, 60); c.quadraticCurveTo(-24, 20, 0, 18); c.quadraticCurveTo(24, 20, 24, 60); c.fill();
    c.fillStyle = '#e0a52e'; c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(24, 20, 24, 60); c.lineTo(0, 60); c.fill();
    c.fillStyle = '#f4ecd8'; for (let i = -2; i <= 2; i++){ c.beginPath(); c.arc(i * 8, 24 + (i & 1 ? 1 : -1), 6, 0, TAU); c.fill(); }
    const hx = 26, hy = 22; line(c, [[14, 34], [hx, hy]], 9, '#8b1f55'); line(c, [[-16, 36], [-28, 28]], 9, '#8b1f55'); circle(c, -30, 26, 6, '#f0e9d8');
    Scene.mask(c, 0, 0, .9, laugh); mallet(c, hx, hy, a, 1); circle(c, hx, hy, 6.5, '#f0e9d8');
    c.restore();
  }
  const hammer = {
    text: '조커가 튀어나와 망치로 내리쳤어요!', dur: 1500, hit: 900, mess: 'bump', screen: 'crack', shift: -46, kick: { x: -3, y: 20, r: -.16, sq: .42 }, sound: 'bonk', start: 'pop',
    draw(c, q, E){
      const up = back(at(q, 60, 380)), wind = out(at(q, 420, 760)), slam = inn(at(q, 780, 900)), rest = at(q, 960, 1180), away = inn(at(q, 1220, 1480));
      const s = E.me ? mix(.95, 1.5, out(at(q, 60, 800))) : .95, h = up * (1 - away);
      const x = E.me ? E.x : mix(E.x, E.tx - 62, h), y = E.me ? E.y + 26 - up * 87 + away * 150 : mix(E.y + 26, E.ty - 4, h) + wind * (1 - slam) * -8;
      const a = mix(mix(mix(-1.6, -2.5, wind), E.me ? 1.35 : -.5, slam), E.me ? 1.1 : -1.5, rest * .7);
      c.save(); c.beginPath(); c.rect(-60, -200, 600, E.y + 30 + 200); c.clip();
      if (!E.me) spring(c, E.x, E.y + 18, x, y + 52, 13, 10);        // 딜러 머리까지 닿게 스프링을 타고 솟아오름
      joker(c, x, y, s * (.4 + .6 * clamp(up)), a, true); c.restore();
      if (E.me && q > 800){ const k = inn(at(q, 800, 900)); if (q < 1160){ c.save(); c.globalAlpha = 1 - at(q, 1040, 1160); mallet(c, mix(E.x + 60, 240, k), mix(E.y - 40, 330, k), -Math.PI / 2, mix(1.4, 4.6, k)); c.restore(); } }
    }
  };

  /* ---------- 당구공 ---------- */
  function eight(c, x, y, r, a){
    circle(c, x, y, r, '#17131c'); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    const ox = Math.sin(a) * r * .5; circle(c, x + ox, y - r * .1, r * .48, '#f4ecd8');
    c.fillStyle = '#17131c'; circle(c, x + ox, y - r * .24, r * .15, '#17131c'); circle(c, x + ox, y + r * .06, r * .19, '#17131c'); circle(c, x + ox, y - r * .24, r * .06, '#f4ecd8'); circle(c, x + ox, y + r * .06, r * .08, '#f4ecd8');
    c.restore(); c.globalAlpha *= .8; c.fillStyle = '#8f86a0'; c.beginPath(); c.ellipse(x - r * .42, y - r * .55, r * .24, r * .13, -.7, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  const ball = {
    text: '카드에서 당구공이 튀어나왔어요!', dur: 1250, hit: 640, mess: 'bump', screen: 'crack', kick: { x: 14, y: -10, r: .5, sq: 0 }, sound: 'bonk', start: 'launch',
    draw(c, q, E){
      if (q < 60) return;
      if (q < this.hit){ const p = fly(E, at(q, 60, this.hit), E.me ? 46 : 26); eight(c, p.x, p.y, 13 * p.s, q / 90); return; }
      const k = (q - this.hit) / 1000;                               // 맞고 튕겨 나감
      if (E.me) eight(c, E.tx + 30 * k, E.ty - 60 * k + 900 * k * k, 13 * mix(7, 5, clamp(k * 2)), this.hit / 90 - k * 5);
      else eight(c, E.tx + 210 * k, E.ty - 190 * k + 640 * k * k, 13.6, k * 16);
    }
  };

  /* ---------- 스프링 주먹 ---------- */
  function fist(c, x, y, s, a){
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    c.fillStyle = '#f0e9d8'; c.fillRect(-8, 9, 16, 9); c.fillStyle = '#c12447'; c.fillRect(-8, 12, 16, 2);
    c.fillStyle = '#a3132c'; c.beginPath(); c.roundRect(-14, -14, 28, 25, 11); c.fill(); c.fillStyle = '#e8365d'; c.beginPath(); c.roundRect(-14, -15, 25, 23, 10); c.fill();
    c.fillStyle = '#e8365d'; c.beginPath(); c.roundRect(-19, -5, 13, 15, 6); c.fill(); c.strokeStyle = '#7d1230'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-6, -4); c.quadraticCurveTo(-8, 5, -13, 8); c.stroke();
    c.fillStyle = '#ffb3c6'; c.beginPath(); c.ellipse(1, -9, 6, 2.6, -.2, 0, TAU); c.fill(); c.restore();
  }
  function spring(c, x0, y0, x1, y1, w0, w1){
    const n = 14, dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, pts = [];
    for (let i = 0; i <= n; i++){ const k = i / n, w = mix(w0, w1, k) * (i === 0 || i === n ? 0 : i % 2 ? 1 : -1); pts.push([x0 + dx * k - dy / d * w, y0 + dy * k + dx / d * w]); }
    line(c, pts, mix(4.6, 7, w1 / 30), '#4a4d58'); line(c, pts, mix(2.2, 3.4, w1 / 30), '#d5d8e0');
  }
  const glove = {
    text: '스프링 주먹이 튀어나왔어요!', dur: 1350, hit: 560, mess: 'bump', screen: 'crack', kick: { x: 5, y: -22, r: .3, sq: -.2 }, sound: 'punch', start: 'boing',
    draw(c, q, E){
      const peek = back(at(q, 40, 240)) * .16, go = at(q, 360, this.hit) ** 2, pull = inn(at(q, 900, 1300)), k = clamp((peek + (1 - peek) * go) * (1 - pull)), wob = q > this.hit ? Math.sin((q - this.hit) / 34) * Math.exp(-(q - this.hit) / 170) * 9 : 0;
      const x = mix(E.x, E.tx, k) + wob, y = mix(E.y, E.ty + (E.me ? 0 : 6), k), s = E.me ? mix(.8, 5.4, inn(k)) : mix(.8, 1.15, k);
      spring(c, E.x, E.y, x, y + 14 * s, 9, E.me ? mix(9, 34, inn(k)) : 7); fist(c, x, y, s, E.me ? wob * .01 : .12);
    }
  };

  /* ---------- 크림 파이 ---------- */
  function pie(c, x, y, r, a){
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1, .82);
    circle(c, 0, 0, r, '#8a5a2a'); circle(c, 0, 0, r * .93, '#d59a4a'); circle(c, 0, 0, r * .82, '#fff6e2');
    for (let i = 0; i < 7; i++) circle(c, Math.cos(i * TAU / 7) * r * .52, Math.sin(i * TAU / 7) * r * .52, r * .22, i % 2 ? '#ffffff' : '#f3e2c2');
    circle(c, 0, 0, r * .2, '#e8365d'); c.restore();
  }
  const pies = {
    text: '카드에서 크림 파이가 날아왔어요!', dur: 1250, hit: 680, mess: 'cream', screen: 'cream', kick: { x: 0, y: -12, r: .22, sq: 0 }, sound: 'splat', start: 'whoosh',
    draw(c, q, E){
      if (q < 60) return;
      if (q < this.hit){ const p = fly(E, at(q, 60, this.hit), E.me ? 60 : 34); pie(c, p.x, p.y, 15 * p.s, q / 110); return; }
      const k = (q - this.hit) / 1000;
      if (!E.me) pie(c, E.tx + 6, E.ty + 14 + 420 * k * k, 12, .4 + k * 3);      // 접시만 미끄러져 떨어짐
      for (let i = 0; i < 16; i++){ const a = i * 2.4, v = (60 + (i * 37) % 90) * (E.me ? 2.4 : 1); circle(c, E.tx + Math.cos(a) * v * k * 2, E.ty + Math.sin(a) * v * k * 2 + 260 * k * k, (E.me ? 9 : 4) * (1 - k), '#fff6e2'); }
    }
  };

  /* ---------- 폭탄 ---------- */
  function bombAt(c, x, y, r, fuse, red, t){
    circle(c, x, y, r, red ? '#b3203c' : '#1c1722'); c.fillStyle = red ? '#ffb3c6' : '#6a6178'; c.beginPath(); c.ellipse(x - r * .4, y - r * .45, r * .24, r * .14, -.7, 0, TAU); c.fill();
    c.fillStyle = '#3a3344'; c.fillRect(x - r * .26, y - r * 1.22, r * .52, r * .34);
    const n = 6 * fuse + 1.5, p = []; for (let i = 0; i <= n; i++) p.push([x + i * r * .16, y - r * 1.2 - Math.sin(i * .55) * r * .5]); line(c, p, Math.max(1.4, r * .12), '#d9cba8');
    const [fx, fy] = p[p.length - 1]; for (let i = 0; i < 6; i++){ const a = i + t * 21; line(c, [[fx, fy], [fx + Math.cos(a) * r * .42, fy + Math.sin(a) * r * .42]], 1.4, i % 2 ? '#ffe07a' : '#ff8a2a'); }
  }
  function boom(c, x, y, k, big){
    if (k >= 1) return; const R = big * out(k), n = 12;
    c.save(); c.globalAlpha = 1 - inn(k);
    for (const [m, f] of [[1, '#d8274f'], [.8, '#ff8a2a'], [.56, '#ffe07a'], [.3, '#ffffff']]){ c.fillStyle = f; c.beginPath(); for (let i = 0; i < n * 2; i++){ const a = i * Math.PI / n + k, r = R * m * (i % 2 ? .66 : 1); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); }
    c.restore();
    for (let i = 0; i < 9; i++){ const a = i * .7 + .3, d = R * (.5 + .5 * k); c.globalAlpha = (1 - k) * .75; circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d * .7 - 34 * k, big * .26 * (.5 + k), i % 2 ? '#4a4250' : '#2f2936'); } c.globalAlpha = 1;
  }
  const bomb = {
    text: '카드에서 폭탄이 나와 터졌어요!', dur: 1750, hit: 1180, mess: 'soot', screen: 'soot', kick: { x: 8, y: -26, r: .5, sq: 0 }, sound: 'boom', start: 'fuse',
    draw(c, q, E){
      const x1 = E.me ? 240 : E.tx + 2, y1 = E.me ? 196 : E.ty + 34, k = at(q, 40, 460), hop = Math.abs(Math.sin(at(q, 460, 700) * Math.PI)) * 9;
      if (q < this.hit){ const x = mix(E.x, x1, k), y = mix(E.y, y1, k) - Math.sin(k * Math.PI) * 46 - hop, r = (E.me ? mix(11, 34, out(at(q, 40, 1100))) : 12) * (1 + (q > 900 ? Math.sin(q / 26) * .09 : 0)); bombAt(c, x, y, r, 1 - at(q, 300, this.hit), q > 700 && (q / 90 | 0) % 2, E.t); }
      else boom(c, x1, E.me ? 160 : y1 - 16, at(q, this.hit, this.dur), E.me ? 260 : 74);
    }
  };

  /* ---------- 카드 폭풍 ---------- */
  const storm = {
    text: '카드 폭풍이 몰아쳤어요!', dur: 1500, hit: 960, mess: 'plaster', screen: 'cards', kick: { x: -14, y: -4, r: -.4, sq: 0 }, sound: 'slap', start: 'flurry',
    draw(c, q, E){
      for (let i = 0; i < 20; i++){
        const k = at(q, 60 + i * 34, 60 + i * 34 + 470); if (k <= 0 || k >= 1) continue;
        const spin = i * 1.9 + k * 6, rad = Math.sin(k * Math.PI) * (E.me ? 120 : 52), e = E.me ? inn(k) : k, ex = E.me ? 240 + Math.cos(i * 2.4) * 190 : E.tx + (i % 5 - 2) * 7, ey = E.me ? 135 + Math.sin(i * 2.4) * 110 : E.ty + (i % 4 - 1.5) * 8;
        Scene.drawCard(mix(E.x, ex, e) + Math.cos(spin) * rad, mix(E.y, ey, e) + Math.sin(spin) * rad * .45, E.me ? mix(.16, 1.5, e) : mix(.14, .24, k), i % 3 ? 0 : 1, i % 2 === 0, spin * 1.3);
      }
    }
  };

  /* ---------- 맞은 자국 ---------- */
  // 딜러 가면 위(가면 가운데가 0,0). a: 1에서 0으로 옅어짐
  const MESS = {
    bump(c, a, t){                                                   // 혹과 빙글빙글 도는 별
      const s = Math.min(1, a * 2.4); c.fillStyle = '#e88a94'; c.beginPath(); c.ellipse(9, -27 - 5 * s, 9 * s, 9 * s, .2, 0, TAU); c.fill(); circle(c, 7, -33 * s, 2.4 * s, '#ffd3d8');
      line(c, [[4, -30], [12, -25]], 3, '#f4ecd8'); line(c, [[6, -24], [11, -31]], 3, '#f4ecd8');
      for (let i = 0; i < 4; i++){ const g = t * 5 + i * TAU / 4, x = Math.cos(g) * 34, y = -34 + Math.sin(g) * 8; c.fillStyle = '#ffe07a'; c.beginPath(); for (let j = 0; j < 10; j++){ const b = j * Math.PI / 5 - Math.PI / 2, r = (j % 2 ? 2 : 4.8) * s; c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } c.fill(); }
    },
    cream(c, a){
      const d = (1 - a) * 16; c.globalAlpha = Math.min(1, a * 3);
      for (const [x, y, r] of [[0, -4, 17], [-13, -12, 10], [13, -11, 11], [-12, 7, 9], [12, 8, 10], [0, 13, 9], [2, -20, 9]]) circle(c, x, y, r, '#fff6e2');
      for (const [x, y, l] of [[-12, 12, 9], [-2, 18, 14], [9, 15, 8], [15, 6, 11]]) line(c, [[x, y], [x, y + l * .4 + d]], 6, '#fff6e2');
      circle(c, -5, -9, 6, '#ffffff'); circle(c, 8, 1, 4, '#f0dcb8'); circle(c, -9, -6, 3, '#120b14'); circle(c, 9, -6, 3, '#120b14'); circle(c, 0, 1, 4, '#e8365d'); c.globalAlpha = 1;
    },
    soot(c, a, t){
      c.globalAlpha = Math.min(1, a * 3) * .86; for (const [x, y, r] of [[0, 0, 17], [-10, -14, 12], [11, -13, 12], [-9, 13, 10], [9, 13, 10], [0, 20, 7]]) circle(c, x, y, r, '#1a141d'); c.globalAlpha = 1;
      for (const s of [-1, 1]){ circle(c, s * 9, -5, 6, '#f4ecd8'); circle(c, s * 9, -5, 2, '#120b14'); } line(c, [[-7, 13], [-2, 10], [3, 13], [8, 10]], 2.4, '#f4ecd8');
      for (let i = 0; i < 3; i++){ const k = (t * .8 + i / 3) % 1; c.globalAlpha = (1 - k) * .7 * Math.min(1, a * 3); circle(c, (i - 1) * 12 + Math.sin(t * 3 + i) * 3, -30 - k * 30, 4 + k * 6, '#8a8290'); } c.globalAlpha = 1;
    },
    plaster(c, a){
      c.globalAlpha = Math.min(1, a * 3); line(c, [[-17, -16], [-7, -9]], 1.6, '#c12447'); line(c, [[6, 10], [15, 5]], 1.6, '#c12447'); line(c, [[-13, 6], [-6, 12]], 1.6, '#c12447');
      for (const [x, y, r] of [[12, -14, .5], [-11, 2, -.6]]){ c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = '#f0c69a'; c.beginPath(); c.roundRect(-9, -3.4, 18, 6.8, 3.4); c.fill(); c.fillStyle = '#d99f6c'; c.fillRect(-3, -3.4, 6, 6.8); c.restore(); } c.globalAlpha = 1;
      Scene.drawCard(16, -30, .22, 0, false, .7);
    }
  };
  // 내 화면 위. a: 1에서 0으로
  const SCREEN = {
    crack(c, a, seed){
      c.save(); c.globalAlpha = Math.min(1, a * 1.8); const x = 240, y = 128, arms = 11;
      for (let i = 0; i < arms; i++){ const g = i * TAU / arms + seed, p = [[x, y]]; for (let j = 1; j <= 4; j++){ const d = j * 34 + ((i * 13 + j * 7) % 5) * 5, w = Math.sin(i * 5 + j * 3 + seed) * .17; p.push([x + Math.cos(g + w) * d * 1.3, y + Math.sin(g + w) * d]); } line(c, p, 2.6, '#1b1420'); line(c, p, 1.2, '#f6f2ff');
        if (i % 2){ const q = i * TAU / arms + seed, n = q + TAU / arms, d = 44 + i * 6; line(c, [[x + Math.cos(q) * d * 1.3, y + Math.sin(q) * d], [x + Math.cos(n) * d * 1.2, y + Math.sin(n) * d]], 1.2, '#e6e0f4'); } }
      circle(c, x, y, 7, '#f6f2ff'); c.restore();
    },
    cream(c, a, seed){
      c.save(); c.globalAlpha = Math.min(1, a * 2.2); const d = (1 - a) * 90;
      for (let i = 0; i < 15; i++){ const g = i * 2.4 + seed, m = 14 + (i * 29) % 120, x = 240 + Math.cos(g) * m * 1.35, y = 118 + Math.sin(g) * m * .8, r = 16 + (i * 17) % 30; circle(c, x, y, r, i % 4 ? '#fff6e2' : '#ffffff'); if (i % 2) line(c, [[x, y], [x, y + r * .6 + d * (.5 + i % 3 * .3)]], 9 + i % 4 * 3, '#fff6e2'); }
      circle(c, 250, 112 + d * .4, 11, '#e8365d'); circle(c, 246, 108 + d * .4, 3, '#ffb3c6'); c.restore();
    },
    soot(c, a, seed){
      c.save(); c.globalAlpha = Math.min(1, a * 1.6) * .9; for (let i = 0; i < 22; i++){ const g = i * TAU / 22 + seed, x = 240 + Math.cos(g) * 235, y = 135 + Math.sin(g) * 140; circle(c, x, y, 40 + (i * 23) % 34, i % 3 ? '#17111a' : '#2a222e'); } c.restore();
    },
    cards(c, a, seed){
      c.save(); c.globalAlpha = Math.min(1, a * 2.4); const d = (1 - a) ** 2 * 260;
      for (const [x, y, r, v, j] of [[120, 92, -.4, .7, 1], [342, 70, .5, 1, 0], [262, 168, .12, .5, 1], [400, 176, -.7, 1.3, 0], [60, 196, .8, 1.1, 0]]) Scene.drawCard(x, y + d * v, 1.05, 1, !!j, r + seed * .1);
      c.restore();
    }
  };

  const LIST = { hammer, ball, glove, pie: pies, bomb, storm };
  let bag = [], last = null;
  // 여섯 가지가 한 번씩 다 나온 뒤에 다시 섞임. 같은 것이 연달아 나오지 않음
  function next(){
    if (!bag.length){ bag = Object.keys(LIST).sort(() => Math.random() - .5); if (bag[0] === last) bag.push(bag.shift()); }
    return last = bag.shift();
  }
  window.Attacks = { LIST, MESS, SCREEN, next, kit: { TAU, clamp, at, mix, out, inn, back, circle, line } };      // kit은 items.js도 씀
})();
