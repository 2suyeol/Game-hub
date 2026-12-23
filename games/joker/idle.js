/*
 * idle.js — 딜러의 몸짓. 내가 고르는 동안 딴짓을 하거나 내 물건을 훔쳐보고, 고르는 쪽에 따라 움찔함
 *
 * 매 순간 "이런 자세면 좋겠다"(T)를 정하면 지금 자세(P)가 부드럽게 따라감. scene.js가 P대로 그림
 * 딜러의 몸짓은 카드가 무엇인지와 상관없이 정해짐: 몸짓을 보고 카드를 알아낼 수 없음
 *   x, y, s, r  머리의 자리, 크기, 기울기     lx, ly  눈동자     L, R  손을 둘 자리(없으면 제자리)
 *   b  몸통이 머리를 따라가는 정도(작으면 목만 길어짐)
 *   hat  모자를 든 높이   corner  더미 맨 위 카드를 들춘 정도   spin  머리 돌리기   wide  눈이 커짐   o  휘파람 부는 입
 */
(function(){
  const V = Scene.V, { at, clamp, circle, line, TAU } = Attacks.kit, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const P = V.pose, sin = Math.sin, noise = k => { if (V.turn === true) Sound[k](); };
  let g = null, t0 = 0, dir = 1, next = 0, last = '', rang = 0, now = 0;
  const once = (n, q, when, k) => { if (rang === n && q >= when){ rang = n + 1; noise(k); } };

  /* ---------- 몸짓 ---------- */
  const G = {
    look:  { dur: 1.7, f(q, T){ const d = q < .8 ? -1 : 1; if (q < 1.5){ T.x = d * 11; T.r = d * .12; T.lx = d * 3; } } },
    // 내 아이템이나 하트 쪽으로 목을 빼고 훔쳐봄
    mine:  { dur: 2.4, sly: true, f(q, T){ if (q < .4) T.lx = -3 * dir; else if (q < 2){ T.x = dir * (dir > 0 ? 33 : 44) + sin(q * 5) * 3; T.y = 31; T.s = 1.28; T.r = dir * .22; T.lx = dir * 2.4; T.ly = 3; T.face = 'smile'; } } },
    // 더미의 맨 위 카드를 들춰 보려고 함
    deck:  { dur: 2.5, sly: true, hands: true, f(q, T){ if (q < .4) T.lx = 3; else if (q < 2.1){ T.x = -60; T.y = 30; T.s = 1.18; T.r = -.24; T.lx = -2.2; T.ly = 3; T.L = [168, 158]; T.corner = q > .9 ? .6 + .4 * sin(q * 9) : 0; } } },
    stare: { dur: 2, f(q, T){ if (q < 1.75){ T.y = 17; T.s = 1.4; T.r = sin(q * 3.4) * .13; T.ly = 1; T.face = 'smile'; } } },
    tie:   { dur: 1.7, hands: true, f(q, T){ if (q < 1.45){ const w = q > .35 ? sin(q * 17) * 2.4 : 0; T.L = [225 + w, 116]; T.R = [255 + w, 116]; T.y = -5; T.r = w * .02; T.ly = 3; } } },
    chin:  { dur: 2.1, hands: true, f(q, T){ if (q < 1.85){ T.R = [257, 113]; T.r = .17; T.x = 5; T.lx = q < 1 ? -3 : 3; T.ly = -2.6; T.tapL = true; } } },
    drum:  { dur: 1.7, hands: true, f(q, T){ if (q < 1.5){ T.tapL = T.tapR = true; T.r = -.1; T.y = 5; T.s = 1.06; T.lx = q < .75 ? 3 : 0; T.ly = q < .75 ? -2 : 1.5; } } },
    toss:  { dur: 2, hands: true, f(q, T){ if (q < 1.8){ T.R = [296, 124]; const k = ((q - .3) / .72) % 1; T.lx = 3; T.ly = q > .3 ? 1 - 4.5 * sin(k * Math.PI) : 2; T.r = .08; if (q > .3 && q < 1.74) T.coin = k; once(0, q, .3, 'flip'); once(1, q, 1.02, 'flip'); } } },
    // 딜러마다 다른 버릇
    wipe:  { dur: 2, hands: true, f(q, T){ T.x = sin(q * 44) * .9; if (q < 1.75){ T.L = [232 + sin(q * 9) * 10, 58]; T.y = 3; T.ly = 1; T.sweat = q; T.wide = .5; } } },
    hat:   { dur: 2, hands: true, f(q, T){ if (q < 1.75){ T.R = [271, 58]; T.hat = q > .4 && q < 1.4 ? 17 : 0; T.y = q > .4 && q < 1.4 ? 7 : 0; T.r = -.06; T.face = 'smile'; if (q > .4 && q < 1.4) T.R = [271, 44]; } } },
    spin:  { dur: 1.9, f(q, T){ const k = at(q, .15, 1.05); T.spin = k * k * (3 - 2 * k) * TAU; T.y = -4; if (q > 1.05 && q < 1.75) T.face = 'laugh'; once(0, q, .15, 'ratchet'); } },
    snake: { dur: 2.8, sly: true, f(q, T){ T.b = .04; if (q < .3) T.lx = 3; else if (q < 1){ T.x = -84; T.y = -14; T.r = -.6; T.lx = 2; } else if (q < 2.4){ T.x = -92 + sin(q * 4) * 5; T.y = 40; T.s = 1.45; T.r = -.2 + sin(q * 3) * .12; T.lx = -1; T.ly = 3; T.face = 'smile'; } once(0, q, .3, 'boing'); } },
    // 내가 움직이면 나오는 반응
    caught:{ dur: 1.7, f(q, T){ if (q < .4){ T.y = -11; T.s = .95; T.wide = 1; T.rate = 24; T.L = [200, 122]; T.R = [280, 122]; T.face = 'gasp'; } else if (q < 1.55){ T.x = 9; T.r = .13; T.lx = 3; T.ly = -3; T.o = 1; T.note = q - .4; } once(0, q, 0, 'gasp'); once(1, q, .5, 'whistle'); } },
    flinch:{ dur: 1.1, f(q, T){ if (q < .95){ T.y = -8; T.s = .96; T.x = sin(q * 46) * 1.2; T.wide = .7; T.ly = 2; T.L = [196, 123]; T.R = [284, 123]; T.rate = 15; T.face = 'gasp'; } } },
    eager: { dur: 1.2, f(q, T){ if (q < 1.05){ T.y = 15; T.s = 1.2; T.r = sin(q * 5) * .05; T.ly = 2.4; T.face = 'smile'; T.rate = 12; } } },
    curious:{ dur: 1.4, f(q, T){ if (q < 1.2){ T.x = dir * 27; T.y = 17; T.s = 1.13; T.r = dir * .15; T.lx = dir * 3; T.ly = 3; T.rate = 12; } } }
  };
  const HABIT = [['wipe'], ['hat'], ['spin', 'snake']];
  function begin(k, t){ g = G[k]; t0 = t; last = k; rang = 0; }
  function choose(t){
    const S = V.S, menu = V.turn === 'menu', hurry = !menu && V.turnEnd && V.turnEnd / 1000 - t < 4.5;
    // 훔쳐보는 몸짓을 가장 자주 넣음
    let a = calm ? ['look', 'tie', 'chin'] : menu ? ['look', 'stare', 'tie', 'toss', ...HABIT[V.stage].filter(k => k !== 'snake')] : hurry ? ['drum', 'stare', 'look'] : ['mine', 'mine', 'deck', 'deck', 'stare', 'look', 'tie', 'chin', 'toss', 'drum', ...HABIT[V.stage], ...HABIT[V.stage]];
    a = a.filter(k => k !== last && !(V.cuff && G[k].hands) && !(k === 'deck' && V.deckN < 1)); const k = a[Math.random() * a.length | 0] || 'look';
    const it = S && S.me.items.length ? Scene.itemPos('me', Math.random() * S.me.items.length | 0)[0] : 0; dir = it ? it < 240 ? -1 : 1 : -1;
    begin(k, t);
  }
  // 내가 스틱을 움직였을 때 game.js가 부름
  function poke(){
    if (!V.turn || calm) return; const q = now - t0;
    if (g && g.sly && q > .55 && q < g.dur - .35){ begin('caught', now); return; }
    if (g === G.caught && q < 1) return;
    const k = V.focus === 'dl' ? 'flinch' : V.focus === 'me' ? 'eager' : 'curious'; if (k === 'curious') dir = V.look || 1;
    if (g !== G[k] || q > .8 || k === 'curious') begin(k, now);
  }

  /* ---------- 카드나 아이템을 지켜봄 ---------- */
  function watch(t, T){
    const h = V.hero; T.lx = clamp((h.x - 240) / 30, -3, 3); T.ly = clamp((h.y - 95) / 22, -2, 3);
    if (h.flip < .6){                                                // 아직 뒷면
      if (V.focus === 'me'){ T.y = 11; T.s = 1.13; T.face = 'smile'; } else { T.y = -6; T.x = sin(t * 40) * 1.1; T.wide = .5; if (!V.cuff){ T.L = [198, 125]; T.R = [282, 125]; } }
    } else if (!h.joker){ if (V.focus === 'me'){ T.r = sin(t * 10) * .14; T.y = 5; T.ly = 3; T.face = 'gasp'; } else { T.y = 2 + 5 * Math.abs(sin(t * 6)); T.face = 'smile'; } }
  }
  function item(q, T){
    const A = V.act.A, I = ItemShow;
    if (A === I.peek){ if (q > .45 && q < 2){ T.x = 63 + sin(q * 6) * 3; T.y = 12 + sin(q * 4) * 4; T.s = 1.06; T.r = .34; T.lx = -3; T.ly = 3; T.wide = .6; } }      // 내가 보는 카드를 옆에서 넘겨다봄
    else if (A === I.burn){ T.ly = 2; if (q > .8){ T.y = -8; T.wide = .7; T.face = 'gasp'; if (!V.cuff){ T.L = [196, 121]; T.R = [284, 121]; } } }
    else if (A === I.swap){ T.ly = 3; T.lx = sin(q * q * 9) * 3; T.r = sin(q * q * 9) * .1; if (q > 1.24){ T.y = -7; T.wide = 1; } }
    else if (A === I.heal){ T.ly = q < 1.1 ? 2 : 3; T.lx = q < 1.1 ? 0 : -3; T.r = q < 1.1 ? .1 : -.1; T.y = 5; }
    else if (A === I.red){ T.lx = q < .98 ? 0 : -3; T.ly = q > .4 && q < .85 ? -3 : 3; if (q > .98){ T.y = -8; T.wide = 1; T.face = 'gasp'; } }
    else if (A === I.cuff){ T.ly = 3; if (q < .72) T.wide = .8; else { T.y = 6; T.r = sin(q * 20) * .06; } }
  }

  function update(t, dt){
    now = t; const T = { x: 0, y: 0, s: 1, r: 0, lx: V.look * 1.6, ly: V.focus === 'me' ? 1.6 : V.focus === 'dl' ? -1 : 0, hat: 0, corner: 0, wide: 0, spin: 0, b: .45, rate: 9 };
    const free = V.turn && !V.act && !V.hero && V.rise > .97; if (!free){ g = null; next = t + (V.turn === 'menu' ? 1 : .55); }
    if (V.act && ItemShow[V.act.k] === V.act.A && V.act.E.me && V.act.k !== 'release') item(t - V.act.t0 / 1000, T);
    else if (V.act || V.face === 'hurt' || V.face === 'laugh'){}
    else if (V.hero) watch(t, T);
    else if (V.think){ const q = t - V.think; T.r = .15; T.x = 4; if (!V.cuff) T.R = [257, 113]; T.lx = q < .45 ? -3 : 0; T.ly = q < .45 ? 3 : 1; if (q > .45) T.s = 1.07; T.tapL = true; }
    else if (V.fan.length){ T.ly = 3; T.y = 4; T.lx = sin(t * 3) * 2; }
    else if (free){ if (!g && t > next) choose(t); if (g){ const q = t - t0; if (q >= g.dur){ g = null; next = t + .35 + Math.random() * .8; } else g.f(q, T); } }
    const k = 1 - Math.exp(-dt * T.rate), hl = T.L || [V.handL.x, V.handL.y], hr = T.R || [V.handR.x, V.handR.y];
    for (const n of ['x', 'y', 's', 'r', 'hat', 'corner', 'wide', 'b']) P[n] += (T[n] - P[n]) * k;
    P.lx += (T.lx - P.lx) * Math.min(1, dt * 16); P.ly += (T.ly - P.ly) * Math.min(1, dt * 16);
    P.Lx += (hl[0] - V.handL.x - P.Lx) * k; P.Ly += (hl[1] - V.handL.y - P.Ly) * k; P.Rx += (hr[0] - V.handR.x - P.Rx) * k; P.Ry += (hr[1] - V.handR.y - P.Ry) * k;
    P.spin = T.spin; P.tapL = !!T.tapL; P.tapR = !!T.tapR; P.o = !!T.o; P.face = T.face || null; P.coin = T.coin ?? null; P.sweat = T.sweat ?? null; P.note = T.note ?? null;
  }
  // 손에서 튀는 금화, 땀, 휘파람 소리표. 장갑 위에 그림
  function extra(c, B){
    if (P.coin !== null){ const y = B.y - 24 - 46 * sin(P.coin * Math.PI), w = Math.abs(Math.cos(P.coin * 14)); c.fillStyle = '#8f5d12'; c.beginPath(); c.ellipse(B.x + 1, y + 1, 6 * w + 1, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#f2bd3d'; c.beginPath(); c.ellipse(B.x, y, 6 * w + .6, 6, 0, 0, TAU); c.fill(); }
    if (P.sweat !== null) for (let i = 0; i < 3; i++){ const k = (P.sweat * 1.2 + i / 3) % 1; c.globalAlpha = 1 - k; circle(c, V.head.x + (i - 1) * 25 + (i ? 4 : -4) * k, V.head.y - 18 + k * k * 34, 2.4, '#8fdcf5'); }
    if (P.note !== null) for (let i = 0; i < 2; i++){ const k = P.note * 1.1 - i * .35; if (k <= 0 || k >= 1) continue; const x = V.head.x + 24 + k * 26 + sin(k * 9) * 3, y = V.head.y - 2 - k * 40; c.globalAlpha = 1 - k; circle(c, x, y, 3, '#ffe07a'); line(c, [[x + 2.4, y], [x + 2.4, y - 11], [x + 7, y - 8]], 1.6, '#ffe07a'); }
    c.globalAlpha = 1;
  }
  window.Idle = { update, poke, extra, G, now: () => g, start(k, d = 1){ dir = d; begin(k, now); } };
})();
