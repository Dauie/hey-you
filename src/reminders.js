export const itemKey = (id) => `reminder:${id}`;
export const sentKey = (id) => `sent:${id}`;
export const reminders = (data) => Object.entries(data)
  .filter(([key, item]) => key.startsWith('reminder:') && validReminder(item) && key === itemKey(item.id))
  .map(([, item]) => item);
export const withReminderLock = (work) => navigator.locks.request('reminders', work);

export function sameReminder(left, right) {
  return !!left && !!right && Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every((key) => Object.hasOwn(right, key) && left[key] === right[key]);
}
export const localDate = (date = new Date()) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-');
export const localTime = (date) =>
  [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');
export const atLocal = (date, time = '12:00') => new Date(`${date}T${time}:00`);

export function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '0001-01-01') return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(`${date}T`);
}

export const validTime = (time) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export function validReminder(item) {
  return !!item && typeof item.id === 'string' && !!item.id && typeof item.text === 'string' &&
    validDate(item.date) && validTime(item.time) &&
    (item.birthday == null || (typeof item.birthday === 'string' && validDate(`2000-${item.birthday}`))) &&
    [0, 7].includes(item.lead ?? 0) &&
    (item.snoozeDate == null || validDate(item.snoozeDate)) &&
    (item.snoozeTime == null || validTime(item.snoozeTime)) && Number.isFinite(+dueAt(item));
}
export function shiftDays(date, days) {
  const shifted = atLocal(date);
  shifted.setDate(shifted.getDate() + days);
  return localDate(shifted);
}

function birthdayInYear(monthDay, year) {
  const [month, day] = monthDay.split('-').map(Number);
  return localDate(new Date(year, month - 1, Math.min(day, new Date(year, month, 0).getDate()), 12));
}

export function nextBirthday(monthDay, today = localDate()) {
  const year = +today.slice(0, 4);
  const candidate = birthdayInYear(monthDay, year);
  return candidate >= today ? candidate : birthdayInYear(monthDay, year + 1);
}

function occurrenceDate(item) {
  return item.lead ? shiftDays(item.date, -item.lead) : item.date;
}

export function dueAt(item) {
  return atLocal(item.snoozeDate ?? occurrenceDate(item), item.snoozeTime ?? item.time);
}

export function timeExists(date, time) {
  const parsed = atLocal(date, time);
  return localDate(parsed) === date && localTime(parsed) === time;
}

export function scheduleTimeExists(item) {
  return timeExists(occurrenceDate(item), item.time) &&
    (!item.snoozeDate || timeExists(item.snoozeDate, item.snoozeTime ?? item.time));
}

export function dueKey(item) {
  return `${item.date}|${item.time}|${item.lead ?? 0}|${item.snoozeDate ?? ''}|${item.snoozeTime ?? ''}`;
}

export function complete(item, today = localDate()) {
  if (!item.birthday) return null;
  const start = Math.max(+item.date.slice(0, 4) + 1, +today.slice(0, 4));
  for (let year = start; year <= 9999; year++) {
    const date = birthdayInYear(item.birthday, year);
    if (shiftDays(date, -(item.lead ?? 0)) >= today) return { ...item, date, snoozeDate: null, snoozeTime: null };
  }
  throw new RangeError('The next birthday is outside the supported date range.');
}

export function scheduledBirthday(item, today) {
  const date = nextBirthday(item.birthday, today);
  const next = { ...item, date };
  return shiftDays(date, -(item.lead ?? 0)) < today ? complete(next, today) : next;
}

export function editSchedule(item, date, time, today = localDate()) {
  if (item.birthday) {
    if (date === item.date) {
      return time === item.time ? item : { ...item, time, snoozeTime: item.snoozeDate ? time : null };
    }
    return scheduledBirthday({ ...item, time, birthday: date.slice(5), snoozeDate: null, snoozeTime: null }, today);
  }
  if (date === (item.snoozeDate ?? item.date) && time === (item.snoozeTime ?? item.time)) return item;
  return { ...item, date, time, snoozeDate: null, snoozeTime: null };
}

export function safePage(value = '') {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function escapeText(text) {
  return text.replaceAll('\\', '\\\\').replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function stamp(date) {
  const year = date.getUTCFullYear();
  if (!Number.isInteger(year) || year < 1 || year > 9999) throw new RangeError('Calendar UTC year is out of range.');
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}
const encoder = new TextEncoder();

function fold(line) {
  const lines = [];
  let part = '';
  let size = 0;
  for (const char of line) {
    const width = encoder.encode(char).length;
    if (size + width > 75) {
      lines.push(part);
      part = ' ';
      size = 1;
    }
    part += char;
    size += width;
  }
  lines.push(part);
  return lines.join('\r\n');
}

export function unchangedSelection(selected, current) {
  const byId = new Map(current.map((item) => [item.id, item]));
  return selected.filter((item) => sameReminder(item, byId.get(item.id)));
}

export const calendarEvent = (item, includeDetails, now) => calendarEvents([item], includeDetails, now);

export function calendarTitle(item, includeDetails, privateTitle = 'Personal reminder') {
  // RFC 5545 permits tabs and encodes line breaks as TEXT escapes.
  const title = includeDetails ? item.text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') : '';
  return title.trim() ? title : privateTitle;
}

export function calendarEvents(items, includeDetails = true, now = new Date(), privateTitle) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hey You//Reminder//EN',
    ...items.flatMap((item) => calendarEntry(item, includeDetails, now, privateTitle)),
    'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

function calendarEntry(item, includeDetails, now, privateTitle) {
  const start = dueAt(item);
  const summary = calendarTitle(item, includeDetails, privateTitle);
  return [
    'BEGIN:VEVENT', `UID:${item.id}-${stamp(start)}@thought-of-you.local`,
    `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, 'DURATION:PT10M',
    'TRANSP:TRANSPARENT', 'CLASS:PRIVATE', `SUMMARY:${escapeText(summary)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${escapeText(summary)}`,
    'END:VALARM', 'END:VEVENT',
  ];
}
