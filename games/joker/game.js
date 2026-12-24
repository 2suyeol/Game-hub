/*
 * game.js — 조커 룰렛의 진행과 조작
 * 흐름: 시작 화면 → 연습 → 딜러 1 → 딜러 2 → 기록. 이기면 바로 다음 딜러로 넘어감
 */
(function(){
  const R = Rules, V = Scene.V, $ = id => document.getElementById(id);
  const TURN_SEC = 12, INTRO_SEC = 8;            // 이 안에 안 고르면 저절로 넘어감 (줄이 밀리지 않게)
  const LIFT = { deg: 24, ms: 260 };             // 조이콘을 이만큼 빨리 들어 올리면 뒤집기
  const fmt = n => Math.round(n).toLocaleString();

  /* ---------- 크기 ---------- */
  function resize(){
    const h = Math.min(innerHeight, innerWidth * 9 / 16), s = $('stage').style;
    s.height = h + 'px'; s.width = h * 16 / 9 + 'px'; s.fontSize = h / 100 + 'px';
  }
  addEventListener('resize', resize); resize();

  /* ---------- 시간: 건너뛰거나 나가면 기다리던 것이 모두 멈춤 ---------- */
  const STOP = Symbol('stop');
  let gen = 0, waiting = null;
  const wait = ms => { const g = gen; return new Promise((ok, no) => setTimeout(() => g === gen ? ok() : no(STOP), ms)); };
  function cancel(){ gen++; if (waiting){ const w = waiting; waiting = null; w.no(STOP); } }
  const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  function tween(o, to, ms){
    const g = gen, from = {}, t0 = performance.now(); for (const k in to) from[k] = o[k];
    return new Promise((ok, no) => (function step(){
      if (g !== gen){ no(STOP); return; }
      const k = Math.min(1, (performance.now() - t0) / ms), e = ease(k);
      for (const p in to) o[p] = from[p] + (to[p] - from[p]) * e;
      k < 1 ? requestAnimationFrame(step) : ok();
    })());
  }
  const quiet = p => p.catch(e => { if (e !== STOP) throw e; });
  const HOME = { L: { x: 170, y: 138 }, R: { x: 310, y: 138 } };
  const hands = (l = HOME.L, r = HOME.R, ms = 260) => { quiet(tween(V.handL, l, ms)); return tween(V.handR, r, ms); };

  /* ---------- 글씨 ---------- */
  let S = null, scene = 'menu', since = performance.now(), mine = null, chipShown = 0;
  const go = s => { scene = s; since = performance.now(); };
  // 아래 자막은 연습에서만 나옴. 본게임은 그림과 소리로만 알려줌
  function say(text){ $('say').firstElementChild.textContent = tutoring ? text : ''; }
  // 고른 아이템의 이름과 효과: 그 아이템 바로 아래에 붙는 이름표
  function tag(i){
    const t = $('tag'); t.hidden = i === undefined; if (t.hidden) return;
    const k = S.me.items[i], it = R.ITEMS[k], at = Scene.itemPos('me', i)[0] / Scene.W * 100;
    t.innerHTML = `<b>${it.name}</b>${R.canUse(S, 'me', k) ? it.text : '<span class="j">지금은 쓸 수 없어요</span>'}`;
    const half = t.offsetWidth / t.parentNode.offsetWidth * 50, x = Math.max(23.5 + half, Math.min(82 - half, at));      // 왼쪽 하트와 오른쪽 조작 안내를 가리지 않게
    t.style.left = x + '%'; t.style.setProperty('--at', (at - x + half) / half * 50 + '%');
  }
  const nudge = (...ids) => ids.forEach(id => { const c = $(id).classList; c.remove('nudge'); void $(id).offsetWidth; c.add('nudge'); });
  // 칩을 10,000점 만점 점수로. plus: 방금 얻은 칩이 화면의 점수로는 얼마인지
  const P = n => Records.points('joker', n), plus = n => '+' + fmt(P(S.chips) - P(S.chips - n));
  function gain(text, color, pos = ''){ const g = $('gain'); g.textContent = text; g.style.color = color; g.className = 'shade ' + pos; void g.offsetWidth; g.classList.add('go'); }
  function hud(on){
    for (const id of ['chips', 'who', 'dlName', 'meName']) $(id).hidden = !on;
    if (!on) for (const id of ['count', 'keys', 'fuse', 'tag', 'pickDl', 'pickMe']) $(id).hidden = true;
  }
  // 금화와 조커가 몇 장인지는 섞기 전에만 보여줌. 여기에는 돋보기로 내가 본 카드만 적음
  function count(){
    const k = S && S.me ? S.me.known : null; $('count').hidden = k === null;
    if (k !== null) $('count').innerHTML = `맨 위는<br>${k ? '<i class="j">조커!</i>' : '<i class="g">금화!</i>'}`;
  }
  function sync(){ V.S = S; V.deckN = S.deck.length; V.cracks = S.dl.max - S.dl.hp - V.ghost.dl; count(); }
  function panel(html, low){ const p = $('panel'); p.hidden = !html; p.classList.toggle('low', !!low); p.innerHTML = html || ''; }

  /* ---------- 카드 움직임 ---------- */
  const deckPos = () => { const [x, y] = Scene.T(...Scene.DECK); return { x, y: y - V.deckN * 2.4 }; };
  async function shuffleIn(){
    const cards = [...Array(S.start.gold).fill(false), ...Array(S.start.joker).fill(true)], n = cards.length, gap = Math.min(46, 330 / n);
    V.deckN = 0; V.S = S; $('count').hidden = true;
    V.fan = cards.map(joker => ({ x: 240, y: 118, k: .3, flip: 1, joker }));
    Sound.slide();
    await Promise.all(V.fan.map((f, i) => tween(f, { x: 240 + (i - (n - 1) / 2) * gap, y: 176, k: .68 }, 380)));
    $('deal').hidden = false; $('deal').innerHTML = `<span class="g">금화 ${S.start.gold}장</span> · <span class="j">조커 ${S.start.joker}장</span>`;
    await wait(1900);
    $('deal').hidden = true; await Promise.all(V.fan.map(f => tween(f, { flip: 0 }, 260))); Sound.shuffle();
    for (let r = 0; r < 3; r++){
      const xs = V.fan.map(f => f.x).sort(() => Math.random() - .5);
      await Promise.all(V.fan.map((f, i) => tween(f, { x: xs[i], y: 176 + (i % 2 ? 9 : -9) }, 170)));
    }
    V.deckN = 0; const d = deckPos(); Sound.slide();
    await Promise.all(V.fan.map((f, i) => tween(f, { x: d.x, y: d.y - i * 2.4, k: .3 }, 260 + i * 25)));
    V.fan = []; sync();
  }
  async function deal(first){
    const got = R.deal(S);
    if (V.cuff){ V.cuff = V.tug = false; Sound.clank(); show('release', { me: true }, ItemShow.release.open); setTimeout(() => { if (V.act && V.act.A === ItemShow.release) V.act = null; }, 460); }      // 새로 섞으면 수갑도 풀림
    if (!first) await wait(500);
    V.deckN = 0;
    const mineItems = S.me.items, theirs = S.dl.items; S.me.items = mineItems.slice(0, mineItems.length - got.me.length); S.dl.items = theirs.slice(0, theirs.length - got.dl.length);
    await quietRestore(shuffleIn(), () => { S.me.items = mineItems; S.dl.items = theirs; });
    for (let i = 0; i < Math.max(got.me.length, got.dl.length); i++){
      if (i < got.me.length) S.me.items = mineItems.slice(0, mineItems.length - got.me.length + i + 1);
      if (i < got.dl.length) S.dl.items = theirs.slice(0, theirs.length - got.dl.length + i + 1);
      Sound.item(); await wait(230);
    }
    S.me.items = mineItems; S.dl.items = theirs;
  }
  const quietRestore = (p, fix) => p.catch(e => { fix(); throw e; });

  // 카드 뒤집기: 더미에서 떠올라 고른 쪽으로 가서, 잠깐 뜸을 들이고 뒤집힘
  async function reveal(who, target){
    const joker = S.deck[0], d = deckPos(), toMe = target === 'me';
    V.focus = target; V.deckN--; V.hero = { x: d.x, y: d.y, k: .3, flip: 0, joker, rot: 0 }; Sound.slide();
    if (who === 'dl') quiet(tween(V.handL, { x: d.x + 8, y: d.y - 8 }, 160).then(() => tween(V.handL, HOME.L, 300)));
    await tween(V.hero, toMe ? { x: 240, y: 158, k: 1.32 } : { x: 240, y: 152, k: .88 }, 420);
    Sound.heart(); await wait(who === 'me' ? 440 : 360); if (Math.random() < .4){ Sound.heart(); await wait(320); }      // 뜸 들이기는 아무렇게나: 남은 카드의 힌트가 되지 않게
    Sound.snap(); await tween(V.hero, { flip: 1 }, 190);
    const res = R.flip(S, who, target), h = V.hero;
    if (joker) await strike(who, target, res);
    else {
      Sound.coin(toMe && who === 'me' ? S.streak : 1); Scene.sparks(h.x, h.y, ['#ffe07a', '#f0b93a', '#fff3c4'], 14);
      if (who === 'me' && toMe){ say(S.streak > 1 ? `금화 연속 ${S.streak}번! 점수를 더 많이 얻고 한 번 더 해요.` : '금화! 점수를 얻고 한 번 더 해요.'); gain(plus(res.chips), '#ffc95c', 'side'); }
      else if (who === 'dl' && !toMe) V.face = 'smile';
      sync(); await wait(820);
      await tween(h, toMe ? who === 'me' ? { x: 34, y: 22, k: .1 } : { x: 240, y: 300, k: .5 } : { x: 310, y: 130, k: .12 }, 240);      // 금화는 받은 쪽이 챙겨 감
    }
    V.hero = null; V.mood = 0; V.face = 'idle'; V.focus = null;
    if (res.skipped && S.me.hp > 0 && S.dl.hp > 0) await rest(R.other(who));
    return res;
  }
  // 조커: 카드에서 무언가 튀어나와 받은 쪽을 때림. 두 배로 아플 때는 두 번 맞음
  async function strike(who, target, res){
    const h = V.hero, toMe = target === 'me'; V.ghost[target] = res.dmg;
    Sound.joker(); V.shake = 5; V.flash = { color: '#ff1f55', a: .55 }; V.mood = 1; Scene.sparks(h.x, h.y, ['#ff3b6e', '#8b1f55', '#ffd84d'], 14); say('조커!');
    for (let n = 0; n < res.dmg; n++){
      const A = Attacks.LIST[Attacks.next()], sh = A.shift || 0;
      await tween(h, toMe ? { x: 240 + sh * .5, y: 128, k: .95 } : { x: 240 + sh, y: 180, k: .8 }, n ? 180 : 300);
      say(A.text); Sound[A.start]();
      V.act = { A, t0: performance.now(), E: { me: toMe, x: h.x, y: h.y - 6, tx: toMe ? 240 : V.head.x, ty: toMe ? 132 : V.head.y - 4 } };
      await wait(A.hit);
      const now = performance.now(), left = --V.ghost[target], [hx, hy] = Scene.heartPos(target, S[target].hp + left);
      Sound[A.sound](); Sound.hurt(); V.shake = toMe ? 20 : 12; V.flash = { color: toMe ? '#ff1f55' : '#fff3d0', a: toMe ? .5 : .28 }; Scene.sparks(hx, hy, ['#d8274f', '#ff7d9c', '#7d1230'], 16);
      if (toMe){ V.face = 'laugh'; Sound.laugh(); V.screen = { k: A.screen, a: 1, seed: Math.random() * 6 }; gain('−♥', '#ff4d7c', 'mine'); }
      else { V.face = 'hurt'; V.kick = { ...A.kick, t0: now / 1000 }; V.mess = { k: A.mess, a: 1 }; Scene.sparks(V.head.x, V.head.y, ['#ffe07a', '#ffffff', '#f0b93a'], 12); quiet(hands({ x: 158, y: 112 }, { x: 322, y: 112 }, 90).then(() => hands(HOME.L, HOME.R, 420))); if (res.chips) gain('+' + fmt(R.CHIP.hit), '#ffc95c', 'side'); }
      sync(); await wait(A.dur - A.hit); V.act = null;
    }
    quiet(tween(h, { k: .04 }, 200)); await wait(toMe ? 420 : 260);
  }
  // 아이템 장면(items.js) 하나를 틀고, 그 장면의 어느 순간까지 기다리는 함수를 돌려줌
  function show(kind, E, from = 0){
    const t0 = performance.now() - from; V.act = { k: kind, A: ItemShow[kind], t0, E };
    return ms => wait(Math.max(0, t0 + ms - performance.now()));
  }
  async function useItem(who, i){
    const it = S[who].items[i], A = ItemShow[it], top = S.deck[0], me = who === 'me', [x, y] = Scene.itemPos(who, i), known = S.me.known !== null, hp = S[who].hp;
    if (!R.use(S, who, i)) return;
    const [hx, hy] = Scene.heartPos(who, it === 'red' ? S[who].max : hp), E = { me, x, y, d: deckPos(), joker: top, known, hx, hy };
    if (it === 'heal') V.ghost[who] = -1; if (it === 'red') V.hold = who;      // 하트와 칩은 날아가서 닿을 때 보이게
    V.focus = null; Sound.item();
    if (!me){ await tween(V.handR, { x: x - 4, y: 130 }, 200); quiet(tween(V.handR, HOME.R, 300)); }
    const till = show(it, E);
    if (it === 'peek'){
      V.deckN--; Sound.slide(); if (!me){ await till(200); quiet(hands({ x: 210, y: 141 }, { x: 277, y: 109 }, 300)); }
      await till(480); Sound.glass(); await till(A.see);
      if (me) Sound.snap(); else V.face = 'smile';
      await till(2080); if (!me) quiet(hands());
    } else if (it === 'burn'){
      V.deckN--; Sound.slide(); await till(A.flip); Sound.snap(); await till(A.open); Sound.click(); await till(A.light); Sound.flick();
      await till(A.catch); Sound.fire(); count(); await till(1300); Sound.fire();
    } else if (it === 'swap'){
      V.deckN--; Sound.slide(); await till(A.spin); Sound.magic(); await till(A.poof); Sound.poof(); Scene.sparks(240, 142, ['#b06ad6', '#f0b93a']); count();
    } else if (it === 'heal'){
      await till(380); Sound.leaf(); await till(A.burst); Sound.pop(); Scene.sparks(240, 144, ['#7ed36b', '#ffe07a', '#2f7a3c'], 18);
      await till(A.arrive); V.ghost[who] = 0; V.pop = { who, i: hp, t0: performance.now() }; Sound.coin(2); Scene.sparks(hx, hy, ['#ff7d9c', '#ffd3dc', '#7ed36b'], 12); gain('+♥', '#7ed36b', me ? 'mine' : 'side'); sync();
    } else if (it === 'cuff'){
      await till(380); if (me) quiet(hands({ x: 200, y: 136 }, { x: 280, y: 136 }, 300));
      await till(A.one); Sound.clank(); V.shake = 4; if (me) V.face = 'hurt';
      await till(A.two); Sound.clank(); V.shake = 6; if (me) V.cuff = V.tug = true;
      await till(1000); Sound.chain(); await till(1500); V.tug = false;
    } else {
      await till(A.toss); Sound.toss(); await till(A.slam); Sound.slam(); V.shake = 10; V.flash = { color: '#ff1f55', a: .45 }; Scene.sparks(E.d.x, E.d.y, ['#ffe07a', '#ff8a2a', '#d8274f'], 22); gain('×2', '#ff4d7c');
      await till(A.join); V.hold = null; Sound.item();
    }
    await till(A.dur); V.act = null; if (V.face !== 'idle') V.face = 'idle';
    sync(); if (S.deck.length === 0) await wait(250);
  }
  // 수갑 때문에 한 차례를 쉼: 버둥거리다가 풀림
  async function rest(who){
    const dl = who === 'dl', till = show('release', { me: dl });
    Sound.chain(); V.tug = dl; if (dl) V.face = 'hurt'; await till(450); Sound.chain(); await till(ItemShow.release.open); Sound.clank(); V.tug = V.cuff = false; V.face = 'idle'; if (dl) quiet(hands()); await till(ItemShow.release.dur); V.act = null;
  }

  /* ---------- 고르기 ---------- */
  // mode 'turn': 위·아래로 상대를, 좌우로 아이템을 고름 / 'ok': A만
  function ask(mode, sec, opt = {}){
    return new Promise((ok, no) => { waiting = { mode, ok, no, ...opt, sel: opt.sel ?? null, until: sec ? performance.now() + sec * 1000 : 0, sec, tick: 0, from: performance.now() }; V.turn = mode === 'turn' && !tutoring; V.turnEnd = waiting.until; paint(); });
  }
  function done(v){ const w = waiting; if (!w) return; waiting = null; V.turn = false; $('tag').hidden = $('fuse').hidden = $('pickDl').hidden = $('pickMe').hidden = $('keys').hidden = true; w.ok(v); }
  const ITEM_ORDER = n => [...Array(n).keys()].sort((a, b) => Scene.itemPos('me', a)[0] - Scene.itemPos('me', b)[0]);
  function paint(){
    const w = waiting; if (!w) return;
    if (w.mode === 'turn'){
      V.focus = w.sel; $('pickDl').hidden = $('pickMe').hidden = false; $('pickDl').classList.toggle('on', w.sel === 'dl'); $('pickMe').classList.toggle('on', w.sel === 'me');
      $('keys').hidden = false; $('keys').innerHTML = '<kbd>▲▼</kbd>누가 받을지<br>' + (S.me.items.length ? '<kbd>◀▶</kbd>아이템<br>' : '') + '<kbd>A</kbd>' + (hasMotion && typeof w.sel !== 'number' ? '또는 휙 들기' : '결정');
      tag(typeof w.sel === 'number' ? w.sel : undefined); say(w.tut);
    }
    if (w.must) JoyGuide.show(w.sel === w.must ? { tap: 'A', at: 'right', size: 40 } : { stick: w.must === 'me' ? 'down' : 'up', at: 'right', size: 40 });
  }
  function key(k){
    const w = waiting, now = performance.now();
    if (k === 'B'){ if (tutoring) skipTutorial(); return; }
    if (scene === 'menu'){ if (k === 'A' && now - since > 400) start(); return; }
    if (scene === 'rank'){ if (k === 'A' && now - since > 600) menu(); return; }
    if (!w || k === 'A' && now - w.from < 180) return;          // 앞 장면에서 누른 A가 넘어오지 않게. 방향은 바로 받음
    if (w.mode === 'ok'){ if (k === 'A' && now - w.from > 500){ Sound.pick(); done(); } return; }
    if (k === 'UP' || k === 'DOWN'){ w.sel = k === 'UP' ? 'dl' : 'me'; V.look = 0; Sound.move(); paint(); Idle.poke(); }
    else if ((k === 'LEFT' || k === 'RIGHT') && S.me.items.length){
      const o = ITEM_ORDER(S.me.items.length), d = k === 'LEFT' ? -1 : 1; let p = o.indexOf(w.sel);
      if (p < 0){ const side = o.filter(i => (Scene.itemPos('me', i)[0] < 240) === (d < 0)); w.sel = side.length ? (d < 0 ? side[side.length - 1] : side[0]) : o[d < 0 ? 0 : o.length - 1]; }
      else w.sel = o[(p + d + o.length) % o.length];
      V.look = Scene.itemPos('me', w.sel)[0] < 240 ? -1 : 1; Sound.move(); paint(); Idle.poke();
    } else if (k === 'A') confirmTurn();
  }
  function confirmTurn(){
    const w = waiting; if (!w || w.mode !== 'turn') return;
    if (w.sel === null){ Sound.move(); nudge('pickDl', 'pickMe'); return; }
    if (typeof w.sel === 'number'){ if (!R.canUse(S, 'me', S.me.items[w.sel])){ Sound.move(); nudge('tag'); return; } Sound.pick(); done({ item: w.sel }); return; }
    if (w.must && w.sel !== w.must){ Sound.move(); return; }
    Sound.pick(); done({ target: w.sel });
  }
  // 조이콘을 위로 휙 들어 올리면 뒤집기 (누구에게 줄지 고른 뒤에만)
  let tilt = [], hasMotion = false;
  Hub.on('motion', o => {
    const now = performance.now(); tilt.push([now, o.b]); while (tilt.length && now - tilt[0][0] > LIFT.ms) tilt.shift();
    const up = o.b - Math.min(...tilt.map(p => p[1])); if (up > 14) hasMotion = true;    // 스틱 조준은 이만큼 빨리 못 움직임 → 진짜 모션
    const w = waiting; if (!w || w.mode !== 'turn' || typeof w.sel !== 'string' || now - w.from < 500) return;
    if (up > LIFT.deg){ tilt = []; confirmTurn(); }
  });

  /* ---------- 한 딜러와의 승부 ---------- */
  async function match(stage){
    R.newMatch(S, stage); V.stage = R.STAGES[stage].look; V.S = S; V.cracks = 0; V.face = 'idle'; V.deckN = 0; V.focus = null; V.lean = 0; V.mess = V.kick = null; V.ghost = { me: 0, dl: 0 }; V.cuff = V.tug = false; V.hold = V.pop = null; S.start = null; count();
    const g = R.STAGES[stage]; hud(true); $('whoN').textContent = g.name; $('whoS').textContent = `딜러 ${stage + 1} / ${R.STAGES.length}`;
    Sound.playMusic(g.look); V.rise = 0; V.dark = .6; quiet(tween(V, { dark: 0 }, 500)); await tween(V, { rise: 1 }, 700); V.face = 'smile'; await wait(900); V.face = 'idle';
    await itemIntro(stage);
    let first = true;
    while (S.me.hp > 0 && S.dl.hp > 0){
      if (!S.deck.length){ await deal(first); if (first && !stage) memo('first', S.last); first = false; }
      S.turn === 'me' ? await myTurn() : await dealerTurn();
    }
    Sound.stopMusic(); return S.dl.hp <= 0;
  }
  async function myTurn(){
    const t0 = performance.now(); sync();
    const a = await ask('turn', TURN_SEC); S.think += (performance.now() - t0) / 1000;
    if ('item' in a) await useItem('me', a.item); else await reveal('me', a.target);
  }
  async function dealerTurn(){
    V.focus = null; V.think = performance.now() / 1000; await wait(850); V.think = 0;
    const a = R.think(S, 'dl', R.STAGES[S.stage].slip);
    if ('item' in a){ await useItem('dl', a.item); return; }
    V.focus = a.target; V.lean = a.target === 'me' ? 5 : 0; await wait(520); await reveal('dl', a.target); V.lean = 0;
  }
  async function itemIntro(stage){
    const old = stage ? R.STAGES[stage - 1].pool : [], fresh = R.STAGES[stage].pool.filter(k => !old.includes(k));
    panel(`<h2>${stage ? '새 아이템이 나와요' : '아이템을 쓸 수 있어요'}</h2><div class="items">${fresh.map(k => `<div><canvas data-k="${k}" width="12" height="12"></canvas><b>${R.ITEMS[k].name}</b><span>${R.ITEMS[k].text}</span></div>`).join('')}</div><p><kbd>◀▶</kbd>로 골라 <kbd>A</kbd>로 써요. 여러 개 써도 내 차례는 그대로예요.\n딜러도 아이템을 씁니다.</p><p><kbd>A</kbd>계속</p>`);
    icons();
    await ask('ok', INTRO_SEC); panel('');
  }

  /* ---------- 연습: 바로 직접 해보고, 동작은 조이콘 그림(joy-guide.js)으로 알려줌 ---------- */
  let tutoring = false;
  // 지난번에 나온 패를 기억해 두고 새로 할 때마다 다른 패로 시작함 (게임을 껐다 켜도)
  const memo = (k, v) => { try{ if (v === undefined) return localStorage.getItem('joker_' + k) || ''; localStorage.setItem('joker_' + k, v); }catch(e){} return ''; };
  function rig(){
    const L = R.lesson(memo('lesson')); memo('lesson', L.gold + ',' + L.joker);
    R.newMatch(S, 0); S.deck = L.deck; S.start = { gold: L.gold, joker: L.joker }; S.chips = 0; return L.mine;
  }
  async function tutorial(){
    tutoring = true; V.stage = R.STAGES[0].look; V.rise = 1; V.dark = 0; V.cracks = 0; hud(true); $('who').hidden = $('chips').hidden = true; const mineN = rig(); sync(); V.deckN = 0; $('tut').hidden = false;
    await shuffleIn();
    const steps = Array.from({ length: mineN }, (_, i) => ['me', i ? '아직 금화가 더 많아요. 한 번 더 뒤집기' : '금화가 더 많았어요. 내가 뒤집기', '']);
    steps.push(['dl', '금화가 줄었어요. 이번엔 딜러에게 넘기기', '조커를 받은 쪽은 하트를 잃어요']);
    for (const [must, text, after] of steps){
      const a = await ask('turn', 0, { must, tut: text }); JoyGuide.hide(); await reveal('me', a.target); if (after){ say(after); await wait(1500); }
    }
    $('tut').hidden = true; say('몇 장인지는 처음에만 보여줘요. 잘 외워 두세요!'); Sound.win(); await wait(2200);
    endTutorial();
  }
  function endTutorial(){ tutoring = false; say(''); $('tut').hidden = true; JoyGuide.hide(); }
  function clean(){ V.hero = null; V.fan = []; V.cuff = V.tug = false; V.hold = V.pop = null; V.mood = 0; V.dark = 0; V.face = 'idle'; V.focus = null; V.lean = 0; V.turn = false; V.think = 0; V.act = V.kick = V.mess = V.screen = null; V.ghost = { me: 0, dl: 0 }; V.handL = { ...HOME.L }; V.handR = { ...HOME.R }; $('deal').hidden = true; panel(''); }
  function skipTutorial(){ if (!tutoring) return; endTutorial(); cancel(); clean(); hud(false); play(); }

  /* ---------- 전체 흐름 ---------- */
  function start(){ Sound.pick(); go('play'); V.turn = false; mine = null; panel(''); S = R.newGame(); quiet(tutorial().then(play)); }
  const play = () => quiet((async () => {
    Hub.begin(); S = R.newGame(memo('first')); chipShown = 0; $('chipN').textContent = '0'; go('play'); let cleared = 0;
    for (let st = 0; st < R.STAGES.length; st++){
      if (!await match(st)){
        V.face = 'laugh'; Sound.lose(); Sound.laugh(); await wait(900);
        await finish('하트가 모두 떨어졌어요', cleared ? `딜러 ${cleared}명을 이겼어요.` : '처음에 보여주는 장수를 외워 두면 유리해요.', cleared); return;
      }
      cleared++; const bonus = R.win(S), last = st === R.STAGES.length - 1; V.face = 'hurt'; V.cracks = 5; Sound.win(); V.shake = 10; Scene.sparks(240, 80, ['#ffe07a', '#f0b93a', '#ff3b6e'], 40); await wait(700); quiet(tween(V, { rise: 0 }, 700));
      gain('이겼어요! ' + plus(bonus), '#ffc95c', 'top'); await wait(1300);
      if (last) await finish('하우스를 이겼어요!', '두 딜러를 모두 쓰러뜨렸어요.', cleared);
    }
  })());
  async function finish(title, text, cleared){
    Sound.stopMusic(); S.cleared = cleared; hud(false); go('result');
    panel(`<h2>${title}</h2><div class="num">${fmt(P(S.chips))}점</div><p>${text}</p>`); await wait(2300);
    if (!Hub.inHub){ rank(); return; }                       // 따로 열었을 때는 입력칸이 없음
    go('entry'); panel('');
    Hub.setPad('form', { title: '기록을 남기시겠어요?', big: fmt(P(S.chips)) + '점', hint: `이긴 딜러 ${cleared}명. 점수가 같으면 빨리 고른 사람이 위예요.`,
      fields: [{ id: 'sid', label: '학번', inputmode: 'numeric', maxlength: 10 }], submit: '기록 등록', skip: '등록 없이 넘어가기' });
  }
  function save(sid){
    const think = Math.round(S.think * 100) / 100;
    mine = Records.add('joker', { sid, score: S.chips, tie: think, info: `이긴 딜러 ${S.cleared}명, 고른 시간 ${think.toFixed(2)}초` });
  }
  const esc = s => String(s).replace(/[&<>"]/g, ch => '&#' + ch.charCodeAt(0) + ';');
  function table(n){
    const all = Records.ranks('joker');
    return all.length ? `<div id="list">${all.slice(0, n).map((r, i) => `<div${mine && r.sid === mine.sid ? ' class="me"' : ''}><span>${i + 1}</span><span>${esc(r.sid)}</span><span>${fmt(r.score)}</span><span>${r.tie ? r.tie.toFixed(2) + '초' : ''}</span></div>`).join('')}</div>` : '';
  }
  function rank(){
    go('rank');
    panel(`<h2>${mine ? `${esc(mine.sid)} 님은 ${mine.rank}위` : fmt(P(S.chips)) + '점'}</h2>${mine && !mine.up ? `<p>이번 점수 ${fmt(mine.score)}, 내 최고 기록 ${fmt(mine.best)}</p>` : ''}${table(6)}<p><kbd>A</kbd>처음으로</p>`); Hub.setPad('dpad');
  }
  function menu(){
    cancel(); endTutorial(); clean(); hud(false); Sound.stopMusic(); go('menu'); mine = null; S = null; V.S = null; V.stage = R.STAGES[Math.floor(Math.random() * R.STAGES.length)].look; V.rise = 1; V.cracks = 0; V.deckN = 0; V.turn = 'menu';
    panel(`<h1>조커 룰렛</h1><p>조커는 딜러에게, 금화는 나에게.\n몇 장인지는 처음에만 보여줘요. 잘 외워 두세요!</p>${table(3)}<p><kbd>A</kbd>시작</p>`, true); Hub.setPad('dpad');
  }

  /* ---------- 입력 ---------- */
  Hub.on('button', b => { if (b.down) key(b.key); });
  Hub.on('form', d => { if (scene === 'entry'){ save(d.values.sid); rank(); } });
  Hub.on('formSkip', () => { if (scene === 'entry') rank(); });
  Hub.on('exit', () => { cancel(); scene = 'exit'; Sound.close(); });
  if (Hub.inHub){                                // 게임 센터 안에서도 노트북 키보드로 시험할 수 있게
    const K = { Space: 'A', Enter: 'A', KeyZ: 'A', KeyX: 'B', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT' };
    addEventListener('keydown', e => { const k = K[e.code]; if (!k || e.repeat) return; e.preventDefault(); Hub.activity(); key(k); });
    addEventListener('mousedown', () => { Hub.activity(); if (scene === 'menu' || scene === 'rank' || waiting && waiting.mode === 'ok') key('A'); });
    window.focus();
  }
  const clickPick = (el, fn) => el.addEventListener('mousedown', e => { e.stopPropagation(); Hub.activity(); fn(e); });
  clickPick($('pickDl'), () => { if (waiting && waiting.mode === 'turn'){ waiting.sel = 'dl'; paint(); confirmTurn(); } });
  clickPick($('pickMe'), () => { if (waiting && waiting.mode === 'turn'){ waiting.sel = 'me'; paint(); confirmTurn(); } });

  function icons(){ $('panel').querySelectorAll('canvas').forEach(old => { const c = old.cloneNode(); old.replaceWith(c); c.getContext('2d').drawImage(Scene.sprites[c.dataset.k], 0, 0); }); }
  Scene.onRepaint = icons;

  (function loop(now){
    if (scene === 'exit') return;
    requestAnimationFrame(loop);                 // 먼저 예약: 한 번 오류가 나도 화면이 멈추지 않음
    const w = waiting;
    if (w && w.until){
      const left = (w.until - now) / 1000; $('fuse').hidden = w.mode !== 'turn'; $('fuse').firstElementChild.style.transform = `scaleX(${Math.max(0, left / w.sec)})`;
      if (w.mode === 'turn' && left < 4 && Math.ceil(left * 2) !== w.tick){ w.tick = Math.ceil(left * 2); Sound.tick(); }
      if (left <= 0) done(w.mode === 'turn' ? { target: 'me', late: true } : undefined);
    }
    const chips = S ? P(S.chips) : chipShown;
    if (chipShown !== chips){ const d = chips - chipShown; chipShown = Math.abs(d) < 8 ? chips : chipShown + d * .12; $('chipN').textContent = fmt(chipShown); }
    for (const id of ['dlName', 'meName', 'count']) $(id).style.opacity = 1 - V.dark;
    Scene.draw(now);
  })(performance.now());

  window.Joker = { get S(){ return S; }, get scene(){ return scene; }, get waiting(){ return waiting; }, get tutoring(){ return tutoring; }, start, menu, play };
  menu(); Hub.ready();
})();
