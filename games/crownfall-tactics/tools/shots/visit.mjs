// Jump to a point in the story: WON=5 node visit.mjs map camp shop ...
import { start } from './driver.mjs';
export async function at(won, W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720)) {
  const D = await start(W, H), { G, app } = D;
  const s = G.newSave(process.env.DIFF ?? 'captain', 11);
  s.won = won; s.battles = won; s.marks = 400 + won * 500; s.time = won * 1500; s.at = won ? G.STORY[won - 1].node : 'ford';
  for (let i = 0; i < won; i++) { for (const j of G.STORY[i].joins ?? []) s.chars.push(G.companion(j, 1)); for (const r of G.STORY[i].reward ?? []) s.stash[r] = (s.stash[r] ?? 0) + 1; }
  const lv = won ? G.STORY[won - 1].level : 1;
  for (let i = 0; i < Math.min(3, won / 3); i++) s.chars.push(G.rc(`x${i}`, s, lv, ['pugilist', 'lampwright', 'kindler'][i]));
  s.chars.forEach((c, i) => { if (won) c.level = Math.max(1, lv - (i % 3 === 2 ? 1 : 0)); c.xp = (i * 37) % 100; const pts = won * 130; c.jp[c.job] = pts * 0.5 + 60; c.jpTotal[c.job] = pts + 60; c.jp.recruit = c.jpTotal.recruit = c.base ? undefined : pts; if (c.base === undefined) { c.jp.apothecary = c.jpTotal.apothecary = pts; } if (c.jp.recruit === undefined) { delete c.jp.recruit; delete c.jpTotal.recruit; } G.suggest(c); });
  const T = Math.min(4, 1 + Math.floor(won / 5)); for (const k of ['sword', 'bow', 'staff', 'helm', 'mail', 'cap', 'jack', 'robe', 'hood', 'shield']) for (let t = 1; t <= T; t++) if (!(k === 'staff' && t > 4)) s.stash[`${k}${t}`] = (s.stash[`${k}${t}`] ?? 0) + 2;
  s.chars.forEach((c) => G.dress(s, c));
  G.write(D.store, 'auto', s);
  const game = new G.Game(app);
  D.game = game; D.save = () => game.s;
  await D.step(1.4); await D.press('Carry on'); await D.step(1.6);
  return D;
}
if (process.argv[1].endsWith('visit.mjs')) {
  const D = await at(+(process.env.WON ?? 0)), pre = process.env.PRE ?? 'v';
  D.shot(`${pre}-map`);
  for (const step of process.argv.slice(2)) {
    const [verb, arg] = step.split('=');
    if (verb === 'press') await D.press(arg); else if (verb === 'shot') D.shot(`${pre}-${arg}`); else if (verb === 'wait') await D.step(+arg); else if (verb === 'key') await D.key(arg); else if (verb === 'words') console.log(D.words().join(' | ')); else if (verb === 'click') { const [x, y] = arg.split(',').map(Number); await D.click(x, y); } else if (verb === 'hover') { const [x, y] = arg.split(',').map(Number); await D.hover(x, y); }
  }
}
