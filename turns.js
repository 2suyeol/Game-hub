/*
 * turns.js — 한 사람이 할 수 있는 게임 수. 학번마다 쓴 기회를 이 브라우저에 저장함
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

  window.Turns = {
    max, on: max > 0, used,
    left: sid => Math.max(0, max - used(sid)),
    use(sid){ store(Object.assign({}, load(), { [sid]: { n: used(sid) + 1, at: Date.now() } })); },
    give(sid, n = 1){                                                        // 기회 돌려주기
      const t = Object.assign({}, load()), k = Math.min(used(sid), max) - n;
      if (k > 0) t[sid] = { n: k, at: t[sid].at }; else delete t[sid];
      store(t);
    },
    clear(){ store({}); },
    snapshot: () => Object.assign({}, load()), restore: store,
    all: () => Object.entries(load()).filter(([, t]) => t && t.n > 0).map(([sid, t]) => ({ sid, used: t.n, left: Math.max(0, max - t.n), at: t.at })).sort((a, b) => b.at - a.at)
  };
})();
