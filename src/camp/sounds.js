// The sounds of a night, on top of the site's own live sound. Short, dry hits that leave room for each other, and a camp-percussion groove that builds with the crowd.
const { min, max, floor, random } = Math, r = (a, b) => a + random() * (b - a)
const BASS = [0, 0, 3, 5, 0, 7, 3, -2], PENTA = [0, 3, 5, 7, 10, 12, 15, 17], hz = n => 440 * 2 ** ((n - 69) / 12)
export class CampSound {
  constructor(s) { this.s = s; this.last = {}; this.heat = 0; this.scn = ''; this.beat = 0; this.next = 0 }
  get ok() { return this.s.c && this.s.on && this.s.c.state === 'running' }
  // for sounds that ring out across the valley: some of it straight, the rest off the hills
  get far() { const s = this.s, c = s.c; if (this.farC !== c) { this.farC = c; const g = this.farG = c.createGain(), d = c.createGain(), w = c.createGain(); d.gain.value = .55; w.gain.value = 3; g.connect(d); g.connect(w); d.connect(s.out); w.connect(s.rev) } return this.farG }
  // a cast iron pan: a few tones that don't line up, the high ones gone first, and the knock of the hit itself
  pan(f, t, v, len) { [[1, 1, 1], [1.52, .7, .8], [2.31, .5, .55], [3.18, .34, .36], [4.47, .2, .22]].forEach(([k, a, l]) => this.s.tone(f * k, t, len * l, v * a, 'sine', this.s.fx, .992)); this.s.hiss(t, .025, v * 1.1, 2600, .8) }
  gate(k, gap) { const t = this.s.c.currentTime; if (t - (this.last[k] ?? -9) < gap) return false; this.last[k] = t; return true }
  scene(k) { this.scn = k; if (k === 'dawn' && this.ok) { const t = this.s.c.currentTime; [0, 4, 7, 11, 14, 19].forEach((n, i) => this.s.tone(hz(62 + n), t + .15 + i * .13, 2.2, .07, 'triangle', this.far)); this.rooster(t + 1.2) } if (k === 'lost' && this.ok) { const t = this.s.c.currentTime; [0, -1, -2, -5].forEach((n, i) => this.s.tone(hz(55 + n), t + i * .34, i > 2 ? 1.1 : .3, .12, 'sawtooth', this.s.fx, i > 2 ? .9 : .97)) } }
  rooster(t) { const s = this.s;[[620, .1, 1.05], [820, .1, 1], [760, .09, 1.1], [980, .55, .62]].forEach(([f, l, k], i) => s.tone(f, t + [0, .14, .27, .4][i], l, .035, 'sawtooth', this.far, k)) }
  stop() { this.scn = ''; this.heat = 0; if (this.s.c) { this.s.set('fire', 0); this.s.set('wind', 0); this.s.set('water', 0); this.s.pad.gain.setTargetAtTime(0, this.s.c.currentTime, .4) } }
  play(k) {
    if (!this.ok) return; const s = this.s, t = s.c.currentTime
    if (k === 'lift') s.tone(420, t, .07, .07, 'triangle', s.fx, 1.3); else if (k === 'set') { s.tone(150, t, .1, .22, 'sine', s.fx, .6); s.hiss(t, .06, .1, 900) } else if (k === 'no') { s.tone(180, t, .1, .1, 'square', s.fx, .8); s.tone(140, t + .1, .14, .1, 'square', s.fx, .8) }
    else if (k === 'turn') { s.hiss(t, .3, .12, 420, 2); s.tone(80, t + .22, .14, .2, 'sine', s.fx, .6) } else if (k === 'match') { s.hiss(t, .16, .3, 3800, .8); s.hiss(t + .12, .9, .22, 700, .5) ; s.tone(70, t + .2, .7, .2, 'sine', s.fx, .5) } else if (k === 'card') { s.hiss(t, .07, .16, 2400, .8);[0, 7, 12].forEach((n, i) => s.tone(hz(69 + n), t + .04 + i * .06, .5, .06, 'triangle')) }
    else if (k === 'drive') { s.play('door'); for (let i = 0; i < 6; i++) s.tone(58 + i * 6, t + .25 + i * .07, .12, .12, 'sawtooth') } else s.play(k)
  }
  event(v, N) {
    if (!this.ok) return; const s = this.s, t = s.c.currentTime, T = (...a) => s.tone(...a), H = (...a) => s.hiss(...a)
    switch (v.e) {
      case 'windup': if (this.gate('wind', .3)) T(130, t, .55, .035, 'triangle', s.fx, 1.9); break
      case 'ready': this.pan(1560, t, .16, .22); break
      case 'swing': H(t, .12 + .05 * v.k, .06 + .07 * v.k, 1300 - 600 * v.k, 1.4); if (v.any) { this.pan(v.just ? 300 : 560 - 210 * v.k, t, .16 + .16 * v.k, .3 + .7 * v.k); T(120, t, .14, .25 + .3 * v.k, 'sine', s.fx, .4); if (v.just) { T(hz(84), t, .4, .06, 'triangle', this.far); H(t, .05, .3, 3200) } } break
      case 'hit': if (!v.el && this.gate('hit', .045)) { T(v.big ? 95 : 140, t, .1, v.big ? .3 : .16, 'sine', s.fx, .5); H(t, .04, v.big ? .16 : .07, 700, .9) } else if (v.el === 'wet' && this.gate('wet', .16)) H(t, .08, .035, 1900, 1.2); break
      case 'clang': if (this.gate('clang', .09)) { this.pan(1240, t, .07, .5) } break
      case 'scared': if (this.gate('yip', .06)) { const b = 1 / (.6 + v.c.r); T(900 * b, t, .09, .05, 'triangle', s.fx, 1.7); T(1300 * b, t + .08, .12, .04, 'triangle', s.fx, .6) } break
      case 'launch': if (this.gate('launch', .08)) T(300, t, .28, .07, 'triangle', s.fx, 2.6); break
      case 'land': if (this.gate('land', .07)) { T(90, t, .12, .2, 'sine', s.fx, .5); H(t, .06, .07, 500) } break
      case 'bowl': if (this.gate('bowl', .04)) { T(1500, t, .04, .07, 'square'); T(700, t, .08, .12, 'triangle', s.fx, .7) } break
      case 'chain': { const n = min(15, v.n - 2), f = hz(67 + PENTA[n % 5] + 12 * floor(n / 5)); T(f, t, .32, .085, 'triangle'); T(f * 4, t, .06, .03, 'sine'); if (v.n >= 5) T(f * 1.5, t + .01, .3, .035, 'triangle', this.far) } break
      case 'paid': if (v.n >= 5) [0, 4, 7, 12].forEach((n, i) => T(hz(74 + n), t + i * .045, .4, .05, 'triangle', this.far)); break
      case 'homer': T(380, t, .75, .07, 'triangle', this.far, 3); this.pan(980, t, .22, .4); break
      case 'parry': this.pan(210, t, .5, 1.1); H(t, .2, .4, 1800, .7); T(60, t, .5, .5, 'sine', s.fx, .4); break
      case 'bat': this.pan(720, t, .3, .3); T(900, t, .06, .2, 'square', s.fx, .5); break
      case 'tock': if (this.gate('tock', .08)) T(330, t, .06, .18, 'triangle', s.fx, .6); break
      case 'throw': H(t, .16, .1, 900, 1.6); break
      case 'wall': if (this.gate('wall', .08)) { const k = min(1, v.v / 18); if (v.van) { T(140, t, .3, .3 * k, 'square', s.fx, .8); this.pan(190, t, .14 * k, .5) } else { T(180, t, .12, .28 * k, 'triangle', s.fx, .5); H(t, .05, .2 * k, 500) } } break
      case 'light': if (this.gate('light', .1)) { H(t, .45, .24, 700, .5); T(90, t, .3, .16, 'sine', s.fx, 1.8) } break
      case 'puff': if (this.gate('puff', .07)) H(t, .22, .18, 620, .6); break
      case 'roll': H(t, .4, .14, 480, .6, 'lowpass'); T(110, t, .3, .14, 'sine', s.fx, 1.5); break
      case 'slick': H(t, .3, .16, 2600, .9); T(320, t, .25, .06, 'sawtooth', s.fx, 2); break
      case 'skip': if (this.gate('skip', .06)) { T(160, t, .06, .12, 'sine', s.fx, .6); H(t, .05, .05, 800) } break
      case 'fizz': H(t, .4, .2, 5200, 1); T(500, t, .3, .06, 'triangle', s.fx, 2.4); break
      case 'spill': for (let i = 0; i < 6; i++) T(r(1500, 3200), t + i * .035, .1, .035, 'triangle'); break
      case 'spark': H(t, .08, .2, 5000, 1.6); T(1500, t, .1, .06, 'sawtooth', s.fx, .3); break
      case 'smore': if (this.gate('boom', .09)) { T(130, t, .32, .28, 'sine', s.fx, .3); H(t, .3, .22, 900, .5);[0, 4, 7].forEach((n, i) => T(hz(74 + n), t + i * .03, .2, .035, 'triangle')) } break
      case 'boom': if (this.gate('boom', .09)) { T(105, t, .5, .5, 'sine', s.fx, .3); H(t, .55, .3, 420, .4, 'lowpass'); if (v.kind === 'tank') { T(62, t, 1.1, .55, 'sine', s.fx, .28); H(t, 1.3, .3, 240, .4, 'lowpass'); T(1480, t + .01, .7, .05, 'triangle', s.fx, .92) } } break
      case 'zap': if (this.gate('zap', .08)) { H(t, .1, .14, 4200, 1.8); T(1900, t, .09, .05, 'sawtooth', s.fx, .25) } break
      case 'shoot': if (this.gate('shoot' + v.k, .07)) { if (v.k === 'mallow') T(240, t, .09, .1, 'sine', s.fx, 2.2); else if (v.k === 'coffee') { T(150, t, .16, .2, 'sine', s.fx, 1.8); H(t, .1, .06, 700) } else if (v.k === 'ski') { H(t, .28, .16, 2400, .9); T(260, t, .1, .14, 'triangle', s.fx, .5) } else { H(t, .7, .14, 2600, .7); T(500, t, .6, .04, 'sawtooth', s.fx, 2.4) } } break
      case 'splat': if (this.gate('splat', .07)) H(t, .09, .2, 600, 1); break
      case 'coffee': H(t, .28, .2, 1100, .6); T(120, t, .12, .2, 'sine', s.fx, .6); break
      case 'bass': T(62, t, .42, .34, 'sine', s.fx, .55); T(124, t, .16, .07, 'square', s.fx, .5); break
      case 'snap': T(700, t, .05, .16, 'square', s.fx, .4); H(t, .07, .2, 1600, 1); break
      case 'dash': H(t, .18, .16, 900, 1.1); break
      case 'beans': T(95, t, .3, .16, 'sawtooth', s.fx, .75); break
      case 'horn': for (const f of N.p?.hornDmg ? [233, 277, 349, 415] : [392, 494]) T(f, t, .5, .085, 'sawtooth'); break
      case 'nope': if (this.gate('nope', .3)) { T(170, t, .08, .1, 'square'); T(130, t + .09, .12, .1, 'square') } break
      case 'dark': T(420, t, 1, .12, 'sawtooth', s.fx, .12); break
      case 'bright': T(120, t, .5, .1, 'sawtooth', s.fx, 3.5); break
      case 'down': T(180, t, .4, .3, 'triangle', s.fx, .3); H(t, .2, .3, 380, .7);[0, 1, 2].forEach(i => T(1700 + i * 300, t + .3 + i * .13, .1, .03, 'sine', this.far, 1.2)); break
      case 'topple': H(t, .12, .3, 700, .8); T(260, t, .1, .15, 'square', s.fx, .5); T(180, t + .12, .1, .12, 'square', s.fx, .5); break
      case 'unplug': T(600, t, .05, .1, 'square'); T(300, t + .06, .3, .09, 'sawtooth', s.fx, .3); break
      case 'fixed': case 'plug': T(520, t, .08, .1, 'triangle'); T(780, t + .08, .16, .1, 'triangle'); break
      case 'upgrade': H(t, .05, .2, 2200);[0, 4, 7, 12, 16].forEach((n, i) => T(hz(67 + n), t + i * .055, .5, .07, 'triangle')); T(110, t, .2, .25, 'sine', s.fx, .6); break
      case 'open': if (this.gate('open', .2)) { H(t, .12, .16, 500, 1.2); T(260, t, .16, .06, 'triangle', s.fx, 1.6) } break
      case 'steal': if (this.gate('steal', .15)) { T(740, t, .1, .12, 'square', s.fx, .8); T(560, t + .11, .1, .12, 'square', s.fx, .8); T(400, t + .22, .22, .12, 'square', s.fx, .7) } break
      case 'escaped': T(330, t, .5, .16, 'triangle', this.far, .5); T(311, t + .04, .5, .1, 'triangle', this.far, .5); break
      case 'pickup': [0, 5, 9].forEach((n, i) => T(hz(76 + n), t + i * .05, .2, .08, 'triangle')); break
      case 'ate': for (let i = 0; i < 4; i++) H(t + i * .13, .06, .3, 900 + i % 2 * 500, 1.4); break
      case 'back': T(hz(81), t, .16, .07, 'triangle'); break
      case 'cap': if (this.gate('cap', .035)) { this.caps = t - (this.capT || 0) < .5 ? min(12, (this.caps || 0) + 1) : 0; this.capT = t; T(1300 * 2 ** (this.caps / 12), t, .13, .035, 'triangle'); T(2600 * 2 ** (this.caps / 12), t + .02, .1, .02) } break
      case 'tooth': T(2100, t, .05, .15, 'square'); break
      case 'duped': [0, -3, -6].forEach((n, i) => T(hz(72 + n), t + i * .1, .14, .06, 'square')); break
      case 'honk': case 'call': if (this.gate('honk', .16)) { const f = r(330, 400); T(f, t, .2, .16, 'sawtooth', s.fx, .8); T(f * 1.5, t, .16, .06, 'square', s.fx, .78) } break
      case 'aim': case 'tell': if (this.gate('aim', .2)) T(260, t, .4, .07, 'sawtooth', s.fx, 1.7); break
      case 'charge': H(t, .5, .2, 300, .6, 'lowpass'); for (let i = 0; i < 5; i++) T(70, t + i * .09, .07, .3, 'sine', s.fx, .6); break
      case 'slam': T(68, t, .55, .65, 'sine', s.fx, .35); H(t, .4, .4, 260, .5, 'lowpass'); break
      case 'rock': if (this.gate('rock', .25)) { T(210, t, .25, .06, 'sawtooth', s.fx, .8); T(75, t, .15, .3, 'sine', s.fx, .6) } break
      case 'roar': T(110, t, 1.1, .3, 'sawtooth', s.fx, .55); T(83, t, 1.2, .3, 'square', s.fx, .6); H(t, 1, .4, 340, .6, 'lowpass'); break
      case 'swat': H(t, .2, .3, 600, .9); T(120, t, .2, .3, 'sine', s.fx, .5); break
      case 'nap': for (let i = 0; i < 2; i++) { T(90, t + i * .9, .6, .12, 'sawtooth', this.far, 1.3) } break
      case 'bark': if (this.gate('bark', .12)) { T(420, t, .08, .16, 'sawtooth', s.fx, .6); H(t, .06, .14, 900) } break
      case 'stink': H(t, .5, .1, 380, .7); break
      case 'popcorn': for (let i = 0; i < 4; i++) T(r(700, 1300), t + i * .03, .04, .06, 'square'); break
      case 'boss': T(55, t, 1.6, .5, 'sawtooth', s.fx, .8); T(58, t, 1.6, .4, 'sawtooth', s.fx, .8);[0, .5, 1].forEach(d => { T(60, t + d, .4, .55, 'sine', s.fx, .5) }); break
      case 'bossdown': [0, 4, 7, 12, 16, 19].forEach((n, i) => T(hz(57 + n), t + i * .08, 1.4, .1, 'triangle', this.far)); T(60, t, 1, .6, 'sine', s.fx, .3); H(t, 1, .4, 500, .4, 'lowpass'); break
      case 'wave': T(hz(50), t, 1.2, .16, 'sawtooth', this.far, .98); T(hz(57), t + .02, 1.2, .1, 'sawtooth', this.far, .98); break
      case 'freeze': if (this.gate('freeze', .1)) [0, 7, 12].forEach((n, i) => T(hz(86 + n), t + i * .03, .3, .035, 'sine', this.far)); break
      case 'shatter': if (this.gate('shatter', .07)) { H(t, .22, .26, 5200, 1.2); for (let i = 0; i < 6; i++) T(r(1800, 4200), t + i * .022, .12, .035, 'triangle', this.far, .8) } break
      case 'boing': if (this.gate('boing', .1)) T(150, t, .3, .2, 'sine', s.fx, 2.4); break
      case 'twang': if (this.gate('twang', .08)) { T(196, t, .6, .12, 'sawtooth', s.fx, .97); T(98, t, .5, .16, 'triangle', s.fx, .97) } break
      case 'thud': if (this.gate('thud', .1)) { T(84, t, .26, .34, 'sine', s.fx, .5); H(t, .14, .2, 420, .8) } break
      case 'leap': H(t, .22, .14, 700, .9); T(170, t, .3, .16, 'sine', s.fx, 2.2); break
      case 'stuck': T(190, t, .12, .12, 'square', s.fx, .9); break
      case 'bonk': T(420, t, .09, .2, 'square', s.fx, .6); break
      case 'scrap': [0, 5].forEach((n, i) => T(hz(74 + n), t + i * .06, .14, .07, 'triangle')); break
      case 'patrol': [0, .22].forEach(d => T(700, t + d, .16, .07, 'square', s.fx, 1.25)); break
      case 'caught': [0, 1, 2].forEach(i => T(300 - i * 50, t + i * .12, .12, .12, 'square', s.fx, .9)); break
      case 'cake': [0, 2, 4, 5, 7, 9, 11, 12].forEach((n, i) => T(hz(72 + n), t + i * .05, .3, .07, 'square')); break
    }
  }
  // one frame. The groove is scheduled a little ahead so it never stutters
  update(dt, g) {
    const s = this.s; if (!s.c || !s.on) return; const N = g.N, t = s.c.currentTime, night = g.stage === 'night', live = N ? N.critters.reduce((a, c) => a + (N.live(c) ? c.boss ? 9 : 1 : 0), 0) : 0, boss = N && N.critters.some(c => c.boss && N.live(c))
    this.heat += ((night && !g.paused ? min(1, .22 + live / 20) : 0) - this.heat) * (1 - Math.exp(-dt * (night ? .9 : 2.5)))
    s.update(dt, { water: g.S.id === 'camp1' ? .5 : 0, fire: g.flame, day: g.h > 29.8 || g.h < 19.2 ? 1 : 0, morning: g.h > 29.8, music: night ? .12 : .5 })
    if (this.heat < .03 || !night) { this.next = 0; return }
    const S16 = 60 / (boss ? 124 : 108) / 4; if (!this.next || this.next < t - .5) { this.next = t + .05; this.beat = 0 }
    while (this.next < t + .16) { this.hit(this.beat, this.next + (this.beat % 2 ? S16 * .16 : 0), S16, boss); this.beat++; this.next += S16 }
  }
  hit(i, t, d, boss) {
    const s = this.s, h = this.heat, k = i % 16, bar = floor(i / 16), v = .5 + .5 * h
    if (k === 0 || k === 10 || (h > .55 && k === 6) || (boss && k === 4)) { s.tone(92, t, .2, .30 * v, 'sine', s.fx, .42); s.tone(240, t, .045, .10 * v, 'triangle', s.fx, .6) }                 // stump
    if ((k === 4 || k === 12) && h > .2) { s.hiss(t, .09, .09 * v, 1500, .9); s.tone(230, t, .06, .07 * v, 'triangle', s.fx, .7) }         // lid
    if (h > .3 && (k % 2 === 0 || h > .7)) s.hiss(t, .03, (k % 4 === 2 ? .035 : .018) * v, 6500, 1.2)                                   // shaker
    if (h > .4 && [3, 6, 11, 14].includes(k) && (bar + k) % 3) s.tone(k % 2 ? 1040 : 820, t, .04, .035 * v, 'triangle')                   // sticks
    const root = 38 + [0, 0, 3, -2][floor(bar / 2) % 4] + (boss ? 1 : 0); if (k % 4 === 0 || (k === 6 && h > .5) || (k === 14 && h > .35)) s.tone(hz(root + BASS[(k / 2 | 0) % 8] * (h > .3 ? 1 : 0)), t, d * 2.6, .15 * v, 'triangle')   // bass
    if (h > .5 && bar % 2 && [2, 5, 8, 11].includes(k)) s.tone(hz(root + 24 + PENTA[(i * 5 + bar * 3) % 8]), t, .28, .03 * v, 'square', this.far, .995)
  }
}
