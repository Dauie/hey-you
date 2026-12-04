import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { THEMES } from '../src/themes.js';

const read = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const catalog = (locale) => JSON.parse(read('_locales/' + locale + '/messages.json'));
const en = catalog('en');
const fr = catalog('fr');
const ptBR = catalog('pt_BR');
const catalogs = [en, fr, ptBR];

test('The packaged catalogs have the same messages and substitution positions', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.default_locale, 'en');
  assert.equal(manifest.description, '__MSG_extDescription__');
  assert.equal(fr.catalogLanguage.message, 'fr-CA');
  assert.equal(ptBR.catalogLanguage.message, 'pt-BR');
  for (const messages of catalogs) assert.deepEqual(Object.keys(messages).sort(), Object.keys(en).sort());
  for (const [key, entry] of Object.entries(en)) {
    for (const messages of catalogs) {
      const value = messages[key];
      assert.deepEqual(value.placeholders, entry.placeholders, key);
      assert.ok(value.message.trim(), key);
      const tokens = [...value.message.matchAll(/\$(\w+)\$/g)].map((m) => m[1].toLowerCase());
      assert.deepEqual(tokens.sort(), Object.keys(entry.placeholders ?? {}).sort(), key);
    }
  }
});

test('Brazilian Portuguese uses the correct reminder count', async (t) => {
  // Supply the two Chrome APIs that the formatter uses in the extension.
  globalThis.chrome = { i18n: {
    getUILanguage: () => 'pt-BR',
    getMessage: (key, count) => ptBR[key].message.replace('$COUNT$', count ?? ''),
  } };
  t.after(() => { delete globalThis.chrome; });
  const { counted } = await import('../src/i18n.js?pt-BR');
  assert.equal(counted('reminderCount', 1), '1 lembrete');
  assert.equal(counted('reminderCount', 2), '2 lembretes');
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
