/*
 * pad-form.js — 게임이 Hub.setPad('form')으로 요청한 입력칸을 큰 화면에 띄움
 * 조이콘으로 화면 자판을 고르거나, 노트북 키보드로 바로 입력할 수 있습니다.
 * slots가 있는 칸(학번)은 지금 자리에서 고를 수 있는 숫자만 자판에 나오고, 정해진 자리는 저절로 채워집니다.
 */
(function(){
  /* ---------- 한글 조합: 자모 목록 → 글자 ---------- */
  const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
  const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
  const MIX = { ㅗㅏ:'ㅘ', ㅗㅐ:'ㅙ', ㅗㅣ:'ㅚ', ㅜㅓ:'ㅝ', ㅜㅔ:'ㅞ', ㅜㅣ:'ㅟ', ㅡㅣ:'ㅢ', ㄱㅅ:'ㄳ', ㄴㅈ:'ㄵ', ㄴㅎ:'ㄶ',
                ㄹㄱ:'ㄺ', ㄹㅁ:'ㄻ', ㄹㅂ:'ㄼ', ㄹㅅ:'ㄽ', ㄹㅌ:'ㄾ', ㄹㅍ:'ㄿ', ㄹㅎ:'ㅀ', ㅂㅅ:'ㅄ' };
  const isV = c => JUNG.includes(c), isC = c => CHO.includes(c);
  function compose(t){
    let out = '', i = 0;
    while (i < t.length){
      if (!isC(t[i]) || !isV(t[i + 1])){ out += t[i++]; continue; }
      const c = t[i++]; let v = t[i++], f = '';
      if (MIX[v + t[i]] && isV(t[i])) v = MIX[v + t[i++]];
      // 받침: 바로 뒤에 모음이 오면 다음 글자의 첫소리가 됨
      if (isC(t[i]) && JONG.includes(t[i]) && !isV(t[i + 1])){
        f = t[i++];
        if (isC(t[i]) && MIX[f + t[i]] && !isV(t[i + 1])) f = MIX[f + t[i++]];
      }
      out += String.fromCharCode(0xAC00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(v)) * 28 + JONG.indexOf(f));
    }
    return out;
  }

  const DIGITS = [...'1234567890'];
  const HANGUL = [DIGITS, [...'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ'], [...'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ'], [...'ㅋㅌㅊㅍㅠㅜㅡ'], [...'ㅃㅉㄸㄲㅆㅒㅖ']];

  let box = null, err = null, def = null, cb = null, fields = [], fi = 0, rows = [], r = 0, c = 0, openedAt = 0, fullAt = 0;

  function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  function open(d, callbacks){
    close(); def = d; cb = callbacks; openedAt = performance.now();
    box = el('div', d.cls); box.id = 'padForm';
    const card = el('div', 'card'); box.append(card);
    card.append(el('h2', '', d.title || '입력'));
    if (d.big) card.append(el('div', 'big', d.big));
    if (d.hint) card.append(el('p', '', d.hint));
    const line = el('div', 'fields');
    fields = (d.fields || []).map((f, i) => {
      if (f.slots) return slotField(f, i, line);
      const input = el('input');
      input.placeholder = input.ariaLabel = f.label || f.id; input.autocomplete = 'off'; input.spellcheck = false;
      if (f.maxlength) input.maxLength = f.maxlength;
      input.addEventListener('focus', () => { if (fi !== i) setField(i); });
      const digits = f.inputmode === 'numeric';
      if (digits) input.inputMode = 'numeric';
      const clean = () => { const v = input.value.replace(/\D/g, ''); if (digits && v !== input.value) input.value = v; };
      input.addEventListener('input', e => { cb.activity(); err.textContent = ''; if (!e.isComposing) clean(); });
      input.addEventListener('compositionend', () => setTimeout(clean));     // 한글 자판 상태로 친 글자도 지움
      input.addEventListener('keydown', e => {
        e.stopPropagation(); cb.activity();
        if (e.isComposing) return;
        if (e.repeat && !/^(Backspace|Delete|Arrow)/.test(e.key)){ e.preventDefault(); return; }   // 게임에서 누르고 있던 키가 이어 써지지 않게
        if (digits && e.key.length === 1 && !/\d/.test(e.key) && !e.ctrlKey && !e.metaKey){ e.preventDefault(); return; }
        if (e.key === 'Enter'){ e.preventDefault(); next(); }
        else if (e.key === 'Escape'){ e.preventDefault(); cb.skip(); }
      });
      line.append(input);
      return { f, input, jamo: [] };
    });
    err = el('p', 'err'); err.setAttribute('role', 'alert');
    card.append(line, err);
    card.append(el('div', 'keys'));
    card.append(el('p', 'tip', '스틱으로 고르고 A로 입력, B로 지우기. 노트북 키보드로 쳐도 됩니다.'));
    document.body.append(box);
    setField(0);
  }
  function close(){ if (box) box.remove(); box = null; }

  /* 자리마다 고를 수 있는 숫자가 정해진 칸. pick은 직접 고른 숫자, raw는 키보드로 친 그대로 */
  function slotField(f, i, line){
    const input = el('div', 'slots'), F = { f, input, pick: '', raw: '' };
    input.tabIndex = 0; input.setAttribute('role', 'group');
    input.addEventListener('focus', () => { if (fi !== i) setField(i); });
    input.addEventListener('keydown', typed);
    line.append(input); return F;
  }
  function typed(e){                                                   // 학번 칸에 노트북 키보드로 칠 때
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.code === 'KeyR' || e.code === 'KeyJ') return;       // R과 J는 관리자 화면과 조이콘 점검
    const F = fields[fi], n = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    e.stopPropagation(); e.preventDefault(); cb.activity();
    if (e.key === 'Backspace') erase();
    else if (e.repeat) return;
    else if (n){ const raw = F.raw + n[1], p = Records.pick(raw); if (p != null) choose(F, p, raw); }
    else if (e.key === 'Enter') next();
    else if (e.key === 'Escape') cb.skip();
  }
  const freeOf = f => f.slots.filter(s => s.length > 1);
  const isFull = F => F.pick.length === freeOf(F.f).length;
  function slotText(F){ let n = 0; return F.f.slots.map(s => s.length > 1 ? F.pick[n++] || ' ' : s); }
  function choose(F, pick, raw){
    F.pick = pick; F.raw = raw; err.textContent = ''; if (isFull(F)) fullAt = performance.now();
    setField(fi);
  }
  function drawSlots(F){
    const text = slotText(F), now = text.indexOf(' ');
    F.input.replaceChildren(...text.map((t, i) => el('span', (F.f.slots[i].length > 1 ? '' : 'fix') + (i === now ? ' now' : ''), t)));
    F.input.setAttribute('aria-label', `${F.f.label} ${text.map(t => t === ' ' ? '빈칸' : t).join(' ')}`);
  }

  function setField(i){
    fi = i;
    const F = fields[fi], keys = box.querySelector('.keys'), last = fi === fields.length - 1;
    fields.forEach((x, k) => x.input.classList.toggle('on', k === fi));
    const slot = F && F.f.slots;
    if (slot) drawSlots(F);
    const chars = slot ? (isFull(F) ? [] : [[...freeOf(F.f)[F.pick.length]].filter(ch => Records.pick(F.pick + ch) != null)]) : F && F.f.inputmode === 'numeric' ? [DIGITS] : HANGUL;
    const act = [{ t: '지우기', go: erase }, { t: last ? def.submit || '보내기' : '다음 칸', go: next, main: true }];
    if (chars === HANGUL) act.unshift({ t: '띄어쓰기', go: () => type(' ') });
    if (def.skip !== false) act.push({ t: def.skip || '넘어가기', go: () => cb.skip() });
    keys.innerHTML = '';
    rows = [...chars.map(l => l.map(t => ({ t, go: () => type(t) }))), act].map((l, y) => {
      const row = el('div', 'row' + (y === chars.length ? ' act' : '')); keys.append(row);
      return l.map((k, x) => {
        const b = el('button', k.main ? 'main' : '', k.t); b.type = 'button'; b.tabIndex = -1;
        b.addEventListener('mousedown', e => e.preventDefault());        // 입력칸의 포커스를 유지
        b.addEventListener('click', () => { r = y; c = x; paint(); cb.activity(); k.go(); });
        row.append(b); return { b, go: k.go };
      });
    });
    r = c = 0; if (!chars.length) c = act.findIndex(k => k.main);          // 다 골랐으면 바로 등록 단추로
    paint();
    if (F) F.input.focus();
  }
  function paint(){ rows.forEach((l, y) => l.forEach((k, x) => k.b.classList.toggle('on', y === r && x === c))); }

  function sync(F){ if (F.input.value !== compose(F.jamo)) F.jamo = [...F.input.value]; }   // 키보드로 고친 내용 반영
  function type(ch){
    const F = fields[fi]; if (!F) return;
    if (F.f.slots){ choose(F, F.pick + ch, F.pick + ch); return; }
    sync(F);
    const text = compose([...F.jamo, ch]);
    if (F.f.maxlength && text.length > F.f.maxlength) return;
    F.jamo.push(ch); F.input.value = text; err.textContent = '';
  }
  function erase(){ const F = fields[fi]; if (!F) return; if (F.f.slots){ const p = F.pick.slice(0, -1); choose(F, p, p); return; } sync(F); F.jamo.pop(); F.input.value = compose(F.jamo); }
  function next(){
    if (fi < fields.length - 1){ setField(fi + 1); return; }
    const values = {}; fields.forEach(F => values[F.f.id] = F.f.slots ? slotText(F).join('') : F.input.value.trim());
    const left = fields.findIndex(F => F.f.slots && !isFull(F));
    if (left >= 0){ setField(left); err.textContent = `${fields[left].f.label}을 끝까지 골라 주세요`; return; }
    if (fields.length && !Object.values(values).some(Boolean)){ setField(0); err.textContent = `${fields[0].f.label || '내용'}을 넣어 주세요`; return; }
    const no = cb.submit(values);                                        // 받을 수 없는 값이면 까닭이 돌아옴
    if (no && box){ fields.forEach(F => { if (F.f.slots) F.pick = F.raw = ''; }); setField(0); err.textContent = no; }
  }

  // 조이콘 입력
  function key(k){
    if (!box || performance.now() - openedAt < 700) return;              // 게임에서 누르던 버튼이 이어지지 않게
    if (k === 'A' && performance.now() - fullAt < 400) return;           // 마지막 숫자를 연달아 눌러도 바로 등록되지 않게
    if (k === 'B') erase();
    else if (k === 'A') rows[r][c].go();
    else if (k === 'LEFT' || k === 'RIGHT'){ const n = rows[r].length; c = (c + (k === 'LEFT' ? n - 1 : 1)) % n; paint(); }
    else if (k === 'UP' || k === 'DOWN'){
      const at = (c + .5) / rows[r].length;                              // 줄마다 칸 수가 달라도 비슷한 위치로
      r = (r + (k === 'UP' ? rows.length - 1 : 1)) % rows.length;
      c = Math.min(rows[r].length - 1, Math.floor(at * rows[r].length)); paint();
    }
  }
  window.PadForm = { open, close, key, compose, typed, get isOpen(){ return !!box; } };
})();
