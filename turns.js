/*
 * turns.js — 한 사람이 할 수 있는 게임 수. 학번마다 쓴 기회를 이 브라우저에 저장함
 * 이번에 한 판들의 총점과 받을 칩(config.js의 chips)도 여기서 냄. 기회를 돌려받아 더 했으면 가장 잘한 판들만 정해진 수만큼 더함
 * 몇 번까지인지는 config.js의 plays. 0이면 제한이 없고, 게임이 끝날 때마다 학번을 물음
 */
(function(){
  const KEY = 'hub-turns', max = Math.max(0, Math.floor(+window.HUB_CONFIG.plays || 0));
  let mem = {};
  function load(){
    try{ mem = JSON.parse(localStorage.getItem(KEY)); }catch(e){}            // 저장이 막혀 있으면 창을 닫을 때까지만 기억
    if (!mem || typeof mem !== 'object' || Array.isArray(mem)) mem = {};
    return mem;
  }
  function store(t){ mem = t; try{ localStorage.setItem(KEY, JSON.stringify(t)); }catch(e){} }
  const used = sid => { const t = load()[sid]; return t && t.n > 0 ? t.n : 0; };

  function total(sid){
    const from = (load()[sid] || {}).from || 0;                              // 첫 판을 시작한 때. 그 전에 남긴 기록은 더하지 않음
    const plays = Records.snapshot().filter(r => r.sid === sid && r.at >= from).sort((a, b) => b.score - a.score).slice(0, max).sort((a, b) => a.at - b.at);
    return { plays, sum: plays.reduce((s, r) => s + r.score, 0) };
  }

  const table = Array.isArray(window.HUB_CONFIG.chips) ? window.HUB_CONFIG.chips : [];
  const chips = sum => table.reduce((n, [from, c]) => sum >= from ? Math.max(n, c) : n, 0);      // 총점 → 받을 칩 개수

  window.Turns = {
    max, on: max > 0, used, total, chips, giveChips: table.length > 0,
    left: sid => Math.max(0, max - used(sid)),
    use(sid){ const at = Date.now(), n = used(sid); store(Object.assign({}, load(), { [sid]: { n: n + 1, at, from: n && load()[sid].from || at } })); },
    give(sid, n = 1){                                                        // 기회 돌려주기
      const t = Object.assign({}, load()), k = Math.min(used(sid), max) - n;
      if (k > 0) t[sid] = Object.assign({}, t[sid], { n: k }); else delete t[sid];
      store(t);
    },
    clear(){ store({}); },
    snapshot: () => Object.assign({}, load()), restore: store,
    all: () => Object.entries(load()).filter(([, t]) => t && t.n > 0).map(([sid, t]) => ({ sid, used: t.n, left: Math.max(0, max - t.n), at: t.at })).sort((a, b) => b.at - a.at)
  };
})();
