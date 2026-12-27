import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clan, decide, leaderOf } from '../src/clans.js';

test('الدخول بموافقة القائد', () => {
  const db = {};
  clan(db, 'g', 'a', 'create', 'نجوم');
  assert.ok(clan(db, 'g', 'b', 'join', 'نجوم').request);
  assert.equal(db.clans.g[0].members.length, 1);
  assert.equal(decide(db, 'g', 'b', 'b', true).ok, false); // غير القائد
  assert.equal(decide(db, 'g', 'a', 'b', true).ok, true);
  assert.deepEqual(db.clans.g[0].members, ['a', 'b']);
});

test('الرفض والطرد والقيادة والحذف', () => {
  const db = { clans: { g: [{ name: 'قديمة', members: ['a', 'b'], wins: 3 }] } };
  assert.equal(leaderOf(db.clans.g[0]), 'a');
  clan(db, 'g', 'c', 'join', 'قديمة');
  decide(db, 'g', 'a', 'c', false);
  assert.match(clan(db, 'g', 'c', 'join', 'قديمة'), /بعد يوم/);
  assert.match(clan(db, 'g', 'b', 'kick', '', { target: 'a' }), /للقائد/);
  clan(db, 'g', 'a', 'leave');
  assert.equal(leaderOf(db.clans.g[0]), 'b');
  assert.match(clan(db, 'g', 'x', 'delete', 'قديمة'), /للإدارة/);
  clan(db, 'g', 'x', 'delete', 'قديمة', { admin: true });
  assert.equal(db.clans.g.length, 0);
});
