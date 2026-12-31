import { CHINESE_UNITS, UNITS } from './units.js';

export function buildName(config, subtitle) {
  const base = subtitle ? `${config.title} - ${subtitle}` : config.title;
  return config.list_prefix ? `${config.list_prefix} - ${base}` : base;
}

export function keepZero(config) {
  return !!config.enable_quantity && config.remove_zero === false;
}

// Phones type curly apostrophes and quotes, and Hebrew has its own, so they all count as the straight ones.
const straightQuotes = value => String(value).normalize('NFC')
  .replace(/[\u2018\u2019\u02bc\u00b4\u05f3]/g, "'").replace(/[\u201c\u201d\u05f4]/g, '"');

// Acute, grave, and circumflex accents are mixed up in loan words such as crème and café. Other marks make
// letters of their own, such as the Swedish å and ö, so they still tell names apart.
export function foldSpelling(value) {
  return straightQuotes(value).normalize('NFD').replace(/[\u0300-\u0302]/g, '').normalize('NFC');
}

const nameKey = value => foldSpelling(value).toLowerCase();

const alternatives = units => [...new Set(units.flatMap(unit => [unit, foldSpelling(unit)]))].join('|');
const UNIT = `(?:${alternatives(UNITS)})\\.?`;
const CHINESE_UNIT = `(?:${alternatives(CHINESE_UNITS)})`;
// The card's own "Milk (2)", with a unit when another app added one: "Milk (4 bottles)", "牛奶（2瓶）".
const AMOUNT_LAST = new RegExp(`^(.*\\S)\\s*[(（](\\d+)(?:\\s*(${UNIT}|${CHINESE_UNIT}))?[)）]$`, 'iu');
// Typed by hand or by voice: "2 milk", "2x milk", "2 kg tomatoes", "2 botellas de leche", "2瓶牛奶".
const AMOUNT_FIRST = new RegExp(
  `^([1-9]\\d*)(?:\\s*[x×](?=\\s))?(?:\\s*(${UNIT})(?=\\s)|\\s*(${CHINESE_UNIT})|(?=\\s))\\s*(\\S.*)$`, 'iu');
const LINKING_WORD = /^(?:(?:of|de|di)\s+|d')(?=\S)/i;

const readings = new Map();

// Every way to read a summary, most literal first. The tiles know their names, so a wrong reading matches nothing.
function readSummary(summary) {
  if (readings.has(summary)) return readings.get(summary);
  if (readings.size > 1000) readings.clear();
  const text = straightQuotes(summary);
  const found = [{ name: nameKey(text), qty: 1, unit: null }];
  const last = text.match(AMOUNT_LAST);
  if (last) found.push({ name: nameKey(last[1]), qty: Number(last[2]), unit: last[3] || null });
  const first = text.match(AMOUNT_FIRST);
  if (first) {
    const qty = Number(first[1]);
    const unit = first[2] || first[3] || null;
    const linked = first[4].replace(LINKING_WORD, '');
    if (unit && linked !== first[4]) found.push({ name: nameKey(linked), qty, unit, amountFirst: true });
    found.push({ name: nameKey(first[4]), qty, unit, amountFirst: true });
    // "2 can openers" is two of "Can openers", not two cans.
    if (unit) found.push({ name: nameKey(text.replace(/^\d+(?:\s*[x×](?=\s))?\s*/i, '')), qty, unit: null, amountFirst: true });
  }
  readings.set(summary, found);
  return found;
}

// The names an item can stand for without its amount, most literal first.
export function itemNames(summary) {
  return readSummary(String(summary)).map(reading => reading.name);
}

export function itemSummary(config, fullName, quantity, unit = null) {
  if (!config.enable_quantity) return fullName;
  if (unit && quantity !== 1) return `${fullName} (${quantity} ${unit})`;
  return keepZero(config) || quantity > 1 ? `${fullName} (${quantity})` : fullName;
}

export function matchItem(items, fullName, config) {
  const name = nameKey(fullName);
  let best = null;
  for (const item of items || []) {
    if (typeof item.summary !== 'string') continue;
    const reading = readSummary(item.summary).find(entry => entry.name === name);
    // An item written the card's way wins over one with the amount first.
    if (reading && (!best || (best.reading.amountFirst && !reading.amountFirst))) best = { item, reading };
  }
  if (!best) return { isOn: false, present: false, qty: 0, unit: null, matched: null, matchedUid: null };
  const { item, reading: { qty, unit } } = best;
  return {
    isOn: keepZero(config) ? qty > 0 : true,
    present: true, qty, unit, matched: item.summary, matchedUid: item.uid,
  };
}

export function planItemAction(config, items, subtitle, action = 'toggle') {
  const fullName = buildName(config, subtitle);
  const state = matchItem(items, fullName, config);
  const key = fullName.toLowerCase();
  const target = state.matchedUid || state.matched;
  const findTarget = current => current.find(item => state.matchedUid
    ? item.uid === state.matchedUid : item.summary === state.matched);
  const remove = () => ({
    key, service: 'remove_item', data: { item: target },
    confirmed: current => !findTarget(current),
  });
  if (action === 'remove') return state.present ? remove() : null;

  let quantity;
  if (action === 'increment' || action === 'decrement') {
    if (!state.present) return null;
    const step = Math.max(1, parseInt(config.quantity_step, 10) || 1);
    const maximum = parseInt(config.quantity_max, 10);
    quantity = action === 'increment' ? state.qty + step
      : Math.max(keepZero(config) ? 0 : 1, state.qty - step);
    if (action === 'increment' && maximum > 0) quantity = Math.min(quantity, maximum);
    if (quantity === state.qty) return null;
  } else if (keepZero(config)) {
    quantity = state.qty > 0 ? 0 : 1;
  } else if (state.isOn) {
    return !config.enable_quantity || state.qty === 1 ? remove() : null;
  } else {
    quantity = 1;
  }

  const summary = itemSummary(config, fullName, quantity, state.unit);
  if (!state.present) {
    return {
      key, service: 'add_item', data: { item: summary },
      confirmed: current => current.some(item => item.summary?.toLowerCase() === summary.toLowerCase()),
    };
  }
  return {
    key, service: 'update_item', data: { item: target, rename: summary },
    ...(keepZero(config) && quantity === 0 && state.qty > 0 ? { undoRemoval: true } : {}),
    confirmed: current => state.matchedUid
      ? findTarget(current)?.summary === summary
      : current.some(item => item.summary === summary),
  };
}

export function planListAddition(items, text) {
  const name = text.trim();
  if (!name) return null;
  const config = { enable_quantity: true, remove_zero: false };
  const state = matchItem(items, name, config);
  if (state.isOn) return null;
  if (state.present) {
    return planItemAction({ ...config, title: name }, items, null);
  }
  return {
    key: name.toLowerCase(), service: 'add_item', data: { item: name },
    confirmed: current => matchItem(current, name, config).isOn,
  };
}

export function updateTypeNames(previous, text) {
  const names = text.split('\n').map(name => name.trim()).filter(Boolean);
  const entries = Array.isArray(previous) ? previous
    : typeof previous === 'string' ? previous.split(/[,\n]/) : [];
  const entryName = entry => String(typeof entry === 'string' ? entry : entry?.name || '').trim();
  const used = new Set();
  return names.map((name, index) => {
    let match = entries.findIndex((entry, entryIndex) => !used.has(entryIndex)
      && entryName(entry).toLowerCase() === name.toLowerCase());
    if (match === -1 && entries.length === names.length && !used.has(index)
      && !names.some(next => next.toLowerCase() === entryName(entries[index]).toLowerCase())) {
      match = index;
    }
    used.add(match);
    const original = entries[match];
    return original && typeof original === 'object' ? { ...original, name } : name;
  });
}