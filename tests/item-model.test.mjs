import assert from 'node:assert/strict';
import test from 'node:test';
import { buildName, itemSummary, matchItem, planItemAction, planListAddition, updateTypeNames } from '../src/item-model.js';

const config = { title: 'Milk', enable_quantity: true };
const item = (summary, uid = 'milk') => ({ summary, uid, status: 'needs_action' });

test('names preserve prefixes, subtitles, and literal regex characters', () => {
  assert.equal(buildName({ title: 'Milk', list_prefix: 'Dairy' }, 'Whole'), 'Dairy - Milk - Whole');
  const name = 'A+B [large] (fresh)';
  assert.equal(matchItem([item(`${name} (3)`)], name, config).qty, 3);
  assert.equal(matchItem([item('MILK (2)')], 'Milk', config).qty, 2);
  assert.equal(matchItem([item('Milkshake')], 'Milk', config).present, false);
});

test('zero and one quantities keep the existing summary convention', () => {
  assert.equal(itemSummary(config, 'Milk', 1), 'Milk');
  assert.equal(itemSummary(config, 'Milk', 2), 'Milk (2)');
  assert.equal(itemSummary({ ...config, remove_zero: false }, 'Milk', 0), 'Milk (0)');
  assert.equal(itemSummary({ ...config, remove_zero: false }, 'Milk', 1), 'Milk (1)');
  assert.equal(itemSummary({ title: 'Milk' }, 'Milk', 4), 'Milk');
  assert.equal(matchItem([item('Milk (0)')], 'Milk', { ...config, remove_zero: false }).isOn, false);
});

test('quantity actions use the uid, configured step, and maximum', () => {
  const increment = planItemAction({ ...config, quantity_step: 2, quantity_max: 4 }, [item('Milk (3)')], null, 'increment');
  assert.deepEqual(increment.data, { item: 'milk', rename: 'Milk (4)' });
  assert.equal(increment.confirmed([item('Milk (4)')]), true);
  assert.equal(planItemAction({ ...config, quantity_max: 4 }, [item('Milk (4)')], null, 'increment'), null);
  const decrement = planItemAction({ ...config, quantity_step: 3 }, [item('Milk (2)')], null, 'decrement');
  assert.equal(decrement.data.rename, 'Milk');
});

test('quantities with a unit from other apps are recognized and keep their unit', () => {
  const milk = matchItem([item('Milk (4 bottles)')], 'Milk', config);
  assert.deepEqual([milk.present, milk.isOn, milk.qty, milk.unit], [true, true, 4, 'bottles']);
  assert.equal(matchItem([item('Toilet paper (9 rolls)')], 'Toilet paper', config).qty, 9);
  assert.equal(matchItem([item('Flour (2 kg)')], 'Flour', config).unit, 'kg');
  assert.equal(matchItem([item('Milk (4)')], 'Milk', config).unit, null);
  assert.equal(matchItem([item('Eggs (2 Dozen)')], 'Eggs', config).unit, 'Dozen');
  for (const summary of ['Milk (bottles)', 'Milk (4 )', 'Milk (4 (x))', 'Milk 4 bottles', 'Milk (2 percent)', 'Milk (3 for school)']) {
    assert.equal(matchItem([item(summary)], 'Milk', config).present, false, summary);
  }

  assert.equal(planItemAction(config, [item('Milk (4 bottles)')], null, 'increment').data.rename, 'Milk (5 bottles)');
  assert.equal(planItemAction(config, [item('Milk (2 bottles)')], null, 'decrement').data.rename, 'Milk');
  assert.equal(planItemAction(config, [item('Milk (4 bottles)')], null), null);
  assert.equal(planItemAction(config, [item('Milk (1 bottle)')], null).service, 'remove_item');
  const keptZero = planItemAction({ ...config, remove_zero: false }, [item('Milk (3 bottles)')], null);
  assert.equal(keptZero.data.rename, 'Milk (0 bottles)');
  assert.equal(planItemAction({ ...config, remove_zero: false }, [item('Milk (2 bottles)')], null, 'decrement').data.rename, 'Milk (1)');
  assert.equal(matchItem([item('Milk (0 bottles)')], 'Milk', { ...config, remove_zero: false }).isOn, false);
  assert.equal(planListAddition([item('Milk (3 bottles)')], 'milk'), null);
});

test('units count in every language, with or without a space', () => {
  const state = (summary, name) => { const { present, qty, unit } = matchItem([item(summary)], name, config); return present && [qty, unit]; };
  assert.deepEqual(state('Leche (2 botellas)', 'Leche'), [2, 'botellas']);
  assert.deepEqual(state('Pão (3 fatias)', 'Pão'), [3, 'fatias']);
  assert.deepEqual(state('Tomates (1 boîte)', 'Tomates'), [1, 'boîte']);
  assert.deepEqual(state('Pomidory (2 szt.)', 'Pomidory'), [2, 'szt.']);
  assert.deepEqual(state('עגבניות (2 ק״ג)', 'עגבניות'), [2, 'ק"ג']);
  assert.deepEqual(state('牛奶（2瓶）', '牛奶'), [2, '瓶']);
  assert.deepEqual(state('Flour (2kg)', 'Flour'), [2, 'kg']);
  assert.equal(planItemAction({ ...config, title: 'Leche' }, [item('Leche (2 botellas)')], null, 'increment').data.rename,
    'Leche (3 botellas)');
});

test('amounts in front of the name count, and changing them writes the usual format', () => {
  const state = (summary, name) => { const { present, qty, unit } = matchItem([item(summary)], name, config); return present && [qty, unit]; };
  assert.deepEqual(state('2 milk', 'Milk'), [2, null]);
  assert.deepEqual(state('2x Milk', 'Milk'), [2, null]);
  assert.deepEqual(state('2 kg tomatoes', 'Tomatoes'), [2, 'kg']);
  assert.deepEqual(state('2 botellas de leche', 'Leche'), [2, 'botellas']);
  assert.deepEqual(state('6 d’œufs', 'Œufs'), false);
  assert.deepEqual(state('2 douzaines d’œufs', 'Œufs'), [2, 'douzaines']);
  assert.deepEqual(state('2瓶牛奶', '牛奶'), [2, '瓶']);
  assert.deepEqual(state('2 can openers', 'Can openers'), [2, null]);
  assert.deepEqual(state('5 spice', '5 spice'), [1, null]);
  for (const summary of ['2% milk', '2 percent milk', '2milk', '0 milk', '1.5 l milk', '2 almond milk']) {
    assert.equal(state(summary, 'Milk'), false, summary);
  }
  assert.equal(planItemAction({ ...config, title: 'Tomatoes' }, [item('2 kg tomatoes')], null, 'increment').data.rename, 'Tomatoes (3 kg)');
  assert.equal(planItemAction({ ...config, title: 'Tomatoes' }, [item('1 kg tomatoes')], null).service, 'remove_item');
  // The entry the card wrote itself is the one it changes.
  assert.equal(matchItem([item('2 milk', 'typed'), item('Milk (3)', 'card')], 'Milk', config).matchedUid, 'card');
});

test('toggle adds missing items and preserves multi-quantity tap behavior', () => {
  const add = planItemAction(config, [], null);
  assert.equal(add.service, 'add_item');
  assert.deepEqual(add.data, { item: 'Milk' });
  assert.equal(add.confirmed([item('MILK')]), true);
  assert.equal(planItemAction(config, [item('Milk (2)')], null), null);
  assert.equal(planItemAction(config, [item('Milk')], null).service, 'remove_item');
});

test('keep-zero toggles update existing items instead of adding or removing', () => {
  const keep = { ...config, remove_zero: false };
  assert.deepEqual(planItemAction(keep, [item('Milk (0)')], null).data, { item: 'milk', rename: 'Milk (1)' });
  assert.deepEqual(planItemAction(keep, [item('Milk (3)')], null).data, { item: 'milk', rename: 'Milk (0)' });
  assert.equal(planItemAction(keep, [item('Milk (1)')], null, 'decrement').data.rename, 'Milk (0)');
  assert.equal(planItemAction(keep, [item('Milk (0)')], null, 'remove').service, 'remove_item');
});

test('remove confirmation follows the target uid, not another matching item', () => {
  const remove = planItemAction(config, [item('Milk'), item('Milk', 'other')], null, 'remove');
  assert.equal(remove.confirmed([item('Milk', 'other')]), true);
  assert.equal(remove.confirmed([item('Milk')]), false);
});

test('summary-only entities remain supported', () => {
  const action = planItemAction(config, [{ summary: 'Milk' }], null, 'increment');
  assert.deepEqual(action.data, { item: 'Milk', rename: 'Milk (2)' });
  assert.equal(action.confirmed([{ summary: 'Milk (2)' }]), true);
});

test('variant metadata survives unrelated edits, reordering, and renaming', () => {
  const variants = [{ name: 'Whole', image: '/local/whole.png', icon: 'mdi:bottle-soda', custom: 1 }, 'Skim'];
  assert.deepEqual(updateTypeNames(variants, 'Whole\nSkim'), variants);
  assert.deepEqual(updateTypeNames(variants, 'Skim\nWhole'), ['Skim', variants[0]]);
  assert.deepEqual(updateTypeNames(variants, 'Organic\nSkim'), [{ ...variants[0], name: 'Organic' }, 'Skim']);
  assert.deepEqual(updateTypeNames(variants, 'Whole\nSkim\nOat'), [...variants, 'Oat']);
  assert.deepEqual(updateTypeNames(variants, 'Whole'), [variants[0]]);
  assert.deepEqual(updateTypeNames('Whole, Skim', 'Whole\nSkim'), ['Whole', 'Skim']);
  assert.deepEqual(updateTypeNames(variants, ''), []);
});

test('quick-add trims names, suppresses existing items, and restores kept-zero entries', () => {
  assert.equal(planListAddition([], '  '), null);
  const addition = planListAddition([], '  Dishwasher tablets  ');
  assert.equal(addition.service, 'add_item');
  assert.deepEqual(addition.data, { item: 'Dishwasher tablets' });
  assert.equal(addition.confirmed([item('Dishwasher tablets')]), true);
  assert.equal(planListAddition([item('MILK (3)')], 'Milk'), null);
  const zero = planListAddition([item('Milk (0)')], 'Milk');
  assert.equal(zero.service, 'update_item');
  assert.deepEqual(zero.data, { item: 'milk', rename: 'Milk (1)' });
  assert.equal(zero.confirmed([item('Milk (1)')]), true);
});
test('matching ignores acute, grave, and circumflex accents but keeps letters of their own', () => {
  const state = matchItem([item('Creme fraiche (2)', 'cf')], 'Crème fraîche', config);
  assert.equal(state.present, true);
  assert.equal(state.qty, 2);
  assert.equal(state.matched, 'Creme fraiche (2)');
  assert.equal(matchItem([item('Café')], 'cafe', config).present, true);
  assert.equal(matchItem([item('mål')], 'mal', config).present, false);
  assert.equal(matchItem([item('Jalapeño')], 'Jalapeno', config).present, false);
});

test('curly and straight quotes are the same', () => {
  assert.equal(matchItem([item('Goat’s cheese (2)')], "Goat's cheese", config).qty, 2);
  assert.equal(matchItem([item("צ'יפס")], 'צ׳יפס', config).present, true);
});
