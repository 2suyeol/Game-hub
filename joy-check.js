/*
 * joy-check.js — 조이콘 점검 화면. 홈 화면에서 키보드 J, 또는 처음 연결 화면의 "조이콘 점검"으로 열림
 * 연결이 어느 단계에서 막혔는지 보여줌. 양손 게임이 있을 때만(pair) 왼쪽도 나옴. 맨 아래 작은 글씨는 문제를 알릴 때 사진으로 찍어 보내는 용도
 */
(function(){
  let box = null, timer = 0, back = null, was = {}, old = 0;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  const STEPS = ['고르기', '열기', '버튼', '움직임'];
  // 단계별로 지금까지 된 개수와 할 일
  const TODO = {
    '':    [0, '아래 버튼을 눌러 목록에서 고르세요'],
    fail:  [1, '열지 못했습니다. 스팀처럼 조이콘을 쓰는 프로그램을 완전히 끄세요. 그래도 같으면 조이콘을 껐다가 다시 켜세요'],
    sleep: [2, '조이콘의 아무 버튼이나 누르세요'],
    stuck: [3, '옆면의 동기화 버튼을 한 번 눌러 끈 다음 아무 버튼이나 눌러 켜세요. 그래도 같으면 움직임 센서가 없는 조이콘입니다'],
    on:    [4, '쓸 수 있습니다']
  };
  const css = `
#check{position:fixed;inset:0;z-index:9;display:grid;place-items:center;overflow:auto;background:#1a0c10;color:var(--paper);font-size:clamp(15px,2.1vh,26px);font-weight:700}
#check>div{width:min(62em,94vw);padding:1.2em 0}
#check h2{font-family:var(--display);font-weight:400;font-size:1.9em}
#check .two{display:grid;grid-template-columns:1fr 1fr;gap:1em;margin:.9em 0}
#check .two.one{grid-template-columns:1fr}
#check .side{justify-self:stretch;padding:1.2em 1.4em;border-radius:1em;background:#2a0c13;border:3px solid #4a2029}
#check .side.ok{border-color:var(--lantern)}
#check h3{font-family:var(--display);font-weight:400;font-size:1.4em}
#check ol{display:flex;gap:.4em;margin:.8em 0;padding:0;list-style:none}
#check li{flex:1;padding:.5em 0;border-radius:.5em;background:#43161f;color:var(--muted);text-align:center}
#check li.ok{background:var(--felt);color:var(--paper)}
#check li.now{background:var(--coral);color:var(--paper)}
#check .say{min-height:4.4em;line-height:1.45;word-break:keep-all}
#check button{font:inherit;color:var(--paper);background:#43161f;border:0;border-radius:.6em;padding:.6em 1.1em;cursor:pointer}
#check button:hover{background:#5d2230}#check button:focus-visible{outline:3px solid var(--lantern);outline-offset:2px}
#check .gold{background:var(--lantern);color:#231820}#check .gold:hover{background:#ffd98a}
#check .row{display:flex;gap:.6em}#check .row .end{margin-left:auto}
#check p{margin-bottom:.9em;line-height:1.5;color:var(--muted);word-break:keep-all}
#check .raw{margin:.9em 0 0;font:500 .72em/1.5 ui-monospace,Consolas,monospace;color:var(--muted);user-select:text;-webkit-user-select:text;word-break:break-all;white-space:pre-wrap}`;

  function open(){
    if (box) return;
    if (!document.getElementById('checkCss')){ const s = el('style', '', css); s.id = 'checkCss'; document.head.append(s); }
    back = document.activeElement; box = el('div'); box.id = 'check'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '조이콘 점검');
    const page = el('div'), two = el('div', api.pair ? 'two' : 'two one'), row = el('div', 'row');
    for (const [h, name] of api.pair ? [['L', '왼쪽 조이콘'], ['R', '오른쪽 조이콘']] : [['R', '오른쪽 조이콘']]){
      const s = el('div', 'side'), ol = el('ol'), r = el('div', 'row'); s.dataset.side = h;
      STEPS.forEach(t => ol.append(el('li', '', t)));
      r.append(btn('gold', '고르기', () => api.pick(h)), btn('', '목록에 없어요', () => api.pick(h, true)));
      s.append(el('h3', '', name), ol, el('div', 'say'), r); two.append(s);
    }
    row.append(btn('', '연결 지우고 처음부터', () => JoyCon.forget()), btn('gold end', '닫기 (Esc)', close));
    page.append(el('h2', '', '조이콘 점검'), two,
      el('p', '', `목록이 비어 있으면 노트북 블루투스 설정에서 ${api.pair ? 'Joy-Con (L)과 ' : ''}Joy-Con (R)이 "연결됨"인지 보세요. 아니면 그 기기를 지우고, 조이콘 옆면의 동기화 버튼을 불이 움직일 때까지 눌러 다시 추가합니다. 스위치 본체는 꺼 두세요. 스위치 2용 조이콘은 쓸 수 없습니다.`),
      row, el('div', 'raw'));
    box.append(page); document.body.append(box); was = {}; old = performance.now(); draw(); timer = setInterval(draw, 300);
    box.querySelector('.gold').focus();
  }
  function close(){
    if (!box) return;
    clearInterval(timer); box.remove(); box = null; if (back && back.focus) back.focus();
  }
  function draw(){
    const list = JoyCon.canMotion ? JoyCon.report() : [], now = performance.now(), raw = [];
    for (const s of box.querySelectorAll('.side')){
      const mine = list.filter(d => d.side === s.dataset.side), d = mine.find(d => d.link === 'on') || mine[0], link = d ? d.link : '';
      let [n, say] = TODO[link] || [d.opened ? d.heard ? 3 : 2 : 1, '켜는 중입니다. 잠시만 기다려 주세요'];
      if (!JoyCon.canMotion) say = '이 브라우저에서는 연결할 수 없습니다. 크롬이나 엣지로 여세요';
      if (link === 'on' && d.keys.length) say += ` (${d.keys.map(k => ({ CAL: 'X', HOME: d.side === 'L' ? '−' : '+' }[k] || k)).join(' ')} 누름)`;
      s.classList.toggle('ok', n === 4); s.querySelector('.say').textContent = say;
      s.querySelectorAll('li').forEach((li, i) => { li.className = i < n ? 'ok' : i === n ? 'now' : ''; });
    }
    list.forEach((d, i) => {
      const k = d.side + d.id + i, rate = Math.round((d.full - (was[k] || 0)) * 1000 / Math.max(1, now - old)); was[k] = d.full;
      raw.push(`${d.side} ${d.id} ${d.name} | ${d.link || '-'} | 열림 ${d.opened ? 'O' : 'X'} | ${rate}/초 | 움직임 ${d.len.toFixed(2)}${d.err ? ' | ' + d.err : ''}`);
    });
    old = now;
    const ua = navigator.userAgent, app = (ua.match(/(Whale|Edg|OPR|Chrome|Firefox|Version)\/[\d]+/g) || ['?']).pop(), os = (ua.match(/\(([^;)]+)/) || ['', '?'])[1];
    box.querySelector('.raw').textContent = [`${app}, ${os}, HID ${JoyCon.canMotion ? 'O' : 'X'}, 조이콘 코드 ${JoyCon.version}, 연결 ${list.length}${api.note ? ', ' + api.note : ''}`, ...raw].join('\n');
  }
  addEventListener('keydown', e => { if (box && e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); close(); } else if (box) e.stopImmediatePropagation(); }, true);

  const api = window.JoyCheck = { open, close, pick: null, pair: false, note: '', get isOpen(){ return !!box; } };
})();
