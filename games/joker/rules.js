/*
 * rules.js — 조커 룰렛의 규칙과 딜러의 판단 (화면과 분리되어 있음)
 *
 * 카드 더미는 배열이고 true가 조커, false가 금화. 맨 앞이 맨 위 카드.
 * who는 'me'(나) 또는 'dl'(딜러).
 *
 * 조커를 받은 쪽은 하트를 하나 잃는다. 스스로 금화를 뒤집으면 한 번 더 한다.
 * 금화를 직접 뒤집으면 칩을 얻고, 연달아 뒤집을수록 커진다. 이기기만 하려면 딜러에게 넘기는 편이 안전하므로,
 * 칩을 노리고 직접 뒤집을지가 이 게임의 고민거리 (CHIP.gold를 줄이면 늘 넘기는 것이 정답이 되어 버림)
 * 칩은 여기서만 쓰는 이름이고, 화면에는 10,000점 만점으로 바꾼 점수가 나옴 (records.js의 SCALE)
 */
(function(root){
  /* ---------- 난이도: 여기만 고치면 됨 ----------
     hp: 딜러 하트, items: 더미를 새로 섞을 때마다 받는 아이템 수
     decks: [금화, 조커] 중 하나가 뽑힘 (바로 전 더미와 같은 구성은 안 나옴),
     slip: 딜러가 따져 보지 않고 아무렇게나 고를 확률, greed: 딜러가 위험해도 직접 뒤집으려는 정도 */
  const STAGES = [
    { name: '견습 딜러',   hp: 2, items: 0, decks: [[2,1],[3,1],[2,2],[3,2],[4,2],[3,3]], slip: .4,  greed: .1, pool: [] },
    { name: '지배인',      hp: 3, items: 1, decks: [[2,2],[3,2],[4,2],[2,3],[3,3],[4,3],[5,3]], slip: .15, greed: .06, pool: ['peek','burn','swap','heal'] },
    { name: '하우스 주인', hp: 4, items: 2, decks: [[3,2],[4,2],[2,3],[3,3],[4,3],[5,3],[3,4],[4,4]], slip: .05, greed: .03, pool: ['peek','burn','swap','heal','cuff','red'] }
  ];
  const MY_HP = 4, MAX_ITEMS = 6;
  // 칩: 금화를 연달아 직접 뒤집을수록 커짐(최대 3배), 딜러 하트 하나, 딜러를 이겼을 때(뒤 딜러일수록 큼), 남은 내 하트 하나
  const CHIP = { gold: 500, streakMax: 3, hit: 300, win: 500, heart: 200 };

  const ITEMS = {
    peek: { name: '돋보기',     text: '맨 위 카드를 나만 몰래 봐요' },
    burn: { name: '라이터',     text: '맨 위 카드를 태워 버려요' },
    swap: { name: '바꿔치기',   text: '맨 위 카드를 반대로 바꿔요 (금화 ↔ 조커)' },
    heal: { name: '네잎클로버', text: '하트를 하나 되찾아요' },
    cuff: { name: '수갑',       text: '딜러가 한 차례 쉬어요' },
    red:  { name: '빨간 칩',    text: '이번 카드가 조커면 두 배로 아파요' }
  };

  const other = w => w === 'me' ? 'dl' : 'me';
  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  function shuffle(a, rnd){
    for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // last: 지난 판의 첫 더미 (예: '3,2'). 새 판이 같은 패로 시작하지 않게
  function newGame(last = ''){ return { last, chips: 0, stage: -1, think: 0, golds: 0, hits: 0 }; }
  function newMatch(S, stage){
    const g = STAGES[stage];
    return Object.assign(S, {
      stage, deck: [], start: null, turn: 'me', streak: 0,
      me: { hp: MY_HP, max: MY_HP, power: false, items: [], skip: false, known: null },
      dl: { hp: g.hp, max: g.hp, power: false, items: [], skip: false, known: null }
    });
  }
  // 새 더미. 항상 내 차례부터
  function deal(S, rnd = Math.random){
    const g = STAGES[S.stage], [gold, joker] = pick(g.decks.filter(d => d.join() !== S.last), rnd), got = { me: [], dl: [] };
    S.deck = shuffle([...Array(gold).fill(false), ...Array(joker).fill(true)], rnd);
    S.last = gold + ',' + joker; S.start = { gold, joker }; S.turn = 'me'; S.streak = 0;
    for (const w of ['me', 'dl']){
      S[w].skip = false; S[w].known = null; S[w].power = false;
      for (let i = 0; i < g.items && S[w].items.length < MAX_ITEMS; i++){ const it = pick(g.pool, rnd); S[w].items.push(it); got[w].push(it); }
    }
    return got;
  }
  const jokers = S => S.deck.filter(Boolean).length;

  function forget(S){ S.me.known = S.dl.known = null; }

  // 맨 위 카드를 who가 target 앞에서 뒤집음
  function flip(S, who, target){
    const joker = S.deck.shift(), r = { joker, dmg: 0, chips: 0, again: false, skipped: false };
    forget(S);
    if (joker){ r.dmg = Math.min(S[target].hp, S[who].power ? 2 : 1); S[target].hp -= r.dmg; }
    S[who].power = false;
    if (target === 'dl' && r.dmg){ r.chips = CHIP.hit * r.dmg; S.hits += r.dmg; }
    if (who === 'me' && target === 'me' && !joker){
      S.streak = Math.min(S.streak + 1, CHIP.streakMax); r.chips = CHIP.gold * S.streak; S.golds++;
    }
    S.chips += r.chips;
    r.again = target === who && !joker;
    if (!r.again){
      if (S[other(who)].skip){ S[other(who)].skip = false; r.skipped = true; }   // 수갑: 상대 차례를 건너뜀
      else { S.turn = other(who); S.streak = 0; }
    }
    return r;
  }

  function canUse(S, who, it){
    if (!S.deck.length) return false;
    if (it === 'heal') return S[who].hp < S[who].max;
    if (it === 'cuff') return !S[other(who)].skip;
    if (it === 'red') return !S[who].power;
    if (it === 'peek') return S[who].known === null;
    return true;
  }
  function use(S, who, i){
    const it = S[who].items[i], r = { item: it };
    if (!canUse(S, who, it)) return null;
    S[who].items.splice(i, 1);
    if (it === 'peek') r.joker = S[who].known = S.deck[0];
    if (it === 'burn'){ r.joker = S.deck.shift(); forget(S); }
    if (it === 'swap'){
      S.deck[0] = !S.deck[0];
      for (const w of ['me', 'dl']) if (S[w].known !== null) S[w].known = !S[w].known;
    }
    if (it === 'heal') S[who].hp++;
    if (it === 'cuff') S[other(who)].skip = true;
    if (it === 'red') S[who].power = true;
    return r;
  }

  // 딜러를 이겼을 때 받는 칩. 바로 다음 딜러로 넘어감
  function win(S){ const g = CHIP.win * (S.stage + 1) + CHIP.heart * S.me.hp; S.chips += g; return g; }

  /* ---------- 딜러의 판단 ----------
     남은 금화와 조커 장수로 끝까지 따져 보고 더 유리한 쪽을 고름. 더미의 순서는 보지 않음(반칙 금지) */
  const edge = d => 1 / (1 + Math.exp(-.9 * d));                    // 더미가 끝났을 때 하트 차이로 본 유리함
  function chances(S, who, top){                                     // top: 맨 위 카드를 알면 true/false, 모르면 null
    const memo = new Map(), P = S[who], O = S[other(who)];
    // 지금 차례인 쪽과 상대의 하트. 돌려주는 값은 지금 차례인 쪽이 유리한 정도
    function best(g, j, ph, oh){
      if (oh <= 0) return 1; if (ph <= 0) return 0; if (!(g + j)) return edge(ph - oh);
      const k = [g, j, ph, oh].join(); if (memo.has(k)) return memo.get(k);
      const v = Math.max(...both(g, j, ph, oh, j / (g + j), 1)); memo.set(k, v); return v;
    }
    function both(g, j, ph, oh, p, dmg){
      let self = 0, opp = 0;
      if (p < 1){ self += (1 - p) * best(g - 1, j, ph, oh); opp += (1 - p) * (1 - best(g - 1, j, oh, ph)); }
      if (p > 0){ self += p * (1 - best(g, j - 1, oh, ph - dmg)); opp += p * (1 - best(g, j - 1, oh - dmg, ph)); }
      return [self, opp];
    }
    const j = jokers(S), g = S.deck.length - j;
    return both(g, j, P.hp, O.hp, top === null ? j / (g + j) : +top, P.power ? 2 : 1);
  }
  // { item: 번호 } 또는 { target: 'me' | 'dl' }
  function think(S, who, slip, rnd = Math.random, greed = STAGES[S.stage].greed){
    const P = S[who], O = S[other(who)], j = jokers(S), left = S.deck.length;
    const known = P.known !== null ? P.known : j === 0 ? false : j === left ? true : null, p = known === null ? j / left : +known;
    const at = it => { const i = P.items.indexOf(it); return i >= 0 && canUse(S, who, it) ? i : -1; };
    if (rnd() >= slip){
      const [self, opp] = chances(S, who, known), attack = p === 1 || p > 0 && opp >= self + greed;
      let i;
      if ((i = at('heal')) >= 0) return { item: i };
      if (known === null && (i = at('peek')) >= 0) return { item: i };
      if (known === false && O.hp <= (P.power ? 2 : 1) && (i = at('swap')) >= 0) return { item: i };
      if (attack && p >= .5 && O.hp > 1 && (i = at('red')) >= 0) return { item: i };
      if (attack && p < 1 && (i = at('cuff')) >= 0) return { item: i };
      if (known === null && p >= .5 && P.hp === 1 && (i = at('burn')) >= 0) return { item: i };
      return { target: attack ? other(who) : who };
    }
    return { target: known === true ? other(who) : known === false ? who : rnd() < .5 ? who : other(who) };
  }

  // 연습용 더미: 금화가 많은 동안은 내가, 반반이 되면 딜러에게. 이 순서대로 나와야 배우기 쉬워서 앞쪽만 맞춰 두고 나머지는 섞음
  function lesson(last = '', rnd = Math.random){
    const [gold, joker] = pick([[2,1],[3,1],[3,2],[4,2],[4,3]].filter(d => d.join() !== last), rnd), mine = gold - joker;
    return { gold, joker, mine, deck: [...Array(mine).fill(false), true, ...shuffle([...Array(joker).fill(false), ...Array(joker - 1).fill(true)], rnd)] };
  }

  root.Rules = { lesson, STAGES, ITEMS, CHIP, MY_HP, MAX_ITEMS, newGame, newMatch, deal, flip, use, canUse, win, think, jokers, other };
})(typeof window === 'undefined' ? globalThis : window);
