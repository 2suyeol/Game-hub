/*
 * records.js — 모든 게임의 기록을 한곳에 모으고 순위를 매기는 공용 스크립트
 *
 *   <script src="../../records.js"></script>
 *
 *   Records.add('joker', { sid: '10203', score: 6300, info: '딜러 3명' })
 *       → { sid, score, rank, best, up }     // rank 순위, best 이 사람의 최고 점수, up 이번 판이 최고 기록인지
 *       info  순위표와 관리자 화면에 함께 나올 짧은 설명 (선택)
 *       tie   점수가 같을 때 작은 쪽이 위 (선택). 이것도 같으면 먼저 한 사람이 위
 *       score는 그 게임의 원래 점수. 아래 SCALE에 따라 10,000점 만점으로 바꿔 저장하고, 원래 점수는 raw에 남김
 *   Records.points('joker', 6300) // 원래 점수 → 10,000점 만점 점수. 게임 화면에도 이 값을 보여줌
 *   Records.ranks('joker')        // 순위표. 한 사람은 가장 잘한 판 하나만. [{ sid, score, info, tie, at, plays }]
 *   Records.place('joker', 5000)  // 이 점수면 몇 위인지
 *   Records.check('10812')        // 학번이 규칙(아래 SID)에 맞으면 '', 아니면 화면에 보여줄 말
 *
 * 기록은 이 브라우저 안(localStorage)에만 저장됩니다. 보기·지우기·저장은 홈 화면에서 R 키 (record-room.js)
 */
(function(){
  const KEY = 'hub-scores';
  // 학번 규칙: 자리마다 고를 수 있는 숫자. 하나뿐인 자리는 저절로 채워짐. 여기만 고치면 모든 게임에 적용됨
  const SID = ['123', '0', '12345678', '0123', '0123456789'];       // 마지막 두 자리는 번호: 01~39 (00번은 없음)
  /* ---------- 점수 맞추기: 모든 게임을 10,000점 만점으로 ----------
     게임마다 [원래 점수, 바뀐 점수]를 이은 선. 서툰 사람 2,000점, 보통 사람 5,000점, 잘하는 사람 8,500점쯤 되게 맞춤
     선의 끝을 넘으면 10,000점에 천천히 가까워짐. 어느 게임이 유독 후하거나 짜면 여기 원래 점수만 고치면 됨
     (지금 값은 사람 흉내를 낸 프로그램으로 잰 것) 여기에 없는 게임은 원래 점수를 그대로 쓰고 10,000점에서 자름 */
  const MAX = 10000, SCALE = {
    fruit:    [[600, 2000], [1250, 5000], [2800, 8500]],
    rhythm:   [[25000, 2000], [45000, 5000], [70000, 8500], [100000, 10000]],        // 100,000이 모두 정확히 벤 점수
    joker:    [[1800, 2000], [6000, 5000], [11000, 8500]],
    orbit:    [[5000, 2000], [18500, 5000], [26000, 8500]],
    voidlane: [[25000, 2000], [120000, 5000], [450000, 7000], [1300000, 8500]]
  };                                                                                 // timer는 한 라운드가 2,000점이라 맞출 것이 없음
  function points(game, n){
    n = Math.max(0, +n || 0);
    let a = [0, 0], k = 1;
    for (const b of SCALE[game] || [[MAX, MAX]]){
      k = (b[1] - a[1]) / (b[0] - a[0]);
      if (n <= b[0]) return Math.round(a[1] + (n - a[0]) * k);
      a = b;
    }
    const room = MAX - a[1];
    return room > 0 ? Math.round(MAX - room * Math.exp((a[0] - n) * k / room)) : MAX;
  }
  // 게임마다 점수 크기가 다르던 때의 기록을 한 번만 바꿈. raw가 있으면 이미 바뀐 기록
  const VER = 'hub-scores-v';
  function upgrade(){
    if (get(VER) === '2') return;
    const old = load();
    if (old.some(r => r.raw == null)) store(old.map(r => r.raw != null ? r : Object.assign({}, r, { raw: r.score, score: points(r.game, r.game === 'timer' ? r.score * 4 / 3 : r.score) })));
    try{ localStorage.setItem(VER, '2'); }catch(e){}
  }
  // 게임마다 따로 저장하던 때의 기록. 읽지는 않고, 비울 때 함께 지움
  const OLD = { fruit: 'smcln-fruit-records', rhythm: 'beatslasher_rank', timer: 'timer_rank', joker: 'joker_rank', voidlane: 'voidlane_fest_rank' };
  let raw = null, list = [], made = {};

  function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function load(){
    const now = get(KEY);
    if (now === raw) return list;
    raw = now; made = {};
    try{ list = JSON.parse(now); }catch(e){}
    if (!Array.isArray(list)) list = [];
    list = list.filter(r => r && r.game && typeof r.score === 'number').map(r => Object.assign({}, r, { sid: String(r.sid || r.name || '익명') }));
    return list;
  }
  function store(rows){
    list = rows; made = {};
    try{ raw = JSON.stringify(rows); localStorage.setItem(KEY, raw); return true; }
    catch(e){ raw = get(KEY); return false; }                  // 저장이 막혀도 이 화면에서는 순위가 보임
  }

  const late = r => r.tie == null ? 1e9 : r.tie;             // 직접 추가한 기록처럼 tie가 없으면 동점에서 뒤로
  const order = (a, b) => b.score - a.score || (b.raw == null || a.raw == null ? 0 : b.raw - a.raw) || late(a) - late(b) || a.at - b.at;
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

  function add(game, data, done){                              // done: 이미 10,000점 만점으로 바꾼 점수 (관리자가 직접 넣을 때)
    const d = Object.assign({}, data), sid = String(d.sid || d.name || '').trim(); delete d.name;
    if (!sid || typeof d.score !== 'number' || !isFinite(d.score)) return null;
    if (!done){ d.raw = d.score; d.score = points(game, d.score); }
    const rows = load(), at = rows.reduce((m, r) => Math.max(m, r.at + 1 || 0), Date.now());   // 겹치지 않게
    const row = Object.assign(d, { game, sid, at });
    store([...rows, row]);
    const t = ranks(game), i = t.findIndex(r => r.sid === sid);
    return { sid, score: row.score, rank: i + 1, best: t[i].score, up: t[i].at === row.at };
  }

  const same = (a, b) => a.game === b.game && a.at === b.at && a.sid === b.sid;
  function remove(row){ return store(load().filter(r => !same(r, row))); }
  function replace(row, next){ return store(load().map(r => same(r, row) ? next : r)); }
  function clear(game){                                         // game이 없으면 모든 게임
    const ok = store(game ? load().filter(r => r.game !== game) : []);
    for (const g in OLD) if (!game || g === game) try{ localStorage.removeItem(OLD[g]); }catch(e){}
    return ok;
  }

  const free = SID.map((s, i) => i).filter(i => SID[i].length > 1);         // 직접 고르는 자리
  const fits = (text, at) => text.length <= at.length && !(text.length === at.length && text.endsWith('00')) && [...text].every((c, i) => SID[at[i]].includes(c));
  /* 키보드로 친 숫자 → 직접 고르는 자리의 숫자만. '1812'처럼 고르는 자리만 쳐도, '10812'처럼 다 쳐도 됨. 규칙에 안 맞으면 null */
  function pick(raw){
    if (fits(raw, free)) return raw;
    return fits(raw, SID.map((s, i) => i)) ? free.filter(i => i < raw.length).map(i => raw[i]).join('') : null;
  }
  function check(sid){
    const s = String(sid || '');
    if (s.length < SID.length) return `학번 ${SID.length}자리를 모두 넣어 주세요`;
    return s.length === SID.length && fits(s, SID.map((x, i) => i)) ? '' : '학번을 다시 확인해 주세요';
  }

  upgrade();                                                   // 새 기록이 들어오기 전에, 파일을 읽자마자
  window.Records = {
    add, points, MAX, ranks, place, check, pick, slots: SID, remove, replace, clear, all, restore: store, snapshot: () => load().slice()
  };
})();
