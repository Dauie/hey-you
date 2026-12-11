import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { THEMES } from '../src/themes.js';

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const catalog = (locale) => JSON.parse(read('_locales/' + locale + '/messages.json'));
const en = catalog('en');
const fr = catalog('fr');
const ptBR = catalog('pt_BR');
const ro = catalog('ro');
const catalogs = [en, fr, ptBR, ro];
const fewKeys = ['downloadedFew', 'reminderCountFew', 'toolbarReadyFew'];

test('The packaged catalogs have the same messages and substitution positions', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.default_locale, 'en');
  assert.equal(manifest.description, '__MSG_extDescription__');
  assert.equal(fr.catalogLanguage.message, 'fr-CA');
  assert.equal(ptBR.catalogLanguage.message, 'pt-BR');
  assert.equal(ro.catalogLanguage.message, 'ro');
  for (const messages of catalogs) {
    const expected = messages === ro ? [...Object.keys(en), ...fewKeys] : Object.keys(en);
    assert.deepEqual(Object.keys(messages).sort(), expected.sort());
    for (const [key, value] of Object.entries(messages)) {
      const entry = en[key.replace(/Few$/, 'Other')];
      assert.deepEqual(value.placeholders, entry.placeholders, key);
      assert.ok(value.message.trim(), key);
      const tokens = [...value.message.matchAll(/\$(\w+)\$/g)].map((m) => m[1].toLowerCase());
      assert.deepEqual(tokens.sort(), Object.keys(entry.placeholders ?? {}).sort(), key);
    }
  }
});

test('Counts use the selected catalog and its plural forms', async (t) => {
  let messages = ptBR;
  globalThis.chrome = { i18n: {
    getUILanguage: () => messages === ptBR ? 'pt-BR' : 'ro-RO',
    getMessage: (key, count) => messages[key].message.replace('$COUNT$', count ?? ''),
  } };
  t.after(() => { delete globalThis.chrome; });
  const portuguese = await import('../src/i18n.js?pt-BR');
  assert.equal(portuguese.counted('reminderCount', 1), '1 lembrete');
  assert.equal(portuguese.counted('reminderCount', 2), '2 lembretes');

  messages = ro;
  const { counted, uiLocale } = await import('../src/i18n.js?ro');
  assert.equal(uiLocale, 'ro');
  assert.equal(counted('reminderCount', 0), '0 mementouri');
  assert.equal(counted('reminderCount', 1), '1 memento');
  assert.equal(counted('reminderCount', 19), '19 mementouri');
  assert.equal(counted('reminderCount', 20), '20 de mementouri');
  assert.equal(counted('reminderCount', 101), '101 mementouri');
  assert.equal(counted('toolbarReady', 2), 'Hey You: 2 mementouri de rezolvat');
  assert.equal(counted('downloaded', 2), 'Ai descărcat 2 evenimente de calendar.');
  assert.equal(counted('notice', 1), 'Ai un memento personal.');
  assert.equal(counted('notice', 2), 'Ai mementouri personale.');
});

test('All catalogs cover the popup labels, themes, notifications and counts', () => {
  const html = read('popup.html');
  const keys = [...html.matchAll(/data-i18n(?:-[\w-]+)?="(\w+)"/g)].map((m) => m[1]);
  const popup = read('popup.js');
  for (const match of popup.matchAll(/\b(?:msg|action)\((?:[^'(),\n]+\?\s*)?'(\w+)'(?:\s*:\s*'(\w+)')?/g)) {
    if (match[1] === 'theme_') continue;
    keys.push(match[1]);
    if (match[2]) keys.push(match[2]);
  }
  for (const theme of THEMES) keys.push('theme_' + theme.id.replaceAll('-', '_'));
  for (const base of ['toolbarReady', 'notice', 'reminderCount', 'downloaded']) keys.push(base + 'One', base + 'Other');
  for (const entry of catalogs) {
    for (const key of keys) assert.ok(entry[key], key);
    for (const key of ['noticeOne', 'noticeOther', 'personalReminder']) {
      assert.equal(entry[key].placeholders, undefined, key);
    }
  }
});
