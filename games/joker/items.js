/*
 * items.js — 아이템을 쓰는 장면들. 탁자 위의 아이템이 떠올라 커지고, 실제로 쓰이는 모습을 보여줌
 *
 *   dur       전체 길이(ms)
 *   이름 붙은 숫자   그 순간의 시각(ms). game.js가 소리, 자막, 하트를 여기에 맞춤
 *   draw(c, q, E)  q: 지난 시간(ms)
 *     E: { me: 내가 쓰는지, x, y: 아이템이 있던 자리, d: 카드 더미, joker: 맨 위 카드, known: 내가 이미 아는 카드인지, hx, hy: 하트 자리, t: 초 }
 */
(function(){
  const { TAU, clamp, at, mix, out, inn, back, circle, line } = Attacks.kit, V = Scene.V;
  const ell = (c, x, y, rx, ry, a = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), a, 0, TAU); };
  // 카드 더미에서 가운데로 나왔다가 돌아가는 길
  function path(E, k, x, y, big){ return [mix(E.d.x, x, k), mix(E.d.y, y, k) - Math.sin(k * Math.PI) * 14, mix(.3, big, k)]; }
  // 아이템이 떠오를 때 퍼지는 빛
  function lift(c, q, E, color){
    const k = at(q, 0, 420); if (k >= 1) return; c.save(); c.globalAlpha = 1 - k; c.strokeStyle = color; c.lineWidth = 2; ell(c, E.x, E.y + 9, 10 + 24 * out(k), 4 + 8 * out(k)); c.stroke();
    for (let i = 0; i < 6; i++){ const x = E.x + (i - 2.5) * 6, h = 34 * out(k) * (1 + (i % 3) * .3); line(c, [[x, E.y + 6 - h * .6], [x, E.y + 6 - h]], 1.6, color); } c.restore();
  }

  /* ---------- 돋보기 ---------- */
  function glass(c, x, y, r, a, inside){
    const dx = Math.cos(a), dy = Math.sin(a);
    line(c, [[x + dx * r, y + dy * r], [x + dx * r * 2.3, y + dy * r * 2.3]], r * .42, '#3d2412'); line(c, [[x + dx * r * 1.25, y + dy * r * 1.25], [x + dx * r * 2.25, y + dy * r * 2.25]], r * .26, '#a8642e'); line(c, [[x + dx * r, y + dy * r], [x + dx * r * 1.22, y + dy * r * 1.22]], r * .3, '#f0b93a');
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); if (inside) inside(); c.fillStyle = 'rgba(150,225,245,.16)'; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
    c.lineWidth = r * .24; c.strokeStyle = '#4a4d58'; ell(c, x, y, r, r); c.stroke(); c.lineWidth = r * .13; c.strokeStyle = '#dfe3ec'; ell(c, x, y, r, r); c.stroke();
    c.lineWidth = r * .1; c.strokeStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, y, r * .72, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  }
  const peek = {
    dur: 2350, see: 900,
    draw(c, q, E){
      lift(c, q, E, '#8fe0f2'); const go = out(at(q, 120, 480)), home = inn(at(q, 2080, 2340)), k = go * (1 - home), up = out(at(q, 0, 420)), fade = 1 - at(q, 2080, 2280);
      if (E.me){                                                     // 렌즈 안에서만 앞면이 비쳐 보임
        const [x, y, z] = path(E, k, 240, 146, 1.4); Scene.drawCard(x, y, z, 0, E.joker);
        const s = at(q, 480, 900), lx = q < 480 ? mix(E.x, 306, up) : mix(306, 240, out(s)) + Math.sin(q / 210) * 2, ly = q < 480 ? mix(E.y, 118, up) : mix(118, 144, out(s)) + Math.sin(s * Math.PI) * 26 + Math.cos(q / 260) * 2, r = mix(mix(8, 30, up), 41, out(s));
        c.globalAlpha = fade; glass(c, lx, ly, r * (.6 + .4 * fade), .85, () => { const m = 1.28; Scene.drawCard(lx + (x - lx) * m, ly + (y - ly) * m, z * m, 1, E.joker); }); c.globalAlpha = 1;
      } else {                                                       // 딜러가 카드를 들고 눈에 대고 봄
        const h = V.head, [x, y, z] = path(E, k, 222, 124, .56); Scene.drawCard(x, y, z, 0, E.joker, -.12 * k);
        const ex = h.x + 9, ey = h.y - 5, lx = mix(E.x, ex, up), ly = mix(E.y, ey, up), r = mix(8, 17, up); c.globalAlpha = fade;
        glass(c, lx, ly, r, .95, up < .9 ? null : () => { const w = q > this.see, d = Math.sin(q / 130) * (w ? 1 : 3); circle(c, lx, ly, r, '#cfc4ab'); c.fillStyle = '#120b14'; ell(c, lx, ly, r * .88, r * (w ? .86 : .58)); c.fill(); c.fillStyle = '#fffaf0'; ell(c, lx, ly, r * .78, r * (w ? .76 : .46)); c.fill(); circle(c, lx - 2 + d, ly + 2, r * (w ? .5 : .36), ['#c98a1c', '#e08a14', '#d8274f'][V.stage]); circle(c, lx - 2 + d, ly + 2, r * (w ? .3 : .18), '#120b14'); circle(c, lx + d, ly, r * .1, '#ffffff'); }); c.globalAlpha = 1;
      }
    }
  };

  /* ---------- 라이터 ---------- */
  function flame(c, x, y, s, t){
    const w = Math.sin(t * 23) * 2 * s; for (const [k, f] of [[1, '#ff6a1f'], [.68, '#ffb52e'], [.36, '#fff3c4']]){ c.fillStyle = f; c.beginPath(); c.moveTo(x - 6 * s * k, y); c.quadraticCurveTo(x - 8 * s * k, y - 9 * s * k, x + w * k, y - 23 * s * k); c.quadraticCurveTo(x + 8 * s * k, y - 9 * s * k, x + 6 * s * k, y); c.quadraticCurveTo(x, y + 4 * s * k, x - 6 * s * k, y); c.fill(); }
  }
  function lighter(c, x, y, s, open, lit, t){                        // (x, y): 불이 나오는 곳
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#6a6d78'; c.fillRect(-6, -1, 12, 8); c.fillStyle = '#2f313a'; for (let i = 0; i < 4; i++) c.fillRect(-4 + i * 2.6, 1, 1.2, 4);
    c.fillStyle = '#7d1230'; c.beginPath(); c.roundRect(-10, 6, 20, 28, 2.5); c.fill(); c.fillStyle = '#d8274f'; c.beginPath(); c.roundRect(-10, 6, 16, 28, 2.5); c.fill(); c.fillStyle = '#f0b93a'; c.beginPath(); c.moveTo(-2, 13); c.lineTo(4, 20); c.lineTo(-2, 27); c.lineTo(-8, 20); c.fill();
    c.save(); c.translate(10, 6); c.rotate(open * 2); c.fillStyle = '#b9bcc4'; c.beginPath(); c.roundRect(-20, -12, 20, 12, 2.5); c.fill(); c.fillStyle = '#e8ebf2'; c.fillRect(-18, -10, 5, 8); c.restore();
    c.restore(); if (lit > 0) flame(c, x, y, s * lit, t);
  }
  const burn = {
    dur: 2050, flip: 420, open: 520, light: 640, catch: 820,
    draw(c, q, E){
      lift(c, q, E, '#ffb52e'); const side = E.me ? -1 : 1, [x, y, z] = path(E, out(at(q, 60, 420)), 240, 136, 1.15), f = at(q, 420, 580), b = at(q, 860, 1900), w = 60 * z, h = 87 * z, top = y - h / 2 - 8, edge = y + h / 2 + 5 - b * (h + 18);
      if (b < 1){
        c.save(); if (b > 0){ c.beginPath(); c.moveTo(x - w, top - 20); c.lineTo(x + w, top - 20); for (let i = 12; i >= 0; i--) c.lineTo(x - w / 2 - 6 + (w + 12) * i / 12, edge + Math.sin(i * 2.3 + E.t * 5) * 5 + (i % 2 ? 4 : -3)); c.closePath(); c.clip(); }
        Scene.drawCard(x, y, z, f, E.joker, 0, f > .5 ? 10 : 0);
        if (b > 0){ const pts = []; for (let i = 0; i <= 12; i++) pts.push([x - w / 2 - 6 + (w + 12) * i / 12, edge + Math.sin(i * 2.3 + E.t * 5) * 5 + (i % 2 ? 4 : -3)]); c.beginPath(); c.rect(x - w / 2, y - h / 2, w, h); c.clip(); line(c, pts.map(p => [p[0], p[1] - 3]), 13, '#1a0d0a'); line(c, pts, 6, '#ff6a1f'); line(c, pts, 2.4, '#ffe07a'); } c.restore();
        if (b > 0) for (let i = 0; i < 7; i++){ const fx = x - w / 2 + 5 + (w - 10) * i / 6, s = (.7 + .5 * Math.abs(Math.sin(E.t * 9 + i * 1.7))) * Math.min(1, b * 7) * (1 - at(b, .86, 1)); if (s > .05) flame(c, fx, edge + 6, s, E.t + i); }
      }
      if (b > 0) for (let i = 0; i < 20; i++){ const p = (i * .137 + (q - 860) / 900) % 1, a = Math.min(1, b * 5) * (1 - p) * (1 - at(q, 1850, 2040)); c.globalAlpha = a; c.fillStyle = i % 3 ? '#ff8a2a' : '#4a3f48'; const m = i % 3 ? 2 : 3; c.fillRect(Math.round(x + ((i * 41) % 70 - 35) + Math.sin(p * 9 + i) * 7), Math.round(edge - p * 95), m, m); } c.globalAlpha = 1;
      const up = out(at(q, 0, 460)), gone = inn(at(q, 1150, 1480)); if (gone < 1) lighter(c, mix(E.x, 240 + side * 26, up), mix(E.y - 10, 198, up) + gone * 130, mix(.5, 1.35, up), back(at(q, 520, 620)), at(q, 640, 760), E.t);
    }
  };

  /* ---------- 바꿔치기 ---------- */
  function orbit(c, x, y, rx, ry, a, color, dark, front){            // 카드를 감고 도는 화살표. 뒤쪽 반은 카드보다 먼저 그림
    const n = 14, len = 2.1, P = b => [x + Math.cos(b) * rx, y + Math.sin(b) * ry]; let run = [];
    const flush = () => { if (run.length > 1){ line(c, run, ry * .62, dark); line(c, run, ry * .4, color); } run = []; };
    for (let i = 0; i <= n; i++){ const b = a - len + len * i / n; if ((Math.sin(b) >= 0) === front) run.push(P(b)); else flush(); } flush();
    if ((Math.sin(a) >= 0) === front){ const [px, py] = P(a), tx = -Math.sin(a) * rx, ty = Math.cos(a) * ry, d = Math.hypot(tx, ty) || 1, u = tx / d, v = ty / d, s = ry * .72; c.fillStyle = color; c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(px + u * s * 1.5, py + v * s * 1.5); c.lineTo(px - v * s, py + u * s); c.lineTo(px + v * s, py - u * s); c.closePath(); c.stroke(); c.fill(); }
  }
  const swap = {
    dur: 2250, spin: 420, poof: 1240,
    draw(c, q, E){
      lift(c, q, E, '#c98af0'); const home = inn(at(q, 1980, 2240)), k = out(at(q, 60, 400)) * (1 - home), [x, y, z] = path(E, k, 240, 142, 1.15);
      const up = out(at(q, 0, 420)), g = at(q, 380, 1240), a = 1 + 21 * g * g + up * 2, s = up * (1 - inn(at(q, 1180, 1300))), ox = mix(E.x, x, up), oy = mix(E.y, y + 4, up), on = s > .02, rx = mix(10, 64, up) * (.3 + .7 * s), ry = mix(4, 21, up) * (.3 + .7 * s);
      if (on){ orbit(c, ox, oy, rx, ry, a, '#f0b93a', '#8a5a14', false); orbit(c, ox, oy, rx, ry, a + Math.PI, '#b06ad6', '#4c2468', false); }
      // 도는 동안에는 금화와 조커가 번갈아 비침. 아는 카드가 아니면 실제로 무엇인지는 알 수 없음
      let flip, face; if (q < 420){ flip = E.known ? at(q, 260, 400) : 0; face = E.joker; }
      else if (q < 1240){ const u = 5.5 * g * g + (E.known ? .5 : 0), p = u % 1; flip = p < .5 ? p * 2 : 2 - p * 2; face = E.known && u < 1 ? E.joker : Math.floor(u) % 2 === 1; }
      else { flip = E.known ? 1 - at(q, 1960, 2100) : 0; face = !E.joker; }
      Scene.drawCard(x, y, z * (1 + .1 * Math.sin(at(q, 1240, 1480) * Math.PI)), flip, face, 0, q > 1240 && q < 1960 ? 14 : 0);
      if (on){ orbit(c, ox, oy, rx, ry, a, '#f0b93a', '#8a5a14', true); orbit(c, ox, oy, rx, ry, a + Math.PI, '#b06ad6', '#4c2468', true); }
      const m = at(q, 1200, 1640); if (m > 0 && m < 1) for (let i = 0; i < 15; i++){ const b = i * 2.4, d = 12 + 58 * out(m) * (.6 + (i % 4) * .14); c.globalAlpha = 1 - inn(m); circle(c, x + Math.cos(b) * d, y + Math.sin(b) * d * .9 - 12 * m, 25 * (1 - m * .55), i % 3 ? '#efe6fb' : '#c9a4e6'); } c.globalAlpha = 1;
    }
  };

  /* ---------- 네잎클로버 ---------- */
  function heart(c, x, y, s, a, color, hi){
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = color; c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-13, -1, -9, -12, 0, -5); c.bezierCurveTo(9, -12, 13, -1, 0, 9); c.fill(); if (hi){ c.fillStyle = hi; ell(c, -4, -4, 2.4, 1.6, -.6); c.fill(); } c.restore();
  }
  const heal = {
    dur: 1900, burst: 800, arrive: 1480,
    draw(c, q, E){
      lift(c, q, E, '#7ed36b'); const up = out(at(q, 0, 420)), cx = 240, cy = 144, x = mix(E.x, cx, up), y = mix(E.y, cy, up), g = at(q, 380, 800);
      if (q < 1150 && g > 0){ c.save(); c.globalAlpha = .5 * g * (1 - at(q, 950, 1150)); c.translate(cx, cy); c.rotate(q / 900); for (let i = 0; i < 10; i++){ c.rotate(TAU / 10); c.fillStyle = i % 2 ? '#7ed36b' : '#ffe07a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(74, -8); c.lineTo(74, 8); c.fill(); } c.restore(); }
      // 잎 네 장이 하트 모양이라, 흩어졌다가 하트 하나로 모임
      const s = mix(.7, 2.3, up) * (1 + .12 * Math.sin(g * Math.PI)), spin = g * g * 5, o = at(q, 800, 980), j = inn(at(q, 960, 1140)), far = 9.6 * s + 34 * out(o) * (1 - j) - 9.6 * s * j;
      if (q < 1140){
        if (q < 800) line(c, [[x, y], [x + 3 * s, y + 13 * s], [x + 7 * s, y + 21 * s]], 2.2 * s, '#2f7a3c');
        for (let i = 0; i < 4; i++){ const a = spin + i * TAU / 4 + TAU / 8 + o * 1.4, m = o < .5 ? [[126, 211, 107], [255, 224, 122], o * 2] : [[255, 224, 122], [226, 40, 82], o * 2 - 1], r = m[0].map((v, n) => Math.round(mix(v, m[1][n], m[2]))); heart(c, x + Math.sin(a) * far, y - Math.cos(a) * far, s * 1.06, a * (1 - j), q < 890 ? '#1f4a28' : '#7d1230'); heart(c, x + Math.sin(a) * far, y - Math.cos(a) * far, s * .94, a * (1 - j), `rgb(${r})`, 'rgba(255,255,255,.6)'); }
      } else if (q < 1480){ const f = inn(at(q, 1180, 1480)), z = mix(2.9 + Math.sin(at(q, 1140, 1260) * Math.PI), .8, f); for (let i = 5; i >= 0; i--){ const b = clamp(f - i * .06); c.globalAlpha = i ? .3 - i * .04 : 1; heart(c, mix(cx, E.hx, b), mix(cy, E.hy, b) - Math.sin(b * Math.PI) * 26, z, 0, '#e2284f', i ? null : '#ffd3dc'); } c.globalAlpha = 1; }
    }
  };

  /* ---------- 수갑 ---------- */
  function ring(c, x, y, r, gap, a = 0, flat = 1){                   // gap: 열린 정도(0이면 잠김)
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1, flat); for (const [w, f] of [[r * .52, '#3f424d'], [r * .32, '#c9ccd6'], [r * .1, '#ffffff']]){ c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2 + gap * 1.5, Math.PI * 1.5); c.stroke(); if (gap){ c.beginPath(); c.arc(r * gap * 1.1, -r * gap * .7, r, -Math.PI / 2, -Math.PI / 2 + 1.4); c.stroke(); } } c.restore();
  }
  function links(c, x0, y0, x1, y1, sag, s = 1){
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / (8 * s))); for (let i = 1; i < n; i++){ const k = i / n, x = mix(x0, x1, k), y = mix(y0, y1, k) + Math.sin(k * Math.PI) * sag; c.strokeStyle = '#3f424d'; c.lineWidth = 3.4 * s; ell(c, x, y, i % 2 ? 4.6 * s : 2 * s, 2.8 * s); c.stroke(); c.strokeStyle = '#d5d8e0'; c.lineWidth = 1.6 * s; ell(c, x, y, i % 2 ? 4.6 * s : 2 * s, 2.8 * s); c.stroke(); }
  }
  function fist(c, x, y, m){                                         // 내 손: 화면 아래에서 올라온 장갑 낀 주먹
    c.save(); c.translate(x, y); c.scale(m, 1); c.fillStyle = '#141b33'; c.beginPath(); c.moveTo(-17, 22); c.lineTo(17, 22); c.lineTo(30, 110); c.lineTo(-26, 110); c.fill(); c.fillStyle = '#e8dcc0'; c.fillRect(-18, 19, 36, 7);
    c.fillStyle = '#27407a'; c.beginPath(); c.roundRect(-13, 4, 26, 17, 5); c.fill(); c.fillStyle = '#3f64b5'; c.beginPath(); c.roundRect(-19, -20, 38, 30, 11); c.fill(); for (let i = 0; i < 4; i++){ c.fillStyle = i % 2 ? '#4f78cf' : '#5a86df'; c.beginPath(); c.roundRect(-19 + i * 9.6, -25, 9, 17, 4.4); c.fill(); }
    c.fillStyle = '#34549c'; c.beginPath(); c.roundRect(10, -9, 13, 20, 6); c.fill(); c.restore();
  }
  // 딜러 손목에 채워진 수갑. scene.js가 장갑 위에 그림
  function worn(c, L, H){ links(c, L.x + 11, L.y - 10, H.x - 11, H.y - 10, 13); ring(c, L.x, L.y - 10, 11, 0, 0, .55); ring(c, H.x, H.y - 10, 11, 0, 0, .55); }
  const MINE = [192, 288], RISE = 152;                               // 내 손의 자리. 자막에 가리지 않는 높이까지 올라옴
  const cuff = {
    dur: 1750, one: 720, two: 900,
    draw(c, q, E){
      lift(c, q, E, '#dfe3ec'); const up = out(at(q, 0, 380)), fly = inn(at(q, 380, 720));
      let P, z, tug = q > 900 ? Math.sin(q / 26) * 5 * (1 - at(q, 900, 1500)) : 0;
      if (E.me){ P = [[V.handL.x, V.handL.y - 10], [V.handR.x, V.handR.y - 10]]; z = 11; }
      else { const rise = out(at(q, 200, 640)) * (1 - inn(at(q, 1450, 1740))), y = 330 - rise * RISE; P = MINE.map((x, i) => [x + tug * (i ? -1 : 1), y + 14]); z = 23; MINE.forEach((x, i) => fist(c, P[i][0], y, i ? -1 : 1)); }
      const mx = mix(E.x, 240, up), my = mix(E.y, E.me ? 172 : 112, up), r0 = mix(5, 20, up), sp = (1 - fly) * Math.sin(up * Math.PI) * .7;
      const A = q >= 720 ? P[0] : [mix(mx - r0 * 1.5, P[0][0], fly), mix(my, P[0][1], fly)], B = q >= 900 ? P[1] : [mix(mx + r0 * 1.5, P[1][0], fly) + (fly >= 1 ? 6 : 0), mix(my, P[1][1], fly) - (fly >= 1 ? 22 * (1 - at(q, 780, 900)) : 0)], r = mix(r0, z, fly), flat = mix(1, .55, fly);
      if (E.me && q >= 900) return;                                  // 이때부터는 손목의 수갑(worn)이 대신 보임
      links(c, A[0] + r, A[1], B[0] - r, B[1], mix(5, E.me ? 13 : 20, fly), r / 13); ring(c, ...A, r, q < 720 ? .55 * up : 0, sp, flat); ring(c, ...B, r, q < 900 ? .55 * up : 0, -sp, flat);
    }
  };
  // 한 차례 쉬고 나면 수갑이 풀려 떨어짐
  const release = {
    dur: 1300, open: 850,
    draw(c, q, E){
      const tug = q < 850 ? Math.sin(q / 28) * 5 : 0, k = Math.max(0, q - 850) / 1000; let P, r;
      if (E.me){ if (q < 850) return; P = [[V.handL.x, V.handL.y - 10], [V.handR.x, V.handR.y - 10]]; r = 11; }
      else { const y = 330 - out(at(q, 0, 320)) * (1 - inn(at(q, 1050, 1290))) * RISE; P = MINE.map((x, i) => [x + tug * (i ? -1 : 1) + (i ? 1 : -1) * 26 * out(at(q, 850, 1000)), y + 14]); r = 23; MINE.forEach((x, i) => fist(c, P[i][0], y, i ? -1 : 1)); }
      const f = k ? -50 * k + 520 * k * k : 0, w = 26 * out(clamp(k * 6)), Q = q < 850 ? P : [[P[0][0] + w, P[0][1] + f], [P[1][0] - w, P[1][1] + f]];
      if (k < .45){ links(c, Q[0][0] + r, Q[0][1], Q[1][0] - r, Q[1][1], r + 40 * k, r / 13); ring(c, ...Q[0], r, k ? .7 : 0, -k * 4, .55 + k); ring(c, ...Q[1], r, k ? .7 : 0, k * 4, .55 + k); }
    }
  };

  /* ---------- 빨간 칩 ---------- */
  function chip(c, x, y, r, sx, sy, a){                              // sx, sy: 도는 동안 눌려 보이는 정도
    c.save(); c.translate(x, y); c.scale(Math.max(.08, sx), Math.max(.08, sy)); circle(c, 0, r * .16, r, '#5a0c22'); circle(c, 0, 0, r, '#d8274f'); c.fillStyle = '#fff0dc'; for (let i = 0; i < 6; i++){ const b = a + i * TAU / 6; c.beginPath(); c.arc(0, 0, r, b - .2, b + .2); c.arc(0, 0, r * .74, b + .2, b - .2, true); c.fill(); }
    circle(c, 0, 0, r * .6, '#fff0dc'); circle(c, 0, 0, r * .52, '#a3132c'); c.fillStyle = '#ffd84d'; c.beginPath(); for (let i = 0; i < 10; i++){ const b = i * Math.PI / 5 - Math.PI / 2, d = r * (i % 2 ? .17 : .4); c.lineTo(Math.cos(b) * d, Math.sin(b) * d); } c.fill(); c.restore();
  }
  const red = {
    dur: 1800, toss: 380, slam: 980, join: 1720,
    draw(c, q, E){
      lift(c, q, E, '#ff5b82'); const up = out(at(q, 0, 360)), h = at(q, 380, 800), f = inn(at(q, 800, 980)), hit = at(q, 980, 1440);
      if (hit > 0 && hit < 1) for (let i = 0; i < 2; i++){ const k = clamp(hit * 1.3 - i * .25); if (k <= 0) continue; c.globalAlpha = 1 - k; c.strokeStyle = i ? '#ffb52e' : '#ff3b6e'; c.lineWidth = 5 * (1 - k) + 1; ell(c, E.d.x, E.d.y + 6, 18 + 120 * out(k), 7 + 42 * out(k)); c.stroke(); } c.globalAlpha = 1;
      if (q > 980 && q < 1500) for (let i = 0; i < 9; i++){ const s = Math.sin(at(q, 980 + i * 12, 1440 + i * 6) * Math.PI) * (1.5 - Math.abs(i - 4) * .16); if (s > .05) flame(c, E.d.x - 34 + i * 8.5, E.d.y + 15, s, E.t + i * .4); }
      if (q < 980){ const x = mix(mix(E.x, 240, up), E.d.x, f), y = mix(mix(mix(E.y, 160, up), 58, out(h)), E.d.y - 4, f), r = mix(mix(9, 25, up), 34, Math.sin(h * Math.PI / 2)) * mix(1, .55, f), w = q < 380 ? 1 : Math.cos((q - 380) / 58); chip(c, x, y, r, 1, f > .7 ? .5 : w, q / 300); }
      else { const k = inn(at(q, 1420, 1720)), b = q < 1420 ? Math.abs(Math.sin(at(q, 980, 1250) * Math.PI)) * 7 : 0; chip(c, mix(E.d.x, E.hx, k), mix(E.d.y - 4, E.hy, k) - b - Math.sin(k * Math.PI) * 24, mix(18.5, 8.5, k), 1, mix(.5, 1, k), 3.2); }
    }
  };
  // 빨간 칩을 걸어 둔 동안 카드 더미에 붙은 불
  function aura(c, x, y, t){ for (let i = 0; i < 7; i++) flame(c, x - 30 + i * 10, y + 14, .5 + .22 * Math.sin(t * 7 + i * 2.1), t + i * .5); }

  window.ItemShow = { peek, burn, swap, heal, cuff, red, release, worn, aura };
})();
