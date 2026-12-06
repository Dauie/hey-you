import { extension } from './browser.js';

export const msg = (key, substitutions) => extension.i18n.getMessage(key, substitutions);
const catalog = msg('catalogLanguage');
const browserLanguage = extension.i18n.getUILanguage();
export const uiLocale = catalog === 'en' && /^en(?:-|$)/i.test(browserLanguage) ? browserLanguage : catalog;
const numbers = new Intl.NumberFormat(uiLocale);
const plurals = new Intl.PluralRules(uiLocale);
export const number = (value) => numbers.format(value);
export const counted = (key, count) => msg(key + (plurals.select(count) === 'one' ? 'One' : 'Other'), number(count));

export function localizePage() {
  document.documentElement.lang = uiLocale;
  for (const attr of ['textContent', 'aria-label', 'title', 'placeholder']) {
    const source = attr === 'textContent' ? 'data-i18n' : 'data-i18n-' + attr;
    for (const node of document.querySelectorAll('[' + source + ']')) {
      const value = msg(node.getAttribute(source));
      if (attr === 'textContent') node.textContent = value;
      else node.setAttribute(attr, value);
    }
  }
}
