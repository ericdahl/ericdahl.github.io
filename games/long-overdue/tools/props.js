import { sheet } from './cast.js';
import { PROPS, MOVERS } from '../src/art/props.js';
const k = Object.keys(PROPS); console.log(k.length);
sheet('/tmp/props.png', [...k.map(n => g => PROPS[n].draw(g, { seed: 3 })), ...Object.keys(MOVERS).map(n => g => MOVERS[n](g, 0.1, {}))], 18, 90, 90, 14, 1.5 | 0 || 1);
