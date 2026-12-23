/*
 * joy-guide.js — 연습 중에 "조이콘을 어떻게 누르고 움직이는지"를 움직이는 그림으로 보여주는 공용 카드
 *
 *   JoyGuide.show({ ... })   카드를 띄움. 같은 내용으로 여러 번 불러도 됨 (매 프레임 불러도 괜찮음)
 *   JoyGuide.hide()          카드를 지움
 *
 *   tap: 'A'                 눌렀다 떼는 버튼 (A B X Y + SL SR, 왼쪽 조이콘은 ▲ ▶ ▼ ◀ −)
 *   hold: 'A'                누르고 있는 버튼
 *   stick: 'down'            스틱 방향: up down left right, 좌우는 'lr', 사방은 'all'
 *   move: 'aim' | 'swing'    겨누기, 휘두르기.  dir: 'side'(좌우) | 'down'(위에서 아래로)
 *   ring: 3                  3초 동안 줄어드는 고리. 버튼에 닿는 순간이 누를 때
 *   kind: 'R' | 'L' | 'pair' 조이콘 종류 (안 적으면 지금 쥔 쪽. 왼쪽이면 A B X를 ▶ ▼ ▲로 바꿔 그림),  side: true  가로로 눕혀 쥐기
 *   arm: 'L' | 'R'           조이콘 대신 팔을 휘두르는 사람 (카메라 게임). dir: down up left right, color: 칼 색
 *   text: '휘두르기'          그림 아래 짧은 말,  at: 'bottom' | 'right' | 'left'  카드 위치,  size: 카드 높이(vh)
 */
(function(){
  const Y = '#ffd34a', INK = '#2a1216', LEFT = { A: '▶', B: '▼', X: '▲' };
  let left = false, asked = null, box = null, key = '', spec = null, t0 = 0, raf = 0, parts = {};
  const css = `
#jg{position:fixed;z-index:60;pointer-events:none;display:flex;flex-direction:column;align-items:center;padding:1.2vh 2.4vh 1.4vh;border-radius:2.6vh;background:rgba(13,16,28,.86);box-shadow:0 0 0 .3vh rgba(255,255,255,.16);font-family:'Pretendard','Gothic A1','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',system-ui,sans-serif}
#jg[hidden]{display:none}
#jg svg{display:block;overflow:visible}
#jg p{margin:.6vh 0 0;font-size:3.2vh;line-height:1.2;font-weight:800;color:#fff;white-space:nowrap}
#jg.bottom{left:50%;bottom:2.4vh;transform:translateX(-50%)}
#jg.right{right:5vh;top:50%;transform:translateY(-50%)}
#jg.left{left:5vh;top:50%;transform:translateY(-50%)}`;

  /* ---------- 조이콘 한 개 (세로로 든 모습, 가운데가 0,0) ---------- */
  // 버튼 자리. 왼쪽 조이콘을 눕히면 화살표가 돌아가 보이므로, 보이는 이름으로 찾을 때는 seen()을 거침
  const POS = {
    R: { X: [0, -58], A: [16, -42], B: [0, -26], Y: [-16, -42], '+': [-19, -74], stick: [0, 16], SL: [-37, 32], SR: [-37, -32], R: [8, -92], ZR: [8, -92] },
    L: { '▲': [0, 0], '▶': [16, 16], '▼': [0, 32], '◀': [-16, 16], '−': [19, -74], stick: [0, -42], SL: [37, -32], SR: [37, 32], L: [-8, -92], ZL: [-8, -92] }
  };
  const seen = (k, kind, side) => kind === 'L' && side ? ({ '▼': '◀', '▶': '▼', '◀': '▲', '▲': '▶' }[k] || k) : k;
  const TRI = { '▲': 0, '▶': 90, '▼': 180, '◀': 270 };
  function con(kind, side, on){
    const m = kind === 'L' ? -1 : 1, P = POS[kind], turn = side ? 90 * m : 0, c = kind === 'L' ? ['#2aa9d8', '#a9e6fb', '#123846'] : ['#e4485a', '#ffb3bc', '#5a1a20'];
    let s = `<g transform="rotate(${turn})"><path d="M${-30 * m} -80 V-90 Q${-30 * m} -97 ${-22 * m} -97 H${4 * m} Q${32 * m} -97 ${33 * m} -64" fill="${c[2]}"/>`
      + `<rect x="${m > 0 ? -38 : 32}" y="-80" width="6" height="160" rx="2" fill="${c[2]}"/>`
      + `<path d="M${-32 * m} -88 H${4 * m} A28 28 0 0 ${m > 0 ? 1 : 0} ${32 * m} -60 V60 A28 28 0 0 ${m > 0 ? 1 : 0} ${4 * m} 88 H${-32 * m} Z" fill="${c[0]}" stroke="${c[1]}" stroke-width="2.5"/>`;
    for (const k of ['SL', 'SR']){ const [x, y] = P[k], h = on === k; s += `<g data-k="${k}"><rect x="${x - 4}" y="${y - 14}" width="8" height="28" rx="3" fill="${h ? Y : c[2]}" stroke="${h ? '#fff' : c[1]}" stroke-width="1.5"/></g>`; }
    for (const k in P){
      if (k.length > 1 && k !== 'stick' || 'RL'.includes(k)) continue;
      const [x, y] = P[k], h = on === k;
      if (k === 'stick') s += `<circle cx="${x}" cy="${y}" r="17" fill="${INK}"/><g data-k="stick"><circle cx="${x}" cy="${y}" r="11.5" fill="#6a4a52" stroke="${c[1]}" stroke-width="2"/></g>`;
      else if (k === '+' || k === '−') s += `<g data-k="${k}"><path d="M${x - 5} ${y} H${x + 5}${k === '+' ? ` M${x} ${y - 5} V${y + 5}` : ''}" stroke="${h ? Y : INK}" stroke-width="3.4" stroke-linecap="round"/></g>`;
      else {
        const f = h ? INK : '#ffe3e6';
        s += `<g data-k="${k}"><circle cx="${x}" cy="${y}" r="8.6" fill="${h ? Y : INK}"/>` + (k in TRI ? `<path d="M0 -4.4 L4 2.6 H-4 Z" fill="${f}" transform="translate(${x} ${y}) rotate(${TRI[k]})"/>`
          : `<text x="${x}" y="${y}" transform="rotate(${-turn} ${x} ${y})" dy="3.7" text-anchor="middle" font-size="10.5" font-weight="900" fill="${f}">${k}</text>`) + '</g>';
      }
    }
    return s + `<circle cx="${-10 * m}" cy="58" r="4.5" fill="${INK}"/></g>`;
  }
  const spot = (kind, side, k) => { const [x, y] = POS[kind][k]; return !side ? [x, y] : kind === 'L' ? [y, -x] : [-y, x]; };   // 눕힌 뒤의 자리

  /* ---------- 카드 그리기 ---------- */
  function build(o){
    const btn = o.tap || o.hold, kind = o.kind || 'R', pair = kind === 'pair', side = !!o.side;
    let s = '', view;
    parts = {};
    if (o.arm){
      view = [-105, -92, 210, 176];
      const c = o.color || Y;
      s = `<circle cy="-50" r="19" fill="#cfd6e6"/><path d="M-27 -20 Q0 -32 27 -20 L21 40 H-21 Z" fill="#cfd6e6"/><path d="M-11 40 V80 M11 40 V80" stroke="#cfd6e6" stroke-width="15" stroke-linecap="round"/>`
        + `<path d="${o.arm === 'L' ? 'M27 -16 L40 14 L34 38' : 'M-27 -16 L-40 14 L-34 38'}" fill="none" stroke="#8b94ab" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`
        + `<path id="jgT" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round" opacity="0"/><path id="jgS" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path id="jgR" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
      const conKind = pair ? 'R' : kind, k = btn && seen(btn, conKind, side);
      const at = btn && (pair ? spot('R', false, k).map((v, i) => i ? v : v + 40) : spot(conKind, side, k));
      let body = pair ? `<g transform="translate(-40 0)">${con('L', false, null)}</g><g transform="translate(40 0)">${con('R', false, k)}</g>` : con(conKind, side, k);
      // 누를 버튼을 크게 키운 그림
      let call = '';
      if (btn){
        const wide = btn.length > 1, up = side && at[1] < -20, b = side ? (up ? [at[0], -82] : [128, 0]) : pair ? [118, at[1]] : [82, at[1]];
        const dx = b[0] - at[0], dy = b[1] - at[1], q = 13 / Math.hypot(dx, dy);
        call = `<path d="M${at[0] + dx * q} ${at[1] + dy * q} L${b[0]} ${b[1]}" stroke="${Y}" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>`
          + `<g transform="translate(${b[0]} ${b[1]})"><circle id="jgO" r="24" fill="none" stroke="${Y}" stroke-width="4" opacity="0"/><g id="jgB"><rect x="${wide ? -34 : -24}" y="-24" width="${wide ? 68 : 48}" height="48" rx="24" fill="${Y}" stroke="#fff" stroke-width="3"/>`
          + `<text id="jgL" dy="10" text-anchor="middle" font-size="29" font-weight="900" fill="${INK}">${btn}</text></g><circle id="jgH" r="${wide ? 38 : 31}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90)" opacity="0"/></g>`;
      }
      let st = '';
      if (o.stick){
        const p = pair ? [-40, -42] : spot(conKind, side, 'stick');
        const dirs = { all: ['left', 'up', 'right', 'down'], lr: ['left', 'right'] }[o.stick] || [o.stick], V = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
        parts.dirs = dirs.map(d => V[d]);
        st = dirs.map((d, i) => { const v = V[d]; return `<path data-d="${i}" d="M-9 5 L0 -6 L9 5" fill="none" stroke="${Y}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" transform="translate(${p[0] + v[0] * 33} ${p[1] + v[1] * 33}) rotate(${{ up: 0, right: 90, down: 180, left: 270 }[d]})"/>`; }).join('')
          + `<circle id="jgK" cx="${p[0]}" cy="${p[1]}" r="13" fill="${Y}" stroke="#fff" stroke-width="2.5"/>`;
      }
      if (o.move){
        view = o.dir === 'down' ? [-84, -136, btn ? 200 : 168, 256] : [-112, -128, 224, 222];
        s = `<path id="jgT" fill="none" stroke="${Y}" stroke-width="22" stroke-linecap="round" opacity="0" d="${o.dir === 'down' ? 'M0 -120 V70' : 'M-86 -44 A132 132 0 0 1 86 -44'}"/>`
          + `<g id="jgM">${o.move === 'aim' ? `<path d="M0 -102 V-136" stroke="${Y}" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/><circle cy="-152" r="13" fill="none" stroke="${Y}" stroke-width="4"/><circle cy="-152" r="3" fill="${Y}"/>` : ''}${body}${call}</g>`;
        if (o.move === 'aim') view = [-130, -170, btn ? 280 : 260, 270];
      } else {
        view = pair ? [-90, -106, btn ? 240 : 180, 212] : side ? [-100, btn && spot(conKind, side, seen(btn, conKind, true))[1] < -20 ? -112 : -56, btn ? 260 : 200, 0] : [-52, -104, btn ? 166 : 104, 208];
        if (side){ if (btn && view[1] === -112) view[2] = 200; view[3] = 50 - view[1]; }
        s = body + call + st;
      }
    }
    const h = (o.size || (o.move ? 38 : 32)) - (o.text ? 7 : 2.6);          // 그림 높이(vh): 카드에서 여백과 글자를 뺀 만큼
    box.innerHTML = `<svg viewBox="${view.join(' ')}" style="height:${h}vh;width:${(h * view[2] / view[3]).toFixed(2)}vh" aria-hidden="true">${s}</svg>${o.text ? `<p>${o.text}</p>` : ''}`;
    box.className = o.at || 'bottom';
    for (const id of ['T', 'S', 'R', 'O', 'B', 'H', 'K', 'M', 'L']) parts[id] = box.querySelector('#jg' + id);
    parts.arrows = [...box.querySelectorAll('[data-d]')];
  }

  /* ---------- 움직임 ---------- */
  const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k), set = (el, a) => { if (el) for (const k in a) el.setAttribute(k, a[k]); };
  function press(down, ripple){                             // down 0~1: 눌린 정도
    set(parts.B, { transform: `scale(${(1 - .2 * down).toFixed(3)})` });
    set(parts.O, { r: 26 + 22 * ripple, opacity: ripple > 0 && ripple < 1 ? (1 - ripple).toFixed(2) : 0 });
  }
  function frame(now){
    raf = requestAnimationFrame(frame);
    const o = spec, t = Math.max(0, now - t0) / 1000;   // 첫 프레임의 시각은 t0보다 조금 이를 수 있음
    if (o.arm){                                             // 팔을 들었다가 빠르게 베고, 잠깐 멈춤
      const p = t % 1.5, k = ease((p - .45) / .22), m = o.arm === 'L' ? -1 : 1, d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[o.dir || 'down'];
      const cx = 62 * m, cy = -18, hx = cx + d[0] * (k - .5) * 76, hy = cy + d[1] * (k - .5) * 96, sx = 27 * m, sy = -16;
      set(parts.R, { d: `M${sx} ${sy} Q${(sx + hx) / 2 + 6 * m} ${(sy + hy) / 2 + 16} ${hx} ${hy}` });
      const u = d[0] ? [0, -1] : [m, 0], L = 38;
      set(parts.S, { d: `M${hx} ${hy} L${hx + u[0] * L} ${hy + u[1] * L}` });
      const a = [cx - d[0] * 38 + u[0] * L * .7, cy - d[1] * 48 + u[1] * L * .7], b = [hx + u[0] * L * .7, hy + u[1] * L * .7];
      set(parts.T, { d: `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`, opacity: k > 0 ? Math.max(0, .55 * (1 - (p - .67) / .5)).toFixed(2) : 0 });
      return;
    }
    if (o.move === 'aim'){                                  // 버튼 글자는 기울지 않게 되돌림
      const a = Math.sin(t * 1.9) * 24; set(parts.M, { transform: `rotate(${a.toFixed(1)} 0 70)` }); set(parts.L, { transform: `rotate(${(-a).toFixed(1)})` });
    }
    else if (o.move === 'swing'){
      const p = t % 1.7, k = ease((p - .5) / .2), back = ease((p - 1.15) / .5), q = k - back;
      set(parts.M, { transform: o.dir === 'down' ? `translate(0 ${(-34 + 62 * q).toFixed(1)}) scale(1 ${(1 - .12 * q).toFixed(3)})` : `rotate(${(-42 + 84 * q).toFixed(1)} 0 70)` });
      set(parts.T, { opacity: k > 0 && p < 1.15 ? (.6 * (1 - (p - .5) / .65)).toFixed(2) : 0 });
    }
    const both = o.stick && (o.tap || o.hold), len = both ? 2 : o.stick === 'all' ? 2.4 : o.stick === 'lr' ? 1.6 : 1.1;
    if (o.stick){
      const p = t % len, n = parts.dirs.length, span = (both ? 1.15 : len) / n, i = Math.min(n - 1, Math.floor(p / span)), q = p - i * span;
      const push = p < span * n ? ease(q / .14) * (1 - ease((q - span + .16) / .14)) : 0, v = parts.dirs[i];
      set(parts.K, { transform: `translate(${v[0] * push * 11} ${v[1] * push * 11})` });
      parts.arrows.forEach((a, j) => a.setAttribute('opacity', j === i && push > .2 ? 1 : .35));
    }
    if (o.ring){                                            // 고리가 버튼에 닿는 순간 누르기
      const k = Math.min(1, t / o.ring), q = t - o.ring;
      press(q > -.06 && q < .3 ? 1 : 0, 0); set(parts.O, { r: 29 + 44 * (1 - k), opacity: q < .3 ? 1 : 0 });
    } else if (o.hold){
      const p = t % 2.2, d = ease(p / .12) * (1 - ease((p - 1.9) / .12)); press(d, 0);
      set(parts.H, { opacity: d > .1 ? 1 : 0, 'stroke-dasharray': `${Math.min(100, Math.max(0, (p - .1) / 1.6 * 100)).toFixed(1)} 100` });
    } else if (o.tap){
      const p = both ? t % len - 1.3 : t % 1.1 - .35; press(p > 0 && p < .2 ? 1 : 0, p > .05 ? Math.min(1, (p - .05) / .5) : 0);
    }
  }

  window.JoyGuide = {
    show(o){
      asked = o;
      if (left && !o.kind && !o.arm){
        const s = k => LEFT[k] || k; o = { ...o, kind: 'L' };
        if (o.tap) o.tap = s(o.tap); if (o.hold) o.hold = s(o.hold);
        if (o.text) o.text = o.text.replace(/(^| )([ABX])(?= |$)/g, (m, a, k) => a + s(k));
      }
      const k = JSON.stringify(o); if (k === key) return;
      if (!box){ const st = document.createElement('style'); st.textContent = css; document.head.append(st); box = document.createElement('div'); box.id = 'jg'; document.body.append(box); }
      key = k; spec = o; build(o); box.hidden = false; t0 = performance.now(); cancelAnimationFrame(raf); frame(t0);
    },
    hide(){ if (!key) return; key = ''; spec = null; cancelAnimationFrame(raf); box.hidden = true; }
  };
  if (window.Hub){
    Hub.on('exit', () => JoyGuide.hide());
    for (const type of ['hello', 'button']) Hub.on(type, d => { if (d.left === undefined || d.left === left) return; left = d.left; if (spec) JoyGuide.show(asked); });
  }
})();
