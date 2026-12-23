// Sculpts the critters off the main thread, one by one, while the page stays smooth.
import { make } from './critters.js'
onmessage = ({ data: [id, q] }) => { const d = make(id, q); postMessage([id, d], [d.p.buffer, d.n.buffer, d.c.buffer, d.r.buffer, d.i.buffer]) }
