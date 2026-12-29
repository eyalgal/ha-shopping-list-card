import assert from 'node:assert/strict';
import test from 'node:test';
import { cardLanguage, localize } from '../src/localize.js';
import en from '../src/translations/en.js';
import da from '../src/translations/da.js';
import de from '../src/translations/de.js';
import es from '../src/translations/es.js';
import fr from '../src/translations/fr.js';
import he from '../src/translations/he.js';
import it from '../src/translations/it.js';
import nl from '../src/translations/nl.js';
import pl from '../src/translations/pl.js';
import pt from '../src/translations/pt.js';
import ptBR from '../src/translations/pt-BR.js';
import sv from '../src/translations/sv.js';
import zhHans from '../src/translations/zh-Hans.js';
import zhHant from '../src/translations/zh-Hant.js';

const hassIn = language => ({ locale: { language } });
const baseKey = key => key.replace(/_(zero|one|two|few|many|other)$/, '');
const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();

test('the profile language wins over the server language, with English as the default', () => {
  assert.equal(cardLanguage({ locale: { language: 'nl' }, language: 'de' }), 'nl');
  assert.equal(cardLanguage({ language: 'de' }), 'de');
  assert.equal(cardLanguage({}), 'en');
  assert.equal(cardLanguage(undefined), 'en');
  assert.equal(localize({ language: 'de' }, 'catalog.add'), 'Hinzufügen');
});

test('unknown languages and keys fall back to English, then to the key', () => {
  assert.equal(localize(undefined, 'catalog.add'), 'Add');
  assert.equal(localize(hassIn('xx'), 'catalog.add'), 'Add');
  assert.equal(localize(hassIn('nl'), 'catalog.unknown_key'), 'catalog.unknown_key');
});

test('regional language codes use their base language', () => {
  assert.equal(localize(hassIn('nl-BE'), 'catalog.cancel'), 'Annuleren');
  assert.equal(localize(hassIn('de-CH'), 'catalog.cancel'), 'Abbrechen');
  assert.equal(localize(hassIn('fr_CA'), 'catalog.cancel'), 'Annuler');
  assert.equal(localize(hassIn('en-GB'), 'catalog.cancel'), 'Cancel');
  assert.equal(localize(hassIn('es-MX'), 'catalog.cancel'), es['catalog.cancel']);
  assert.equal(localize(hassIn('sv-FI'), 'catalog.cancel'), sv['catalog.cancel']);
});

test('Portuguese and Chinese keep their regional versions apart', () => {
  assert.equal(localize(hassIn('pt'), 'products_editor.save'), 'Guardar produtos');
  assert.equal(localize(hassIn('pt-BR'), 'products_editor.save'), 'Salvar produtos');
  assert.equal(localize(hassIn('zh-Hans'), 'catalog.shopping_list'), '购物清单');
  assert.equal(localize(hassIn('zh-Hant'), 'catalog.shopping_list'), '購物清單');
  assert.equal(localize(hassIn('zh'), 'catalog.shopping_list'), '购物清单');
});

test('placeholders are filled and counts pick the plural form of the language', () => {
  assert.equal(localize(hassIn('en'), 'catalog.sort_moved', { count: 1 }), 'Moved 1 item into store order.');
  assert.equal(localize(hassIn('en'), 'catalog.sort_moved', { count: 3 }), 'Moved 3 items into store order.');
  assert.equal(localize(hassIn('nl'), 'catalog.missing_toggle', { count: 2 }), '2 producten niet in de catalogus');
  // French treats 0 as singular.
  assert.equal(localize(hassIn('fr'), 'catalog.suggestion_since', { count: 0 }), 'dernier achat il y a 0 jour');
  assert.equal(localize(hassIn('fr'), 'catalog.missing_new', { count: 2 }), '2 nouveaux');
  // A language without separate forms uses its single text for every count.
  assert.equal(localize(hassIn('nl'), 'catalog.missing_bought', { count: 1, date: '1 okt' }), '1 keer gekocht, laatst op 1 okt');
  assert.equal(localize(hassIn('en'), 'catalog.missing_bought', { count: 1, date: 'Oct 1' }), 'Bought 1 time, last on Oct 1');
  assert.equal(localize(hassIn('en'), 'catalog.add_suggestion', {}), 'Add {name}');
});

test('languages with more plural forms use the right one for each count', () => {
  const products = count => localize(hassIn('pl'), 'catalog_editor.source_products', { count });
  assert.deepEqual([1, 3, 5, 12, 22, 25].map(products),
    ['1 produkt', '3 produkty', '5 produktów', '12 produktów', '22 produkty', '25 produktów']);
  const categories = (language, count) => localize(hassIn(language), 'catalog_editor.source_categories', { count });
  assert.deepEqual([0, 1].map(count => categories('pt', count)), ['0 categorias', '1 categoria']);
  assert.deepEqual([1, 2].map(count => categories('zh-Hans', count)), ['1 个分类', '2 个分类']);
  const since = count => localize(hassIn('he'), 'catalog.suggestion_since', { count });
  assert.deepEqual([1, 2, 3, 20].map(since),
    ['נקנה לאחרונה לפני יום', 'נקנה לאחרונה לפני יומיים', 'נקנה לאחרונה לפני 3 ימים', 'נקנה לאחרונה לפני 20 ימים']);
});

for (const [language, table] of Object.entries({
  da, de, es, fr, he, it, nl, pl, pt, 'pt-BR': ptBR, sv, 'zh-Hans': zhHans, 'zh-Hant': zhHant,
})) {
  test(`${language} translates every English text with the same placeholders`, () => {
    const englishBases = new Set(Object.keys(en).map(baseKey));
    const translatedBases = new Set(Object.keys(table).map(baseKey));
    assert.deepEqual([...englishBases].filter(key => !translatedBases.has(key)), [], 'missing translations');
    assert.deepEqual([...translatedBases].filter(key => !englishBases.has(key)), [], 'unknown keys');
    for (const [key, text] of Object.entries(table)) {
      const english = en[key] ?? en[`${baseKey(key)}_other`] ?? en[baseKey(key)];
      const expected = placeholders(english);
      const actual = placeholders(text);
      // Singular and dual forms may spell out the number, e.g. "elke dag" for "every 1 day".
      if (/_(one|two)$/.test(key)) {
        assert.ok(actual.every(name => expected.includes(name)), `${language} ${key}`);
      } else {
        assert.deepEqual(actual, expected, `${language} ${key}`);
      }
      assert.notEqual(text.trim(), '', `${language} ${key}`);
    }
  });
}
