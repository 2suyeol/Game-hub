/*
 * rules.js — 조커 룰렛의 규칙과 딜러의 판단 (화면과 분리되어 있음)
 *
 * 카드 더미는 배열이고 true가 조커, false가 금화. 맨 앞이 맨 위 카드.
 * who는 'me'(나) 또는 'dl'(딜러).
 *
 * 금화를 받은 쪽은 기세가 1 오르고(최대 2), 스스로 뒤집었으면 한 번 더 한다.
 * 조커를 받은 쪽은 하트를 잃는다. 상대에게 먹인 조커는 내 기세만큼 더 아프고, 기세는 0으로 돌아간다.
 * (기세가 없으면 늘 "상대에게 넘기기"가 최선이라 고를 이유가 사라진다)
 */
(function(root){
  /* ---------- 난이도: 여기만 고치면 됨 ----------
     hp: 딜러 하트, items: 더미를 새로 섞을 때마다 받는 아이템 수
     decks: [금화, 조커] 중 하나가 뽑힘 (바로 전 더미와 같은 구성은 안 나옴), slip: 딜러가 확률을 무시하고 아무렇게나 고를 확률,
     heat: 딜러가 쌓을 수 있는 기세 (안 쓰면 MAX_HEAT). 견습 딜러는 0이라 한 번에 하트 1개만 깎음 */
  const STAGES = [
    { name: '견습 딜러',   hp: 2, items: 0, decks: [[2,1],[3,1],[2,2],[3,2],[4,2],[3,3]], slip: .55, heat: 0, pool: [] },
    { name: '지배인',      hp: 4, items: 2, decks: [[2,2],[3,2],[4,2],[2,3],[3,3],[4,3],[5,3]], slip: .25, pool: ['peek','burn','swap','heal'] },
    { name: '하우스 주인', hp: 5, items: 3, decks: [[3,2],[4,2],[2,3],[3,3],[4,3],[5,3],[3,4],[4,4]], slip: .05, pool: ['peek','burn','swap','heal','cuff','red'] }
  ];
  const MY_HP = 4, MAX_ITEMS = 6, MAX_HEAT = 2;
  // 칩: 금화를 연달아 뒤집을수록 커짐(최대 5배), 딜러 하트 하나, 딜러를 이겼을 때, 남은 내 하트 하나
  const CHIP = { gold: 100, streakMax: 5, hit: 300, win: 1000, heart: 200 };

  const ITEMS = {
    peek: { name: '돋보기',     text: '맨 위 카드를 나만 몰래 봐요' },
    burn: { name: '라이터',     text: '맨 위 카드를 태워 버려요' },
    swap: { name: '바꿔치기',   text: '맨 위 카드를 반대로 바꿔요 (금화 ↔ 조커)' },
    heal: { name: '네잎클로버', text: '하트를 하나 되찾아요' },
    cuff: { name: '수갑',       text: '딜러가 한 차례 쉬어요' },
    red:  { name: '빨간 칩',    text: '기세가 하나 올라요' }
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
      stage, deck: [], used: [], start: null, turn: 'me', streak: 0,
      me: { hp: MY_HP, max: MY_HP, heat: 0, cap: MAX_HEAT, items: [], skip: false, known: null },
      dl: { hp: g.hp, max: g.hp, heat: 0, cap: g.heat ?? MAX_HEAT, items: [], skip: false, known: null }
    });
  }
  // 새 더미. 항상 내 차례부터
  function deal(S, rnd = Math.random){
    const g = STAGES[S.stage], [gold, joker] = pick(g.decks.filter(d => d.join() !== S.last), rnd), got = { me: [], dl: [] };
    S.deck = shuffle([...Array(gold).fill(false), ...Array(joker).fill(true)], rnd);
    S.last = gold + ',' + joker; S.start = { gold, joker }; S.used = []; S.turn = 'me'; S.streak = 0;
    for (const w of ['me', 'dl']){
      S[w].skip = false; S[w].known = null; S[w].heat = 0;
      for (let i = 0; i < g.items && S[w].items.length < MAX_ITEMS; i++){ const it = pick(g.pool, rnd); S[w].items.push(it); got[w].push(it); }
    }
    return got;
  }
  const jokers = S => S.deck.filter(Boolean).length;

  function forget(S){ S.me.known = S.dl.known = null; }

  // 맨 위 카드를 who가 target 앞에서 뒤집음
  function flip(S, who, target){
    const joker = S.deck.shift(), r = { joker, dmg: 0, chips: 0, again: false, skipped: false };
    S.used.push(joker); forget(S);
    if (joker){
      r.dmg = Math.min(S[target].hp, 1 + (target === who ? 0 : S[who].heat)); S[target].hp -= r.dmg;
      if (target !== who) S[who].heat = 0;
    } else S[target].heat = Math.min(S[target].cap, S[target].heat + 1);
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
    if (it === 'red') return S[who].heat < S[who].cap;
    if (it === 'peek') return S[who].known === null;
    return true;
  }
  function use(S, who, i){
    const it = S[who].items[i], r = { item: it };
    if (!canUse(S, who, it)) return null;
    S[who].items.splice(i, 1);
    if (it === 'peek') r.joker = S[who].known = S.deck[0];
    if (it === 'burn'){ r.joker = S.deck.shift(); S.used.push(r.joker); forget(S); }
    if (it === 'swap'){
      S.deck[0] = !S.deck[0];
      for (const w of ['me', 'dl']) if (S[w].known !== null) S[w].known = !S[w].known;
    }
    if (it === 'heal') S[who].hp++;
    if (it === 'cuff') S[other(who)].skip = true;
    if (it === 'red') S[who].heat++;
    return r;
  }

  // 딜러가 이겼을 때와 졌을 때
  function win(S){ const g = CHIP.win * (S.stage + 1) + CHIP.heart * S.me.hp; S.chips += g; const before = S.chips; if (S.stage) S.chips *= 2; return { bonus: g, before }; }
  function lose(S){ const before = S.chips; if (S.stage) S.chips = Math.floor(S.chips / 2); return { before }; }

  /* ---------- 딜러의 판단 ----------
     남은 금화와 조커 장수로 끝까지 따져 보고 더 유리한 쪽을 고름. 더미의 순서는 보지 않음(반칙 금지) */
  const edge = d => 1 / (1 + Math.exp(-.9 * d));                    // 더미가 끝났을 때 하트 차이로 본 유리함
  function chances(S, who, top){                                     // top: 맨 위 카드를 알면 true/false, 모르면 null
    const memo = new Map(), P = S[who], O = S[other(who)];
    // 지금 차례인 쪽(P)과 상대(O)의 하트와 기세. 돌려주는 값은 P가 유리한 정도
    function best(g, j, ph, pf, oh, of, pc, oc){
      if (oh <= 0) return 1; if (ph <= 0) return 0; if (!(g + j)) return edge(ph - oh);
      const k = [g, j, ph, pf, oh, of, pc, oc].join(); if (memo.has(k)) return memo.get(k);
      const v = Math.max(...both(g, j, ph, pf, oh, of, pc, oc, j / (g + j))); memo.set(k, v); return v;
    }
    function both(g, j, ph, pf, oh, of, pc, oc, p){
      let self = 0, opp = 0;
      if (p < 1){ self += (1 - p) * best(g - 1, j, ph, Math.min(pc, pf + 1), oh, of, pc, oc); opp += (1 - p) * (1 - best(g - 1, j, oh, Math.min(oc, of + 1), ph, pf, oc, pc)); }
      if (p > 0){ self += p * (1 - best(g, j - 1, oh, of, ph - 1, pf, oc, pc)); opp += p * (1 - best(g, j - 1, oh - 1 - pf, of, ph, 0, oc, pc)); }
      return [self, opp];
    }
    const j = jokers(S), g = S.deck.length - j;
    return both(g, j, P.hp, P.heat, O.hp, O.heat, P.cap, O.cap, top === null ? j / (g + j) : +top);
  }
  // { item: 번호 } 또는 { target: 'me' | 'dl' }
  function think(S, who, slip, rnd = Math.random){
    const P = S[who], O = S[other(who)], j = jokers(S), left = S.deck.length;
    const known = P.known !== null ? P.known : j === 0 ? false : j === left ? true : null, p = known === null ? j / left : +known;
    const at = it => { const i = P.items.indexOf(it); return i >= 0 && canUse(S, who, it) ? i : -1; };
    if (rnd() >= slip){
      const [self, opp] = chances(S, who, known), attack = opp >= self;
      let i;
      if ((i = at('heal')) >= 0) return { item: i };
      if (known === null && (i = at('peek')) >= 0) return { item: i };
      if (known === false && O.hp <= 1 + P.heat && (i = at('swap')) >= 0) return { item: i };
      if (attack && p >= .5 && O.hp > 1 + P.heat && (i = at('red')) >= 0) return { item: i };
      if (attack && p < 1 && (i = at('cuff')) >= 0) return { item: i };
      if (known === null && p === .5 && Math.abs(self - opp) < .03 && (i = at('burn')) >= 0) return { item: i };
      return { target: attack ? other(who) : who };
    }
    return { target: known === true ? other(who) : known === false ? who : rnd() < .5 ? who : other(who) };
  }

  // 연습용 더미: 금화가 많은 동안은 내가, 반반이 되면 딜러에게. 이 순서대로 나와야 배우기 쉬워서 앞쪽만 맞춰 두고 나머지는 섞음
  function lesson(last = '', rnd = Math.random){
    const [gold, joker] = pick([[2,1],[3,1],[3,2],[4,2],[4,3]].filter(d => d.join() !== last), rnd), mine = gold - joker;
    return { gold, joker, mine, deck: [...Array(mine).fill(false), true, ...shuffle([...Array(joker).fill(false), ...Array(joker - 1).fill(true)], rnd)] };
  }

  root.Rules = { lesson, STAGES, ITEMS, CHIP, MY_HP, MAX_ITEMS, MAX_HEAT, newGame, newMatch, deal, flip, use, canUse, win, lose, think, jokers, other };
})(typeof window === 'undefined' ? globalThis : window);
