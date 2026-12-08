import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calendarEvent, calendarEvents, complete, dueAt, dueKey, editSchedule, itemKey, localDate, localTime,
  nextBirthday, reminders, safePage, sameReminder, scheduledBirthday, scheduleTimeExists, shiftDays,
  timeExists, unchangedSelection, validDate, validReminder,
} from '../src/reminders.js';

const birthday = {
  id: '123', date: '2027-01-03', birthday: '01-03', time: '18:00', lead: 7,
  text: 'Plan for Maya’s birthday', url: 'https://example.com/private',
};

test('Birthday prep can fall in the previous year', () => {
  assert.equal(localDate(dueAt(birthday)), '2026-12-27');
  assert.equal(localTime(dueAt(birthday)), '18:00');
  assert.equal(complete(birthday, '2027-01-01').date, '2028-01-03');
  assert.equal(complete(birthday, '2030-12-28').date, '2032-01-03');
});

test('February 29 birthdays use the last day of February', () => {
  assert.equal(nextBirthday('02-29', '2027-01-01'), '2027-02-28');
  assert.equal(nextBirthday('02-29', '2027-03-01'), '2028-02-29');
});

test('Snooze overrides the date and resets on completion', () => {
  const item = { ...birthday, snoozeDate: '2026-12-30', snoozeTime: '12:00' };
  assert.equal(localDate(dueAt(item)), '2026-12-30');
  assert.equal(localTime(dueAt(item)), '12:00');
  assert.notEqual(dueKey(item), dueKey(birthday));
  assert.equal(complete(item, '2026-12-30').snoozeDate, null);
  assert.equal(complete({ ...item, birthday: null }), null);
});

test('A text-only edit keeps a snooze and the original reminder date', () => {
  const item = { ...birthday, birthday: null, lead: 0, snoozeDate: '2027-01-10', snoozeTime: '12:00' };
  assert.deepEqual(editSchedule(item, '2027-01-10', '12:00'), item);
  const moved = editSchedule(item, '2027-01-10', '13:00');
  assert.equal(moved.date, '2027-01-10');
  assert.equal(moved.time, '13:00');
  assert.equal(moved.snoozeDate, null);
});

test('A text-only edit keeps a February 29 birthday, its overdue date, and its snooze', () => {
  const item = { ...birthday, birthday: '02-29', date: '2027-02-28', lead: 0, snoozeDate: '2027-03-01', snoozeTime: '18:00' };
  assert.deepEqual(editSchedule(item, item.date, item.time, '2027-03-03'), item);
  const newTime = editSchedule(item, item.date, '10:00', '2027-03-03');
  assert.equal(newTime.birthday, '02-29');
  assert.equal(newTime.date, '2027-02-28');
  assert.equal(newTime.snoozeDate, '2027-03-01');
  assert.equal(newTime.snoozeTime, '10:00');
  const rescheduled = editSchedule(item, '2027-03-02', item.time, '2027-03-03');
  assert.equal(rescheduled.birthday, '03-02');
  assert.equal(rescheduled.date, '2028-03-02');
  assert.equal(rescheduled.snoozeDate, null);
});

test('Birthday prep skips an elapsed prep date without skipping the birthday itself', () => {
  const item = { ...birthday, birthday: '01-03' };
  assert.equal(scheduledBirthday(item, '2026-12-28').date, '2028-01-03');
  assert.equal(scheduledBirthday({ ...item, lead: 0 }, '2026-12-28').date, '2027-01-03');
});

test('An invalid or mismatched record does not interrupt the reminder list', () => {
  const unreadable = { ...birthday, id: 'bad', date: '10000-01-02' };
  assert.equal(validDate('10000-01-02'), false);
  assert.equal(validDate('2027-02-29'), false);
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(validReminder({ ...birthday, time: '24:00' }), false);
  assert.deepEqual(reminders({
    [itemKey('bad')]: unreadable, [itemKey('null')]: null,
    [itemKey('mismatch')]: birthday, [itemKey(birthday.id)]: birthday,
  }), [birthday]);
});

test('Older prototype records keep valid early years', () => {
  const legacy = { ...birthday, birthday: null, lead: 0, date: '0099-12-31' };
  assert.equal(validDate('0001-01-01'), true);
  assert.equal(validDate('0000-01-01'), false);
  assert.deepEqual(reminders({ [itemKey(legacy.id)]: legacy }), [legacy]);
  assert.equal(localDate(dueAt(legacy)), legacy.date);
});

test('A stale record does not match a changed or removed reminder', () => {
  assert.equal(sameReminder({ ...birthday }, birthday), true);
  assert.equal(sameReminder({ ...birthday, time: '09:00' }, birthday), false);
  assert.equal(sameReminder(undefined, birthday), false);
  assert.equal(sameReminder({ ...birthday, snoozeDate: '2027-01-04' }, birthday), false);
});

function useTimeZone(t, zone) {
  const previous = process.env.TZ;
  process.env.TZ = zone;
  t.after(() => {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  });
}

test('New schedules reject clock gaps and accept the first occurrence of a repeated time', (t) => {
  useTimeZone(t, 'America/New_York');
  assert.equal(timeExists('2027-03-14', '02:30'), false);
  assert.equal(timeExists('2027-03-14', '03:30'), true);
  const gap = { ...birthday, lead: 0, date: '2027-03-14', time: '02:30' };
  assert.equal(scheduleTimeExists(gap), false);
  assert.equal(validReminder(gap), true, 'Existing reminders must remain readable');
  assert.equal(scheduleTimeExists({ ...gap, date: '2027-03-21', lead: 7 }), false);
  assert.equal(scheduleTimeExists({ ...gap, date: '2027-03-12', snoozeDate: gap.date }), false);
  assert.equal(timeExists('2027-11-07', '01:30'), true);
  assert.equal(dueAt({ ...gap, date: '2027-11-07', time: '01:30' }).toISOString(), '2027-11-07T05:30:00.000Z');
});

test('Calendar timestamps reject UTC years outside the supported range', (t) => {
  useTimeZone(t, 'America/New_York');
  const lastDay = { ...birthday, date: '9999-12-31', time: '23:30', lead: 0 };
  assert.equal(validReminder(lastDay), true);
  assert.throws(() => calendarEvents([birthday, lastDay]), RangeError);
  for (const now of [new Date('+010000-01-01T00:00:00Z'), new Date('0000-12-31T23:59:00Z')]) {
    assert.throws(() => calendarEvent(birthday, false, now), RangeError);
  }
  assert.match(calendarEvent(birthday, false, new Date('0001-01-01T00:00:00Z')), /DTSTAMP:00010101T000000Z/);
});

const follow = { id: 'repeat-1', text: 'Call Maya', kind: 'follow', date: '2027-01-29', time: '18:00' };
const repeating = (date, frequency) => editSchedule({ ...follow, date }, date, follow.time, date, frequency);

test('One-time reminders stay one-time and birthdays keep their own schedule', () => {
  assert.equal(complete(follow), null);
  assert.equal(editSchedule(follow, follow.date, follow.time), follow);
  assert.equal(editSchedule(birthday, birthday.date, birthday.time, birthday.date, 'daily'), birthday);
  assert.equal(validReminder({ ...birthday, repeat: 'weekly' }), false);
  assert.equal(validReminder({ ...follow, repeat: 'sometimes' }), false);
  assert.equal(validReminder({ ...follow, repeat: 'monthly', repeatDay: 0 }), false);
});

test('Done or Skip advances once, even early, without replaying missed alerts', () => {
  const daily = repeating('2027-02-01', 'daily');
  assert.equal(complete(daily, at('2027-01-31T08:00')).date, '2027-02-02');
  assert.equal(complete(daily, at('2027-02-05T17:59')).date, '2027-02-05');
  assert.equal(complete(daily, at('2027-02-05T18:00')).date, '2027-02-06');
  const friday = repeating('2027-01-29', 'weekly');
  const snoozed = { ...friday, snoozeDate: '2027-02-06', snoozeTime: '08:00' };
  assert.equal(complete(snoozed, at('2027-02-01T09:00')).date, '2027-02-12');
  const next = complete(snoozed, at('2027-02-06T09:00'));
  assert.equal(next.date, '2027-02-12');
  assert.equal(next.snoozeDate, null);
  assert.equal(next.time, '18:00');
  assert.equal(next.id, friday.id);
  assert.notEqual(dueKey(next), dueKey(snoozed));
});

function at(local) { return new Date(local + ':00'); }

test('Monthly and yearly schedules restore the original day after a short month', () => {
  const jan = repeating('2027-01-31', 'monthly');
  const feb = complete(jan, jan.date);
  assert.equal(feb.date, '2027-02-28');
  assert.equal(complete(feb, feb.date).date, '2027-03-31');
  assert.equal(complete(jan, at('2028-02-28T23:00')).date, '2028-02-29');
  const leap = repeating('2028-02-29', 'yearly');
  const next = complete(leap, leap.date);
  assert.equal(next.date, '2029-02-28');
  assert.equal(complete(next, at('2032-02-28T20:00')).date, '2032-02-29');
  assert.equal(complete(repeating('0099-01-31', 'monthly'), '0099-02-01').date, '0099-02-28');
  assert.throws(() => complete(repeating('9999-12-31', 'yearly'), '9999-12-31'), RangeError);
});

test('Editing a series preserves its anchor unless the date or frequency changes', () => {
  const feb = complete(repeating('2027-01-31', 'monthly'), '2027-01-31');
  const snoozed = { ...feb, snoozeDate: '2027-03-02', snoozeTime: '18:00' };
  assert.equal(editSchedule(snoozed, snoozed.snoozeDate, '18:00'), snoozed);
  const clock = editSchedule(snoozed, snoozed.snoozeDate, '09:00');
  assert.equal(clock.snoozeTime, '09:00');
  assert.equal(complete(clock, '2027-03-03').date, '2027-03-31');
  const changed = editSchedule(clock, '2027-03-12', '09:00');
  assert.equal(complete(changed, changed.date).date, '2027-04-12');
  const weekly = editSchedule(clock, clock.snoozeDate, '09:00', '2027-03-01', 'weekly');
  assert.equal(complete(weekly, weekly.date).date, '2027-03-09');
  const once = editSchedule(weekly, weekly.date, weekly.time, weekly.date, '');
  assert.equal(complete(once), null);
  assert.ok(validReminder(once));
  assert.deepEqual(unchangedSelection([weekly], [once]), []);
});

test('Daily schedules cross a clock change and export only the current occurrence', (t) => {
  useTimeZone(t, 'America/New_York');
  const start = { ...repeating('2027-03-13', 'daily'), time: '02:30', url: 'https://example.com/private' };
  const gap = complete(start, start.date);
  assert.equal(gap.date, '2027-03-14');
  assert.equal(localTime(dueAt(gap)), '03:30');
  assert.equal(localTime(dueAt(complete(gap, gap.date))), '02:30');
  const ics = calendarEvent(gap);
  assert.equal(ics.match(/^BEGIN:VEVENT\r?$/gm)?.length, 1);
  assert.doesNotMatch(ics, /RRULE|https:/);
});

test('A clock gap across midnight does not hide a future daily occurrence', (t) => {
  useTimeZone(t, 'America/Nuuk');
  const item = { ...repeating('2027-03-26', 'daily'), time: '23:30' };
  const next = complete(item, at('2027-03-28T00:10'));
  assert.equal(next.date, '2027-03-27');
  assert.equal(localTime(dueAt(next)), '00:30');
});

test('Time edits on snoozed series check the effective occurrence', (t) => {
  useTimeZone(t, 'America/New_York');
  const item = { ...repeating('2027-03-14', 'weekly'), time: '01:30', snoozeDate: '2027-03-15', snoozeTime: '01:30' };
  const changed = editSchedule(item, item.snoozeDate, '02:30');
  assert.ok(scheduleTimeExists(changed));
  assert.equal(complete(changed, changed.snoozeDate).date, '2027-03-21');
  assert.equal(scheduleTimeExists({ ...changed, snoozeDate: null }), false);
});

test('Calendar selection keeps only unchanged selected reminders', () => {
  const edited = { ...birthday, id: 'edit' };
  const removed = { ...birthday, id: 'remove' };
  const unselected = { ...birthday, id: 'other' };
  const selected = [removed, birthday, edited];
  assert.deepEqual(unchangedSelection(selected, [unselected, { ...edited, time: '09:00' }, { ...birthday }]), [birthday]);
  assert.deepEqual(unchangedSelection(selected, []), []);
});

test('Local day arithmetic crosses daylight saving changes', () => {
  assert.equal(shiftDays('2027-03-14', 1), '2027-03-15');
  assert.equal(shiftDays('2027-11-07', -1), '2027-11-06');
});

test('Default event titles and alerts use the reminder text, never the attached URL', () => {
  const text = calendarEvent(birthday);
  assert.match(text, /SUMMARY:Plan for Maya’s birthday\r\n/);
  assert.match(text, /DESCRIPTION:Plan for Maya’s birthday\r\n/);
  assert.match(text, /BEGIN:VALARM\r\n/);
  assert.doesNotMatch(text, /https:|RRULE/);
  assert.ok(text.endsWith('END:VCALENDAR\r\n'));
});

test('Batch export puts selected events in one calendar without exposing private details', () => {
  const follow = { ...birthday, id: '456', text: 'Call Dad', lead: 0, birthday: null };
  const now = new Date('2026-01-01T00:00:00Z');
  const text = calendarEvents([birthday, follow], false, now);
  assert.equal((text.match(/^BEGIN:VCALENDAR\r$/gm) ?? []).length, 1);
  assert.equal((text.match(/^BEGIN:VEVENT\r$/gm) ?? []).length, 2);
  assert.equal((text.match(/^SUMMARY:Personal reminder\r$/gm) ?? []).length, 2);
  assert.equal((text.match(/^BEGIN:VALARM\r$/gm) ?? []).length, 2);
  assert.match(text, /UID:123-/);
  assert.match(text, /UID:456-/);
  assert.doesNotMatch(text, /Maya|Call Dad|https:|RRULE/);
  const detailed = calendarEvents([birthday, follow], undefined, now);
  assert.match(detailed, /SUMMARY:Plan for Maya’s birthday/);
  assert.match(detailed, /SUMMARY:Call Dad/);
  assert.doesNotMatch(detailed, /https:|RRULE/);
  assert.equal(calendarEvents([birthday], false, now), calendarEvent(birthday, false, now));
});

test('Event titles and alerts omit forbidden controls but preserve valid TEXT', () => {
  const controls = String.fromCharCode(...Array.from({ length: 32 }, (_, n) => n)
    .filter((n) => ![9, 10, 13].includes(n)), 127);
  const text = calendarEvent({ ...birthday, text: `Ask${controls}  Maya\t🌼\r\nabout Dad` });
  for (const field of ['SUMMARY', 'DESCRIPTION']) {
    assert.ok(text.includes(`\r\n${field}:Ask  Maya\t🌼\\nabout Dad\r\n`));
  }
  const empty = calendarEvent({ ...birthday, text: controls });
  assert.match(empty, /SUMMARY:Personal reminder\r\n/);
  assert.match(empty, /DESCRIPTION:Personal reminder\r\n/);
});

test('Canadian French calendar exports preserve saved text and localize private alerts', () => {
  const item = { ...birthday, text: 'Call Élodie · $1' };
  for (const details of [true, false]) {
    const result = calendarEvents([item], details, new Date(), 'Rappel personnel');
    for (const field of ['SUMMARY', 'DESCRIPTION']) {
      assert.ok(result.includes(`\r\n${field}:${details ? item.text : 'Rappel personnel'}\r\n`));
    }
    assert.ok(!result.includes(item.url));
    if (!details) assert.ok(!result.includes(item.text));
  }
});

test('Calendar text cannot add fields and folds long Unicode lines', () => {
  const item = { ...birthday, text: '🌼'.repeat(30) + ', Maya;\nATTENDEE:other@example.com' };
  const calendar = calendarEvent(item, true);
  const unfolded = calendar.replace(/\r\n /g, '');
  assert.ok(calendar.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(unfolded.includes('SUMMARY:' + '🌼'.repeat(30) + '\\, Maya\\;\\nATTENDEE:'));
  assert.doesNotMatch(unfolded, /\r\nATTENDEE:/);
});

test('Only web links can be attached', () => {
  assert.equal(safePage('javascript:alert(1)'), '');
  assert.equal(safePage('chrome://settings'), '');
  assert.equal(safePage('https://example.com/'), 'https://example.com/');
});
