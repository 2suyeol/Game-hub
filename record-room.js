/*
 * record-room.js — 진행자용 기록 관리 화면. 홈 화면에서 노트북 키보드의 R을 누르면 열림
 * 게임별 순위 보기, 잘못된 기록 지우기, 파일로 저장, 비우기, 학번 자릿수 정하기. 조이콘으로는 열거나 조작할 수 없음
 */
(function(){
  let box = null, games = [], sel = 0, mode = 'rank', undo = null, back = null, title = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  const two = n => String(n).padStart(2, '0');
  const when = at => { const d = new Date(at); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${two(d.getHours())}:${two(d.getMinutes())}`; };
  const id = () => games[sel].id;

  const css = `
#room{position:fixed;inset:0;z-index:9;display:grid;grid-template:auto minmax(0,1fr)/minmax(190px,17vw) minmax(0,1fr);background:#1a0c10;color:var(--paper);font-size:clamp(16px,2.1vh,26px);font-weight:700}
#room header{grid-column:1/-1;display:flex;align-items:center;gap:.8em;padding:.9em 1.4em;border-bottom:1px solid #4a2029}
#room h2{font-family:var(--display);font-weight:400;font-size:1.8em;margin-right:auto}
#room button,#room select{font:inherit;color:var(--paper);background:#43161f;border:0;border-radius:.6em;padding:.55em 1em;cursor:pointer}
#room button:hover,#room select:hover{background:#5d2230}
#room button:focus-visible,#room select:focus-visible{outline:3px solid var(--lantern);outline-offset:2px}
#room button:disabled{opacity:.4;cursor:default;background:#43161f}
#room .gold{background:var(--lantern);color:#231820}#room .gold:hover{background:#ffd98a}
#room .red{background:var(--coral)}#room .red:hover{background:#e0344f}
#room label{display:flex;align-items:center;gap:.6em}
#room nav{display:flex;flex-direction:column;gap:.35em;padding:1em .8em;overflow:auto;border-right:1px solid #4a2029}
#room nav button{display:flex;justify-content:space-between;gap:.6em;text-align:left;background:none}
#room nav button[aria-current=true]{background:var(--felt)}
#room nav small{color:var(--muted);font-size:.85em;white-space:nowrap}
#room section{display:flex;flex-direction:column;min-height:0;padding:1em 1.4em}
#room .bar{display:flex;align-items:center;gap:.5em;margin-bottom:.7em}
#room .bar .red{margin-left:auto}
#room .bar [aria-pressed=true]{background:var(--felt)}
#room .scroll{flex:1;overflow:auto;min-height:0}
#room table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
#room th{position:sticky;top:0;background:#1a0c10;color:var(--muted);font-weight:700;font-size:.85em;text-align:left;padding:.5em .7em;white-space:nowrap}
#room td{padding:.42em .7em;border-top:1px solid #34161d;white-space:nowrap}
#room .r{text-align:right}#room td.wide{width:99%;color:var(--muted);white-space:normal}
#room td.no{font-family:var(--display);font-weight:400;font-size:1.15em}
#room tr.top td.no,#room tr.top td.pt{color:var(--lantern)}
#room td .odd{margin-left:.6em;padding:.1em .5em;border-radius:.4em;background:#7a5312;font-size:.8em}
#room td button{padding:.25em .8em}
#room .none{padding:3em 0;text-align:center;color:var(--muted)}
#room .undo{display:flex;align-items:center;gap:1em;margin-top:.7em;padding:.5em .6em .5em 1em;border-radius:.6em;background:#2e3a2f}
#room .undo button{margin-left:auto}
#room .ask{position:absolute;inset:0;display:grid;place-items:center;background:rgba(10,4,6,.78)}
#room .ask div{max-width:30em;padding:1.8em 2em;border-radius:1em;background:#2a0c13;border:3px solid var(--brass);text-align:center}
#room .ask b{display:block;font-family:var(--display);font-weight:400;font-size:1.5em;margin-bottom:.5em}
#room .ask p{line-height:1.5;word-break:keep-all;color:var(--muted)}
#room .ask span{display:flex;justify-content:center;flex-wrap:wrap;gap:.6em;margin-top:1.4em}`;

  function open(list, at, name){
    if (box || !list.length) return;
    games = list; sel = Math.max(0, at || 0); mode = 'rank'; undo = null; title = name || '기록'; back = document.activeElement;
    if (!document.getElementById('roomCss')){ const s = el('style', '', css); s.id = 'roomCss'; document.head.append(s); }
    box = el('div'); box.id = 'room'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '기록 관리');
    document.body.append(box); document.getElementById('home').inert = true;
    draw(); box.querySelector('nav button[aria-current=true]').focus();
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

    const head = el('header'), pick = el('select'), lab = el('label', '', '학번 자릿수');
    [[0, '4자리 이상'], ...[3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, n + '자리'])].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; pick.append(o); });
    pick.value = Records.digits; pick.addEventListener('change', () => { Records.digits = +pick.value; draw(); box.querySelector('select').focus(); });
    lab.append(pick);
    const save = btn('gold', '파일로 저장', download), wipe = btn('red', '모든 게임 비우기', () => askClear(null)); save.disabled = wipe.disabled = !total;
    head.append(el('h2', '', '기록 관리'), lab, save, wipe, btn('', '닫기 (Esc)', close));

    const nav = el('nav');
    games.forEach((g, i) => {
      const b = btn('', g.title, () => { sel = i; draw(); box.querySelectorAll('nav button')[i].focus(); });
      b.setAttribute('aria-current', i === sel); b.append(el('small', '', Records.ranks(g.id).length + '명')); nav.append(b);
    });

    const sec = el('section'), bar = el('div', 'bar'), rows = mode === 'rank' ? Records.ranks(id()) : Records.all(id()).sort((a, b) => b.at - a.at);
    [['rank', '순위'], ['log', '모든 판']].forEach(([m, t]) => { const b = btn('', t, () => { mode = m; draw(); }); b.setAttribute('aria-pressed', mode === m); bar.append(b); });
    const one = btn('red', '이 게임만 비우기', () => askClear(games[sel])); one.disabled = !rows.length; bar.append(one);
    const wrap = el('div', 'scroll');
    if (rows.length) wrap.append(table(rows)); else wrap.append(el('p', 'none', '아직 기록이 없습니다'));
    sec.append(bar, wrap);
    if (undo){
      const u = el('div', 'undo'); u.setAttribute('role', 'status');
      u.append(el('span', '', undo.text), btn('', '되돌리기', () => { Records.restore([...Records.snapshot(), undo.row].sort((a, b) => a.at - b.at)); undo = null; draw(); }));
      sec.append(u);
    }
    box.append(head, nav, sec); wrap.scrollTop = keep;
  }

  function table(rows){
    const t = el('table'), h = el('tr'), rank = mode === 'rank';
    [...(rank ? [['순위', 'r']] : []), ['학번'], ['점수', 'r'], [''], ...(rank ? [['한 판 수', 'r']] : []), ['시각'], ['']].forEach(([s, c]) => h.append(el('th', c, s)));
    const th = el('thead'), tb = el('tbody'); th.append(h); t.append(th, tb);
    rows.forEach((r, i) => {
      const tr = el('tr', rank && i < 3 ? 'top' : ''), sid = el('td', '', r.sid);
      if (Records.check(r.sid) || /\D/.test(r.sid)) sid.append(el('span', 'odd', '학번 확인'));
      if (rank) tr.append(el('td', 'no r', i + 1));
      tr.append(sid, el('td', 'pt r', r.score.toLocaleString()), el('td', 'wide', r.info || ''));
      if (rank) tr.append(el('td', 'r', r.plays));
      const del = btn('', '지우기', () => { const { plays, ...row } = r; Records.remove(r); undo = { row, text: `학번 ${r.sid}, ${r.score.toLocaleString()}점 기록을 지웠습니다` }; draw(); });
      del.setAttribute('aria-label', `${r.sid} ${r.score}점 지우기`);
      const td = el('td', 'r'); td.append(del); tr.append(el('td', '', when(r.at)), td); tb.append(tr);
    });
    return t;
  }

  /* 비우기는 되돌릴 수 없으므로 한 번 더 물어봄 */
  function askClear(g){
    const n = g ? Records.all(g.id).length : Records.snapshot().length;
    const a = el('div', 'ask'), c = el('div'), row = el('span'), shut = () => { a.remove(); box.querySelector('nav button[aria-current=true]').focus(); };
    c.append(el('b', '', `${g ? g.title : '모든 게임'}의 기록 ${n}개를 지울까요?`), el('p', '', '지우면 되돌릴 수 없습니다. 필요하면 먼저 파일로 저장하세요.'));
    const no = btn('', '취소', shut);
    row.append(no, btn('gold', '파일로 저장', download), btn('red', '지우기', () => { Records.clear(g ? g.id : undefined); undo = null; draw(); box.querySelector('nav button[aria-current=true]').focus(); }));
    c.append(row); a.append(c); a.shut = shut; box.append(a); no.focus();
  }

  /* 엑셀에서 바로 열리는 CSV. 게임마다 한 사람에 한 줄 */
  function csv(){
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const sid = s => /^0\d+$/.test(s) ? q(`="${s}"`) : q(/^[=+\-@]/.test(s) ? "'" + s : s);        // 0으로 시작하는 학번의 0이 사라지지 않게
    const out = [['게임', '순위', '학번', '점수', '내용', '한 판 수', '시각'].map(q).join(',')];
    games.forEach(g => Records.ranks(g.id).forEach((r, i) => out.push([q(g.title), i + 1, sid(r.sid), r.score, q(r.info || ''), r.plays, q(when(r.at))].join(','))));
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
      e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : games.length - 1)) % games.length; draw(); box.querySelectorAll('nav button')[sel].focus();
    }
  }, true);

  const api = window.RecordRoom = { open, close, csv, get isOpen(){ return !!box; } };
})();
