import assert from 'node:assert/strict';
import test from 'node:test';
import { atLocal, dueKey, itemKey, sentKey } from '../src/reminders.js';
import { dueReminders, motionEnabled, newDueReminders, reminderDestination, shouldNudge } from '../src/toolbar.js';

const item = { id: 'one', text: 'Call Maya', date: '2028-02-20', time: '18:00' };
const now = atLocal(item.date, item.time).getTime();

test('Only due reminders count and a notification does not repeat for the same occurrence', () => {
  const later = { ...item, id: 'two', time: '18:01' };
  const data = { [itemKey(item.id)]: item, [itemKey(later.id)]: later, [sentKey(item.id)]: dueKey(item) };
  assert.deepEqual(dueReminders(data, now), [item]);
  assert.deepEqual(newDueReminders(dueReminders(data, now + 60_000), data), [later]);
  assert.deepEqual(newDueReminders([item], { [sentKey(item.id)]: 'earlier occurrence' }), [item]);
});

test('Only fresh due reminders nudge, and motion never starts on the first session check', () => {
  assert.equal(motionEnabled(), true);
  assert.equal(shouldNudge([item], now + 30_000, true, true), true);
  assert.equal(shouldNudge([item], now + 30_000, true, true, false), false);
  assert.equal(shouldNudge([item], now + 30_000, false, true), false);
  assert.equal(shouldNudge([item], now + 30_000, true, false), false);
  assert.equal(shouldNudge([item], now + 61_000, true, true), false);
  assert.equal(shouldNudge([], now, true, true), false);
});

test('A private notification routes by identifier only when exactly one reminder is due', () => {
  const one = { ...item, id: 'id?one&two', text: 'Private note' };
  const url = reminderDestination([one]);
  const route = new URLSearchParams(url.split('#')[1]);
  assert.equal(route.has('full'), true);
  assert.equal(route.get('reminder'), one.id);
  assert.doesNotMatch(url, /Private|note/);
  assert.doesNotMatch(reminderDestination([item, one]), /reminder=/);
});
