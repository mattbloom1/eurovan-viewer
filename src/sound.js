// Every sound is made here, live. No files.
export class Sound {
  constructor() { try { this.on = localStorage.getItem('ev-sound') !== 'off' } catch { this.on = true } }
  start() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(), sr = c.sampleRate, noise = this.noise = c.createBuffer(1, sr * 3, sr), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const out = this.out = c.createGain(), lim = c.createDynamicsCompressor(); out.gain.value = this.on ? .8 : 0; out.connect(lim); lim.connect(c.destination); const ir = c.createBuffer(2, sr * 1.6, sr); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    const rv = c.createConvolver(), rg = c.createGain(); rv.buffer = ir; rg.gain.value = .35; rv.connect(rg); rg.connect(out); this.fx = c.createGain(); this.fx.connect(out); this.fx.connect(rv);
  }
  toggle() { this.on = !this.on; try { localStorage.setItem('ev-sound', this.on ? 'on' : 'off') } catch { /* private window */ } if (this.on) this.start(); if (this.c) this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.c.currentTime, .08); return this.on; }
  tone(f, t, len, v, type = 'sine', slide = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, len * .3)); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + len + .05); }
  hiss(t, len, v, f, q) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b); b.connect(g); g.connect(this.fx); s.start(t, Math.random() * 2); s.stop(t + len + .05); }
  horn(t) { const c = this.c, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085, t + .02); g.gain.setValueAtTime(.085, t + .30); g.gain.linearRampToValueAtTime(0, t + .38); lp.connect(g); g.connect(this.fx); for (const f of [408, 512]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + .4); } }
  play(n) {
    if (!this.c || !this.on) return; const t = this.c.currentTime;
    if (n === 'click') this.tone(620, t, .05, .05, 'triangle'); if (n === 'door') { this.hiss(t, .12, .3, 500, .7); this.tone(95, t, .16, .32, 'sine', .6); } if (n === 'slide') { this.hiss(t, 1.1, .10, 420, 2); this.tone(80, t + 1.15, .2, .3, 'sine', .6); } if (n === 'roof') this.hiss(t, 1.8, .05, 900, .8); if (n === 'horn') this.horn(t);
  }
}
