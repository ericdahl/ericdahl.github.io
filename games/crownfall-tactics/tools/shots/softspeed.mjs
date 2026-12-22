// How long one processor-drawn frame takes, board by board
process.env.SOFT = '1';
import { start } from './driver.mjs';
const D = await start(1280, 720), { G, app } = D;
for (const id of ['ford', 'docks', 'causeway', 'greatlamp']) {
  app.board.setMap(G.buildMap(G.MAPS[id]), G.MAPS[id].sky); app.board.stage.update(1);
  for (let i = 0; i < 5; i++) app.board.stage.render();
  const t = performance.now(); for (let i = 0; i < 20; i++) app.board.stage.render();
  console.log(id, ((performance.now() - t) / 20).toFixed(1), 'ms');
}
