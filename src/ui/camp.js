// Everything on screen during a trip. At night: the few numbers that matter. Between nights: printed forms and a guidebook page.
import { $, el, press } from './dom.js'
import { GEAR, CRITTERS, BOSSES, SNACKS, TUNES, KITS, SITES, TWISTS, REWARDS, PAIRS } from '../camp/data.js'
import { STICKERS, NIGHTS, open as unlocked } from '../camp/run.js'
import { Art, ICON, snack, tune, bag } from '../camp/art.js'
import { SPOTS } from '../camp/site.js'
import { COOLER } from '../camp/sim.js'
import { Clay } from '../camp/view.js'
import { topo } from '../camp/map.js'

const html = (tag, cls, s) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = s; return e }
const pct = (a, b) => Math.round((b / a - 1) * 100), touchy = () => matchMedia('(pointer: coarse)').matches, low = s => s === GEAR.dog.name ? s : s[0].toLowerCase() + s.slice(1)
// what a night is worth, in climbing grades
const WORK = { pan: 'Pan', bowl: 'Bowling', smore: 'S’mores', burn: 'Fire', cloud: 'Stink clouds', fall: 'Bad landings', dash: 'Dashing', trampled: 'Stampedes', van: 'The van', horn: 'Horn', beans: 'Beans', pop: 'Popcorn', chili: 'Chili' }
const GRADE = ['', '5.5', '5.6', '5.8', '5.9', '5.10b', '5.10d', '5.12a']
const btn = (cls, label, click) => el('button', { className: cls, on: { click } }, label)
const title = (a, b, side) => el('header', {}, el('div', {}, el('h2', {}, a), b && el('p', {}, b)), side)

// what the next level of a piece of gear changes, in a few words
export const gain = (id, lv) => {
  const g = GEAR[id], i = lv - 1, j = lv - 2, o = []
  if (g.dmg[i] > g.dmg[j]) o.push(`${pct(g.dmg[j], g.dmg[i])}% harder`)
  if (g.cd[i] < g.cd[j]) o.push('faster')
  if (g.chain) o.push(`hits ${g.chain[i]}`)
  if (g.hold) o.push(`fools ${g.hold[i]}`)
  if (g.store) o.push(`${Math.round(g.store[i] - g.store[j])} more charge`, `${Math.round(g.boost[i] * 100)}% boost`)
  if (g.splash) o.push('bigger splash')
  if (g.push) o.push('pushes further')
  if (!g.splash && !g.chain && !g.store && g.range[i] > g.range[j]) o.push('longer reach')
  const s = o.slice(0, 3).join(', '); return s[0].toUpperCase() + s.slice(1) + '.'
}

// what a new card would do with something already packed. Good news first
const partner = (c, run) => {
  const own = id => id !== c.id && (run.gear.some(g => g.id === id) || run.special.includes(id) || run.tunes.includes(id))
  for (const [a, b, say, bad] of PAIRS) { const q = a.includes(c.id) ? b.find(own) : b.includes(c.id) ? a.find(own) : null; if (q) return { id: q, say, bad } }
}
// said once, when the player is standing in front of the reason for it
const COACH = {
  upgrade: ['upgrade', 'You can afford an upgrade', () => touchy() ? 'The yellow button is for whatever gear is closest to you.' : 'R upgrades whatever gear is closest, or click its yellow tag.', 5],
  dash: ['dash', 'That one has a snack', () => `${touchy() ? 'Dash' : 'Space'} to catch it. Small ones get knocked flat.`, 3.6],
  horn: ['horn', 'They are all over the cooler', () => `${touchy() ? 'The horn' : 'E for the horn. It'} shoves them back and they drop what they took.`, 4],
  beams: ['beams', 'Right in front of the van', () => `${touchy() ? 'High beams' : 'F for high beams. They'} stop everything in front of the van.`, 4],
  rustle: ['bag', 'Quiet out there', () => `${touchy() ? 'Rustle the chip bag' : 'C to rustle the chip bag'} and the next bunch comes now. The sooner you do it, the more caps.`, 5.5],
}
// the first time two things work together, it gets a name
const FIRSTS = { smore: ['S’more', 'Sticky plus fire. It bursts and burns the ones next to it.'], wet: ['Wet and wired', 'Zaps hit wet ones twice as hard and jump further.'], freeze: ['Frozen solid', 'Hit it hard and it shatters.'], stink: ['Up it goes', 'Fire sets off a stink cloud.'], bowl: ['Strike', 'Knock one into the others and they all get hurt.'] }

export class CampUI {
  constructor(app) {
    this.app = app; this.root = $('#camp'); this.menu = $('#menu'); this.pops = []; this.tags = new Map(); this.queue = []; this.tipT = 0; this.t = 0
    const m = this.menu; m.addEventListener('cancel', e => { e.preventDefault(); this.esc?.() }); m.addEventListener('click', e => { if (e.target === m) this.esc?.() }); this.build()
    const c = app.canvas, on = (n, f) => c.addEventListener(n, e => { if (app.mode === 'play') f(e) })
    on('pointerdown', e => { try { c.setPointerCapture(e.pointerId) } catch { /* gone already */ } this.g.down(e) }); on('pointermove', e => this.g.move(e)); on('pointerup', e => this.g.up(e)); on('pointercancel', e => this.g.up(e)); on('contextmenu', e => e.preventDefault())
  }
  get g() { return this.app.game }
  art() { return this._art ??= new Art(this.app.E, this.g.camp?.clay || (this.clay ??= new Clay(1.25))) }
  img(id, cls = '') { const i = el('img', { alt: '', className: cls, width: 144, height: 144 }); this.art().shot(id).then(u => { i.src = u; i.classList.add('in') }); return i }
  pic(c) { return c.kind === 'gear' ? this.img(c.id) : html('span', 'sn', c.kind === 'snack' ? snack(c.id) : c.kind === 'tune' ? tune(c.id) : bag()) }

  // ---- the night screen
  build() {
    const act = (k, name, key) => { const b = html('button', 'act', `${ICON[k]}<kbd>${key}</kbd><span>${name}</span><i></i>`); b.dataset.k = k; b.setAttribute('aria-label', name); b.addEventListener('pointerdown', e => { e.preventDefault(); this.g.tap(k) }); return b }
    this.stash = html('div', 'stash', `<p class="food">${ICON.cooler}<b>0</b></p><p class="caps">${ICON.cap}<b>0</b></p><div class="fancy"></div>`)
    this.clock = html('div', 'clock', '<p><b></b><span></span></p><div><i></i></div>')
    this.foe = html('div', 'foe', '<p></p><div><i></i></div>'); this.foe.hidden = true
    this.acts = { dash: act('dash', 'Dash', 'Space'), horn: act('horn', 'Horn', 'E'), beams: act('beams', 'High beams', 'F') }
    this.bag = html('button', 'bag', `${bag()}<span>Rustle the bag</span><b>${ICON.cap}<em></em></b><kbd>C</kbd>`); this.bag.addEventListener('pointerdown', e => { e.preventDefault(); this.g.tap('rustle') })
    this.buy = html('button', 'act buy', '<i></i><kbd>R</kbd><div></div><b></b>'); this.buy.dataset.k = 'buy'; this.buy.addEventListener('pointerdown', e => { e.preventDefault(); this.g.best() })
    this.cell = html('div', 'cell', `<div>${'<i></i>'.repeat(10)}</div><span></span>`)
    const pad = el('div', { className: 'acts' }, this.cell, this.bag, this.buy, this.acts.beams, this.acts.horn, this.acts.dash)
    this.halt = html('button', 'halt', ICON.pause); this.halt.setAttribute('aria-label', 'Pause'); this.halt.addEventListener('click', () => this.pause())
    this.nub = html('div', 'nub', '<i></i>'); this.tip = html('div', 'tip', ''); this.tip.setAttribute('role', 'status')
    for (const f of ["700 20px 'National Park'", '400 16px Archivo']) document.fonts.load(f).catch(() => {}) // so the first sheet opens in its own type
    this.layer = el('div', { className: 'layer' }); this.edges = Array.from({ length: 6 }, () => { const e = html('div', 'edge', '<svg viewBox="0 0 24 24"><path d="M4 3l16 9-16 9z"/></svg>'); this.layer.append(e); return e })
    this.signs = Array.from({ length: 4 }, () => { const e = html('div', 'sign', ''); this.layer.append(e); return { e, x: 0, y: 0, key: '' } })
    this.way = html('div', 'edge way', `${ICON.cooler}<svg class="to" viewBox="0 0 24 24"><path d="M6 5l12 7-12 7z"/></svg>`); this.layer.append(this.way)
    this.set = html('div', 'pitch', ''); this.big = html('div', 'title', '<h2></h2><p></p>')
    this.root.append(this.layer, this.nub, el('div', { className: 'hud' }, this.stash, this.clock, this.foe, pad), this.halt, this.tip, this.set, this.big)
  }
  blocked() { return this.menu.open }
  clear() {
    this.close(); this.root.className = ''; this.pops.forEach(p => p.e.remove()); this.pops = []; for (const b of this.tags.values()) b.remove(); this.tags.clear()
    this.queue = []; this.tip.classList.remove('on'); this.big.classList.remove('on'); this.foe.hidden = true; clearTimeout(this._t); this.signs.forEach(s => s.e.classList.remove('on')); this.near = null; this.coach_ = 0
  }
  open(cls, esc, ...kids) { const m = this.menu; m.className = 'form ' + cls; m.replaceChildren(...kids.filter(Boolean)); this.esc = esc; if (!m.open) m.showModal(); m.scrollTop = 0; m.focus?.(); this.root.classList.add('under'); const E = this.app.E; E.still = innerWidth <= 760; E.due = 1 }
  close() { if (this.menu.open) this.menu.close(); this.menu.className = ''; this.esc = null; this.root.classList.remove('under'); this.app.E.still = false }
  say(a, b, t = 2600) { $('h2', this.big).textContent = a; $('p', this.big).textContent = b || ''; this.big.classList.add('on'); clearTimeout(this._t); this._t = setTimeout(() => this.big.classList.remove('on'), t) }

  // ---- before a trip
  start() {
    const g = this.g, s = g.save, U = unlocked(s), kept = g.kept, lock = Object.fromEntries(STICKERS.filter(q => q.kit).map(q => [q.kit, q.goal])), home = () => { this.close(); this.app.home() }
    this.kit = U.kits.has(s.kit) ? s.kit : 'weekend'; this.hard = Math.min(s.hard, s.lvl ?? s.hard)
    const go = async o => { this.close(); s.kit = this.kit; s.lvl = this.hard; g.store(); await this.app.drive(o) }
    const kits = el('div', { className: 'kits', role: 'radiogroup', 'aria-label': 'What to pack' }), draw = () => [...kits.children].forEach(b => b.setAttribute('aria-checked', b.dataset.k === this.kit))
    for (const [k, K] of Object.entries(KITS)) {
      const on = U.kits.has(k), b = el('button', { className: 'kit', role: 'radio', disabled: !on, on: { click: () => { this.kit = k; draw(); this.app.sound.play('click') } } }, el('h3', {}, html('i', 'box', ICON.x), K.name), el('p', {}, on ? K.say : lock[k]), el('div', { className: 'pics' }, ...K.gear.map(id => this.img(id)), ...K.snacks.map(id => html('span', 'sn', snack(id)))))
      b.dataset.k = k; kits.append(b)
    } draw()
    const cell = (a, b) => el('p', {}, el('span', {}, a), el('b', {}, b))
    const rough = s.hard > 0 && el('div', { className: 'rough', role: 'radiogroup', 'aria-label': 'How hard' }, el('span', {}, 'How hard'), ...Array.from({ length: s.hard + 1 }, (_, i) => { const b = el('button', { role: 'radio', on: { click: () => { this.hard = i; [...b.parentNode.querySelectorAll('button')].forEach((q, j) => q.setAttribute('aria-checked', j === i)) } } }, html('i', 'box', ICON.x), i ? `+${i}` : 'Normal'); b.setAttribute('aria-checked', i === this.hard); return b }))
    this.open('trip', home, title('Last Campsite', 'Seven nights in the van. After dark things come for the cooler. When it is empty, the trip is over.'),
      el('div', { className: 'fields' }, cell('Vehicle', '2003 EuroVan'), cell('Nights', String(NIGHTS)), cell('Trips so far', String(s.trips)), cell('Best', s.best > NIGHTS ? 'All seven' : s.best ? `Night ${s.best}` : 'None yet')),
      el('section', {}, el('h4', {}, 'Pack one'), kits, rough),
      el('div', { className: 'row' }, kept && btn('do', `Back to night ${kept.night}`, () => go({ resume: true })), btn(kept ? 'or' : 'do', kept ? 'New trip' : 'Start', () => go({ kit: this.kit, hard: this.hard })), btn('or', 'Not now', home)),
      el('section', {}, el('h4', {}, 'Stickers'), el('div', { className: 'stickers' }, ...STICKERS.map(q => this.sticker(q, s.got.includes(q.id))))))
  }
  sticker(q, on, words) { return html('div', `stick k-${q.id}${on ? ' on' : ''}`, on ? `<b>${q.name}</b>${words ? `<span>${words}</span>` : ''}` : `<span>${q.goal}</span>`) }

  // ---- a new place
  arrive(run, N) {
    this.close(); this.root.className = 'show setup'; const s = run.stop, S = SITES[s.site], T = TWISTS[s.twist]; this.run = run; this.fancy = ''; this.food = this.caps = -1; this.time = ''; this.foe.hidden = true
    this.say(S.name, `Night ${run.night} of ${NIGHTS}`, 2500); $('b', this.clock).textContent = `Night ${run.night}`
    $('div', this.clock).replaceChildren(el('i'), ...N.plan.filter(p => p.wave > 0).map(p => { const u = el('u'); u.style.left = (p.t / (N.length + 6) * 100).toFixed(1) + '%'; return u }))
    const who = [...new Set(N.plan.filter(p => p.id).map(p => p.id))].slice(0, 5), names = who.map((id, i) => (i ? low : String)(CRITTERS[id].many)).join(', ')
    this.set.replaceChildren(
      el('div', { className: 'who' }, el('div', { className: 'faces' }, ...who.map(id => this.img(id))), el('p', {}, el('b', {}, names + '.'), s.boss ? ' And something bigger.' : '', T ? ` ${T.name}. ${T.say}` : '')),
      this.info = el('p', { className: 'info' }, this.how()),
      el('div', { className: 'row' }, btn('or', 'Turn the van', () => this.g.turn()), btn('do', 'Light the fire', () => this.g.light())))
  }
  how() { return 'Drag your gear around. The tracks are where they walk in, and the signs say who.' }
  gear(g, n) { if (!this.info) return; const G = g && GEAR[g.id], m = this.g.N?.trails.length; this.info.replaceChildren(...(G ? [el('b', {}, G.name), g.lv > 1 ? `, level ${g.lv}. ` : '. ', G.say, G.e ? ' Uses battery.' : '', n >= 0 ? el('em', {}, ` Reaches ${n === m && m > 1 ? 'every trail' : `${n} of ${m} trail${m > 1 ? 's' : ''}`} from here.`) : ''] : [this.how()])) }
  night(run) {
    this.root.className = 'show night'; this.info = null; const t = this.g.save.taught; if (t.move) return; t.move = 1; this.g.store()
    this.queue.push({ a: touchy() ? 'Drag anywhere to run' : 'WASD to run, or hold the mouse', b: 'Your pan swings on its own. Stay between them and the cooler.', t: 5 })
  }
  meet(id, boss) { const C = (boss ? BOSSES : CRITTERS)[id]; if (boss) { this.say(C.name, C.line, 3000); this.queue = [] } this.queue.push({ pic: id, a: C.name, b: C.tip, t: boss ? 6.5 : 4.6 }) }
  event(v, N, quiet) {
    if (quiet) return; const T = this.g.save.taught, done = { dash: 'dash', horn: 'horn', beams: 'beams', upgrade: 'upgrade', rustle: 'rustle' }[v.e], first = v.e === 'zap' ? v.wet && 'wet' : v.e === 'boom' ? v.kind === 'stink' && 'stink' : FIRSTS[v.e] && v.e
    if (done && !T['d_' + done]) { T['d_' + done] = 1; this.g.store() }
    if (first && !T['c_' + first] && this.queue.length < 2) { T['c_' + first] = 1; this.g.store(); this.queue.push({ a: FIRSTS[first][0], b: FIRSTS[first][1], t: 3.6 }) }
    if (v.e === 'dark') this.queue.push({ a: 'Battery is dead', b: 'Nothing with a plug works until it charges.', t: 4 })
    if (v.e === 'nope') { this.cell.classList.remove('no'); void this.cell.offsetWidth; this.cell.classList.add('no') }
    if (v.e === 'ate' && !this.fed) { this.fed = 1; this.queue.push({ a: 'Biscuit ate that one', b: 'Every third one goes in the dog. Get there first.', t: 3.4 }) }
    if (v.e === 'cake') this.say('Down to the cake', 'That was the last of the food.', 2600)
    if (v.e === 'escaped' && v.k !== 'plain' && SNACKS[v.k]) this.queue.unshift({ sn: v.k, a: `They got the ${SNACKS[v.k].name.toLowerCase()}`, b: 'What it did for you is gone too.', t: 3.4 })
  }
  over(N, lost) { this.tip.classList.remove('on'); this.queue = []; this.root.classList.add('done'); if (lost) this.say('Cooler is empty', '', 9000); else this.say('Morning', `${N.food} snack${N.food === 1 ? '' : 's'} left`, 3200) }

  // ---- between nights
  card(c, run) {
    const D = c.kind === 'gear' ? GEAR[c.id] : c.kind === 'snack' ? SNACKS[c.id] : c.kind === 'tune' ? TUNES[c.id] : { name: `${c.n} snacks`, say: 'Plain food for the cooler.' }, poor = c.price && c.price > run.caps
    const mate = !c.up && !c.gone && c.kind !== 'food' && partner(c, run), side = c.gone ? 'Yours' : c.price ? html('span', '', `${ICON.cap}${c.price}`) : c.up ? `Level ${c.up}` : c.kind === 'gear' ? D.tag : ''
    return el('button', { className: `pick ${c.kind}`, disabled: !!(c.gone || poor), on: { click: () => this.g.take(run.cards.indexOf(c)) } }, el('div', { className: 'pic' }, this.pic(c)), el('div', { className: 'txt' }, el('h3', {}, D.name), el('p', {}, c.up ? gain(c.id, c.up) : D.say, c.kind === 'gear' && !c.up && D.e ? ' Uses battery.' : ''), mate && el('p', { className: 'mate' + (mate.bad ? ' bad' : '') }, GEAR[mate.id] ? this.img(mate.id) : html('span', 'sn', SNACKS[mate.id] ? snack(mate.id) : tune(mate.id)), el('span', {}, el('b', {}, `With your ${low((GEAR[mate.id] || SNACKS[mate.id] || TUNES[mate.id]).name)}. `), mate.say))), side && el('p', { className: 'side' }, c.price && c.up && !c.gone ? el('em', {}, `Level ${c.up}`) : null, side))
  }
  dawn(run) {
    this.root.className = 'show paper'; this.big.classList.remove('on'); this.run = run; const kind = run.bossCards ? 'left' : run.stop.reward, R = REWARDS[kind], shop = kind === 'shop', n = run.picks
    this.open('dawn ' + kind, null, title(R.name, shop || n < 2 ? R.say : R.say.replace('one thing', 'two things').replace('one job', 'two jobs'), this.purse(run)), run.last && !run.bossCards && this.recap(run.last),
      el('div', { className: `picks n${run.cards.length}` }, ...run.cards.map(c => this.card(c, run))),
      el('footer', {}, this.packed(run), btn(shop ? 'do' : 'or', shop ? 'Leave' : 'Take nothing', () => this.g.skip())))
  }
  // last night in two boxes: what went missing and who has it, and what did the work
  recap(L) {
    const by = {}, gone = L.lost.filter(q => SNACKS[q[0]]).map(q => SNACKS[q[0]].name.toLowerCase()); for (const [, id] of L.lost) by[id] = (by[id] || 0) + 1
    const all = Object.values(L.dealt).reduce((a, b) => a + b, 0) || 1, top = Object.entries(L.dealt).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(q => q[1] / all > .04)
    const thief = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => el('i', {}, this.img(id), String(n)))
    return el('div', { className: 'recap' },
      el('div', {}, el('span', {}, 'Stolen last night'), thief.length ? el('p', {}, ...thief, gone.length > 0 && el('small', {}, `They got the ${gone.join(' and the ')}.`)) : el('p', {}, L.clean ? html('b', '', `Nothing. ${ICON.cap}${L.clean} extra`) : el('b', {}, 'Nothing'))),
      el('div', {}, el('span', {}, 'Did the most'), el('p', {}, el('b', {}, top.map(([k, v], i) => `${(i ? low : String)(WORK[k] || GEAR[k]?.name || k)} ${Math.round(v / all * 100)}%`).join(', ')))))
  }
  purse(run) { return html('div', 'purse', `<span>${ICON.cooler}<b>${run.plain + run.special.length}</b></span><span>${ICON.cap}<b>${Math.floor(run.caps)}</b></span>`) }
  packed(run) {
    const one = (p, t, lv) => { const s = el('span', { title: t }, p, lv > 1 ? el('i', {}, String(lv)) : null); return s }
    return el('div', { className: 'packed' }, ...run.gear.map(g => one(this.img(g.id), `${GEAR[g.id].name}, level ${g.lv}`, g.lv)), ...run.special.map(k => one(html('span', 'sn', snack(k)), `${SNACKS[k].name}. ${SNACKS[k].say}`)), ...run.tunes.map(k => one(html('span', 'sn', tune(k)), `${TUNES[k].name}. ${TUNES[k].say}`)))
  }
  map(run) {
    this.root.className = 'show paper'; this.big.classList.remove('on'); this.run = run
    const at = id => SPOTS[id].at, been = run.been.map(at), cv = el('canvas', { width: 1000, height: 760 }), one = run.stops.length < 2, n = run.night
    const entry = (s, i) => {
      const T = TWISTS[s.twist], R = REWARDS[s.reward], who = [...new Set(s.likes)].slice(0, 3)
      return el('button', { className: 'stop', on: { click: () => this.g.go(i) } }, el('span', { className: 'num' }, String(i + 1)), el('div', {},
        el('h3', {}, SITES[s.site].name, el('em', {}, GRADE[n] + (s.rough ? ' R' : ''))),
        el('p', {}, T ? el('b', {}, `${T.name}. `) : null, T ? T.say + ' ' : '', who.map((id, i) => (i ? low : String)(CRITTERS[id].many)).join(', ') + '.'),
        el('p', { className: 'gets' }, R ? el('b', {}, R.name) : el('b', {}, 'End of the road'), s.rough ? ', take two' : '')), el('div', { className: 'faces' }, ...who.map(id => this.img(id))))
    }
    this.open(one ? 'atlas one' : 'atlas', null, el('div', { className: 'plate' }, cv), el('div', { className: 'side' }, title(`Night ${n}`, n === NIGHTS ? 'The last one. Bear 12 lives up here.' : run.stops[0].boss ? 'Something big at all of these.' : '', this.purse(run)), ...run.stops.map(entry)))
    // printed at the shape of the space it hangs in, so no stop is cropped off the sheet
    const box = cv.parentNode.getBoundingClientRect(), f = box.width < 500 ? 2.2 : 1.75; cv.width = Math.round(box.width * f); cv.height = Math.round(box.height * f)
    const draw = () => topo(cv, this.app.E.M, { been, pins: run.stops.map((s, i) => ({ n: i + 1, at: at(s.site), name: SITES[s.site].name })) }); draw(); document.fonts.ready.then(draw)
  }
  end(run, fresh, save) {
    this.root.className = 'show paper'; this.big.classList.remove('on'); const won = run.stage === 'won', t = run.tally, best = Object.entries(t.dealt).filter(([k]) => GEAR[k]).sort((a, b) => b[1] - a[1])[0], row = (a, b) => el('p', {}, el('span', {}, a), el('b', {}, String(b)))
    this.open(won ? 'ending won' : 'ending', null, title(won ? 'Seven nights' : `Out on night ${run.night}`, won ? `Home with ${run.plain + run.special.length} snacks in the cooler.` : `${SITES[run.stop.site].name}. The cooler is empty.`),
      el('div', { className: 'tally' }, row('Nights', won ? NIGHTS : run.night - 1), row('Scared off', t.scared), row('Snacks taken back', t.saved), row('Big ones', t.bosses), best && row('Best gear', GEAR[best[0]].name)),
      fresh.length > 0 && el('section', {}, el('h4', {}, fresh.length > 1 ? 'New stickers' : 'New sticker'), el('div', { className: 'stickers new' }, ...fresh.map(q => this.sticker(q, true, this.opens(q))))),
      el('div', { className: 'row' }, btn('do', 'Go again', () => this.again()), btn('or', 'Change kit', () => { this.g.leave(); this.start() }), btn('or', 'Leave', () => this.app.go('home'))))
  }
  opens(q) { const o = [...q.gear.map(g => GEAR[g].name), ...q.snacks.map(s => SNACKS[s].name)]; if (q.kit) o.push(`The ${KITS[q.kit].name.toLowerCase()} kit`); if (q.hard) o.push('A harder trip'); const last = o.pop(); return (o.length ? o.map((x, i) => i ? low(x) : x).join(', ') + ' and ' + low(last) : last) }
  async again() { const g = this.g; this.close(); g.leave(); await this.app.drive({ kit: g.save.kit || 'weekend', hard: g.save.lvl || 0 }) }

  // ---- pause
  pause() {
    const g = this.g; if (g.paused || this.blocked() || !g.playing()) return; g.paused = true; g.keys = {}; g.stick = g.mouse = null; const t = touchy(), k = (a, b) => el('p', {}, el('b', {}, a), el('span', {}, b)), S = this.app.sound, word = () => S.on ? 'Sound is on' : 'Sound is off'
    const snd = btn('or', word(), () => { press($('#sound'), S.toggle()); snd.textContent = word() })
    this.open('rest', () => this.resume(), title('Paused'), el('div', { className: 'keys' }, k(t ? 'Drag' : 'WASD', 'Run. The pan swings on its own.'), k(t ? 'Dash' : 'Space', t ? 'Knocks small critters over.' : 'Dash. Knocks small critters over.'), k(t ? 'Horn' : 'E', t ? 'Shoves everything near the van.' : 'Horn. Shoves everything near the van.'), k(t ? 'High beams' : 'F', t ? 'Stop whatever is in front of the van.' : 'High beams. Stop whatever is in front of the van.'), k(t ? 'Yellow button' : 'R', 'Spend caps on the closest gear.'), k(t ? 'Chip bag' : 'C', t ? 'Brings the next bunch early, for caps.' : 'Rustle the chip bag. The next bunch comes early, and you get caps for it.')),
      this.packed(g.run), el('div', { className: 'row' }, btn('do', 'Keep playing', () => this.resume()), snd, btn('or', 'Leave camp', () => this.app.go('home'))))
  }
  resume() { this.close(); this.g.paused = false }

  // ---- every frame
  frame(dt, g) {
    const N = g.N; if (!N) return; this.t += dt; const food = N.food, caps = Math.floor(N.caps), S = this.stash, night = g.stage === 'night'
    if (food !== this.food) { const b = $('.food b', S); b.textContent = food; S.classList.toggle('low', food <= 3); if (this.food > food) { b.classList.remove('lose'); void b.offsetWidth; b.classList.add('lose') } this.food = food }
    if (caps !== this.caps) { $('.caps b', S).textContent = caps; this.caps = caps }
    const f = N.special.join(); if (f !== this.fancy) { this.fancy = f; $('.fancy', S).replaceChildren(...N.special.map(k => { const q = html('span', 'sn', snack(k)); q.title = `${SNACKS[k].name}. ${SNACKS[k].say}`; return q })) }
    if (night) { const k = Math.min(1, N.clock / (N.length + 6)).toFixed(3); if (k !== this.ck) $('i', this.clock).style.transform = `scaleX(${this.ck = k})` } else if (this.ck !== 0) $('i', this.clock).style.transform = `scaleX(${this.ck = 0})`
    const h = g.h % 24, time = `${(h | 0) % 12 || 12}:${String((h % 1 * 6 | 0) * 10).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`; if (time !== this.time) { this.time = time; $('span', this.clock).textContent = time }
    const H = N.hero; for (const [i, b, cd, ok] of [[0, this.acts.dash, H.dashCd, true], [1, this.acts.horn, N.hornCd, !N.dark], [2, this.acts.beams, N.beamCd, !N.dark]]) { const m = this['m' + i] = cd <= 0 ? 0 : Math.max(this['m' + i] || 0, cd), k = (m ? cd / m : 0).toFixed(2); if (k !== b._k) { b._k = k; b.style.setProperty('--cd', k); b.classList.toggle('wait', k > 0) } if (ok !== b._ok) { b._ok = ok; b.classList.toggle('dead', !ok) } }
    const p = Math.max(0, N.power / N.full); if (Math.abs(p - (this.pw ?? -1)) > .004) { this.pw = p; const n = Math.ceil(p * 10); [...this.cell.firstChild.children].forEach((e, i) => e.classList.toggle('on', i < n)); $('span', this.cell).textContent = (11.4 + 1.4 * p).toFixed(1) + ' V'; this.cell.classList.toggle('low', p < .25); this.cell.classList.toggle('flat', !!N.dark) }
    const B = N.critters.find(c => c.boss); if (B && N.live(B)) { this.foe.hidden = false; $('p', this.foe).textContent = B.C.name; $('i', this.foe).style.width = (Math.max(0, B.nerve / B.full) * 100).toFixed(1) + '%' } else if (!this.foe.hidden) this.foe.hidden = true
    this.upgrades(N, g); this.chips(N, g); this.popups(dt, g); this.arrows(N, g); this.who(N, g, dt); this.coach(N, g, dt); this.tips(dt)
    const s = g.stick; this.nub.classList.toggle('on', !!s); if (s) { this.nub.style.transform = `translate(${s.x0}px,${s.y0}px)`; this.nub.firstChild.style.transform = `translate(${s.x - s.x0}px,${s.y - s.y0}px)` }
  }
  // a price tag over each piece of gear you can afford to improve, and one button that never moves for the closest of them
  upgrades(N, g) {
    const on = (g.stage === 'night' || g.stage === 'setup') && !g.held, night = g.stage === 'night', T = night ? g.near() : null, one = night && touchy()
    for (const q of N.gear) {
      let b = this.tags.get(q); const c = N.cost(q); if (!on || c > N.caps || (one && q !== T)) { if (b) b.hidden = true; continue }
      if (!b) { b = html('button', 'tag', ''); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); g.buy(q) }); this.tags.set(q, b); this.layer.append(b) }
      b.hidden = false; if (night && b._t !== (q === T)) { b._t = q === T; b.classList.toggle('next', b._t) } if (b._c !== c) { b._c = c; b.innerHTML = `<span>Level ${q.lv + 1}</span><b>${c}</b>`; b.setAttribute('aria-label', `${GEAR[q.id].name} to level ${q.lv + 1} for ${c} caps`) }
      const p = g.project(q.x, g.camp.h(q.x, q.z) + 1.9, q.z); b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`
    }
    for (const [q, b] of this.tags) if (!N.gear.includes(q)) { b.remove(); this.tags.delete(q) }
    if (!night) return; const b = this.buy, c = T ? N.cost(T) : 0, k = T ? Math.min(1, N.caps / c).toFixed(2) : -1, key = T ? T.uid + '.' + T.lv : ''
    if (key !== b._key) { b._key = key; b.classList.toggle('none', !T); if (T) { b.children[2].replaceChildren(this.img(T.id)); b.lastChild.textContent = c; b.setAttribute('aria-label', `${GEAR[T.id].name} to level ${T.lv + 1} for ${c} caps`) } }
    if (k !== b._k) { b._k = k; b.style.setProperty('--full', Math.max(0, k)); b.classList.toggle('can', k >= 1) }
  }
  // the chip bag shows up when everything in this push has walked in, and what it pays drops while you wait
  chips(N, g) { const n = g.stage === 'night' ? N.bribe : 0; if (n === this.bagN) return; if (!!n !== !!this.bagN) this.bag.classList.toggle('on', !!n); this.bagN = n; if (n) this.bag.querySelector('em').textContent = '+' + n }
  // signs at the ends of the trails: who is about to walk in, and how many. Setting up, they count the whole night
  who(N, g, dt) {
    this.signT = g.lookT > 0 ? 2 : (this.signT || 0) - dt; const set = g.stage === 'setup' && this.signT <= 0 /* the camera is over the camp by then */, night = g.stage === 'night' || g.stage === 'light', nx = N.plan[N.next]?.wave; let P = null
    if (set) P = N.trails.map((_, i) => N.pushes.reduce((o, p) => { for (const k in p[i]) o[k] = (o[k] || 0) + p[i][k]; return o }, {})); else if (night) { if (nx !== undefined) { this.push = nx; this.pushT = 2.6 } else this.pushT = (this.pushT || 0) - dt; if (this.pushT > 0) P = N.pushes[this.push] }
    const { w, h } = g.E, t = touchy(), top = 122 + (this.tip.classList.contains('on') && w < 760 ? 74 : 0) + (this.foe.hidden ? 0 : 20), sheet = set ? this.set.offsetHeight + 26 : 0, L = []
    const at = this.wayAt, full = [[w - 110, 0, w, 54]]; if (at) full.push([at[0] - 24, at[1] - 24, at[0] + 24, at[1] + 24]); if (this.tip.classList.contains('on')) { const r = this.tip.getBoundingClientRect(); full.push([r.left, r.top, r.right, r.bottom]) } if (!set) { const p = g.project(N.hero.x, .9, N.hero.z); full.push([p.x - 34, p.y - 46, p.x + 34, p.y + 46]) } if (set) for (const G of N.gear) { const p = g.project(G.x, g.camp.h(G.x, G.z) + .5, G.z); full.push([p.x - 30, p.y - 78, p.x + 30, p.y + 30]) }
    this.signs.forEach((s, i) => {
      const who = P && P[i] && Object.entries(P[i]).sort((a, b) => !!BOSSES[b[0]] - !!BOSSES[a[0]] || b[1] - a[1]).slice(0, 3), on = !!who?.length && !g.held; s.e.classList.toggle('on', on); if (!on) return
      const X = N.exits[i], p = g.project(X.x, g.camp.h(X.x, X.z), X.z), key = who.join(); if (key !== s.key) { s.key = key; s.e.replaceChildren(...who.map(([id, n]) => el('span', {}, this.img(id), BOSSES[id] ? '' : String(n)))); s.w = s.e.offsetWidth; s.h = s.e.offsetHeight }
      const hw = s.w / 2 + 4, left = p.x < w / 2; if (p.off) { p.x = w - p.x; p.y = h * 2 }
      s.x = Math.min(w - hw - (t && !set && h < 480 ? 190 : 0) /* a phone on its side has buttons all the way up that edge */, Math.max(hw, p.x)); s.e.classList.toggle('left', left); L.push(s)
      // as near its trail as it can get without sitting on your gear, a price, the way home or another sign
      const lo = top + s.h / 2 - 21, hi = h - (sheet || (t && s.x > w - 189 - hw ? 330 : 80)) - s.h / 2 + 21, want = Math.min(hi, Math.max(lo, p.y)), free = y => !full.some(([a, b, c, d]) => s.x + s.w / 2 > a && s.x - s.w / 2 < c && y + s.h / 2 > b && y - s.h / 2 < d)
      s.y = want; for (let k = 8; !free(s.y) && k < h; k += 8) { const y = [want + k, want - k].find(y => y >= lo && y <= hi && free(y)); if (y) { s.y = y; break } }
      full.push([s.x - s.w / 2 - 4, s.y - s.h / 2 - 4, s.x + s.w / 2 + 4, s.y + s.h / 2 + 4])
    })
    for (const s of L) s.e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%)`
  }
  // each control is explained the first time it would help, not before
  coach(N, g, dt) {
    if (g.stage !== 'night' || g.paused || this.tipT !== 0 || this.queue.length || (this.coach_ = (this.coach_ || 0) - dt) > 0) return; this.coach_ = .25
    const T = g.save.taught, new_ = k => !T['d_' + k], H = N.hero, L = N.critters.filter(c => N.live(c)), d = c => Math.hypot(c.x - H.x, c.z - H.z), thief = L.filter(c => c.carry.length)
    const k = new_('horn') && !N.dark && N.hornCd <= 0 && L.filter(c => Math.hypot(c.x - COOLER.x, c.z - COOLER.z) < 3.2).length > 2 ? 'horn' : new_('dash') && H.dashCd <= 0 && thief.some(c => d(c) > 2.5 && d(c) < 7) ? 'dash' : new_('beams') && !N.dark && N.beamCd <= 0 && L.filter(c => N.inBeam(c) && !c.C.fly).length > 2 ? 'beams'
      : new_('upgrade') && this.buy._k >= 1 ? 'upgrade' : new_('rustle') && N.early > 6 && L.length < 3 ? 'rustle' : ''
    if (!k) return; T['d_' + k] = 1; g.store(); const [b, a, say, t] = COACH[k]; this.queue.push({ a, b: say(), t, on: b === 'upgrade' ? this.buy : b === 'bag' ? this.bag : this.acts[b] })
  }
  // words over the action. The same word twice in one spot is said once, and a new one moves up out of the way
  popups(dt, g) {
    for (const v of g.camp.pop.splice(0)) {
      const near = this.pops.filter(p => Math.hypot(p.x - v.x, p.z - v.z) < 2.4 && p.t < .6); if (near.some(p => p.say === v.say)) continue
      if (this.pops.length > 4) this.pops.shift().e.remove(); const e = el('p', { className: `pop ${v.k}` }, v.say); this.layer.append(e); this.pops.push({ ...v, y: v.y + near.length * .9, e, t: 0 })
    }
    this.pops = this.pops.filter(p => { p.t += dt; if (p.t > .9) { p.e.remove(); return false } const q = g.project(p.x, p.y + Math.min(p.t, .2) * 2, p.z), s = 1 + Math.max(0, .12 - p.t) * 4; p.e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`; p.e.style.opacity = p.t > .75 ? (.9 - p.t) / .15 : 1; return true })
  }
  // snacks on their way out of the picture, and the way back to the cooler
  arrows(N, g) {
    let i = 0; const { w, h } = g.E, m = 34, cx = w / 2, cy = h / 2
    if (g.stage === 'night') for (const c of [...N.critters.filter(c => c.carry.length && N.live(c)), ...N.drops]) {
      if (i >= 6) break; const p = g.project(c.x, g.camp.h(c.x, c.z) + .5, c.z); if (p.x > 0 && p.x < w && p.y > 0 && p.y < h) continue
      const dx = p.x - cx, dy = p.y - cy, k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (cy - m - 30) / Math.max(1, Math.abs(dy))), e = this.edges[i++]
      e.classList.add('on'); e.classList.toggle('drop', !c.carry); e.style.transform = `translate(${(cx + dx * k).toFixed(1)}px,${(cy + dy * k).toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(2)}rad)`
    }
    for (; i < 6; i++) this.edges[i].classList.remove('on')
    const q = g.project(COOLER.x, g.camp.h(COOLER.x, COOLER.z) + .4, COOLER.z), away = g.stage === 'night' && !(q.x > -10 && q.x < w + 10 && q.y > 0 && q.y < h); this.way.classList.toggle('on', away)
    this.wayAt = null; if (away) { const dx = q.x - cx, dy = q.y - cy, k = Math.min((cx - m) / Math.max(1, Math.abs(dx)), (cy - m - 60) / Math.max(1, Math.abs(dy))); this.wayAt = [cx + dx * k, cy + dy * k]; this.way.style.transform = `translate(${(cx + dx * k).toFixed(1)}px,${(cy + dy * k).toFixed(1)}px)`; this.way.lastChild.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(2)}rad) translate(25px)` }
  }
  tips(dt) {
    if (this.tipT > 0) { this.tipT -= dt; if (this.tipT <= 0) { this.tip.classList.remove('on'); this.hint?.classList.remove('hint'); this.hint = null; this.tipT = -.35 } return }
    if (this.tipT < 0) { this.tipT = Math.min(0, this.tipT + dt); return }
    const q = this.queue.shift(); if (!q) return; this.tipT = q.t; this.hint = q.on; q.on?.classList.add('hint'); this.tip.replaceChildren(...[q.pic && this.img(q.pic), q.sn && html('span', 'sn', snack(q.sn)), el('div', {}, el('b', {}, q.a), el('p', {}, q.b))].filter(Boolean)); this.tip.classList.add('on')
  }
}
