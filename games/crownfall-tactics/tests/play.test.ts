import { describe, expect, it } from 'vitest';
import { STORY } from '../src/data/story';
import { TALKS, talksFor } from '../src/data/story/talks';
import { Bot } from './bot';

const which = (opts: string[], want: string) => Math.max(0, opts.findIndex((o) => o.startsWith(want)));

async function wholeStory(bot: Bot, sit = true): Promise<void> {
  bot.game.begin('captain');
  for (let n = 1; n <= STORY.length; n++) {
    if (n > 1) bot.map.act.story();
    await bot.run(() => (n < STORY.length ? !!bot.map && bot.save?.won === n && !bot.save.owed : bot.save?.ended !== undefined && !!bot.map));
    if (!sit || n === STORY.length) continue;
    bot.map.act.camp();
    await bot.run(() => bot.kind === 'Camp');
    for (let t = talksFor(bot.screen.s)[0]; t; t = talksFor(bot.screen.s)[0]) { const id = t.id; bot.screen.talk(t); await bot.run(() => bot.kind === 'Camp' && bot.save.talks?.includes(id)); }
    bot.screen.done();
    await bot.run(() => !!bot.map);
  }
}

describe('the whole game, played by nobody', () => {
  it('runs from the ford to the ford, the merciful way', async () => {
    const bot = new Bot(() => 0, 2.4);
    await wholeStory(bot);
    const said = bot.heard.join('\n');
    expect(bot.save.won).toBe(STORY.length);
    expect(said).toContain('I didn\'t know what use it\'d be!');
    expect(said).toContain('Pike believed me!');
    expect(said).toContain('Hob Tanner has a tannery again');
    expect(said).not.toContain('{fallen}');
    expect(bot.save.chars.find((c: { id: string }) => c.id === 'wren').bonds).toContain('bastian');
    expect(bot.save.talks.length).toBeGreaterThanOrEqual(TALKS.filter((t) => !t.buried && !t.who.includes('jory')).length);
  }, 120000);
  it('runs the other way too, with Hob and Jory along', async () => {
    const bot = new Bot((ask, o) => (ask.includes('Hob') ? which(o, 'Offer') : ask.includes('Jory') ? which(o, 'Ask him') : 1), 2.4);
    await wholeStory(bot);
    const said = bot.heard.join('\n'), who = bot.save.chars.map((c: { id: string }) => c.id);
    expect(who).toContain('jory');
    expect(said).toContain('Forty-three. There\'s interest');
    expect(said).toContain('They\'re all looking at the wagon');
    expect(said).toContain('was ransomed, at last');
    expect(bot.save.talks).toContain('forty');
  }, 120000);
  it('picks up where a closed tab left off, in a fight and in a closing scene', async () => {
    const bot = new Bot(() => 1, 2.4);
    bot.byHand = true;
    bot.game.begin('captain');
    await bot.run(() => !!bot.save?.mid);
    bot.byHand = false;
    bot.reload();
    await bot.run(() => bot.screen?.b && !bot.screen.done);
    expect(bot.screen.s.resumed).toBe(true);
    await bot.run(() => bot.save?.owed === 'ford' && bot.kind === 'Scene');
    const before = bot.save.marks;
    bot.reload();
    await bot.run(() => !!bot.map && !bot.save.owed);
    expect(bot.save.flags.hob).toBe(1);
    expect(bot.save.marks).toBe(before + 150);
    expect(bot.save.won).toBe(1);
  }, 60000);
});
