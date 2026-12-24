/*
 * record-room.js — 관리자 화면. 홈 화면에서 노트북 키보드의 R을 누르면 열림
 * 게임별 순위 보기, 학번 찾기, 기록 고치기·추가·지우기, 파일로 저장, 비우기, 학번마다 총점과 쓴 기회 보고 돌려주기. 조이콘으로는 열거나 조작할 수 없음
 * 비밀번호(숫자 4자리)는 이 브라우저에만 저장됨. 구경하는 사람이 장난으로 여는 것을 막는 용도
 */
(function(){
  let box = null, games = [], sel = 0, mode = 'rank', undo = null, back = null, title = '', locked = false, find = '', hot = null;
  const PIN = 'hub-admin-pin', pin = () => { try{ return localStorage.getItem(PIN) || ''; }catch(e){ return ''; } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  const two = n => String(n).padStart(2, '0');
  const when = at => { const d = new Date(at); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${two(d.getHours())}:${two(d.getMinutes())}`; };
  const id = () => games[sel].id, pt = n => n.toLocaleString() + '점';
  const turns = () => sel === games.length;                      // 왼쪽 목록의 마지막 '총점과 기회'를 보는 중
  const front = () => box.querySelector('nav button[aria-current=true]').focus();

  const css = `
#room{position:fixed;inset:0;z-index:9;display:grid;grid-template:auto minmax(0,1fr)/minmax(190px,17vw) minmax(0,1fr);background:#1a0c10;color:var(--paper);font-size:clamp(16px,2.1vh,26px);font-weight:700}
#room header{grid-column:1/-1;display:flex;align-items:center;gap:.8em;padding:.9em 1.4em;border-bottom:1px solid #4a2029}
#room h2{font-family:var(--display);font-weight:400;font-size:1.8em;margin-right:auto}
#room button{font:inherit;color:var(--paper);background:#43161f;border:0;border-radius:.6em;padding:.55em 1em;cursor:pointer}
#room button:hover{background:#5d2230}
#room button:focus-visible{outline:3px solid var(--lantern);outline-offset:2px}
#room button:disabled{opacity:.4;cursor:default;background:#43161f}
#room .gold{background:var(--lantern);color:#231820}#room .gold:hover{background:#ffd98a}
#room .red{background:var(--coral)}#room .red:hover{background:#e0344f}
#room nav{display:flex;flex-direction:column;gap:.35em;padding:1em .8em;overflow:auto;border-right:1px solid #4a2029}
#room nav button{display:flex;justify-content:space-between;gap:.6em;text-align:left;background:none}
#room nav button[aria-current=true]{background:var(--felt)}
#room nav .turns{margin-top:.6em;border-top:1px solid #4a2029;border-radius:0 0 .6em .6em;padding-top:.9em}
#room nav small{color:var(--muted);font-size:.85em;white-space:nowrap}
#room section{display:flex;flex-direction:column;min-height:0;padding:1em 1.4em}
#room .bar{display:flex;align-items:center;gap:.5em;margin-bottom:.7em}
#room input{font:inherit;color:var(--paper);background:#2a0c13;border:2px solid #6b2a38;border-radius:.6em;padding:.45em .8em;user-select:text;-webkit-user-select:text}
#room input::placeholder{color:var(--muted)}
#room input:focus{outline:none;border-color:var(--lantern)}
#room .bar input{width:10em;margin-left:.6em}
#room .bar .avg{margin-left:.8em;color:var(--muted)}
#room .bar .gold{margin-left:auto}
#room .bar [aria-pressed=true]{background:var(--felt)}
#room .scroll{flex:1;overflow:auto;min-height:0}
#room table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
#room th{position:sticky;top:0;background:#1a0c10;color:var(--muted);font-weight:700;font-size:.85em;text-align:left;padding:.5em .7em;white-space:nowrap}
#room td{padding:.42em .7em;border-top:1px solid #34161d;white-space:nowrap}
#room .r{text-align:right}#room td.wide{width:99%;color:var(--muted);white-space:normal}
#room td.no{font-family:var(--display);font-weight:400;font-size:1.15em}
#room tr.top td.no,#room tr.top td.pt{color:var(--lantern)}
#room td .odd{margin-left:.6em;padding:.1em .5em;border-radius:.4em;background:#7a5312;font-size:.8em}
#room td .mark{margin-left:.6em;padding:.1em .5em;border-radius:.4em;background:#3a4a5c;color:var(--paper);font-size:.8em;white-space:nowrap}
#room td button{padding:.25em .8em;margin-left:.4em}
#room tr.hot td{background:#2e3a2f}
#room .none{padding:3em 0;text-align:center;color:var(--muted)}
#room .undo{display:flex;align-items:center;gap:1em;margin-top:.7em;padding:.5em .6em .5em 1em;border-radius:.6em;background:#2e3a2f}
#room .undo button{margin-left:auto}
#room .ask{position:absolute;inset:0;display:grid;place-items:center;background:rgba(10,4,6,.78)}
#room .ask form{max-width:30em;min-width:22em;padding:1.8em 2em;border-radius:1em;background:#2a0c13;border:3px solid var(--brass);text-align:center}
#room .ask b{display:block;font-family:var(--display);font-weight:400;font-size:1.5em;margin-bottom:.5em}
#room .ask p{line-height:1.5;word-break:keep-all;color:var(--muted)}
#room .ask label{display:flex;align-items:center;justify-content:space-between;gap:1.2em;margin-top:.8em;white-space:nowrap}
#room .ask input{width:9em;font-size:1.25em;text-align:right;font-variant-numeric:tabular-nums}
#room .ask .dots{-webkit-text-security:disc;letter-spacing:.3em;text-align:center}
#room .ask .err{min-height:1.5em;margin-top:.6em;color:#ff9aac}
#room .ask span{display:flex;justify-content:center;flex-wrap:wrap;gap:.6em;margin-top:1.2em}`;

  function open(list, at, name){
    if (box || !list.length) return;
    games = list; sel = Math.max(0, at || 0); mode = 'rank'; undo = hot = null; find = ''; locked = !!pin(); title = name || '기록'; back = document.activeElement;
    if (!document.getElementById('roomCss')){ const s = el('style', '', css); s.id = 'roomCss'; document.head.append(s); }
    box = el('div'); box.id = 'room'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '관리자 화면');
    document.body.append(box); document.getElementById('home').inert = true;
    if (locked) askPin(); else { draw(); front(); }
  }
  function close(){
    if (!box) return;
    box.remove(); box = null; undo = null; document.getElementById('home').inert = false;
    if (back && back.focus) back.focus();
    api.onclose && api.onclose();
  }

  function draw(){
    const keep = box.querySelector('.scroll') ? box.querySelector('.scroll').scrollTop : 0, total = Records.snapshot().length;
    box.textContent = '';

    const head = el('header');
    const save = btn('gold', '파일로 저장', download), wipe = btn('red', '모든 게임 비우기', () => askClear(null)); save.disabled = wipe.disabled = !total;
    head.append(el('h2', '', '관리자 화면'), save, wipe, btn('', pin() ? '비밀번호 바꾸기' : '비밀번호 정하기', setPin), btn('', '닫기 (Esc)', close));

    const nav = el('nav');
    games.forEach((g, i) => {
      const b = btn('', g.title, () => { sel = i; hot = null; draw(); front(); });
      b.setAttribute('aria-current', i === sel); b.append(el('small', '', Records.ranks(g.id).length + '명')); nav.append(b);
    });

    if (Turns.on){
      const b = btn('turns', '총점과 기회', () => { sel = games.length; hot = null; draw(); front(); });
      b.setAttribute('aria-current', turns()); b.append(el('small', '', Turns.all().length + '명')); nav.append(b);
    }

    const sec = el('section'), bar = el('div', 'bar'), wrap = el('div', 'scroll');
    if (!turns()) [['rank', '순위'], ['log', '모든 판']].forEach(([m, t]) => { const b = btn('', t, () => { mode = m; draw(); }); b.setAttribute('aria-pressed', mode === m); bar.append(b); });
    const look = el('input'); look.placeholder = look.ariaLabel = '학번 찾기'; look.inputMode = 'numeric'; look.autocomplete = 'off'; look.maxLength = 10; look.value = find;
    look.addEventListener('input', () => { find = look.value.trim(); fill(wrap); wrap.scrollTop = 0; });
    bar.append(look);
    if (turns()){
      const all = btn('gold', '모두 돌려주기', () => giveBack(() => Turns.clear(), '모든 학번의 기회를 돌려줬습니다')); all.disabled = !Turns.all().length;
      bar.append(all);
    } else {
      const plays = Records.all(id());                          // 게임마다 평균이 비슷해야 총점이 공평함. 많이 다르면 records.js의 SCALE을 고침
      if (plays.length) bar.append(el('span', 'avg', `평균 ${pt(Math.round(plays.reduce((s, r) => s + r.score, 0) / plays.length))}`));
      const one = btn('red', '이 게임만 비우기', () => askClear(games[sel])); one.disabled = !Records.all(id()).length;
      bar.append(btn('gold', '기록 추가', () => edit(null)), one);
    }
    fill(wrap); sec.append(bar, wrap);
    if (undo){
      const u = el('div', 'undo'); u.setAttribute('role', 'status');
      u.append(el('span', '', undo.text), btn('', '되돌리기', () => { undo.back(); undo = hot = null; draw(); front(); }));
      sec.append(u);
    }
    box.append(head, nav, sec); wrap.scrollTop = keep;
    const h = wrap.querySelector('.hot'); if (h) h.scrollIntoView({ block: 'nearest' });
  }

  function fill(wrap){
    if (turns()){
      const list = Turns.all().filter(t => t.sid.includes(find));
      wrap.replaceChildren(list.length ? turnTable(list) : el('p', 'none', find ? '이 학번은 아직 기회를 쓰지 않았습니다' : '아직 기회를 쓴 사람이 없습니다')); return;
    }
    const rows = (mode === 'rank' ? Records.ranks(id()) : Records.all(id()).sort((a, b) => b.at - a.at)).map((r, i) => [r, i]).filter(([r]) => r.sid.includes(find));
    wrap.replaceChildren(rows.length ? table(rows) : el('p', 'none', find ? '이 학번의 기록이 없습니다' : '아직 기록이 없습니다'));
  }
  function table(rows){
    const t = el('table'), h = el('tr'), rank = mode === 'rank';
    [...(rank ? [['순위', 'r']] : []), ['학번'], ['점수', 'r'], [''], ...(rank ? [['한 판 수', 'r']] : []), ['시각'], ['']].forEach(([s, c]) => h.append(el('th', c, s)));
    const th = el('thead'), tb = el('tbody'); th.append(h); t.append(th, tb);
    rows.forEach(([r, i]) => {
      const tr = el('tr', (rank && i < 3 ? 'top' : '') + (hot && hot.at === r.at ? ' hot' : '')), sid = el('td', '', r.sid), info = el('td', 'wide', r.info || '');
      if (Records.check(r.sid)) sid.append(el('span', 'odd', '학번 확인'));
      if (r.mark) info.append(el('span', 'mark', r.mark));
      if (rank) tr.append(el('td', 'no r', i + 1));
      tr.append(sid, el('td', 'pt r', r.score.toLocaleString()), info);
      if (rank) tr.append(el('td', 'r', r.plays));
      const fix = btn('', '고치기', () => edit(r)), del = btn('', '지우기', () => {
        const row = bare(r); Records.remove(r); hot = null;
        undo = { back: () => Records.restore([...Records.snapshot(), row].sort((a, b) => a.at - b.at)), text: `학번 ${r.sid}, ${pt(r.score)} 기록을 지웠습니다` }; draw(); front();
      });
      for (const b of [fix, del]) b.setAttribute('aria-label', `${r.sid} ${pt(r.score)} ${b.textContent}`);
      const td = el('td', 'r'); td.append(fix, del); tr.append(el('td', '', when(r.at)), td); tb.append(tr);
    });
    return t;
  }
  /* 학번마다 총점과 쓴 기회. 총점은 칩을 줄 때 보고, 기회는 게임이 중간에 끊겼을 때 돌려줌 */
  const name = g => (games.find(x => x.id === g) || { title: g }).title;
  const parts = plays => plays.map(r => `${name(r.game)} ${r.score.toLocaleString()}`).join(', ');
  function turnTable(list){
    const t = el('table'), h = el('tr'), th = el('thead'), tb = el('tbody');
    [['학번'], ['총점', 'r'], ...(Turns.giveChips ? [['칩', 'r']] : []), ['게임마다 받은 점수'], ['쓴 기회', 'r'], ['마지막으로 한 시각'], ['']].forEach(([s, c]) => h.append(el('th', c, s)));
    th.append(h); t.append(th, tb);
    list.forEach(r => {
      const tr = el('tr'), td = el('td', 'r'), t = Turns.total(r.sid);
      const some = btn('', '1번 돌려주기', () => giveBack(() => Turns.give(r.sid), `학번 ${r.sid}에게 기회 1번을 돌려줬습니다`));
      const every = btn('', '모두 돌려주기', () => giveBack(() => Turns.give(r.sid, Turns.max), `학번 ${r.sid}의 기회를 모두 돌려줬습니다`));
      for (const b of [some, every]) b.setAttribute('aria-label', `${r.sid} ${b.textContent}`);
      td.append(some, every);
      tr.append(el('td', '', r.sid), el('td', 'pt r', t.sum.toLocaleString()), ...(Turns.giveChips ? [el('td', 'pt r', Turns.chips(t.sum) + '개')] : []), el('td', 'wide', parts(t.plays)), el('td', 'r', `${Math.min(r.used, Turns.max)} / ${Turns.max}번`), el('td', '', when(r.at)), td); tb.append(tr);
    });
    return t;
  }
  function giveBack(go, text){ const old = Turns.snapshot(); go(); undo = { back: () => Turns.restore(old), text }; draw(); front(); }
  const bare = r => { const { plays, ...row } = r; return row; };       // 순위표에서 온 줄에는 판 수가 붙어 있음

  /* 가운데 뜨는 창. fields가 있으면 숫자를 넣는 칸이 생기고, 엔터나 main 단추로 submit을 부름 */
  function modal({ title, note, fields = [], actions = [], main, no = '취소', submit, shut }){
    const a = el('div', 'ask'), f = el('form'), err = el('p', 'err'), row = el('span'), behind = [...box.children];
    a.shut = shut || (() => { a.remove(); behind.forEach(x => x.inert = false); front(); });
    f.append(el('b', '', title)); if (note) f.append(el('p', '', note));
    const ins = fields.map(x => {
      const lab = el('label', '', x.label), i = el('input', x.hide ? 'dots' : ''); i.inputMode = 'numeric'; i.autocomplete = 'off'; i.maxLength = x.max; i.value = x.value || '';
      const clean = () => { const v = i.value.replace(/\D/g, ''); if (v !== i.value) i.value = v; };
      i.addEventListener('input', e => { err.textContent = ''; if (!e.isComposing) clean(); if (x.auto && i.value.length === x.max) f.requestSubmit(); });
      i.addEventListener('compositionend', () => setTimeout(clean)); lab.append(i); f.append(lab); return i;
    });
    err.setAttribute('role', 'alert'); if (ins.length) f.append(err);
    const cancel = btn('', no, () => a.shut()); row.append(cancel, ...actions);
    if (main){ const b = el('button', 'gold', main); row.append(b); }
    f.append(row); f.addEventListener('submit', e => { e.preventDefault(); submit(ins.map(i => i.value), (msg, k) => { err.textContent = msg; ins[k].focus(); ins[k].select(); }); });
    behind.forEach(x => x.inert = true); a.append(f); box.append(a); (ins[0] || cancel).focus(); if (ins[0]) ins[0].select();
  }

  /* 기록 고치기. r이 없으면 새로 추가 */
  function edit(r){
    const g = games[sel];
    modal({
      title: `${g.title} 기록 ${r ? '고치기' : '추가'}`, main: r ? '고치기' : '추가',
      fields: [{ label: '학번', max: Records.slots.length, value: r && r.sid }, { label: '점수', max: 5, value: r && String(r.score) }],
      submit([sid, score], bad){
        const n = Number(score), same = r && sid === r.sid, wrong = same ? '' : Records.check(sid);      // 학번을 안 고쳤으면 예전 학번이라도 그대로 둠
        if (wrong) return bad(wrong, 0);
        if (score === '' || !isFinite(n)) return bad('점수를 넣어 주세요', 1);
        if (n > Records.MAX) return bad(`${pt(Records.MAX)}이 가장 높은 점수입니다`, 1);
        if (same && n === r.score){ box.querySelector('.ask').shut(); return; }
        if (r){
          const old = bare(r), now = { ...old, sid, score: n, mark: r.mark || '직접 고침' }; if (n !== r.score) delete now.raw; Records.replace(old, now); hot = now;
          undo = { back: () => Records.replace(now, old), text: '기록을 고쳤습니다 (' + [same ? `학번 ${sid}` : `학번 ${r.sid} → ${sid}`, n === r.score ? pt(n) : `${pt(r.score)} → ${pt(n)}`].join(', ') + ')' };
        } else {
          Records.add(g.id, { sid, score: n, mark: '직접 추가' }, true); const now = hot = Records.all(g.id).pop();
          undo = { back: () => Records.remove(now), text: `기록을 추가했습니다 (학번 ${sid}, ${pt(n)})` };
        }
        if (mode === 'rank' && !Records.ranks(g.id).some(x => x.at === hot.at)) undo.text += '. 순위에는 이 학번의 더 좋은 기록이 보입니다';
        if (!sid.includes(find)) find = '';
        draw(); const h = box.querySelector('.hot button'); h ? h.focus() : front();
      }
    });
  }

  /* 비밀번호 */
  function askPin(){
    box.textContent = '';
    modal({ title: '관리자 비밀번호', fields: [{ label: '숫자 4자리', max: 4, hide: true, auto: true }], shut: close,
      submit([v], bad){ if (v !== pin()) return bad('비밀번호가 맞지 않습니다', 0); locked = false; draw(); front(); } });
  }
  function setPin(){
    const put = v => { try{ v ? localStorage.setItem(PIN, v) : localStorage.removeItem(PIN); }catch(e){} undo = hot = null; draw(); front(); };
    modal({ title: pin() ? '비밀번호 바꾸기' : '비밀번호 정하기', note: '정하면 R을 눌렀을 때' + (games.some(g => g.id === 'rhythm' && !g.off) ? '와 비트 슬래셔 설정을 열 때' : '') + ' 비밀번호를 물어봅니다. 잊지 않게 적어 두세요.', main: '정하기',
      actions: pin() ? [btn('', '비밀번호 없애기', () => put(''))] : [],
      fields: [{ label: '새 비밀번호 (숫자 4자리)', max: 4, hide: true }, { label: '한 번 더', max: 4, hide: true }],
      submit([a, b], bad){ if (a.length < 4) return bad('숫자 4자리를 넣어 주세요', 0); if (a !== b) return bad('두 번이 서로 다릅니다', 1); put(a); } });
  }

  /* 비우기는 되돌릴 수 없으므로 한 번 더 물어봄 */
  function askClear(g){
    const n = g ? Records.all(g.id).length : Records.snapshot().length;
    modal({ title: `${g ? g.title : '모든 게임'}의 기록 ${n}개를 지울까요?`, note: '지우면 되돌릴 수 없습니다. 필요하면 먼저 파일로 저장하세요.' + (g || !Turns.on ? '' : ' 총점과 쓴 기회도 모두 처음으로 돌아갑니다.'),
      actions: [btn('gold', '파일로 저장', download), btn('red', '지우기', () => { Records.clear(g ? g.id : undefined); if (!g) Turns.clear(); undo = hot = null; draw(); front(); })] });
  }

  /* 엑셀에서 바로 열리는 CSV. 게임마다 한 사람에 한 줄, 맨 아래에 총점. '원래 점수'는 10,000점 만점으로 바꾸기 전 점수 */
  function csv(){
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const sid = s => /^0\d+$/.test(s) ? q(`="${s}"`) : q(/^[=+\-@]/.test(s) ? "'" + s : s);        // 0으로 시작하는 학번의 0이 사라지지 않게
    const out = [['게임', '순위', '학번', '점수', '내용', '한 판 수', '시각', '비고', '원래 점수', '칩'].map(q).join(',')];
    games.forEach(g => Records.ranks(g.id).forEach((r, i) => out.push([q(g.title), i + 1, sid(r.sid), r.score, q(r.info || ''), r.plays, q(when(r.at)), q(r.mark || ''), r.raw == null ? '' : r.raw, ''].join(','))));
    if (Turns.on) Turns.all().map(t => ({ ...t, ...Turns.total(t.sid) })).sort((a, b) => b.sum - a.sum).forEach((t, i) => out.push([q('총점'), i + 1, sid(t.sid), t.sum, q(parts(t.plays)), t.used, q(when(t.at)), q(''), '', Turns.giveChips ? Turns.chips(t.sum) : ''].join(',')));
    return '\uFEFF' + out.join('\r\n') + '\r\n';
  }
  function download(){
    const d = new Date(), a = el('a'), url = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' }));
    a.href = url; a.download = `${title.replace(/[\\/:*?"<>|\s]+/g, '-')}-기록-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  addEventListener('keydown', e => {
    if (!box) return;
    e.stopImmediatePropagation();                                 // 뒤에 있는 홈 화면이 반응하지 않게
    const ask = box.querySelector('.ask');
    if (e.key === 'Escape'){ e.preventDefault(); ask ? ask.shut() : close(); return; }
    if (!ask && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && document.activeElement.closest('nav')){
      const n = games.length + (Turns.on ? 1 : 0); e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; hot = null; draw(); front();
    }
  }, true);

  const api = window.RecordRoom = { open, close, csv, get isOpen(){ return !!box; } };
})();
