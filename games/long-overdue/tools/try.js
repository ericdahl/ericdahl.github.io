import { game, step, tap, shot } from './driver.js';
const g = game(); step(g, 200); shot(g, '/tmp/s1.png'); tap(g, 'a'); step(g, 80); shot(g, '/tmp/s2.png'); for (let i = 0; i < 80 && g.field.scene; i++) { tap(g, 'a'); step(g, 14); } step(g, 60); shot(g, '/tmp/s3.png');
