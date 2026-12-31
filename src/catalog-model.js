import { buildName, foldSpelling, matchItem } from './item-model.js';
import { localize } from './localize.js';

export const itemFields = [
  'title', 'subtitle', 'types', 'types_sort', 'image', 'image_base', 'list_prefix',
  'layout', 'show_name', 'enable_quantity', 'quantity_step', 'quantity_max',
  'remove_zero', 'on_icon', 'off_icon', 'on_color', 'off_color',
  'colorize_background', 'hold_action', 'haptic', 'show_undo',
];

function itemOptions(options) {
  return Object.fromEntries(itemFields.filter(field => Object.hasOwn(options, field)).map(field => [field, options[field]]));
}

export function typeNames(types) {
  const entries = typeof types === 'string' ? types.split(/[,\n]/) : Array.isArray(types) ? types : [];
  return entries.map(entry => typeof entry === 'string' ? entry.trim() : String(entry?.name ?? '').trim()).filter(Boolean);
}

function groupSubtitleProducts(products, entries, defaults) {
  const groups = new Map();
  products.forEach((product, index) => {
    const entry = entries[index];
    if (Object.hasOwn(entry, 'types') || Object.hasOwn(defaults, 'types') || entry.id != null
      || (product.config.subtitle && product.config.subtitle !== product.config.subtitle.trim())) {
      return;
    }
    const signature = JSON.stringify(itemFields.filter(field => field !== 'subtitle' && field !== 'image')
      .map(field => [field, product.config[field]]));
    let group = groups.get(signature);
    if (!group) {
      group = [];
      groups.set(signature, group);
    }
    group.push(product);
  });
  const replacements = new Map();
  const merged = new Set();
  for (const group of groups.values()) {
    if (group.length < 2 || !group.some(product => product.config.subtitle)) continue;
    const header = group.find(product => !product.config.subtitle) || group[0];
    const seen = new Set();
    const types = [];
    for (const product of group) {
      const name = product.config.subtitle;
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      types.push(product.config.image ? { name, image: product.config.image } : name);
    }
    replacements.set(group[0], {
      ...header,
      config: { ...header.config, types },
      search: group.map(product => product.search).join(' '),
      names: [...new Set(group.flatMap(product => product.names))],
    });
    for (const product of group.slice(1)) merged.add(product);
  }
  return products.flatMap(product => merged.has(product) ? [] : [replacements.get(product) || product]);
}

export function searchText(value) {
  return foldSpelling(value).normalize('NFKD').replace(/\p{Mark}/gu, '').toLocaleLowerCase();
}

export function productDefaults(config) {
  return {
    layout: 'vertical', enable_quantity: true, ...(config.show_undo === false ? { show_undo: false } : {}),
    ...itemOptions(config.item_options || {}),
  };
}

export function readCatalog(hass, config) {
  const entity = hass.states?.[config.catalog_entity];
  if (!entity) throw new Error(`Catalog entity not found: ${config.catalog_entity}`);
  if (entity.state === 'unavailable' || entity.state === 'unknown') throw new Error(localize(hass, 'catalog.unavailable'));
  if (config.catalog_attribute && !Object.hasOwn(entity.attributes || {}, config.catalog_attribute)) {
    throw new Error(`Catalog attribute "${config.catalog_attribute}" was not found on ${config.catalog_entity}.`);
  }
  let data = config.catalog_attribute ? entity.attributes?.[config.catalog_attribute] : entity.attributes;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); }
    catch { throw new Error('The catalog attribute does not contain valid JSON.'); }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The catalog must contain categories with product arrays.');
  }
  const defaults = productDefaults(config);
  const groups = [];
  for (const [category, entries] of Object.entries(data)) {
    if (config.categories && !config.categories.includes(category)) continue;
    if (!Array.isArray(entries)) {
      if (config.catalog_attribute) throw new Error(`Category "${category}" must be an array.`);
      continue;
    }
    if (!category.trim()) throw new Error('Catalog categories must have a name.');
    const identities = new Map();
    const products = entries.map((entry, index) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)
        || typeof entry.title !== 'string' || !entry.title.trim()) {
        throw new Error(`Product ${index + 1} in "${category}" needs a title.`);
      }
      const options = {
        ...defaults, ...itemOptions(entry), type: 'custom:shopping-list-card', todo_list: config.todo_list,
      };
      for (const field of ['subtitle', 'image', 'image_base', 'list_prefix', 'on_icon', 'off_icon', 'on_color', 'off_color']) {
        if (options[field] != null && typeof options[field] !== 'string') {
          throw new Error(`Product "${entry.title}" has an invalid ${field}.`);
        }
      }
      if (options.types != null && typeof options.types !== 'string' && !Array.isArray(options.types)) {
        throw new Error(`Product "${entry.title}" has invalid variants.`);
      }
      const identity = typeof entry.id === 'string' && entry.id ? entry.id : buildName(options, options.subtitle);
      const occurrence = identities.get(identity) || 0;
      identities.set(identity, occurrence + 1);
      const names = typeNames(options.types);
      return {
        key: JSON.stringify([category, identity, occurrence]),
        config: options,
        search: searchText([category, options.title, options.subtitle || '', ...names].join(' ')),
        names: [...new Set([buildName(options, options.subtitle), ...names.map(name => buildName(options, name))])],
      };
    });
    const grouped = groupSubtitleProducts(products, entries, defaults);
    if (config.product_order === 'name') {
      const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
      grouped.sort((a, b) => collator.compare(a.config.title.trim(), b.config.title.trim())
        || collator.compare(a.config.subtitle || '', b.config.subtitle || ''));
    }
    groups.push({ name: category, products: grouped });
  }
  return groups;
}

export function productOnList(product, items) {
  return product.names.some(name => matchItem(items, name, product.config).isOn);
}

export function findCatalogSource(hass, entityId) {
  const state = hass?.states?.[entityId];
  if (typeof entityId !== 'string' || !entityId.startsWith('sensor.') || !state) return null;
  for (const attribute of [undefined, ...Object.keys(state.attributes || {})]) {
    const config = { catalog_entity: entityId, ...(attribute === undefined ? {} : { catalog_attribute: attribute }) };
    try {
      if (readCatalog(hass, config).some(group => group.products.length)) return config;
    } catch {}
  }
  return null;
}