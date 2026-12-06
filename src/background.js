import { extension } from './browser.js';
import { dueKey, sentKey, withReminderLock } from './reminders.js';
import { dueReminders, MOTION_KEY, newDueReminders, reminderDestination, shouldNudge } from './toolbar.js';

import { counted, number } from './i18n.js';

const alarm = 'check-reminders';
const notice = 'personal-reminders';
const sessionKey = 'toolbar:session';
const retryKey = 'notifications:retry';
const icons = {
  rest: { 16: 'icon-16.png', 32: 'icon-32.png' },
  perk: { 16: 'icon-perk-16.png', 32: 'icon-perk-32.png' },
  ready: { 16: 'icon-ready-16.png', 32: 'icon-ready-32.png' },
};
let pending = Promise.resolve();
let iconState;
let delivered = {};

async function setIcon(state) {
  if (iconState === state) return;
  await extension.action.setIcon({ path: icons[state] });
  iconState = state;
}

async function updateToolbar(due, nudge) {
  const count = due.length;
  const steady = count ? 'ready' : 'rest';
  await extension.action.setTitle({ title: count ? counted('toolbarReady', count) : 'Hey You' });
  await extension.action.setBadgeBackgroundColor({ color: '#762b51' });
  if (nudge) {
    try {
      await setIcon('perk');
      await new Promise((resolve) => setTimeout(resolve, 360));
    } catch (error) {
      console.error(error);
    }
  }
  await extension.action.setBadgeText({ text: count > 99 ? '99+' : count ? number(count) : '' });
  await setIcon(steady);
}

async function checkToolbar(data, allowMotion) {
  const session = await extension.storage.session.get(sessionKey);
  const now = Date.now();
  const due = dueReminders(data, now);
  const fresh = newDueReminders(due, data);
  const pulsed = new Set(session[sessionKey] ?? []);
  const occurrence = (item) => `${item.id}:${dueKey(item)}`;
  const candidates = fresh.filter((item) => !pulsed.has(occurrence(item)));
  const nudge = shouldNudge(candidates, now, sessionKey in session, allowMotion, data[MOTION_KEY]);
  if (nudge) for (const item of candidates) pulsed.add(occurrence(item));
  const retained = due.map(occurrence).filter((key) => pulsed.has(key));
  if (!(sessionKey in session) || nudge || retained.length !== pulsed.size) {
    await extension.storage.session.set({ [sessionKey]: retained });
  }
  await updateToolbar(due, nudge);
}

async function checkNotifications() {
  await withReminderLock(async () => {
    const data = await extension.storage.local.get(null);
    const retry = (await extension.storage.session.get(retryKey).catch(() => ({})))[retryKey];
    const due = dueReminders(data);
    const markers = (items) => Object.fromEntries(items.map((item) => [sentKey(item.id), dueKey(item)]));
    const previous = { ...retry, ...delivered };
    delivered = markers(newDueReminders(due, data).filter((item) => previous[sentKey(item.id)] === dueKey(item)));
    const fresh = newDueReminders(due, { ...data, ...delivered });
    if (!due.length) await extension.notifications.clear(notice);
    if (fresh.length) {
      await extension.notifications.create(notice, {
        type: 'basic',
        iconUrl: 'icon.png',
        title: 'Hey You',
        message: counted('notice', due.length),
      });
      Object.assign(delivered, markers(fresh));
    }
    if (Object.keys(delivered).length) {
      try {
        await extension.storage.local.set(delivered);
        delivered = {};
      } catch (error) {
        await extension.storage.session.set({ [retryKey]: delivered }).catch(console.error);
        throw error;
      }
    }
    if (retry) await extension.storage.session.remove(retryKey);
  });
}

function enqueue(work) {
  pending = pending.then(work).catch(console.error);
}

function queueCheck(allowMotion = false) {
  enqueue(async () => {
    const data = await extension.storage.local.get(null);
    await Promise.all([
      checkToolbar(data, allowMotion).catch(console.error),
      checkNotifications().catch(console.error),
    ]);
  });
}

async function ensureAlarm() {
  if (!(await extension.alarms.get(alarm))) await extension.alarms.create(alarm, { periodInMinutes: 0.5 });
}

extension.runtime.onInstalled.addListener(() => queueCheck());
extension.runtime.onStartup.addListener(() => queueCheck());
extension.alarms.onAlarm.addListener((event) => {
  if (event.name === alarm) queueCheck(true);
});
extension.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Object.keys(changes).some((key) => key.startsWith('reminder:'))) queueCheck(true);
});
extension.notifications.onClicked.addListener((id) => {
  if (id !== notice) return;
  enqueue(async () => {
    const due = dueReminders(await extension.storage.local.get(null));
    if (due.length) await extension.tabs.create({ url: extension.runtime.getURL(reminderDestination(due)) });
    await extension.notifications.clear(notice);
  });
});
void ensureAlarm().catch(console.error);
