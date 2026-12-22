import en from './translations/en.js';
import de from './translations/de.js';
import fr from './translations/fr.js';
import nl from './translations/nl.js';

const TRANSLATIONS = { en, de, fr, nl };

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
  try { category = new Intl.PluralRules(language).select(count); }
  catch {}
  if (table[`${key}_${category}`] !== undefined) return `${key}_${category}`;
  return `${key}_other`;
}

// Missing keys fall back to English, then to the key itself. A numeric `count` picks the _one/_other form.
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
}
