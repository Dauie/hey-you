import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DEFAULT_THEME, normalizeTheme, THEMES, THEME_KEY } from '../src/themes.js';

test('Day Shift is the default and unknown preferences fall back to it', () => {
  assert.equal(DEFAULT_THEME, 'day-shift');
  assert.equal(normalizeTheme(), DEFAULT_THEME);
  assert.equal(normalizeTheme('old-theme'), DEFAULT_THEME);
  assert.ok(!THEME_KEY.startsWith('reminder:'));
});

test('The picker lists four light and four dark themes with matching palettes', () => {
  const expected = [
    'day-shift', 'tidepool', 'rosewood', 'lemon-ink',
    'after-hours', 'darkroom', 'low-tide', 'ember',
  ];
  assert.deepEqual(THEMES.map(({ id }) => normalizeTheme(id)), expected);
  assert.equal(THEMES.filter(({ group }) => group === 'dark').length, 4);
  assert.equal(THEMES.filter(({ group }) => group === 'light').length, 4);
  const css = readFileSync(new URL('../src/themes.css', import.meta.url), 'utf8');
  for (const { id, group } of THEMES) {
    const palette = css.split(`[data-theme="${id}"] {`)[1]?.split('}')[0];
    assert.ok(palette, `No palette for ${id}`);
    assert.ok(palette.includes(`color-scheme: ${group};`));
  }
});
