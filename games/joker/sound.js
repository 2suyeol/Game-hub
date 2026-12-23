/* sound.js — 조커 룰렛의 소리. 파일 없이 그때그때 만들어 냄 */
(function(){
  let A = null, out = null, music = null, musicGain = null;
  function ctx(){
    if (!A){ A = new AudioContext(); out = A.createDynamicsCompressor(); out.connect(A.destination); }
    if (A.state === 'suspended') A.resume();
    return A;
  }
  function tone(f, dur, { type = 'triangle', v = .22, at = 0, to = f } = {}){
    const a = ctx(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  let hiss = null;
  function noise(dur, { v = .25, f = 2400, q = .8, at = 0, type = 'bandpass' } = {}){
    const a = ctx(), t = a.currentTime + at;
    if (!hiss){ hiss = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = hiss; b.type = type; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, dur + .02);
  }
  const N = {
    move(){ tone(330, .06, { v: .12, type: 'square' }); },
    pick(){ tone(180, .1, { v: .2, to: 120 }); noise(.05, { f: 1200, v: .15 }); },
    slide(){ noise(.16, { f: 1700, v: .22 }); },
    snap(){ noise(.07, { f: 3600, v: .5, q: .6 }); tone(140, .09, { v: .3, to: 70 }); },
    shuffle(){ for (let i = 0; i < 9; i++) noise(.05, { f: 2100 + i * 120, v: .22, at: i * .065 }); },
    coin(n = 1){ [988, 1319, 1568, 1976].slice(0, 1 + n).forEach((f, i) => tone(f, .32, { at: i * .07, v: .16 })); },
    joker(){ tone(420, .7, { type: 'sawtooth', v: .3, to: 48 }); tone(311, .5, { type: 'square', v: .12, to: 156 }); noise(.4, { f: 500, v: .5, q: .4 }); },
    laugh(){ for (let i = 0; i < 6; i++) tone(250 - i * 18, .11, { type: 'sawtooth', v: .13, at: .15 + i * .13, to: 170 - i * 14 }); },
    hurt(){ tone(90, .35, { v: .5, to: 36, type: 'sine' }); noise(.2, { f: 900, v: .4 }); },
    heart(){ tone(62, .13, { v: .5, to: 40, type: 'sine' }); tone(54, .16, { v: .4, to: 36, type: 'sine', at: .2 }); },
    item(){ tone(520, .1, { v: .16 }); tone(780, .14, { v: .16, at: .08 }); },
    // 카드에서 튀어나와 때리는 소리 (attacks.js)
    pop(){ tone(240, .16, { to: 900, v: .22 }); noise(.08, { f: 1800, v: .2 }); },
    bonk(){ tone(720, .22, { type: 'square', v: .16, to: 210 }); tone(150, .28, { v: .5, to: 60, type: 'sine' }); noise(.06, { f: 2600, v: .5 }); },
    launch(){ tone(120, .4, { to: 760, v: .2 }); noise(.4, { f: 900, v: .2 }); },
    boing(){ for (let i = 0; i < 7; i++) tone(170 + i * 34, .1, { at: i * .045, to: 330 + i * 40, v: .15, type: 'square' }); },
    punch(){ noise(.12, { f: 700, v: .8, q: .5 }); tone(130, .26, { v: .6, to: 40, type: 'sine' }); },
    whoosh(){ noise(.5, { f: 1100, v: .28, q: 1.6 }); tone(300, .5, { to: 640, v: .07 }); },
    splat(){ noise(.28, { f: 520, v: .8, q: .5, type: 'lowpass' }); tone(210, .2, { to: 70, v: .3 }); for (let i = 0; i < 4; i++) tone(420 - i * 60, .06, { at: .1 + i * .07, to: 160, v: .1, type: 'sine' }); },
    fuse(){ noise(1.1, { f: 5200, v: .12, q: 1.2 }); for (const a of [.66, .84, 1, 1.09]) tone(1250, .05, { at: a, type: 'square', v: .1 }); },
    boom(){ noise(.9, { f: 260, v: 1, q: .3, type: 'lowpass' }); noise(.25, { f: 1600, v: .5 }); tone(95, .8, { v: .7, to: 24, type: 'sine' }); },
    flurry(){ for (let i = 0; i < 16; i++) noise(.05, { f: 1900 + (i % 5) * 320, v: .2, at: i * .05 }); },
    slap(){ for (let i = 0; i < 4; i++) noise(.06, { f: 3200 - i * 300, v: .5, at: i * .05 }); tone(140, .2, { v: .4, to: 60, type: 'sine' }); },
    // 딜러의 몸짓 소리 (idle.js)
    flip(){ tone(2300, .25, { type: 'sine', v: .07, to: 2700 }); },
    gasp(){ noise(.16, { f: 1500, v: .22, q: 1.4 }); tone(620, .14, { v: .14, to: 980, type: 'sine' }); },
    whistle(){ [1175, 1319, 1047].forEach((f, i) => tone(f, .2, { at: i * .22, v: .09, type: 'sine', to: f * 1.06 })); },
    ratchet(){ for (let i = 0; i < 13; i++) noise(.025, { f: 2600, v: .22, q: 3, at: i * .066 }); },
    // 아이템을 쓰는 소리 (items.js)
    glass(){ for (let i = 0; i < 4; i++) tone(1400 + i * 260, .3, { at: i * .07, type: 'sine', v: .09 }); },
    click(){ noise(.04, { f: 4200, v: .5, q: 2 }); tone(1900, .05, { type: 'square', v: .08, to: 900 }); },
    flick(){ noise(.09, { f: 5200, v: .35 }); noise(.22, { f: 900, v: .3, at: .06 }); },
    magic(){ for (let i = 0; i < 14; i++) tone(300 * 1.09 ** i, .1, { at: .8 * (1 - (1 - i / 14) ** 1.7), v: .11, type: i % 2 ? 'triangle' : 'sine', to: 420 * 1.09 ** i }); },
    poof(){ noise(.35, { f: 900, v: .6, q: .4 }); tone(260, .22, { to: 90, v: .25, type: 'sine' }); tone(1760, .3, { at: .08, v: .08, type: 'sine' }); },
    leaf(){ [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, { at: i * .06, v: .13, type: 'sine' })); },
    clank(){ tone(1850, .18, { type: 'square', v: .1, to: 1500 }); tone(2700, .12, { type: 'square', v: .06 }); noise(.07, { f: 3400, v: .5, q: 1.5 }); },
    toss(){ tone(2100, .6, { type: 'sine', v: .16, to: 2600 }); tone(3150, .4, { type: 'sine', v: .07 }); },
    slam(){ tone(120, .4, { v: .7, to: 34, type: 'sine' }); noise(.16, { f: 600, v: .7, q: .4 }); noise(.6, { f: 800, v: .3, q: .5, at: .08 }); },
    fire(){ noise(.5, { f: 700, v: .4, q: .5 }); noise(.3, { f: 3000, v: .12, at: .1 }); },
    chain(){ for (let i = 0; i < 5; i++) tone(1500 + (i % 2) * 500, .05, { type: 'square', v: .07, at: i * .06 }); },
    tick(){ tone(1100, .03, { type: 'square', v: .07 }); },
    win(){ [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .35, { at: i * .1, v: .2 })); },
    lose(){ [330, 277, 220, 165].forEach((f, i) => tone(f, .5, { at: i * .2, v: .22, type: 'sawtooth', to: f * .94 })); }
  };
  // 낮게 깔리는 배경 박자. 뒤 딜러일수록 빨라짐
  async function buildMusic(){
    const sr = 22050, len = 60 / 96 * 16, o = new OfflineAudioContext(1, Math.ceil(sr * len), sr), b = 60 / 96;
    const note = (f, t, d, v, type) => { const s = o.createOscillator(), g = o.createGain(), l = o.createBiquadFilter(); s.type = type; s.frequency.value = f; l.frequency.value = 420; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(l).connect(g).connect(o.destination); s.start(t); s.stop(t + d); };
    const line = [55, 0, 55, 65.4, 55, 0, 82.4, 0, 49, 0, 49, 58.3, 52, 0, 78, 0];
    for (let k = 0; k < 2; k++) line.forEach((f, i) => { if (f) note(f, (k * 16 + i) * b / 2, b * .45, .5, 'sawtooth'); });
    for (let i = 0; i < 16; i++){ const s = o.createOscillator(), g = o.createGain(), t = i * b; s.frequency.setValueAtTime(120, t); s.frequency.exponentialRampToValueAtTime(38, t + .12); g.gain.setValueAtTime(.7, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); s.connect(g).connect(o.destination); s.start(t); s.stop(t + .22); }
    return o.startRendering();
  }
  let songP = null, want = -1;
  async function playMusic(stage){
    want = stage;
    try{
      const a = ctx(); songP = songP || buildMusic(); const buf = await songP; if (want !== stage || !A) return;
      if (!music){ music = a.createBufferSource(); music.buffer = buf; music.loop = true; musicGain = a.createGain(); musicGain.gain.value = 0; music.connect(musicGain).connect(out); music.start(); }
      music.playbackRate.value = 1 + stage * .1; musicGain.gain.linearRampToValueAtTime(.13 + stage * .03, a.currentTime + .8);
    }catch(e){}
  }
  function stopMusic(){ want = -1; if (music){ const m = music; music = null; try{ musicGain.gain.linearRampToValueAtTime(0, A.currentTime + .4); m.stop(A.currentTime + .5); }catch(e){} } }
  const Sound = { playMusic, stopMusic, close(){ stopMusic(); try{ A && A.close(); }catch(e){} A = null; } };
  for (const k in N) Sound[k] = (...a) => { try{ N[k](...a); }catch(e){} };
  window.Sound = Sound;
})();
