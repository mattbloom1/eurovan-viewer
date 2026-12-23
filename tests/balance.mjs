// node tests/balance.mjs [trips] [kit] : plays whole trips without pictures and says how far each kind of player gets.
import { Run, place, NIGHTS, blank, STICKERS } from '../src/camp/run.js'
import { Bot, pickCard } from '../src/camp/bot.js'
import { KITS } from '../src/camp/data.js'
import { rand, TUNE } from '../src/camp/sim.js'
const trips = +process.argv[2] || 60, only = Object.keys(KITS).find(k => process.argv.includes(k)), DT = 1 / 30
for (const a of process.argv) { const m = a.match(/^(b0|b1|b2|h1|h2|run|open|nerve|bear)=(.+)/); if (m) TUNE[m[1]] = +m[2]; const l = a.match(/^load=(.+)/); if (l) TUNE.load = l[1].split(',').map(Number) }
const all = blank(); all.got = STICKERS.map(s => s.id); const full = !process.argv.includes('new')
const med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0
const who = [['stands still', 0], ['first timer', .3], ['getting it', .6], ['good', 1]], pickOne = process.argv.find(a => a.startsWith('k='))
for (const [name, k] of pickOne ? [who[+pickOne.slice(2)]] : who) {
  let bags = 0; const at = Array(NIGHTS + 2).fill(0), len = [], left = Array.from({ length: 9 }, () => []), pow = Array.from({ length: 9 }, () => []), dealt = {}, sm = [], bossT = {}, caps = Array.from({ length: 9 }, () => []), tr = Array.from({ length: 9 }, () => []); let won = 0, stuck = 0
  for (let s = 1; s <= trips; s++) {
    const run = new Run(only || 'weekend', { seed: s, save: full ? all : blank() }), r = rand(s + 5); let total = 0
    while (run.stage !== 'lost' && run.stage !== 'won') {
      run.go(Math.floor(r() * run.stops.length)); const N = place(run.make({ solids: [[-7, 5, .4], [6, 8, .4], [8, -3, .4]] })), b = new Bot(N, k, +(process.argv.find(a => a.startsWith('bags=')) || '').slice(5)); let bt = 0
      while (!N.over && N.t < 420) { N.step(DT, b.input(DT)); N.events.length = 0; if (N.critters.some(c => c.boss && N.live(c))) bt += DT }
      if (!N.over) { stuck++; N.over = 'lost'; if (process.argv.includes('why')) console.log('stuck', run.night, N.critters.map(c => c.id + ':' + c.st + ':' + c.x.toFixed(1) + ',' + c.z.toFixed(1) + (c.air ? 'air' : '') + ' ' + JSON.stringify({ v: [c.vx, c.vz], w: N.way(N.toFood, c.x, c.z), lost: c.lost, stun: c.stun, t: c.t, trail: c.trail, sp: c.speed, ch: c.chill, ice: c.ice, slow: c.slowT, food: N.food, home: c.home }))) }
      total += N.t; len.push(N.t); left[run.night].push(N.food); pow[run.night].push(N.power / N.full * 100); if (run.stop.boss && bt) (bossT[run.stop.boss] ??= []).push(bt); sm.push(N.stats.smores); caps[run.night].push(N.caps); tr[run.night].push(N.stats)
      bags += N.stats.bags; run.finish(N); let g = 0; while (run.stage === 'cards' && g++ < 9) { const i = pickCard(run, r); if (!run.take(i) || (run.cards?.[0]?.price && g > 2)) { run.bonus = run.bonus || false; if (run.stage === 'cards') run.next() } }
    }
    at[run.stage === 'won' ? NIGHTS + 1 : run.night]++; if (run.stage === 'won') won++; for (const q in run.tally.dealt) dealt[q] = (dealt[q] || 0) + run.tally.dealt[q]
  }
  const tot = Object.values(dealt).reduce((a, b) => a + b, 0)
  console.log(`\n${name}: won ${(won / trips * 100).toFixed(0)}%  ends on night ${at.slice(1).map((n, i) => (i === NIGHTS ? 'won' : i + 1) + ':' + n).join(' ')}  night ${med(len).toFixed(0)} s${stuck ? '  STUCK ' + stuck : ''}`)
  console.log('  food left', left.slice(1, 8).map(med).join(' '), ' battery %', pow.slice(1, 8).map(a => med(a).toFixed(0)).join(' '), ' smores', med(sm), ' boss s', Object.entries(bossT).map(([b, a]) => b + ' ' + med(a).toFixed(0)).join(', '))
  console.log('  came/grabbed/lost', tr.slice(1, 8).map(a => med(a.map(s => s.came)) + '/' + med(a.map(s => s.grabs)) + '/' + med(a.map(s => s.stolen))).join('  '), ' caps', caps.slice(1, 8).map(med).join(' '), ' bags', bags)
  console.log('  effort', Object.entries(dealt).sort((a, b) => b[1] - a[1]).map(([q, v]) => q + ' ' + (v / tot * 100).toFixed(0)).join(' '))
}
