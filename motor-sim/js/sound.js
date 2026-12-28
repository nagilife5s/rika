'use strict';
/* 効果音。音のファイルは使わず、その場で作る。ナビでも使う */
const Sound = (() => {
  let ctx = null, on = true;
  try { on = localStorage.getItem('kairo.sound') !== 'off'; } catch (e) {}
  function tone(f, t=0, dur=0.12, type='sine', vol=0.14, to) {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s+dur);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s+0.012); g.gain.exponentialRampToValueAtTime(0.0001, s+dur);
    o.connect(g).connect(ctx.destination); o.start(s); o.stop(s+dur+0.02);
  }
  const SFX = {
    tap:   () => tone(520, 0, 0.06, 'triangle', 0.1),
    place: () => tone(220, 0, 0.11, 'triangle', 0.2, 140),
    snap:  () => { tone(880, 0, 0.05, 'square', 0.06); tone(1320, 0.05, 0.08, 'triangle', 0.1); },
    kiri:  () => tone(1250, 0, 0.05, 'square', 0.05),
    sw:    () => tone(300, 0, 0.05, 'square', 0.12, 180),
    undo:  () => tone(500, 0, 0.12, 'sine', 0.1, 260),
    lamp:  () => { tone(659, 0, 0.18); tone(988, 0.09, 0.28); },
    short: () => { tone(140, 0, 0.22, 'sawtooth', 0.12); tone(140, 0.26, 0.3, 'sawtooth', 0.12); },
    ok:    () => [523,659,784,1047].forEach((f,i) => tone(f, i*0.09, 0.25, 'triangle', 0.16)),
    ng:    () => { tone(330, 0, 0.16, 'sine', 0.14); tone(262, 0.15, 0.24, 'sine', 0.14); },
    clear: () => [523,659,784,659,784,1047,1319].forEach((f,i) => tone(f, i*0.11, 0.3, 'triangle', 0.15)),
  };
  function play(name) {
    if (!on) return;
    try { ctx = ctx || new (window.AudioContext||window.webkitAudioContext)(); if (ctx.state==='suspended') ctx.resume(); SFX[name](); } catch (e) {}
  }
  return { play, get on(){ return on; }, toggle(){ on=!on; try { localStorage.setItem('kairo.sound', on?'on':'off'); } catch(e){} if(on) play('snap'); return on; } };
})();
