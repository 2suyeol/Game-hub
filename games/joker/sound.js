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
