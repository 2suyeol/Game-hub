/*
 * records.js — 모든 게임의 기록을 한곳에 모으고 순위를 매기는 공용 스크립트
 *
 *   <script src="../../records.js"></script>
 *
 *   Records.add('joker', { sid: '10203', score: 6300, info: '딜러 3명' })
 *       → { sid, score, rank, best, up }     // rank 순위, best 이 사람의 최고 점수, up 이번 판이 최고 기록인지
 *       info  순위표와 기록 관리 화면에 함께 나올 짧은 설명 (선택)
 *       tie   점수가 같을 때 작은 쪽이 위 (선택). 이것도 같으면 먼저 한 사람이 위
 *   Records.ranks('joker')        // 순위표. 한 사람은 가장 잘한 판 하나만. [{ sid, score, info, tie, at, plays }]
 *   Records.place('joker', 5000)  // 이 점수면 몇 위인지
 *   Records.check('102')          // 학번이 맞으면 '', 아니면 화면에 보여줄 말
 *
 * 기록은 이 브라우저 안(localStorage)에만 저장됩니다. 보기·지우기·저장은 홈 화면에서 R 키 (record-room.js)
 */
(function(){
  const KEY = 'hub-scores', DIGITS = 'hub-sid-digits';
  // 게임마다 따로 저장하던 때의 기록. 읽지는 않고, 비울 때 함께 지움
  const OLD = { fruit: 'smcln-fruit-records', rhythm: 'beatslasher_rank', timer: 'timer_rank', joker: 'joker_rank', voidlane: 'voidlane_fest_rank' };
  let raw = null, list = [], made = {};

  function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function load(){
    const now = get(KEY);
    if (now === raw) return list;
    raw = now; made = {};
    try{ list = JSON.parse(now) || []; }catch(e){ list = []; }
    list = list.filter(r => r && r.game && typeof r.score === 'number').map(r => Object.assign({}, r, { sid: String(r.sid || r.name || '익명') }));
    return list;
  }
  function store(rows){
    list = rows; made = {};
    try{ raw = JSON.stringify(rows); localStorage.setItem(KEY, raw); return true; }
    catch(e){ raw = get(KEY); return false; }                  // 저장이 막혀도 이 화면에서는 순위가 보임
  }

  const order = (a, b) => b.score - a.score || (a.tie || 0) - (b.tie || 0) || a.at - b.at;
  const all = game => load().filter(r => r.game === game);
  function ranks(game){
    load();
    if (made[game]) return made[game];
    const best = new Map();
    for (const r of all(game)){
      const b = best.get(r.sid), plays = (b ? b.plays : 0) + 1;
      best.set(r.sid, Object.assign({}, b && order(b, r) < 0 ? b : r, { plays }));
    }
    return made[game] = [...best.values()].sort(order);
  }
  const place = (game, score) => ranks(game).filter(r => r.score >= score).length + 1;

  function add(game, data){
    const d = Object.assign({}, data), sid = String(d.sid || d.name || '').trim(); delete d.name;
    if (!sid || typeof d.score !== 'number' || !isFinite(d.score)) return null;
    const rows = load(), at = rows.reduce((m, r) => Math.max(m, r.at + 1 || 0), Date.now());   // 겹치지 않게
    const row = Object.assign(d, { game, sid, at });
    store([...rows, row]);
    const t = ranks(game), i = t.findIndex(r => r.sid === sid);
    return { sid, score: row.score, rank: i + 1, best: t[i].score, up: t[i].at === row.at };
  }

  const same = (a, b) => a.game === b.game && a.at === b.at && a.sid === b.sid;
  function remove(row){ return store(load().filter(r => !same(r, row))); }
  function clear(game){                                         // game이 없으면 모든 게임
    const ok = store(game ? load().filter(r => r.game !== game) : []);
    for (const g in OLD) if (!game || g === game) try{ localStorage.removeItem(OLD[g]); }catch(e){}
    return ok;
  }

  /* 학번 자릿수: 정해 두면 딱 그만큼만 받고, 0이면 4자리부터 10자리까지 받음 */
  const limits = () => { const n = Number(get(DIGITS)) || 0; return n ? { minlength: n, maxlength: n } : { minlength: 4, maxlength: 10 }; };
  function check(sid){
    const { minlength: a, maxlength: b } = limits(), n = String(sid || '').length;
    return n >= a && n <= b ? '' : a === b ? `학번 ${a}자리를 모두 넣어 주세요` : `학번을 ${a}자리 이상 넣어 주세요`;
  }

  window.Records = {
    add, ranks, place, check, limits, remove, clear, all, restore: store, snapshot: () => load().slice(),
    get digits(){ return Number(get(DIGITS)) || 0; },
    set digits(n){ try{ localStorage.setItem(DIGITS, String(n)); }catch(e){} }
  };
})();
