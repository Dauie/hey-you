import { dueAt, dueKey, reminders, sentKey } from './reminders.js';

export const MOTION_KEY = 'appearance:toolbar-motion';
export const motionEnabled = (value) => value !== false;
export const dueReminders = (data, now = Date.now()) => reminders(data)
  .filter((item) => dueAt(item).getTime() <= now);
export const newDueReminders = (items, data) => items.filter((item) => data[sentKey(item.id)] !== dueKey(item));

export function shouldNudge(fresh, time, sessionReady, allowed, preference) {
  return sessionReady && allowed && motionEnabled(preference) &&
    fresh.some((item) => time - dueAt(item).getTime() <= 60_000);
}

export function reminderDestination(items) {
  const route = new URLSearchParams({ full: '', ready: '' });
  if (items.length === 1) route.set('reminder', items[0].id);
  return 'popup.html#' + route.toString();
}
