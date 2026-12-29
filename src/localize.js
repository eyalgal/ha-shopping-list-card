import en from './translations/en.js';
import da from './translations/da.js';
import de from './translations/de.js';
import es from './translations/es.js';
import fr from './translations/fr.js';
import he from './translations/he.js';
import it from './translations/it.js';
import nl from './translations/nl.js';
import pl from './translations/pl.js';
import pt from './translations/pt.js';
import ptBR from './translations/pt-BR.js';
import sv from './translations/sv.js';
import zhHans from './translations/zh-Hans.js';
import zhHant from './translations/zh-Hant.js';

// Keyed by lowercase language code.
const TRANSLATIONS = {
  en, da, de, es, fr, he, it, nl, pl, pt, 'pt-br': ptBR, sv, zh: zhHans, 'zh-hans': zhHans, 'zh-hant': zhHant,
};

// The user's Home Assistant language: the profile setting, then the server language.
export function cardLanguage(hass) {
  return hass?.locale?.language || hass?.language || 'en';
}

// Regional codes such as nl-BE or de-CH use their base language until they have their own table.
function resolveLanguage(language) {
  const code = String(language || '').toLowerCase().replace('_', '-');
  if (TRANSLATIONS[code]) return code;
  const base = code.split('-')[0];
  return TRANSLATIONS[base] ? base : 'en';
}

function pluralKey(table, key, language, count) {
  if (typeof count !== 'number') return key;
  let category = 'other';
  // Home Assistant's pt is Portugal, but plain pt has Brazil's plural rules, where 0 is singular.
  try { category = new Intl.PluralRules(language === 'pt' ? 'pt-PT' : language).select(count); }
  catch {}
  if (table[`${key}_${category}`] !== undefined) return `${key}_${category}`;
  return `${key}_other`;
}

// Missing keys fall back to English, then to the key itself. A numeric `count` picks the plural form
// of the language, such as _one, _few, or _many, else _other.
export function localize(hass, key, values = {}) {
  const language = resolveLanguage(cardLanguage(hass));
  const table = TRANSLATIONS[language];
  const tableKey = pluralKey(table, key, language, values.count);
  const englishKey = pluralKey(en, key, 'en', values.count);
  const text = table[tableKey] ?? table[key] ?? en[englishKey] ?? en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
}

// Static markup carries its English text plus data-l10n (text), data-l10n-label (aria-label and title)
// or data-l10n-placeholder keys, so it can be translated in place once hass is known.
export function localizeElements(root, hass) {
  for (const element of root.querySelectorAll('[data-l10n]')) {
    element.textContent = localize(hass, element.dataset.l10n);
  }
  for (const element of root.querySelectorAll('[data-l10n-label]')) {
    const label = localize(hass, element.dataset.l10nLabel);
    element.setAttribute('aria-label', label);
    if (element.hasAttribute('title')) element.title = label;
  }
  for (const element of root.querySelectorAll('[data-l10n-title]')) {
    element.title = localize(hass, element.dataset.l10nTitle);
  }
  for (const element of root.querySelectorAll('[data-l10n-placeholder]')) {
    element.placeholder = localize(hass, element.dataset.l10nPlaceholder);
  }
  // Home Assistant fields take their caption from the label attribute.
  for (const element of root.querySelectorAll('[data-l10n-field]')) {
    element.setAttribute('label', localize(hass, element.dataset.l10nField));
  }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ESCAPES[char]);

// For HTML templates: the text is escaped, then `markup` values (such as <code> snippets) are inserted as HTML.
export function localizeHtml(hass, key, values = {}, markup = {}) {
  const tokens = Object.fromEntries(Object.keys(markup).map((name, index) => [name, `\u0001${index}\u0001`]));
  let text = escapeHtml(localize(hass, key, { ...values, ...tokens }));
  Object.entries(markup).forEach(([, html], index) => { text = text.replace(`\u0001${index}\u0001`, html); });
  return text;
}
