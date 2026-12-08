import {
  calendarEvents, calendarTitle, complete, dueAt, dueKey, editSchedule, itemKey, localDate, reminders,
  safePage, sameReminder, scheduledBirthday, scheduleTimeExists, sentKey, shiftDays,
  unchangedSelection, validDate, validReminder, validTime, withReminderLock,
} from './reminders.js';
import { extension } from './browser.js';
import { normalizeTheme, THEMES, THEME_KEY } from './themes.js';
import { motionEnabled, MOTION_KEY } from './toolbar.js';

import { counted, localizePage, msg, number, uiLocale } from './i18n.js';

const $ = (selector) => document.querySelector(selector);
const form = $('#capture');
const kindSelect = form.elements.kind;
const repeatSelect = $('#repeat');
const scheduleToggle = $('#schedule-toggle');
const scheduleFields = $('#schedule-fields');
const input = $('#text');
const date = $('#date');
const time = $('#time');
const list = $('#list');
const readyList = $('#ready-list');
const motion = $('#toolbar-motion');
const dialog = $('#calendar');
const exportCalendar = $('#export-calendar');
const calendarList = $('#calendar-list');
const calendarDownload = $('#calendar-download');
const settings = $('#settings');
const save = $('#save');
const prep = $('#prep');
let page = '';
let editing;
let calendarItems = [];
let calendarPending;
let calendarReturnId;
let renderVersion = 0;
let dueTimer;
let initialFocus = true;
const route = new URLSearchParams(location.hash.slice(1));
const destination = route.get('reminder');

if (route.has('full')) document.documentElement.dataset.view = 'page';

function kind() {
  return kindSelect.value;
}

function setScheduleExpanded(expanded) {
  scheduleFields.hidden = !expanded;
  scheduleToggle.setAttribute('aria-expanded', String(expanded));
}

function captureSchedules(original, type, dateValue, timeValue, today, addPrep, repeat) {
  if (original) return [editSchedule(original, dateValue, timeValue, today, repeat)];
  const birthday = type === 'birthday' ? dateValue.slice(5) : null;
  const base = { kind: type, date: dateValue, time: timeValue, birthday, lead: 0 };
  if (!birthday) return [editSchedule(base, dateValue, timeValue, today, repeat)];
  const schedules = [scheduledBirthday(base, today)];
  if (addPrep) schedules.push(scheduledBirthday({ ...base, lead: 7 }, today));
  return schedules;
}

function repeatSummary(when, item) {
  if (!item.repeat) return when;
  const frequency = repeatSelect.querySelector(`option[value="${item.repeat}"]`).textContent;
  return msg('repeatSchedule', [item.snoozeDate ? msg('snoozedUntil', when) : when, frequency]);
}

function showSchedule() {
  if (!validDate(date.value) || !validTime(time.value)) {
    scheduleToggle.textContent = msg('chooseDateTime');
    return;
  }
  const today = localDate();
  const schedules = captureSchedules(editing, kind(), date.value, time.value, today, prep.checked, repeatSelect.value);
  const [item] = schedules;
  if ((!editing || dueKey(editing) !== dueKey(item)) && schedules.some((entry) => !scheduleTimeExists(entry))) {
    scheduleToggle.textContent = msg('chooseOtherTime');
    return;
  }
  const scheduled = dueAt(item);
  const dayValue = localDate(scheduled);
  const day = dayValue === today ? msg('today') : dayValue === shiftDays(today, 1) ? msg('tomorrow')
    : new Intl.DateTimeFormat(uiLocale, { dateStyle: 'medium' }).format(scheduled);
  const clock = new Intl.DateTimeFormat(uiLocale, { timeStyle: 'short' }).format(scheduled);
  scheduleToggle.textContent = repeatSummary(`${day} · ${clock}`, item);
}

function showKind(resetDate = false) {
  const birthday = kind() === 'birthday';
  $('#quick').hidden = birthday;
  $('#repeat-row').hidden = birthday;
  $('#prep-row').hidden = !birthday || !!editing;
  $('#link-row').hidden = birthday || !(editing?.url || page);
  $('#link-label').textContent = editing?.url ? msg('keepPage') : msg('attachPage');
  $('#text-label').textContent = birthday ? msg('birthdayPrompt') : msg('reminderPrompt');
  $('#date-label').textContent = birthday ? msg('birthdayDate') : msg('newDateLabel');
  input.placeholder = birthday ? msg('exampleName') : kind() === 'promise' ? msg('promiseExample') : msg('followExample');
  if (resetDate && !editing) {
    date.value = birthday ? '' : shiftDays(localDate(), 1);
    setScheduleExpanded(birthday);
  }
  showSchedule();
}

function status(message) {
  $('#error').hidden = true;
  $('#status').textContent = message;
}

class ReminderInputError extends Error {}

function run(work) {
  void Promise.resolve().then(work).catch((error) => {
    const message = error instanceof ReminderInputError ? error.message
      : error instanceof RangeError ? msg('dateRangeError') : msg('generalError');
    if (!(error instanceof ReminderInputError)) console.error(error);
    const alert = $('#error');
    alert.textContent = message;
    alert.hidden = false;
    alert.scrollIntoView({ block: 'nearest' });
  });
}

async function saveItems(items, expected) {
  if (items.some((item) => !validReminder(item))) throw new RangeError('Invalid reminder schedule');
  await withReminderLock(async () => {
    if (expected) {
      const key = itemKey(expected.id);
      const stored = (await extension.storage.local.get(key))[key];
      if (!stored) {
        throw new ReminderInputError(editing?.id === expected.id
          ? msg('removedEditing')
          : msg('removedElsewhere'));
      }
      if (!sameReminder(stored, expected)) {
        throw new ReminderInputError(msg('changedElsewhere'));
      }
    }
    if (items.length) await extension.storage.local.set(Object.fromEntries(items.map((item) => [itemKey(item.id), item])));
    else if (expected) await extension.storage.local.remove([itemKey(expected.id), sentKey(expected.id)]);
  });
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function applyTheme(id) {
  const theme = normalizeTheme(id);
  document.documentElement.dataset.theme = theme;
  settings.querySelector(`input[value="${theme}"]`).checked = true;
}

function setupThemes() {
  for (const theme of THEMES) {
    const label = element('label');
    const input = element('input');
    input.type = 'radio';
    input.name = 'theme';
    input.value = theme.id;
    const preview = element('span');
    preview.className = 'theme-preview';
    preview.setAttribute('aria-hidden', 'true');
    preview.dataset.theme = theme.id;
    label.append(input, preview, element('span', msg('theme_' + theme.id.replaceAll('-', '_'))));
    $(`#${theme.group}-themes`).append(label);
  }
  $('#open-settings').addEventListener('click', () => {
    $('#settings-error').hidden = true;
    settings.showModal();
  });
  motion.addEventListener('change', async () => {
    const error = $('#settings-error');
    const selected = motion.checked;
    error.hidden = true;
    try {
      await extension.storage.local.set({ [MOTION_KEY]: selected });
    } catch (failure) {
      console.error(failure);
      if (motion.checked === selected) motion.checked = !selected;
      error.hidden = false;
    }
  });
  settings.addEventListener('change', async (event) => {
    if (event.target.name !== 'theme') return;
    const error = $('#settings-error');
    const previous = document.documentElement.dataset.theme;
    const selected = event.target.value;
    error.hidden = true;
    applyTheme(selected);
    try {
      await extension.storage.local.set({ [THEME_KEY]: selected });
    } catch (failure) {
      console.error(failure);
      if (document.documentElement.dataset.theme === selected) applyTheme(previous);
      error.hidden = false;
    }
  });
  applyTheme();
  run(async () => {
    const data = await extension.storage.local.get([THEME_KEY, MOTION_KEY]);
    applyTheme(data[THEME_KEY]);
    motion.checked = motionEnabled(data[MOTION_KEY]);
  });
}

function action(key, item, work) {
  const label = msg(key);
  const button = element('button', label);
  button.type = 'button';
  button.dataset.reminderControl = key;
  button.setAttribute('aria-label', msg('actionName', [label, item.text]));
  button.addEventListener('click', () => run(work));
  return button;
}

function reset() {
  editing = undefined;
  form.reset();
  kindSelect.disabled = false;
  save.textContent = msg('saveReminder');
  $('#capture-title').textContent = msg('captureTitle');
  $('#cancel-edit').hidden = true;
  showKind(true);
}

function edit(item) {
  $('#error').hidden = true;
  editing = item;
  kindSelect.value = item.kind;
  repeatSelect.value = item.repeat ?? '';
  kindSelect.disabled = true;
  input.value = item.name ?? item.text;
  date.value = item.birthday ? item.date : item.snoozeDate ?? item.date;
  time.value = item.birthday ? item.time : item.snoozeTime ?? item.time;
  $('#link').checked = Boolean(item.url);
  showKind();
  setScheduleExpanded(true);
  save.textContent = msg('saveChanges');
  $('#capture-title').textContent = msg('editReminder');
  $('#cancel-edit').hidden = false;
  input.focus();
}

function focusReminders() {
  ($('#ready').hidden ? $('#list-title') : $('#ready-title')).focus();
}

function finish(item, message, remove = false) {
  return async () => {
    const next = remove ? null : complete(item);
    await saveItems(next ? [next] : [], item);
    if (editing?.id === item.id) reset();
    await render();
    focusReminders();
    status(message);
  };
}

async function loadReminders() {
  const data = await extension.storage.local.get(null);
  const items = reminders(data).sort((a, b) => dueAt(a) - dueAt(b));
  return { items, unreadable: Object.keys(data).filter((key) => key.startsWith('reminder:')).length > items.length };
}

async function render() {
  const version = ++renderVersion;
  const { items, unreadable } = await loadReminders();
  if (version !== renderVersion) return;
  $('#unreadable').hidden = !unreadable;
  exportCalendar.hidden = items.length === 0;
  const now = Date.now();
  const next = items.find((item) => dueAt(item).getTime() > now);
  const upcoming = next ? items.length - items.indexOf(next) : 0;
  const ready = items.length - upcoming;
  clearTimeout(dueTimer);
  if (next) dueTimer = setTimeout(() => run(render), Math.min(dueAt(next).getTime() - now, 2_147_483_647));
  $('#ready').hidden = ready === 0;
  $('#ready-count').textContent = number(ready);
  $('#upcoming').hidden = ready > 0 && upcoming === 0;
  $('#empty').hidden = items.length > 0;
  const count = $('#reminder-count');
  count.textContent = counted('reminderCount', upcoming);
  count.hidden = upcoming === 0;
  const openItems = new Set([...document.querySelectorAll('li details[open]')].map((node) => node.dataset.id));
  const focusedControl = document.activeElement?.dataset.reminderControl;
  const focusedId = document.activeElement?.closest('[data-reminder-id]')?.dataset.reminderId;
  const readyRows = document.createDocumentFragment();
  const upcomingRows = document.createDocumentFragment();
  let target;
  const detailFormat = new Intl.DateTimeFormat(uiLocale, { dateStyle: 'full', timeStyle: 'short' });
  const dateFormat = new Intl.DateTimeFormat(uiLocale, { dateStyle: 'medium' });
  const weekdayFormat = new Intl.DateTimeFormat(uiLocale, { weekday: 'short' });
  const dayFormat = new Intl.DateTimeFormat(uiLocale, { day: 'numeric' });
  const timeFormat = new Intl.DateTimeFormat(uiLocale, { timeStyle: 'short' });
  for (const item of items) {
    const li = element('li');
    li.dataset.reminderId = item.id;
    const when = dueAt(item);
    const due = when.getTime() <= now;
    const label = item.birthday ? item.lead ? msg('birthdayPrep') : msg('kindBirthday') : item.kind === 'promise' ? msg('promise') : msg('followUp');
    const more = element('details');
    more.dataset.id = item.id;
    const selected = initialFocus && due && item.id === destination;
    more.open = selected || openItems.has(item.id);
    const summary = element('summary');
    summary.className = 'reminder-summary';
    summary.dataset.reminderControl = 'summary';
    const dateBadge = element('time');
    dateBadge.dateTime = localDate(when);
    dateBadge.className = 'date-badge';
    dateBadge.append(element('span', weekdayFormat.format(when)), element('strong', dayFormat.format(when)));
    dateBadge.setAttribute('aria-hidden', 'true');
    const info = element('span');
    info.className = 'reminder-info';
    info.append(element('strong', item.text), element('span', label));
    const schedule = element('time', timeFormat.format(when));
    schedule.dateTime = when.toISOString();
    schedule.className = 'reminder-time';
    schedule.setAttribute('aria-label', detailFormat.format(when));
    schedule.title = detailFormat.format(when);
    const chevron = element('span', '›');
    chevron.className = 'chevron';
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(dateBadge, info, schedule, chevron);
    if (selected) target = summary;
    const panel = element('div');
    panel.className = 'reminder-details';
    const formattedDate = dateFormat.format(when);
    panel.append(element('p', item.birthday ? msg('yearlyDate', formattedDate) : repeatSummary(formattedDate, item)));
    if (safePage(item.url)) {
      const link = element('a', msg('openPage'));
      link.dataset.reminderControl = 'page';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noreferrer';
      panel.append(link);
    }
    const actions = element('div');
    actions.className = 'actions';
    const quickActions = element('div');
    quickActions.className = 'actions ready-actions';
    (due ? quickActions : actions).append(
      action('doneAction', item, finish(item, msg('markedDone'))),
      action('laterAction', item, async () => {
        const tomorrow = shiftDays(localDate(), 1);
        const base = shiftDays(localDate(when), 1);
        await saveItems([{ ...item, snoozeDate: base > tomorrow ? base : tomorrow, snoozeTime: item.snoozeTime ?? item.time }], item);
        await render();
        focusReminders();
        status(msg('movedLater'));
      }),
    );
    actions.append(
      action('calendarAction', item, () => openCalendar([item])),
      action('editAction', item, () => edit(item)),
      action(item.birthday ? 'skipYear' : item.repeat ? 'skipOccurrence' : 'skipAction', item, finish(item, msg(item.birthday ? 'skippedYear' : 'skipped'))),
    );
    if (item.birthday) actions.append(action('removeYearly', item, finish(item, msg('removedYearly'), true)));
    else if (item.repeat) actions.append(action('removeSeries', item, finish(item, msg('removedSeries'), true)));
    panel.append(actions);
    more.append(summary, panel);
    li.append(more);
    if (due) li.append(quickActions);
    if (item.id === focusedId) {
      const control = [...li.querySelectorAll('[data-reminder-control]')].find((node) => node.dataset.reminderControl === focusedControl);
      target = control && (control === summary || more.open || !more.contains(control)) ? control : summary;
    }
    (due ? readyRows : upcomingRows).append(li);
  }
  readyList.replaceChildren(readyRows);
  list.replaceChildren(upcomingRows);
  if (initialFocus) {
    initialFocus = false;
    if (target) target.focus();
    else if (route.has('ready') || ready) focusReminders();
    else input.focus();
  } else if (focusedId) {
    if (target) target.focus();
    else focusReminders();
  }
}

kindSelect.addEventListener('change', () => showKind(true));
repeatSelect.addEventListener('change', showSchedule);
date.addEventListener('input', showSchedule);
time.addEventListener('input', showSchedule);
prep.addEventListener('change', showSchedule);
scheduleToggle.addEventListener('click', () => {
  if (!scheduleFields.hidden && (!date.reportValidity() || !time.reportValidity())) return;
  setScheduleExpanded(scheduleFields.hidden);
});
$('#quick').addEventListener('click', (event) => {
  if (!event.target.dataset.days) return;
  date.value = shiftDays(localDate(), +event.target.dataset.days);
  showSchedule();
});
$('#cancel-edit').addEventListener('click', () => {
  reset();
  $('#error').hidden = true;
  input.focus();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = input.value.trim();
  if (!value || save.disabled) {
    input.focus();
    return;
  }
  const original = editing;
  const type = kind();
  const isBirthday = type === 'birthday';
  const dateValue = date.value;
  const timeValue = time.value;
  const url = !isBirthday && $('#link').checked ? original?.url || page : '';
  const addPrep = isBirthday && prep.checked && !original;
  const repeat = isBirthday ? '' : repeatSelect.value;
  save.disabled = true;
  run(async () => {
    try {
      if (!validDate(dateValue) || !validTime(timeValue)) throw new RangeError('Invalid reminder schedule');
      const today = localDate();
      const schedules = captureSchedules(original, type, dateValue, timeValue, today, addPrep, repeat);
      if ((!original || dueKey(original) !== dueKey(schedules[0])) && schedules.some((entry) => !scheduleTimeExists(entry))) {
        setScheduleExpanded(true);
        time.focus();
        throw new ReminderInputError(msg('skippedTime'));
      }
      const items = schedules.map((item) => ({
        ...item, id: original?.id ?? crypto.randomUUID(), url,
        ...(!isBirthday ? { name: null, text: value } : original && value === (original.name ?? original.text)
          ? { text: original.text } : { name: value, text: msg(item.lead ? 'planBirthday' : 'wishBirthday', value) }),
      }));
      await saveItems(items, original);
      if (editing === original) {
        reset();
        input.focus();
      }
      await render();
      status(msg('saved'));
    } finally {
      save.disabled = false;
    }
  });
});

function selectedCalendarItems() {
  if ($('#calendar-picker').hidden) return calendarItems;
  return [...calendarList.querySelectorAll('input:checked')].map((input) => calendarItems[Number(input.value)]);
}

function updateCalendarCount() {
  const selected = selectedCalendarItems();
  const count = selected.length;
  const preview = $('#title-preview');
  preview.hidden = !count;
  preview.textContent = count ? msg(count > 1 ? 'firstEventPreview' : 'eventPreview', calendarTitle(selected[0], $('#details').checked, msg('personalReminder'))) : '';
  $('#calendar-count').textContent = msg('selectedCount', [number(count), number(calendarItems.length)]);
  calendarDownload.disabled = count === 0 || calendarPending === calendarItems;
}

function fillCalendar(items, batch, checked = new Set()) {
  calendarItems = items;
  $('#calendar-title').textContent = batch ? msg('calendarBatch') : msg('calendarAdd');
  $('#calendar-picker').hidden = !batch;
  calendarList.replaceChildren();
  if (batch) {
    const format = new Intl.DateTimeFormat(uiLocale, { dateStyle: 'medium', timeStyle: 'short' });
    for (const [index, item] of items.entries()) {
      const li = element('li');
      const label = element('label');
      label.className = 'calendar-choice';
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.value = String(index);
      checkbox.checked = checked.has(item.id);
      const info = element('span', item.text);
      const when = dueAt(item);
      const time = element('time', format.format(when));
      time.dateTime = when.toISOString();
      info.append(time);
      label.append(checkbox, info);
      li.append(label);
      calendarList.append(li);
    }
  }
  updateCalendarCount();
  calendarList.scrollTop = 0;
}

function openCalendar(items, batch = false) {
  if (!items.length || dialog.open) return;
  calendarReturnId = batch ? undefined : items[0].id;
  $('#details').checked = true;
  fillCalendar(items, batch);
  $('#calendar-error').hidden = true;
  dialog.showModal();
}

function calendarError(message) {
  const alert = $('#calendar-error');
  alert.textContent = message;
  alert.hidden = false;
  alert.scrollIntoView({ block: 'nearest' });
}

exportCalendar.addEventListener('click', () => run(async () => openCalendar((await loadReminders()).items, true)));
calendarList.addEventListener('change', updateCalendarCount);
$('#calendar-titles').addEventListener('change', updateCalendarCount);
for (const [selector, checked] of [['#calendar-all', true], ['#calendar-clear', false]]) {
  $(selector).addEventListener('click', () => {
    for (const checkbox of calendarList.querySelectorAll('input')) checkbox.checked = checked;
    updateCalendarCount();
  });
}

function downloadCalendar(items, includeDetails) {
  const content = calendarEvents(items, includeDetails, new Date(), msg('personalReminder'));
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = element('a');
  link.href = url;
  link.download = 'hey-you.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('#calendar-cancel').addEventListener('click', () => dialog.close());
dialog.querySelector('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const snapshot = calendarItems;
  const selected = selectedCalendarItems();
  const includeDetails = $('#details').checked;
  if (!selected.length || calendarDownload.disabled) return;
  calendarPending = snapshot;
  updateCalendarCount();
  function stillSelected() {
    if (!dialog.open || snapshot !== calendarItems || $('#details').checked !== includeDetails) return false;
    const checked = selectedCalendarItems();
    return selected.length === checked.length && selected.every((item, i) => item === checked[i]);
  }
  try {
    await withReminderLock(async () => {
      if (!stillSelected()) return;
      const current = reminders(await extension.storage.local.get(selected.map((item) => itemKey(item.id))));
      if (!stillSelected()) return;
      const unchanged = unchangedSelection(selected, current);
      if (unchanged.length !== selected.length) {
        const choices = $('#calendar-picker').hidden ? current : (await loadReminders()).items;
        if (!stillSelected()) return;
        $('#private-title').checked = true;
        fillCalendar(choices, true, new Set(unchanged.map((item) => item.id)));
        calendarError(choices.length ? msg('changedSelection')
          : msg('noExport'));
        return;
      }
      downloadCalendar(unchanged, includeDetails);
      dialog.close();
      status(counted('downloaded', unchanged.length));
    });
  } catch (error) {
    if (dialog.open && snapshot === calendarItems) {
      calendarError(error instanceof RangeError
        ? msg('exportRange')
        : msg('exportFailure'));
    }
    if (!(error instanceof RangeError)) console.error(error);
  } finally {
    if (calendarPending === snapshot) calendarPending = undefined;
    if (dialog.open) updateCalendarCount();
  }
});

dialog.addEventListener('close', () => {
  if (dialog.open) return;
  calendarItems = [];
  calendarList.replaceChildren();
  const active = document.activeElement;
  if (active && active !== document.body && active !== document.documentElement && !dialog.contains(active)) return;
  // Chrome cannot restore focus to a button that the reminder list replaced.
  const row = calendarReturnId ? $(`[data-reminder-id="${CSS.escape(calendarReturnId)}"]`) : null;
  const target = calendarReturnId
    ? row?.querySelector('details[open] [data-reminder-control="calendarAction"]') ?? row?.querySelector('summary')
    : exportCalendar.hidden ? null : exportCalendar;
  if (target) target.focus();
  else focusReminders();
});

localizePage();
setupThemes();
reset();
run(render);
run(async () => {
  const [tab] = await extension.tabs.query({ active: true, currentWindow: true });
  page = safePage(tab?.url);
  showKind();
});
extension.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (THEME_KEY in changes) applyTheme(changes[THEME_KEY].newValue);
  if (MOTION_KEY in changes) motion.checked = motionEnabled(changes[MOTION_KEY].newValue);
  if (Object.keys(changes).some((key) => key.startsWith('reminder:'))) run(render);
});
