// node tools/shots/maps.mjs [map ids] : a picture of each board
import * as env from './env.mjs';
import { writeFileSync } from 'node:fs';
writeFileSync(`${env.out}/entry.ts`, `export * as THREE from 'three'; export { Stage } from '${env.root}/src/render/stage'; export { MAPS, buildMap } from '${env.root}/src/data/maps'; export { setCanvasMaker } from '${env.root}/src/render/canvas';`);
const G = await env.load(`${env.out}/entry.ts`);
G.setCanvasMaker(env.makeCanvas);
const W = 1280, H = 720;
const { gl, canvas } = env.makeGL(W, H);
const r = new G.THREE.WebGLRenderer({ canvas, context: gl });
const st = new G.Stage(r);
st.resize(W, H, 1);
const ids = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const id of ids.length ? ids : Object.keys(G.MAPS)) {
  const m = G.buildMap(G.MAPS[id]);
  st.setMap(m, G.MAPS[id].sky);
  st.zoom = st.zoomTo = +(process.env.ZOOM ?? 13);
  for (const k of (process.env.YAW ?? '0').split(',')) {
    st.yaw = st.yawTo = Math.PI / 4 + (+k * Math.PI) / 2;
    st.update(1.3);
    st.render();
    console.log(env.save(`map-${id}${k === '0' ? '' : `-${k}`}`, gl, W, H));
  }
}
