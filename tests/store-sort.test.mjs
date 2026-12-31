import assert from 'node:assert/strict';
import test from 'node:test';
import { planMoves, planStoreSort, storeEntries, storeSortedItems } from '../src/store-sort.js';

const item = (summary, uid = summary) => ({ summary, uid, status: 'needs_action' });
const product = (title, extra = {}) => ({ config: { title, ...extra } });
const groups = [
  { name: 'Produce', products: [product('Banana'), product('Apple', { types: ['Gala', 'Fuji'] })] },
  { name: 'Dairy', products: [product('Milk'), product('Eggs'), product('Milk', { subtitle: 'Oat' })] },
  { name: 'Bakery', products: [product('Bread')] },
];
const names = items => items.map(entry => entry.summary);

// Mirrors Home Assistant: the item goes right after previous_uid, or first without it.
function applyMoves(items, moves) {
  const list = [...items];
  for (const { uid, previous_uid: previous } of moves) {
    const [moved] = list.splice(list.findIndex(entry => entry.uid === uid), 1);
    list.splice(previous ? list.findIndex(entry => entry.uid === previous) + 1 : 0, 0, moved);
  }
  return list;
}

test('category sort groups by catalog category and keeps the current order inside each', () => {
  const items = [item('Bread'), item('Eggs (2)'), item('Hummus'), item('Apple - Fuji'), item('Milk (3 bottles)'), item('Banana'), item('Milk - Oat')];
  assert.deepEqual(names(storeSortedItems(items, groups)),
    ['Apple - Fuji', 'Banana', 'Eggs (2)', 'Milk (3 bottles)', 'Milk - Oat', 'Bread', 'Hummus']);
});

test('items with the amount in front are sorted with their product', () => {
  const items = [item('2 loaves of bread'), item('Hummus'), item('12 eggs'), item('2 kg bananas'), item('3 Banana')];
  assert.deepEqual(names(storeSortedItems(items, groups)), ['3 Banana', '12 eggs', '2 loaves of bread', 'Hummus', '2 kg bananas']);
});

test('items written without accents still find their product', () => {
  const catalog = [{ name: 'Bakery', products: [product('Bread')] }, { name: 'Dairy', products: [product('Crème fraîche')] }];
  assert.deepEqual(names(storeSortedItems([item('creme fraiche'), item('Tea'), item('Bread')], catalog)), ['Bread', 'creme fraiche', 'Tea']);
});

test('item sort also follows the catalog product order inside each category', () => {
  const items = [item('Hummus'), item('Milk - Oat'), item('apple'), item('Eggs'), item('Banana'), item('Milk')];
  assert.deepEqual(names(storeSortedItems(items, groups, { store_sort: 'item' })),
    ['Banana', 'apple', 'Milk', 'Eggs', 'Milk - Oat', 'Hummus']);
});

test('store_order reorders categories and places split products and non-catalog items on their own', () => {
  const items = [item('Apple - Fuji'), item('Hummus'), item('Bread'), item('Apple - Gala'), item('Banana'), item('Eggs'), item('Milk'), item('Tea')];
  const config = { store_order: ['Bakery', 'apple - gala', 'Dairy', 'Hummus', 'Banana'] };
  // Produce is not listed, so Fuji follows every listed entry; Tea is unknown and goes last.
  assert.deepEqual(names(storeSortedItems(items, groups, config)),
    ['Bread', 'Apple - Gala', 'Eggs', 'Milk', 'Hummus', 'Banana', 'Apple - Fuji', 'Tea']);
  assert.deepEqual(names(storeSortedItems(items, groups, { ...config, store_sort: 'item' })),
    ['Bread', 'Apple - Gala', 'Milk', 'Eggs', 'Hummus', 'Banana', 'Apple - Fuji', 'Tea']);
});

test('a product with variants is listed by title, so one entry places every variant', () => {
  const catalog = [
    { name: 'Fruits', products: [product('Apple', { subtitle: 'Pink Lady', types: ['Pink Lady', 'Gala'] }), product('Milk', { subtitle: 'Oat' })] },
    { name: 'Bakery', products: [product('Bread')] },
  ];
  assert.deepEqual(storeEntries(catalog)[0].products, ['Apple', 'Milk - Oat']);
  const items = [item('Bread'), item('Milk - Oat'), item('Apple - Gala'), item('Apple - Pink Lady')];
  assert.deepEqual(names(storeSortedItems(items, catalog, { store_order: ['Apple', 'Bakery'] })),
    ['Apple - Gala', 'Apple - Pink Lady', 'Bread', 'Milk - Oat']);
});

test('a product with only a subtitle is placed by its label or its title, also when typed bare', () => {
  const catalog = [
    { name: 'Produce', products: [product('Banana')] },
    { name: 'Grains', products: [product('Rice'), product('Bread', { subtitle: 'Sourdough' })] },
  ];
  assert.deepEqual(storeEntries(catalog)[1], { name: 'Grains', products: ['Rice', 'Bread - Sourdough'], titles: ['Rice', 'Bread'] });
  const items = [item('Rice'), item('Banana'), item('Bread'), item('Bread - Sourdough (2)')];
  for (const entry of ['Bread', 'bread - sourdough']) {
    assert.deepEqual(names(storeSortedItems(items, catalog, { store_order: [entry, 'Produce'] })),
      ['Bread', 'Bread - Sourdough (2)', 'Banana', 'Rice']);
  }
});

test('planned moves are minimal and always reproduce the target order', () => {
  const list = ['Z', 'A', 'B', 'C', 'D'].map(name => item(name));
  const target = ['A', 'B', 'C', 'D', 'Z'].map(name => list.find(entry => entry.uid === name));
  assert.deepEqual(planMoves(list, target), [{ uid: 'Z', previous_uid: 'D' }]);
  assert.deepEqual(planMoves(list, list), []);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let round = 0; round < 200; round++) {
    const items = Array.from({ length: 1 + Math.floor(random() * 12) }, (_, index) => item(`i${index}`));
    const shuffled = [...items].sort(() => random() - 0.5);
    assert.deepEqual(applyMoves(items, planMoves(items, shuffled)).map(entry => entry.uid), shuffled.map(entry => entry.uid));
  }
});

test('sorting refuses lists whose items have no ids to move', () => {
  assert.throws(() => planStoreSort([{ summary: 'Milk', status: 'needs_action' }], groups, {}), /does not support sorting/);
});
