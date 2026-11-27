// DOM: builds the play dock and the Customize panel (Colors, Parts, Scene) and keeps them in sync with the app state.
import { PAINTS, PAINT_FINISHES, WOODS, DOOR_COLORS, UPHOLSTERY, SEAT_COLORS, FLOORS, BUILDOUT_NAMES } from './config.js';
import { woodThumb, floorThumb } from './textures.js';
import { TUNE_DEFS, TUNE_DEFAULTS, TUNE_PRESETS, compactTune } from './vehicle-physics.js';

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined) el.append(c instanceof Node ? c : document.createTextNode(c));
  return el;
};

export function friendlyName(n) {
  if (BUILDOUT_NAMES[n]) return BUILDOUT_NAMES[n];
  return n.replace(/^BO_/, '').replace(/_/g, ' ').replace(/\b([a-z])/g, (m, c) => c.toUpperCase());
}

export class UI {
  constructor(app) {
    this.app = app;
    this.syncers = [];
    this.panel = document.getElementById('panel');
    this._tabs();
  }

  _tabs() {
    const tabs = [...document.querySelectorAll('#tabs [role=tab]')];
    const panes = [...document.querySelectorAll('.pane')];
    const select = (name) => {
      tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
      panes.forEach(p => { p.hidden = p.dataset.pane !== name; });
      document.getElementById('panes').scrollTop = 0;
      this.app.onLayout();
    };
    tabs.forEach(t => t.addEventListener('click', () => select(t.dataset.tab)));
    this.selectTab = select;
    // phones: swipe the sheet's handle or tabs down to put it away
    let y0 = null;
    this.panel.addEventListener('touchstart', e => { if (e.target.closest('#tabs, .panel-head') || e.target.classList.contains('grab')) y0 = e.touches[0].clientY; }, { passive: true });
    this.panel.addEventListener('touchend', e => {
      if (y0 === null) return;
      const dy = e.changedTouches[0].clientY - y0; y0 = null;
      if (dy > 40) this.app.setPanel(false);
    }, { passive: true });
  }

  sync() { for (const f of this.syncers) f(); }

  group(title, valFn) {
    const val = valFn ? h('span', { class: 'val' }) : null;
    const g = h('div', { class: 'group' }, h('h3', {}, title, val));
    if (valFn) this.syncers.push(() => { val.textContent = valFn(); });
    return g;
  }

  swatches(items, isActive, onPick, { picker, pickerValue, square } = {}) {
    const wrap = h('div', { class: 'swatches' });
    const btns = items.map(it => {
      const b = h('button', { class: 'sw' + (square ? ' sq' : ''), title: it.name, 'aria-label': it.name, style: it.bg ? `background:${it.bg}` : `background:${it.hex}`, onclick: () => onPick(it) });
      wrap.append(b);
      return [b, it];
    });
    let input = null;
    if (picker) {
      input = h('input', { type: 'color', 'aria-label': 'Custom colour' });
      input.addEventListener('input', () => picker(input.value));
      wrap.append(h('label', { class: 'sw picker', title: 'Custom colour' }, input));
    }
    this.syncers.push(() => {
      let any = false;
      for (const [b, it] of btns) { const on = isActive(it); b.classList.toggle('active', on); any ||= on; }
      if (input) { input.parentElement.classList.toggle('active', !any); if (pickerValue) input.value = pickerValue(); }
    });
    return wrap;
  }

  seg(options, isActive, onPick) {
    const wrap = h('div', { class: 'seg', role: 'radiogroup' });
    const btns = options.map(o => { const b = h('button', { role: 'radio', onclick: () => onPick(o.id) }, o.label); wrap.append(b); return [b, o]; });
    this.syncers.push(() => btns.forEach(([b, o]) => { const on = isActive(o.id); b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on)); }));
    return wrap;
  }

  cards(items, thumb, isActive, onPick, cls = '') {
    const wrap = h('div', { class: 'cards' });
    const btns = items.map(it => {
      const t = thumb(it);
      const b = h('button', { class: 'card ' + cls, onclick: () => onPick(it) }, t, it.name);
      wrap.append(b);
      return [b, it];
    });
    this.syncers.push(() => btns.forEach(([b, it]) => b.classList.toggle('active', isActive(it))));
    return wrap;
  }

  toggle(label, sub, get, set, id) {
    const input = h('input', { type: 'checkbox', id, role: 'switch' });
    input.addEventListener('change', () => set(input.checked));
    this.syncers.push(() => { input.checked = !!get(); });
    return h('div', { class: 'row' }, h('label', { for: id }, label, sub ? h('span', { class: 'sub' }, sub) : null), h('span', { class: 'switch' }, input, h('span')));
  }

  // "Car settings": presets, grouped sliders and a reset button, shown in the in-drive overlay.
  tuner(prefix, openFirstOnly) {
    const a = this.app, cur = () => ({ ...TUNE_DEFAULTS, ...a.state.tune });
    const wrap = h('div', { class: 'tuner' });
    const fmt = (d, v) => (d.step < 1 ? v.toFixed(1) : String(Math.round(v))) + (d.unit ? (d.unit === '%' || d.unit === '°' ? '' : ' ') + d.unit : '');
    const presets = h('div', { class: 'tn-presets' });
    const pbtns = TUNE_PRESETS.map(p => { const b = h('button', { class: 'btn', type: 'button', onclick: () => a.applyTunePreset(p.id) }, p.name); presets.append(b); return [b, p]; });
    this.syncers.push(() => { const now = JSON.stringify(compactTune(a.state.tune)); for (const [b, p] of pbtns) b.classList.toggle('on', JSON.stringify(compactTune(p.values)) === now); });
    wrap.append(presets);
    for (const group of [...new Set(TUNE_DEFS.map(d => d.group))]) {
      const det = h('details', { class: 'tn-group' }, h('summary', {}, group));
      if (group === 'Engine' || !openFirstOnly) det.open = true;
      for (const d of TUNE_DEFS.filter(x => x.group === group)) {
        const id = `${prefix}-${d.key}`, out = h('output', { for: id });
        const input = h('input', { type: 'range', id, min: d.min, max: d.max, step: d.step, value: d.def });
        input.addEventListener('input', () => a.setTune({ [d.key]: +input.value }));
        // a focused slider must never keep eating the driving keys: hand focus back to the canvas
        const release = () => { if (a.drive && a.drive.active) { input.blur(); document.getElementById('c').focus(); } };
        input.addEventListener('pointerup', release); input.addEventListener('change', release);
        this.syncers.push(() => { const v = cur()[d.key]; input.value = v; out.textContent = fmt(d, v); });
        det.append(h('div', { class: 'tn-row' }, h('label', { for: id }, d.label), out, input));
      }
      wrap.append(det);
    }
    wrap.append(h('button', { class: 'btn ghost wide', type: 'button', onclick: () => a.resetTune() }, 'Reset car settings to defaults'));
    return wrap;
  }

  build() {
    const a = this.app, s = () => a.state;
    // ---------------- Finishes ----------------
    const fin = document.querySelector('[data-pane=finishes]');
    const paintName = () => (PAINTS.find(p => p.hex.toLowerCase() === s().paint.toLowerCase()) || { name: 'Custom ' + s().paint }).name;
    const gP = this.group('Paint', paintName);
    gP.append(this.swatches(PAINTS, p => p.hex.toLowerCase() === s().paint.toLowerCase(), p => a.set({ paint: p.hex, finish: p.finish }), { picker: v => a.set({ paint: v }), pickerValue: () => s().paint }));
    gP.append(h('div', { style: 'height:10px' }));
    gP.append(this.seg(Object.entries(PAINT_FINISHES).map(([id, f]) => ({ id, label: f.label })), id => s().finish === id, id => a.set({ finish: id })));
    fin.append(gP);

    const gW = this.group('Cabinet wood', () => (WOODS.find(w => w.id === s().wood) || WOODS[0]).name);
    const woodThumbs = {};
    gW.append(this.cards(WOODS, w => { woodThumbs[w.id] = woodThumb(w); return h('span', { class: 'thumb', style: `background-image:url(${woodThumbs[w.id]})` }); }, w => s().wood === w.id, w => a.set({ wood: w.id })));
    fin.append(gW);

    const gD = this.group('Cabinet doors', () => s().door === 'custom' ? 'Custom' : (DOOR_COLORS.find(d => d.id === s().door) || DOOR_COLORS[0]).name);
    const doorItems = DOOR_COLORS.map(d => ({ ...d, bg: d.hex || `url(${woodThumbs[s().wood] || woodThumbs.birch}) center/cover` }));
    const doorSw = this.swatches(doorItems, d => s().door === d.id, d => a.set({ door: d.id, doorHex: d.hex || s().doorHex }), { picker: v => a.set({ door: 'custom', doorHex: v }), pickerValue: () => s().doorHex });
    this.syncers.push(() => { const wb = doorSw.querySelector('[title="Natural wood"]'); if (wb) wb.style.background = `url(${woodThumbs[s().wood]}) center/cover`; });
    gD.append(doorSw);
    fin.append(gD);

    const gU = this.group('Upholstery', () => (UPHOLSTERY.find(u => u.id === s().uph) || UPHOLSTERY[0]).name);
    gU.append(this.cards(UPHOLSTERY, u => h('span', { class: 'thumb' }, ...[u.charcoal, u.mustard, u.rust, u.linen, u.duvet].map(c => h('i', { style: `background:${c}` }))), u => s().uph === u.id, u => a.set({ uph: u.id }), 'pal'));
    fin.append(gU);

    const gS = this.group('Cab seats', () => s().seat === 'custom' ? 'Custom' : (SEAT_COLORS.find(c => c.id === s().seat) || SEAT_COLORS[0]).name);
    const seatItems = SEAT_COLORS.map(c => ({ ...c, bg: c.hex || 'linear-gradient(135deg,#3b3b3e 50%,#c39a32 50%)' }));
    gS.append(this.swatches(seatItems, c => s().seat === c.id, c => a.set({ seat: c.id, seatHex: c.hex || s().seatHex }), { picker: v => a.set({ seat: 'custom', seatHex: v }), pickerValue: () => s().seatHex }));
    fin.append(gS);

    const gF = this.group('Floor', () => (FLOORS.find(f => f.id === s().floor) || FLOORS[0]).name);
    gF.append(this.cards(FLOORS, f => h('span', { class: 'thumb', style: `background-image:url(${floorThumb(f)})` }), f => s().floor === f.id, f => a.set({ floor: f.id })));
    fin.append(gF);

    // ---------------- Parts ----------------
    const parts = document.querySelector('[data-pane=parts]');
    const gO = this.group('Doors & roof');
    const grid = h('div', { class: 'btns' });
    for (const [name, label] of a.pivotList()) {
      const b = h('button', { class: 'btn', onclick: () => a.togglePivot(name) }, h('span', { class: 'dot' }), label);
      this.syncers.push(() => b.classList.toggle('on', a.openings.isOpen(name)));
      grid.append(b);
    }
    gO.append(grid, h('p', { class: 'note' }, 'You can also tap a door or the roof on the van.'));
    parts.append(gO);

    const gB = this.group('Camper');
    gB.append(this.toggle('Camper build', 'Bed, kitchen and cabinets', () => s().buildout, v => a.set({ buildout: v }), 't-buildout'));
    const cols = a.buildoutCollections();
    if (cols.length) {
      const det = h('details', { class: 'sub-list' }, h('summary', {}, 'Show or hide pieces'));
      const rows = h('div', { class: 'rows' });
      cols.forEach((c, i) => rows.append(this.toggle(friendlyName(c), null, () => !s().hidden.includes(c), v => a.toggleCollection(c, v), 't-col-' + i)));
      det.append(rows);
      gB.append(det);
    }
    parts.append(gB);

    const gV = this.group('Look inside');
    gV.append(this.toggle('X-ray', 'See through the body', () => s().xray, v => a.set({ xray: v }), 't-xray'));
    gV.append(this.toggle('Lift the roof off', 'Slice the top away', () => a.section.on, v => a.setSection(v), 't-section'));
    const range = h('input', { type: 'range', min: '0.6', max: '2.2', step: '0.01', 'aria-label': 'How much to slice off' });
    range.addEventListener('input', () => a.setSection(true, parseFloat(range.value)));
    const cut = h('div', { class: 'cut' }, range, h('div', { class: 'range-labels' }, h('span', {}, 'lower'), h('span', {}, 'higher')));
    this.syncers.push(() => { range.value = a.section.height; cut.hidden = !a.section.on; });
    gV.append(cut);
    gV.append(this.toggle('Factory interior', 'Dash, cab seats and trim', () => s().interior, v => a.set({ interior: v }), 't-interior'));
    parts.append(gV);

    // ---------------- Scene ----------------
    const sc = document.querySelector('[data-pane=scene]');
    const fmt = hr => { const H = Math.floor(hr) % 24, M = Math.round((hr - Math.floor(hr)) * 60); return `${(H % 12) || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
    const gT = this.group('Time of day', () => fmt(s().hour));
    gT.append(this.seg([{ id: 'day', label: 'Day' }, { id: 'dusk', label: 'Dusk' }, { id: 'night', label: 'Night' }], id => ({ day: s().hour >= 7 && s().hour < 17.5, dusk: s().hour >= 17.5 && s().hour < 19.6, night: s().hour >= 19.6 || s().hour < 5.5 })[id], id => a.setHour({ day: 14, dusk: 18.6, night: 22 }[id], true)));
    const tr = h('input', { type: 'range', min: '5', max: '23.5', step: '0.05', 'aria-label': 'Time of day' });
    tr.addEventListener('input', () => a.setHour(parseFloat(tr.value), false));
    this.syncers.push(() => { tr.value = Math.max(5, Math.min(23.5, s().hour)); });
    gT.append(h('div', { style: 'height:8px' }), tr, h('div', { class: 'range-labels' }, h('span', {}, 'sunrise'), h('span', {}, 'noon'), h('span', {}, 'late')));
    sc.append(gT);
    const gL = this.group('Lights');
    gL.append(this.toggle('Cabin lights', 'Warm glow at night', () => s().cabin, v => a.set({ cabin: v }), 't-cabin'));
    gL.append(this.toggle('Headlights', null, () => s().headlights, v => a.set({ headlights: v }), 't-head'));
    sc.append(gL);
    const gX = this.group('Save & share');
    gX.append(h('div', { class: 'btns' },
      h('button', { class: 'btn', onclick: () => a.screenshot() }, 'Take a photo'),
      h('button', { class: 'btn', onclick: () => a.copyLink() }, 'Copy link'),
      h('button', { class: 'btn ghost wide', onclick: () => a.reset() }, 'Start over')));
    gX.append(h('p', { class: 'note' }, 'Your van is saved as you go, and the link brings it back.'));
    sc.append(gX);

    // ---------------- Drive: car settings live in the in-drive overlay ----------------
    document.querySelector('#tune-panel .tn-body').append(this.tuner('tg', true));

    // ---------------- Dock ----------------
    const dock = document.getElementById('dock');
    const act = n => dock.querySelector(`[data-act="${n}"]`);
    const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
    const doorNames = () => a.pivotList().map(([n]) => n).filter(n => n !== 'PopTop_Pivot');
    act('doors').addEventListener('click', () => {
      const anyOpen = doorNames().some(n => a.openings.isOpen(n));
      for (const n of doorNames()) a.openings.set(n, !anyOpen);
      this.sync(); a.requestRender();
    });
    this.syncers.push(() => press(act('doors'), doorNames().some(n => a.openings.isOpen(n))));
    const hasPop = a.pivotList().some(([n]) => n === 'PopTop_Pivot');
    act('poptop').hidden = !hasPop;
    act('poptop').addEventListener('click', () => a.togglePivot('PopTop_Pivot'));
    this.syncers.push(() => press(act('poptop'), hasPop && a.openings.isOpen('PopTop_Pivot')));
    act('xray').addEventListener('click', () => a.set({ xray: !s().xray }));
    this.syncers.push(() => press(act('xray'), !!s().xray));
    act('customize').addEventListener('click', () => a.setPanel(document.body.classList.contains('panel-closed')));
    this.syncers.push(() => press(act('customize'), !document.body.classList.contains('panel-closed')));
    const drive = act('drive'), driveLabel = drive.querySelector('span');
    drive.addEventListener('click', async () => {
      drive.disabled = true;
      driveLabel.textContent = 'Starting';
      // let the button show it is working before the world and collision field are built
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      try { await a.enterDrive(); }
      catch (error) { console.error('[drive] could not start', error); a.exitDrive(); a.toast('The drive didn\u2019t start. Try again.'); }
      finally { drive.disabled = false; driveLabel.textContent = 'Drive'; }
    });

    this.sync();
  }
}

