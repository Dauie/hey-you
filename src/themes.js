export const THEME_KEY = 'appearance:theme';
export const DEFAULT_THEME = 'day-shift';

export const THEMES = Object.freeze([
  { id: 'day-shift', name: 'Day Shift', group: 'light' },
  { id: 'tidepool', name: 'Tidepool', group: 'light' },
  { id: 'rosewood', name: 'Rosewood', group: 'light' },
  { id: 'lemon-ink', name: 'Lemon Ink', group: 'light' },
  { id: 'after-hours', name: 'After Hours', group: 'dark' },
  { id: 'darkroom', name: 'Darkroom', group: 'dark' },
  { id: 'low-tide', name: 'Low Tide', group: 'dark' },
  { id: 'ember', name: 'Ember', group: 'dark' },
]);

export const normalizeTheme = (id) => THEMES.some((theme) => theme.id === id) ? id : DEFAULT_THEME;
