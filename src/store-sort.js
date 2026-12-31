import { readCatalog, typeNames } from './catalog-model.js';
import { buildName, foldSpelling, itemNames } from './item-model.js';

export const STORE_SORT_MODES = ['category', 'item'];
export const MOVE_TODO_ITEM = 8;

const normalize = value => foldSpelling(String(value).trim().toLocaleLowerCase());

// A product with variants is listed by its title so one entry places every variant.
export function productLabel(config) {
  return config.subtitle && !typeNames(config.types).length ? `${config.title} - ${config.subtitle}` : config.title;
}

// The full catalog in source order: the walk order ignores display filters and name sorting.
export function readStoreCatalog(hass, config) {
  return readCatalog(hass, { ...config, categories: undefined, product_order: undefined });
}

export function storeEntries(groups) {
  return groups.map(group => ({
    name: group.name,
    products: [...new Set(group.products.map(product => productLabel(product.config)))],
    titles: [...new Set(group.products.map(product => product.config.title))],
  }));
}

function indexNames(groups) {
  const names = new Map();
  const bare = [];
  let position = 0;
  groups.forEach((group, groupIndex) => {
    for (const product of group.products) {
      const { config } = product;
      const label = productLabel(config);
      const match = labels => ({ group: group.name, groupIndex, position, labels: [...new Set([...labels, label, config.title])] });
      const variants = [...new Set([config.subtitle || '', ...typeNames(config.types)])];
      for (const variant of variants) {
        const name = normalize(buildName(config, variant));
        if (!names.has(name)) names.set(name, match(variant ? [`${config.title} - ${variant}`] : []));
      }
      // A bare title still belongs to a product with variants, unless another product owns it.
      if (variants.some(Boolean)) bare.push([normalize(buildName(config, '')), match([])]);
      position++;
    }
  });
  for (const [name, match] of bare) if (!names.has(name)) names.set(name, match);
  return names;
}

/**
 * Orders active to-do items by the store's walk order.
 *
 * Each item takes the position of its product in `store_order`, else its category's position there,
 * else its category's catalog position after every listed entry. Items that are not catalog products
 * can be listed by name; the rest go last. `item` mode also orders products inside a position by the
 * catalog; `category` mode keeps their current order.
 */
export function storeSortedItems(items, groups, config = {}) {
  const order = Array.isArray(config.store_order) ? config.store_order : [];
  const slots = new Map();
  order.forEach((entry, index) => {
    const key = normalize(entry);
    if (key && !slots.has(key)) slots.set(key, index);
  });
  const names = indexNames(groups);
  const byItem = config.store_sort === 'item';
  const ranked = (items || []).map((item, index) => {
    const readings = itemNames(item.summary).map(normalize);
    const match = names.get(readings.find(name => names.has(name)));
    if (!match) return { item, slot: slots.get(readings.find(name => slots.has(name))) ?? Infinity, position: 0, index };
    let slot = match.labels.map(label => slots.get(normalize(label))).find(value => value !== undefined);
    slot ??= slots.get(normalize(match.group)) ?? order.length + match.groupIndex;
    return { item, slot, position: byItem ? match.position : 0, index };
  });
  ranked.sort((a, b) => a.slot - b.slot || a.position - b.position || a.index - b.index);
  return ranked.map(entry => entry.item);
}

// The fewest moves: items in the longest already-ordered run stay, the rest go after their predecessor.
export function planMoves(current, target) {
  const positions = new Map(current.map((item, index) => [item.uid, index]));
  const sequence = target.map(item => positions.get(item.uid));
  const tails = [];
  const previous = new Array(sequence.length).fill(-1);
  sequence.forEach((value, index) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sequence[tails[middle]] < value) low = middle + 1;
      else high = middle;
    }
    if (low > 0) previous[index] = tails[low - 1];
    tails[low] = index;
  });
  const keep = new Set();
  for (let index = tails.at(-1) ?? -1; index !== -1; index = previous[index]) keep.add(index);
  return target.flatMap((item, index) => keep.has(index) ? []
    : [index ? { uid: item.uid, previous_uid: target[index - 1].uid } : { uid: item.uid }]);
}

export function planStoreSort(items, groups, config) {
  const active = (items || []).filter(item => typeof item.uid === 'string' && item.uid);
  if (active.length !== (items || []).length) throw new Error('This list does not support sorting its items.');
  return planMoves(active, storeSortedItems(active, groups, config));
}
