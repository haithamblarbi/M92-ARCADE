import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, migrateGuilds } from '../src/config.js';
import { inGuild } from '../src/scope.js';
import { WORDS, SPY } from '../src/data.js';
import { ITEMS } from '../src/shop.js';
import { C } from '../src/art.js';

test('كل سيرفر له إعداداته', async () => {
  const [color, price, first] = [C.accent, ITEMS.r_shield.price, WORDS[0]];
  apply('A', { theme: { accent: '#111111' }, items: { r_shield: { price: 99 } }, lists: { words: ['ألف'] }, spy: { x: ['y'] } });
  await inGuild('A', async () => {
    await new Promise(r => setTimeout(r, 5));
    assert.equal(C.accent, '#111111');
    assert.equal(ITEMS.r_shield.price, 99);
    assert.deepEqual([...WORDS], ['ألف']);
    assert.deepEqual(WORDS.map(w => w), ['ألف']);
    assert.deepEqual(Object.keys(SPY), ['x']);
  });
  inGuild('B', () => assert.deepEqual([C.accent, ITEMS.r_shield.price, WORDS[0]], [color, price, first]));
  assert.equal(WORDS[0], first);
});

test('نقل البيانات القديمة', () => {
  const db = { scores: { A: {} }, settings: { B: {} }, admins: ['1'], config: { status: 's', rpsDaily: 9 } };
  assert.equal(migrateGuilds(db), true);
  assert.deepEqual(db.configs, { A: { rpsDaily: 9 }, B: { rpsDaily: 9 } });
  assert.deepEqual(db.admins, { A: ['1'], B: ['1'] });
  assert.equal(db.status, 's');
  db.configs.A.rpsDaily = 1;
  assert.equal(db.configs.B.rpsDaily, 9);
  assert.equal(migrateGuilds(db), false);
});
