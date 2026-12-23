/*
 * game.js — 조커 룰렛의 진행과 조작
 * 흐름: 시작 화면 → 시범 → 따라 하기 → 딜러 1 → (두 배 도전?) → 딜러 2 → (두 배 도전?) → 딜러 3 → 기록
 */
(function(){
  const R = Rules, V = Scene.V, $ = id => document.getElementById(id);
  const TURN_SEC = 12, CHOICE_SEC = 15;          // 이 안에 안 고르면 저절로 넘어감 (줄이 밀리지 않게)
  const RANK_KEY = 'joker_rank';
  const LIFT = { deg: 24, ms: 260 };             // 조이콘을 이만큼 빨리 들어 올리면 뒤집기
  const fmt = n => Math.round(n).toLocaleString();
  const eul = s => s + ((s.charCodeAt(s.length - 1) - 0xAC00) % 28 ? '을' : '를');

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
  function say(text, big){ const p = $('say').firstElementChild; p.textContent = text || ''; p.classList.toggle('big', !!big); }
  function gain(text, color){ const g = $('gain'); g.textContent = text; g.style.color = color; g.classList.remove('go'); void g.offsetWidth; g.classList.add('go'); }
  function hud(on){
    for (const id of ['chips', 'who', 'dlName', 'meName']) $(id).hidden = !on;
    if (!on) for (const id of ['count', 'keys', 'fuse', 'pickDl', 'pickMe']) $(id).hidden = true;
  }
  function count(){
    $('count').hidden = !S || !S.start; if (!S || !S.start) return;
    $('count').innerHTML = `섞은 카드<br><i class="g">금화 ${S.start.gold}</i> · <i class="j">조커 ${S.start.joker}</i>` + (S.me.known === null ? '' : `<br>맨 위는 ${S.me.known ? '<i class="j">조커!</i>' : '<i class="g">금화!</i>'}`);
  }
  function sync(flying){ V.S = S; V.deckN = S.deck.length; V.used = flying ? S.used.slice(0, -1) : S.used;   // flying: 방금 뒤집은 카드는 아직 공중에 있음
    V.cracks = S.dl.max - S.dl.hp; count(); }
  function panel(html, low){ const p = $('panel'); p.hidden = !html; p.classList.toggle('low', !!low); p.innerHTML = html || ''; }

  /* ---------- 카드 움직임 ---------- */
  const deckPos = () => { const [x, y] = Scene.T(...Scene.DECK); return { x, y: y - V.deckN * 2.4 }; };
  async function shuffleIn(){
    const cards = [...Array(S.start.gold).fill(false), ...Array(S.start.joker).fill(true)], n = cards.length, gap = Math.min(46, 330 / n);
    V.deckN = 0; V.used = []; V.usedMax = n; V.S = S; $('count').hidden = true;
    V.fan = cards.map(joker => ({ x: 240, y: 118, k: .3, flip: 1, joker }));
    Sound.slide();
    await Promise.all(V.fan.map((f, i) => tween(f, { x: 240 + (i - (n - 1) / 2) * gap, y: 176, k: .68 }, 380)));
    $('say').firstElementChild.classList.add('big'); $('say').firstElementChild.innerHTML = `<span class="g">금화 ${S.start.gold}장</span> · <span class="j">조커 ${S.start.joker}장</span>`;
    await wait(1500);
    await Promise.all(V.fan.map(f => tween(f, { flip: 0 }, 260))); Sound.shuffle();
    for (let r = 0; r < 3; r++){
      const xs = V.fan.map(f => f.x).sort(() => Math.random() - .5);
      await Promise.all(V.fan.map((f, i) => tween(f, { x: xs[i], y: 176 + (i % 2 ? 9 : -9) }, 170)));
    }
    V.deckN = 0; const d = deckPos(); Sound.slide();
    await Promise.all(V.fan.map((f, i) => tween(f, { x: d.x, y: d.y - i * 2.4, k: .3 }, 260 + i * 25)));
    V.fan = []; sync();
  }
  async function deal(first){
    const got = R.deal(S); say(first ? '' : '카드를 다시 섞어요. 내 차례부터!');
    if (!first) await wait(500);
    V.used = []; V.deckN = 0;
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
    const joker = S.deck[0], d = deckPos(), toMe = target === 'me', odds = R.jokers(S) / S.deck.length;
    V.focus = target; V.deckN--; V.hero = { x: d.x, y: d.y, k: .3, flip: 0, joker, rot: 0 }; Sound.slide();
    if (who === 'dl') quiet(tween(V.handL, { x: d.x + 8, y: d.y - 8 }, 160).then(() => tween(V.handL, HOME.L, 300)));
    await tween(V.hero, toMe ? { x: 240, y: 158, k: 1.32 } : { x: 240, y: 152, k: .88 }, 420);
    if (odds > 0 && odds < 1){ Sound.heart(); await wait(who === 'me' ? 460 : 380); if (odds >= .5){ Sound.heart(); await wait(340); } }
    Sound.snap(); await tween(V.hero, { flip: 1 }, 190);
    const res = R.flip(S, who, target), h = V.hero;
    if (joker){
      Sound.joker(); V.shake = 14; V.flash = { color: '#ff1f55', a: 1 }; V.mood = 1; Scene.sparks(h.x, h.y, ['#ff3b6e', '#8b1f55', '#ffd84d']);
      const extra = res.dmg > 1 ? ` 기세까지 실려 하트 ${res.dmg}개!` : '';
      if (toMe){ V.face = 'laugh'; Sound.laugh(); say('조커! 내 하트가 깎였어요.' + extra); gain('−' + '♥'.repeat(res.dmg), '#ff4d7c'); await wait(560); Sound.hurt(); V.dark = 1; sync(true); await wait(300); Sound.heart(); await tween(V, { dark: 0 }, 620); }
      else { V.face = 'hurt'; Sound.hurt(); say(who === 'me' ? '조커! 딜러의 하트를 깎았어요.' + extra : '딜러가 스스로 조커를 뒤집었어요!'); if (res.chips) gain('+' + fmt(res.chips), '#ffc95c'); sync(true); await wait(1050); }
    } else {
      Sound.coin(toMe && who === 'me' ? Math.min(3, S.streak) : 1); Scene.sparks(h.x, h.y, ['#ffe07a', '#f0b93a', '#fff3c4'], 14);
      if (who === 'me' && toMe){ say(`금화! 기세가 오르고 한 번 더 해요.${S.streak > 1 ? ` 연속 ${S.streak}번` : ''}`); gain('+' + fmt(res.chips), '#ffc95c'); }
      else if (who === 'me') say(S.dl.cap ? '금화를 딜러에게 줘 버렸어요. 딜러의 기세가 올라요.' : '금화였어요. 딜러에게 차례만 넘어가요.');
      else if (toMe){ V.face = 'idle'; say('금화가 왔어요! 내 기세가 올라요.'); }
      else { V.face = 'smile'; say('딜러가 금화를 뒤집고 한 번 더 해요.'); }
      sync(true); await wait(820);
    }
    const u = Scene.T(...Scene.usedPos(S.used.length - 1, V.usedMax));
    await tween(h, { x: u[0], y: u[1], k: .28 }, 230);
    V.hero = null; V.mood = 0; V.face = 'idle'; V.focus = null; V.used = S.used;
    if (res.skipped && S.me.hp > 0 && S.dl.hp > 0){ Sound.chain(); say(who === 'me' ? '딜러는 수갑 때문에 쉬어요. 다시 내 차례!' : '나는 수갑 때문에 쉬어요. 다시 딜러 차례!'); await wait(1000); }
    return res;
  }
  async function useItem(who, i){
    const it = S[who].items[i], top = S.deck[0], d = deckPos(), me = who === 'me', name = R.ITEMS[it].name, res = R.use(S, who, i);
    if (!res) return;
    V.focus = null; Sound.item(); say(me ? `${name}: ${R.ITEMS[it].text}` : `딜러가 ${eul(name)} 썼어요.`);
    if (!me){ quiet(tween(V.handR, { x: 330, y: 138 }, 160).then(() => tween(V.handR, HOME.R, 260))); await wait(420); }
    if (it === 'peek'){
      V.deckN--; V.hero = { x: d.x, y: d.y, k: .3, flip: 0, joker: top }; Sound.slide();
      if (me){ await tween(V.hero, { x: 240, y: 170, k: 1.1 }, 300); Sound.snap(); await tween(V.hero, { flip: 1 }, 180); say(top ? '맨 위 카드는 조커예요. 딜러에게 넘기면 딱이죠!' : '맨 위 카드는 금화예요. 내가 뒤집으면 이득!'); await wait(1150); await tween(V.hero, { flip: 0 }, 160); }
      else { await tween(V.hero, { x: 240, y: 96, k: .62 }, 320); V.face = 'smile'; say('딜러가 맨 위 카드를 훔쳐보고 웃어요…'); await wait(950); }
      await tween(V.hero, { x: d.x, y: d.y, k: .3 }, 240); V.hero = null;
    } else if (it === 'burn'){
      V.deckN--; V.hero = { x: d.x, y: d.y, k: .3, flip: 0, joker: top }; await tween(V.hero, { x: 240, y: 158, k: .95 }, 280); Sound.snap(); await tween(V.hero, { flip: 1 }, 170);
      Sound.fire(); V.burn = 1; say(`${me ? '' : '딜러가 '}${top ? '조커' : '금화'}를 태워 버렸어요.`); await wait(900); await tween(V.hero, { y: 100, k: .1 }, 260); V.burn = 0; V.hero = null;
    } else if (it === 'swap'){
      V.deckN--; V.hero = { x: d.x, y: d.y, k: .3, flip: 0, joker: top, rot: 0 }; await tween(V.hero, { x: 240, y: 158, k: .8 }, 260); Sound.shuffle(); await tween(V.hero, { rot: Math.PI * 4 }, 560); V.hero.rot = 0; Scene.sparks(240, 158, ['#b06ad6', '#f0b93a']);
      say(`맨 위 카드가 반대로 바뀌었어요.${me && S.me.known !== null ? ` 이제 ${S.me.known ? '조커' : '금화'}예요!` : ''}`); await wait(750); await tween(V.hero, { x: d.x, y: d.y, k: .3 }, 220); V.hero = null;
    } else if (it === 'heal'){ Sound.coin(2); gain('+♥', '#7ed36b'); sync(); await wait(700); }
    else if (it === 'cuff'){ Sound.chain(); if (!me) say('딜러가 수갑을 채웠어요. 다음 내 차례는 쉬어요.'); await wait(900); }
    else if (it === 'red'){ Sound.fire(); say(me ? '기세가 올랐어요. 다음 조커는 더 아파요!' : '딜러의 기세가 올랐어요. 조심하세요!'); await wait(850); }
    sync(); if (S.deck.length === 0) await wait(250);
  }

  /* ---------- 고르기 ---------- */
  // mode 'turn': 위·아래로 상대를, 좌우로 아이템을 고름 / 'two': 좌우로 둘 중 하나 / 'ok': A만
  function ask(mode, sec, opt = {}){
    return new Promise((ok, no) => { waiting = { mode, ok, no, ...opt, sel: opt.sel ?? null, until: sec ? performance.now() + sec * 1000 : 0, sec, tick: 0, from: performance.now() }; paint(); });
  }
  function done(v){ const w = waiting; if (!w) return; waiting = null; $('fuse').hidden = $('pickDl').hidden = $('pickMe').hidden = $('keys').hidden = true; w.ok(v); }
  const ITEM_ORDER = n => [...Array(n).keys()].sort((a, b) => Scene.itemPos('me', a)[0] - Scene.itemPos('me', b)[0]);
  function paint(){
    const w = waiting; if (!w) return;
    if (w.mode === 'turn'){
      V.focus = w.sel; $('pickDl').hidden = $('pickMe').hidden = false; $('pickDl').classList.toggle('on', w.sel === 'dl'); $('pickMe').classList.toggle('on', w.sel === 'me');
      $('keys').hidden = false; $('keys').innerHTML = '<kbd>▲▼</kbd>누가 받을지<br>' + (S.me.items.length ? '<kbd>◀▶</kbd>아이템<br>' : '') + '<kbd>A</kbd>' + (hasMotion && typeof w.sel !== 'number' ? '또는 휙 들기' : '결정');
      if (typeof w.sel === 'number'){ const it = R.ITEMS[S.me.items[w.sel]]; say(`${it.name}: ${it.text}` + (R.canUse(S, 'me', S.me.items[w.sel]) ? '' : '\n지금은 쓸 수 없어요')); }
      else if (w.sel) say(w.sel === 'me' ? (w.tut || '금화면 기세 +1과 한 번 더, 조커면 내 하트 −1') : (w.tut || `조커면 딜러 하트 −${1 + S.me.heat}, ${S.dl.cap ? '금화면 딜러 기세 +1' : '금화면 차례가 넘어가요'}`));
      else say(w.tut || '내 차례예요. 이 카드를 누가 받을까요?');
    }
    if (w.mode === 'two') document.querySelectorAll('.opts button').forEach((b, i) => b.classList.toggle('on', i === w.sel));
  }
  function key(k){
    const w = waiting, now = performance.now();
    if (w && w.mode === 'show') return;
    if (k === 'B'){ if (tutoring) skipTutorial(); return; }
    if (scene === 'menu'){ if (k === 'A' && now - since > 400) start(); return; }
    if (scene === 'rank'){ if (k === 'A' && now - since > 600) menu(); return; }
    if (!w || k === 'A' && now - w.from < 180) return;          // 앞 장면에서 누른 A가 넘어오지 않게. 방향은 바로 받음
    if (w.mode === 'ok'){ if (k === 'A' && now - w.from > 500){ Sound.pick(); done(); } return; }
    if (w.mode === 'two'){
      if (k === 'LEFT' || k === 'RIGHT'){ w.sel = k === 'LEFT' ? 0 : 1; Sound.move(); paint(); }
      else if (k === 'A' && w.sel !== null && now - w.from > 600){ Sound.pick(); done(w.sel); }
      return;
    }
    if (k === 'UP' || k === 'DOWN'){ w.sel = k === 'UP' ? 'dl' : 'me'; V.look = 0; Sound.move(); paint(); }
    else if ((k === 'LEFT' || k === 'RIGHT') && S.me.items.length){
      const o = ITEM_ORDER(S.me.items.length), d = k === 'LEFT' ? -1 : 1; let p = o.indexOf(w.sel);
      if (p < 0){ const side = o.filter(i => (Scene.itemPos('me', i)[0] < 240) === (d < 0)); w.sel = side.length ? (d < 0 ? side[side.length - 1] : side[0]) : o[d < 0 ? 0 : o.length - 1]; }
      else w.sel = o[(p + d + o.length) % o.length];
      V.look = Scene.itemPos('me', w.sel)[0] < 240 ? -1 : 1; Sound.move(); paint();
    } else if (k === 'A') confirmTurn();
  }
  function confirmTurn(){
    const w = waiting; if (!w || w.mode !== 'turn') return;
    if (w.sel === null){ say('▲ 딜러에게, ▼ 나에게. 먼저 골라주세요.'); return; }
    if (typeof w.sel === 'number'){ if (!R.canUse(S, 'me', S.me.items[w.sel])){ Sound.pick(); return; } Sound.pick(); done({ item: w.sel }); return; }
    if (w.must && w.sel !== w.must){ say(w.must === 'me' ? '이번에는 ▼로 "내가 뒤집기"를 골라보세요.' : '이번에는 ▲로 "딜러에게 넘기기"를 골라보세요.'); Sound.move(); return; }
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
    R.newMatch(S, stage); V.stage = stage; V.S = S; V.cracks = 0; V.face = 'idle'; V.used = []; V.deckN = 0; V.focus = null; V.lean = 0; S.start = null; count();
    const g = R.STAGES[stage]; hud(true); $('whoN').textContent = g.name; $('whoS').textContent = `딜러 ${stage + 1} / ${R.STAGES.length}`;
    Sound.playMusic(stage); V.rise = 0; V.dark = .6; say(''); quiet(tween(V, { dark: 0 }, 500)); await tween(V, { rise: 1 }, 700); V.face = 'smile'; say(`${g.name}의 하트 ${g.hp}개를 모두 없애면 이겨요.`); await wait(1500); V.face = 'idle';
    if (stage) await itemIntro(stage);
    let first = true;
    while (S.me.hp > 0 && S.dl.hp > 0){
      if (!S.deck.length){ await deal(first); first = false; }
      S.turn === 'me' ? await myTurn() : await dealerTurn();
    }
    Sound.stopMusic(); return S.dl.hp <= 0;
  }
  async function myTurn(){
    const t0 = performance.now(); sync();
    const a = await ask('turn', TURN_SEC); S.think += (performance.now() - t0) / 1000;
    if (a.late) say('시간이 다 됐어요. 내가 뒤집습니다!');
    if ('item' in a) await useItem('me', a.item); else await reveal('me', a.target);
  }
  async function dealerTurn(){
    V.focus = null; V.handL.tap = true; say('딜러가 고민하고 있어요…'); await wait(650); V.handL.tap = false;
    const a = R.think(S, 'dl', R.STAGES[S.stage].slip);
    if ('item' in a){ await useItem('dl', a.item); return; }
    V.focus = a.target; say(a.target === 'me' ? '딜러가 나에게 넘깁니다!' : '딜러가 직접 뒤집습니다.'); V.lean = a.target === 'me' ? 5 : 0; await wait(520); await reveal('dl', a.target); V.lean = 0;
  }
  async function itemIntro(stage){
    const old = stage > 1 ? R.STAGES[stage - 1].pool : [], fresh = R.STAGES[stage].pool.filter(k => !old.includes(k));
    panel(`<h2>${stage > 1 ? '새 아이템이 나와요' : '이제 아이템을 써요'}</h2><div class="items">${fresh.map(k => `<div><canvas data-k="${k}" width="12" height="12"></canvas><b>${R.ITEMS[k].name}</b><span>${R.ITEMS[k].text}</span></div>`).join('')}</div><p><kbd>◀▶</kbd>로 골라 <kbd>A</kbd>로 써요. 여러 개 써도 내 차례는 그대로예요.\n딜러도 아이템을 씁니다.${stage === 1 ? ' 이제 딜러도 금화를 받으면 기세가 올라요.' : ''}</p><p><kbd>A</kbd>계속</p>`);
    $('panel').querySelectorAll('canvas').forEach(c => c.getContext('2d').drawImage(Scene.sprites[c.dataset.k], 0, 0));
    say(''); await ask('ok', 14); panel('');
  }

  /* ---------- 연습: 시범을 먼저 보여주고 같은 카드로 따라 하기 ---------- */
  let tutoring = false;
  function rig(){ R.newMatch(S, 0); S.dl.hp = S.dl.max = 3; S.deck = [false, true, false]; S.start = { gold: 2, joker: 1 }; S.chips = 0; }
  function stick(dy, a){ $('joyS').setAttribute('cy', 16 + dy * 9); $('joyA').setAttribute('class', a ? 'on' : ''); }
  const tag = (text, mine) => { $('tut').hidden = false; $('tut').classList.toggle('go', mine); $('tut').firstElementChild.textContent = text; };
  async function ghost(target, text){
    waiting = { mode: 'show', sel: null, no(){}, ok(){} }; V.focus = null; $('pickDl').hidden = $('pickMe').hidden = false; $('pickDl').classList.remove('on'); $('pickMe').classList.remove('on'); say(text); stick(0); await wait(1500);
    V.focus = target; stick(target === 'me' ? 1 : -1); $(target === 'me' ? 'pickMe' : 'pickDl').classList.add('on'); Sound.move(); await wait(900);
    stick(0, true); Sound.pick(); await wait(350); stick(0); waiting = null; $('pickDl').hidden = $('pickMe').hidden = true;
  }
  async function tutorial(){
    tutoring = true; V.stage = 0; V.rise = 1; V.dark = 0; V.cracks = 0; hud(true); $('who').hidden = $('chips').hidden = true; rig(); sync(); V.deckN = 0; V.used = []; $('count').hidden = true;
    tag('시범 · 먼저 보세요', false); $('joy').removeAttribute('hidden'); say('딜러와 카드를 번갈아 뒤집어요.\n상대의 하트를 먼저 모두 없애면 이겨요.'); await wait(2300);
    await shuffleIn();
    await ghost('me', '금화가 더 많네요. ▼를 골라 내가 뒤집어 볼게요.'); await reveal('me', 'me'); say('금화를 받으면 불꽃이 켜져요. 이게 기세예요!'); await wait(1700);
    await ghost('dl', '이제 조커가 나올 것 같아요. ▲로 딜러에게 넘겨요.'); await reveal('me', 'dl'); say('조커를 받은 쪽은 하트를 잃어요. 기세가 있으면 더 많이!'); await wait(1900);
    rig(); sync(); tag('이제 따라 해보세요!', true); Sound.win(); stick(0);
    for (const [must, text] of [['me', '스틱을 아래로 내려 "내가 뒤집기"를 고르고 A!'], ['dl', '잘했어요! 이번에는 스틱을 위로, "딜러에게 넘기기"와 A!']]){ const a = await ask('turn', 0, { must, tut: text }); await reveal('me', a.target); }
    tag('연습 끝!', true); $('joy').setAttribute('hidden', ''); say('조커가 많이 남았으면 딜러에게, 금화가 많이 남았으면 내가!\n나온 카드는 오른쪽에 쌓여요.', false); Sound.win(); await wait(2900);
    endTutorial();
  }
  function endTutorial(){ tutoring = false; $('tut').hidden = true; $('joy').setAttribute('hidden', ''); }
  function clean(){ V.hero = null; V.fan = []; V.burn = 0; V.mood = 0; V.dark = 0; V.face = 'idle'; V.focus = null; V.lean = 0; V.handL = { ...HOME.L }; V.handR = { ...HOME.R }; panel(''); say(''); }
  function skipTutorial(){ if (!tutoring) return; endTutorial(); cancel(); clean(); hud(false); play(); }

  /* ---------- 전체 흐름 ---------- */
  function start(){ Sound.pick(); go('play'); mine = null; panel(''); S = R.newGame(); quiet(tutorial().then(play)); }
  const play = () => quiet((async () => {
    S = R.newGame(); chipShown = 0; $('chipN').textContent = '0'; go('play'); let cleared = 0;
    for (let st = 0; st < R.STAGES.length; st++){
      if (!await match(st)){
        const { before } = R.lose(S); V.face = 'laugh'; Sound.lose(); Sound.laugh(); say(''); await wait(900);
        await finish('하트가 모두 떨어졌어요', st && before ? `두 배 도전에 실패해 칩이 ${fmt(before)}에서 절반이 됐어요.` : '나온 카드를 세면 남은 카드를 알 수 있어요. 다시 도전해 보세요!', cleared); return;
      }
      cleared++; const w = R.win(S); V.face = 'hurt'; say(''); V.cracks = 5; Sound.win(); V.shake = 10; Scene.sparks(240, 80, ['#ffe07a', '#f0b93a', '#ff3b6e'], 40); await wait(700); quiet(tween(V, { rise: 0 }, 700));
      gain(st ? '칩 2배!' : '이겼어요!', '#ffc95c'); await wait(1100);
      if (st === R.STAGES.length - 1){ await finish('하우스를 이겼어요!', `세 딜러를 모두 쓰러뜨렸어요. 이긴 보너스 ${fmt(w.bonus)}에 두 배까지!`, cleared); return; }
      const next = R.STAGES[st + 1];
      go('choice');
      panel(`<h2>${eul(R.STAGES[st].name)} 이겼어요!</h2><div class="num">칩 ${fmt(S.chips)}</div><div class="opts"><button data-i="0"><b>◀ 챙기고 끝내기</b><span>칩 ${fmt(S.chips)}개를 기록해요</span></button><button class="hot" data-i="1"><b>두 배 도전 ▶</b><span>${next.name} (하트 ${next.hp}개)<br>이기면 2배, 지면 절반</span></button></div>`);
      const c = await ask('two', CHOICE_SEC); panel(''); go('play');
      if (c !== 1){ await finish('칩을 챙겼어요', `딜러 ${cleared}명을 이기고 일어났어요.`, cleared); return; }
    }
  })());
  async function finish(title, text, cleared){
    Sound.stopMusic(); S.cleared = cleared; hud(false); say(''); go('result');
    panel(`<h2>${title}</h2><div class="num">칩 ${fmt(S.chips)}</div><p>${text}</p>`); await wait(2300);
    if (!Hub.inHub){ rank(); return; }                       // 따로 열었을 때는 입력칸이 없음
    go('entry'); panel('');
    Hub.setPad('form', { title: '기록을 남기시겠어요?', big: '칩 ' + fmt(S.chips), hint: `이긴 딜러 ${cleared}명. 칩이 같으면 빨리 고른 사람이 위예요.`,
      fields: [{ id: 'sid', label: '학번', inputmode: 'numeric', maxlength: 10 }], submit: '기록 등록', skip: '등록 없이 넘어가기' });
  }
  const load = () => { try{ return JSON.parse(localStorage.getItem(RANK_KEY)) || []; }catch(e){ return []; } };
  const order = (a, b) => b.score - a.score || a.think - b.think || a.at - b.at;
  function save(sid){
    mine = { name: (sid || '').trim() || '익명', score: S.chips, think: Math.round(S.think * 100) / 100, at: Date.now() };
    try{ localStorage.setItem(RANK_KEY, JSON.stringify([...load(), mine].sort(order).slice(0, 300))); }catch(e){}
    Hub.submitScore({ name: mine.name, score: mine.score, cleared: S.cleared });
  }
  const esc = s => String(s).replace(/[&<>"]/g, ch => '&#' + ch.charCodeAt(0) + ';');
  function table(n){
    const all = load().sort(order);
    return { html: all.length ? `<div id="list">${all.slice(0, n).map((r, i) => `<div${mine && r.at === mine.at ? ' class="me"' : ''}><span>${i + 1}</span><span>${esc(r.name)}</span><span>${fmt(r.score)}</span><span>${r.think.toFixed(2)}초</span></div>`).join('')}</div>` : '', at: mine ? all.findIndex(r => r.at === mine.at) + 1 : 0 };
  }
  function rank(){ go('rank'); const t = table(6); panel(`<h2>${t.at ? `${esc(mine.name)} 님은 ${t.at}위` : '칩 ' + fmt(S.chips)}</h2>${t.html}<p><kbd>A</kbd>처음으로</p>`); Hub.setPad('dpad'); }
  function menu(){
    cancel(); endTutorial(); clean(); hud(false); Sound.stopMusic(); go('menu'); mine = null; S = null; V.S = null; V.stage = Math.floor(Math.random() * 3); V.rise = 1; V.cracks = 0; V.deckN = 0; V.used = [];
    panel(`<h1>조커 룰렛</h1><p>조커는 딜러에게, 금화는 나에게.\n카드를 세고 배짱을 부려 칩을 모으세요.</p>${table(3).html}<p><kbd>A</kbd>시작</p>`, true); Hub.setPad('dpad');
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
  $('panel').addEventListener('mousedown', e => { const b = e.target.closest('.opts button'); if (b && waiting && waiting.mode === 'two'){ e.stopPropagation(); waiting.sel = +b.dataset.i; paint(); key('A'); } });

  (function loop(now){
    if (scene === 'exit') return;
    const w = waiting;
    if (w && w.until){
      const left = (w.until - now) / 1000; $('fuse').hidden = w.mode !== 'turn'; $('fuse').firstElementChild.style.transform = `scaleX(${Math.max(0, left / w.sec)})`;
      if (w.mode === 'turn' && left < 4 && Math.ceil(left * 2) !== w.tick){ w.tick = Math.ceil(left * 2); Sound.tick(); }
      if (left <= 0) done(w.mode === 'turn' ? { target: 'me', late: true } : w.mode === 'two' ? 0 : undefined);
    }
    if (S && chipShown !== S.chips){ const d = S.chips - chipShown; chipShown = Math.abs(d) < 8 ? S.chips : chipShown + d * .12; $('chipN').textContent = fmt(chipShown); }
    for (const id of ['dlName', 'meName', 'count']) $(id).style.opacity = 1 - V.dark;
    Scene.draw(now); requestAnimationFrame(loop);
  })(performance.now());

  window.Joker = { get S(){ return S; }, get scene(){ return scene; }, get waiting(){ return waiting; }, get tutoring(){ return tutoring; }, start, menu, play };
  menu(); Hub.ready();
})();
