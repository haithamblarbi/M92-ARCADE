import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeDeck } from '../src/deck.js';
import { advance, missions, season } from '../src/progress.js';
import { line3, wordleMarks } from '../src/party.js';

test('ما يتكرر السؤال لين تخلص القائمة', () => {
  const draw = makeDeck({}, () => {}), list = ['a', 'b', 'c'];
  assert.equal(new Set([draw('x', list), draw('x', list), draw('x', list)]).size, 3);
  assert.ok(list.includes(draw('x', list)));
});

test('المهام تطلع وحدة وحدة ولها حد يومي', () => {
  const db = {}, now = new Date('2026-12-27T10:00:00Z');
  let finished = 0;
  for (let k = 0; k < 12; k++) {
    const { daily } = missions(db, 'g', 'u', { now });
    if (!daily.task) break;
    const done = advance(db, 'g', 'u', daily.task.type, daily.task.goal, { game: daily.task.game, now }).filter(x => !x.weekly);
    assert.equal(done.length, 1);
    finished++;
  }
  assert.equal(finished, 5);
});

test('خط التوصيل الفائز', () => {
  const cells = Array(20).fill(0);
  for (const n of [15, 11, 7]) cells[n] = 1;
  assert.deepEqual(line3(cells, 7).sort((a, b) => a - b), [7, 11, 15]);
  cells[7] = 2;
  assert.equal(line3(cells, 11), null);
});

test('بطل الموسم ينحفظ مع بداية الشهر', () => {
  const db = {};
  season(db, 'g', new Date('2026-12-30')).u = 7;
  assert.deepEqual(season(db, 'g', new Date('2027-01-01')), {});
  assert.equal(db.champions.g.user, 'u');
});

test('ألوان وردل مع تكرار الحروف', () => {
  assert.deepEqual(wordleMarks([...'ببببا'], [...'ابتثج']), [0, 2, 0, 0, 1]);
});

test('حجرة ورقة مقص: مين يغلب', async () => {
  process.env.M92_TEST = '1';
  const { rpsWinner } = await import('../src/index.js');
  assert.equal(rpsWinner('rock', 'scissors'), 0);
  assert.equal(rpsWinner('rock', 'paper'), 1);
  assert.equal(rpsWinner('paper', 'paper'), -1);
});
