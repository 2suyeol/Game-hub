/*
 * scene.js — 조커 룰렛의 화면. 480×270의 작은 그림을 크게 늘려 거친 옛날 3D 느낌을 냄
 * 글씨는 여기서 그리지 않음 (index.html의 HTML 글씨가 위에 겹쳐짐)
 */
(function(){
  const W = 480, H = 270, R = Rules, TAU = Math.PI * 2;
  const cv = document.getElementById('scene'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 작은 그림(도트) ---------- */
  const PAL = { '.': null, k: '#120d14', w: '#f2ead6', g: '#f0b93a', G: '#a8701c', r: '#d8274f', R: '#7d1230', b: '#6fc7d9', B: '#2c6b80', n: '#7ed36b', N: '#2f7a3c',
                s: '#b9bcc4', S: '#6a6d78', o: '#ff8a2a', y: '#ffe07a', p: '#b06ad6', P: '#4c2468', t: '#8a5a34' };
  const MAPS = {
    heart: ['.rr..rr.','rwrrrrrr','rrrrrrrR','rrrrrrrR','.rrrrrR.','..rrrR..','...rR...'],
    lost:  ['.SS..SS.','S..SS..S','S......S','S......S','.S....S.','..S..S..','...SS...'],
    flame: ['...o....','...oo...','..ooo.o.','.oooooo.','.ooyyoo.','ooyyyyoo','ooywwyoo','.oywwyo.','..oyyo..'],
    ember: ['........','........','...S....','..S.S...','..S..S..','.S....S.','.S....S.','..S..S..','...SS...'],
    peek: ['...ssss.....','..sbbbbs....','.sbwwbbbs...','.sbwbbbbs...','.sbbbbbbs...','.sbbbbbbs...','..sbbbbs....','...sssstt...','......tttt..','.......tttt.','........ttt.','.........t..'],
    burn: ['.....o......','....oo......','....oyo.....','...oyyo.....','...oywo.....','....oo......','..ssssss....','..sSSSSs....','..rrrrrr....','..rrwwrr....','..rrrrrr....','..RRRRRR....'],
    swap: ['............','...g........','..ggggggg...','.ggggggggg..','..ggggggg...','...g........','........p...','...ppppppp..','..ppppppppp.','...ppppppp..','........p...','............'],
    heal: ['...nn.nn....','..nnnnnnn...','..nnnnnnn...','...nnnnn....','.nn.nnn.nn..','nnnnnnnnnnn.','nnnnnNnnnnn.','.nnn.N.nnn..','.....N......','......N.....','......NN....','............'],
    cuff: ['............','............','.sss....sss.','s...s..s...s','s...s..s...s','s....SS....s','s...s..s...s','s...s..s...s','.sss....sss.','............','............','............'],
    red:  ['............','...rrrrrr...','..rrwwwwrr..','.rrrrrrrrrr.','.rwrrwwrrwr.','.rwrwrrwrwr.','.rwrwrrwrwr.','.rwrrwwrrwr.','.rrrrrrrrrr.','..rrwwwwrr..','...RRRRRR...','............']
  };
  const sprites = {};
  for (const k in MAPS){
    const m = MAPS[k], s = document.createElement('canvas'); s.width = m[0].length; s.height = m.length;
    const x = s.getContext('2d');
    m.forEach((row, j) => [...row].forEach((ch, i) => { if (PAL[ch]){ x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); } }));
    sprites[k] = s;
  }
  function sprite(k, x, y, scale = 1){
    const s = sprites[k], w = Math.round(s.width * scale), h = Math.round(s.height * scale);
    c.drawImage(s, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }

  /* ---------- 카드 ---------- */
  const CW = 60, CH = 87;
  function box(x, a, b, w, h, r){ x.beginPath(); x.roundRect(a, b, w, h, r); }
  function mask(x, cx, cy, k, open){                   // 조커 카드의 얼굴
    x.save(); x.translate(cx, cy); x.scale(k, k);
    x.fillStyle = '#8b1f55'; x.beginPath(); x.moveTo(-14, -8); x.quadraticCurveTo(-30, -30, -33, -6); x.quadraticCurveTo(-24, -16, -13, 0); x.fill();
    x.fillStyle = '#e0a52e'; x.beginPath(); x.moveTo(14, -8); x.quadraticCurveTo(30, -30, 33, -6); x.quadraticCurveTo(24, -16, 13, 0); x.fill();
    x.fillStyle = '#5b2a86'; x.beginPath(); x.moveTo(-12, -10); x.quadraticCurveTo(0, -44, 12, -10); x.fill();
    x.fillStyle = '#ffd84d'; for (const [a, b] of [[-33, -4], [33, -4], [0, -29]]){ x.beginPath(); x.arc(a, b, 3.4, 0, TAU); x.fill(); }
    x.fillStyle = '#f4ecd8'; x.beginPath(); x.ellipse(0, 4, 16, 20, 0, 0, TAU); x.fill();
    x.fillStyle = '#150a18'; for (const s of [-1, 1]){ x.beginPath(); x.moveTo(s * 3, 0); x.lineTo(s * 12, -6); x.lineTo(s * 10, 3); x.closePath(); x.fill(); }
    x.beginPath(); x.moveTo(-12, 9); x.quadraticCurveTo(0, 14, 12, 9); x.quadraticCurveTo(0, open ? 27 : 21, -12, 9); x.fill();
    x.fillStyle = '#ff3b6e'; x.beginPath(); x.arc(0, 5, 2.4, 0, TAU); x.fill();
    x.restore();
  }
  function card(kind){
    const s = document.createElement('canvas'); s.width = CW; s.height = CH; const x = s.getContext('2d');
    if (kind === 'back'){
      x.fillStyle = '#e8dcc0'; box(x, 0, 0, CW, CH, 5); x.fill(); x.fillStyle = '#5a1230'; box(x, 3, 3, CW - 6, CH - 6, 3); x.fill();
      x.save(); x.clip(); x.strokeStyle = '#8c2a4d'; x.lineWidth = 1.5;
      for (let i = -CH; i < CW + CH; i += 9){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i + CH, CH); x.moveTo(i + CH, 0); x.lineTo(i, CH); x.stroke(); }
      x.restore(); x.fillStyle = '#e0a52e'; x.beginPath(); x.moveTo(30, 26); x.lineTo(43, 43.5); x.lineTo(30, 61); x.lineTo(17, 43.5); x.fill();
      x.fillStyle = '#5a1230'; x.beginPath(); x.moveTo(30, 33); x.lineTo(38, 43.5); x.lineTo(30, 54); x.lineTo(22, 43.5); x.fill();
    } else if (kind === 'gold'){
      x.fillStyle = '#efe4c8'; box(x, 0, 0, CW, CH, 5); x.fill(); x.strokeStyle = '#b98a2e'; x.lineWidth = 2; box(x, 4, 4, CW - 8, CH - 8, 3); x.stroke();
      x.fillStyle = '#8f5d12'; x.beginPath(); x.arc(31, 45.5, 21, 0, TAU); x.fill(); x.fillStyle = '#f2bd3d'; x.beginPath(); x.arc(30, 43.5, 20, 0, TAU); x.fill();
      x.strokeStyle = '#b87a18'; x.lineWidth = 2; x.beginPath(); x.arc(30, 43.5, 15.5, 0, TAU); x.stroke();
      x.fillStyle = '#a8690f'; x.beginPath(); x.moveTo(20, 50); x.lineTo(19, 37); x.lineTo(25, 42); x.lineTo(30, 33); x.lineTo(35, 42); x.lineTo(41, 37); x.lineTo(40, 50); x.fill();
      x.fillStyle = '#fff3c4'; x.beginPath(); x.ellipse(21, 33, 5, 2.4, -.7, 0, TAU); x.fill();
      x.fillStyle = '#b98a2e'; for (const [a, b] of [[10, 11], [50, 11], [10, 76], [50, 76]]){ x.beginPath(); x.arc(a, b, 3, 0, TAU); x.fill(); }
    } else {
      x.fillStyle = '#d8274f'; box(x, 0, 0, CW, CH, 5); x.fill(); x.fillStyle = '#1d0f2a'; box(x, 3, 3, CW - 6, CH - 6, 3); x.fill();
      x.fillStyle = '#ff3b6e'; for (const [a, b] of [[10, 11], [50, 76]]){ x.beginPath(); x.moveTo(a, b - 5); x.lineTo(a + 4, b); x.lineTo(a, b + 5); x.lineTo(a - 4, b); x.fill(); }
      mask(x, 30, 45, .78, true);
    }
    return s;
  }
  const CARD = { back: card('back'), gold: card('gold'), joker: card('joker') };
  // flip: 0이면 뒷면, 1이면 앞면. 가운데에서 폭이 0이 됨
  function drawCard(x, y, k, flip, joker, rot = 0, glow = 0){
    const front = flip > .5, sx = Math.max(.03, Math.abs(Math.cos(flip * Math.PI))), w = CW * k * sx, h = CH * k;
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-w / 2 + 3 * k, -h / 2 + 6 * k, w, h);
    if (glow){ c.shadowColor = joker ? '#ff2f63' : '#ffcb4a'; c.shadowBlur = glow; }
    c.drawImage(front ? (joker ? CARD.joker : CARD.gold) : CARD.back, -w / 2, -h / 2, w, h); c.restore();
  }

  /* ---------- 탁자 좌표: u는 -1~1(왼쪽~오른쪽), v는 0~1(딜러 쪽~내 쪽) ---------- */
  function T(u, v){ const d = v * .65 + v * v * .35, hw = 146 + d * 116; return [240 + u * hw, 130 + d * 126]; }
  function quad(u, v, du, dv, color){
    c.fillStyle = color; c.beginPath();
    [[u - du, v - dv], [u + du, v - dv], [u + du, v + dv], [u - du, v + dv]].forEach((p, i) => { const q = T(...p); i ? c.lineTo(...q) : c.moveTo(...q); });
    c.closePath(); c.fill();
  }
  const itemPos = (who, i) => who === 'me' ? T([-.33, .33, -.48, .48, -.63, .63][i], .74) : [318 + i * 19, 117];   // 딜러 것은 하트 아래에 늘어놓음
  const DECK = [-.5, .42];
  // 이미 나온 카드 자리: 오른쪽에 한 줄로. 장수가 많으면 겹쳐 놓음
  const usedPos = (i, n) => [.42 + i * Math.min(.17, .5 / Math.max(1, n - 1)), .44];

  /* ---------- 화면 상태. game.js가 값을 바꾸면 그대로 그려짐 ---------- */
  const V = {
    S: null, stage: 0, focus: null, look: 0, face: 'idle', lean: 0, rise: 1, cracks: 0, dark: 0, shake: 0, flash: null, mood: 0, joy: 0,
    fan: [], hero: null, handL: { x: 170, y: 138 }, handR: { x: 310, y: 138 }, deckN: 0, used: [], usedMax: 5, sparks: [], burn: 0, table: true
  };

  function bust(t){
    const s = V.stage, bob = Math.sin(t * 1.3) * 1.4, cx = 240 + V.lean, cy = 74 + bob + (1 - V.rise) * 90, hurt = V.face === 'hurt', laugh = V.face === 'laugh';
    const nod = laugh ? Math.sin(t * 22) * 2 : hurt ? Math.sin(t * 60) * 1.5 : 0;
    // 팔: 어깨에서 장갑까지
    for (const [h, sx] of [[V.handL, -36], [V.handR, 36]]){
      c.strokeStyle = '#0d0a12'; c.lineWidth = 19; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + sx, cy + 46); c.quadraticCurveTo(cx + sx * 2.1, cy + 62, h.x, h.y - 9); c.stroke();
      c.strokeStyle = '#2a2233'; c.lineWidth = 2; c.stroke();
    }
    c.fillStyle = '#100c16'; c.beginPath(); c.moveTo(cx - 62, 140); c.quadraticCurveTo(cx - 56, cy + 34, cx - 20, cy + 28); c.lineTo(cx + 20, cy + 28); c.quadraticCurveTo(cx + 56, cy + 34, cx + 62, 140); c.fill();
    c.strokeStyle = '#4a3a4e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - 60, 128); c.quadraticCurveTo(cx - 54, cy + 35, cx - 20, cy + 28.5); c.moveTo(cx + 60, 128); c.quadraticCurveTo(cx + 54, cy + 35, cx + 20, cy + 28.5); c.stroke();
    c.fillStyle = '#d9cfba'; c.beginPath(); c.moveTo(cx - 13, cy + 26); c.lineTo(cx + 13, cy + 26); c.lineTo(cx, 140); c.fill();
    c.fillStyle = ['#1f6b4f', '#2a2430', '#6b1743'][s]; c.beginPath(); c.moveTo(cx - 15, cy + 27); c.lineTo(cx - 4, 140); c.lineTo(cx - 34, 140); c.lineTo(cx - 30, cy + 33); c.moveTo(cx + 15, cy + 27); c.lineTo(cx + 4, 140); c.lineTo(cx + 34, 140); c.lineTo(cx + 30, cy + 33); c.fill();
    c.fillStyle = '#c12447'; c.beginPath(); c.moveTo(cx, cy + 31); c.lineTo(cx - 12, cy + 25); c.lineTo(cx - 12, cy + 38); c.moveTo(cx, cy + 31); c.lineTo(cx + 12, cy + 25); c.lineTo(cx + 12, cy + 38); c.fill();

    // 가면
    c.save(); c.translate(cx, cy + nod); c.rotate(V.lean * .006 + (hurt ? .12 : 0));
    if (s === 2) for (const [d, col] of [[-1, '#8b1f55'], [1, '#c58f22']]){
      const sw = Math.sin(t * 1.7 + d) * 3; c.fillStyle = col; c.beginPath(); c.moveTo(d * 4, -22); c.quadraticCurveTo(d * 30, -52, d * (44 + sw), -12 + sw); c.quadraticCurveTo(d * 30, -24, d * 20, -8); c.fill();
      c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(d * (44 + sw), -10 + sw, 3.6, 0, TAU); c.fill();
    }
    const g = c.createLinearGradient(-20, -20, 22, 24); g.addColorStop(0, '#f6eedb'); g.addColorStop(.55, '#cfc4ab'); g.addColorStop(1, '#6f6656');
    c.fillStyle = g; c.beginPath(); c.moveTo(-21, -8); c.bezierCurveTo(-22, -36, 22, -36, 21, -8); c.bezierCurveTo(21, 14, 10, 28, 0, 29); c.bezierCurveTo(-10, 28, -21, 14, -21, -8); c.fill();
    if (s === 1){ c.save(); c.clip(); c.fillStyle = '#17131c'; c.beginPath(); c.moveTo(3, -34); c.lineTo(30, -34); c.lineTo(30, 34); c.lineTo(-4, 34); c.lineTo(5, 4); c.fill(); c.strokeStyle = '#e0a52e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(3, -34); c.lineTo(5, 4); c.lineTo(-4, 34); c.stroke(); c.restore(); }
    // 눈: 고르는 쪽을 따라 움직임
    const lx = V.look * 1.6, ly = V.focus === 'me' ? 1.6 : V.focus === 'dl' ? -1 : 0, blink = (t % 4.3) < .12;
    for (const d of [-1, 1]){
      c.fillStyle = s === 1 && d > 0 ? '#050308' : '#120b14'; c.beginPath();
      if (s === 2){ c.moveTo(d * 3, -3); c.lineTo(d * 16, -11); c.lineTo(d * 14, 0); c.closePath(); } else c.ellipse(d * 9, -5, 5, hurt ? 2.2 : 6.6, 0, 0, TAU);
      c.fill();
      if (!blink){ c.fillStyle = ['#ffd98a', '#ffb52e', '#ff3b6e'][s]; c.fillRect(Math.round(d * 9 + lx - 1), Math.round(-5 + ly - 1), 3, 3); }
      if (s === 2){ c.fillStyle = '#c12447'; c.beginPath(); c.moveTo(d * 10, 3); c.lineTo(d * 12, 8); c.lineTo(d * 10, 15); c.lineTo(d * 8, 8); c.fill(); }
    }
    // 입
    const open = laugh ? 15 + Math.sin(t * 22) * 2 : hurt ? 3 : V.face === 'smile' ? 11 : 7, wide = laugh || V.face === 'smile' ? 15 : 12;
    c.fillStyle = s === 1 ? '#0a060c' : '#160c16'; c.beginPath(); c.moveTo(-wide, 9); c.quadraticCurveTo(0, hurt ? 6 : 14, wide, 9); c.quadraticCurveTo(0, 13 + open, -wide, 9); c.fill();
    if (s === 1){ c.strokeStyle = '#e0a52e'; c.lineWidth = 1; c.stroke(); }
    if (!hurt){ c.strokeStyle = '#efe6d0'; c.lineWidth = 1; for (let i = -2; i <= 2; i++){ c.beginPath(); c.moveTo(i * 4.4, 12.4); c.lineTo(i * 4.2, 12.4 + open * .33); c.stroke(); } }
    // 하트를 잃을 때마다 금이 감
    const CR = [[[-20, -14], [-12, -10], [-14, -3], [-8, 2]], [[14, 20], [9, 12], [13, 6], [6, 2]], [[4, -29], [2, -20], [7, -15], [3, -9]], [[-16, 14], [-9, 12], [-10, 20], [-4, 24]], [[20, -10], [14, -14], [15, -20], [8, -24]]];
    c.strokeStyle = s === 1 ? '#7a2038' : '#2a1a20'; c.lineWidth = 1.4;
    for (let i = 0; i < Math.min(V.cracks, 5); i++){ c.beginPath(); CR[i].forEach((p, k) => k ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); }
    // 모자
    if (s === 0){ c.fillStyle = 'rgba(38,130,92,.92)'; c.beginPath(); c.moveTo(-24, -14); c.quadraticCurveTo(0, -26, 24, -14); c.quadraticCurveTo(0, -4, -24, -14); c.fill(); c.fillStyle = '#123c2c'; c.fillRect(-21, -20, 42, 4); }
    if (s === 1){ c.fillStyle = '#332a3c'; c.fillRect(-19, -52, 38, 32); c.beginPath(); c.ellipse(0, -21, 31, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#c58f22'; c.fillRect(-19, -30, 38, 5); c.fillStyle = '#5c4f68'; c.fillRect(-17, -51, 4, 20); }
    if (s === 2){ c.fillStyle = '#4c2468'; c.beginPath(); c.moveTo(-20, -17); c.quadraticCurveTo(0, -70, 20, -17); c.quadraticCurveTo(0, -26, -20, -17); c.fill(); c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(0, -46, 4, 0, TAU); c.fill(); }
    c.restore();
  }
  function glove(h, side){
    c.save(); c.translate(Math.round(h.x), Math.round(h.y)); c.scale(side, 1);
    c.fillStyle = '#d9cfba'; c.fillRect(-9, -11, 18, 4); c.fillStyle = '#c12447'; c.fillRect(-9, -8, 18, 2);
    c.fillStyle = '#f0e9d8'; box(c, -9, -6, 18, 12, 4); c.fill();
    const tap = h.tap ? Math.max(0, Math.sin(performance.now() / 70)) * 3 : 0;
    for (let i = 0; i < 4; i++){ c.fillStyle = i % 2 ? '#e2d9c4' : '#f0e9d8'; box(c, -9 + i * 4.6, 2 - (i === 1 ? tap : 0), 4.2, 10 + (i === 1 || i === 2 ? 2 : 0), 2); c.fill(); }
    c.fillStyle = '#d3c9b2'; box(c, 7, -3, 6, 9, 3); c.fill(); c.restore();
  }

  function room(t){
    c.fillStyle = '#0b0710'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++){ const x = i * 20 + Math.sin(i * 3.7) * 3; c.fillStyle = i % 2 ? '#2a0d1c' : '#3a1226'; c.fillRect(x, 0, 11, 134); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 8, 0, 6, 134); }
    // 고장 난 네온 카드 무늬
    const on = (t % 5.1) > .3 || (t * 13 | 0) % 2; c.globalAlpha = on ? .9 : .2; c.shadowColor = '#ff2f63'; c.shadowBlur = 10; c.strokeStyle = '#ff5b82'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(74, 34); c.lineTo(90, 56); c.lineTo(74, 78); c.lineTo(58, 56); c.closePath(); c.stroke();
    c.shadowColor = '#39c7a5'; c.strokeStyle = '#63e6c4'; c.beginPath(); c.moveTo(406, 78); c.lineTo(406, 64); c.moveTo(406, 38); c.bezierCurveTo(396, 50, 386, 52, 387, 60); c.bezierCurveTo(388, 68, 400, 68, 406, 60); c.bezierCurveTo(412, 68, 424, 68, 425, 60); c.bezierCurveTo(426, 52, 416, 50, 406, 38); c.stroke();
    c.shadowBlur = 0; c.globalAlpha = 1;
  }
  function table(){
    const P = (a, b) => T(a, b);
    c.fillStyle = '#2b150e'; c.beginPath(); c.moveTo(78, 124); c.lineTo(402, 124); c.lineTo(560, 300); c.lineTo(-80, 300); c.fill();
    c.fillStyle = '#6b3a20'; c.fillRect(80, 123, 320, 2);
    const g = c.createRadialGradient(240, 186, 10, 240, 186, 230); g.addColorStop(0, V.mood > 0 ? '#4b5a3a' : '#2f7d5e'); g.addColorStop(.5, '#1c5542'); g.addColorStop(1, '#0c261f');
    c.fillStyle = g; c.beginPath(); c.moveTo(...P(-1, 0)); c.lineTo(...P(1, 0)); c.lineTo(...P(1.1, 1.2)); c.lineTo(...P(-1.1, 1.2)); c.fill();
    c.strokeStyle = '#b98a2e'; c.lineWidth = 1.2; c.globalAlpha = .7; c.beginPath(); c.moveTo(...P(-.93, .03)); c.lineTo(...P(.93, .03)); c.lineTo(...P(.95, .95)); c.lineTo(...P(-.95, .95)); c.closePath(); c.stroke(); c.globalAlpha = 1;
    // 카드가 놓일 자리: 고른 쪽이 밝아짐
    for (const [who, v, col] of [['dl', .12, '255,64,110'], ['me', .74, '255,196,74']]){
      const [x, y] = P(0, v), on = V.focus === who, k = who === 'me' ? 1.25 : .95;
      c.fillStyle = `rgba(${col},${on ? .38 + Math.sin(performance.now() / 140) * .1 : .06})`; c.strokeStyle = `rgba(${col},${on ? 1 : .35})`; c.lineWidth = on ? 2.4 : 1;
      c.beginPath(); c.ellipse(x, y, 40 * k, 13 * k, 0, 0, TAU); c.fill(); c.stroke();
    }
    // 카드 더미
    if (V.deckN){ quad(DECK[0] + .02, DECK[1] + .03, .1, .13, 'rgba(0,0,0,.45)');
      for (let i = 0; i < V.deckN; i++){ const [x, y] = T(...DECK); c.save(); c.translate(0, -i * 2.4); quad(DECK[0], DECK[1], .1, .13, '#d9cba8'); quad(DECK[0], DECK[1] - .012, .092, .115, i === V.deckN - 1 ? '#7a1b40' : '#5a1230'); if (i === V.deckN - 1){ c.fillStyle = '#e0a52e'; c.beginPath(); c.ellipse(x, y - 1, 6, 4, 0, 0, TAU); c.fill(); } c.restore(); } }
    // 이미 나온 카드
    V.used.forEach((joker, i) => { const [u, v] = usedPos(i, V.usedMax); quad(u + .008, v + .02, .075, .1, 'rgba(0,0,0,.4)'); quad(u, v, .075, .1, joker ? '#d8274f' : '#efe4c8'); quad(u, v, .062, .082, joker ? '#1d0f2a' : '#f7eed6');
      const [x, y] = T(u, v); c.fillStyle = joker ? '#ff4d7c' : '#e0a01f'; c.beginPath(); if (joker){ c.moveTo(x - 7, y + 1); c.lineTo(x - 7, y - 4); c.lineTo(x - 3, y - 1); c.lineTo(x, y - 5); c.lineTo(x + 3, y - 1); c.lineTo(x + 7, y - 4); c.lineTo(x + 7, y + 1); c.quadraticCurveTo(x, y + 6, x - 7, y + 1); } else c.ellipse(x, y, 7, 4.4, 0, 0, TAU); c.fill(); });
  }
  function plaque(P, x, y, right){
    if (!P) return; const n = P.max * 17 + 8 + P.cap * 15; const x0 = right ? x - n : x;
    c.fillStyle = 'rgba(8,5,10,.78)'; box(c, x0, y - 12, n + 4, 24, 4); c.fill(); c.strokeStyle = '#6a4a2a'; c.lineWidth = 1; c.stroke();
    for (let i = 0; i < P.max; i++) sprite(i < P.hp ? 'heart' : 'lost', x0 + 12 + i * 17, y, 1.75);
    for (let i = 0; i < P.cap; i++) sprite(i < P.heat ? 'flame' : 'ember', x0 + 16 + P.max * 17 + i * 15, y - (i < P.heat ? Math.abs(Math.sin(performance.now() / 160 + i)) * 1.5 : 0), 1.7);
  }
  function chain(a, b){ c.strokeStyle = '#c9ccd4'; c.lineWidth = 2.4; c.setLineDash([4, 2]); c.beginPath(); c.moveTo(a.x + 8, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y + 16, b.x - 8, b.y); c.stroke(); c.setLineDash([]); }

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v / 16 - .5) * 20);
  let last = 0;
  function draw(ms){
    const t = ms / 1000, dt = Math.min(.05, t - last); last = t; const S = V.S;
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.globalAlpha = 1;
    room(t);
    if (V.shake > 0){ V.shake = Math.max(0, V.shake - dt * 14); if (!calm) c.translate((Math.random() - .5) * V.shake, (Math.random() - .5) * V.shake); }
    if (V.rise > .02) bust(t);
    table();
    if (S){
      S.me.items.forEach((it, i) => { const [x, y] = itemPos('me', i), on = V.focus === i; c.fillStyle = on ? 'rgba(255,214,110,.4)' : 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(x, y + 11, on ? 19 : 13, on ? 6 : 4, 0, 0, TAU); c.fill(); sprite(it, x, y - (on ? 9 : 0), on ? 2.6 : 1.9); });
    }
    if (V.rise > .02){ glove(V.handL, 1); glove(V.handR, -1); if (S && S.dl.skip) chain(V.handL, V.handR); }
    for (const f of V.fan) drawCard(f.x, f.y, f.k, f.flip, f.joker, f.rot || 0);
    const h = V.hero;
    if (h){ drawCard(h.x, h.y, h.k, h.flip, h.joker, h.rot || 0, h.flip > .5 ? 14 : 0);
      if (V.burn > 0) for (let i = 0; i < 16; i++){ const a = ((i * 37) % 60 - 30) * h.k, q = (t * 1.6 + i * .13) % 1; c.fillStyle = ['#ffe07a', '#ff8a2a', '#d8274f'][i % 3]; c.globalAlpha = (1 - q) * V.burn; c.beginPath(); c.arc(h.x + a, h.y + 40 * h.k - q * 90 * h.k, (1 - q) * 9 * h.k + 1, 0, TAU); c.fill(); c.globalAlpha = 1; } }
    for (let i = V.sparks.length - 1; i >= 0; i--){ const p = V.sparks[i]; p.life -= dt; if (p.life <= 0){ V.sparks.splice(i, 1); continue; } p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.fillStyle = p.color; c.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }

    // 빛: 전등 아래만 밝고 가장자리는 어두움
    c.setTransform(1, 0, 0, 1, 0, 0);
    const lamp = 1 - (Math.sin(t * 9) > .985 ? .12 : 0), L = c.createRadialGradient(240, 130, 40, 240, 150, 300); L.addColorStop(0, `rgba(255,${V.mood > 0 ? 190 : 236},${V.mood > 0 ? 170 : 205},1)`); L.addColorStop(.55, V.mood > 0 ? '#a0524c' : '#9c8f8a'); L.addColorStop(1, '#1a1420');
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = lamp; c.fillStyle = L; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = .1 * lamp; c.fillStyle = '#ffdf9a'; c.beginPath(); c.moveTo(214, 0); c.lineTo(266, 0); c.lineTo(420, 270); c.lineTo(60, 270); c.fill();
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (V.rise > .02 && S){ plaque(S.dl, 306, 92); S.dl.items.forEach((it, i) => sprite(it, ...itemPos('dl', i), 1.4)); }
    if (S) plaque(S.me, 10, 251);
    if (V.flash){ V.flash.a -= dt * 2.6; if (V.flash.a <= 0) V.flash = null; else { c.globalAlpha = V.flash.a * (calm ? .35 : .75); c.fillStyle = V.flash.color; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
    if (V.dark > 0){ c.globalAlpha = V.dark; c.fillStyle = '#050208'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }

    // 색 수를 줄여 거친 느낌
    const im = c.getImageData(0, 0, W, H), d = im.data, n = (t * 24 | 0) * 7;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4){
      const b = BAYER[(y & 3) * 4 + (x & 3)] + ((x * 13 + y * 7 + n) % 5 - 2);
      for (let k = 0; k < 3; k++){ const v = d[i + k] + b + 8; d[i + k] = v < 0 ? 0 : v > 255 ? 248 : v & 0xF0; }
    }
    c.putImageData(im, 0, 0);
  }
  function sparks(x, y, color, n = 22){ for (let i = 0; i < n; i++){ const a = Math.random() * TAU, s = 40 + Math.random() * 130; V.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 70, life: .5 + Math.random() * .5, s: 2 + (Math.random() * 2 | 0), color: Array.isArray(color) ? color[i % color.length] : color }); } }

  window.Scene = { V, draw, sparks, T, DECK, usedPos, itemPos, sprites, W, H };
})();
