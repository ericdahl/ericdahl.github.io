import { sheet } from './cast.js';
import { FOES } from '../src/art/foes.js';
const k = Object.keys(FOES);
sheet('/tmp/foes.png', k.slice(0, 20).flatMap(n => [g => g.at(0, 0, 0, 0, 0, 1.2, () => FOES[n](g, { t: 0.1, act: 0 })), g => g.at(0, 0, 0, 0, 0, 0.4, () => FOES[n](g, { t: 0.6, act: 1 }))]), 28, 84, 78, 10, 2);
sheet('/tmp/boss.png', k.slice(20).flatMap(n => [g => g.at(0, 0, 0, 0, 0, 1.0, () => FOES[n](g, { t: 0.1, act: 0, rise: 0.3 })), g => g.at(0, 0, 0, 0, 0, 0.6, () => FOES[n](g, { t: 0.6, act: 1, rise: 1, bold: 1, fold: n === 'dragon' ? 1 : 0, sad: 1 }))]), 28, 150, 170, 7, 1);
