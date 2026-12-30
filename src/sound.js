// Every sound is made here, live. No files.
export class Sound {
  constructor() { try { this.on = localStorage.getItem('ev-sound') !== 'off' } catch { this.on = true } }
  start() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(), sr = c.sampleRate, noise = this.noise = c.createBuffer(1, sr * 3, sr), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const out = this.out = c.createGain(), lim = c.createDynamicsCompressor(); out.gain.value = this.on ? .8 : 0; out.connect(lim); lim.connect(c.destination); const ir = c.createBuffer(2, sr * 1.6, sr); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    const rv = c.createConvolver(), rg = c.createGain(); rv.buffer = ir; rg.gain.value = .35; rv.connect(rg); rg.connect(out); this.fx = c.createGain(); this.fx.connect(out); this.fx.connect(rv);
    // inside the van: one filter for all of it, so it dulls together when the doors shut
    this.dull = c.createBiquadFilter(); this.dull.type = 'lowpass'; this.dull.frequency.value = 14000; this.dull.Q.value = .4; this.room = c.createGain(); this.dull.connect(this.room); this.room.connect(out); this.beds = {};
  }
  toggle() { this.on = !this.on; try { localStorage.setItem('ev-sound', this.on ? 'on' : 'off') } catch { /* private window */ } if (this.on) this.start(); if (this.c) this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.c.currentTime, .08); return this.on; }
  tone(f, t, len, v, type = 'sine', slide = 0, to = this.fx) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, len * .3)); g.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .05); }
  hiss(t, len, v, f, q, to = this.fx) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * 2); s.stop(t + len + .05); }
  horn(t) { const c = this.c, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085, t + .02); g.gain.setValueAtTime(.085, t + .30); g.gain.linearRampToValueAtTime(0, t + .38); lp.connect(g); g.connect(this.fx); for (const f of [408, 512]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + .4); } }
  cabin(v, f) { if (!this.c || (Math.abs(v - (this.cv ?? 1)) < .01 && Math.abs(f - (this.cf ?? 14000)) < 30)) return; this.cv = v; this.cf = f; const t = this.c.currentTime; this.room.gain.setTargetAtTime(v, t, .06); this.dull.frequency.setTargetAtTime(f, t, .06); }
  // sounds that go on until they are told to stop
  level(n, v, k = .08) {
    if (!this.c) return; let b = this.beds[n]; if (!b) { if (v <= 0) return; b = this.beds[n] = { v: 0, src: [], g: this.c.createGain() }; b.g.gain.value = 0; this[n](b); for (const s of b.src) s.start(); } if (Math.abs(b.v - v) < .002 && v > 0) return; const t = this.c.currentTime; b.v = v; b.g.gain.setTargetAtTime(v, t, k); if (v <= 0) { for (const s of b.src) s.stop(t + k * 8); delete this.beds[n]; }
  }
  band(b, f, q, v, to, type = 'bandpass') { const c = this.c, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random(); s.playbackRate.value = .9 + Math.random() * .2; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.connect(l); l.connect(g); g.connect(to); b.src.push(s); return g; }
  sway(b, param, f, d) { const o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.value = f; g.gain.value = d; o.connect(g); g.connect(param); b.src.push(o); }
  // water falling into a steel sink: a hush, with a hollow note that wanders
  stream(b) { b.g.connect(this.dull); this.band(b, 2600, .5, .55, b.g); const a = this.band(b, 620, 5, 1.1, b.g), d = this.band(b, 1150, 7, .8, b.g); this.sway(b, a.gain, 5.3, .5); this.sway(b, a.gain, 8.1, .4); this.sway(b, d.gain, 11.7, .5); }
  // the small 12 volt pump under the counter
  pump(b) { const c = this.c, o = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(48, c.currentTime); o.frequency.linearRampToValueAtTime(63, c.currentTime + .25); l.type = 'lowpass'; l.frequency.value = 260; g.gain.value = .7; o.connect(l); l.connect(g); g.connect(b.g); b.g.connect(this.dull); b.src.push(o); this.sway(b, g.gain, 21, .25); }
  blaze(b) { b.g.connect(this.fx); const a = this.band(b, 340, .6, .8, b.g); this.band(b, 1500, .5, .12, b.g); this.sway(b, a.gain, 2.3, .25); this.sway(b, a.gain, 5.9, .2); }
  drip(v) { if (this.c && this.on) this.tone(1250, this.c.currentTime, .07, .05 * v, 'sine', 1.7, this.dull); }
  relay(on) { if (!this.c || !this.on) return; const t = this.c.currentTime; this.hiss(t, .018, .30, on ? 3400 : 2300, 3, this.dull); this.tone(on ? 1500 : 1050, t, .02, .03, 'square', .8, this.dull); }
  // turning the knob, between stations
  tuning() { if (!this.c || !this.on) return; const c = this.c, t = c.currentTime; this.tone(620, t, .05, .05, 'triangle', 0, this.dull); for (const [a, l, v, f] of [[.05, .24, .07, 1900], [.22, .3, .05, 1200], [.42, .36, .065, 2500]]) this.hiss(t + a, l, v, f, 1.1, this.dull); this.tone(1900, t + .12, .5, .012, 'sine', .22, this.dull); }
  // the radio's own small speaker
  song(data, rate, from = 0) {
    const c = this.c, was = this.playing; if (!data) { const at = this.sung(); if (was) { was.g.gain.setTargetAtTime(0, c.currentTime, .02); was.s.stop(c.currentTime + .2); this.playing = null; } return at; }
    if (!this.record) { this.record = c.createBuffer(1, data.length, rate); this.record.copyToChannel(data, 0); } const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.record; s.loop = true; let n = s; for (const [type, f, q, db] of [['highpass', 170, .7], ['peaking', 1300, .8, 4], ['highshelf', 3000, .7, 4], ['lowpass', 5200, .6]]) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (db) b.gain.value = db; n.connect(b); n = b; }
    n.connect(g); g.connect(this.dull); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.62, c.currentTime + .25); s.start(0, from % this.record.duration); this.playing = { s, g, t: c.currentTime - from };
  }
  sung() { return this.playing ? this.c.currentTime - this.playing.t : 0; }
  play(n, k = 1) {
    if (!this.c || !this.on) return; const t = this.c.currentTime;
    if (n === 'throw') this.hiss(t, .22, .05, 700, .8); if (n === 'log') { this.hiss(t, .09, .4 * k, 420, .8); this.tone(130, t, .12, .3 * k, 'sine', .6); this.tone(210, t + .07, .08, .12 * k, 'sine', .7); this.hiss(t + .03, .9, .16 * k, 900, .5); } if (n === 'crack') { const f = 1400 + Math.random() * 2600; this.hiss(t, .012 + Math.random() * .03, (.12 + Math.random() * .4) * k, f, 1.2); if (Math.random() < .3) this.hiss(t + .02 + Math.random() * .05, .02, .25 * k, f * .7, 1.5); }
    if (n === 'skip') { this.hiss(t, .06, .30 * k, 2300, .9); this.tone(520 + Math.random() * 120, t + .012, .07, .10 * k, 'sine', 1.7); } if (n === 'plop') { this.hiss(t, .12, .22 * k, 1100, .8); this.tone(240, t + .02, .16, .22 * k, 'sine', 2.3); }
    if (n === 'click') this.tone(620, t, .05, .05, 'triangle'); if (n === 'door') { this.hiss(t, .12, .3, 500, .7); this.tone(95, t, .16, .32, 'sine', .6); } if (n === 'slide') { this.hiss(t, 1.1, .10, 420, 2); this.tone(80, t + 1.15, .2, .3, 'sine', .6); } if (n === 'roof') this.hiss(t, 1.8, .05, 900, .8); if (n === 'horn') this.horn(t);
  }
}
