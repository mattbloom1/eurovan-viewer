export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
export const press = (b, on) => b.setAttribute('aria-pressed', on ? 'true' : 'false');
const tall = matchMedia('(max-width: 760px), (max-width: 1000px) and (max-aspect-ratio: 9/10)'); export const narrow = () => tall.matches; // phones, and tablets held upright: the words go under the van
