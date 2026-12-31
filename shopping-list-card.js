// Units people and other apps write next to an amount, such as "Milk (4 bottles)" or "2 kg tomatoes".
// All languages count at once, since a list can mix them. The words are the same as in units.py of
// Shopping List Catalog, so the card and the catalog read a list the same way.
const UNITS = `
  mg g gr kg kgs hg ml cl dl l
  gram grams kilo kilos kilogram kilograms liter liters litre litres lb lbs pound pounds oz ounce ounces
  gallon gallons quart quarts pint pints cup cups pc pcs piece pieces pack packs packet packets package
  packages pkg roll rolls bottle bottles can cans tin tins jar jars box boxes bag bags carton cartons tub tubs
  tube tubes loaf loaves bunch bunches head heads dozen dozens unit units serving servings slice slices case
  cases
  stk styk stykker pakke pakker pk pose poser æske æsker kasse kasser flaske flasker dåse dåser glas karton
  kartoner tuber net bundt bundter rulle ruller skive skiver dusin bakke bakker bæger bægre
  pond ons stuk stuks pak pakken pakje pakjes zak zakken zakje zakjes blik blikken blikje blikjes fles flessen
  flesje flesjes doos doosje doosjes pot potten potje potjes bakje bakjes kuipje kuipjes krat kratten beker
  bekers bos bosje bosjes tros trossen krop kroppen rol rollen reep repen plak plakken plakje plakjes sneetje
  sneetjes netje netjes
  gramme grammes kilogramme kilogrammes pièce pièces tranche tranches douzaine douzaines bouteille bouteilles
  canette canettes brique briques boîte boîtes paquet paquets sachet sachets sac sacs barquette barquettes
  bocal bocaux pots botte bottes bouquet bouquets rouleau rouleaux tablette tablettes unité unités caisse
  caisses filet filets gousse gousses
  gramm kilogramm pfund stück stücke packung packungen päckchen paket pakete pck beutel tüte tüten schachtel
  schachteln kartons dose dosen gläser flasche flaschen becher tuben kiste kisten kasten kästen sack säcke
  netz netze schale schalen bund kopf köpfe laib laibe rolle tafel tafeln scheibe scheiben dutzend
  ק"ג קג קילו גרם ליטר מ"ל יח' יחידה יחידות חבילה חבילות מארז מארזים שקית שקיות קופסה קופסא קופסאות פחית פחיות
  צנצנת צנצנות בקבוק בקבוקים קרטון קרטונים כיכר כיכרות פרוסה פרוסות ראש ראשים צרור צרורות גליל גלילים תריסר
  grammo grammi chilo chilogrammo chilogrammi etto etti litro litri pz pezzo pezzi dozzina dozzine pacco
  pacchi pacchetto pacchetti confezione confezioni bottiglia bottiglie lattina lattine scatola scatole
  scatoletta scatolette barattolo barattoli vasetto vasetti vaschetta vaschette cassa casse mazzo mazzi cespo
  cespi spicchio spicchi rotolo rotoli busta buste sacchetto sacchetti fetta fette tubetto tubetti cartone
  cartoni
  gramy gramów kilogramy kilogramów deko dag litr litry litrów tuzin tuziny szt sztuka sztuki sztuk opakowanie
  opakowania opakowań paczka paczki paczek puszka puszki puszek butelka butelki butelek słoik słoiki słoików
  kartony kartonów zgrzewka zgrzewki zgrzewek skrzynka skrzynki skrzynek torebka torebki torebek siatka siatki
  siatek tubka tubki tubek rolka rolki rolek tabliczka tabliczki tabliczek bochenek bochenki bochenków kromka
  kromki kromek plasterek plasterki plasterków pęczek pęczki pęczków główka główki główek kubek kubki kubków
  grama gramas quilo quilos quilograma quilogramas litros un und unidade unidades peça peças dúzia dúzias
  pacote pacotes garrafa garrafas lata latas frasco frascos pote potes boião boiões caixa caixas bandeja
  bandejas saco sacos saqueta saquetas sacola sacolas rolo rolos fatia fatias maço maços cacho cachos
  embalagem embalagens tubo tubos barra barras cabeça cabeças
  gramo gramos kilogramo kilogramos unidad ud uds pieza piezas docena docenas paquete paquetes botella
  botellas bote botes tarro tarros brik briks caja cajas cartón cartones sobre sobres malla mallas manojo
  manojos loncha lonchas rebanada rebanadas rodaja rodajas bolsa bolsas rollo rollos racimo racimos
  hekto st styck stycken pkt förpackning förpackningar förp påse påsar ask askar låda lådor flaska flaskor
  burk burkar kartong kartonger nät knippe knippen bunt buntar rullar back backar säck säckar skiva skivor
  dussin limpa limpor bit bitar
`.trim().split(/\s+/);

// Chinese is written without spaces, as in 2瓶牛奶.
const CHINESE_UNITS = `
  公斤 千克 台斤 斤 克 公升 升 毫升 瓶 盒 包 袋 罐 个 個 只 隻 支 条 條 箱 打 片 块 塊 卷 捆 把 颗 顆 份 桶 件 串 根 排
`.trim().split(/\s+/);

function buildName(config, subtitle) {
  const base = subtitle ? `${config.title} - ${subtitle}` : config.title;
  return config.list_prefix ? `${config.list_prefix} - ${base}` : base;
}

function keepZero(config) {
  return !!config.enable_quantity && config.remove_zero === false;
}

// Phones type curly apostrophes and quotes, and Hebrew has its own, so they all count as the straight ones.
const straightQuotes = value => String(value).normalize('NFC')
  .replace(/[\u2018\u2019\u02bc\u00b4\u05f3]/g, "'").replace(/[\u201c\u201d\u05f4]/g, '"');

// Acute, grave, and circumflex accents are mixed up in loan words such as crème and café. Other marks make
// letters of their own, such as the Swedish å and ö, so they still tell names apart.
function foldSpelling(value) {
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
function itemNames(summary) {
  return readSummary(String(summary)).map(reading => reading.name);
}

function itemSummary(config, fullName, quantity, unit = null) {
  if (!config.enable_quantity) return fullName;
  if (unit && quantity !== 1) return `${fullName} (${quantity} ${unit})`;
  return keepZero(config) || quantity > 1 ? `${fullName} (${quantity})` : fullName;
}

function matchItem(items, fullName, config) {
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

function planItemAction(config, items, subtitle, action = 'toggle') {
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

function planListAddition(items, text) {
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

// Card and editor texts. Keys ending in _one/_other are picked by count.
var en = {
  'card.loading_list': 'Loading list...',
  'card.refresh_list': 'Refresh list',
  'card.refresh_failed': 'Could not refresh the list.',
  'card.decrease_quantity': 'Decrease quantity',
  'card.increase_quantity': 'Increase quantity',
  'card.quantity': 'Quantity: {count}',
  'card.toggle_types': 'Toggle types',
  'card.wait_reconnect': 'Wait for the to-do list to reconnect.',
  'card.update_failed': 'Could not update the to-do list.',

  'undo.restoring': 'Restoring items...',
  'undo.removed_item': 'Removed {name}',
  'undo.removed_items': 'Removed {count} items',
  'undo.label': 'Undo: {message}',
  'undo.failed': 'Could not undo the removal.',

  'store.disconnected': 'Disconnected from Home Assistant.',
  'store.entity_not_found': 'Entity not found: {entity}',
  'store.list_unavailable': 'The to-do list is unavailable.',
  'store.live_unavailable': 'Live updates are unavailable. Reconnecting...',
  'store.live_reconnecting': 'Live updates are reconnecting...',
  'store.invalid_list': 'Home Assistant returned an invalid to-do list.',
  'store.refresh_retrying': 'Could not refresh the to-do list. Retrying...',
  'store.wait_reconnect': 'Wait for the to-do list to reconnect.',
  'store.undo_changed': 'The list changed since this removal. Undo will not overwrite an existing item.',
  'store.undo_no_quantities': 'This list no longer supports restoring item quantities.',
  'store.undo_no_restore': 'This list does not support restoring removed items.',
  'store.undo_no_descriptions': 'This list no longer supports restoring item descriptions.',
  'store.undo_no_due_dates': 'This list no longer supports restoring item due dates.',
  'store.undo_connection_changed': 'The list connection changed. Refresh before trying Undo again.',
  'store.sort_connection_changed': 'The list connection changed while sorting.',
  'store.update_connection_changed': 'The list connection changed during the update.',
  'store.request_rejected': 'Home Assistant rejected the request.',
  'store.update_failed_one': 'Could not update {count} item. {detail}',
  'store.update_failed_other': 'Could not update {count} items. {detail}',
  'store.update_unconfirmed': 'The update is not confirmed. Refresh the list before trying again.',

  'catalog.default_title': 'Shopping',
  'catalog.region': 'Shopping catalog',
  'catalog.shopping_list': 'Shopping list',
  'catalog.unavailable': 'The product catalog is unavailable.',
  'catalog.add_item_to_list': 'Add item to shopping list',
  'catalog.open_list': 'Open shopping list',
  'catalog.hide_list': 'Hide shopping list',
  'catalog.close_list': 'Close shopping list',
  'catalog.loading_list': 'Loading shopping list...',
  'catalog.open_list_failed': 'Could not open the shopping list. {detail}',
  'catalog.card_helpers_unavailable': 'Home Assistant card helpers are unavailable.',
  'catalog.todo_card_not_created': 'Home Assistant did not create the to-do list card.',
  'catalog.todo_card_timeout': 'Loading the native to-do card timed out.',
  'catalog.retry_list': 'Retry loading shopping list',
  'catalog.refresh_list': 'Refresh shopping list',
  'catalog.search_label': 'Search catalog',
  'catalog.search_placeholder': 'Search products',
  'catalog.clear_search': 'Clear search',
  'catalog.on_list': 'On list',
  'catalog.suggested': 'Suggested',
  'catalog.suggested_hint': 'Products you usually buy around now',
  'catalog.categories': 'Product categories',
  'catalog.all': 'All',
  'catalog.sort': 'Sort list in store order',
  'catalog.sorting': 'Sorting list...',
  'catalog.sorted': 'List is in store order',
  'catalog.sort_wait_reconnect': 'Wait for the shopping list to reconnect.',
  'catalog.sort_busy': 'Wait for the current update to finish, then sort again.',
  'catalog.sort_moved_one': 'Moved {count} item into store order.',
  'catalog.sort_moved_other': 'Moved {count} items into store order.',
  'catalog.sort_unchanged': 'The list is already in store order.',
  'catalog.sort_failed': 'Could not sort the list. {detail}',
  'catalog.add_input': 'Item to add',
  'catalog.add_placeholder': 'Add to shopping list',
  'catalog.add_submit': 'Add item',
  'catalog.add_close': 'Close add item',
  'catalog.add_suggestions': 'Suggestions',
  'catalog.add_suggestion': 'Add {name}',
  'catalog.add_unsupported': 'This list does not support adding items.',
  'catalog.add_wait_reconnect': 'Wait for the shopping list to reconnect.',
  'catalog.add_pending': 'This item is still being updated.',
  'catalog.adding': 'Adding item...',
  'catalog.update_unsupported': 'This list does not support updating an existing item.',
  'catalog.added': 'Added {name}.',
  'catalog.already_on_list': 'This item is already on the list.',
  'catalog.add_failed': 'Could not add the item.',
  'catalog.empty_categories': 'No products in the selected categories.',
  'catalog.empty': 'The product catalog is empty.',
  'catalog.empty_suggested': 'No suggestions right now. They appear as you check off purchases.',
  'catalog.empty_on_list': 'No catalog products match the selected list filters.',
  'catalog.empty_search': 'No products match your search.',
  'catalog.suggestion': 'Suggested: you usually buy this {frequency}, {since}',
  'catalog.suggestion_daily': 'daily',
  'catalog.suggestion_weekly': 'weekly',
  'catalog.suggestion_every_one': 'every {count} day',
  'catalog.suggestion_every_other': 'every {count} days',
  'catalog.suggestion_since_one': 'last bought {count} day ago',
  'catalog.suggestion_since_other': 'last bought {count} days ago',
  'catalog.missing_title': 'Not in the catalog yet',
  'catalog.missing_hint': 'You checked these off on different days, but they aren\'t products yet.',
  'catalog.missing_new': '{count} new',
  'catalog.missing_toggle_one': '{count} product not in the catalog',
  'catalog.missing_toggle_other': '{count} products not in the catalog',
  'catalog.missing_bought_one': 'Bought {count} time, last on {date}',
  'catalog.missing_bought_other': 'Bought {count} times, last on {date}',
  'catalog.add_to_list': 'Add to list',
  'catalog.add_to_catalog': 'Add to catalog',
  'catalog.dont_suggest': 'Don\'t suggest',
  'catalog.stop_suggesting': 'Stop suggesting {name}',
  'catalog.stop_suggesting_confirm': 'Stop suggesting {name}? It won\'t appear here again.',
  'catalog.add_as_variant': 'Add to {title} as {variant}',
  'catalog.added_to': 'Added to {title}.',
  'catalog.category_for': 'Category for {name}',
  'catalog.choose_category': 'Choose a category',
  'catalog.add': 'Add',
  'catalog.cancel': 'Cancel',
  'catalog.adding_to_catalog': 'Adding to the catalog...',
  'catalog.request_failed': 'Something went wrong. Try again.',

  'editor.card_mode': 'Card mode',
  'editor.mode_single': 'Single',
  'editor.mode_catalog': 'Catalog',
  'editor.no_todo_title': 'No to-do lists found.',
  'editor.no_todo_text': 'You need a to-do entity before this card will work.',
  'editor.learn_more': 'Learn more',
  'editor.panel_content': 'Content',
  'editor.todo_entity': 'To-do list entity',
  'editor.title': 'Title',
  'editor.subtitle': 'Subtitle',
  'editor.variants': 'Variants',
  'editor.types_sort': 'Sort types',
  'editor.sort_as_listed': 'As listed',
  'editor.sort_asc': 'Alphabetical (A-Z)',
  'editor.sort_desc': 'Alphabetical (Z-A)',
  'editor.image_url_optional': 'Image URL (optional)',
  'editor.image_url_placeholder': '/local/... or https://...',
  'editor.image_base_optional': 'Image base path (optional)',
  'editor.image_hint': 'Upload an image above or paste a URL. Or set a base path and the card will try {file} in several variants (dash, underscore, space, joined) from the title.',
  'editor.list_prefix_optional': 'List prefix (optional)',
  'editor.list_prefix_placeholder': 'e.g. Dairy',
  'editor.list_prefix_helper': 'Stored in the list as \'Prefix - Title\' for category sorting; display is unchanged.',
  'editor.panel_layout': 'Layout & Display',
  'editor.layout': 'Layout',
  'editor.horizontal': 'Horizontal',
  'editor.vertical': 'Vertical',
  'editor.show_name': 'Show title and subtitle',
  'editor.show_name_desc': 'Turn off for an icon-only card.',
  'editor.colorize': 'Tint background when on',
  'editor.colorize_desc': 'Subtle wash of the on-color across the card.',
  'editor.panel_icons': 'Icons & Colors',
  'editor.off_state': 'Off state',
  'editor.off_icon': 'Off icon',
  'editor.off_color': 'Off color',
  'editor.pick_off_color': 'Pick off color',
  'editor.on_state': 'On state',
  'editor.on_icon': 'On icon',
  'editor.on_color': 'On color',
  'editor.pick_on_color': 'Pick on color',
  'editor.color_hint': 'Use an HA color name ({names}...) to follow the theme, or a {hex} value.',
  'editor.panel_behavior': 'Behavior',
  'editor.enable_quantity': 'Enable quantity',
  'editor.enable_quantity_desc': 'Show + / - buttons to track how many of this item you need.',
  'editor.quantity_step': 'Quantity step',
  'editor.quantity_step_helper': 'How much +/- adjusts',
  'editor.quantity_max': 'Quantity max',
  'editor.quantity_max_helper': 'Optional cap',
  'editor.keep_zero': 'Keep item at zero',
  'editor.keep_zero_desc': 'Keep the item as "Name (0)" instead of deleting it, and always show the quantity in parentheses.',
  'editor.hold_action': 'Hold action',
  'editor.hold_remove': 'Remove item (default)',
  'editor.hold_more_info': 'Open more-info',
  'editor.hold_none': 'None',
  'editor.haptic': 'Haptic feedback',
  'editor.haptic_desc': 'Short vibration on tap and hold (mobile only).',
  'editor.undo': 'Undo button',
  'editor.undo_desc': 'Briefly show an Undo button on the card after removing an item.',
  'editor.add_variant': 'Add variant',
  'editor.variant_name': 'Variant name',
  'editor.move_up': 'Move up',
  'editor.move_down': 'Move down',
  'editor.image_and_icon': 'Image and icon',
  'editor.remove_variant': 'Remove variant',
  'editor.image_url': 'Image URL',
  'editor.icon': 'Icon',
  'editor.variant_name_required': 'Enter a variant name.',
  'editor.variant_name_unique': 'Variant names must be unique.',

  'catalog_editor.panel_catalog': 'Catalog',
  'catalog_editor.catalog_sensor': 'Catalog sensor',
  'catalog_editor.catalog_attribute': 'Catalog attribute (optional)',
  'catalog_editor.edit_products': 'Edit products',
  'catalog_editor.starter': 'Starter JSON',
  'catalog_editor.starter_title': 'Download starter catalog',
  'catalog_editor.setup_guide': 'Setup guide',
  'catalog_editor.todo_list': 'To-do list',
  'catalog_editor.max_columns': 'Maximum columns',
  'catalog_editor.columns': 'Columns',
  'catalog_editor.fixed_columns': 'Fixed columns',
  'catalog_editor.use_attribute': 'Use attribute: {name}',
  'catalog_editor.use_category_attributes': 'Use category attributes',
  'catalog_editor.no_sensor': 'No catalog sensor selected.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} category',
  'catalog_editor.source_categories_other': '{count} categories',
  'catalog_editor.source_products_one': '{count} product',
  'catalog_editor.source_products_other': '{count} products',
  'catalog_editor.no_categories_found': 'No category arrays found in this source.',
  'catalog_editor.panel_display': 'Display',
  'catalog_editor.all_categories': 'All categories',
  'catalog_editor.categories': 'Categories',
  'catalog_editor.product_order': 'Product order',
  'catalog_editor.order_catalog': 'As in the catalog',
  'catalog_editor.order_name': 'By name',
  'catalog_editor.show_category_tabs': 'Category tabs',
  'catalog_editor.show_search': 'Search',
  'catalog_editor.show_item_count': 'Item count',
  'catalog_editor.show_list_button': 'Shopping list button',
  'catalog_editor.show_add_button': 'Add item button',
  'catalog_editor.show_suggested': 'Suggested filter',
  'catalog_editor.missing_products': 'Products not in the catalog',
  'catalog_editor.missing_bottom': 'At the bottom of All',
  'catalog_editor.missing_suggested': 'With the Suggested filter',
  'catalog_editor.missing_button': 'Toolbar button',
  'catalog_editor.missing_hidden': 'Hidden',
  'catalog_editor.panel_store_order': 'Store order',
  'catalog_editor.store_sort': 'Sort the list by',
  'catalog_editor.sort_categories': 'Categories',
  'catalog_editor.sort_items': 'Items',
  'catalog_editor.show_sort_button': 'Sort button',
  'catalog_editor.auto_sort': 'Sort automatically when items are added',
  'catalog_editor.walk_order': 'Walk order',
  'catalog_editor.use_catalog_order': 'Use catalog order',
  'catalog_editor.use_learned_order': 'Use learned order',
  'catalog_editor.trips_one': '{count} trip',
  'catalog_editor.trips_other': '{count} trips',
  'catalog_editor.learned_applied': 'Using the order learned from your last {trips}.',
  'catalog_editor.learned_offer': 'Learned from the order you checked items off in your last {trips}: {order}.',
  'catalog_editor.order_hint_items': 'Items follow this order. Products inside a category follow the catalog order unless you split the category.',
  'catalog_editor.order_hint_categories': 'Items are grouped in this order and keep their current order inside each category. Split a category to place its products separately.',
  'catalog_editor.order_picker': 'Category or product to add',
  'catalog_editor.order_picker_placeholder': 'Choose a category or product',
  'catalog_editor.entry_category_one': 'Category \u00b7 {count} product',
  'catalog_editor.entry_category_other': 'Category \u00b7 {count} products',
  'catalog_editor.entry_product': 'Product \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Not in the catalog',
  'catalog_editor.move_up': 'Move {name} up',
  'catalog_editor.move_down': 'Move {name} down',
  'catalog_editor.split': 'Split {name} into products',
  'catalog_editor.remove': 'Remove {name}',
  'catalog_editor.panel_defaults': 'Product defaults',
  'catalog_editor.image_base': 'Image base path',
  'catalog_editor.quantity_controls': 'Quantity controls',
  'catalog_editor.quantity_max': 'Quantity maximum',
  'catalog_editor.keep_zero': 'Keep items at zero',

  'products_editor.loading': 'Loading products...',
  'products_editor.file_error': '{error} Fix the file, then reopen the editor.',
  'products_editor.load_failed': 'The catalog could not be loaded.',
  'products_editor.category_required': 'Enter a category name.',
  'products_editor.category_unique': 'Category names must be unique.',
  'products_editor.title_required': 'Enter a title.',
  'products_editor.back_to_products': 'Back to products',
  'products_editor.discard': 'Discard changes',
  'products_editor.save': 'Save products',
  'products_editor.all_products': 'All products',
  'products_editor.card_settings': 'Card settings',
  'products_editor.edit_product': 'Edit product',
  'products_editor.title': 'Products',
  'products_editor.title_named': 'Products: {title}',
  'products_editor.saved_to': 'Saved to {path} in your configuration folder.',
  'products_editor.category_name': 'Category name',
  'products_editor.delete_category': 'Delete category',
  'products_editor.delete_category_confirm_one': 'Delete "{name}" and its {count} product?',
  'products_editor.delete_category_confirm_other': 'Delete "{name}" and its {count} products?',
  'products_editor.this_category': 'this category',
  'products_editor.add_product': 'Add product',
  'products_editor.no_categories': 'No categories yet.',
  'products_editor.add_category': 'Add category',
  'products_editor.candidates_title': 'Bought but not in the catalog',
  'products_editor.candidates_hint': 'Items checked off on different days that aren\'t products yet.',
  'products_editor.dismiss': 'Dismiss {name}',
  'products_editor.unnamed_category': 'Unnamed category',
  'products_editor.add_new_product': 'Add as new product',
  'products_editor.dismiss_failed': '{name} could not be dismissed.',
  'products_editor.untitled_product': 'Untitled product',
  'products_editor.variant_count_one': '{count} variant',
  'products_editor.variant_count_other': '{count} variants',
  'products_editor.edit': 'Edit {name}',
  'products_editor.delete_product': 'Delete product',
  'products_editor.move_category_up': 'Move category up',
  'products_editor.move_category_down': 'Move category down',
  'products_editor.move_product_up': 'Move product up',
  'products_editor.move_product_down': 'Move product down',
  'products_editor.category': 'Category',
  'products_editor.saving': 'Saving...',
  'products_editor.fix_problems_one': 'Fix {count} problem before saving.',
  'products_editor.fix_problems_other': 'Fix {count} problems before saving.',
  'products_editor.unsaved': 'Unsaved changes',
  'products_editor.all_saved': 'All changes saved',
  'products_editor.reload': 'Reload',
  'products_editor.conflict': 'The catalog was changed somewhere else after you opened it. Reload to get the latest version; your unsaved changes here will be lost.',
  'products_editor.save_failed': 'The catalog could not be saved.',
  'products_editor.discard_confirm': 'Discard unsaved product changes?',
};

// Danish. See en.js for the key structure.
var da = {
  'card.loading_list': 'Indlæser liste...',
  'card.refresh_list': 'Opdater liste',
  'card.refresh_failed': 'Listen kunne ikke opdateres.',
  'card.decrease_quantity': 'Reducer antal',
  'card.increase_quantity': 'Forøg antal',
  'card.quantity': 'Antal: {count}',
  'card.toggle_types': 'Vis eller skjul varianter',
  'card.wait_reconnect': 'Vent på, at huskelisten får forbindelse igen.',
  'card.update_failed': 'Huskelisten kunne ikke opdateres.',

  'undo.restoring': 'Gendanner varer...',
  'undo.removed_item': '{name} er fjernet',
  'undo.removed_items': '{count} varer er fjernet',
  'undo.label': 'Fortryd: {message}',
  'undo.failed': 'Fjernelsen kunne ikke fortrydes.',

  'store.disconnected': 'Ingen forbindelse til Home Assistant.',
  'store.entity_not_found': 'Entiteten blev ikke fundet: {entity}',
  'store.list_unavailable': 'Huskelisten er ikke tilgængelig.',
  'store.live_unavailable': 'Liveopdateringer er ikke tilgængelige. Opretter forbindelse igen...',
  'store.live_reconnecting': 'Liveopdateringer opretter forbindelse igen...',
  'store.invalid_list': 'Home Assistant returnerede en ugyldig huskeliste.',
  'store.refresh_retrying': 'Huskelisten kunne ikke opdateres. Prøver igen...',
  'store.wait_reconnect': 'Vent på, at huskelisten får forbindelse igen.',
  'store.undo_changed': 'Listen er ændret siden denne fjernelse. Fortryd overskriver ikke en eksisterende vare.',
  'store.undo_no_quantities': 'Denne liste understøtter ikke længere gendannelse af antal.',
  'store.undo_no_restore': 'Denne liste understøtter ikke gendannelse af fjernede varer.',
  'store.undo_no_descriptions': 'Denne liste understøtter ikke længere gendannelse af beskrivelser.',
  'store.undo_no_due_dates': 'Denne liste understøtter ikke længere gendannelse af forfaldsdatoer.',
  'store.undo_connection_changed': 'Forbindelsen til listen er ændret. Opdater, før du prøver at fortryde igen.',
  'store.sort_connection_changed': 'Forbindelsen til listen blev ændret under sorteringen.',
  'store.update_connection_changed': 'Forbindelsen til listen blev ændret under opdateringen.',
  'store.request_rejected': 'Home Assistant afviste anmodningen.',
  'store.update_failed_one': '{count} vare kunne ikke opdateres. {detail}',
  'store.update_failed_other': '{count} varer kunne ikke opdateres. {detail}',
  'store.update_unconfirmed': 'Opdateringen er ikke bekræftet. Opdater listen, før du prøver igen.',

  'catalog.default_title': 'Indkøb',
  'catalog.region': 'Indkøbskatalog',
  'catalog.shopping_list': 'Indkøbsliste',
  'catalog.unavailable': 'Produktkataloget er ikke tilgængeligt.',
  'catalog.add_item_to_list': 'Føj vare til indkøbslisten',
  'catalog.open_list': 'Åbn indkøbslisten',
  'catalog.hide_list': 'Skjul indkøbslisten',
  'catalog.close_list': 'Luk indkøbslisten',
  'catalog.loading_list': 'Indlæser indkøbslisten...',
  'catalog.open_list_failed': 'Indkøbslisten kunne ikke åbnes. {detail}',
  'catalog.card_helpers_unavailable': 'Home Assistants korthjælpere er ikke tilgængelige.',
  'catalog.todo_card_not_created': 'Home Assistant oprettede ikke huskelistekortet.',
  'catalog.todo_card_timeout': 'Det tog for lang tid at indlæse Home Assistants huskelistekort.',
  'catalog.retry_list': 'Prøv at indlæse indkøbslisten igen',
  'catalog.refresh_list': 'Opdater indkøbslisten',
  'catalog.search_label': 'Søg i kataloget',
  'catalog.search_placeholder': 'Søg efter produkter',
  'catalog.clear_search': 'Ryd søgning',
  'catalog.on_list': 'På listen',
  'catalog.suggested': 'Foreslået',
  'catalog.suggested_hint': 'Produkter, du plejer at købe omkring nu',
  'catalog.categories': 'Produktkategorier',
  'catalog.all': 'Alle',
  'catalog.sort': 'Sortér listen i butiksrækkefølge',
  'catalog.sorting': 'Sorterer listen...',
  'catalog.sorted': 'Listen er i butiksrækkefølge',
  'catalog.sort_wait_reconnect': 'Vent på, at indkøbslisten får forbindelse igen.',
  'catalog.sort_busy': 'Vent, til den igangværende opdatering er færdig, og sortér så igen.',
  'catalog.sort_moved_one': '{count} vare er flyttet på plads i butiksrækkefølgen.',
  'catalog.sort_moved_other': '{count} varer er flyttet på plads i butiksrækkefølgen.',
  'catalog.sort_unchanged': 'Listen er allerede i butiksrækkefølge.',
  'catalog.sort_failed': 'Listen kunne ikke sorteres. {detail}',
  'catalog.add_input': 'Vare, der skal tilføjes',
  'catalog.add_placeholder': 'Føj til indkøbslisten',
  'catalog.add_submit': 'Tilføj vare',
  'catalog.add_close': 'Luk Tilføj vare',
  'catalog.add_suggestions': 'Forslag',
  'catalog.add_suggestion': 'Tilføj {name}',
  'catalog.add_unsupported': 'Denne liste understøtter ikke tilføjelse af varer.',
  'catalog.add_wait_reconnect': 'Vent på, at indkøbslisten får forbindelse igen.',
  'catalog.add_pending': 'Denne vare er stadig ved at blive opdateret.',
  'catalog.adding': 'Tilføjer vare...',
  'catalog.update_unsupported': 'Denne liste understøtter ikke opdatering af en eksisterende vare.',
  'catalog.added': '{name} er tilføjet.',
  'catalog.already_on_list': 'Denne vare er allerede på listen.',
  'catalog.add_failed': 'Varen kunne ikke tilføjes.',
  'catalog.empty_categories': 'Ingen produkter i de valgte kategorier.',
  'catalog.empty': 'Produktkataloget er tomt.',
  'catalog.empty_suggested': 'Ingen forslag lige nu. De dukker op, når du krydser indkøb af.',
  'catalog.empty_on_list': 'Ingen katalogprodukter matcher de valgte listefiltre.',
  'catalog.empty_search': 'Ingen produkter matcher din søgning.',
  'catalog.suggestion': 'Foreslået: du plejer at købe dette {frequency}, {since}',
  'catalog.suggestion_daily': 'hver dag',
  'catalog.suggestion_weekly': 'hver uge',
  'catalog.suggestion_every_one': 'hver dag',
  'catalog.suggestion_every_other': 'med {count} dages mellemrum',
  'catalog.suggestion_since_one': 'sidst købt for {count} dag siden',
  'catalog.suggestion_since_other': 'sidst købt for {count} dage siden',
  'catalog.missing_title': 'Endnu ikke i kataloget',
  'catalog.missing_hint': 'Du har krydset disse af på forskellige dage, men de er ikke produkter endnu.',
  'catalog.missing_new_one': '{count} ny',
  'catalog.missing_new_other': '{count} nye',
  'catalog.missing_toggle_one': '{count} produkt er ikke i kataloget',
  'catalog.missing_toggle_other': '{count} produkter er ikke i kataloget',
  'catalog.missing_bought_one': 'Købt {count} gang, senest {date}',
  'catalog.missing_bought_other': 'Købt {count} gange, senest {date}',
  'catalog.add_to_list': 'Føj til listen',
  'catalog.add_to_catalog': 'Føj til kataloget',
  'catalog.dont_suggest': 'Foreslå ikke',
  'catalog.stop_suggesting': 'Stop med at foreslå {name}',
  'catalog.stop_suggesting_confirm': 'Stop med at foreslå {name}? Varen vises ikke her igen.',
  'catalog.add_as_variant': 'Føj til {title} som {variant}',
  'catalog.added_to': 'Føjet til {title}.',
  'catalog.category_for': 'Kategori for {name}',
  'catalog.choose_category': 'Vælg en kategori',
  'catalog.add': 'Tilføj',
  'catalog.cancel': 'Annuller',
  'catalog.adding_to_catalog': 'Føjer til kataloget...',
  'catalog.request_failed': 'Noget gik galt. Prøv igen.',

  'editor.card_mode': 'Korttilstand',
  'editor.mode_single': 'Enkelt vare',
  'editor.mode_catalog': 'Katalog',
  'editor.no_todo_title': 'Ingen huskelister fundet.',
  'editor.no_todo_text': 'Du skal have en huskeliste-entitet, før kortet virker.',
  'editor.learn_more': 'Læs mere',
  'editor.panel_content': 'Indhold',
  'editor.todo_entity': 'Huskeliste-entitet',
  'editor.title': 'Titel',
  'editor.subtitle': 'Undertitel',
  'editor.variants': 'Varianter',
  'editor.types_sort': 'Sortér varianter',
  'editor.sort_as_listed': 'Som angivet',
  'editor.sort_asc': 'Alfabetisk (A-Å)',
  'editor.sort_desc': 'Alfabetisk (Å-A)',
  'editor.image_url_optional': 'Billed-URL (valgfrit)',
  'editor.image_url_placeholder': '/local/... eller https://...',
  'editor.image_base_optional': 'Basissti til billeder (valgfrit)',
  'editor.image_hint': 'Upload et billede ovenfor, eller indsæt en URL. Du kan også angive en basissti, så prøver kortet {file} i flere varianter (bindestreg, understregning, mellemrum, sammenskrevet) ud fra titlen.',
  'editor.list_prefix_optional': 'Listepræfiks (valgfrit)',
  'editor.list_prefix_placeholder': 'f.eks. Mejeri',
  'editor.list_prefix_helper': 'Gemmes på listen som \'Præfiks - Titel\' til sortering efter kategori; visningen ændres ikke.',
  'editor.panel_layout': 'Layout og visning',
  'editor.layout': 'Layout',
  'editor.horizontal': 'Vandret',
  'editor.vertical': 'Lodret',
  'editor.show_name': 'Vis titel og undertitel',
  'editor.show_name_desc': 'Slå fra for et kort med kun et ikon.',
  'editor.colorize': 'Farv baggrunden, når varen er på listen',
  'editor.colorize_desc': 'Et let skær af til-farven på hele kortet.',
  'editor.panel_icons': 'Ikoner og farver',
  'editor.off_state': 'Fra-tilstand',
  'editor.off_icon': 'Fra-ikon',
  'editor.off_color': 'Fra-farve',
  'editor.pick_off_color': 'Vælg fra-farve',
  'editor.on_state': 'Til-tilstand',
  'editor.on_icon': 'Til-ikon',
  'editor.on_color': 'Til-farve',
  'editor.pick_on_color': 'Vælg til-farve',
  'editor.color_hint': 'Brug et HA-farvenavn ({names}...) for at følge temaet, eller en {hex}-værdi.',
  'editor.panel_behavior': 'Funktion',
  'editor.enable_quantity': 'Aktivér antal',
  'editor.enable_quantity_desc': 'Vis knapperne + / - for at holde styr på, hvor mange du skal bruge.',
  'editor.quantity_step': 'Trin for antal',
  'editor.quantity_step_helper': 'Hvor meget +/- ændrer',
  'editor.quantity_max': 'Maksimalt antal',
  'editor.quantity_max_helper': 'Valgfri grænse',
  'editor.keep_zero': 'Behold varen ved nul',
  'editor.keep_zero_desc': 'Behold varen som "Navn (0)" i stedet for at slette den, og vis altid antallet i parentes.',
  'editor.hold_action': 'Handling ved langt tryk',
  'editor.hold_remove': 'Fjern vare (standard)',
  'editor.hold_more_info': 'Åbn mere info',
  'editor.hold_none': 'Ingen',
  'editor.haptic': 'Haptisk feedback',
  'editor.haptic_desc': 'Kort vibration ved tryk og langt tryk (kun mobil).',
  'editor.undo': 'Fortryd-knap',
  'editor.undo_desc': 'Vis kortvarigt en Fortryd-knap på kortet, når en vare er fjernet.',
  'editor.add_variant': 'Tilføj variant',
  'editor.variant_name': 'Variantnavn',
  'editor.move_up': 'Flyt op',
  'editor.move_down': 'Flyt ned',
  'editor.image_and_icon': 'Billede og ikon',
  'editor.remove_variant': 'Fjern variant',
  'editor.image_url': 'Billed-URL',
  'editor.icon': 'Ikon',
  'editor.variant_name_required': 'Angiv et variantnavn.',
  'editor.variant_name_unique': 'Variantnavne skal være unikke.',

  'catalog_editor.panel_catalog': 'Katalog',
  'catalog_editor.catalog_sensor': 'Katalogsensor',
  'catalog_editor.catalog_attribute': 'Katalogattribut (valgfrit)',
  'catalog_editor.edit_products': 'Rediger produkter',
  'catalog_editor.starter': 'Start-JSON',
  'catalog_editor.starter_title': 'Download startkatalog',
  'catalog_editor.setup_guide': 'Opsætningsguide',
  'catalog_editor.todo_list': 'Huskeliste',
  'catalog_editor.max_columns': 'Maksimalt antal kolonner',
  'catalog_editor.columns': 'Kolonner',
  'catalog_editor.fixed_columns': 'Fast antal kolonner',
  'catalog_editor.use_attribute': 'Brug attribut: {name}',
  'catalog_editor.use_category_attributes': 'Brug kategoriattributter',
  'catalog_editor.no_sensor': 'Ingen katalogsensor valgt.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} kategori',
  'catalog_editor.source_categories_other': '{count} kategorier',
  'catalog_editor.source_products_one': '{count} produkt',
  'catalog_editor.source_products_other': '{count} produkter',
  'catalog_editor.no_categories_found': 'Der blev ikke fundet nogen kategorilister i denne kilde.',
  'catalog_editor.panel_display': 'Visning',
  'catalog_editor.all_categories': 'Alle kategorier',
  'catalog_editor.categories': 'Kategorier',
  'catalog_editor.product_order': 'Produktrækkefølge',
  'catalog_editor.order_catalog': 'Som i kataloget',
  'catalog_editor.order_name': 'Efter navn',
  'catalog_editor.show_category_tabs': 'Kategorifaner',
  'catalog_editor.show_search': 'Søgning',
  'catalog_editor.show_item_count': 'Antal varer',
  'catalog_editor.show_list_button': 'Knap til indkøbsliste',
  'catalog_editor.show_add_button': 'Knap til at tilføje vare',
  'catalog_editor.show_suggested': 'Filteret Foreslået',
  'catalog_editor.missing_products': 'Produkter, der ikke er i kataloget',
  'catalog_editor.missing_bottom': 'Nederst under Alle',
  'catalog_editor.missing_suggested': 'Sammen med filteret Foreslået',
  'catalog_editor.missing_button': 'Knap på værktøjslinjen',
  'catalog_editor.missing_hidden': 'Skjult',
  'catalog_editor.panel_store_order': 'Butiksrækkefølge',
  'catalog_editor.store_sort': 'Sortér listen efter',
  'catalog_editor.sort_categories': 'Kategorier',
  'catalog_editor.sort_items': 'Varer',
  'catalog_editor.show_sort_button': 'Sorteringsknap',
  'catalog_editor.auto_sort': 'Sortér automatisk, når varer tilføjes',
  'catalog_editor.walk_order': 'Rækkefølge gennem butikken',
  'catalog_editor.use_catalog_order': 'Brug katalogets rækkefølge',
  'catalog_editor.use_learned_order': 'Brug lært rækkefølge',
  'catalog_editor.trips_one': '{count} indkøbstur',
  'catalog_editor.trips_other': '{count} indkøbsture',
  'catalog_editor.learned_applied': 'Bruger rækkefølgen, der er lært af dine seneste indkøb ({trips}).',
  'catalog_editor.learned_offer': 'Lært af den rækkefølge, du krydsede varer af i ved dine seneste indkøb ({trips}): {order}.',
  'catalog_editor.order_hint_items': 'Varerne følger denne rækkefølge. Produkter i en kategori følger katalogets rækkefølge, medmindre du deler kategorien op.',
  'catalog_editor.order_hint_categories': 'Varerne grupperes i denne rækkefølge og beholder deres nuværende rækkefølge inden for hver kategori. Del en kategori op for at placere dens produkter hver for sig.',
  'catalog_editor.order_picker': 'Kategori eller produkt, der skal tilføjes',
  'catalog_editor.order_picker_placeholder': 'Vælg en kategori eller et produkt',
  'catalog_editor.entry_category_one': 'Kategori \u00b7 {count} produkt',
  'catalog_editor.entry_category_other': 'Kategori \u00b7 {count} produkter',
  'catalog_editor.entry_product': 'Produkt \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Ikke i kataloget',
  'catalog_editor.move_up': 'Flyt {name} op',
  'catalog_editor.move_down': 'Flyt {name} ned',
  'catalog_editor.split': 'Del {name} op i produkter',
  'catalog_editor.remove': 'Fjern {name}',
  'catalog_editor.panel_defaults': 'Standarder for produkter',
  'catalog_editor.image_base': 'Basissti til billeder',
  'catalog_editor.quantity_controls': 'Antalsknapper',
  'catalog_editor.quantity_max': 'Maksimalt antal',
  'catalog_editor.keep_zero': 'Behold varer ved nul',

  'products_editor.loading': 'Indlæser produkter...',
  'products_editor.file_error': '{error} Ret filen, og åbn derefter editoren igen.',
  'products_editor.load_failed': 'Kataloget kunne ikke indlæses.',
  'products_editor.category_required': 'Angiv et kategorinavn.',
  'products_editor.category_unique': 'Kategorinavne skal være unikke.',
  'products_editor.title_required': 'Angiv en titel.',
  'products_editor.back_to_products': 'Tilbage til produkter',
  'products_editor.discard': 'Kassér ændringer',
  'products_editor.save': 'Gem produkter',
  'products_editor.all_products': 'Alle produkter',
  'products_editor.card_settings': 'Kortindstillinger',
  'products_editor.edit_product': 'Rediger produkt',
  'products_editor.title': 'Produkter',
  'products_editor.title_named': 'Produkter: {title}',
  'products_editor.saved_to': 'Gemmes i {path} i din konfigurationsmappe.',
  'products_editor.category_name': 'Kategorinavn',
  'products_editor.delete_category': 'Slet kategori',
  'products_editor.delete_category_confirm_one': 'Slet "{name}" og dens {count} produkt?',
  'products_editor.delete_category_confirm_other': 'Slet "{name}" og dens {count} produkter?',
  'products_editor.this_category': 'denne kategori',
  'products_editor.add_product': 'Tilføj produkt',
  'products_editor.no_categories': 'Ingen kategorier endnu.',
  'products_editor.add_category': 'Tilføj kategori',
  'products_editor.candidates_title': 'Købt, men ikke i kataloget',
  'products_editor.candidates_hint': 'Varer, der er krydset af på forskellige dage, men endnu ikke er produkter.',
  'products_editor.dismiss': 'Afvis {name}',
  'products_editor.unnamed_category': 'Kategori uden navn',
  'products_editor.add_new_product': 'Tilføj som nyt produkt',
  'products_editor.dismiss_failed': '{name} kunne ikke afvises.',
  'products_editor.untitled_product': 'Produkt uden titel',
  'products_editor.variant_count_one': '{count} variant',
  'products_editor.variant_count_other': '{count} varianter',
  'products_editor.edit': 'Rediger {name}',
  'products_editor.delete_product': 'Slet produkt',
  'products_editor.move_category_up': 'Flyt kategori op',
  'products_editor.move_category_down': 'Flyt kategori ned',
  'products_editor.move_product_up': 'Flyt produkt op',
  'products_editor.move_product_down': 'Flyt produkt ned',
  'products_editor.category': 'Kategori',
  'products_editor.saving': 'Gemmer...',
  'products_editor.fix_problems_one': 'Ret {count} problem, før du gemmer.',
  'products_editor.fix_problems_other': 'Ret {count} problemer, før du gemmer.',
  'products_editor.unsaved': 'Ikke-gemte ændringer',
  'products_editor.all_saved': 'Alle ændringer er gemt',
  'products_editor.reload': 'Genindlæs',
  'products_editor.conflict': 'Kataloget er blevet ændret et andet sted, efter du åbnede det. Genindlæs for at hente den nyeste version; dine ikke-gemte ændringer her går tabt.',
  'products_editor.save_failed': 'Kataloget kunne ikke gemmes.',
  'products_editor.discard_confirm': 'Kassér ikke-gemte produktændringer?',
};

var de = {
  'card.loading_list': 'Liste wird geladen...',
  'card.refresh_list': 'Liste aktualisieren',
  'card.refresh_failed': 'Die Liste konnte nicht aktualisiert werden.',
  'card.decrease_quantity': 'Menge verringern',
  'card.increase_quantity': 'Menge erhöhen',
  'card.quantity': 'Menge: {count}',
  'card.toggle_types': 'Varianten ein- oder ausblenden',
  'card.wait_reconnect': 'Warte, bis die To-do-Liste wieder verbunden ist.',
  'card.update_failed': 'Die To-do-Liste konnte nicht aktualisiert werden.',

  'undo.restoring': 'Einträge werden wiederhergestellt...',
  'undo.removed_item': '{name} entfernt',
  'undo.removed_items': '{count} Einträge entfernt',
  'undo.label': 'Rückgängig: {message}',
  'undo.failed': 'Das Entfernen konnte nicht rückgängig gemacht werden.',

  'store.disconnected': 'Verbindung zu Home Assistant getrennt.',
  'store.entity_not_found': 'Entität nicht gefunden: {entity}',
  'store.list_unavailable': 'Die To-do-Liste ist nicht verfügbar.',
  'store.live_unavailable': 'Live-Updates sind nicht verfügbar. Verbindung wird wiederhergestellt...',
  'store.live_reconnecting': 'Live-Updates werden neu verbunden...',
  'store.invalid_list': 'Home Assistant hat eine ungültige To-do-Liste zurückgegeben.',
  'store.refresh_retrying': 'Die To-do-Liste konnte nicht aktualisiert werden. Neuer Versuch...',
  'store.wait_reconnect': 'Warte, bis die To-do-Liste wieder verbunden ist.',
  'store.undo_changed': 'Die Liste hat sich seit dem Entfernen geändert. Rückgängig überschreibt keinen vorhandenen Eintrag.',
  'store.undo_no_quantities': 'Diese Liste unterstützt das Wiederherstellen von Mengen nicht mehr.',
  'store.undo_no_restore': 'Diese Liste unterstützt das Wiederherstellen entfernter Einträge nicht.',
  'store.undo_no_descriptions': 'Diese Liste unterstützt das Wiederherstellen von Beschreibungen nicht mehr.',
  'store.undo_no_due_dates': 'Diese Liste unterstützt das Wiederherstellen von Fälligkeitsdaten nicht mehr.',
  'store.undo_connection_changed': 'Die Verbindung zur Liste hat sich geändert. Aktualisiere die Liste, bevor du erneut Rückgängig verwendest.',
  'store.sort_connection_changed': 'Die Verbindung zur Liste hat sich beim Sortieren geändert.',
  'store.update_connection_changed': 'Die Verbindung zur Liste hat sich während der Aktualisierung geändert.',
  'store.request_rejected': 'Home Assistant hat die Anfrage abgelehnt.',
  'store.update_failed_one': '{count} Eintrag konnte nicht aktualisiert werden. {detail}',
  'store.update_failed_other': '{count} Einträge konnten nicht aktualisiert werden. {detail}',
  'store.update_unconfirmed': 'Die Aktualisierung wurde nicht bestätigt. Aktualisiere die Liste, bevor du es erneut versuchst.',

  'catalog.default_title': 'Einkaufen',
  'catalog.region': 'Einkaufskatalog',
  'catalog.shopping_list': 'Einkaufsliste',
  'catalog.unavailable': 'Der Produktkatalog ist nicht verfügbar.',
  'catalog.add_item_to_list': 'Eintrag zur Einkaufsliste hinzufügen',
  'catalog.open_list': 'Einkaufsliste öffnen',
  'catalog.hide_list': 'Einkaufsliste ausblenden',
  'catalog.close_list': 'Einkaufsliste schließen',
  'catalog.loading_list': 'Einkaufsliste wird geladen...',
  'catalog.open_list_failed': 'Die Einkaufsliste konnte nicht geöffnet werden. {detail}',
  'catalog.card_helpers_unavailable': 'Die Karten-Hilfsfunktionen von Home Assistant sind nicht verfügbar.',
  'catalog.todo_card_not_created': 'Home Assistant hat die To-do-Listen-Karte nicht erstellt.',
  'catalog.todo_card_timeout': 'Das Laden der integrierten To-do-Karte hat zu lange gedauert.',
  'catalog.retry_list': 'Einkaufsliste erneut laden',
  'catalog.refresh_list': 'Einkaufsliste aktualisieren',
  'catalog.search_label': 'Katalog durchsuchen',
  'catalog.search_placeholder': 'Produkte suchen',
  'catalog.clear_search': 'Suche löschen',
  'catalog.on_list': 'Auf der Liste',
  'catalog.suggested': 'Vorgeschlagen',
  'catalog.suggested_hint': 'Produkte, die du um diese Zeit meist kaufst',
  'catalog.categories': 'Produktkategorien',
  'catalog.all': 'Alle',
  'catalog.sort': 'Liste nach Ladenreihenfolge sortieren',
  'catalog.sorting': 'Liste wird sortiert...',
  'catalog.sorted': 'Liste ist in Ladenreihenfolge',
  'catalog.sort_wait_reconnect': 'Warte, bis die Einkaufsliste wieder verbunden ist.',
  'catalog.sort_busy': 'Warte, bis die laufende Aktualisierung abgeschlossen ist, und sortiere dann erneut.',
  'catalog.sort_moved_one': '{count} Eintrag in die Ladenreihenfolge verschoben.',
  'catalog.sort_moved_other': '{count} Einträge in die Ladenreihenfolge verschoben.',
  'catalog.sort_unchanged': 'Die Liste ist bereits in Ladenreihenfolge.',
  'catalog.sort_failed': 'Die Liste konnte nicht sortiert werden. {detail}',
  'catalog.add_input': 'Neuer Eintrag',
  'catalog.add_placeholder': 'Zur Einkaufsliste hinzufügen',
  'catalog.add_submit': 'Eintrag hinzufügen',
  'catalog.add_close': 'Hinzufügen schließen',
  'catalog.add_suggestions': 'Vorschläge',
  'catalog.add_suggestion': '{name} hinzufügen',
  'catalog.add_unsupported': 'Diese Liste unterstützt das Hinzufügen von Einträgen nicht.',
  'catalog.add_wait_reconnect': 'Warte, bis die Einkaufsliste wieder verbunden ist.',
  'catalog.add_pending': 'Dieser Eintrag wird noch aktualisiert.',
  'catalog.adding': 'Eintrag wird hinzugefügt...',
  'catalog.update_unsupported': 'Diese Liste unterstützt das Aktualisieren vorhandener Einträge nicht.',
  'catalog.added': '{name} hinzugefügt.',
  'catalog.already_on_list': 'Dieser Eintrag ist bereits auf der Liste.',
  'catalog.add_failed': 'Der Eintrag konnte nicht hinzugefügt werden.',
  'catalog.empty_categories': 'Keine Produkte in den ausgewählten Kategorien.',
  'catalog.empty': 'Der Produktkatalog ist leer.',
  'catalog.empty_suggested': 'Gerade keine Vorschläge. Sie erscheinen, sobald du Einkäufe abhakst.',
  'catalog.empty_on_list': 'Keine Katalogprodukte passen zu den gewählten Listenfiltern.',
  'catalog.empty_search': 'Keine Produkte passen zu deiner Suche.',
  'catalog.suggestion': 'Vorgeschlagen: Du kaufst das meist {frequency}, {since}',
  'catalog.suggestion_daily': 'täglich',
  'catalog.suggestion_weekly': 'wöchentlich',
  'catalog.suggestion_every_one': 'jeden Tag',
  'catalog.suggestion_every_other': 'alle {count} Tage',
  'catalog.suggestion_since_one': 'zuletzt vor {count} Tag gekauft',
  'catalog.suggestion_since_other': 'zuletzt vor {count} Tagen gekauft',
  'catalog.missing_title': 'Noch nicht im Katalog',
  'catalog.missing_hint': 'Du hast diese an verschiedenen Tagen abgehakt, aber sie sind noch keine Produkte.',
  'catalog.missing_new': '{count} neu',
  'catalog.missing_toggle_one': '{count} Produkt nicht im Katalog',
  'catalog.missing_toggle_other': '{count} Produkte nicht im Katalog',
  'catalog.missing_bought': '{count}-mal gekauft, zuletzt am {date}',
  'catalog.add_to_list': 'Zur Liste hinzufügen',
  'catalog.add_to_catalog': 'Zum Katalog hinzufügen',
  'catalog.dont_suggest': 'Nicht mehr vorschlagen',
  'catalog.stop_suggesting': '{name} nicht mehr vorschlagen',
  'catalog.stop_suggesting_confirm': '{name} nicht mehr vorschlagen? Der Eintrag erscheint dann nicht mehr hier.',
  'catalog.add_as_variant': 'Zu {title} als {variant} hinzufügen',
  'catalog.added_to': 'Zu {title} hinzugefügt.',
  'catalog.category_for': 'Kategorie für {name}',
  'catalog.choose_category': 'Kategorie auswählen',
  'catalog.add': 'Hinzufügen',
  'catalog.cancel': 'Abbrechen',
  'catalog.adding_to_catalog': 'Wird zum Katalog hinzugefügt...',
  'catalog.request_failed': 'Etwas ist schiefgelaufen. Versuche es erneut.',

  'editor.card_mode': 'Kartenmodus',
  'editor.mode_single': 'Einzelner Eintrag',
  'editor.mode_catalog': 'Katalog',
  'editor.no_todo_title': 'Keine To-do-Listen gefunden.',
  'editor.no_todo_text': 'Du brauchst eine To-do-Entität, damit diese Karte funktioniert.',
  'editor.learn_more': 'Mehr erfahren',
  'editor.panel_content': 'Inhalt',
  'editor.todo_entity': 'To-do-Listen-Entität',
  'editor.title': 'Titel',
  'editor.subtitle': 'Untertitel',
  'editor.variants': 'Varianten',
  'editor.types_sort': 'Varianten sortieren',
  'editor.sort_as_listed': 'Wie aufgeführt',
  'editor.sort_asc': 'Alphabetisch (A-Z)',
  'editor.sort_desc': 'Alphabetisch (Z-A)',
  'editor.image_url_optional': 'Bild-URL (optional)',
  'editor.image_url_placeholder': '/local/... oder https://...',
  'editor.image_base_optional': 'Bild-Basispfad (optional)',
  'editor.image_hint': 'Lade oben ein Bild hoch oder füge eine URL ein. Oder lege einen Basispfad fest, dann probiert die Karte {file} in mehreren Varianten aus dem Titel (Bindestrich, Unterstrich, Leerzeichen, zusammengeschrieben).',
  'editor.list_prefix_optional': 'Listenpräfix (optional)',
  'editor.list_prefix_placeholder': 'z. B. Milchprodukte',
  'editor.list_prefix_helper': 'Wird zur Sortierung nach Kategorie als \'Präfix - Titel\' in der Liste gespeichert; die Anzeige bleibt unverändert.',
  'editor.panel_layout': 'Layout & Anzeige',
  'editor.layout': 'Layout',
  'editor.horizontal': 'Horizontal',
  'editor.vertical': 'Vertikal',
  'editor.show_name': 'Titel und Untertitel anzeigen',
  'editor.show_name_desc': 'Ausschalten für eine Karte nur mit Symbol.',
  'editor.colorize': 'Hintergrund einfärben, wenn an',
  'editor.colorize_desc': 'Dezenter Schimmer der An-Farbe über die ganze Karte.',
  'editor.panel_icons': 'Symbole & Farben',
  'editor.off_state': 'Aus-Zustand',
  'editor.off_icon': 'Aus-Symbol',
  'editor.off_color': 'Aus-Farbe',
  'editor.pick_off_color': 'Aus-Farbe wählen',
  'editor.on_state': 'An-Zustand',
  'editor.on_icon': 'An-Symbol',
  'editor.on_color': 'An-Farbe',
  'editor.pick_on_color': 'An-Farbe wählen',
  'editor.color_hint': 'Verwende einen HA-Farbnamen ({names}...), um dem Theme zu folgen, oder einen {hex}-Wert.',
  'editor.panel_behavior': 'Verhalten',
  'editor.enable_quantity': 'Menge aktivieren',
  'editor.enable_quantity_desc': 'Zeigt + / - Schaltflächen, um festzuhalten, wie viel du von diesem Eintrag brauchst.',
  'editor.quantity_step': 'Mengenschritt',
  'editor.quantity_step_helper': 'Wie viel +/- ändert',
  'editor.quantity_max': 'Maximale Menge',
  'editor.quantity_max_helper': 'Optionale Obergrenze',
  'editor.keep_zero': 'Eintrag bei null behalten',
  'editor.keep_zero_desc': 'Behält den Eintrag als "Name (0)", statt ihn zu löschen, und zeigt die Menge immer in Klammern an.',
  'editor.hold_action': 'Aktion beim Halten',
  'editor.hold_remove': 'Eintrag entfernen (Standard)',
  'editor.hold_more_info': 'Weitere Informationen öffnen',
  'editor.hold_none': 'Keine',
  'editor.haptic': 'Haptisches Feedback',
  'editor.haptic_desc': 'Kurze Vibration beim Tippen und Halten (nur mobil).',
  'editor.undo': 'Rückgängig-Schaltfläche',
  'editor.undo_desc': 'Zeigt nach dem Entfernen eines Eintrags kurz eine Rückgängig-Schaltfläche auf der Karte.',
  'editor.add_variant': 'Variante hinzufügen',
  'editor.variant_name': 'Variantenname',
  'editor.move_up': 'Nach oben verschieben',
  'editor.move_down': 'Nach unten verschieben',
  'editor.image_and_icon': 'Bild und Symbol',
  'editor.remove_variant': 'Variante entfernen',
  'editor.image_url': 'Bild-URL',
  'editor.icon': 'Symbol',
  'editor.variant_name_required': 'Gib einen Variantennamen ein.',
  'editor.variant_name_unique': 'Variantennamen müssen eindeutig sein.',

  'catalog_editor.panel_catalog': 'Katalog',
  'catalog_editor.catalog_sensor': 'Katalog-Sensor',
  'catalog_editor.catalog_attribute': 'Katalog-Attribut (optional)',
  'catalog_editor.edit_products': 'Produkte bearbeiten',
  'catalog_editor.starter': 'Start-JSON',
  'catalog_editor.starter_title': 'Startkatalog herunterladen',
  'catalog_editor.setup_guide': 'Einrichtungsanleitung',
  'catalog_editor.todo_list': 'To-do-Liste',
  'catalog_editor.max_columns': 'Maximale Spalten',
  'catalog_editor.columns': 'Spalten',
  'catalog_editor.fixed_columns': 'Feste Spalten',
  'catalog_editor.use_attribute': 'Attribut verwenden: {name}',
  'catalog_editor.use_category_attributes': 'Kategorie-Attribute verwenden',
  'catalog_editor.no_sensor': 'Kein Katalog-Sensor ausgewählt.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} Kategorie',
  'catalog_editor.source_categories_other': '{count} Kategorien',
  'catalog_editor.source_products_one': '{count} Produkt',
  'catalog_editor.source_products_other': '{count} Produkte',
  'catalog_editor.no_categories_found': 'In dieser Quelle wurden keine Kategorie-Arrays gefunden.',
  'catalog_editor.panel_display': 'Anzeige',
  'catalog_editor.all_categories': 'Alle Kategorien',
  'catalog_editor.categories': 'Kategorien',
  'catalog_editor.product_order': 'Produktreihenfolge',
  'catalog_editor.order_catalog': 'Wie im Katalog',
  'catalog_editor.order_name': 'Nach Name',
  'catalog_editor.show_category_tabs': 'Kategorie-Tabs',
  'catalog_editor.show_search': 'Suche',
  'catalog_editor.show_item_count': 'Anzahl der Einträge',
  'catalog_editor.show_list_button': 'Einkaufslisten-Schaltfläche',
  'catalog_editor.show_add_button': 'Hinzufügen-Schaltfläche',
  'catalog_editor.show_suggested': 'Filter „Vorgeschlagen“',
  'catalog_editor.missing_products': 'Produkte, die nicht im Katalog sind',
  'catalog_editor.missing_bottom': 'Unten bei „Alle“',
  'catalog_editor.missing_suggested': 'Mit dem Filter „Vorgeschlagen“',
  'catalog_editor.missing_button': 'Schaltfläche in der Symbolleiste',
  'catalog_editor.missing_hidden': 'Ausgeblendet',
  'catalog_editor.panel_store_order': 'Ladenreihenfolge',
  'catalog_editor.store_sort': 'Liste sortieren nach',
  'catalog_editor.sort_categories': 'Kategorien',
  'catalog_editor.sort_items': 'Einträgen',
  'catalog_editor.show_sort_button': 'Sortieren-Schaltfläche',
  'catalog_editor.auto_sort': 'Automatisch sortieren, wenn Einträge hinzugefügt werden',
  'catalog_editor.walk_order': 'Laufreihenfolge',
  'catalog_editor.use_catalog_order': 'Katalogreihenfolge verwenden',
  'catalog_editor.use_learned_order': 'Gelernte Reihenfolge verwenden',
  'catalog_editor.trips_one': 'deinem letzten Einkauf',
  'catalog_editor.trips_other': 'deinen letzten {count} Einkäufen',
  'catalog_editor.learned_applied': 'Verwendet die Reihenfolge, die aus {trips} gelernt wurde.',
  'catalog_editor.learned_offer': 'Gelernt aus der Reihenfolge, in der du Einträge bei {trips} abgehakt hast: {order}.',
  'catalog_editor.order_hint_items': 'Einträge folgen dieser Reihenfolge. Produkte innerhalb einer Kategorie folgen der Katalogreihenfolge, außer du teilst die Kategorie auf.',
  'catalog_editor.order_hint_categories': 'Einträge werden in dieser Reihenfolge gruppiert und behalten innerhalb jeder Kategorie ihre aktuelle Reihenfolge. Teile eine Kategorie auf, um ihre Produkte einzeln zu platzieren.',
  'catalog_editor.order_picker': 'Kategorie oder Produkt zum Hinzufügen',
  'catalog_editor.order_picker_placeholder': 'Wähle eine Kategorie oder ein Produkt',
  'catalog_editor.entry_category_one': 'Kategorie \u00b7 {count} Produkt',
  'catalog_editor.entry_category_other': 'Kategorie \u00b7 {count} Produkte',
  'catalog_editor.entry_product': 'Produkt \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Nicht im Katalog',
  'catalog_editor.move_up': '{name} nach oben verschieben',
  'catalog_editor.move_down': '{name} nach unten verschieben',
  'catalog_editor.split': '{name} in Produkte aufteilen',
  'catalog_editor.remove': '{name} entfernen',
  'catalog_editor.panel_defaults': 'Produkt-Standardwerte',
  'catalog_editor.image_base': 'Bild-Basispfad',
  'catalog_editor.quantity_controls': 'Mengensteuerung',
  'catalog_editor.quantity_max': 'Maximale Menge',
  'catalog_editor.keep_zero': 'Einträge bei null behalten',

  'products_editor.loading': 'Produkte werden geladen...',
  'products_editor.file_error': '{error} Korrigiere die Datei und öffne den Editor dann erneut.',
  'products_editor.load_failed': 'Der Katalog konnte nicht geladen werden.',
  'products_editor.category_required': 'Gib einen Kategorienamen ein.',
  'products_editor.category_unique': 'Kategorienamen müssen eindeutig sein.',
  'products_editor.title_required': 'Gib einen Titel ein.',
  'products_editor.back_to_products': 'Zurück zu den Produkten',
  'products_editor.discard': 'Änderungen verwerfen',
  'products_editor.save': 'Produkte speichern',
  'products_editor.all_products': 'Alle Produkte',
  'products_editor.card_settings': 'Karteneinstellungen',
  'products_editor.edit_product': 'Produkt bearbeiten',
  'products_editor.title': 'Produkte',
  'products_editor.title_named': 'Produkte: {title}',
  'products_editor.saved_to': 'Gespeichert in {path} in deinem Konfigurationsordner.',
  'products_editor.category_name': 'Kategoriename',
  'products_editor.delete_category': 'Kategorie löschen',
  'products_editor.delete_category_confirm_one': '"{name}" und das enthaltene Produkt löschen?',
  'products_editor.delete_category_confirm_other': '"{name}" und die {count} enthaltenen Produkte löschen?',
  'products_editor.this_category': 'diese Kategorie',
  'products_editor.add_product': 'Produkt hinzufügen',
  'products_editor.no_categories': 'Noch keine Kategorien.',
  'products_editor.add_category': 'Kategorie hinzufügen',
  'products_editor.candidates_title': 'Gekauft, aber nicht im Katalog',
  'products_editor.candidates_hint': 'An verschiedenen Tagen abgehakte Einträge, die noch keine Produkte sind.',
  'products_editor.dismiss': '{name} ausblenden',
  'products_editor.unnamed_category': 'Unbenannte Kategorie',
  'products_editor.add_new_product': 'Als neues Produkt hinzufügen',
  'products_editor.dismiss_failed': '{name} konnte nicht ausgeblendet werden.',
  'products_editor.untitled_product': 'Unbenanntes Produkt',
  'products_editor.variant_count_one': '{count} Variante',
  'products_editor.variant_count_other': '{count} Varianten',
  'products_editor.edit': '{name} bearbeiten',
  'products_editor.delete_product': 'Produkt löschen',
  'products_editor.move_category_up': 'Kategorie nach oben verschieben',
  'products_editor.move_category_down': 'Kategorie nach unten verschieben',
  'products_editor.move_product_up': 'Produkt nach oben verschieben',
  'products_editor.move_product_down': 'Produkt nach unten verschieben',
  'products_editor.category': 'Kategorie',
  'products_editor.saving': 'Wird gespeichert...',
  'products_editor.fix_problems_one': 'Behebe vor dem Speichern {count} Problem.',
  'products_editor.fix_problems_other': 'Behebe vor dem Speichern {count} Probleme.',
  'products_editor.unsaved': 'Ungespeicherte Änderungen',
  'products_editor.all_saved': 'Alle Änderungen gespeichert',
  'products_editor.reload': 'Neu laden',
  'products_editor.conflict': 'Der Katalog wurde an anderer Stelle geändert, nachdem du ihn geöffnet hast. Lade neu, um die aktuelle Version zu erhalten; deine ungespeicherten Änderungen hier gehen dabei verloren.',
  'products_editor.save_failed': 'Der Katalog konnte nicht gespeichert werden.',
  'products_editor.discard_confirm': 'Ungespeicherte Produktänderungen verwerfen?',
};

// Spanish card and editor texts. Keys ending in _one/_other are picked by count.
var es = {
  'card.loading_list': 'Cargando lista...',
  'card.refresh_list': 'Actualizar lista',
  'card.refresh_failed': 'No se pudo actualizar la lista.',
  'card.decrease_quantity': 'Reducir cantidad',
  'card.increase_quantity': 'Aumentar cantidad',
  'card.quantity': 'Cantidad: {count}',
  'card.toggle_types': 'Mostrar u ocultar variantes',
  'card.wait_reconnect': 'Espera a que la lista de tareas se vuelva a conectar.',
  'card.update_failed': 'No se pudo actualizar la lista de tareas.',

  'undo.restoring': 'Restaurando artículos...',
  'undo.removed_item': 'Eliminado: {name}',
  'undo.removed_items': '{count} artículos eliminados',
  'undo.label': 'Deshacer: {message}',
  'undo.failed': 'No se pudo deshacer la eliminación.',

  'store.disconnected': 'Desconectado de Home Assistant.',
  'store.entity_not_found': 'Entidad no encontrada: {entity}',
  'store.list_unavailable': 'La lista de tareas no está disponible.',
  'store.live_unavailable': 'Las actualizaciones en directo no están disponibles. Reconectando...',
  'store.live_reconnecting': 'Las actualizaciones en directo se están reconectando...',
  'store.invalid_list': 'Home Assistant devolvió una lista de tareas no válida.',
  'store.refresh_retrying': 'No se pudo actualizar la lista de tareas. Reintentando...',
  'store.wait_reconnect': 'Espera a que la lista de tareas se vuelva a conectar.',
  'store.undo_changed': 'La lista ha cambiado desde la eliminación. Deshacer no sobrescribirá un artículo existente.',
  'store.undo_no_quantities': 'Esta lista ya no permite restaurar las cantidades de los artículos.',
  'store.undo_no_restore': 'Esta lista no permite restaurar artículos eliminados.',
  'store.undo_no_descriptions': 'Esta lista ya no permite restaurar las descripciones de los artículos.',
  'store.undo_no_due_dates': 'Esta lista ya no permite restaurar las fechas de vencimiento de los artículos.',
  'store.undo_connection_changed': 'La conexión con la lista ha cambiado. Actualiza la lista antes de volver a intentar Deshacer.',
  'store.sort_connection_changed': 'La conexión con la lista cambió durante la ordenación.',
  'store.update_connection_changed': 'La conexión con la lista cambió durante la actualización.',
  'store.request_rejected': 'Home Assistant rechazó la solicitud.',
  'store.update_failed_one': 'No se pudo actualizar {count} artículo. {detail}',
  'store.update_failed_other': 'No se pudieron actualizar {count} artículos. {detail}',
  'store.update_unconfirmed': 'La actualización no está confirmada. Actualiza la lista antes de volver a intentarlo.',

  'catalog.default_title': 'Compras',
  'catalog.region': 'Catálogo de compras',
  'catalog.shopping_list': 'Lista de la compra',
  'catalog.unavailable': 'El catálogo de productos no está disponible.',
  'catalog.add_item_to_list': 'Añadir artículo a la lista de la compra',
  'catalog.open_list': 'Abrir lista de la compra',
  'catalog.hide_list': 'Ocultar lista de la compra',
  'catalog.close_list': 'Cerrar lista de la compra',
  'catalog.loading_list': 'Cargando lista de la compra...',
  'catalog.open_list_failed': 'No se pudo abrir la lista de la compra. {detail}',
  'catalog.card_helpers_unavailable': 'Las utilidades de tarjetas de Home Assistant no están disponibles.',
  'catalog.todo_card_not_created': 'Home Assistant no creó la tarjeta de lista de tareas.',
  'catalog.todo_card_timeout': 'Se agotó el tiempo al cargar la tarjeta de tareas nativa.',
  'catalog.retry_list': 'Reintentar cargar la lista de la compra',
  'catalog.refresh_list': 'Actualizar lista de la compra',
  'catalog.search_label': 'Buscar en el catálogo',
  'catalog.search_placeholder': 'Buscar productos',
  'catalog.clear_search': 'Borrar búsqueda',
  'catalog.on_list': 'En la lista',
  'catalog.suggested': 'Sugeridos',
  'catalog.suggested_hint': 'Productos que sueles comprar por estas fechas',
  'catalog.categories': 'Categorías de productos',
  'catalog.all': 'Todo',
  'catalog.sort': 'Ordenar la lista según la tienda',
  'catalog.sorting': 'Ordenando lista...',
  'catalog.sorted': 'La lista está en el orden de la tienda',
  'catalog.sort_wait_reconnect': 'Espera a que la lista de la compra se vuelva a conectar.',
  'catalog.sort_busy': 'Espera a que termine la actualización en curso y vuelve a ordenar.',
  'catalog.sort_moved_one': 'Se movió {count} artículo al orden de la tienda.',
  'catalog.sort_moved_other': 'Se movieron {count} artículos al orden de la tienda.',
  'catalog.sort_unchanged': 'La lista ya está en el orden de la tienda.',
  'catalog.sort_failed': 'No se pudo ordenar la lista. {detail}',
  'catalog.add_input': 'Artículo para añadir',
  'catalog.add_placeholder': 'Añadir a la lista de la compra',
  'catalog.add_submit': 'Añadir artículo',
  'catalog.add_close': 'Cerrar añadir artículo',
  'catalog.add_suggestions': 'Sugerencias',
  'catalog.add_suggestion': 'Añadir {name}',
  'catalog.add_unsupported': 'Esta lista no permite añadir artículos.',
  'catalog.add_wait_reconnect': 'Espera a que la lista de la compra se vuelva a conectar.',
  'catalog.add_pending': 'Este artículo todavía se está actualizando.',
  'catalog.adding': 'Añadiendo artículo...',
  'catalog.update_unsupported': 'Esta lista no permite actualizar un artículo existente.',
  'catalog.added': 'Añadido: {name}.',
  'catalog.already_on_list': 'Este artículo ya está en la lista.',
  'catalog.add_failed': 'No se pudo añadir el artículo.',
  'catalog.empty_categories': 'No hay productos en las categorías seleccionadas.',
  'catalog.empty': 'El catálogo de productos está vacío.',
  'catalog.empty_suggested': 'Ahora mismo no hay sugerencias. Aparecerán a medida que marques compras.',
  'catalog.empty_on_list': 'Ningún producto del catálogo coincide con los filtros de lista seleccionados.',
  'catalog.empty_search': 'Ningún producto coincide con tu búsqueda.',
  'catalog.suggestion': 'Sugerido: sueles comprarlo {frequency}, {since}',
  'catalog.suggestion_daily': 'a diario',
  'catalog.suggestion_weekly': 'cada semana',
  'catalog.suggestion_every_one': 'cada día',
  'catalog.suggestion_every_other': 'cada {count} días',
  'catalog.suggestion_since_one': 'última compra hace {count} día',
  'catalog.suggestion_since_other': 'última compra hace {count} días',
  'catalog.missing_title': 'Aún no están en el catálogo',
  'catalog.missing_hint': 'Los marcaste en días distintos, pero aún no son productos.',
  'catalog.missing_new': 'Nuevos: {count}',
  'catalog.missing_toggle_one': '{count} producto que no está en el catálogo',
  'catalog.missing_toggle_other': '{count} productos que no están en el catálogo',
  'catalog.missing_bought_one': 'Comprado {count} vez, la última el {date}',
  'catalog.missing_bought_other': 'Comprado {count} veces, la última el {date}',
  'catalog.add_to_list': 'Añadir a la lista',
  'catalog.add_to_catalog': 'Añadir al catálogo',
  'catalog.dont_suggest': 'No sugerir',
  'catalog.stop_suggesting': 'Dejar de sugerir {name}',
  'catalog.stop_suggesting_confirm': '¿Dejar de sugerir {name}? No volverá a aparecer aquí.',
  'catalog.add_as_variant': 'Añadir a {title} como {variant}',
  'catalog.added_to': 'Añadido a {title}.',
  'catalog.category_for': 'Categoría para {name}',
  'catalog.choose_category': 'Elige una categoría',
  'catalog.add': 'Añadir',
  'catalog.cancel': 'Cancelar',
  'catalog.adding_to_catalog': 'Añadiendo al catálogo...',
  'catalog.request_failed': 'Algo salió mal. Inténtalo de nuevo.',

  'editor.card_mode': 'Modo de tarjeta',
  'editor.mode_single': 'Un solo artículo',
  'editor.mode_catalog': 'Catálogo',
  'editor.no_todo_title': 'No se encontraron listas de tareas.',
  'editor.no_todo_text': 'Necesitas una entidad de tareas para que esta tarjeta funcione.',
  'editor.learn_more': 'Más información',
  'editor.panel_content': 'Contenido',
  'editor.todo_entity': 'Entidad de lista de tareas',
  'editor.title': 'Título',
  'editor.subtitle': 'Subtítulo',
  'editor.variants': 'Variantes',
  'editor.types_sort': 'Ordenar variantes',
  'editor.sort_as_listed': 'Tal como aparecen',
  'editor.sort_asc': 'Alfabético (A-Z)',
  'editor.sort_desc': 'Alfabético (Z-A)',
  'editor.image_url_optional': 'URL de la imagen (opcional)',
  'editor.image_url_placeholder': '/local/... o https://...',
  'editor.image_base_optional': 'Ruta base de imágenes (opcional)',
  'editor.image_hint': 'Sube una imagen arriba o pega una URL. O define una ruta base y la tarjeta probará {file} en varias variantes del título (con guion, guion bajo, espacio o todo junto).',
  'editor.list_prefix_optional': 'Prefijo de lista (opcional)',
  'editor.list_prefix_placeholder': 'p. ej. Lácteos',
  'editor.list_prefix_helper': 'Se guarda en la lista como \'Prefijo - Título\' para ordenar por categoría; lo que se muestra no cambia.',
  'editor.panel_layout': 'Diseño y visualización',
  'editor.layout': 'Diseño',
  'editor.horizontal': 'Horizontal',
  'editor.vertical': 'Vertical',
  'editor.show_name': 'Mostrar título y subtítulo',
  'editor.show_name_desc': 'Desactívalo para una tarjeta solo con icono.',
  'editor.colorize': 'Colorear fondo al encender',
  'editor.colorize_desc': 'Un tono suave del color de encendido sobre la tarjeta.',
  'editor.panel_icons': 'Iconos y colores',
  'editor.off_state': 'Estado apagado',
  'editor.off_icon': 'Icono apagado',
  'editor.off_color': 'Color apagado',
  'editor.pick_off_color': 'Elegir color apagado',
  'editor.on_state': 'Estado encendido',
  'editor.on_icon': 'Icono encendido',
  'editor.on_color': 'Color encendido',
  'editor.pick_on_color': 'Elegir color encendido',
  'editor.color_hint': 'Usa un nombre de color de HA ({names}...) para seguir el tema, o un valor {hex}.',
  'editor.panel_behavior': 'Comportamiento',
  'editor.enable_quantity': 'Activar cantidad',
  'editor.enable_quantity_desc': 'Muestra botones + / - para indicar cuántas unidades de este artículo necesitas.',
  'editor.quantity_step': 'Paso de cantidad',
  'editor.quantity_step_helper': 'Cuánto ajusta +/-',
  'editor.quantity_max': 'Cantidad máxima',
  'editor.quantity_max_helper': 'Límite opcional',
  'editor.keep_zero': 'Mantener artículo en cero',
  'editor.keep_zero_desc': 'Mantiene el artículo como "Nombre (0)" en lugar de eliminarlo, y muestra siempre la cantidad entre paréntesis.',
  'editor.hold_action': 'Acción al mantener pulsado',
  'editor.hold_remove': 'Eliminar artículo (predeterminado)',
  'editor.hold_more_info': 'Abrir más información',
  'editor.hold_none': 'Ninguna',
  'editor.haptic': 'Respuesta háptica',
  'editor.haptic_desc': 'Vibración breve al tocar y mantener pulsado (solo móvil).',
  'editor.undo': 'Botón Deshacer',
  'editor.undo_desc': 'Muestra brevemente un botón Deshacer en la tarjeta tras eliminar un artículo.',
  'editor.add_variant': 'Añadir variante',
  'editor.variant_name': 'Nombre de la variante',
  'editor.move_up': 'Subir',
  'editor.move_down': 'Bajar',
  'editor.image_and_icon': 'Imagen e icono',
  'editor.remove_variant': 'Eliminar variante',
  'editor.image_url': 'URL de la imagen',
  'editor.icon': 'Icono',
  'editor.variant_name_required': 'Introduce un nombre de variante.',
  'editor.variant_name_unique': 'Los nombres de las variantes deben ser únicos.',

  'catalog_editor.panel_catalog': 'Catálogo',
  'catalog_editor.catalog_sensor': 'Sensor del catálogo',
  'catalog_editor.catalog_attribute': 'Atributo del catálogo (opcional)',
  'catalog_editor.edit_products': 'Editar productos',
  'catalog_editor.starter': 'JSON inicial',
  'catalog_editor.starter_title': 'Descargar catálogo inicial',
  'catalog_editor.setup_guide': 'Guía de configuración',
  'catalog_editor.todo_list': 'Lista de tareas',
  'catalog_editor.max_columns': 'Máximo de columnas',
  'catalog_editor.columns': 'Columnas',
  'catalog_editor.fixed_columns': 'Columnas fijas',
  'catalog_editor.use_attribute': 'Usar atributo: {name}',
  'catalog_editor.use_category_attributes': 'Usar atributos de categoría',
  'catalog_editor.no_sensor': 'No hay ningún sensor de catálogo seleccionado.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} categoría',
  'catalog_editor.source_categories_other': '{count} categorías',
  'catalog_editor.source_products_one': '{count} producto',
  'catalog_editor.source_products_other': '{count} productos',
  'catalog_editor.no_categories_found': 'No se encontraron listas de categorías en esta fuente.',
  'catalog_editor.panel_display': 'Visualización',
  'catalog_editor.all_categories': 'Todas las categorías',
  'catalog_editor.categories': 'Categorías',
  'catalog_editor.product_order': 'Orden de productos',
  'catalog_editor.order_catalog': 'Como en el catálogo',
  'catalog_editor.order_name': 'Por nombre',
  'catalog_editor.show_category_tabs': 'Pestañas de categorías',
  'catalog_editor.show_search': 'Búsqueda',
  'catalog_editor.show_item_count': 'Número de artículos',
  'catalog_editor.show_list_button': 'Botón de lista de la compra',
  'catalog_editor.show_add_button': 'Botón de añadir artículo',
  'catalog_editor.show_suggested': 'Filtro de sugeridos',
  'catalog_editor.missing_products': 'Productos que no están en el catálogo',
  'catalog_editor.missing_bottom': 'Al final de Todo',
  'catalog_editor.missing_suggested': 'Con el filtro de sugeridos',
  'catalog_editor.missing_button': 'Botón de la barra de herramientas',
  'catalog_editor.missing_hidden': 'Oculto',
  'catalog_editor.panel_store_order': 'Orden de la tienda',
  'catalog_editor.store_sort': 'Ordenar la lista por',
  'catalog_editor.sort_categories': 'Categorías',
  'catalog_editor.sort_items': 'Artículos',
  'catalog_editor.show_sort_button': 'Botón de ordenar',
  'catalog_editor.auto_sort': 'Ordenar automáticamente al añadir artículos',
  'catalog_editor.walk_order': 'Orden de recorrido',
  'catalog_editor.use_catalog_order': 'Usar orden del catálogo',
  'catalog_editor.use_learned_order': 'Usar orden aprendido',
  'catalog_editor.trips_one': 'tu última compra',
  'catalog_editor.trips_other': 'tus últimas {count} compras',
  'catalog_editor.learned_applied': 'Usando el orden aprendido de {trips}.',
  'catalog_editor.learned_offer': 'Aprendido del orden en que marcaste los artículos en {trips}: {order}.',
  'catalog_editor.order_hint_items': 'Los artículos siguen este orden. Los productos de una categoría siguen el orden del catálogo, salvo que dividas la categoría.',
  'catalog_editor.order_hint_categories': 'Los artículos se agrupan en este orden y mantienen su orden actual dentro de cada categoría. Divide una categoría para colocar sus productos por separado.',
  'catalog_editor.order_picker': 'Categoría o producto para añadir',
  'catalog_editor.order_picker_placeholder': 'Elige una categoría o un producto',
  'catalog_editor.entry_category_one': 'Categoría \u00b7 {count} producto',
  'catalog_editor.entry_category_other': 'Categoría \u00b7 {count} productos',
  'catalog_editor.entry_product': 'Producto \u00b7 {category}',
  'catalog_editor.entry_unknown': 'No está en el catálogo',
  'catalog_editor.move_up': 'Subir {name}',
  'catalog_editor.move_down': 'Bajar {name}',
  'catalog_editor.split': 'Dividir {name} en productos',
  'catalog_editor.remove': 'Quitar {name}',
  'catalog_editor.panel_defaults': 'Valores predeterminados de productos',
  'catalog_editor.image_base': 'Ruta base de imágenes',
  'catalog_editor.quantity_controls': 'Controles de cantidad',
  'catalog_editor.quantity_max': 'Cantidad máxima',
  'catalog_editor.keep_zero': 'Mantener artículos en cero',

  'products_editor.loading': 'Cargando productos...',
  'products_editor.file_error': '{error} Corrige el archivo y vuelve a abrir el editor.',
  'products_editor.load_failed': 'No se pudo cargar el catálogo.',
  'products_editor.category_required': 'Introduce un nombre de categoría.',
  'products_editor.category_unique': 'Los nombres de las categorías deben ser únicos.',
  'products_editor.title_required': 'Introduce un título.',
  'products_editor.back_to_products': 'Volver a productos',
  'products_editor.discard': 'Descartar cambios',
  'products_editor.save': 'Guardar productos',
  'products_editor.all_products': 'Todos los productos',
  'products_editor.card_settings': 'Ajustes de la tarjeta',
  'products_editor.edit_product': 'Editar producto',
  'products_editor.title': 'Productos',
  'products_editor.title_named': 'Productos: {title}',
  'products_editor.saved_to': 'Guardado en {path} dentro de tu carpeta de configuración.',
  'products_editor.category_name': 'Nombre de la categoría',
  'products_editor.delete_category': 'Eliminar categoría',
  'products_editor.delete_category_confirm_one': '¿Eliminar "{name}" y su producto?',
  'products_editor.delete_category_confirm_other': '¿Eliminar "{name}" y sus {count} productos?',
  'products_editor.this_category': 'esta categoría',
  'products_editor.add_product': 'Añadir producto',
  'products_editor.no_categories': 'Aún no hay categorías.',
  'products_editor.add_category': 'Añadir categoría',
  'products_editor.candidates_title': 'Comprados pero no están en el catálogo',
  'products_editor.candidates_hint': 'Artículos marcados en días distintos que aún no son productos.',
  'products_editor.dismiss': 'Descartar {name}',
  'products_editor.unnamed_category': 'Categoría sin nombre',
  'products_editor.add_new_product': 'Añadir como producto nuevo',
  'products_editor.dismiss_failed': 'No se pudo descartar {name}.',
  'products_editor.untitled_product': 'Producto sin título',
  'products_editor.variant_count_one': '{count} variante',
  'products_editor.variant_count_other': '{count} variantes',
  'products_editor.edit': 'Editar {name}',
  'products_editor.delete_product': 'Eliminar producto',
  'products_editor.move_category_up': 'Subir categoría',
  'products_editor.move_category_down': 'Bajar categoría',
  'products_editor.move_product_up': 'Subir producto',
  'products_editor.move_product_down': 'Bajar producto',
  'products_editor.category': 'Categoría',
  'products_editor.saving': 'Guardando...',
  'products_editor.fix_problems_one': 'Corrige {count} problema antes de guardar.',
  'products_editor.fix_problems_other': 'Corrige {count} problemas antes de guardar.',
  'products_editor.unsaved': 'Cambios sin guardar',
  'products_editor.all_saved': 'Todos los cambios guardados',
  'products_editor.reload': 'Recargar',
  'products_editor.conflict': 'El catálogo se modificó en otro lugar después de abrirlo. Recarga para obtener la última versión; se perderán los cambios que no hayas guardado aquí.',
  'products_editor.save_failed': 'No se pudo guardar el catálogo.',
  'products_editor.discard_confirm': '¿Descartar los cambios no guardados de los productos?',
};

var fr = {
  'card.loading_list': 'Chargement de la liste...',
  'card.refresh_list': 'Actualiser la liste',
  'card.refresh_failed': 'Impossible d\'actualiser la liste.',
  'card.decrease_quantity': 'Diminuer la quantité',
  'card.increase_quantity': 'Augmenter la quantité',
  'card.quantity': 'Quantité : {count}',
  'card.toggle_types': 'Afficher ou masquer les variantes',
  'card.wait_reconnect': 'Attendez que la liste de tâches soit reconnectée.',
  'card.update_failed': 'Impossible de mettre à jour la liste de tâches.',

  'undo.restoring': 'Restauration des éléments...',
  'undo.removed_item': 'Supprimé : {name}',
  'undo.removed_items': '{count} éléments supprimés',
  'undo.label': 'Annuler : {message}',
  'undo.failed': 'Impossible d\'annuler la suppression.',

  'store.disconnected': 'Déconnecté de Home Assistant.',
  'store.entity_not_found': 'Entité introuvable : {entity}',
  'store.list_unavailable': 'La liste de tâches n\'est pas disponible.',
  'store.live_unavailable': 'Les mises à jour en direct ne sont pas disponibles. Reconnexion...',
  'store.live_reconnecting': 'Reconnexion des mises à jour en direct...',
  'store.invalid_list': 'Home Assistant a renvoyé une liste de tâches non valide.',
  'store.refresh_retrying': 'Impossible d\'actualiser la liste de tâches. Nouvelle tentative...',
  'store.wait_reconnect': 'Attendez que la liste de tâches soit reconnectée.',
  'store.undo_changed': 'La liste a changé depuis cette suppression. L\'annulation n\'écrasera pas un élément existant.',
  'store.undo_no_quantities': 'Cette liste ne permet plus de restaurer les quantités.',
  'store.undo_no_restore': 'Cette liste ne permet pas de restaurer les éléments supprimés.',
  'store.undo_no_descriptions': 'Cette liste ne permet plus de restaurer les descriptions.',
  'store.undo_no_due_dates': 'Cette liste ne permet plus de restaurer les dates d\'échéance.',
  'store.undo_connection_changed': 'La connexion à la liste a changé. Actualisez la liste avant de réessayer d\'annuler.',
  'store.sort_connection_changed': 'La connexion à la liste a changé pendant le tri.',
  'store.update_connection_changed': 'La connexion à la liste a changé pendant la mise à jour.',
  'store.request_rejected': 'Home Assistant a refusé la demande.',
  'store.update_failed_one': 'Impossible de mettre à jour {count} élément. {detail}',
  'store.update_failed_other': 'Impossible de mettre à jour {count} éléments. {detail}',
  'store.update_unconfirmed': 'La mise à jour n\'est pas confirmée. Actualisez la liste avant de réessayer.',

  'catalog.default_title': 'Courses',
  'catalog.region': 'Catalogue de courses',
  'catalog.shopping_list': 'Liste de courses',
  'catalog.unavailable': 'Le catalogue de produits n\'est pas disponible.',
  'catalog.add_item_to_list': 'Ajouter un élément à la liste de courses',
  'catalog.open_list': 'Ouvrir la liste de courses',
  'catalog.hide_list': 'Masquer la liste de courses',
  'catalog.close_list': 'Fermer la liste de courses',
  'catalog.loading_list': 'Chargement de la liste de courses...',
  'catalog.open_list_failed': 'Impossible d\'ouvrir la liste de courses. {detail}',
  'catalog.card_helpers_unavailable': 'Les outils de cartes de Home Assistant ne sont pas disponibles.',
  'catalog.todo_card_not_created': 'Home Assistant n\'a pas créé la carte de liste de tâches.',
  'catalog.todo_card_timeout': 'Le chargement de la carte de liste de tâches intégrée a expiré.',
  'catalog.retry_list': 'Réessayer de charger la liste de courses',
  'catalog.refresh_list': 'Actualiser la liste de courses',
  'catalog.search_label': 'Rechercher dans le catalogue',
  'catalog.search_placeholder': 'Rechercher des produits',
  'catalog.clear_search': 'Effacer la recherche',
  'catalog.on_list': 'Sur la liste',
  'catalog.suggested': 'Suggérés',
  'catalog.suggested_hint': 'Produits que vous achetez habituellement en ce moment',
  'catalog.categories': 'Catégories de produits',
  'catalog.all': 'Tout',
  'catalog.sort': 'Trier la liste dans l\'ordre du magasin',
  'catalog.sorting': 'Tri de la liste...',
  'catalog.sorted': 'La liste est dans l\'ordre du magasin',
  'catalog.sort_wait_reconnect': 'Attendez que la liste de courses soit reconnectée.',
  'catalog.sort_busy': 'Attendez la fin de la mise à jour en cours, puis triez à nouveau.',
  'catalog.sort_moved_one': '{count} élément déplacé dans l\'ordre du magasin.',
  'catalog.sort_moved_other': '{count} éléments déplacés dans l\'ordre du magasin.',
  'catalog.sort_unchanged': 'La liste est déjà dans l\'ordre du magasin.',
  'catalog.sort_failed': 'Impossible de trier la liste. {detail}',
  'catalog.add_input': 'Élément à ajouter',
  'catalog.add_placeholder': 'Ajouter à la liste de courses',
  'catalog.add_submit': 'Ajouter un élément',
  'catalog.add_close': 'Fermer l\'ajout d\'élément',
  'catalog.add_suggestions': 'Suggestions',
  'catalog.add_suggestion': 'Ajouter {name}',
  'catalog.add_unsupported': 'Cette liste ne permet pas d\'ajouter des éléments.',
  'catalog.add_wait_reconnect': 'Attendez que la liste de courses soit reconnectée.',
  'catalog.add_pending': 'Cet élément est encore en cours de mise à jour.',
  'catalog.adding': 'Ajout de l\'élément...',
  'catalog.update_unsupported': 'Cette liste ne permet pas de mettre à jour un élément existant.',
  'catalog.added': 'Ajouté : {name}.',
  'catalog.already_on_list': 'Cet élément est déjà sur la liste.',
  'catalog.add_failed': 'Impossible d\'ajouter l\'élément.',
  'catalog.empty_categories': 'Aucun produit dans les catégories sélectionnées.',
  'catalog.empty': 'Le catalogue de produits est vide.',
  'catalog.empty_suggested': 'Aucune suggestion pour le moment. Elles apparaissent au fur et à mesure que vous cochez vos achats.',
  'catalog.empty_on_list': 'Aucun produit du catalogue ne correspond aux filtres de liste sélectionnés.',
  'catalog.empty_search': 'Aucun produit ne correspond à votre recherche.',
  'catalog.suggestion': 'Suggéré : vous achetez habituellement ce produit {frequency}, {since}',
  'catalog.suggestion_daily': 'chaque jour',
  'catalog.suggestion_weekly': 'chaque semaine',
  'catalog.suggestion_every_one': 'chaque jour',
  'catalog.suggestion_every_other': 'tous les {count} jours',
  'catalog.suggestion_since_one': 'dernier achat il y a {count} jour',
  'catalog.suggestion_since_other': 'dernier achat il y a {count} jours',
  'catalog.missing_title': 'Pas encore dans le catalogue',
  'catalog.missing_hint': 'Vous les avez cochés à des jours différents, mais ce ne sont pas encore des produits.',
  'catalog.missing_new_one': '{count} nouveau',
  'catalog.missing_new_other': '{count} nouveaux',
  'catalog.missing_toggle_one': '{count} produit absent du catalogue',
  'catalog.missing_toggle_other': '{count} produits absents du catalogue',
  'catalog.missing_bought': 'Acheté {count} fois, dernière fois le {date}',
  'catalog.add_to_list': 'Ajouter à la liste',
  'catalog.add_to_catalog': 'Ajouter au catalogue',
  'catalog.dont_suggest': 'Ne plus suggérer',
  'catalog.stop_suggesting': 'Ne plus suggérer {name}',
  'catalog.stop_suggesting_confirm': 'Ne plus suggérer {name} ? Ce produit n\'apparaîtra plus ici.',
  'catalog.add_as_variant': 'Ajouter à {title} comme {variant}',
  'catalog.added_to': 'Ajouté à {title}.',
  'catalog.category_for': 'Catégorie pour {name}',
  'catalog.choose_category': 'Choisissez une catégorie',
  'catalog.add': 'Ajouter',
  'catalog.cancel': 'Annuler',
  'catalog.adding_to_catalog': 'Ajout au catalogue...',
  'catalog.request_failed': 'Une erreur s\'est produite. Réessayez.',

  'editor.card_mode': 'Mode de la carte',
  'editor.mode_single': 'Élément unique',
  'editor.mode_catalog': 'Catalogue',
  'editor.no_todo_title': 'Aucune liste de tâches trouvée.',
  'editor.no_todo_text': 'Une entité de liste de tâches est nécessaire pour que cette carte fonctionne.',
  'editor.learn_more': 'En savoir plus',
  'editor.panel_content': 'Contenu',
  'editor.todo_entity': 'Entité de liste de tâches',
  'editor.title': 'Titre',
  'editor.subtitle': 'Sous-titre',
  'editor.variants': 'Variantes',
  'editor.types_sort': 'Tri des variantes',
  'editor.sort_as_listed': 'Ordre de saisie',
  'editor.sort_asc': 'Alphabétique (A-Z)',
  'editor.sort_desc': 'Alphabétique (Z-A)',
  'editor.image_url_optional': 'URL de l\'image (facultatif)',
  'editor.image_url_placeholder': '/local/... ou https://...',
  'editor.image_base_optional': 'Chemin de base des images (facultatif)',
  'editor.image_hint': 'Téléversez une image ci-dessus ou collez une URL. Vous pouvez aussi définir un chemin de base : la carte essaiera alors {file} sous plusieurs variantes du titre (tiret, tiret bas, espace, collé).',
  'editor.list_prefix_optional': 'Préfixe dans la liste (facultatif)',
  'editor.list_prefix_placeholder': 'ex. Produits laitiers',
  'editor.list_prefix_helper': 'Enregistré dans la liste sous la forme \'Préfixe - Titre\' pour le tri par catégorie ; l\'affichage ne change pas.',
  'editor.panel_layout': 'Disposition et affichage',
  'editor.layout': 'Disposition',
  'editor.horizontal': 'Horizontale',
  'editor.vertical': 'Verticale',
  'editor.show_name': 'Afficher le titre et le sous-titre',
  'editor.show_name_desc': 'Désactivez pour une carte avec icône seule.',
  'editor.colorize': 'Teinter le fond si actif',
  'editor.colorize_desc': 'Légère teinte de la couleur active sur toute la carte.',
  'editor.panel_icons': 'Icônes et couleurs',
  'editor.off_state': 'État inactif',
  'editor.off_icon': 'Icône inactive',
  'editor.off_color': 'Couleur inactive',
  'editor.pick_off_color': 'Choisir la couleur inactive',
  'editor.on_state': 'État actif',
  'editor.on_icon': 'Icône active',
  'editor.on_color': 'Couleur active',
  'editor.pick_on_color': 'Choisir la couleur active',
  'editor.color_hint': 'Utilisez un nom de couleur HA ({names}...) pour suivre le thème, ou une valeur {hex}.',
  'editor.panel_behavior': 'Comportement',
  'editor.enable_quantity': 'Activer la quantité',
  'editor.enable_quantity_desc': 'Afficher les boutons + / - pour indiquer la quantité nécessaire de cet élément.',
  'editor.quantity_step': 'Pas de quantité',
  'editor.quantity_step_helper': 'Valeur ajoutée ou retirée par +/-',
  'editor.quantity_max': 'Quantité max.',
  'editor.quantity_max_helper': 'Limite facultative',
  'editor.keep_zero': 'Conserver l\'élément à zéro',
  'editor.keep_zero_desc': 'Conserver l\'élément sous la forme "Nom (0)" au lieu de le supprimer, et toujours afficher la quantité entre parenthèses.',
  'editor.hold_action': 'Action d\'appui long',
  'editor.hold_remove': 'Supprimer l\'élément (par défaut)',
  'editor.hold_more_info': 'Ouvrir Plus d\'infos',
  'editor.hold_none': 'Aucune',
  'editor.haptic': 'Retour haptique',
  'editor.haptic_desc': 'Courte vibration à l\'appui et à l\'appui long (mobile uniquement).',
  'editor.undo': 'Bouton Annuler',
  'editor.undo_desc': 'Afficher brièvement un bouton Annuler sur la carte après la suppression d\'un élément.',
  'editor.add_variant': 'Ajouter une variante',
  'editor.variant_name': 'Nom de la variante',
  'editor.move_up': 'Monter',
  'editor.move_down': 'Descendre',
  'editor.image_and_icon': 'Image et icône',
  'editor.remove_variant': 'Supprimer la variante',
  'editor.image_url': 'URL de l\'image',
  'editor.icon': 'Icône',
  'editor.variant_name_required': 'Saisissez un nom de variante.',
  'editor.variant_name_unique': 'Les noms de variantes doivent être uniques.',

  'catalog_editor.panel_catalog': 'Catalogue',
  'catalog_editor.catalog_sensor': 'Capteur du catalogue',
  'catalog_editor.catalog_attribute': 'Attribut du catalogue (facultatif)',
  'catalog_editor.edit_products': 'Modifier les produits',
  'catalog_editor.starter': 'JSON de départ',
  'catalog_editor.starter_title': 'Télécharger un catalogue de départ',
  'catalog_editor.setup_guide': 'Guide de configuration',
  'catalog_editor.todo_list': 'Liste de tâches',
  'catalog_editor.max_columns': 'Nombre maximal de colonnes',
  'catalog_editor.columns': 'Colonnes',
  'catalog_editor.fixed_columns': 'Colonnes fixes',
  'catalog_editor.use_attribute': 'Utiliser l\'attribut : {name}',
  'catalog_editor.use_category_attributes': 'Utiliser les attributs de catégorie',
  'catalog_editor.no_sensor': 'Aucun capteur de catalogue sélectionné.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} catégorie',
  'catalog_editor.source_categories_other': '{count} catégories',
  'catalog_editor.source_products_one': '{count} produit',
  'catalog_editor.source_products_other': '{count} produits',
  'catalog_editor.no_categories_found': 'Aucun tableau de catégories trouvé dans cette source.',
  'catalog_editor.panel_display': 'Affichage',
  'catalog_editor.all_categories': 'Toutes les catégories',
  'catalog_editor.categories': 'Catégories',
  'catalog_editor.product_order': 'Ordre des produits',
  'catalog_editor.order_catalog': 'Comme dans le catalogue',
  'catalog_editor.order_name': 'Par nom',
  'catalog_editor.show_category_tabs': 'Onglets de catégories',
  'catalog_editor.show_search': 'Recherche',
  'catalog_editor.show_item_count': 'Nombre d\'éléments',
  'catalog_editor.show_list_button': 'Bouton de liste de courses',
  'catalog_editor.show_add_button': 'Bouton d\'ajout d\'élément',
  'catalog_editor.show_suggested': 'Filtre Suggérés',
  'catalog_editor.missing_products': 'Produits absents du catalogue',
  'catalog_editor.missing_bottom': 'En bas de Tout',
  'catalog_editor.missing_suggested': 'Avec le filtre Suggérés',
  'catalog_editor.missing_button': 'Bouton de la barre d\'outils',
  'catalog_editor.missing_hidden': 'Masqués',
  'catalog_editor.panel_store_order': 'Ordre du magasin',
  'catalog_editor.store_sort': 'Trier la liste par',
  'catalog_editor.sort_categories': 'Catégories',
  'catalog_editor.sort_items': 'Éléments',
  'catalog_editor.show_sort_button': 'Bouton de tri',
  'catalog_editor.auto_sort': 'Trier automatiquement lors de l\'ajout d\'éléments',
  'catalog_editor.walk_order': 'Ordre de parcours',
  'catalog_editor.use_catalog_order': 'Utiliser l\'ordre du catalogue',
  'catalog_editor.use_learned_order': 'Utiliser l\'ordre appris',
  'catalog_editor.trips_one': 'vos dernières courses',
  'catalog_editor.trips_other': 'vos {count} dernières courses',
  'catalog_editor.learned_applied': 'Utilise l\'ordre appris lors de {trips}.',
  'catalog_editor.learned_offer': 'Appris de l\'ordre dans lequel vous avez coché les éléments lors de {trips} : {order}.',
  'catalog_editor.order_hint_items': 'Les éléments suivent cet ordre. Les produits d\'une catégorie suivent l\'ordre du catalogue, sauf si vous scindez la catégorie.',
  'catalog_editor.order_hint_categories': 'Les éléments sont regroupés dans cet ordre et conservent leur ordre actuel au sein de chaque catégorie. Scindez une catégorie pour placer ses produits séparément.',
  'catalog_editor.order_picker': 'Catégorie ou produit à ajouter',
  'catalog_editor.order_picker_placeholder': 'Choisissez une catégorie ou un produit',
  'catalog_editor.entry_category_one': 'Catégorie \u00b7 {count} produit',
  'catalog_editor.entry_category_other': 'Catégorie \u00b7 {count} produits',
  'catalog_editor.entry_product': 'Produit \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Absent du catalogue',
  'catalog_editor.move_up': 'Monter {name}',
  'catalog_editor.move_down': 'Descendre {name}',
  'catalog_editor.split': 'Scinder {name} en produits',
  'catalog_editor.remove': 'Supprimer {name}',
  'catalog_editor.panel_defaults': 'Valeurs par défaut des produits',
  'catalog_editor.image_base': 'Chemin de base des images',
  'catalog_editor.quantity_controls': 'Contrôles de quantité',
  'catalog_editor.quantity_max': 'Quantité maximale',
  'catalog_editor.keep_zero': 'Conserver les éléments à zéro',

  'products_editor.loading': 'Chargement des produits...',
  'products_editor.file_error': '{error} Corrigez le fichier, puis rouvrez l\'éditeur.',
  'products_editor.load_failed': 'Impossible de charger le catalogue.',
  'products_editor.category_required': 'Saisissez un nom de catégorie.',
  'products_editor.category_unique': 'Les noms de catégories doivent être uniques.',
  'products_editor.title_required': 'Saisissez un titre.',
  'products_editor.back_to_products': 'Retour aux produits',
  'products_editor.discard': 'Abandonner les modifications',
  'products_editor.save': 'Enregistrer les produits',
  'products_editor.all_products': 'Tous les produits',
  'products_editor.card_settings': 'Paramètres de la carte',
  'products_editor.edit_product': 'Modifier le produit',
  'products_editor.title': 'Produits',
  'products_editor.title_named': 'Produits : {title}',
  'products_editor.saved_to': 'Enregistré dans {path} de votre dossier de configuration.',
  'products_editor.category_name': 'Nom de la catégorie',
  'products_editor.delete_category': 'Supprimer la catégorie',
  'products_editor.delete_category_confirm_one': 'Supprimer "{name}" et son produit ?',
  'products_editor.delete_category_confirm_other': 'Supprimer "{name}" et ses {count} produits ?',
  'products_editor.this_category': 'cette catégorie',
  'products_editor.add_product': 'Ajouter un produit',
  'products_editor.no_categories': 'Aucune catégorie pour le moment.',
  'products_editor.add_category': 'Ajouter une catégorie',
  'products_editor.candidates_title': 'Achetés mais absents du catalogue',
  'products_editor.candidates_hint': 'Éléments cochés à des jours différents qui ne sont pas encore des produits.',
  'products_editor.dismiss': 'Ignorer {name}',
  'products_editor.unnamed_category': 'Catégorie sans nom',
  'products_editor.add_new_product': 'Ajouter comme nouveau produit',
  'products_editor.dismiss_failed': 'Impossible d\'ignorer {name}.',
  'products_editor.untitled_product': 'Produit sans titre',
  'products_editor.variant_count_one': '{count} variante',
  'products_editor.variant_count_other': '{count} variantes',
  'products_editor.edit': 'Modifier {name}',
  'products_editor.delete_product': 'Supprimer le produit',
  'products_editor.move_category_up': 'Monter la catégorie',
  'products_editor.move_category_down': 'Descendre la catégorie',
  'products_editor.move_product_up': 'Monter le produit',
  'products_editor.move_product_down': 'Descendre le produit',
  'products_editor.category': 'Catégorie',
  'products_editor.saving': 'Enregistrement...',
  'products_editor.fix_problems_one': 'Corrigez {count} problème avant d\'enregistrer.',
  'products_editor.fix_problems_other': 'Corrigez {count} problèmes avant d\'enregistrer.',
  'products_editor.unsaved': 'Modifications non enregistrées',
  'products_editor.all_saved': 'Toutes les modifications sont enregistrées',
  'products_editor.reload': 'Recharger',
  'products_editor.conflict': 'Le catalogue a été modifié ailleurs depuis que vous l\'avez ouvert. Rechargez pour obtenir la dernière version ; vos modifications non enregistrées ici seront perdues.',
  'products_editor.save_failed': 'Impossible d\'enregistrer le catalogue.',
  'products_editor.discard_confirm': 'Abandonner les modifications de produits non enregistrées ?',
};

// Hebrew. See en.js for the key structure. Counts can use _two where Hebrew has a dual form, such as יומיים.
var he = {
  'card.loading_list': 'הרשימה נטענת...',
  'card.refresh_list': 'רענון הרשימה',
  'card.refresh_failed': 'לא ניתן לרענן את הרשימה.',
  'card.decrease_quantity': 'הפחתת כמות',
  'card.increase_quantity': 'הגדלת כמות',
  'card.quantity': 'כמות: {count}',
  'card.toggle_types': 'הצגה או הסתרה של סוגים',
  'card.wait_reconnect': 'נא להמתין לחיבור מחדש של רשימת המטלות.',
  'card.update_failed': 'לא ניתן לעדכן את רשימת המטלות.',

  'undo.restoring': 'הפריטים משוחזרים...',
  'undo.removed_item': 'הוסר: {name}',
  'undo.removed_items': 'הוסרו {count} פריטים',
  'undo.label': 'ביטול: {message}',
  'undo.failed': 'לא ניתן לבטל את ההסרה.',

  'store.disconnected': 'אין חיבור ל-Home Assistant.',
  'store.entity_not_found': 'הישות לא נמצאה: {entity}',
  'store.list_unavailable': 'רשימת המטלות אינה זמינה.',
  'store.live_unavailable': 'עדכונים בזמן אמת אינם זמינים. מתבצע חיבור מחדש...',
  'store.live_reconnecting': 'העדכונים בזמן אמת מתחברים מחדש...',
  'store.invalid_list': 'התקבלה מ-Home Assistant רשימת מטלות לא תקינה.',
  'store.refresh_retrying': 'לא ניתן לרענן את רשימת המטלות. מתבצע ניסיון נוסף...',
  'store.wait_reconnect': 'נא להמתין לחיבור מחדש של רשימת המטלות.',
  'store.undo_changed': 'הרשימה השתנתה מאז ההסרה. הביטול לא ידרוס פריט קיים.',
  'store.undo_no_quantities': 'הרשימה הזו כבר לא תומכת בשחזור כמויות.',
  'store.undo_no_restore': 'הרשימה הזו לא תומכת בשחזור פריטים שהוסרו.',
  'store.undo_no_descriptions': 'הרשימה הזו כבר לא תומכת בשחזור תיאורי פריטים.',
  'store.undo_no_due_dates': 'הרשימה הזו כבר לא תומכת בשחזור תאריכי יעד.',
  'store.undo_connection_changed': 'החיבור לרשימה השתנה. יש לרענן לפני ניסיון ביטול נוסף.',
  'store.sort_connection_changed': 'החיבור לרשימה השתנה במהלך המיון.',
  'store.update_connection_changed': 'החיבור לרשימה השתנה במהלך העדכון.',
  'store.request_rejected': 'הבקשה נדחתה על ידי Home Assistant.',
  'store.update_failed_one': 'לא ניתן לעדכן פריט אחד. {detail}',
  'store.update_failed_other': 'לא ניתן לעדכן {count} פריטים. {detail}',
  'store.update_unconfirmed': 'העדכון לא אושר. יש לרענן את הרשימה לפני ניסיון נוסף.',

  'catalog.default_title': 'קניות',
  'catalog.region': 'קטלוג קניות',
  'catalog.shopping_list': 'רשימת קניות',
  'catalog.unavailable': 'קטלוג המוצרים אינו זמין.',
  'catalog.add_item_to_list': 'הוספת פריט לרשימת הקניות',
  'catalog.open_list': 'פתיחת רשימת הקניות',
  'catalog.hide_list': 'הסתרת רשימת הקניות',
  'catalog.close_list': 'סגירת רשימת הקניות',
  'catalog.loading_list': 'רשימת הקניות נטענת...',
  'catalog.open_list_failed': 'לא ניתן לפתוח את רשימת הקניות. {detail}',
  'catalog.card_helpers_unavailable': 'כלי העזר לכרטיסים של Home Assistant אינם זמינים.',
  'catalog.todo_card_not_created': 'כרטיס רשימת המטלות לא נוצר על ידי Home Assistant.',
  'catalog.todo_card_timeout': 'טעינת כרטיס רשימת המטלות של Home Assistant ארכה זמן רב מדי.',
  'catalog.retry_list': 'ניסיון נוסף לטעון את רשימת הקניות',
  'catalog.refresh_list': 'רענון רשימת הקניות',
  'catalog.search_label': 'חיפוש בקטלוג',
  'catalog.search_placeholder': 'חיפוש מוצרים',
  'catalog.clear_search': 'ניקוי החיפוש',
  'catalog.on_list': 'ברשימה',
  'catalog.suggested': 'מומלצים',
  'catalog.suggested_hint': 'מוצרים שנקנים בדרך כלל בערך עכשיו',
  'catalog.categories': 'קטגוריות מוצרים',
  'catalog.all': 'הכול',
  'catalog.sort': 'מיון הרשימה לפי סדר החנות',
  'catalog.sorting': 'הרשימה ממוינת...',
  'catalog.sorted': 'הרשימה מסודרת לפי סדר החנות',
  'catalog.sort_wait_reconnect': 'נא להמתין לחיבור מחדש של רשימת הקניות.',
  'catalog.sort_busy': 'נא להמתין לסיום העדכון הנוכחי ואז למיין שוב.',
  'catalog.sort_moved_one': 'פריט אחד הועבר למקומו לפי סדר החנות.',
  'catalog.sort_moved_other': '{count} פריטים הועברו למקומם לפי סדר החנות.',
  'catalog.sort_unchanged': 'הרשימה כבר מסודרת לפי סדר החנות.',
  'catalog.sort_failed': 'לא ניתן למיין את הרשימה. {detail}',
  'catalog.add_input': 'פריט להוספה',
  'catalog.add_placeholder': 'הוספה לרשימת הקניות',
  'catalog.add_submit': 'הוספת פריט',
  'catalog.add_close': 'סגירת הוספת פריט',
  'catalog.add_suggestions': 'הצעות',
  'catalog.add_suggestion': 'הוספת {name}',
  'catalog.add_unsupported': 'הרשימה הזו לא תומכת בהוספת פריטים.',
  'catalog.add_wait_reconnect': 'נא להמתין לחיבור מחדש של רשימת הקניות.',
  'catalog.add_pending': 'הפריט הזה עדיין מתעדכן.',
  'catalog.adding': 'הפריט נוסף לרשימה...',
  'catalog.update_unsupported': 'הרשימה הזו לא תומכת בעדכון פריט קיים.',
  'catalog.added': 'נוסף: {name}.',
  'catalog.already_on_list': 'הפריט הזה כבר ברשימה.',
  'catalog.add_failed': 'לא ניתן להוסיף את הפריט.',
  'catalog.empty_categories': 'אין מוצרים בקטגוריות שנבחרו.',
  'catalog.empty': 'קטלוג המוצרים ריק.',
  'catalog.empty_suggested': 'אין המלצות כרגע. הן יופיעו ככל שיסומנו קניות.',
  'catalog.empty_on_list': 'אין בקטלוג מוצרים שתואמים למסננים שנבחרו.',
  'catalog.empty_search': 'אין מוצרים שתואמים לחיפוש.',
  'catalog.suggestion': 'מומלץ: נקנה בדרך כלל {frequency}, {since}',
  'catalog.suggestion_daily': 'כל יום',
  'catalog.suggestion_weekly': 'כל שבוע',
  'catalog.suggestion_every_one': 'כל יום',
  'catalog.suggestion_every_two': 'כל יומיים',
  'catalog.suggestion_every_other': 'כל {count} ימים',
  'catalog.suggestion_since_one': 'נקנה לאחרונה לפני יום',
  'catalog.suggestion_since_two': 'נקנה לאחרונה לפני יומיים',
  'catalog.suggestion_since_other': 'נקנה לאחרונה לפני {count} ימים',
  'catalog.missing_title': 'עדיין לא בקטלוג',
  'catalog.missing_hint': 'הפריטים האלה סומנו בימים שונים, אבל הם עדיין לא מוצרים בקטלוג.',
  'catalog.missing_new_one': 'חדש אחד',
  'catalog.missing_new_other': '{count} חדשים',
  'catalog.missing_toggle_one': 'מוצר אחד לא נמצא בקטלוג',
  'catalog.missing_toggle_other': '{count} מוצרים לא נמצאים בקטלוג',
  'catalog.missing_bought_one': 'נקנה פעם אחת, לאחרונה ב-{date}',
  'catalog.missing_bought_two': 'נקנה פעמיים, לאחרונה ב-{date}',
  'catalog.missing_bought_other': 'נקנה {count} פעמים, לאחרונה ב-{date}',
  'catalog.add_to_list': 'הוספה לרשימה',
  'catalog.add_to_catalog': 'הוספה לקטלוג',
  'catalog.dont_suggest': 'לא להציע',
  'catalog.stop_suggesting': 'להפסיק להציע את {name}',
  'catalog.stop_suggesting_confirm': 'להפסיק להציע את {name}? הפריט לא יופיע כאן שוב.',
  'catalog.add_as_variant': 'הוספה אל {title} בתור {variant}',
  'catalog.added_to': 'נוסף אל {title}.',
  'catalog.category_for': 'קטגוריה עבור {name}',
  'catalog.choose_category': 'בחירת קטגוריה',
  'catalog.add': 'הוספה',
  'catalog.cancel': 'ביטול',
  'catalog.adding_to_catalog': 'מתבצעת הוספה לקטלוג...',
  'catalog.request_failed': 'משהו השתבש. נא לנסות שוב.',

  'editor.card_mode': 'מצב הכרטיס',
  'editor.mode_single': 'פריט יחיד',
  'editor.mode_catalog': 'קטלוג',
  'editor.no_todo_title': 'לא נמצאו רשימות מטלות.',
  'editor.no_todo_text': 'כדי שהכרטיס יעבוד נדרשת ישות של רשימת מטלות.',
  'editor.learn_more': 'מידע נוסף',
  'editor.panel_content': 'תוכן',
  'editor.todo_entity': 'ישות רשימת מטלות',
  'editor.title': 'כותרת',
  'editor.subtitle': 'כותרת משנה',
  'editor.variants': 'סוגים',
  'editor.types_sort': 'מיון הסוגים',
  'editor.sort_as_listed': 'לפי הסדר שהוזן',
  'editor.sort_asc': 'לפי האלף-בית (א-ת)',
  'editor.sort_desc': 'לפי האלף-בית (ת-א)',
  'editor.image_url_optional': 'כתובת תמונה (לא חובה)',
  'editor.image_url_placeholder': '/local/... או https://...',
  'editor.image_base_optional': 'נתיב בסיס לתמונות (לא חובה)',
  'editor.image_hint': 'אפשר להעלות תמונה למעלה או להדביק כתובת. אפשר גם להגדיר נתיב בסיס, והכרטיס ינסה את {file} בכמה צורות (מקף, קו תחתון, רווח, מחובר) לפי הכותרת.',
  'editor.list_prefix_optional': 'קידומת ברשימה (לא חובה)',
  'editor.list_prefix_placeholder': 'למשל מוצרי חלב',
  'editor.list_prefix_helper': 'נשמר ברשימה בתור \'קידומת - כותרת\' לצורך מיון לפי קטגוריה; התצוגה לא משתנה.',
  'editor.panel_layout': 'פריסה ותצוגה',
  'editor.layout': 'פריסה',
  'editor.horizontal': 'אופקית',
  'editor.vertical': 'אנכית',
  'editor.show_name': 'הצגת כותרת וכותרת משנה',
  'editor.show_name_desc': 'יש לכבות כדי להציג כרטיס עם סמל בלבד.',
  'editor.colorize': 'צביעת הרקע כשהפריט ברשימה',
  'editor.colorize_desc': 'גוון עדין של צבע המצב הפעיל על כל הכרטיס.',
  'editor.panel_icons': 'סמלים וצבעים',
  'editor.off_state': 'מצב כבוי',
  'editor.off_icon': 'סמל במצב כבוי',
  'editor.off_color': 'צבע במצב כבוי',
  'editor.pick_off_color': 'בחירת צבע למצב כבוי',
  'editor.on_state': 'מצב פעיל',
  'editor.on_icon': 'סמל במצב פעיל',
  'editor.on_color': 'צבע במצב פעיל',
  'editor.pick_on_color': 'בחירת צבע למצב פעיל',
  'editor.color_hint': 'אפשר להשתמש בשם צבע של HA ({names}...) כדי להתאים לערכת הנושא, או בערך {hex}.',
  'editor.panel_behavior': 'התנהגות',
  'editor.enable_quantity': 'הפעלת כמות',
  'editor.enable_quantity_desc': 'הצגת כפתורי + / - למעקב אחר הכמות הנדרשת מהפריט.',
  'editor.quantity_step': 'גודל שינוי הכמות',
  'editor.quantity_step_helper': 'בכמה משנה כל לחיצה על +/-',
  'editor.quantity_max': 'כמות מרבית',
  'editor.quantity_max_helper': 'מגבלה, לא חובה',
  'editor.keep_zero': 'השארת הפריט בכמות אפס',
  'editor.keep_zero_desc': 'השארת הפריט בתור "שם (0)" במקום למחוק אותו, והצגת הכמות תמיד בסוגריים.',
  'editor.hold_action': 'פעולה בלחיצה ארוכה',
  'editor.hold_remove': 'הסרת הפריט (ברירת מחדל)',
  'editor.hold_more_info': 'פתיחת מידע נוסף',
  'editor.hold_none': 'ללא',
  'editor.haptic': 'משוב רטט',
  'editor.haptic_desc': 'רטט קצר בלחיצה ובלחיצה ארוכה (בנייד בלבד).',
  'editor.undo': 'כפתור ביטול',
  'editor.undo_desc': 'הצגת כפתור ביטול על הכרטיס לזמן קצר אחרי הסרת פריט.',
  'editor.add_variant': 'הוספת סוג',
  'editor.variant_name': 'שם הסוג',
  'editor.move_up': 'העברה למעלה',
  'editor.move_down': 'העברה למטה',
  'editor.image_and_icon': 'תמונה וסמל',
  'editor.remove_variant': 'הסרת סוג',
  'editor.image_url': 'כתובת תמונה',
  'editor.icon': 'סמל',
  'editor.variant_name_required': 'נא להזין שם לסוג.',
  'editor.variant_name_unique': 'כל סוג צריך שם ייחודי.',

  'catalog_editor.panel_catalog': 'קטלוג',
  'catalog_editor.catalog_sensor': 'חיישן הקטלוג',
  'catalog_editor.catalog_attribute': 'תכונת הקטלוג (לא חובה)',
  'catalog_editor.edit_products': 'עריכת מוצרים',
  'catalog_editor.starter': 'JSON התחלתי',
  'catalog_editor.starter_title': 'הורדת קטלוג התחלתי',
  'catalog_editor.setup_guide': 'מדריך הגדרה',
  'catalog_editor.todo_list': 'רשימת מטלות',
  'catalog_editor.max_columns': 'מספר עמודות מרבי',
  'catalog_editor.columns': 'עמודות',
  'catalog_editor.fixed_columns': 'מספר עמודות קבוע',
  'catalog_editor.use_attribute': 'שימוש בתכונה: {name}',
  'catalog_editor.use_category_attributes': 'שימוש בתכונות הקטגוריות',
  'catalog_editor.no_sensor': 'לא נבחר חיישן קטלוג.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': 'קטגוריה אחת',
  'catalog_editor.source_categories_other': '{count} קטגוריות',
  'catalog_editor.source_products_one': 'מוצר אחד',
  'catalog_editor.source_products_other': '{count} מוצרים',
  'catalog_editor.no_categories_found': 'לא נמצאו רשימות קטגוריות במקור הזה.',
  'catalog_editor.panel_display': 'תצוגה',
  'catalog_editor.all_categories': 'כל הקטגוריות',
  'catalog_editor.categories': 'קטגוריות',
  'catalog_editor.product_order': 'סדר המוצרים',
  'catalog_editor.order_catalog': 'כמו בקטלוג',
  'catalog_editor.order_name': 'לפי שם',
  'catalog_editor.show_category_tabs': 'לשוניות קטגוריה',
  'catalog_editor.show_search': 'חיפוש',
  'catalog_editor.show_item_count': 'מספר פריטים',
  'catalog_editor.show_list_button': 'כפתור רשימת קניות',
  'catalog_editor.show_add_button': 'כפתור הוספת פריט',
  'catalog_editor.show_suggested': 'מסנן מומלצים',
  'catalog_editor.missing_products': 'מוצרים שאינם בקטלוג',
  'catalog_editor.missing_bottom': 'בתחתית התצוגה הכול',
  'catalog_editor.missing_suggested': 'יחד עם המסנן מומלצים',
  'catalog_editor.missing_button': 'כפתור בסרגל הכלים',
  'catalog_editor.missing_hidden': 'מוסתרים',
  'catalog_editor.panel_store_order': 'סדר החנות',
  'catalog_editor.store_sort': 'מיון הרשימה לפי',
  'catalog_editor.sort_categories': 'קטגוריות',
  'catalog_editor.sort_items': 'פריטים',
  'catalog_editor.show_sort_button': 'כפתור מיון',
  'catalog_editor.auto_sort': 'מיון אוטומטי כשנוספים פריטים',
  'catalog_editor.walk_order': 'סדר ההליכה בחנות',
  'catalog_editor.use_catalog_order': 'שימוש בסדר הקטלוג',
  'catalog_editor.use_learned_order': 'שימוש בסדר שנלמד',
  'catalog_editor.trips_one': 'קנייה אחת',
  'catalog_editor.trips_other': '{count} קניות',
  'catalog_editor.learned_applied': 'נעשה שימוש בסדר שנלמד מהקניות האחרונות ({trips}).',
  'catalog_editor.learned_offer': 'נלמד מהסדר שבו סומנו הפריטים בקניות האחרונות ({trips}): {order}.',
  'catalog_editor.order_hint_items': 'הפריטים מסודרים לפי הסדר הזה. מוצרים בתוך קטגוריה מסודרים לפי הקטלוג, אלא אם הקטגוריה מפוצלת.',
  'catalog_editor.order_hint_categories': 'הפריטים מקובצים לפי הסדר הזה ושומרים על הסדר הנוכחי שלהם בתוך כל קטגוריה. אפשר לפצל קטגוריה כדי למקם את המוצרים שלה בנפרד.',
  'catalog_editor.order_picker': 'קטגוריה או מוצר להוספה',
  'catalog_editor.order_picker_placeholder': 'בחירת קטגוריה או מוצר',
  'catalog_editor.entry_category_one': 'קטגוריה \u00b7 מוצר אחד',
  'catalog_editor.entry_category_other': 'קטגוריה \u00b7 {count} מוצרים',
  'catalog_editor.entry_product': 'מוצר \u00b7 {category}',
  'catalog_editor.entry_unknown': 'לא בקטלוג',
  'catalog_editor.move_up': 'העברת {name} למעלה',
  'catalog_editor.move_down': 'העברת {name} למטה',
  'catalog_editor.split': 'פיצול {name} למוצרים',
  'catalog_editor.remove': 'הסרת {name}',
  'catalog_editor.panel_defaults': 'ברירות מחדל למוצרים',
  'catalog_editor.image_base': 'נתיב בסיס לתמונות',
  'catalog_editor.quantity_controls': 'כפתורי כמות',
  'catalog_editor.quantity_max': 'כמות מרבית',
  'catalog_editor.keep_zero': 'השארת פריטים בכמות אפס',

  'products_editor.loading': 'המוצרים נטענים...',
  'products_editor.file_error': '{error} יש לתקן את הקובץ ואז לפתוח מחדש את העורך.',
  'products_editor.load_failed': 'לא ניתן לטעון את הקטלוג.',
  'products_editor.category_required': 'נא להזין שם קטגוריה.',
  'products_editor.category_unique': 'כל קטגוריה צריכה שם ייחודי.',
  'products_editor.title_required': 'נא להזין כותרת.',
  'products_editor.back_to_products': 'חזרה למוצרים',
  'products_editor.discard': 'ביטול השינויים',
  'products_editor.save': 'שמירת המוצרים',
  'products_editor.all_products': 'כל המוצרים',
  'products_editor.card_settings': 'הגדרות הכרטיס',
  'products_editor.edit_product': 'עריכת מוצר',
  'products_editor.title': 'מוצרים',
  'products_editor.title_named': 'מוצרים: {title}',
  'products_editor.saved_to': 'נשמר בקובץ {path} בתיקיית ההגדרות.',
  'products_editor.category_name': 'שם הקטגוריה',
  'products_editor.delete_category': 'מחיקת קטגוריה',
  'products_editor.delete_category_confirm_one': 'למחוק את "{name}" ואת המוצר היחיד שבה?',
  'products_editor.delete_category_confirm_other': 'למחוק את "{name}" ואת {count} המוצרים שבה?',
  'products_editor.this_category': 'הקטגוריה הזו',
  'products_editor.add_product': 'הוספת מוצר',
  'products_editor.no_categories': 'אין עדיין קטגוריות.',
  'products_editor.add_category': 'הוספת קטגוריה',
  'products_editor.candidates_title': 'נקנו אבל לא בקטלוג',
  'products_editor.candidates_hint': 'פריטים שסומנו בימים שונים ועדיין אינם מוצרים.',
  'products_editor.dismiss': 'התעלמות מ-{name}',
  'products_editor.unnamed_category': 'קטגוריה ללא שם',
  'products_editor.add_new_product': 'הוספה כמוצר חדש',
  'products_editor.dismiss_failed': 'לא ניתן להתעלם מ-{name}.',
  'products_editor.untitled_product': 'מוצר ללא כותרת',
  'products_editor.variant_count_one': 'סוג אחד',
  'products_editor.variant_count_other': '{count} סוגים',
  'products_editor.edit': 'עריכת {name}',
  'products_editor.delete_product': 'מחיקת מוצר',
  'products_editor.move_category_up': 'העברת הקטגוריה למעלה',
  'products_editor.move_category_down': 'העברת הקטגוריה למטה',
  'products_editor.move_product_up': 'העברת המוצר למעלה',
  'products_editor.move_product_down': 'העברת המוצר למטה',
  'products_editor.category': 'קטגוריה',
  'products_editor.saving': 'השינויים נשמרים...',
  'products_editor.fix_problems_one': 'יש לתקן בעיה אחת לפני השמירה.',
  'products_editor.fix_problems_other': 'יש לתקן {count} בעיות לפני השמירה.',
  'products_editor.unsaved': 'יש שינויים שלא נשמרו',
  'products_editor.all_saved': 'כל השינויים נשמרו',
  'products_editor.reload': 'טעינה מחדש',
  'products_editor.conflict': 'הקטלוג השתנה במקום אחר אחרי שנפתח כאן. יש לטעון מחדש כדי לקבל את הגרסה העדכנית; שינויים שלא נשמרו כאן יאבדו.',
  'products_editor.save_failed': 'לא ניתן לשמור את הקטלוג.',
  'products_editor.discard_confirm': 'לבטל את שינויי המוצרים שלא נשמרו?',
};

// Italian. See en.js for the key structure.
var it = {
  'card.loading_list': 'Caricamento della lista...',
  'card.refresh_list': 'Aggiorna lista',
  'card.refresh_failed': 'Impossibile aggiornare la lista.',
  'card.decrease_quantity': 'Diminuisci quantità',
  'card.increase_quantity': 'Aumenta quantità',
  'card.quantity': 'Quantità: {count}',
  'card.toggle_types': 'Mostra o nascondi varianti',
  'card.wait_reconnect': 'Attendi che l\'elenco delle attività si riconnetta.',
  'card.update_failed': 'Impossibile aggiornare l\'elenco delle attività.',

  'undo.restoring': 'Ripristino degli articoli...',
  'undo.removed_item': 'Rimosso: {name}',
  'undo.removed_items': '{count} articoli rimossi',
  'undo.label': 'Annulla: {message}',
  'undo.failed': 'Impossibile annullare la rimozione.',

  'store.disconnected': 'Disconnesso da Home Assistant.',
  'store.entity_not_found': 'Entità non trovata: {entity}',
  'store.list_unavailable': 'L\'elenco delle attività non è disponibile.',
  'store.live_unavailable': 'Gli aggiornamenti in tempo reale non sono disponibili. Riconnessione...',
  'store.live_reconnecting': 'Riconnessione degli aggiornamenti in tempo reale...',
  'store.invalid_list': 'Home Assistant ha restituito un elenco delle attività non valido.',
  'store.refresh_retrying': 'Impossibile aggiornare l\'elenco delle attività. Nuovo tentativo...',
  'store.wait_reconnect': 'Attendi che l\'elenco delle attività si riconnetta.',
  'store.undo_changed': 'La lista è cambiata dopo questa rimozione. Annulla non sovrascrive un articolo esistente.',
  'store.undo_no_quantities': 'Questa lista non supporta più il ripristino delle quantità.',
  'store.undo_no_restore': 'Questa lista non supporta il ripristino degli articoli rimossi.',
  'store.undo_no_descriptions': 'Questa lista non supporta più il ripristino delle descrizioni.',
  'store.undo_no_due_dates': 'Questa lista non supporta più il ripristino delle date di scadenza.',
  'store.undo_connection_changed': 'La connessione alla lista è cambiata. Aggiorna prima di riprovare ad annullare.',
  'store.sort_connection_changed': 'La connessione alla lista è cambiata durante l\'ordinamento.',
  'store.update_connection_changed': 'La connessione alla lista è cambiata durante l\'aggiornamento.',
  'store.request_rejected': 'Home Assistant ha rifiutato la richiesta.',
  'store.update_failed_one': 'Impossibile aggiornare {count} articolo. {detail}',
  'store.update_failed_other': 'Impossibile aggiornare {count} articoli. {detail}',
  'store.update_unconfirmed': 'L\'aggiornamento non è confermato. Aggiorna la lista prima di riprovare.',

  'catalog.default_title': 'Spesa',
  'catalog.region': 'Catalogo della spesa',
  'catalog.shopping_list': 'Lista della spesa',
  'catalog.unavailable': 'Il catalogo dei prodotti non è disponibile.',
  'catalog.add_item_to_list': 'Aggiungi un articolo alla lista della spesa',
  'catalog.open_list': 'Apri la lista della spesa',
  'catalog.hide_list': 'Nascondi la lista della spesa',
  'catalog.close_list': 'Chiudi la lista della spesa',
  'catalog.loading_list': 'Caricamento della lista della spesa...',
  'catalog.open_list_failed': 'Impossibile aprire la lista della spesa. {detail}',
  'catalog.card_helpers_unavailable': 'Gli strumenti di Home Assistant per le schede non sono disponibili.',
  'catalog.todo_card_not_created': 'Home Assistant non ha creato la scheda dell\'elenco delle attività.',
  'catalog.todo_card_timeout': 'Il caricamento della scheda dell\'elenco delle attività di Home Assistant ha richiesto troppo tempo.',
  'catalog.retry_list': 'Riprova a caricare la lista della spesa',
  'catalog.refresh_list': 'Aggiorna la lista della spesa',
  'catalog.search_label': 'Cerca nel catalogo',
  'catalog.search_placeholder': 'Cerca prodotti',
  'catalog.clear_search': 'Cancella ricerca',
  'catalog.on_list': 'In lista',
  'catalog.suggested': 'Suggeriti',
  'catalog.suggested_hint': 'Prodotti che di solito compri in questo periodo',
  'catalog.categories': 'Categorie di prodotti',
  'catalog.all': 'Tutti',
  'catalog.sort': 'Ordina la lista secondo il negozio',
  'catalog.sorting': 'Ordinamento della lista...',
  'catalog.sorted': 'La lista segue l\'ordine del negozio',
  'catalog.sort_wait_reconnect': 'Attendi che la lista della spesa si riconnetta.',
  'catalog.sort_busy': 'Attendi la fine dell\'aggiornamento in corso, poi ordina di nuovo.',
  'catalog.sort_moved_one': '{count} articolo spostato secondo l\'ordine del negozio.',
  'catalog.sort_moved_other': '{count} articoli spostati secondo l\'ordine del negozio.',
  'catalog.sort_unchanged': 'La lista segue già l\'ordine del negozio.',
  'catalog.sort_failed': 'Impossibile ordinare la lista. {detail}',
  'catalog.add_input': 'Articolo da aggiungere',
  'catalog.add_placeholder': 'Aggiungi alla lista della spesa',
  'catalog.add_submit': 'Aggiungi articolo',
  'catalog.add_close': 'Chiudi Aggiungi articolo',
  'catalog.add_suggestions': 'Suggerimenti',
  'catalog.add_suggestion': 'Aggiungi {name}',
  'catalog.add_unsupported': 'Questa lista non supporta l\'aggiunta di articoli.',
  'catalog.add_wait_reconnect': 'Attendi che la lista della spesa si riconnetta.',
  'catalog.add_pending': 'Questo articolo è ancora in fase di aggiornamento.',
  'catalog.adding': 'Aggiunta dell\'articolo...',
  'catalog.update_unsupported': 'Questa lista non supporta l\'aggiornamento di un articolo esistente.',
  'catalog.added': 'Aggiunto: {name}.',
  'catalog.already_on_list': 'Questo articolo è già in lista.',
  'catalog.add_failed': 'Impossibile aggiungere l\'articolo.',
  'catalog.empty_categories': 'Nessun prodotto nelle categorie selezionate.',
  'catalog.empty': 'Il catalogo dei prodotti è vuoto.',
  'catalog.empty_suggested': 'Nessun suggerimento al momento. Compaiono man mano che spunti gli acquisti.',
  'catalog.empty_on_list': 'Nessun prodotto del catalogo corrisponde ai filtri selezionati.',
  'catalog.empty_search': 'Nessun prodotto corrisponde alla ricerca.',
  'catalog.suggestion': 'Suggerito: di solito lo compri {frequency}, {since}',
  'catalog.suggestion_daily': 'ogni giorno',
  'catalog.suggestion_weekly': 'ogni settimana',
  'catalog.suggestion_every_one': 'ogni giorno',
  'catalog.suggestion_every_other': 'ogni {count} giorni',
  'catalog.suggestion_since_one': 'ultimo acquisto {count} giorno fa',
  'catalog.suggestion_since_other': 'ultimo acquisto {count} giorni fa',
  'catalog.missing_title': 'Non ancora nel catalogo',
  'catalog.missing_hint': 'Li hai spuntati in giorni diversi, ma non sono ancora prodotti.',
  'catalog.missing_new_one': '{count} nuovo',
  'catalog.missing_new_other': '{count} nuovi',
  'catalog.missing_toggle_one': '{count} prodotto non presente nel catalogo',
  'catalog.missing_toggle_other': '{count} prodotti non presenti nel catalogo',
  'catalog.missing_bought_one': 'Comprato {count} volta, l\'ultima: {date}',
  'catalog.missing_bought_other': 'Comprato {count} volte, l\'ultima: {date}',
  'catalog.add_to_list': 'Aggiungi alla lista',
  'catalog.add_to_catalog': 'Aggiungi al catalogo',
  'catalog.dont_suggest': 'Non suggerire',
  'catalog.stop_suggesting': 'Non suggerire più {name}',
  'catalog.stop_suggesting_confirm': 'Non suggerire più {name}? Non comparirà più qui.',
  'catalog.add_as_variant': 'Aggiungi a {title} come {variant}',
  'catalog.added_to': 'Aggiunto a {title}.',
  'catalog.category_for': 'Categoria per {name}',
  'catalog.choose_category': 'Scegli una categoria',
  'catalog.add': 'Aggiungi',
  'catalog.cancel': 'Annulla',
  'catalog.adding_to_catalog': 'Aggiunta al catalogo...',
  'catalog.request_failed': 'Qualcosa è andato storto. Riprova.',

  'editor.card_mode': 'Modalità della scheda',
  'editor.mode_single': 'Articolo singolo',
  'editor.mode_catalog': 'Catalogo',
  'editor.no_todo_title': 'Nessun elenco delle attività trovato.',
  'editor.no_todo_text': 'Per usare questa scheda serve un\'entità elenco delle attività.',
  'editor.learn_more': 'Scopri di più',
  'editor.panel_content': 'Contenuto',
  'editor.todo_entity': 'Entità elenco delle attività',
  'editor.title': 'Titolo',
  'editor.subtitle': 'Sottotitolo',
  'editor.variants': 'Varianti',
  'editor.types_sort': 'Ordina varianti',
  'editor.sort_as_listed': 'Come elencate',
  'editor.sort_asc': 'Alfabetico (A-Z)',
  'editor.sort_desc': 'Alfabetico (Z-A)',
  'editor.image_url_optional': 'URL dell\'immagine (facoltativo)',
  'editor.image_url_placeholder': '/local/... o https://...',
  'editor.image_base_optional': 'Percorso base delle immagini (facoltativo)',
  'editor.image_hint': 'Carica un\'immagine qui sopra o incolla un URL. Oppure imposta un percorso base e la scheda proverà {file} in diverse varianti (trattino, trattino basso, spazio, unito) a partire dal titolo.',
  'editor.list_prefix_optional': 'Prefisso nella lista (facoltativo)',
  'editor.list_prefix_placeholder': 'es. Latticini',
  'editor.list_prefix_helper': 'Salvato nella lista come \'Prefisso - Titolo\' per ordinare per categoria; la visualizzazione non cambia.',
  'editor.panel_layout': 'Layout e visualizzazione',
  'editor.layout': 'Layout',
  'editor.horizontal': 'Orizzontale',
  'editor.vertical': 'Verticale',
  'editor.show_name': 'Mostra titolo e sottotitolo',
  'editor.show_name_desc': 'Disattiva per una scheda con la sola icona.',
  'editor.colorize': 'Colora lo sfondo quando è in lista',
  'editor.colorize_desc': 'Una leggera tinta del colore attivo su tutta la scheda.',
  'editor.panel_icons': 'Icone e colori',
  'editor.off_state': 'Stato non attivo',
  'editor.off_icon': 'Icona non attiva',
  'editor.off_color': 'Colore non attivo',
  'editor.pick_off_color': 'Scegli il colore non attivo',
  'editor.on_state': 'Stato attivo',
  'editor.on_icon': 'Icona attiva',
  'editor.on_color': 'Colore attivo',
  'editor.pick_on_color': 'Scegli il colore attivo',
  'editor.color_hint': 'Usa il nome di un colore di HA ({names}...) per seguire il tema, oppure un valore {hex}.',
  'editor.panel_behavior': 'Comportamento',
  'editor.enable_quantity': 'Abilita quantità',
  'editor.enable_quantity_desc': 'Mostra i pulsanti + / - per tenere traccia di quanti te ne servono.',
  'editor.quantity_step': 'Incremento della quantità',
  'editor.quantity_step_helper': 'Di quanto cambia con +/-',
  'editor.quantity_max': 'Quantità massima',
  'editor.quantity_max_helper': 'Limite facoltativo',
  'editor.keep_zero': 'Mantieni l\'articolo a zero',
  'editor.keep_zero_desc': 'Mantieni l\'articolo come "Nome (0)" invece di eliminarlo e mostra sempre la quantità tra parentesi.',
  'editor.hold_action': 'Azione alla pressione prolungata',
  'editor.hold_remove': 'Rimuovi articolo (predefinito)',
  'editor.hold_more_info': 'Apri altre informazioni',
  'editor.hold_none': 'Nessuna',
  'editor.haptic': 'Feedback aptico',
  'editor.haptic_desc': 'Breve vibrazione al tocco e alla pressione prolungata (solo dispositivi mobili).',
  'editor.undo': 'Pulsante Annulla',
  'editor.undo_desc': 'Mostra brevemente un pulsante Annulla sulla scheda dopo aver rimosso un articolo.',
  'editor.add_variant': 'Aggiungi variante',
  'editor.variant_name': 'Nome della variante',
  'editor.move_up': 'Sposta su',
  'editor.move_down': 'Sposta giù',
  'editor.image_and_icon': 'Immagine e icona',
  'editor.remove_variant': 'Rimuovi variante',
  'editor.image_url': 'URL dell\'immagine',
  'editor.icon': 'Icona',
  'editor.variant_name_required': 'Inserisci un nome per la variante.',
  'editor.variant_name_unique': 'I nomi delle varianti devono essere univoci.',

  'catalog_editor.panel_catalog': 'Catalogo',
  'catalog_editor.catalog_sensor': 'Sensore del catalogo',
  'catalog_editor.catalog_attribute': 'Attributo del catalogo (facoltativo)',
  'catalog_editor.edit_products': 'Modifica prodotti',
  'catalog_editor.starter': 'JSON iniziale',
  'catalog_editor.starter_title': 'Scarica il catalogo iniziale',
  'catalog_editor.setup_guide': 'Guida alla configurazione',
  'catalog_editor.todo_list': 'Elenco delle attività',
  'catalog_editor.max_columns': 'Numero massimo di colonne',
  'catalog_editor.columns': 'Colonne',
  'catalog_editor.fixed_columns': 'Colonne fisse',
  'catalog_editor.use_attribute': 'Usa l\'attributo: {name}',
  'catalog_editor.use_category_attributes': 'Usa gli attributi delle categorie',
  'catalog_editor.no_sensor': 'Nessun sensore del catalogo selezionato.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} categoria',
  'catalog_editor.source_categories_other': '{count} categorie',
  'catalog_editor.source_products_one': '{count} prodotto',
  'catalog_editor.source_products_other': '{count} prodotti',
  'catalog_editor.no_categories_found': 'Nessun elenco di categorie trovato in questa sorgente.',
  'catalog_editor.panel_display': 'Visualizzazione',
  'catalog_editor.all_categories': 'Tutte le categorie',
  'catalog_editor.categories': 'Categorie',
  'catalog_editor.product_order': 'Ordine dei prodotti',
  'catalog_editor.order_catalog': 'Come nel catalogo',
  'catalog_editor.order_name': 'Per nome',
  'catalog_editor.show_category_tabs': 'Schede delle categorie',
  'catalog_editor.show_search': 'Ricerca',
  'catalog_editor.show_item_count': 'Numero di articoli',
  'catalog_editor.show_list_button': 'Pulsante della lista della spesa',
  'catalog_editor.show_add_button': 'Pulsante Aggiungi articolo',
  'catalog_editor.show_suggested': 'Filtro Suggeriti',
  'catalog_editor.missing_products': 'Prodotti non presenti nel catalogo',
  'catalog_editor.missing_bottom': 'In fondo a Tutti',
  'catalog_editor.missing_suggested': 'Con il filtro Suggeriti',
  'catalog_editor.missing_button': 'Pulsante nella barra degli strumenti',
  'catalog_editor.missing_hidden': 'Nascosti',
  'catalog_editor.panel_store_order': 'Ordine del negozio',
  'catalog_editor.store_sort': 'Ordina la lista per',
  'catalog_editor.sort_categories': 'Categorie',
  'catalog_editor.sort_items': 'Articoli',
  'catalog_editor.show_sort_button': 'Pulsante Ordina',
  'catalog_editor.auto_sort': 'Ordina automaticamente quando si aggiungono articoli',
  'catalog_editor.walk_order': 'Percorso nel negozio',
  'catalog_editor.use_catalog_order': 'Usa l\'ordine del catalogo',
  'catalog_editor.use_learned_order': 'Usa l\'ordine appreso',
  'catalog_editor.trips_one': '{count} spesa',
  'catalog_editor.trips_other': '{count} spese',
  'catalog_editor.learned_applied': 'Viene usato l\'ordine appreso dai tuoi acquisti più recenti ({trips}).',
  'catalog_editor.learned_offer': 'Appreso dall\'ordine in cui hai spuntato gli articoli nei tuoi acquisti più recenti ({trips}): {order}.',
  'catalog_editor.order_hint_items': 'Gli articoli seguono questo ordine. I prodotti di una categoria seguono l\'ordine del catalogo, a meno che tu non divida la categoria.',
  'catalog_editor.order_hint_categories': 'Gli articoli sono raggruppati in questo ordine e mantengono l\'ordine attuale all\'interno di ogni categoria. Dividi una categoria per posizionare i suoi prodotti separatamente.',
  'catalog_editor.order_picker': 'Categoria o prodotto da aggiungere',
  'catalog_editor.order_picker_placeholder': 'Scegli una categoria o un prodotto',
  'catalog_editor.entry_category_one': 'Categoria \u00b7 {count} prodotto',
  'catalog_editor.entry_category_other': 'Categoria \u00b7 {count} prodotti',
  'catalog_editor.entry_product': 'Prodotto \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Non presente nel catalogo',
  'catalog_editor.move_up': 'Sposta {name} su',
  'catalog_editor.move_down': 'Sposta {name} giù',
  'catalog_editor.split': 'Dividi {name} in prodotti',
  'catalog_editor.remove': 'Rimuovi {name}',
  'catalog_editor.panel_defaults': 'Impostazioni predefinite dei prodotti',
  'catalog_editor.image_base': 'Percorso base delle immagini',
  'catalog_editor.quantity_controls': 'Controlli della quantità',
  'catalog_editor.quantity_max': 'Quantità massima',
  'catalog_editor.keep_zero': 'Mantieni gli articoli a zero',

  'products_editor.loading': 'Caricamento dei prodotti...',
  'products_editor.file_error': '{error} Correggi il file, poi riapri l\'editor.',
  'products_editor.load_failed': 'Impossibile caricare il catalogo.',
  'products_editor.category_required': 'Inserisci un nome per la categoria.',
  'products_editor.category_unique': 'I nomi delle categorie devono essere univoci.',
  'products_editor.title_required': 'Inserisci un titolo.',
  'products_editor.back_to_products': 'Torna ai prodotti',
  'products_editor.discard': 'Annulla modifiche',
  'products_editor.save': 'Salva prodotti',
  'products_editor.all_products': 'Tutti i prodotti',
  'products_editor.card_settings': 'Impostazioni della scheda',
  'products_editor.edit_product': 'Modifica prodotto',
  'products_editor.title': 'Prodotti',
  'products_editor.title_named': 'Prodotti: {title}',
  'products_editor.saved_to': 'Salvati in {path} nella cartella di configurazione.',
  'products_editor.category_name': 'Nome della categoria',
  'products_editor.delete_category': 'Elimina categoria',
  'products_editor.delete_category_confirm_one': 'Eliminare "{name}" e il suo {count} prodotto?',
  'products_editor.delete_category_confirm_other': 'Eliminare "{name}" e i suoi {count} prodotti?',
  'products_editor.this_category': 'questa categoria',
  'products_editor.add_product': 'Aggiungi prodotto',
  'products_editor.no_categories': 'Ancora nessuna categoria.',
  'products_editor.add_category': 'Aggiungi categoria',
  'products_editor.candidates_title': 'Comprati ma non presenti nel catalogo',
  'products_editor.candidates_hint': 'Articoli spuntati in giorni diversi che non sono ancora prodotti.',
  'products_editor.dismiss': 'Ignora {name}',
  'products_editor.unnamed_category': 'Categoria senza nome',
  'products_editor.add_new_product': 'Aggiungi come nuovo prodotto',
  'products_editor.dismiss_failed': 'Impossibile ignorare {name}.',
  'products_editor.untitled_product': 'Prodotto senza titolo',
  'products_editor.variant_count_one': '{count} variante',
  'products_editor.variant_count_other': '{count} varianti',
  'products_editor.edit': 'Modifica {name}',
  'products_editor.delete_product': 'Elimina prodotto',
  'products_editor.move_category_up': 'Sposta la categoria su',
  'products_editor.move_category_down': 'Sposta la categoria giù',
  'products_editor.move_product_up': 'Sposta il prodotto su',
  'products_editor.move_product_down': 'Sposta il prodotto giù',
  'products_editor.category': 'Categoria',
  'products_editor.saving': 'Salvataggio...',
  'products_editor.fix_problems_one': 'Correggi {count} problema prima di salvare.',
  'products_editor.fix_problems_other': 'Correggi {count} problemi prima di salvare.',
  'products_editor.unsaved': 'Modifiche non salvate',
  'products_editor.all_saved': 'Tutte le modifiche sono state salvate',
  'products_editor.reload': 'Ricarica',
  'products_editor.conflict': 'Il catalogo è stato modificato altrove dopo che lo hai aperto. Ricarica per ottenere la versione più recente; le modifiche non salvate qui andranno perse.',
  'products_editor.save_failed': 'Impossibile salvare il catalogo.',
  'products_editor.discard_confirm': 'Annullare le modifiche ai prodotti non salvate?',
};

var nl = {
  'card.loading_list': 'Lijst laden...',
  'card.refresh_list': 'Lijst opnieuw laden',
  'card.refresh_failed': 'Kan de lijst niet opnieuw laden.',
  'card.decrease_quantity': 'Aantal verlagen',
  'card.increase_quantity': 'Aantal verhogen',
  'card.quantity': 'Aantal: {count}',
  'card.toggle_types': 'Varianten tonen of verbergen',
  'card.wait_reconnect': 'Wacht tot de takenlijst weer verbonden is.',
  'card.update_failed': 'Kan de takenlijst niet bijwerken.',

  'undo.restoring': 'Items terugzetten...',
  'undo.removed_item': '{name} verwijderd',
  'undo.removed_items': '{count} items verwijderd',
  'undo.label': 'Ongedaan maken: {message}',
  'undo.failed': 'Kan het verwijderen niet ongedaan maken.',

  'store.disconnected': 'Verbinding met Home Assistant verbroken.',
  'store.entity_not_found': 'Entiteit niet gevonden: {entity}',
  'store.list_unavailable': 'De takenlijst is niet beschikbaar.',
  'store.live_unavailable': 'Live-updates zijn niet beschikbaar. Opnieuw verbinden...',
  'store.live_reconnecting': 'Live-updates maken opnieuw verbinding...',
  'store.invalid_list': 'Home Assistant gaf een ongeldige takenlijst terug.',
  'store.refresh_retrying': 'Kan de takenlijst niet laden. Opnieuw proberen...',
  'store.wait_reconnect': 'Wacht tot de takenlijst weer verbonden is.',
  'store.undo_changed': 'De lijst is gewijzigd sinds het verwijderen. Ongedaan maken overschrijft geen bestaand item.',
  'store.undo_no_quantities': 'Deze lijst ondersteunt het terugzetten van aantallen niet meer.',
  'store.undo_no_restore': 'Deze lijst ondersteunt het terugzetten van verwijderde items niet.',
  'store.undo_no_descriptions': 'Deze lijst ondersteunt het terugzetten van beschrijvingen niet meer.',
  'store.undo_no_due_dates': 'Deze lijst ondersteunt het terugzetten van deadlines niet meer.',
  'store.undo_connection_changed': 'De verbinding met de lijst is gewijzigd. Laad de lijst opnieuw voordat je het nog eens ongedaan probeert te maken.',
  'store.sort_connection_changed': 'De verbinding met de lijst is tijdens het sorteren gewijzigd.',
  'store.update_connection_changed': 'De verbinding met de lijst is tijdens het bijwerken gewijzigd.',
  'store.request_rejected': 'Home Assistant heeft het verzoek geweigerd.',
  'store.update_failed_one': 'Kan {count} item niet bijwerken. {detail}',
  'store.update_failed_other': 'Kan {count} items niet bijwerken. {detail}',
  'store.update_unconfirmed': 'De wijziging is niet bevestigd. Laad de lijst opnieuw voordat je het nog eens probeert.',

  'catalog.default_title': 'Boodschappen',
  'catalog.region': 'Boodschappencatalogus',
  'catalog.shopping_list': 'Boodschappenlijst',
  'catalog.unavailable': 'De productcatalogus is niet beschikbaar.',
  'catalog.add_item_to_list': 'Item aan boodschappenlijst toevoegen',
  'catalog.open_list': 'Boodschappenlijst openen',
  'catalog.hide_list': 'Boodschappenlijst verbergen',
  'catalog.close_list': 'Boodschappenlijst sluiten',
  'catalog.loading_list': 'Boodschappenlijst laden...',
  'catalog.open_list_failed': 'Kan de boodschappenlijst niet openen. {detail}',
  'catalog.card_helpers_unavailable': 'De kaarthulpmiddelen van Home Assistant zijn niet beschikbaar.',
  'catalog.todo_card_not_created': 'Home Assistant heeft de takenlijstkaart niet aangemaakt.',
  'catalog.todo_card_timeout': 'Het laden van de standaard takenlijstkaart duurde te lang.',
  'catalog.retry_list': 'Boodschappenlijst opnieuw proberen te laden',
  'catalog.refresh_list': 'Boodschappenlijst opnieuw laden',
  'catalog.search_label': 'Catalogus doorzoeken',
  'catalog.search_placeholder': 'Producten zoeken',
  'catalog.clear_search': 'Zoekopdracht wissen',
  'catalog.on_list': 'Op de lijst',
  'catalog.suggested': 'Voorgesteld',
  'catalog.suggested_hint': 'Producten die je rond deze tijd meestal koopt',
  'catalog.categories': 'Productcategorieën',
  'catalog.all': 'Alles',
  'catalog.sort': 'Lijst in winkelvolgorde sorteren',
  'catalog.sorting': 'Lijst sorteren...',
  'catalog.sorted': 'Lijst staat in winkelvolgorde',
  'catalog.sort_wait_reconnect': 'Wacht tot de boodschappenlijst weer verbonden is.',
  'catalog.sort_busy': 'Wacht tot de huidige wijziging klaar is en sorteer dan opnieuw.',
  'catalog.sort_moved_one': '{count} item naar de winkelvolgorde verplaatst.',
  'catalog.sort_moved_other': '{count} items naar de winkelvolgorde verplaatst.',
  'catalog.sort_unchanged': 'De lijst staat al in winkelvolgorde.',
  'catalog.sort_failed': 'Kan de lijst niet sorteren. {detail}',
  'catalog.add_input': 'Toe te voegen item',
  'catalog.add_placeholder': 'Aan boodschappenlijst toevoegen',
  'catalog.add_submit': 'Item toevoegen',
  'catalog.add_close': 'Item toevoegen sluiten',
  'catalog.add_suggestions': 'Suggesties',
  'catalog.add_suggestion': '{name} toevoegen',
  'catalog.add_unsupported': 'Deze lijst ondersteunt het toevoegen van items niet.',
  'catalog.add_wait_reconnect': 'Wacht tot de boodschappenlijst weer verbonden is.',
  'catalog.add_pending': 'Dit item wordt nog bijgewerkt.',
  'catalog.adding': 'Item toevoegen...',
  'catalog.update_unsupported': 'Deze lijst ondersteunt het bijwerken van een bestaand item niet.',
  'catalog.added': '{name} toegevoegd.',
  'catalog.already_on_list': 'Dit item staat al op de lijst.',
  'catalog.add_failed': 'Kan het item niet toevoegen.',
  'catalog.empty_categories': 'Geen producten in de gekozen categorieën.',
  'catalog.empty': 'De productcatalogus is leeg.',
  'catalog.empty_suggested': 'Nu geen suggesties. Ze verschijnen zodra je aankopen afvinkt.',
  'catalog.empty_on_list': 'Geen catalogusproducten die passen bij de gekozen lijstfilters.',
  'catalog.empty_search': 'Geen producten gevonden voor je zoekopdracht.',
  'catalog.suggestion': 'Voorgesteld: je koopt dit meestal {frequency}, {since}',
  'catalog.suggestion_daily': 'dagelijks',
  'catalog.suggestion_weekly': 'wekelijks',
  'catalog.suggestion_every_one': 'elke dag',
  'catalog.suggestion_every_other': 'om de {count} dagen',
  'catalog.suggestion_since_one': 'voor het laatst {count} dag geleden gekocht',
  'catalog.suggestion_since_other': 'voor het laatst {count} dagen geleden gekocht',
  'catalog.missing_title': 'Nog niet in de catalogus',
  'catalog.missing_hint': 'Je hebt deze op verschillende dagen afgevinkt, maar het zijn nog geen producten.',
  'catalog.missing_new': '{count} nieuw',
  'catalog.missing_toggle_one': '{count} product niet in de catalogus',
  'catalog.missing_toggle_other': '{count} producten niet in de catalogus',
  'catalog.missing_bought': '{count} keer gekocht, laatst op {date}',
  'catalog.add_to_list': 'Aan lijst toevoegen',
  'catalog.add_to_catalog': 'Aan catalogus toevoegen',
  'catalog.dont_suggest': 'Niet meer voorstellen',
  'catalog.stop_suggesting': '{name} niet meer voorstellen',
  'catalog.stop_suggesting_confirm': '{name} niet meer voorstellen? Het verschijnt hier dan niet meer.',
  'catalog.add_as_variant': 'Aan {title} toevoegen als {variant}',
  'catalog.added_to': 'Toegevoegd aan {title}.',
  'catalog.category_for': 'Categorie voor {name}',
  'catalog.choose_category': 'Kies een categorie',
  'catalog.add': 'Toevoegen',
  'catalog.cancel': 'Annuleren',
  'catalog.adding_to_catalog': 'Toevoegen aan de catalogus...',
  'catalog.request_failed': 'Er is iets misgegaan. Probeer het opnieuw.',

  'editor.card_mode': 'Kaartmodus',
  'editor.mode_single': 'Eén item',
  'editor.mode_catalog': 'Catalogus',
  'editor.no_todo_title': 'Geen takenlijsten gevonden.',
  'editor.no_todo_text': 'Je hebt een takenlijst-entiteit nodig voordat deze kaart werkt.',
  'editor.learn_more': 'Meer informatie',
  'editor.panel_content': 'Inhoud',
  'editor.todo_entity': 'Takenlijst-entiteit',
  'editor.title': 'Titel',
  'editor.subtitle': 'Ondertitel',
  'editor.variants': 'Varianten',
  'editor.types_sort': 'Varianten sorteren',
  'editor.sort_as_listed': 'Zoals opgegeven',
  'editor.sort_asc': 'Alfabetisch (A-Z)',
  'editor.sort_desc': 'Alfabetisch (Z-A)',
  'editor.image_url_optional': 'Afbeeldings-URL (optioneel)',
  'editor.image_url_placeholder': '/local/... of https://...',
  'editor.image_base_optional': 'Basispad voor afbeeldingen (optioneel)',
  'editor.image_hint': 'Upload hierboven een afbeelding of plak een URL. Of stel een basispad in; de kaart probeert dan {file} in verschillende varianten (streepje, underscore, spatie, aaneen) op basis van de titel.',
  'editor.list_prefix_optional': 'Lijstvoorvoegsel (optioneel)',
  'editor.list_prefix_placeholder': 'bijv. Zuivel',
  'editor.list_prefix_helper': 'Wordt in de lijst opgeslagen als \'Voorvoegsel - Titel\' om op categorie te sorteren; de weergave blijft gelijk.',
  'editor.panel_layout': 'Indeling en weergave',
  'editor.layout': 'Indeling',
  'editor.horizontal': 'Horizontaal',
  'editor.vertical': 'Verticaal',
  'editor.show_name': 'Titel en ondertitel tonen',
  'editor.show_name_desc': 'Zet uit voor een kaart met alleen een pictogram.',
  'editor.colorize': 'Achtergrond kleuren wanneer aan',
  'editor.colorize_desc': 'Subtiele tint van de aan-kleur over de kaart.',
  'editor.panel_icons': 'Pictogrammen en kleuren',
  'editor.off_state': 'Uit-status',
  'editor.off_icon': 'Pictogram bij uit',
  'editor.off_color': 'Kleur bij uit',
  'editor.pick_off_color': 'Kleur bij uit kiezen',
  'editor.on_state': 'Aan-status',
  'editor.on_icon': 'Pictogram bij aan',
  'editor.on_color': 'Kleur bij aan',
  'editor.pick_on_color': 'Kleur bij aan kiezen',
  'editor.color_hint': 'Gebruik een HA-kleurnaam ({names}...) om het thema te volgen, of een {hex}-waarde.',
  'editor.panel_behavior': 'Gedrag',
  'editor.enable_quantity': 'Aantal inschakelen',
  'editor.enable_quantity_desc': 'Toon + / - knoppen om bij te houden hoeveel je van dit item nodig hebt.',
  'editor.quantity_step': 'Stapgrootte',
  'editor.quantity_step_helper': 'Hoeveel +/- verandert',
  'editor.quantity_max': 'Maximaal aantal',
  'editor.quantity_max_helper': 'Optionele limiet',
  'editor.keep_zero': 'Item op nul houden',
  'editor.keep_zero_desc': 'Houd het item als "Naam (0)" in plaats van het te verwijderen, en toon het aantal altijd tussen haakjes.',
  'editor.hold_action': 'Actie bij vasthouden',
  'editor.hold_remove': 'Item verwijderen (standaard)',
  'editor.hold_more_info': 'Meer informatie openen',
  'editor.hold_none': 'Geen',
  'editor.haptic': 'Haptische feedback',
  'editor.haptic_desc': 'Korte trilling bij tikken en vasthouden (alleen mobiel).',
  'editor.undo': 'Knop Ongedaan maken',
  'editor.undo_desc': 'Toon na het verwijderen van een item kort een knop Ongedaan maken op de kaart.',
  'editor.add_variant': 'Variant toevoegen',
  'editor.variant_name': 'Naam van variant',
  'editor.move_up': 'Omhoog',
  'editor.move_down': 'Omlaag',
  'editor.image_and_icon': 'Afbeelding en pictogram',
  'editor.remove_variant': 'Variant verwijderen',
  'editor.image_url': 'Afbeeldings-URL',
  'editor.icon': 'Pictogram',
  'editor.variant_name_required': 'Voer een naam voor de variant in.',
  'editor.variant_name_unique': 'Namen van varianten moeten uniek zijn.',

  'catalog_editor.panel_catalog': 'Catalogus',
  'catalog_editor.catalog_sensor': 'Catalogussensor',
  'catalog_editor.catalog_attribute': 'Catalogusattribuut (optioneel)',
  'catalog_editor.edit_products': 'Producten bewerken',
  'catalog_editor.starter': 'Start-JSON',
  'catalog_editor.starter_title': 'Startcatalogus downloaden',
  'catalog_editor.setup_guide': 'Installatiehandleiding',
  'catalog_editor.todo_list': 'Takenlijst',
  'catalog_editor.max_columns': 'Maximaal aantal kolommen',
  'catalog_editor.columns': 'Kolommen',
  'catalog_editor.fixed_columns': 'Vast aantal kolommen',
  'catalog_editor.use_attribute': 'Attribuut gebruiken: {name}',
  'catalog_editor.use_category_attributes': 'Categorieattributen gebruiken',
  'catalog_editor.no_sensor': 'Geen catalogussensor gekozen.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} categorie',
  'catalog_editor.source_categories_other': '{count} categorieën',
  'catalog_editor.source_products_one': '{count} product',
  'catalog_editor.source_products_other': '{count} producten',
  'catalog_editor.no_categories_found': 'Geen categorielijsten gevonden in deze bron.',
  'catalog_editor.panel_display': 'Weergave',
  'catalog_editor.all_categories': 'Alle categorieën',
  'catalog_editor.categories': 'Categorieën',
  'catalog_editor.product_order': 'Productvolgorde',
  'catalog_editor.order_catalog': 'Zoals in de catalogus',
  'catalog_editor.order_name': 'Op naam',
  'catalog_editor.show_category_tabs': 'Categorietabbladen',
  'catalog_editor.show_search': 'Zoeken',
  'catalog_editor.show_item_count': 'Aantal items',
  'catalog_editor.show_list_button': 'Knop boodschappenlijst',
  'catalog_editor.show_add_button': 'Knop item toevoegen',
  'catalog_editor.show_suggested': 'Filter Voorgesteld',
  'catalog_editor.missing_products': 'Producten niet in de catalogus',
  'catalog_editor.missing_bottom': 'Onderaan bij Alles',
  'catalog_editor.missing_suggested': 'Bij het filter Voorgesteld',
  'catalog_editor.missing_button': 'Knop in werkbalk',
  'catalog_editor.missing_hidden': 'Verborgen',
  'catalog_editor.panel_store_order': 'Winkelvolgorde',
  'catalog_editor.store_sort': 'Lijst sorteren op',
  'catalog_editor.sort_categories': 'Categorieën',
  'catalog_editor.sort_items': 'Items',
  'catalog_editor.show_sort_button': 'Sorteerknop',
  'catalog_editor.auto_sort': 'Automatisch sorteren bij toevoegen van items',
  'catalog_editor.walk_order': 'Looproute',
  'catalog_editor.use_catalog_order': 'Catalogusvolgorde gebruiken',
  'catalog_editor.use_learned_order': 'Geleerde volgorde gebruiken',
  'catalog_editor.trips_one': '{count} boodschappenronde',
  'catalog_editor.trips_other': '{count} boodschappenrondes',
  'catalog_editor.learned_applied': 'De volgorde uit je laatste {trips} wordt gebruikt.',
  'catalog_editor.learned_offer': 'Geleerd uit de volgorde waarin je items afvinkte in je laatste {trips}: {order}.',
  'catalog_editor.order_hint_items': 'Items volgen deze volgorde. Producten binnen een categorie volgen de catalogusvolgorde, tenzij je de categorie opsplitst.',
  'catalog_editor.order_hint_categories': 'Items worden in deze volgorde gegroepeerd en houden binnen elke categorie hun huidige volgorde. Splits een categorie op om de producten apart te plaatsen.',
  'catalog_editor.order_picker': 'Toe te voegen categorie of product',
  'catalog_editor.order_picker_placeholder': 'Kies een categorie of product',
  'catalog_editor.entry_category_one': 'Categorie \u00b7 {count} product',
  'catalog_editor.entry_category_other': 'Categorie \u00b7 {count} producten',
  'catalog_editor.entry_product': 'Product \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Niet in de catalogus',
  'catalog_editor.move_up': '{name} omhoog',
  'catalog_editor.move_down': '{name} omlaag',
  'catalog_editor.split': '{name} opsplitsen in producten',
  'catalog_editor.remove': '{name} verwijderen',
  'catalog_editor.panel_defaults': 'Productstandaarden',
  'catalog_editor.image_base': 'Basispad voor afbeeldingen',
  'catalog_editor.quantity_controls': 'Aantalknoppen',
  'catalog_editor.quantity_max': 'Maximaal aantal',
  'catalog_editor.keep_zero': 'Items op nul houden',

  'products_editor.loading': 'Producten laden...',
  'products_editor.file_error': '{error} Herstel het bestand en open de editor opnieuw.',
  'products_editor.load_failed': 'Kan de catalogus niet laden.',
  'products_editor.category_required': 'Voer een categorienaam in.',
  'products_editor.category_unique': 'Categorienamen moeten uniek zijn.',
  'products_editor.title_required': 'Voer een titel in.',
  'products_editor.back_to_products': 'Terug naar producten',
  'products_editor.discard': 'Wijzigingen negeren',
  'products_editor.save': 'Producten opslaan',
  'products_editor.all_products': 'Alle producten',
  'products_editor.card_settings': 'Kaartinstellingen',
  'products_editor.edit_product': 'Product bewerken',
  'products_editor.title': 'Producten',
  'products_editor.title_named': 'Producten: {title}',
  'products_editor.saved_to': 'Opgeslagen in {path} in je configuratiemap.',
  'products_editor.category_name': 'Categorienaam',
  'products_editor.delete_category': 'Categorie verwijderen',
  'products_editor.delete_category_confirm_one': '"{name}" en het bijbehorende product verwijderen?',
  'products_editor.delete_category_confirm_other': '"{name}" en de {count} bijbehorende producten verwijderen?',
  'products_editor.this_category': 'deze categorie',
  'products_editor.add_product': 'Product toevoegen',
  'products_editor.no_categories': 'Nog geen categorieën.',
  'products_editor.add_category': 'Categorie toevoegen',
  'products_editor.candidates_title': 'Gekocht maar niet in de catalogus',
  'products_editor.candidates_hint': 'Items die op verschillende dagen zijn afgevinkt, maar nog geen producten zijn.',
  'products_editor.dismiss': '{name} negeren',
  'products_editor.unnamed_category': 'Naamloze categorie',
  'products_editor.add_new_product': 'Toevoegen als nieuw product',
  'products_editor.dismiss_failed': 'Kan {name} niet negeren.',
  'products_editor.untitled_product': 'Naamloos product',
  'products_editor.variant_count_one': '{count} variant',
  'products_editor.variant_count_other': '{count} varianten',
  'products_editor.edit': '{name} bewerken',
  'products_editor.delete_product': 'Product verwijderen',
  'products_editor.move_category_up': 'Categorie omhoog',
  'products_editor.move_category_down': 'Categorie omlaag',
  'products_editor.move_product_up': 'Product omhoog',
  'products_editor.move_product_down': 'Product omlaag',
  'products_editor.category': 'Categorie',
  'products_editor.saving': 'Opslaan...',
  'products_editor.fix_problems_one': 'Los {count} probleem op voordat je opslaat.',
  'products_editor.fix_problems_other': 'Los {count} problemen op voordat je opslaat.',
  'products_editor.unsaved': 'Niet-opgeslagen wijzigingen',
  'products_editor.all_saved': 'Alle wijzigingen opgeslagen',
  'products_editor.reload': 'Opnieuw laden',
  'products_editor.conflict': 'De catalogus is ergens anders gewijzigd nadat je hem opende. Laad opnieuw om de nieuwste versie te krijgen; je niet-opgeslagen wijzigingen hier gaan verloren.',
  'products_editor.save_failed': 'Kan de catalogus niet opslaan.',
  'products_editor.discard_confirm': 'Niet-opgeslagen productwijzigingen negeren?',
};

// Polish. See en.js for the key structure. Counts use _one, _few (2-4, 22-24), and _many (5-21, 25-31).
var pl = {
  'card.loading_list': 'Wczytywanie listy...',
  'card.refresh_list': 'Odśwież listę',
  'card.refresh_failed': 'Nie udało się odświeżyć listy.',
  'card.decrease_quantity': 'Zmniejsz ilość',
  'card.increase_quantity': 'Zwiększ ilość',
  'card.quantity': 'Ilość: {count}',
  'card.toggle_types': 'Pokaż lub ukryj warianty',
  'card.wait_reconnect': 'Poczekaj, aż lista zadań połączy się ponownie.',
  'card.update_failed': 'Nie udało się zaktualizować listy zadań.',

  'undo.restoring': 'Przywracanie pozycji...',
  'undo.removed_item': 'Usunięto: {name}',
  'undo.removed_items': 'Usunięte pozycje: {count}',
  'undo.label': 'Cofnij: {message}',
  'undo.failed': 'Nie udało się cofnąć usunięcia.',

  'store.disconnected': 'Brak połączenia z Home Assistantem.',
  'store.entity_not_found': 'Nie znaleziono encji: {entity}',
  'store.list_unavailable': 'Lista zadań jest niedostępna.',
  'store.live_unavailable': 'Aktualizacje na żywo są niedostępne. Ponowne łączenie...',
  'store.live_reconnecting': 'Ponowne łączenie aktualizacji na żywo...',
  'store.invalid_list': 'Home Assistant zwrócił nieprawidłową listę zadań.',
  'store.refresh_retrying': 'Nie udało się odświeżyć listy zadań. Ponawianie próby...',
  'store.wait_reconnect': 'Poczekaj, aż lista zadań połączy się ponownie.',
  'store.undo_changed': 'Lista zmieniła się od czasu tego usunięcia. Cofnięcie nie nadpisze istniejącej pozycji.',
  'store.undo_no_quantities': 'Ta lista nie obsługuje już przywracania ilości.',
  'store.undo_no_restore': 'Ta lista nie obsługuje przywracania usuniętych pozycji.',
  'store.undo_no_descriptions': 'Ta lista nie obsługuje już przywracania opisów pozycji.',
  'store.undo_no_due_dates': 'Ta lista nie obsługuje już przywracania terminów pozycji.',
  'store.undo_connection_changed': 'Połączenie z listą się zmieniło. Odśwież, zanim ponownie spróbujesz cofnąć.',
  'store.sort_connection_changed': 'Połączenie z listą zmieniło się podczas sortowania.',
  'store.update_connection_changed': 'Połączenie z listą zmieniło się podczas aktualizacji.',
  'store.request_rejected': 'Home Assistant odrzucił żądanie.',
  'store.update_failed_one': 'Nie udało się zaktualizować {count} pozycji. {detail}',
  'store.update_failed_other': 'Nie udało się zaktualizować {count} pozycji. {detail}',
  'store.update_unconfirmed': 'Aktualizacja nie została potwierdzona. Odśwież listę przed ponowną próbą.',

  'catalog.default_title': 'Zakupy',
  'catalog.region': 'Katalog zakupów',
  'catalog.shopping_list': 'Lista zakupów',
  'catalog.unavailable': 'Katalog produktów jest niedostępny.',
  'catalog.add_item_to_list': 'Dodaj pozycję do listy zakupów',
  'catalog.open_list': 'Otwórz listę zakupów',
  'catalog.hide_list': 'Ukryj listę zakupów',
  'catalog.close_list': 'Zamknij listę zakupów',
  'catalog.loading_list': 'Wczytywanie listy zakupów...',
  'catalog.open_list_failed': 'Nie udało się otworzyć listy zakupów. {detail}',
  'catalog.card_helpers_unavailable': 'Funkcje pomocnicze kart Home Assistanta są niedostępne.',
  'catalog.todo_card_not_created': 'Home Assistant nie utworzył karty listy zadań.',
  'catalog.todo_card_timeout': 'Przekroczono czas wczytywania karty listy zadań Home Assistanta.',
  'catalog.retry_list': 'Spróbuj ponownie wczytać listę zakupów',
  'catalog.refresh_list': 'Odśwież listę zakupów',
  'catalog.search_label': 'Przeszukaj katalog',
  'catalog.search_placeholder': 'Szukaj produktów',
  'catalog.clear_search': 'Wyczyść wyszukiwanie',
  'catalog.on_list': 'Na liście',
  'catalog.suggested': 'Sugerowane',
  'catalog.suggested_hint': 'Produkty, które zwykle kupujesz mniej więcej teraz',
  'catalog.categories': 'Kategorie produktów',
  'catalog.all': 'Wszystkie',
  'catalog.sort': 'Sortuj listę według układu sklepu',
  'catalog.sorting': 'Sortowanie listy...',
  'catalog.sorted': 'Lista jest ułożona według układu sklepu',
  'catalog.sort_wait_reconnect': 'Poczekaj, aż lista zakupów połączy się ponownie.',
  'catalog.sort_busy': 'Poczekaj na zakończenie bieżącej aktualizacji, a potem posortuj ponownie.',
  'catalog.sort_moved_one': 'Przeniesiono {count} pozycję zgodnie z układem sklepu.',
  'catalog.sort_moved_few': 'Przeniesiono {count} pozycje zgodnie z układem sklepu.',
  'catalog.sort_moved_many': 'Przeniesiono {count} pozycji zgodnie z układem sklepu.',
  'catalog.sort_moved_other': 'Przeniesiono {count} pozycji zgodnie z układem sklepu.',
  'catalog.sort_unchanged': 'Lista jest już ułożona według układu sklepu.',
  'catalog.sort_failed': 'Nie udało się posortować listy. {detail}',
  'catalog.add_input': 'Pozycja do dodania',
  'catalog.add_placeholder': 'Dodaj do listy zakupów',
  'catalog.add_submit': 'Dodaj pozycję',
  'catalog.add_close': 'Zamknij dodawanie pozycji',
  'catalog.add_suggestions': 'Sugestie',
  'catalog.add_suggestion': 'Dodaj: {name}',
  'catalog.add_unsupported': 'Ta lista nie obsługuje dodawania pozycji.',
  'catalog.add_wait_reconnect': 'Poczekaj, aż lista zakupów połączy się ponownie.',
  'catalog.add_pending': 'Ta pozycja jest nadal aktualizowana.',
  'catalog.adding': 'Dodawanie pozycji...',
  'catalog.update_unsupported': 'Ta lista nie obsługuje aktualizowania istniejącej pozycji.',
  'catalog.added': 'Dodano: {name}.',
  'catalog.already_on_list': 'Ta pozycja jest już na liście.',
  'catalog.add_failed': 'Nie udało się dodać pozycji.',
  'catalog.empty_categories': 'Brak produktów w wybranych kategoriach.',
  'catalog.empty': 'Katalog produktów jest pusty.',
  'catalog.empty_suggested': 'Na razie brak sugestii. Pojawią się w miarę odznaczania zakupów.',
  'catalog.empty_on_list': 'Żadne produkty z katalogu nie pasują do wybranych filtrów listy.',
  'catalog.empty_search': 'Żadne produkty nie pasują do wyszukiwania.',
  'catalog.suggestion': 'Sugerowane: zwykle kupujesz to {frequency}, {since}',
  'catalog.suggestion_daily': 'codziennie',
  'catalog.suggestion_weekly': 'co tydzień',
  'catalog.suggestion_every_one': 'codziennie',
  'catalog.suggestion_every_other': 'co {count} dni',
  'catalog.suggestion_since_one': 'ostatni zakup {count} dzień temu',
  'catalog.suggestion_since_other': 'ostatni zakup {count} dni temu',
  'catalog.missing_title': 'Jeszcze nie w katalogu',
  'catalog.missing_hint': 'Te pozycje zostały odznaczone w różnych dniach, ale nie są jeszcze produktami.',
  'catalog.missing_new_one': '{count} nowy',
  'catalog.missing_new_few': '{count} nowe',
  'catalog.missing_new_many': '{count} nowych',
  'catalog.missing_new_other': '{count} nowych',
  'catalog.missing_toggle_one': '{count} produkt spoza katalogu',
  'catalog.missing_toggle_few': '{count} produkty spoza katalogu',
  'catalog.missing_toggle_many': '{count} produktów spoza katalogu',
  'catalog.missing_toggle_other': '{count} produktów spoza katalogu',
  'catalog.missing_bought_one': 'Kupiono {count} raz, ostatnio {date}',
  'catalog.missing_bought_other': 'Kupiono {count} razy, ostatnio {date}',
  'catalog.add_to_list': 'Dodaj do listy',
  'catalog.add_to_catalog': 'Dodaj do katalogu',
  'catalog.dont_suggest': 'Nie sugeruj',
  'catalog.stop_suggesting': 'Nie sugeruj więcej: {name}',
  'catalog.stop_suggesting_confirm': 'Nie sugerować więcej: {name}? Ta pozycja nie pojawi się tu ponownie.',
  'catalog.add_as_variant': 'Dodaj do „{title}” jako {variant}',
  'catalog.added_to': 'Dodano do „{title}”.',
  'catalog.category_for': 'Kategoria dla: {name}',
  'catalog.choose_category': 'Wybierz kategorię',
  'catalog.add': 'Dodaj',
  'catalog.cancel': 'Anuluj',
  'catalog.adding_to_catalog': 'Dodawanie do katalogu...',
  'catalog.request_failed': 'Coś poszło nie tak. Spróbuj ponownie.',

  'editor.card_mode': 'Tryb karty',
  'editor.mode_single': 'Pojedyncza pozycja',
  'editor.mode_catalog': 'Katalog',
  'editor.no_todo_title': 'Nie znaleziono list zadań.',
  'editor.no_todo_text': 'Ta karta wymaga encji listy zadań.',
  'editor.learn_more': 'Dowiedz się więcej',
  'editor.panel_content': 'Zawartość',
  'editor.todo_entity': 'Encja listy zadań',
  'editor.title': 'Tytuł',
  'editor.subtitle': 'Podtytuł',
  'editor.variants': 'Warianty',
  'editor.types_sort': 'Sortowanie wariantów',
  'editor.sort_as_listed': 'Zgodnie z listą',
  'editor.sort_asc': 'Alfabetycznie (A-Z)',
  'editor.sort_desc': 'Alfabetycznie (Z-A)',
  'editor.image_url_optional': 'Adres URL obrazu (opcjonalnie)',
  'editor.image_url_placeholder': '/local/... lub https://...',
  'editor.image_base_optional': 'Ścieżka bazowa obrazów (opcjonalnie)',
  'editor.image_hint': 'Prześlij obraz powyżej lub wklej adres URL. Możesz też ustawić ścieżkę bazową, a karta wypróbuje {file} w kilku wariantach (myślnik, podkreślenie, spacja, łącznie) na podstawie tytułu.',
  'editor.list_prefix_optional': 'Prefiks na liście (opcjonalnie)',
  'editor.list_prefix_placeholder': 'np. Nabiał',
  'editor.list_prefix_helper': 'Zapisywany na liście jako \'Prefiks - Tytuł\' na potrzeby sortowania według kategorii; wygląd karty się nie zmienia.',
  'editor.panel_layout': 'Układ i wygląd',
  'editor.layout': 'Układ',
  'editor.horizontal': 'Poziomy',
  'editor.vertical': 'Pionowy',
  'editor.show_name': 'Pokaż tytuł i podtytuł',
  'editor.show_name_desc': 'Wyłącz, aby karta pokazywała tylko ikonę.',
  'editor.colorize': 'Zabarw tło, gdy pozycja jest na liście',
  'editor.colorize_desc': 'Delikatny odcień koloru stanu włączonego na całej karcie.',
  'editor.panel_icons': 'Ikony i kolory',
  'editor.off_state': 'Stan wyłączony',
  'editor.off_icon': 'Ikona stanu wyłączonego',
  'editor.off_color': 'Kolor stanu wyłączonego',
  'editor.pick_off_color': 'Wybierz kolor stanu wyłączonego',
  'editor.on_state': 'Stan włączony',
  'editor.on_icon': 'Ikona stanu włączonego',
  'editor.on_color': 'Kolor stanu włączonego',
  'editor.pick_on_color': 'Wybierz kolor stanu włączonego',
  'editor.color_hint': 'Użyj nazwy koloru HA ({names}...), aby zachować zgodność z motywem, albo wartości {hex}.',
  'editor.panel_behavior': 'Zachowanie',
  'editor.enable_quantity': 'Włącz ilość',
  'editor.enable_quantity_desc': 'Pokaż przyciski + / -, aby śledzić, ile sztuk potrzebujesz.',
  'editor.quantity_step': 'Krok ilości',
  'editor.quantity_step_helper': 'O ile zmieniają przyciski +/-',
  'editor.quantity_max': 'Maksymalna ilość',
  'editor.quantity_max_helper': 'Opcjonalny limit',
  'editor.keep_zero': 'Zachowaj pozycję przy zerze',
  'editor.keep_zero_desc': 'Zachowaj pozycję jako „Nazwa (0)” zamiast ją usuwać i zawsze pokazuj ilość w nawiasie.',
  'editor.hold_action': 'Akcja po przytrzymaniu',
  'editor.hold_remove': 'Usuń pozycję (domyślnie)',
  'editor.hold_more_info': 'Otwórz więcej informacji',
  'editor.hold_none': 'Brak',
  'editor.haptic': 'Wibracje',
  'editor.haptic_desc': 'Krótka wibracja po dotknięciu i przytrzymaniu (tylko urządzenia mobilne).',
  'editor.undo': 'Przycisk Cofnij',
  'editor.undo_desc': 'Po usunięciu pozycji na chwilę pokaż na karcie przycisk Cofnij.',
  'editor.add_variant': 'Dodaj wariant',
  'editor.variant_name': 'Nazwa wariantu',
  'editor.move_up': 'Przenieś w górę',
  'editor.move_down': 'Przenieś w dół',
  'editor.image_and_icon': 'Obraz i ikona',
  'editor.remove_variant': 'Usuń wariant',
  'editor.image_url': 'Adres URL obrazu',
  'editor.icon': 'Ikona',
  'editor.variant_name_required': 'Wpisz nazwę wariantu.',
  'editor.variant_name_unique': 'Nazwy wariantów muszą być unikalne.',

  'catalog_editor.panel_catalog': 'Katalog',
  'catalog_editor.catalog_sensor': 'Sensor katalogu',
  'catalog_editor.catalog_attribute': 'Atrybut katalogu (opcjonalnie)',
  'catalog_editor.edit_products': 'Edytuj produkty',
  'catalog_editor.starter': 'Startowy JSON',
  'catalog_editor.starter_title': 'Pobierz katalog startowy',
  'catalog_editor.setup_guide': 'Instrukcja konfiguracji',
  'catalog_editor.todo_list': 'Lista zadań',
  'catalog_editor.max_columns': 'Maksymalna liczba kolumn',
  'catalog_editor.columns': 'Kolumny',
  'catalog_editor.fixed_columns': 'Stała liczba kolumn',
  'catalog_editor.use_attribute': 'Użyj atrybutu: {name}',
  'catalog_editor.use_category_attributes': 'Użyj atrybutów kategorii',
  'catalog_editor.no_sensor': 'Nie wybrano sensora katalogu.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} kategoria',
  'catalog_editor.source_categories_few': '{count} kategorie',
  'catalog_editor.source_categories_many': '{count} kategorii',
  'catalog_editor.source_categories_other': '{count} kategorii',
  'catalog_editor.source_products_one': '{count} produkt',
  'catalog_editor.source_products_few': '{count} produkty',
  'catalog_editor.source_products_many': '{count} produktów',
  'catalog_editor.source_products_other': '{count} produktów',
  'catalog_editor.no_categories_found': 'W tym źródle nie znaleziono list kategorii.',
  'catalog_editor.panel_display': 'Wygląd',
  'catalog_editor.all_categories': 'Wszystkie kategorie',
  'catalog_editor.categories': 'Kategorie',
  'catalog_editor.product_order': 'Kolejność produktów',
  'catalog_editor.order_catalog': 'Jak w katalogu',
  'catalog_editor.order_name': 'Według nazwy',
  'catalog_editor.show_category_tabs': 'Karty kategorii',
  'catalog_editor.show_search': 'Wyszukiwanie',
  'catalog_editor.show_item_count': 'Liczba pozycji',
  'catalog_editor.show_list_button': 'Przycisk listy zakupów',
  'catalog_editor.show_add_button': 'Przycisk dodawania pozycji',
  'catalog_editor.show_suggested': 'Filtr Sugerowane',
  'catalog_editor.missing_products': 'Produkty spoza katalogu',
  'catalog_editor.missing_bottom': 'Na dole widoku Wszystkie',
  'catalog_editor.missing_suggested': 'Z filtrem Sugerowane',
  'catalog_editor.missing_button': 'Przycisk na pasku narzędzi',
  'catalog_editor.missing_hidden': 'Ukryte',
  'catalog_editor.panel_store_order': 'Układ sklepu',
  'catalog_editor.store_sort': 'Sortuj listę według',
  'catalog_editor.sort_categories': 'Kategorie',
  'catalog_editor.sort_items': 'Pozycje',
  'catalog_editor.show_sort_button': 'Przycisk sortowania',
  'catalog_editor.auto_sort': 'Sortuj automatycznie po dodaniu pozycji',
  'catalog_editor.walk_order': 'Trasa po sklepie',
  'catalog_editor.use_catalog_order': 'Użyj kolejności z katalogu',
  'catalog_editor.use_learned_order': 'Użyj wyuczonej kolejności',
  'catalog_editor.trips_one': '{count} wizyta w sklepie',
  'catalog_editor.trips_few': '{count} wizyty w sklepie',
  'catalog_editor.trips_many': '{count} wizyt w sklepie',
  'catalog_editor.trips_other': '{count} wizyt w sklepie',
  'catalog_editor.learned_applied': 'Używana jest kolejność wyuczona na podstawie ostatnich zakupów ({trips}).',
  'catalog_editor.learned_offer': 'Wyuczono na podstawie kolejności odznaczania pozycji podczas ostatnich zakupów ({trips}): {order}.',
  'catalog_editor.order_hint_items': 'Pozycje są ułożone w tej kolejności. Produkty w kategorii zachowują kolejność z katalogu, chyba że podzielisz kategorię.',
  'catalog_editor.order_hint_categories': 'Pozycje są grupowane w tej kolejności i zachowują obecną kolejność w każdej kategorii. Podziel kategorię, aby umieścić jej produkty osobno.',
  'catalog_editor.order_picker': 'Kategoria lub produkt do dodania',
  'catalog_editor.order_picker_placeholder': 'Wybierz kategorię lub produkt',
  'catalog_editor.entry_category_one': 'Kategoria \u00b7 {count} produkt',
  'catalog_editor.entry_category_few': 'Kategoria \u00b7 {count} produkty',
  'catalog_editor.entry_category_many': 'Kategoria \u00b7 {count} produktów',
  'catalog_editor.entry_category_other': 'Kategoria \u00b7 {count} produktów',
  'catalog_editor.entry_product': 'Produkt \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Spoza katalogu',
  'catalog_editor.move_up': 'Przenieś w górę: {name}',
  'catalog_editor.move_down': 'Przenieś w dół: {name}',
  'catalog_editor.split': 'Podziel na produkty: {name}',
  'catalog_editor.remove': 'Usuń: {name}',
  'catalog_editor.panel_defaults': 'Domyślne ustawienia produktów',
  'catalog_editor.image_base': 'Ścieżka bazowa obrazów',
  'catalog_editor.quantity_controls': 'Przyciski ilości',
  'catalog_editor.quantity_max': 'Maksymalna ilość',
  'catalog_editor.keep_zero': 'Zachowaj pozycje przy zerze',

  'products_editor.loading': 'Wczytywanie produktów...',
  'products_editor.file_error': '{error} Popraw plik, a następnie ponownie otwórz edytor.',
  'products_editor.load_failed': 'Nie udało się wczytać katalogu.',
  'products_editor.category_required': 'Wpisz nazwę kategorii.',
  'products_editor.category_unique': 'Nazwy kategorii muszą być unikalne.',
  'products_editor.title_required': 'Wpisz tytuł.',
  'products_editor.back_to_products': 'Wróć do produktów',
  'products_editor.discard': 'Odrzuć zmiany',
  'products_editor.save': 'Zapisz produkty',
  'products_editor.all_products': 'Wszystkie produkty',
  'products_editor.card_settings': 'Ustawienia karty',
  'products_editor.edit_product': 'Edytuj produkt',
  'products_editor.title': 'Produkty',
  'products_editor.title_named': 'Produkty: {title}',
  'products_editor.saved_to': 'Zapisywane w {path} w folderze konfiguracji.',
  'products_editor.category_name': 'Nazwa kategorii',
  'products_editor.delete_category': 'Usuń kategorię',
  'products_editor.delete_category_confirm_one': 'Usunąć „{name}” i {count} produkt z tej kategorii?',
  'products_editor.delete_category_confirm_few': 'Usunąć „{name}” i {count} produkty z tej kategorii?',
  'products_editor.delete_category_confirm_many': 'Usunąć „{name}” i {count} produktów z tej kategorii?',
  'products_editor.delete_category_confirm_other': 'Usunąć „{name}” i {count} produktów z tej kategorii?',
  'products_editor.this_category': 'ta kategoria',
  'products_editor.add_product': 'Dodaj produkt',
  'products_editor.no_categories': 'Nie ma jeszcze kategorii.',
  'products_editor.add_category': 'Dodaj kategorię',
  'products_editor.candidates_title': 'Kupione, ale spoza katalogu',
  'products_editor.candidates_hint': 'Pozycje odznaczone w różnych dniach, które nie są jeszcze produktami.',
  'products_editor.dismiss': 'Odrzuć: {name}',
  'products_editor.unnamed_category': 'Kategoria bez nazwy',
  'products_editor.add_new_product': 'Dodaj jako nowy produkt',
  'products_editor.dismiss_failed': 'Nie udało się odrzucić: {name}.',
  'products_editor.untitled_product': 'Produkt bez tytułu',
  'products_editor.variant_count_one': '{count} wariant',
  'products_editor.variant_count_few': '{count} warianty',
  'products_editor.variant_count_many': '{count} wariantów',
  'products_editor.variant_count_other': '{count} wariantów',
  'products_editor.edit': 'Edytuj: {name}',
  'products_editor.delete_product': 'Usuń produkt',
  'products_editor.move_category_up': 'Przenieś kategorię w górę',
  'products_editor.move_category_down': 'Przenieś kategorię w dół',
  'products_editor.move_product_up': 'Przenieś produkt w górę',
  'products_editor.move_product_down': 'Przenieś produkt w dół',
  'products_editor.category': 'Kategoria',
  'products_editor.saving': 'Zapisywanie...',
  'products_editor.fix_problems_one': 'Przed zapisaniem popraw {count} problem.',
  'products_editor.fix_problems_few': 'Przed zapisaniem popraw {count} problemy.',
  'products_editor.fix_problems_many': 'Przed zapisaniem popraw {count} problemów.',
  'products_editor.fix_problems_other': 'Przed zapisaniem popraw {count} problemów.',
  'products_editor.unsaved': 'Niezapisane zmiany',
  'products_editor.all_saved': 'Wszystkie zmiany zapisane',
  'products_editor.reload': 'Wczytaj ponownie',
  'products_editor.conflict': 'Katalog został zmieniony w innym miejscu po jego otwarciu. Wczytaj ponownie, aby pobrać najnowszą wersję; niezapisane tutaj zmiany zostaną utracone.',
  'products_editor.save_failed': 'Nie udało się zapisać katalogu.',
  'products_editor.discard_confirm': 'Odrzucić niezapisane zmiany produktów?',
};

// Portuguese (Portugal). See en.js for the key structure and pt-BR.js for Brazil.
var pt = {
  'card.loading_list': 'A carregar a lista...',
  'card.refresh_list': 'Atualizar lista',
  'card.refresh_failed': 'Não foi possível atualizar a lista.',
  'card.decrease_quantity': 'Diminuir quantidade',
  'card.increase_quantity': 'Aumentar quantidade',
  'card.quantity': 'Quantidade: {count}',
  'card.toggle_types': 'Mostrar ou ocultar variantes',
  'card.wait_reconnect': 'Aguarde que a lista de tarefas volte a ligar-se.',
  'card.update_failed': 'Não foi possível atualizar a lista de tarefas.',

  'undo.restoring': 'A restaurar artigos...',
  'undo.removed_item': 'Removido: {name}',
  'undo.removed_items': '{count} artigos removidos',
  'undo.label': 'Anular: {message}',
  'undo.failed': 'Não foi possível anular a remoção.',

  'store.disconnected': 'Sem ligação ao Home Assistant.',
  'store.entity_not_found': 'Entidade não encontrada: {entity}',
  'store.list_unavailable': 'A lista de tarefas não está disponível.',
  'store.live_unavailable': 'As atualizações em tempo real não estão disponíveis. A restabelecer a ligação...',
  'store.live_reconnecting': 'A restabelecer as atualizações em tempo real...',
  'store.invalid_list': 'O Home Assistant devolveu uma lista de tarefas inválida.',
  'store.refresh_retrying': 'Não foi possível atualizar a lista de tarefas. A tentar novamente...',
  'store.wait_reconnect': 'Aguarde que a lista de tarefas volte a ligar-se.',
  'store.undo_changed': 'A lista mudou desde esta remoção. Anular não substitui um artigo existente.',
  'store.undo_no_quantities': 'Esta lista já não permite restaurar quantidades.',
  'store.undo_no_restore': 'Esta lista não permite restaurar artigos removidos.',
  'store.undo_no_descriptions': 'Esta lista já não permite restaurar as descrições dos artigos.',
  'store.undo_no_due_dates': 'Esta lista já não permite restaurar as datas de vencimento dos artigos.',
  'store.undo_connection_changed': 'A ligação à lista mudou. Atualize antes de tentar anular novamente.',
  'store.sort_connection_changed': 'A ligação à lista mudou durante a ordenação.',
  'store.update_connection_changed': 'A ligação à lista mudou durante a atualização.',
  'store.request_rejected': 'O Home Assistant rejeitou o pedido.',
  'store.update_failed_one': 'Não foi possível atualizar {count} artigo. {detail}',
  'store.update_failed_other': 'Não foi possível atualizar {count} artigos. {detail}',
  'store.update_unconfirmed': 'A atualização não foi confirmada. Atualize a lista antes de tentar novamente.',

  'catalog.default_title': 'Compras',
  'catalog.region': 'Catálogo de compras',
  'catalog.shopping_list': 'Lista de compras',
  'catalog.unavailable': 'O catálogo de produtos não está disponível.',
  'catalog.add_item_to_list': 'Adicionar artigo à lista de compras',
  'catalog.open_list': 'Abrir lista de compras',
  'catalog.hide_list': 'Ocultar lista de compras',
  'catalog.close_list': 'Fechar lista de compras',
  'catalog.loading_list': 'A carregar a lista de compras...',
  'catalog.open_list_failed': 'Não foi possível abrir a lista de compras. {detail}',
  'catalog.card_helpers_unavailable': 'Os auxiliares de cartões do Home Assistant não estão disponíveis.',
  'catalog.todo_card_not_created': 'O Home Assistant não criou o cartão da lista de tarefas.',
  'catalog.todo_card_timeout': 'O cartão da lista de tarefas do Home Assistant demorou demasiado tempo a carregar.',
  'catalog.retry_list': 'Tentar carregar novamente a lista de compras',
  'catalog.refresh_list': 'Atualizar lista de compras',
  'catalog.search_label': 'Pesquisar no catálogo',
  'catalog.search_placeholder': 'Pesquisar produtos',
  'catalog.clear_search': 'Limpar pesquisa',
  'catalog.on_list': 'Na lista',
  'catalog.suggested': 'Sugeridos',
  'catalog.suggested_hint': 'Produtos que costuma comprar por esta altura',
  'catalog.categories': 'Categorias de produtos',
  'catalog.all': 'Todos',
  'catalog.sort': 'Ordenar a lista pela ordem da loja',
  'catalog.sorting': 'A ordenar a lista...',
  'catalog.sorted': 'A lista está na ordem da loja',
  'catalog.sort_wait_reconnect': 'Aguarde que a lista de compras volte a ligar-se.',
  'catalog.sort_busy': 'Aguarde que a atualização em curso termine e ordene novamente.',
  'catalog.sort_moved_one': '{count} artigo colocado na ordem da loja.',
  'catalog.sort_moved_other': '{count} artigos colocados na ordem da loja.',
  'catalog.sort_unchanged': 'A lista já está na ordem da loja.',
  'catalog.sort_failed': 'Não foi possível ordenar a lista. {detail}',
  'catalog.add_input': 'Artigo a adicionar',
  'catalog.add_placeholder': 'Adicionar à lista de compras',
  'catalog.add_submit': 'Adicionar artigo',
  'catalog.add_close': 'Fechar Adicionar artigo',
  'catalog.add_suggestions': 'Sugestões',
  'catalog.add_suggestion': 'Adicionar {name}',
  'catalog.add_unsupported': 'Esta lista não permite adicionar artigos.',
  'catalog.add_wait_reconnect': 'Aguarde que a lista de compras volte a ligar-se.',
  'catalog.add_pending': 'Este artigo ainda está a ser atualizado.',
  'catalog.adding': 'A adicionar artigo...',
  'catalog.update_unsupported': 'Esta lista não permite atualizar um artigo existente.',
  'catalog.added': 'Adicionado: {name}.',
  'catalog.already_on_list': 'Este artigo já está na lista.',
  'catalog.add_failed': 'Não foi possível adicionar o artigo.',
  'catalog.empty_categories': 'Não há produtos nas categorias selecionadas.',
  'catalog.empty': 'O catálogo de produtos está vazio.',
  'catalog.empty_suggested': 'De momento, não há sugestões. Aparecem à medida que assinala as compras.',
  'catalog.empty_on_list': 'Nenhum produto do catálogo corresponde aos filtros selecionados.',
  'catalog.empty_search': 'Nenhum produto corresponde à pesquisa.',
  'catalog.suggestion': 'Sugerido: costuma comprar isto {frequency}, {since}',
  'catalog.suggestion_daily': 'todos os dias',
  'catalog.suggestion_weekly': 'todas as semanas',
  'catalog.suggestion_every_one': 'todos os dias',
  'catalog.suggestion_every_other': 'a cada {count} dias',
  'catalog.suggestion_since_one': 'última compra há {count} dia',
  'catalog.suggestion_since_other': 'última compra há {count} dias',
  'catalog.missing_title': 'Ainda não está no catálogo',
  'catalog.missing_hint': 'Assinalou estes artigos em dias diferentes, mas ainda não são produtos.',
  'catalog.missing_new_one': '{count} novo',
  'catalog.missing_new_other': '{count} novos',
  'catalog.missing_toggle_one': '{count} produto fora do catálogo',
  'catalog.missing_toggle_other': '{count} produtos fora do catálogo',
  'catalog.missing_bought_one': 'Comprado {count} vez, a última em {date}',
  'catalog.missing_bought_other': 'Comprado {count} vezes, a última em {date}',
  'catalog.add_to_list': 'Adicionar à lista',
  'catalog.add_to_catalog': 'Adicionar ao catálogo',
  'catalog.dont_suggest': 'Não sugerir',
  'catalog.stop_suggesting': 'Deixar de sugerir {name}',
  'catalog.stop_suggesting_confirm': 'Deixar de sugerir {name}? Não voltará a aparecer aqui.',
  'catalog.add_as_variant': 'Adicionar a {title} como {variant}',
  'catalog.added_to': 'Adicionado a {title}.',
  'catalog.category_for': 'Categoria para {name}',
  'catalog.choose_category': 'Escolha uma categoria',
  'catalog.add': 'Adicionar',
  'catalog.cancel': 'Cancelar',
  'catalog.adding_to_catalog': 'A adicionar ao catálogo...',
  'catalog.request_failed': 'Algo correu mal. Tente novamente.',

  'editor.card_mode': 'Modo do cartão',
  'editor.mode_single': 'Artigo individual',
  'editor.mode_catalog': 'Catálogo',
  'editor.no_todo_title': 'Nenhuma lista de tarefas encontrada.',
  'editor.no_todo_text': 'Precisa de uma entidade de lista de tarefas para este cartão funcionar.',
  'editor.learn_more': 'Saber mais',
  'editor.panel_content': 'Conteúdo',
  'editor.todo_entity': 'Entidade da lista de tarefas',
  'editor.title': 'Título',
  'editor.subtitle': 'Subtítulo',
  'editor.variants': 'Variantes',
  'editor.types_sort': 'Ordenar variantes',
  'editor.sort_as_listed': 'Pela ordem indicada',
  'editor.sort_asc': 'Alfabética (A-Z)',
  'editor.sort_desc': 'Alfabética (Z-A)',
  'editor.image_url_optional': 'URL da imagem (opcional)',
  'editor.image_url_placeholder': '/local/... ou https://...',
  'editor.image_base_optional': 'Caminho base das imagens (opcional)',
  'editor.image_hint': 'Carregue uma imagem acima ou cole um URL. Também pode definir um caminho base e o cartão tenta {file} em várias formas (hífen, sublinhado, espaço, junto) a partir do título.',
  'editor.list_prefix_optional': 'Prefixo na lista (opcional)',
  'editor.list_prefix_placeholder': 'ex.: Laticínios',
  'editor.list_prefix_helper': 'Guardado na lista como \'Prefixo - Título\' para ordenar por categoria; a apresentação não muda.',
  'editor.panel_layout': 'Disposição e apresentação',
  'editor.layout': 'Disposição',
  'editor.horizontal': 'Horizontal',
  'editor.vertical': 'Vertical',
  'editor.show_name': 'Mostrar título e subtítulo',
  'editor.show_name_desc': 'Desative para um cartão só com o ícone.',
  'editor.colorize': 'Colorir o fundo quando está na lista',
  'editor.colorize_desc': 'Um tom suave da cor ativa em todo o cartão.',
  'editor.panel_icons': 'Ícones e cores',
  'editor.off_state': 'Estado inativo',
  'editor.off_icon': 'Ícone inativo',
  'editor.off_color': 'Cor inativa',
  'editor.pick_off_color': 'Escolher a cor inativa',
  'editor.on_state': 'Estado ativo',
  'editor.on_icon': 'Ícone ativo',
  'editor.on_color': 'Cor ativa',
  'editor.pick_on_color': 'Escolher a cor ativa',
  'editor.color_hint': 'Use o nome de uma cor do HA ({names}...) para seguir o tema, ou um valor {hex}.',
  'editor.panel_behavior': 'Comportamento',
  'editor.enable_quantity': 'Ativar quantidade',
  'editor.enable_quantity_desc': 'Mostra os botões + / - para registar quantos artigos precisa.',
  'editor.quantity_step': 'Incremento da quantidade',
  'editor.quantity_step_helper': 'Quanto altera cada +/-',
  'editor.quantity_max': 'Quantidade máxima',
  'editor.quantity_max_helper': 'Limite opcional',
  'editor.keep_zero': 'Manter o artigo a zero',
  'editor.keep_zero_desc': 'Mantém o artigo como "Nome (0)" em vez de o eliminar e mostra sempre a quantidade entre parênteses.',
  'editor.hold_action': 'Ação ao manter premido',
  'editor.hold_remove': 'Remover artigo (predefinição)',
  'editor.hold_more_info': 'Abrir mais informações',
  'editor.hold_none': 'Nenhuma',
  'editor.haptic': 'Resposta tátil',
  'editor.haptic_desc': 'Vibração curta ao tocar e ao manter premido (só em dispositivos móveis).',
  'editor.undo': 'Botão Anular',
  'editor.undo_desc': 'Mostra por instantes um botão Anular no cartão depois de remover um artigo.',
  'editor.add_variant': 'Adicionar variante',
  'editor.variant_name': 'Nome da variante',
  'editor.move_up': 'Mover para cima',
  'editor.move_down': 'Mover para baixo',
  'editor.image_and_icon': 'Imagem e ícone',
  'editor.remove_variant': 'Remover variante',
  'editor.image_url': 'URL da imagem',
  'editor.icon': 'Ícone',
  'editor.variant_name_required': 'Introduza um nome para a variante.',
  'editor.variant_name_unique': 'Os nomes das variantes têm de ser únicos.',

  'catalog_editor.panel_catalog': 'Catálogo',
  'catalog_editor.catalog_sensor': 'Sensor do catálogo',
  'catalog_editor.catalog_attribute': 'Atributo do catálogo (opcional)',
  'catalog_editor.edit_products': 'Editar produtos',
  'catalog_editor.starter': 'JSON inicial',
  'catalog_editor.starter_title': 'Transferir catálogo inicial',
  'catalog_editor.setup_guide': 'Guia de configuração',
  'catalog_editor.todo_list': 'Lista de tarefas',
  'catalog_editor.max_columns': 'Máximo de colunas',
  'catalog_editor.columns': 'Colunas',
  'catalog_editor.fixed_columns': 'Colunas fixas',
  'catalog_editor.use_attribute': 'Usar atributo: {name}',
  'catalog_editor.use_category_attributes': 'Usar atributos das categorias',
  'catalog_editor.no_sensor': 'Nenhum sensor de catálogo selecionado.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} categoria',
  'catalog_editor.source_categories_other': '{count} categorias',
  'catalog_editor.source_products_one': '{count} produto',
  'catalog_editor.source_products_other': '{count} produtos',
  'catalog_editor.no_categories_found': 'Não foram encontradas listas de categorias nesta fonte.',
  'catalog_editor.panel_display': 'Apresentação',
  'catalog_editor.all_categories': 'Todas as categorias',
  'catalog_editor.categories': 'Categorias',
  'catalog_editor.product_order': 'Ordem dos produtos',
  'catalog_editor.order_catalog': 'Como no catálogo',
  'catalog_editor.order_name': 'Por nome',
  'catalog_editor.show_category_tabs': 'Separadores de categorias',
  'catalog_editor.show_search': 'Pesquisa',
  'catalog_editor.show_item_count': 'Número de artigos',
  'catalog_editor.show_list_button': 'Botão da lista de compras',
  'catalog_editor.show_add_button': 'Botão Adicionar artigo',
  'catalog_editor.show_suggested': 'Filtro Sugeridos',
  'catalog_editor.missing_products': 'Produtos fora do catálogo',
  'catalog_editor.missing_bottom': 'No fundo de Todos',
  'catalog_editor.missing_suggested': 'Com o filtro Sugeridos',
  'catalog_editor.missing_button': 'Botão na barra de ferramentas',
  'catalog_editor.missing_hidden': 'Ocultos',
  'catalog_editor.panel_store_order': 'Ordem da loja',
  'catalog_editor.store_sort': 'Ordenar a lista por',
  'catalog_editor.sort_categories': 'Categorias',
  'catalog_editor.sort_items': 'Artigos',
  'catalog_editor.show_sort_button': 'Botão de ordenar',
  'catalog_editor.auto_sort': 'Ordenar automaticamente ao adicionar artigos',
  'catalog_editor.walk_order': 'Percurso na loja',
  'catalog_editor.use_catalog_order': 'Usar a ordem do catálogo',
  'catalog_editor.use_learned_order': 'Usar a ordem aprendida',
  'catalog_editor.trips_one': '{count} ida às compras',
  'catalog_editor.trips_other': '{count} idas às compras',
  'catalog_editor.learned_applied': 'A usar a ordem aprendida com as compras mais recentes ({trips}).',
  'catalog_editor.learned_offer': 'Aprendida com a ordem em que assinalou os artigos nas compras mais recentes ({trips}): {order}.',
  'catalog_editor.order_hint_items': 'Os artigos seguem esta ordem. Os produtos de uma categoria seguem a ordem do catálogo, a menos que divida a categoria.',
  'catalog_editor.order_hint_categories': 'Os artigos são agrupados por esta ordem e mantêm a ordem atual dentro de cada categoria. Divida uma categoria para colocar os seus produtos separadamente.',
  'catalog_editor.order_picker': 'Categoria ou produto a adicionar',
  'catalog_editor.order_picker_placeholder': 'Escolha uma categoria ou um produto',
  'catalog_editor.entry_category_one': 'Categoria \u00b7 {count} produto',
  'catalog_editor.entry_category_other': 'Categoria \u00b7 {count} produtos',
  'catalog_editor.entry_product': 'Produto \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Fora do catálogo',
  'catalog_editor.move_up': 'Mover {name} para cima',
  'catalog_editor.move_down': 'Mover {name} para baixo',
  'catalog_editor.split': 'Dividir {name} em produtos',
  'catalog_editor.remove': 'Remover {name}',
  'catalog_editor.panel_defaults': 'Predefinições dos produtos',
  'catalog_editor.image_base': 'Caminho base das imagens',
  'catalog_editor.quantity_controls': 'Controlos de quantidade',
  'catalog_editor.quantity_max': 'Quantidade máxima',
  'catalog_editor.keep_zero': 'Manter artigos a zero',

  'products_editor.loading': 'A carregar produtos...',
  'products_editor.file_error': '{error} Corrija o ficheiro e abra novamente o editor.',
  'products_editor.load_failed': 'Não foi possível carregar o catálogo.',
  'products_editor.category_required': 'Introduza um nome para a categoria.',
  'products_editor.category_unique': 'Os nomes das categorias têm de ser únicos.',
  'products_editor.title_required': 'Introduza um título.',
  'products_editor.back_to_products': 'Voltar aos produtos',
  'products_editor.discard': 'Rejeitar alterações',
  'products_editor.save': 'Guardar produtos',
  'products_editor.all_products': 'Todos os produtos',
  'products_editor.card_settings': 'Definições do cartão',
  'products_editor.edit_product': 'Editar produto',
  'products_editor.title': 'Produtos',
  'products_editor.title_named': 'Produtos: {title}',
  'products_editor.saved_to': 'Guardado em {path} na sua pasta de configuração.',
  'products_editor.category_name': 'Nome da categoria',
  'products_editor.delete_category': 'Eliminar categoria',
  'products_editor.delete_category_confirm_one': 'Eliminar "{name}" e o seu {count} produto?',
  'products_editor.delete_category_confirm_other': 'Eliminar "{name}" e os seus {count} produtos?',
  'products_editor.this_category': 'esta categoria',
  'products_editor.add_product': 'Adicionar produto',
  'products_editor.no_categories': 'Ainda não há categorias.',
  'products_editor.add_category': 'Adicionar categoria',
  'products_editor.candidates_title': 'Comprados, mas fora do catálogo',
  'products_editor.candidates_hint': 'Artigos assinalados em dias diferentes que ainda não são produtos.',
  'products_editor.dismiss': 'Ignorar {name}',
  'products_editor.unnamed_category': 'Categoria sem nome',
  'products_editor.add_new_product': 'Adicionar como novo produto',
  'products_editor.dismiss_failed': 'Não foi possível ignorar {name}.',
  'products_editor.untitled_product': 'Produto sem título',
  'products_editor.variant_count_one': '{count} variante',
  'products_editor.variant_count_other': '{count} variantes',
  'products_editor.edit': 'Editar {name}',
  'products_editor.delete_product': 'Eliminar produto',
  'products_editor.move_category_up': 'Mover categoria para cima',
  'products_editor.move_category_down': 'Mover categoria para baixo',
  'products_editor.move_product_up': 'Mover produto para cima',
  'products_editor.move_product_down': 'Mover produto para baixo',
  'products_editor.category': 'Categoria',
  'products_editor.saving': 'A guardar...',
  'products_editor.fix_problems_one': 'Corrija {count} problema antes de guardar.',
  'products_editor.fix_problems_other': 'Corrija {count} problemas antes de guardar.',
  'products_editor.unsaved': 'Alterações por guardar',
  'products_editor.all_saved': 'Todas as alterações guardadas',
  'products_editor.reload': 'Recarregar',
  'products_editor.conflict': 'O catálogo foi alterado noutro local depois de o ter aberto. Recarregue para obter a versão mais recente; as alterações por guardar aqui serão perdidas.',
  'products_editor.save_failed': 'Não foi possível guardar o catálogo.',
  'products_editor.discard_confirm': 'Rejeitar as alterações aos produtos por guardar?',
};

// Portuguese (Brazil). See en.js for the key structure.
var ptBR = {
  'card.loading_list': 'Carregando a lista...',
  'card.refresh_list': 'Atualizar lista',
  'card.refresh_failed': 'Não foi possível atualizar a lista.',
  'card.decrease_quantity': 'Diminuir quantidade',
  'card.increase_quantity': 'Aumentar quantidade',
  'card.quantity': 'Quantidade: {count}',
  'card.toggle_types': 'Mostrar ou ocultar variantes',
  'card.wait_reconnect': 'Aguarde a lista de tarefas se reconectar.',
  'card.update_failed': 'Não foi possível atualizar a lista de tarefas.',

  'undo.restoring': 'Restaurando itens...',
  'undo.removed_item': 'Removido: {name}',
  'undo.removed_items': '{count} itens removidos',
  'undo.label': 'Desfazer: {message}',
  'undo.failed': 'Não foi possível desfazer a remoção.',

  'store.disconnected': 'Desconectado do Home Assistant.',
  'store.entity_not_found': 'Entidade não encontrada: {entity}',
  'store.list_unavailable': 'A lista de tarefas não está disponível.',
  'store.live_unavailable': 'As atualizações em tempo real não estão disponíveis. Reconectando...',
  'store.live_reconnecting': 'Reconectando as atualizações em tempo real...',
  'store.invalid_list': 'O Home Assistant retornou uma lista de tarefas inválida.',
  'store.refresh_retrying': 'Não foi possível atualizar a lista de tarefas. Tentando novamente...',
  'store.wait_reconnect': 'Aguarde a lista de tarefas se reconectar.',
  'store.undo_changed': 'A lista mudou desde esta remoção. Desfazer não substitui um item existente.',
  'store.undo_no_quantities': 'Esta lista não permite mais restaurar quantidades.',
  'store.undo_no_restore': 'Esta lista não permite restaurar itens removidos.',
  'store.undo_no_descriptions': 'Esta lista não permite mais restaurar as descrições dos itens.',
  'store.undo_no_due_dates': 'Esta lista não permite mais restaurar as datas de vencimento dos itens.',
  'store.undo_connection_changed': 'A conexão com a lista mudou. Atualize antes de tentar desfazer novamente.',
  'store.sort_connection_changed': 'A conexão com a lista mudou durante a ordenação.',
  'store.update_connection_changed': 'A conexão com a lista mudou durante a atualização.',
  'store.request_rejected': 'O Home Assistant rejeitou a solicitação.',
  'store.update_failed_one': 'Não foi possível atualizar {count} item. {detail}',
  'store.update_failed_other': 'Não foi possível atualizar {count} itens. {detail}',
  'store.update_unconfirmed': 'A atualização não foi confirmada. Atualize a lista antes de tentar novamente.',

  'catalog.default_title': 'Compras',
  'catalog.region': 'Catálogo de compras',
  'catalog.shopping_list': 'Lista de compras',
  'catalog.unavailable': 'O catálogo de produtos não está disponível.',
  'catalog.add_item_to_list': 'Adicionar item à lista de compras',
  'catalog.open_list': 'Abrir lista de compras',
  'catalog.hide_list': 'Ocultar lista de compras',
  'catalog.close_list': 'Fechar lista de compras',
  'catalog.loading_list': 'Carregando a lista de compras...',
  'catalog.open_list_failed': 'Não foi possível abrir a lista de compras. {detail}',
  'catalog.card_helpers_unavailable': 'Os auxiliares de cartões do Home Assistant não estão disponíveis.',
  'catalog.todo_card_not_created': 'O Home Assistant não criou o cartão da lista de tarefas.',
  'catalog.todo_card_timeout': 'O cartão da lista de tarefas do Home Assistant demorou demais para carregar.',
  'catalog.retry_list': 'Tentar carregar a lista de compras novamente',
  'catalog.refresh_list': 'Atualizar lista de compras',
  'catalog.search_label': 'Pesquisar no catálogo',
  'catalog.search_placeholder': 'Pesquisar produtos',
  'catalog.clear_search': 'Limpar pesquisa',
  'catalog.on_list': 'Na lista',
  'catalog.suggested': 'Sugeridos',
  'catalog.suggested_hint': 'Produtos que você normalmente compra por volta desta data',
  'catalog.categories': 'Categorias de produtos',
  'catalog.all': 'Todos',
  'catalog.sort': 'Ordenar a lista pela ordem da loja',
  'catalog.sorting': 'Ordenando a lista...',
  'catalog.sorted': 'A lista está na ordem da loja',
  'catalog.sort_wait_reconnect': 'Aguarde a lista de compras se reconectar.',
  'catalog.sort_busy': 'Aguarde a atualização atual terminar e ordene novamente.',
  'catalog.sort_moved_one': '{count} item colocado na ordem da loja.',
  'catalog.sort_moved_other': '{count} itens colocados na ordem da loja.',
  'catalog.sort_unchanged': 'A lista já está na ordem da loja.',
  'catalog.sort_failed': 'Não foi possível ordenar a lista. {detail}',
  'catalog.add_input': 'Item a adicionar',
  'catalog.add_placeholder': 'Adicionar à lista de compras',
  'catalog.add_submit': 'Adicionar item',
  'catalog.add_close': 'Fechar Adicionar item',
  'catalog.add_suggestions': 'Sugestões',
  'catalog.add_suggestion': 'Adicionar {name}',
  'catalog.add_unsupported': 'Esta lista não permite adicionar itens.',
  'catalog.add_wait_reconnect': 'Aguarde a lista de compras se reconectar.',
  'catalog.add_pending': 'Este item ainda está sendo atualizado.',
  'catalog.adding': 'Adicionando item...',
  'catalog.update_unsupported': 'Esta lista não permite atualizar um item existente.',
  'catalog.added': 'Adicionado: {name}.',
  'catalog.already_on_list': 'Este item já está na lista.',
  'catalog.add_failed': 'Não foi possível adicionar o item.',
  'catalog.empty_categories': 'Nenhum produto nas categorias selecionadas.',
  'catalog.empty': 'O catálogo de produtos está vazio.',
  'catalog.empty_suggested': 'Nenhuma sugestão no momento. Elas aparecem conforme você marca as compras.',
  'catalog.empty_on_list': 'Nenhum produto do catálogo corresponde aos filtros selecionados.',
  'catalog.empty_search': 'Nenhum produto corresponde à sua pesquisa.',
  'catalog.suggestion': 'Sugerido: você costuma comprar isto {frequency}, {since}',
  'catalog.suggestion_daily': 'todos os dias',
  'catalog.suggestion_weekly': 'toda semana',
  'catalog.suggestion_every_one': 'todos os dias',
  'catalog.suggestion_every_other': 'a cada {count} dias',
  'catalog.suggestion_since_one': 'última compra há {count} dia',
  'catalog.suggestion_since_other': 'última compra há {count} dias',
  'catalog.missing_title': 'Ainda não está no catálogo',
  'catalog.missing_hint': 'Você marcou estes itens em dias diferentes, mas eles ainda não são produtos.',
  'catalog.missing_new_one': '{count} novo',
  'catalog.missing_new_other': '{count} novos',
  'catalog.missing_toggle_one': '{count} produto fora do catálogo',
  'catalog.missing_toggle_other': '{count} produtos fora do catálogo',
  'catalog.missing_bought_one': 'Comprado {count} vez, a última em {date}',
  'catalog.missing_bought_other': 'Comprado {count} vezes, a última em {date}',
  'catalog.add_to_list': 'Adicionar à lista',
  'catalog.add_to_catalog': 'Adicionar ao catálogo',
  'catalog.dont_suggest': 'Não sugerir',
  'catalog.stop_suggesting': 'Parar de sugerir {name}',
  'catalog.stop_suggesting_confirm': 'Parar de sugerir {name}? Não aparecerá mais aqui.',
  'catalog.add_as_variant': 'Adicionar a {title} como {variant}',
  'catalog.added_to': 'Adicionado a {title}.',
  'catalog.category_for': 'Categoria para {name}',
  'catalog.choose_category': 'Escolha uma categoria',
  'catalog.add': 'Adicionar',
  'catalog.cancel': 'Cancelar',
  'catalog.adding_to_catalog': 'Adicionando ao catálogo...',
  'catalog.request_failed': 'Algo deu errado. Tente novamente.',

  'editor.card_mode': 'Modo do cartão',
  'editor.mode_single': 'Item individual',
  'editor.mode_catalog': 'Catálogo',
  'editor.no_todo_title': 'Nenhuma lista de tarefas encontrada.',
  'editor.no_todo_text': 'Você precisa de uma entidade de lista de tarefas para este cartão funcionar.',
  'editor.learn_more': 'Saiba mais',
  'editor.panel_content': 'Conteúdo',
  'editor.todo_entity': 'Entidade da lista de tarefas',
  'editor.title': 'Título',
  'editor.subtitle': 'Subtítulo',
  'editor.variants': 'Variantes',
  'editor.types_sort': 'Ordenar variantes',
  'editor.sort_as_listed': 'Na ordem informada',
  'editor.sort_asc': 'Alfabética (A-Z)',
  'editor.sort_desc': 'Alfabética (Z-A)',
  'editor.image_url_optional': 'URL da imagem (opcional)',
  'editor.image_url_placeholder': '/local/... ou https://...',
  'editor.image_base_optional': 'Caminho base das imagens (opcional)',
  'editor.image_hint': 'Envie uma imagem acima ou cole um URL. Você também pode definir um caminho base, e o cartão tentará {file} em várias formas (hífen, sublinhado, espaço, junto) a partir do título.',
  'editor.list_prefix_optional': 'Prefixo na lista (opcional)',
  'editor.list_prefix_placeholder': 'ex.: Laticínios',
  'editor.list_prefix_helper': 'Salvo na lista como \'Prefixo - Título\' para ordenar por categoria; a exibição não muda.',
  'editor.panel_layout': 'Layout e exibição',
  'editor.layout': 'Layout',
  'editor.horizontal': 'Horizontal',
  'editor.vertical': 'Vertical',
  'editor.show_name': 'Mostrar título e subtítulo',
  'editor.show_name_desc': 'Desative para um cartão só com o ícone.',
  'editor.colorize': 'Colorir o fundo quando estiver na lista',
  'editor.colorize_desc': 'Um tom suave da cor ativa em todo o cartão.',
  'editor.panel_icons': 'Ícones e cores',
  'editor.off_state': 'Estado inativo',
  'editor.off_icon': 'Ícone inativo',
  'editor.off_color': 'Cor inativa',
  'editor.pick_off_color': 'Escolher a cor inativa',
  'editor.on_state': 'Estado ativo',
  'editor.on_icon': 'Ícone ativo',
  'editor.on_color': 'Cor ativa',
  'editor.pick_on_color': 'Escolher a cor ativa',
  'editor.color_hint': 'Use o nome de uma cor do HA ({names}...) para seguir o tema ou um valor {hex}.',
  'editor.panel_behavior': 'Comportamento',
  'editor.enable_quantity': 'Ativar quantidade',
  'editor.enable_quantity_desc': 'Mostra os botões + / - para controlar quantas unidades você precisa.',
  'editor.quantity_step': 'Incremento da quantidade',
  'editor.quantity_step_helper': 'Quanto cada +/- altera',
  'editor.quantity_max': 'Quantidade máxima',
  'editor.quantity_max_helper': 'Limite opcional',
  'editor.keep_zero': 'Manter o item em zero',
  'editor.keep_zero_desc': 'Mantém o item como "Nome (0)" em vez de excluí-lo e sempre mostra a quantidade entre parênteses.',
  'editor.hold_action': 'Ação ao manter pressionado',
  'editor.hold_remove': 'Remover item (padrão)',
  'editor.hold_more_info': 'Abrir mais informações',
  'editor.hold_none': 'Nenhuma',
  'editor.haptic': 'Resposta tátil',
  'editor.haptic_desc': 'Vibração curta ao tocar e ao manter pressionado (somente em dispositivos móveis).',
  'editor.undo': 'Botão Desfazer',
  'editor.undo_desc': 'Mostra brevemente um botão Desfazer no cartão depois de remover um item.',
  'editor.add_variant': 'Adicionar variante',
  'editor.variant_name': 'Nome da variante',
  'editor.move_up': 'Mover para cima',
  'editor.move_down': 'Mover para baixo',
  'editor.image_and_icon': 'Imagem e ícone',
  'editor.remove_variant': 'Remover variante',
  'editor.image_url': 'URL da imagem',
  'editor.icon': 'Ícone',
  'editor.variant_name_required': 'Digite um nome para a variante.',
  'editor.variant_name_unique': 'Os nomes das variantes devem ser únicos.',

  'catalog_editor.panel_catalog': 'Catálogo',
  'catalog_editor.catalog_sensor': 'Sensor do catálogo',
  'catalog_editor.catalog_attribute': 'Atributo do catálogo (opcional)',
  'catalog_editor.edit_products': 'Editar produtos',
  'catalog_editor.starter': 'JSON inicial',
  'catalog_editor.starter_title': 'Baixar catálogo inicial',
  'catalog_editor.setup_guide': 'Guia de configuração',
  'catalog_editor.todo_list': 'Lista de tarefas',
  'catalog_editor.max_columns': 'Máximo de colunas',
  'catalog_editor.columns': 'Colunas',
  'catalog_editor.fixed_columns': 'Colunas fixas',
  'catalog_editor.use_attribute': 'Usar atributo: {name}',
  'catalog_editor.use_category_attributes': 'Usar atributos das categorias',
  'catalog_editor.no_sensor': 'Nenhum sensor de catálogo selecionado.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} categoria',
  'catalog_editor.source_categories_other': '{count} categorias',
  'catalog_editor.source_products_one': '{count} produto',
  'catalog_editor.source_products_other': '{count} produtos',
  'catalog_editor.no_categories_found': 'Nenhuma lista de categorias encontrada nesta fonte.',
  'catalog_editor.panel_display': 'Exibição',
  'catalog_editor.all_categories': 'Todas as categorias',
  'catalog_editor.categories': 'Categorias',
  'catalog_editor.product_order': 'Ordem dos produtos',
  'catalog_editor.order_catalog': 'Como no catálogo',
  'catalog_editor.order_name': 'Por nome',
  'catalog_editor.show_category_tabs': 'Abas de categorias',
  'catalog_editor.show_search': 'Pesquisa',
  'catalog_editor.show_item_count': 'Número de itens',
  'catalog_editor.show_list_button': 'Botão da lista de compras',
  'catalog_editor.show_add_button': 'Botão Adicionar item',
  'catalog_editor.show_suggested': 'Filtro Sugeridos',
  'catalog_editor.missing_products': 'Produtos fora do catálogo',
  'catalog_editor.missing_bottom': 'No final de Todos',
  'catalog_editor.missing_suggested': 'Com o filtro Sugeridos',
  'catalog_editor.missing_button': 'Botão na barra de ferramentas',
  'catalog_editor.missing_hidden': 'Ocultos',
  'catalog_editor.panel_store_order': 'Ordem da loja',
  'catalog_editor.store_sort': 'Ordenar a lista por',
  'catalog_editor.sort_categories': 'Categorias',
  'catalog_editor.sort_items': 'Itens',
  'catalog_editor.show_sort_button': 'Botão de ordenar',
  'catalog_editor.auto_sort': 'Ordenar automaticamente ao adicionar itens',
  'catalog_editor.walk_order': 'Percurso na loja',
  'catalog_editor.use_catalog_order': 'Usar a ordem do catálogo',
  'catalog_editor.use_learned_order': 'Usar a ordem aprendida',
  'catalog_editor.trips_one': '{count} ida às compras',
  'catalog_editor.trips_other': '{count} idas às compras',
  'catalog_editor.learned_applied': 'Usando a ordem aprendida com suas compras mais recentes ({trips}).',
  'catalog_editor.learned_offer': 'Aprendida com a ordem em que você marcou os itens nas compras mais recentes ({trips}): {order}.',
  'catalog_editor.order_hint_items': 'Os itens seguem esta ordem. Os produtos de uma categoria seguem a ordem do catálogo, a menos que você divida a categoria.',
  'catalog_editor.order_hint_categories': 'Os itens são agrupados nesta ordem e mantêm a ordem atual dentro de cada categoria. Divida uma categoria para posicionar os produtos dela separadamente.',
  'catalog_editor.order_picker': 'Categoria ou produto a adicionar',
  'catalog_editor.order_picker_placeholder': 'Escolha uma categoria ou um produto',
  'catalog_editor.entry_category_one': 'Categoria \u00b7 {count} produto',
  'catalog_editor.entry_category_other': 'Categoria \u00b7 {count} produtos',
  'catalog_editor.entry_product': 'Produto \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Fora do catálogo',
  'catalog_editor.move_up': 'Mover {name} para cima',
  'catalog_editor.move_down': 'Mover {name} para baixo',
  'catalog_editor.split': 'Dividir {name} em produtos',
  'catalog_editor.remove': 'Remover {name}',
  'catalog_editor.panel_defaults': 'Padrões dos produtos',
  'catalog_editor.image_base': 'Caminho base das imagens',
  'catalog_editor.quantity_controls': 'Controles de quantidade',
  'catalog_editor.quantity_max': 'Quantidade máxima',
  'catalog_editor.keep_zero': 'Manter itens em zero',

  'products_editor.loading': 'Carregando produtos...',
  'products_editor.file_error': '{error} Corrija o arquivo e abra o editor novamente.',
  'products_editor.load_failed': 'Não foi possível carregar o catálogo.',
  'products_editor.category_required': 'Digite um nome para a categoria.',
  'products_editor.category_unique': 'Os nomes das categorias devem ser únicos.',
  'products_editor.title_required': 'Digite um título.',
  'products_editor.back_to_products': 'Voltar aos produtos',
  'products_editor.discard': 'Descartar alterações',
  'products_editor.save': 'Salvar produtos',
  'products_editor.all_products': 'Todos os produtos',
  'products_editor.card_settings': 'Configurações do cartão',
  'products_editor.edit_product': 'Editar produto',
  'products_editor.title': 'Produtos',
  'products_editor.title_named': 'Produtos: {title}',
  'products_editor.saved_to': 'Salvo em {path} na sua pasta de configuração.',
  'products_editor.category_name': 'Nome da categoria',
  'products_editor.delete_category': 'Excluir categoria',
  'products_editor.delete_category_confirm_one': 'Excluir "{name}" e seu {count} produto?',
  'products_editor.delete_category_confirm_other': 'Excluir "{name}" e seus {count} produtos?',
  'products_editor.this_category': 'esta categoria',
  'products_editor.add_product': 'Adicionar produto',
  'products_editor.no_categories': 'Ainda não há categorias.',
  'products_editor.add_category': 'Adicionar categoria',
  'products_editor.candidates_title': 'Comprados, mas fora do catálogo',
  'products_editor.candidates_hint': 'Itens marcados em dias diferentes que ainda não são produtos.',
  'products_editor.dismiss': 'Ignorar {name}',
  'products_editor.unnamed_category': 'Categoria sem nome',
  'products_editor.add_new_product': 'Adicionar como novo produto',
  'products_editor.dismiss_failed': 'Não foi possível ignorar {name}.',
  'products_editor.untitled_product': 'Produto sem título',
  'products_editor.variant_count_one': '{count} variante',
  'products_editor.variant_count_other': '{count} variantes',
  'products_editor.edit': 'Editar {name}',
  'products_editor.delete_product': 'Excluir produto',
  'products_editor.move_category_up': 'Mover categoria para cima',
  'products_editor.move_category_down': 'Mover categoria para baixo',
  'products_editor.move_product_up': 'Mover produto para cima',
  'products_editor.move_product_down': 'Mover produto para baixo',
  'products_editor.category': 'Categoria',
  'products_editor.saving': 'Salvando...',
  'products_editor.fix_problems_one': 'Corrija {count} problema antes de salvar.',
  'products_editor.fix_problems_other': 'Corrija {count} problemas antes de salvar.',
  'products_editor.unsaved': 'Alterações não salvas',
  'products_editor.all_saved': 'Todas as alterações foram salvas',
  'products_editor.reload': 'Recarregar',
  'products_editor.conflict': 'O catálogo foi alterado em outro lugar depois que você o abriu. Recarregue para obter a versão mais recente; suas alterações não salvas aqui serão perdidas.',
  'products_editor.save_failed': 'Não foi possível salvar o catálogo.',
  'products_editor.discard_confirm': 'Descartar as alterações de produtos não salvas?',
};

// Swedish card and editor texts. Keys ending in _one/_other are picked by count.
var sv = {
  'card.loading_list': 'Läser in listan...',
  'card.refresh_list': 'Uppdatera listan',
  'card.refresh_failed': 'Kunde inte uppdatera listan.',
  'card.decrease_quantity': 'Minska antal',
  'card.increase_quantity': 'Öka antal',
  'card.quantity': 'Antal: {count}',
  'card.toggle_types': 'Visa eller dölj varianter',
  'card.wait_reconnect': 'Vänta tills att göra-listan har återanslutit.',
  'card.update_failed': 'Kunde inte uppdatera att göra-listan.',

  'undo.restoring': 'Återställer artiklar...',
  'undo.removed_item': 'Tog bort {name}',
  'undo.removed_items': 'Tog bort {count} artiklar',
  'undo.label': 'Ångra: {message}',
  'undo.failed': 'Kunde inte ångra borttagningen.',

  'store.disconnected': 'Frånkopplad från Home Assistant.',
  'store.entity_not_found': 'Entiteten hittades inte: {entity}',
  'store.list_unavailable': 'Att göra-listan är inte tillgänglig.',
  'store.live_unavailable': 'Liveuppdateringar är inte tillgängliga. Återansluter...',
  'store.live_reconnecting': 'Liveuppdateringar återansluter...',
  'store.invalid_list': 'Home Assistant returnerade en ogiltig att göra-lista.',
  'store.refresh_retrying': 'Kunde inte uppdatera att göra-listan. Försöker igen...',
  'store.wait_reconnect': 'Vänta tills att göra-listan har återanslutit.',
  'store.undo_changed': 'Listan har ändrats sedan borttagningen. Ångra skriver inte över en befintlig artikel.',
  'store.undo_no_quantities': 'Den här listan stöder inte längre återställning av antal.',
  'store.undo_no_restore': 'Den här listan stöder inte återställning av borttagna artiklar.',
  'store.undo_no_descriptions': 'Den här listan stöder inte längre återställning av beskrivningar.',
  'store.undo_no_due_dates': 'Den här listan stöder inte längre återställning av förfallodatum.',
  'store.undo_connection_changed': 'Anslutningen till listan har ändrats. Uppdatera listan innan du försöker ångra igen.',
  'store.sort_connection_changed': 'Anslutningen till listan ändrades under sorteringen.',
  'store.update_connection_changed': 'Anslutningen till listan ändrades under uppdateringen.',
  'store.request_rejected': 'Home Assistant avvisade begäran.',
  'store.update_failed_one': 'Kunde inte uppdatera {count} artikel. {detail}',
  'store.update_failed_other': 'Kunde inte uppdatera {count} artiklar. {detail}',
  'store.update_unconfirmed': 'Uppdateringen är inte bekräftad. Uppdatera listan innan du försöker igen.',

  'catalog.default_title': 'Handla',
  'catalog.region': 'Inköpskatalog',
  'catalog.shopping_list': 'Inköpslista',
  'catalog.unavailable': 'Produktkatalogen är inte tillgänglig.',
  'catalog.add_item_to_list': 'Lägg till artikel i inköpslistan',
  'catalog.open_list': 'Öppna inköpslistan',
  'catalog.hide_list': 'Dölj inköpslistan',
  'catalog.close_list': 'Stäng inköpslistan',
  'catalog.loading_list': 'Läser in inköpslistan...',
  'catalog.open_list_failed': 'Kunde inte öppna inköpslistan. {detail}',
  'catalog.card_helpers_unavailable': 'Home Assistants korthjälpare är inte tillgängliga.',
  'catalog.todo_card_not_created': 'Home Assistant skapade inte att göra-listkortet.',
  'catalog.todo_card_timeout': 'Det tog för lång tid att läsa in det inbyggda att göra-kortet.',
  'catalog.retry_list': 'Försök läsa in inköpslistan igen',
  'catalog.refresh_list': 'Uppdatera inköpslistan',
  'catalog.search_label': 'Sök i katalogen',
  'catalog.search_placeholder': 'Sök produkter',
  'catalog.clear_search': 'Rensa sökning',
  'catalog.on_list': 'På listan',
  'catalog.suggested': 'Förslag',
  'catalog.suggested_hint': 'Produkter du brukar köpa ungefär nu',
  'catalog.categories': 'Produktkategorier',
  'catalog.all': 'Alla',
  'catalog.sort': 'Sortera listan i butiksordning',
  'catalog.sorting': 'Sorterar listan...',
  'catalog.sorted': 'Listan är i butiksordning',
  'catalog.sort_wait_reconnect': 'Vänta tills inköpslistan har återanslutit.',
  'catalog.sort_busy': 'Vänta tills den pågående uppdateringen är klar och sortera sedan igen.',
  'catalog.sort_moved_one': 'Flyttade en artikel till butiksordning.',
  'catalog.sort_moved_other': 'Flyttade {count} artiklar till butiksordning.',
  'catalog.sort_unchanged': 'Listan är redan i butiksordning.',
  'catalog.sort_failed': 'Kunde inte sortera listan. {detail}',
  'catalog.add_input': 'Artikel att lägga till',
  'catalog.add_placeholder': 'Lägg till i inköpslistan',
  'catalog.add_submit': 'Lägg till artikel',
  'catalog.add_close': 'Stäng Lägg till artikel',
  'catalog.add_suggestions': 'Förslag',
  'catalog.add_suggestion': 'Lägg till {name}',
  'catalog.add_unsupported': 'Den här listan stöder inte att artiklar läggs till.',
  'catalog.add_wait_reconnect': 'Vänta tills inköpslistan har återanslutit.',
  'catalog.add_pending': 'Den här artikeln håller fortfarande på att uppdateras.',
  'catalog.adding': 'Lägger till artikel...',
  'catalog.update_unsupported': 'Den här listan stöder inte att en befintlig artikel uppdateras.',
  'catalog.added': 'Lade till {name}.',
  'catalog.already_on_list': 'Den här artikeln finns redan på listan.',
  'catalog.add_failed': 'Kunde inte lägga till artikeln.',
  'catalog.empty_categories': 'Inga produkter i de valda kategorierna.',
  'catalog.empty': 'Produktkatalogen är tom.',
  'catalog.empty_suggested': 'Inga förslag just nu. De dyker upp när du bockar av inköp.',
  'catalog.empty_on_list': 'Inga katalogprodukter matchar de valda listfiltren.',
  'catalog.empty_search': 'Inga produkter matchar din sökning.',
  'catalog.suggestion': 'Förslag: du brukar köpa detta {frequency}, {since}',
  'catalog.suggestion_daily': 'varje dag',
  'catalog.suggestion_weekly': 'varje vecka',
  'catalog.suggestion_every_one': 'varje dag',
  'catalog.suggestion_every_other': 'med {count} dagars mellanrum',
  'catalog.suggestion_since_one': 'senast köpt för en dag sedan',
  'catalog.suggestion_since_other': 'senast köpt för {count} dagar sedan',
  'catalog.missing_title': 'Inte i katalogen än',
  'catalog.missing_hint': 'Du har bockat av de här på olika dagar, men de är inte produkter än.',
  'catalog.missing_new': '{count} nya',
  'catalog.missing_toggle_one': '{count} produkt finns inte i katalogen',
  'catalog.missing_toggle_other': '{count} produkter finns inte i katalogen',
  'catalog.missing_bought_one': 'Köpt {count} gång, senast {date}',
  'catalog.missing_bought_other': 'Köpt {count} gånger, senast {date}',
  'catalog.add_to_list': 'Lägg till i listan',
  'catalog.add_to_catalog': 'Lägg till i katalogen',
  'catalog.dont_suggest': 'Föreslå inte',
  'catalog.stop_suggesting': 'Sluta föreslå {name}',
  'catalog.stop_suggesting_confirm': 'Sluta föreslå {name}? Den visas inte här igen.',
  'catalog.add_as_variant': 'Lägg till i {title} som {variant}',
  'catalog.added_to': 'Tillagd i {title}.',
  'catalog.category_for': 'Kategori för {name}',
  'catalog.choose_category': 'Välj en kategori',
  'catalog.add': 'Lägg till',
  'catalog.cancel': 'Avbryt',
  'catalog.adding_to_catalog': 'Lägger till i katalogen...',
  'catalog.request_failed': 'Något gick fel. Försök igen.',

  'editor.card_mode': 'Kortläge',
  'editor.mode_single': 'Enskild artikel',
  'editor.mode_catalog': 'Katalog',
  'editor.no_todo_title': 'Inga att göra-listor hittades.',
  'editor.no_todo_text': 'Du behöver en att göra-entitet för att kortet ska fungera.',
  'editor.learn_more': 'Läs mer',
  'editor.panel_content': 'Innehåll',
  'editor.todo_entity': 'Att göra-listentitet',
  'editor.title': 'Titel',
  'editor.subtitle': 'Underrubrik',
  'editor.variants': 'Varianter',
  'editor.types_sort': 'Sortera varianter',
  'editor.sort_as_listed': 'Som listade',
  'editor.sort_asc': 'Alfabetisk (A-Ö)',
  'editor.sort_desc': 'Alfabetisk (Ö-A)',
  'editor.image_url_optional': 'Bild-URL (valfritt)',
  'editor.image_url_placeholder': '/local/... eller https://...',
  'editor.image_base_optional': 'Bassökväg för bilder (valfritt)',
  'editor.image_hint': 'Ladda upp en bild ovan eller klistra in en URL. Eller ange en bassökväg så provar kortet {file} i flera varianter (bindestreck, understreck, mellanslag, ihopskrivet) utifrån titeln.',
  'editor.list_prefix_optional': 'Listprefix (valfritt)',
  'editor.list_prefix_placeholder': 't.ex. Mejeri',
  'editor.list_prefix_helper': 'Sparas i listan som \'Prefix - Titel\' för kategorisortering; visningen ändras inte.',
  'editor.panel_layout': 'Layout och visning',
  'editor.layout': 'Layout',
  'editor.horizontal': 'Horisontell',
  'editor.vertical': 'Vertikal',
  'editor.show_name': 'Visa titel och underrubrik',
  'editor.show_name_desc': 'Stäng av för ett kort med bara ikon.',
  'editor.colorize': 'Tona bakgrunden när på',
  'editor.colorize_desc': 'Diskret ton av på-färgen över hela kortet.',
  'editor.panel_icons': 'Ikoner och färger',
  'editor.off_state': 'Av-läge',
  'editor.off_icon': 'Ikon för av',
  'editor.off_color': 'Färg för av',
  'editor.pick_off_color': 'Välj färg för av',
  'editor.on_state': 'På-läge',
  'editor.on_icon': 'Ikon för på',
  'editor.on_color': 'Färg för på',
  'editor.pick_on_color': 'Välj färg för på',
  'editor.color_hint': 'Använd ett HA-färgnamn ({names}...) för att följa temat, eller ett {hex}-värde.',
  'editor.panel_behavior': 'Beteende',
  'editor.enable_quantity': 'Aktivera antal',
  'editor.enable_quantity_desc': 'Visa knapparna + / - för att hålla koll på hur många av den här artikeln du behöver.',
  'editor.quantity_step': 'Antalssteg',
  'editor.quantity_step_helper': 'Hur mycket +/- ändrar',
  'editor.quantity_max': 'Max antal',
  'editor.quantity_max_helper': 'Valfri övre gräns',
  'editor.keep_zero': 'Behåll artikeln vid noll',
  'editor.keep_zero_desc': 'Behåll artikeln som "Namn (0)" i stället för att ta bort den, och visa alltid antalet inom parentes.',
  'editor.hold_action': 'Håll-åtgärd',
  'editor.hold_remove': 'Ta bort artikel (standard)',
  'editor.hold_more_info': 'Öppna mer info',
  'editor.hold_none': 'Ingen',
  'editor.haptic': 'Haptisk återkoppling',
  'editor.haptic_desc': 'Kort vibration vid tryck och håll (endast mobil).',
  'editor.undo': 'Ångra-knapp',
  'editor.undo_desc': 'Visa kort en Ångra-knapp på kortet efter att en artikel tagits bort.',
  'editor.add_variant': 'Lägg till variant',
  'editor.variant_name': 'Variantnamn',
  'editor.move_up': 'Flytta upp',
  'editor.move_down': 'Flytta ned',
  'editor.image_and_icon': 'Bild och ikon',
  'editor.remove_variant': 'Ta bort variant',
  'editor.image_url': 'Bild-URL',
  'editor.icon': 'Ikon',
  'editor.variant_name_required': 'Ange ett variantnamn.',
  'editor.variant_name_unique': 'Variantnamn måste vara unika.',

  'catalog_editor.panel_catalog': 'Katalog',
  'catalog_editor.catalog_sensor': 'Katalogsensor',
  'catalog_editor.catalog_attribute': 'Katalogattribut (valfritt)',
  'catalog_editor.edit_products': 'Redigera produkter',
  'catalog_editor.starter': 'Start-JSON',
  'catalog_editor.starter_title': 'Ladda ned startkatalog',
  'catalog_editor.setup_guide': 'Installationsguide',
  'catalog_editor.todo_list': 'Att göra-lista',
  'catalog_editor.max_columns': 'Max antal kolumner',
  'catalog_editor.columns': 'Kolumner',
  'catalog_editor.fixed_columns': 'Fast antal kolumner',
  'catalog_editor.use_attribute': 'Använd attribut: {name}',
  'catalog_editor.use_category_attributes': 'Använd kategoriattribut',
  'catalog_editor.no_sensor': 'Ingen katalogsensor vald.',
  'catalog_editor.source_summary': '{categories}, {products}',
  'catalog_editor.source_categories_one': '{count} kategori',
  'catalog_editor.source_categories_other': '{count} kategorier',
  'catalog_editor.source_products_one': '{count} produkt',
  'catalog_editor.source_products_other': '{count} produkter',
  'catalog_editor.no_categories_found': 'Inga kategorilistor hittades i den här källan.',
  'catalog_editor.panel_display': 'Visning',
  'catalog_editor.all_categories': 'Alla kategorier',
  'catalog_editor.categories': 'Kategorier',
  'catalog_editor.product_order': 'Produktordning',
  'catalog_editor.order_catalog': 'Som i katalogen',
  'catalog_editor.order_name': 'Efter namn',
  'catalog_editor.show_category_tabs': 'Kategoriflikar',
  'catalog_editor.show_search': 'Sök',
  'catalog_editor.show_item_count': 'Antal artiklar',
  'catalog_editor.show_list_button': 'Knapp för inköpslistan',
  'catalog_editor.show_add_button': 'Knapp för att lägga till artikel',
  'catalog_editor.show_suggested': 'Förslagsfilter',
  'catalog_editor.missing_products': 'Produkter som inte finns i katalogen',
  'catalog_editor.missing_bottom': 'Längst ned under Alla',
  'catalog_editor.missing_suggested': 'Med förslagsfiltret',
  'catalog_editor.missing_button': 'Knapp i verktygsfältet',
  'catalog_editor.missing_hidden': 'Dold',
  'catalog_editor.panel_store_order': 'Butiksordning',
  'catalog_editor.store_sort': 'Sortera listan efter',
  'catalog_editor.sort_categories': 'Kategorier',
  'catalog_editor.sort_items': 'Artiklar',
  'catalog_editor.show_sort_button': 'Sorteringsknapp',
  'catalog_editor.auto_sort': 'Sortera automatiskt när artiklar läggs till',
  'catalog_editor.walk_order': 'Gångordning',
  'catalog_editor.use_catalog_order': 'Använd katalogordning',
  'catalog_editor.use_learned_order': 'Använd inlärd ordning',
  'catalog_editor.trips_one': '{count} inköpstur',
  'catalog_editor.trips_other': '{count} inköpsturer',
  'catalog_editor.learned_applied': 'Använder ordningen som lärts in från dina senaste {trips}.',
  'catalog_editor.learned_offer': 'Inlärt från ordningen du bockade av artiklar i under dina senaste {trips}: {order}.',
  'catalog_editor.order_hint_items': 'Artiklarna följer den här ordningen. Produkter inom en kategori följer katalogordningen om du inte delar upp kategorin.',
  'catalog_editor.order_hint_categories': 'Artiklarna grupperas i den här ordningen och behåller sin nuvarande ordning inom varje kategori. Dela upp en kategori för att placera dess produkter separat.',
  'catalog_editor.order_picker': 'Kategori eller produkt att lägga till',
  'catalog_editor.order_picker_placeholder': 'Välj en kategori eller produkt',
  'catalog_editor.entry_category_one': 'Kategori \u00b7 {count} produkt',
  'catalog_editor.entry_category_other': 'Kategori \u00b7 {count} produkter',
  'catalog_editor.entry_product': 'Produkt \u00b7 {category}',
  'catalog_editor.entry_unknown': 'Finns inte i katalogen',
  'catalog_editor.move_up': 'Flytta upp {name}',
  'catalog_editor.move_down': 'Flytta ned {name}',
  'catalog_editor.split': 'Dela upp {name} i produkter',
  'catalog_editor.remove': 'Ta bort {name}',
  'catalog_editor.panel_defaults': 'Produktstandarder',
  'catalog_editor.image_base': 'Bassökväg för bilder',
  'catalog_editor.quantity_controls': 'Antalsknappar',
  'catalog_editor.quantity_max': 'Max antal',
  'catalog_editor.keep_zero': 'Behåll artiklar vid noll',

  'products_editor.loading': 'Läser in produkter...',
  'products_editor.file_error': '{error} Rätta filen och öppna sedan redigeraren igen.',
  'products_editor.load_failed': 'Katalogen kunde inte läsas in.',
  'products_editor.category_required': 'Ange ett kategorinamn.',
  'products_editor.category_unique': 'Kategorinamn måste vara unika.',
  'products_editor.title_required': 'Ange en titel.',
  'products_editor.back_to_products': 'Tillbaka till produkter',
  'products_editor.discard': 'Ignorera ändringar',
  'products_editor.save': 'Spara produkter',
  'products_editor.all_products': 'Alla produkter',
  'products_editor.card_settings': 'Kortinställningar',
  'products_editor.edit_product': 'Redigera produkt',
  'products_editor.title': 'Produkter',
  'products_editor.title_named': 'Produkter: {title}',
  'products_editor.saved_to': 'Sparas i {path} i din konfigurationsmapp.',
  'products_editor.category_name': 'Kategorinamn',
  'products_editor.delete_category': 'Ta bort kategori',
  'products_editor.delete_category_confirm_one': 'Ta bort "{name}" och dess {count} produkt?',
  'products_editor.delete_category_confirm_other': 'Ta bort "{name}" och dess {count} produkter?',
  'products_editor.this_category': 'den här kategorin',
  'products_editor.add_product': 'Lägg till produkt',
  'products_editor.no_categories': 'Inga kategorier än.',
  'products_editor.add_category': 'Lägg till kategori',
  'products_editor.candidates_title': 'Köpt men inte i katalogen',
  'products_editor.candidates_hint': 'Artiklar som bockats av på olika dagar men som inte är produkter än.',
  'products_editor.dismiss': 'Avfärda {name}',
  'products_editor.unnamed_category': 'Namnlös kategori',
  'products_editor.add_new_product': 'Lägg till som ny produkt',
  'products_editor.dismiss_failed': '{name} kunde inte avfärdas.',
  'products_editor.untitled_product': 'Namnlös produkt',
  'products_editor.variant_count_one': '{count} variant',
  'products_editor.variant_count_other': '{count} varianter',
  'products_editor.edit': 'Redigera {name}',
  'products_editor.delete_product': 'Ta bort produkt',
  'products_editor.move_category_up': 'Flytta upp kategori',
  'products_editor.move_category_down': 'Flytta ned kategori',
  'products_editor.move_product_up': 'Flytta upp produkt',
  'products_editor.move_product_down': 'Flytta ned produkt',
  'products_editor.category': 'Kategori',
  'products_editor.saving': 'Sparar...',
  'products_editor.fix_problems_one': 'Åtgärda {count} problem innan du sparar.',
  'products_editor.fix_problems_other': 'Åtgärda {count} problem innan du sparar.',
  'products_editor.unsaved': 'Osparade ändringar',
  'products_editor.all_saved': 'Alla ändringar sparade',
  'products_editor.reload': 'Läs in igen',
  'products_editor.conflict': 'Katalogen ändrades någon annanstans efter att du öppnade den. Läs in igen för att hämta den senaste versionen; dina osparade ändringar här går förlorade.',
  'products_editor.save_failed': 'Katalogen kunde inte sparas.',
  'products_editor.discard_confirm': 'Ignorera osparade produktändringar?',
};

// Chinese (Simplified). See en.js for the key structure. Chinese has one form for every count.
var zhHans = {
  'card.loading_list': '正在加载清单...',
  'card.refresh_list': '刷新清单',
  'card.refresh_failed': '无法刷新清单。',
  'card.decrease_quantity': '减少数量',
  'card.increase_quantity': '增加数量',
  'card.quantity': '数量：{count}',
  'card.toggle_types': '显示或隐藏种类',
  'card.wait_reconnect': '请等待待办事项清单重新连接。',
  'card.update_failed': '无法更新待办事项清单。',

  'undo.restoring': '正在恢复项目...',
  'undo.removed_item': '已移除 {name}',
  'undo.removed_items': '已移除 {count} 个项目',
  'undo.label': '撤销：{message}',
  'undo.failed': '无法撤销移除操作。',

  'store.disconnected': '已与 Home Assistant 断开连接。',
  'store.entity_not_found': '找不到实体：{entity}',
  'store.list_unavailable': '待办事项清单不可用。',
  'store.live_unavailable': '实时更新不可用。正在重新连接...',
  'store.live_reconnecting': '实时更新正在重新连接...',
  'store.invalid_list': 'Home Assistant 返回的待办事项清单无效。',
  'store.refresh_retrying': '无法刷新待办事项清单。正在重试...',
  'store.wait_reconnect': '请等待待办事项清单重新连接。',
  'store.undo_changed': '移除后清单已发生变化。撤销不会覆盖现有项目。',
  'store.undo_no_quantities': '此清单不再支持恢复项目数量。',
  'store.undo_no_restore': '此清单不支持恢复已移除的项目。',
  'store.undo_no_descriptions': '此清单不再支持恢复项目描述。',
  'store.undo_no_due_dates': '此清单不再支持恢复项目截止日期。',
  'store.undo_connection_changed': '清单连接已更改。请先刷新，再尝试撤销。',
  'store.sort_connection_changed': '排序期间清单连接已更改。',
  'store.update_connection_changed': '更新期间清单连接已更改。',
  'store.request_rejected': 'Home Assistant 拒绝了该请求。',
  'store.update_failed_other': '无法更新 {count} 个项目。{detail}',
  'store.update_unconfirmed': '更新尚未确认。请先刷新清单，再重试。',

  'catalog.default_title': '购物',
  'catalog.region': '购物目录',
  'catalog.shopping_list': '购物清单',
  'catalog.unavailable': '商品目录不可用。',
  'catalog.add_item_to_list': '将项目添加到购物清单',
  'catalog.open_list': '打开购物清单',
  'catalog.hide_list': '隐藏购物清单',
  'catalog.close_list': '关闭购物清单',
  'catalog.loading_list': '正在加载购物清单...',
  'catalog.open_list_failed': '无法打开购物清单。{detail}',
  'catalog.card_helpers_unavailable': 'Home Assistant 卡片辅助工具不可用。',
  'catalog.todo_card_not_created': 'Home Assistant 未能创建待办事项清单卡片。',
  'catalog.todo_card_timeout': '加载 Home Assistant 待办事项清单卡片超时。',
  'catalog.retry_list': '重新加载购物清单',
  'catalog.refresh_list': '刷新购物清单',
  'catalog.search_label': '搜索目录',
  'catalog.search_placeholder': '搜索商品',
  'catalog.clear_search': '清除搜索',
  'catalog.on_list': '在清单中',
  'catalog.suggested': '建议',
  'catalog.suggested_hint': '您通常在这个时候购买的商品',
  'catalog.categories': '商品分类',
  'catalog.all': '全部',
  'catalog.sort': '按商店顺序排列清单',
  'catalog.sorting': '正在排序清单...',
  'catalog.sorted': '清单已按商店顺序排列',
  'catalog.sort_wait_reconnect': '请等待购物清单重新连接。',
  'catalog.sort_busy': '请等待当前更新完成，然后再次排序。',
  'catalog.sort_moved_other': '已按商店顺序移动 {count} 个项目。',
  'catalog.sort_unchanged': '清单已经是商店顺序。',
  'catalog.sort_failed': '无法排序清单。{detail}',
  'catalog.add_input': '要添加的项目',
  'catalog.add_placeholder': '添加到购物清单',
  'catalog.add_submit': '添加项目',
  'catalog.add_close': '关闭添加项目',
  'catalog.add_suggestions': '建议',
  'catalog.add_suggestion': '添加 {name}',
  'catalog.add_unsupported': '此清单不支持添加项目。',
  'catalog.add_wait_reconnect': '请等待购物清单重新连接。',
  'catalog.add_pending': '此项目仍在更新中。',
  'catalog.adding': '正在添加项目...',
  'catalog.update_unsupported': '此清单不支持更新现有项目。',
  'catalog.added': '已添加 {name}。',
  'catalog.already_on_list': '此项目已在清单中。',
  'catalog.add_failed': '无法添加项目。',
  'catalog.empty_categories': '所选分类中没有商品。',
  'catalog.empty': '商品目录为空。',
  'catalog.empty_suggested': '目前没有建议。勾选已购买的商品后，建议会逐渐出现。',
  'catalog.empty_on_list': '目录中没有符合所选筛选条件的商品。',
  'catalog.empty_search': '没有符合搜索条件的商品。',
  'catalog.suggestion': '建议：您通常{frequency}购买，{since}',
  'catalog.suggestion_daily': '每天',
  'catalog.suggestion_weekly': '每周',
  'catalog.suggestion_every_other': '每 {count} 天',
  'catalog.suggestion_since_other': '上次购买是 {count} 天前',
  'catalog.missing_title': '尚未加入目录',
  'catalog.missing_hint': '您在不同的日子勾选过这些项目，但它们还不是目录中的商品。',
  'catalog.missing_new': '{count} 个新项目',
  'catalog.missing_toggle_other': '{count} 个商品不在目录中',
  'catalog.missing_bought_other': '已购买 {count} 次，最近一次是 {date}',
  'catalog.add_to_list': '添加到清单',
  'catalog.add_to_catalog': '添加到目录',
  'catalog.dont_suggest': '不再建议',
  'catalog.stop_suggesting': '不再建议 {name}',
  'catalog.stop_suggesting_confirm': '不再建议 {name}？它不会再出现在这里。',
  'catalog.add_as_variant': '作为 {variant} 添加到 {title}',
  'catalog.added_to': '已添加到 {title}。',
  'catalog.category_for': '{name} 的分类',
  'catalog.choose_category': '选择分类',
  'catalog.add': '添加',
  'catalog.cancel': '取消',
  'catalog.adding_to_catalog': '正在添加到目录...',
  'catalog.request_failed': '出了点问题，请重试。',

  'editor.card_mode': '卡片模式',
  'editor.mode_single': '单个项目',
  'editor.mode_catalog': '目录',
  'editor.no_todo_title': '找不到待办事项清单。',
  'editor.no_todo_text': '此卡片需要一个待办事项清单实体才能使用。',
  'editor.learn_more': '了解更多',
  'editor.panel_content': '内容',
  'editor.todo_entity': '待办事项清单实体',
  'editor.title': '标题',
  'editor.subtitle': '副标题',
  'editor.variants': '种类',
  'editor.types_sort': '种类排序',
  'editor.sort_as_listed': '按列出的顺序',
  'editor.sort_asc': '按名称升序 (A-Z)',
  'editor.sort_desc': '按名称降序 (Z-A)',
  'editor.image_url_optional': '图片网址（可选）',
  'editor.image_url_placeholder': '/local/... 或 https://...',
  'editor.image_base_optional': '图片基础路径（可选）',
  'editor.image_hint': '在上方上传图片或粘贴网址。也可以设置基础路径，卡片会根据标题尝试 {file} 的多种写法（连字符、下划线、空格、连写）。',
  'editor.list_prefix_optional': '清单前缀（可选）',
  'editor.list_prefix_placeholder': '例如：乳制品',
  'editor.list_prefix_helper': '以“前缀 - 标题”的形式保存在清单中，便于按分类排序；显示内容不变。',
  'editor.panel_layout': '布局与显示',
  'editor.layout': '布局',
  'editor.horizontal': '水平',
  'editor.vertical': '垂直',
  'editor.show_name': '显示标题和副标题',
  'editor.show_name_desc': '关闭后卡片只显示图标。',
  'editor.colorize': '在清单中时为背景着色',
  'editor.colorize_desc': '用开启颜色为整张卡片添加淡淡的底色。',
  'editor.panel_icons': '图标与颜色',
  'editor.off_state': '关闭状态',
  'editor.off_icon': '关闭图标',
  'editor.off_color': '关闭颜色',
  'editor.pick_off_color': '选择关闭颜色',
  'editor.on_state': '开启状态',
  'editor.on_icon': '开启图标',
  'editor.on_color': '开启颜色',
  'editor.pick_on_color': '选择开启颜色',
  'editor.color_hint': '使用 HA 颜色名称（{names}...）以跟随主题，或使用 {hex} 值。',
  'editor.panel_behavior': '行为',
  'editor.enable_quantity': '启用数量',
  'editor.enable_quantity_desc': '显示 + / - 按钮，记录此项目需要多少。',
  'editor.quantity_step': '数量步长',
  'editor.quantity_step_helper': '每次按 +/- 的变化量',
  'editor.quantity_max': '最大数量',
  'editor.quantity_max_helper': '可选上限',
  'editor.keep_zero': '数量为零时保留项目',
  'editor.keep_zero_desc': '将项目保留为“名称 (0)”而不是删除，并始终在括号中显示数量。',
  'editor.hold_action': '长按操作',
  'editor.hold_remove': '移除项目（默认）',
  'editor.hold_more_info': '打开更多信息',
  'editor.hold_none': '无',
  'editor.haptic': '触感反馈',
  'editor.haptic_desc': '点按和长按时短暂振动（仅限移动设备）。',
  'editor.undo': '撤销按钮',
  'editor.undo_desc': '移除项目后，在卡片上短暂显示撤销按钮。',
  'editor.add_variant': '添加种类',
  'editor.variant_name': '种类名称',
  'editor.move_up': '上移',
  'editor.move_down': '下移',
  'editor.image_and_icon': '图片和图标',
  'editor.remove_variant': '移除种类',
  'editor.image_url': '图片网址',
  'editor.icon': '图标',
  'editor.variant_name_required': '请输入种类名称。',
  'editor.variant_name_unique': '种类名称不能重复。',

  'catalog_editor.panel_catalog': '目录',
  'catalog_editor.catalog_sensor': '目录传感器',
  'catalog_editor.catalog_attribute': '目录属性（可选）',
  'catalog_editor.edit_products': '编辑商品',
  'catalog_editor.starter': '入门 JSON',
  'catalog_editor.starter_title': '下载入门目录',
  'catalog_editor.setup_guide': '设置指南',
  'catalog_editor.todo_list': '待办事项清单',
  'catalog_editor.max_columns': '最大列数',
  'catalog_editor.columns': '列数',
  'catalog_editor.fixed_columns': '固定列数',
  'catalog_editor.use_attribute': '使用属性：{name}',
  'catalog_editor.use_category_attributes': '使用分类属性',
  'catalog_editor.no_sensor': '未选择目录传感器。',
  'catalog_editor.source_summary': '{categories}，{products}',
  'catalog_editor.source_categories_other': '{count} 个分类',
  'catalog_editor.source_products_other': '{count} 个商品',
  'catalog_editor.no_categories_found': '在此来源中找不到分类列表。',
  'catalog_editor.panel_display': '显示',
  'catalog_editor.all_categories': '所有分类',
  'catalog_editor.categories': '分类',
  'catalog_editor.product_order': '商品顺序',
  'catalog_editor.order_catalog': '与目录一致',
  'catalog_editor.order_name': '按名称',
  'catalog_editor.show_category_tabs': '分类标签页',
  'catalog_editor.show_search': '搜索',
  'catalog_editor.show_item_count': '项目数量',
  'catalog_editor.show_list_button': '购物清单按钮',
  'catalog_editor.show_add_button': '添加项目按钮',
  'catalog_editor.show_suggested': '“建议”筛选',
  'catalog_editor.missing_products': '不在目录中的商品',
  'catalog_editor.missing_bottom': '显示在“全部”底部',
  'catalog_editor.missing_suggested': '随“建议”筛选显示',
  'catalog_editor.missing_button': '工具栏按钮',
  'catalog_editor.missing_hidden': '隐藏',
  'catalog_editor.panel_store_order': '商店顺序',
  'catalog_editor.store_sort': '清单排序依据',
  'catalog_editor.sort_categories': '分类',
  'catalog_editor.sort_items': '项目',
  'catalog_editor.show_sort_button': '排序按钮',
  'catalog_editor.auto_sort': '添加项目时自动排序',
  'catalog_editor.walk_order': '逛店顺序',
  'catalog_editor.use_catalog_order': '使用目录顺序',
  'catalog_editor.use_learned_order': '使用学习到的顺序',
  'catalog_editor.trips_other': '{count} 次购物',
  'catalog_editor.learned_applied': '正在使用从最近 {trips}中学习到的顺序。',
  'catalog_editor.learned_offer': '根据您最近 {trips}中勾选项目的顺序学习到：{order}。',
  'catalog_editor.order_hint_items': '项目按此顺序排列。除非拆分分类，否则分类内的商品按目录顺序排列。',
  'catalog_editor.order_hint_categories': '项目按此顺序分组，并在每个分类内保持当前顺序。拆分分类可单独安排其中的商品。',
  'catalog_editor.order_picker': '要添加的分类或商品',
  'catalog_editor.order_picker_placeholder': '选择分类或商品',
  'catalog_editor.entry_category_other': '分类 \u00b7 {count} 个商品',
  'catalog_editor.entry_product': '商品 \u00b7 {category}',
  'catalog_editor.entry_unknown': '不在目录中',
  'catalog_editor.move_up': '上移 {name}',
  'catalog_editor.move_down': '下移 {name}',
  'catalog_editor.split': '将 {name} 拆分为商品',
  'catalog_editor.remove': '移除 {name}',
  'catalog_editor.panel_defaults': '商品默认设置',
  'catalog_editor.image_base': '图片基础路径',
  'catalog_editor.quantity_controls': '数量控件',
  'catalog_editor.quantity_max': '最大数量',
  'catalog_editor.keep_zero': '数量为零时保留项目',

  'products_editor.loading': '正在加载商品...',
  'products_editor.file_error': '{error} 请修正文件，然后重新打开编辑器。',
  'products_editor.load_failed': '无法加载目录。',
  'products_editor.category_required': '请输入分类名称。',
  'products_editor.category_unique': '分类名称不能重复。',
  'products_editor.title_required': '请输入标题。',
  'products_editor.back_to_products': '返回商品列表',
  'products_editor.discard': '放弃更改',
  'products_editor.save': '保存商品',
  'products_editor.all_products': '所有商品',
  'products_editor.card_settings': '卡片设置',
  'products_editor.edit_product': '编辑商品',
  'products_editor.title': '商品',
  'products_editor.title_named': '商品：{title}',
  'products_editor.saved_to': '保存在配置文件夹中的 {path}。',
  'products_editor.category_name': '分类名称',
  'products_editor.delete_category': '删除分类',
  'products_editor.delete_category_confirm_other': '删除“{name}”及其 {count} 个商品？',
  'products_editor.this_category': '此分类',
  'products_editor.add_product': '添加商品',
  'products_editor.no_categories': '还没有分类。',
  'products_editor.add_category': '添加分类',
  'products_editor.candidates_title': '买过但不在目录中',
  'products_editor.candidates_hint': '在不同的日子勾选过、但还不是商品的项目。',
  'products_editor.dismiss': '忽略 {name}',
  'products_editor.unnamed_category': '未命名分类',
  'products_editor.add_new_product': '添加为新商品',
  'products_editor.dismiss_failed': '无法忽略 {name}。',
  'products_editor.untitled_product': '无标题商品',
  'products_editor.variant_count_other': '{count} 个种类',
  'products_editor.edit': '编辑 {name}',
  'products_editor.delete_product': '删除商品',
  'products_editor.move_category_up': '上移分类',
  'products_editor.move_category_down': '下移分类',
  'products_editor.move_product_up': '上移商品',
  'products_editor.move_product_down': '下移商品',
  'products_editor.category': '分类',
  'products_editor.saving': '正在保存...',
  'products_editor.fix_problems_other': '请先修正 {count} 个问题再保存。',
  'products_editor.unsaved': '有未保存的更改',
  'products_editor.all_saved': '所有更改已保存',
  'products_editor.reload': '重新加载',
  'products_editor.conflict': '您打开目录后，它在其他地方被更改了。请重新加载以获取最新版本；此处未保存的更改将会丢失。',
  'products_editor.save_failed': '无法保存目录。',
  'products_editor.discard_confirm': '放弃未保存的商品更改？',
};

// Chinese (Traditional). See en.js for the key structure. Chinese has one form for every count.
var zhHant = {
  'card.loading_list': '正在載入清單...',
  'card.refresh_list': '重新整理清單',
  'card.refresh_failed': '無法重新整理清單。',
  'card.decrease_quantity': '減少數量',
  'card.increase_quantity': '增加數量',
  'card.quantity': '數量：{count}',
  'card.toggle_types': '顯示或隱藏種類',
  'card.wait_reconnect': '請等待待辦事項列表重新連線。',
  'card.update_failed': '無法更新待辦事項列表。',

  'undo.restoring': '正在還原項目...',
  'undo.removed_item': '已移除 {name}',
  'undo.removed_items': '已移除 {count} 個項目',
  'undo.label': '復原：{message}',
  'undo.failed': '無法復原移除的項目。',

  'store.disconnected': '已與 Home Assistant 中斷連線。',
  'store.entity_not_found': '找不到實體：{entity}',
  'store.list_unavailable': '待辦事項列表無法使用。',
  'store.live_unavailable': '即時更新無法使用。正在重新連線...',
  'store.live_reconnecting': '即時更新正在重新連線...',
  'store.invalid_list': 'Home Assistant 傳回的待辦事項列表無效。',
  'store.refresh_retrying': '無法重新整理待辦事項列表。正在重試...',
  'store.wait_reconnect': '請等待待辦事項列表重新連線。',
  'store.undo_changed': '移除後清單已有變更。復原不會覆寫現有項目。',
  'store.undo_no_quantities': '此清單已不再支援還原項目數量。',
  'store.undo_no_restore': '此清單不支援還原已移除的項目。',
  'store.undo_no_descriptions': '此清單已不再支援還原項目說明。',
  'store.undo_no_due_dates': '此清單已不再支援還原項目到期日。',
  'store.undo_connection_changed': '清單連線已變更。請先重新整理，再嘗試復原。',
  'store.sort_connection_changed': '排序期間清單連線已變更。',
  'store.update_connection_changed': '更新期間清單連線已變更。',
  'store.request_rejected': 'Home Assistant 拒絕了這項請求。',
  'store.update_failed_other': '無法更新 {count} 個項目。{detail}',
  'store.update_unconfirmed': '更新尚未確認。請先重新整理清單，再重試。',

  'catalog.default_title': '購物',
  'catalog.region': '購物目錄',
  'catalog.shopping_list': '購物清單',
  'catalog.unavailable': '商品目錄無法使用。',
  'catalog.add_item_to_list': '新增項目至購物清單',
  'catalog.open_list': '開啟購物清單',
  'catalog.hide_list': '隱藏購物清單',
  'catalog.close_list': '關閉購物清單',
  'catalog.loading_list': '正在載入購物清單...',
  'catalog.open_list_failed': '無法開啟購物清單。{detail}',
  'catalog.card_helpers_unavailable': 'Home Assistant 面板輔助工具無法使用。',
  'catalog.todo_card_not_created': 'Home Assistant 未能建立待辦事項列表面板。',
  'catalog.todo_card_timeout': '載入 Home Assistant 待辦事項列表面板逾時。',
  'catalog.retry_list': '重新載入購物清單',
  'catalog.refresh_list': '重新整理購物清單',
  'catalog.search_label': '搜尋目錄',
  'catalog.search_placeholder': '搜尋商品',
  'catalog.clear_search': '清除搜尋',
  'catalog.on_list': '在清單中',
  'catalog.suggested': '建議',
  'catalog.suggested_hint': '您通常在這個時候購買的商品',
  'catalog.categories': '商品分類',
  'catalog.all': '全部',
  'catalog.sort': '依商店順序排列清單',
  'catalog.sorting': '正在排序清單...',
  'catalog.sorted': '清單已依商店順序排列',
  'catalog.sort_wait_reconnect': '請等待購物清單重新連線。',
  'catalog.sort_busy': '請等待目前的更新完成，然後再次排序。',
  'catalog.sort_moved_other': '已依商店順序移動 {count} 個項目。',
  'catalog.sort_unchanged': '清單已經是商店順序。',
  'catalog.sort_failed': '無法排序清單。{detail}',
  'catalog.add_input': '要新增的項目',
  'catalog.add_placeholder': '新增至購物清單',
  'catalog.add_submit': '新增項目',
  'catalog.add_close': '關閉新增項目',
  'catalog.add_suggestions': '建議',
  'catalog.add_suggestion': '新增 {name}',
  'catalog.add_unsupported': '此清單不支援新增項目。',
  'catalog.add_wait_reconnect': '請等待購物清單重新連線。',
  'catalog.add_pending': '此項目仍在更新中。',
  'catalog.adding': '正在新增項目...',
  'catalog.update_unsupported': '此清單不支援更新現有項目。',
  'catalog.added': '已新增 {name}。',
  'catalog.already_on_list': '此項目已在清單中。',
  'catalog.add_failed': '無法新增項目。',
  'catalog.empty_categories': '所選分類中沒有商品。',
  'catalog.empty': '商品目錄是空的。',
  'catalog.empty_suggested': '目前沒有建議。勾選已購買的商品後，建議就會逐漸出現。',
  'catalog.empty_on_list': '目錄中沒有符合所選篩選條件的商品。',
  'catalog.empty_search': '沒有符合搜尋條件的商品。',
  'catalog.suggestion': '建議：您通常{frequency}購買，{since}',
  'catalog.suggestion_daily': '每天',
  'catalog.suggestion_weekly': '每週',
  'catalog.suggestion_every_other': '每 {count} 天',
  'catalog.suggestion_since_other': '上次購買是 {count} 天前',
  'catalog.missing_title': '尚未加入目錄',
  'catalog.missing_hint': '您在不同的日子勾選過這些項目，但它們還不是目錄中的商品。',
  'catalog.missing_new': '{count} 個新項目',
  'catalog.missing_toggle_other': '{count} 個商品不在目錄中',
  'catalog.missing_bought_other': '已購買 {count} 次，最近一次是 {date}',
  'catalog.add_to_list': '新增至清單',
  'catalog.add_to_catalog': '新增至目錄',
  'catalog.dont_suggest': '不再建議',
  'catalog.stop_suggesting': '不再建議 {name}',
  'catalog.stop_suggesting_confirm': '不再建議 {name}？它不會再出現在這裡。',
  'catalog.add_as_variant': '以 {variant} 新增至 {title}',
  'catalog.added_to': '已新增至 {title}。',
  'catalog.category_for': '{name} 的分類',
  'catalog.choose_category': '選擇分類',
  'catalog.add': '新增',
  'catalog.cancel': '取消',
  'catalog.adding_to_catalog': '正在新增至目錄...',
  'catalog.request_failed': '發生錯誤，請再試一次。',

  'editor.card_mode': '面板模式',
  'editor.mode_single': '單一項目',
  'editor.mode_catalog': '目錄',
  'editor.no_todo_title': '找不到待辦事項列表。',
  'editor.no_todo_text': '此面板需要待辦事項列表實體才能使用。',
  'editor.learn_more': '瞭解更多',
  'editor.panel_content': '內容',
  'editor.todo_entity': '待辦事項列表實體',
  'editor.title': '標題',
  'editor.subtitle': '副標題',
  'editor.variants': '種類',
  'editor.types_sort': '種類排序',
  'editor.sort_as_listed': '依列出的順序',
  'editor.sort_asc': '依名稱遞增 (A-Z)',
  'editor.sort_desc': '依名稱遞減 (Z-A)',
  'editor.image_url_optional': '圖片網址（選填）',
  'editor.image_url_placeholder': '/local/... 或 https://...',
  'editor.image_base_optional': '圖片基本路徑（選填）',
  'editor.image_hint': '在上方上傳圖片或貼上網址。也可以設定基本路徑，面板會依標題嘗試 {file} 的多種寫法（連字號、底線、空格、連寫）。',
  'editor.list_prefix_optional': '清單前置文字（選填）',
  'editor.list_prefix_placeholder': '例如：乳製品',
  'editor.list_prefix_helper': '以「前置文字 - 標題」的形式儲存在清單中，方便依分類排序；顯示內容不變。',
  'editor.panel_layout': '版面配置與顯示',
  'editor.layout': '版面配置',
  'editor.horizontal': '水平',
  'editor.vertical': '垂直',
  'editor.show_name': '顯示標題和副標題',
  'editor.show_name_desc': '關閉後面板只顯示圖示。',
  'editor.colorize': '在清單中時為背景上色',
  'editor.colorize_desc': '以開啟顏色為整個面板加上淡淡的底色。',
  'editor.panel_icons': '圖示與顏色',
  'editor.off_state': '關閉狀態',
  'editor.off_icon': '關閉圖示',
  'editor.off_color': '關閉顏色',
  'editor.pick_off_color': '選擇關閉顏色',
  'editor.on_state': '開啟狀態',
  'editor.on_icon': '開啟圖示',
  'editor.on_color': '開啟顏色',
  'editor.pick_on_color': '選擇開啟顏色',
  'editor.color_hint': '使用 HA 顏色名稱（{names}...）以配合主題，或使用 {hex} 值。',
  'editor.panel_behavior': '行為',
  'editor.enable_quantity': '啟用數量',
  'editor.enable_quantity_desc': '顯示 + / - 按鈕，記錄此項目需要多少。',
  'editor.quantity_step': '數量間距',
  'editor.quantity_step_helper': '每次按 +/- 的變化量',
  'editor.quantity_max': '數量上限',
  'editor.quantity_max_helper': '選填的上限',
  'editor.keep_zero': '數量為零時保留項目',
  'editor.keep_zero_desc': '將項目保留為「名稱 (0)」而不是刪除，並一律在括號中顯示數量。',
  'editor.hold_action': '長按動作',
  'editor.hold_remove': '移除項目（預設）',
  'editor.hold_more_info': '開啟更多資訊',
  'editor.hold_none': '無',
  'editor.haptic': '觸覺回饋',
  'editor.haptic_desc': '點按和長按時短暫震動（僅限行動裝置）。',
  'editor.undo': '復原按鈕',
  'editor.undo_desc': '移除項目後，在面板上短暫顯示復原按鈕。',
  'editor.add_variant': '新增種類',
  'editor.variant_name': '種類名稱',
  'editor.move_up': '上移',
  'editor.move_down': '下移',
  'editor.image_and_icon': '圖片和圖示',
  'editor.remove_variant': '移除種類',
  'editor.image_url': '圖片網址',
  'editor.icon': '圖示',
  'editor.variant_name_required': '請輸入種類名稱。',
  'editor.variant_name_unique': '種類名稱不能重複。',

  'catalog_editor.panel_catalog': '目錄',
  'catalog_editor.catalog_sensor': '目錄感測器',
  'catalog_editor.catalog_attribute': '目錄屬性（選填）',
  'catalog_editor.edit_products': '編輯商品',
  'catalog_editor.starter': '入門 JSON',
  'catalog_editor.starter_title': '下載入門目錄',
  'catalog_editor.setup_guide': '設定指南',
  'catalog_editor.todo_list': '待辦事項列表',
  'catalog_editor.max_columns': '欄數上限',
  'catalog_editor.columns': '欄數',
  'catalog_editor.fixed_columns': '固定欄數',
  'catalog_editor.use_attribute': '使用屬性：{name}',
  'catalog_editor.use_category_attributes': '使用分類屬性',
  'catalog_editor.no_sensor': '尚未選擇目錄感測器。',
  'catalog_editor.source_summary': '{categories}，{products}',
  'catalog_editor.source_categories_other': '{count} 個分類',
  'catalog_editor.source_products_other': '{count} 個商品',
  'catalog_editor.no_categories_found': '在此來源中找不到分類列表。',
  'catalog_editor.panel_display': '顯示',
  'catalog_editor.all_categories': '所有分類',
  'catalog_editor.categories': '分類',
  'catalog_editor.product_order': '商品順序',
  'catalog_editor.order_catalog': '與目錄相同',
  'catalog_editor.order_name': '依名稱',
  'catalog_editor.show_category_tabs': '分類分頁',
  'catalog_editor.show_search': '搜尋',
  'catalog_editor.show_item_count': '項目數量',
  'catalog_editor.show_list_button': '購物清單按鈕',
  'catalog_editor.show_add_button': '新增項目按鈕',
  'catalog_editor.show_suggested': '「建議」篩選',
  'catalog_editor.missing_products': '不在目錄中的商品',
  'catalog_editor.missing_bottom': '顯示在「全部」底部',
  'catalog_editor.missing_suggested': '隨「建議」篩選顯示',
  'catalog_editor.missing_button': '工具列按鈕',
  'catalog_editor.missing_hidden': '隱藏',
  'catalog_editor.panel_store_order': '商店順序',
  'catalog_editor.store_sort': '清單排序依據',
  'catalog_editor.sort_categories': '分類',
  'catalog_editor.sort_items': '項目',
  'catalog_editor.show_sort_button': '排序按鈕',
  'catalog_editor.auto_sort': '新增項目時自動排序',
  'catalog_editor.walk_order': '逛店順序',
  'catalog_editor.use_catalog_order': '使用目錄順序',
  'catalog_editor.use_learned_order': '使用學習到的順序',
  'catalog_editor.trips_other': '{count} 次購物',
  'catalog_editor.learned_applied': '正在使用從最近 {trips}中學習到的順序。',
  'catalog_editor.learned_offer': '根據您最近 {trips}中勾選項目的順序學習到：{order}。',
  'catalog_editor.order_hint_items': '項目依此順序排列。除非拆分分類，否則分類內的商品會依目錄順序排列。',
  'catalog_editor.order_hint_categories': '項目依此順序分組，並在每個分類內維持目前的順序。拆分分類可個別安排其中的商品。',
  'catalog_editor.order_picker': '要新增的分類或商品',
  'catalog_editor.order_picker_placeholder': '選擇分類或商品',
  'catalog_editor.entry_category_other': '分類 \u00b7 {count} 個商品',
  'catalog_editor.entry_product': '商品 \u00b7 {category}',
  'catalog_editor.entry_unknown': '不在目錄中',
  'catalog_editor.move_up': '上移 {name}',
  'catalog_editor.move_down': '下移 {name}',
  'catalog_editor.split': '將 {name} 拆分為商品',
  'catalog_editor.remove': '移除 {name}',
  'catalog_editor.panel_defaults': '商品預設值',
  'catalog_editor.image_base': '圖片基本路徑',
  'catalog_editor.quantity_controls': '數量控制項',
  'catalog_editor.quantity_max': '數量上限',
  'catalog_editor.keep_zero': '數量為零時保留項目',

  'products_editor.loading': '正在載入商品...',
  'products_editor.file_error': '{error} 請修正檔案，然後重新開啟編輯器。',
  'products_editor.load_failed': '無法載入目錄。',
  'products_editor.category_required': '請輸入分類名稱。',
  'products_editor.category_unique': '分類名稱不能重複。',
  'products_editor.title_required': '請輸入標題。',
  'products_editor.back_to_products': '返回商品列表',
  'products_editor.discard': '捨棄變更',
  'products_editor.save': '儲存商品',
  'products_editor.all_products': '所有商品',
  'products_editor.card_settings': '面板設定',
  'products_editor.edit_product': '編輯商品',
  'products_editor.title': '商品',
  'products_editor.title_named': '商品：{title}',
  'products_editor.saved_to': '儲存在設定資料夾中的 {path}。',
  'products_editor.category_name': '分類名稱',
  'products_editor.delete_category': '刪除分類',
  'products_editor.delete_category_confirm_other': '刪除「{name}」及其 {count} 個商品？',
  'products_editor.this_category': '此分類',
  'products_editor.add_product': '新增商品',
  'products_editor.no_categories': '還沒有分類。',
  'products_editor.add_category': '新增分類',
  'products_editor.candidates_title': '買過但不在目錄中',
  'products_editor.candidates_hint': '在不同的日子勾選過、但還不是商品的項目。',
  'products_editor.dismiss': '忽略 {name}',
  'products_editor.unnamed_category': '未命名分類',
  'products_editor.add_new_product': '新增為新商品',
  'products_editor.dismiss_failed': '無法忽略 {name}。',
  'products_editor.untitled_product': '無標題商品',
  'products_editor.variant_count_other': '{count} 個種類',
  'products_editor.edit': '編輯 {name}',
  'products_editor.delete_product': '刪除商品',
  'products_editor.move_category_up': '上移分類',
  'products_editor.move_category_down': '下移分類',
  'products_editor.move_product_up': '上移商品',
  'products_editor.move_product_down': '下移商品',
  'products_editor.category': '分類',
  'products_editor.saving': '正在儲存...',
  'products_editor.fix_problems_other': '請先修正 {count} 個問題再儲存。',
  'products_editor.unsaved': '有未儲存的變更',
  'products_editor.all_saved': '所有變更皆已儲存',
  'products_editor.reload': '重新載入',
  'products_editor.conflict': '您開啟目錄後，它在其他地方被變更了。請重新載入以取得最新版本；此處未儲存的變更將會遺失。',
  'products_editor.save_failed': '無法儲存目錄。',
  'products_editor.discard_confirm': '捨棄未儲存的商品變更？',
};

// Keyed by lowercase language code.
const TRANSLATIONS = {
  en, da, de, es, fr, he, it, nl, pl, pt, 'pt-br': ptBR, sv, zh: zhHans, 'zh-hans': zhHans, 'zh-hant': zhHant,
};

// The user's Home Assistant language: the profile setting, then the server language.
function cardLanguage(hass) {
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
function localize(hass, key, values = {}) {
  const language = resolveLanguage(cardLanguage(hass));
  const table = TRANSLATIONS[language];
  const tableKey = pluralKey(table, key, language, values.count);
  const englishKey = pluralKey(en, key, 'en', values.count);
  const text = table[tableKey] ?? table[key] ?? en[englishKey] ?? en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
}

// Static markup carries its English text plus data-l10n (text), data-l10n-label (aria-label and title)
// or data-l10n-placeholder keys, so it can be translated in place once hass is known.
function localizeElements(root, hass) {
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
const escapeHtml$1 = text => String(text).replace(/[&<>"']/g, char => ESCAPES[char]);

// For HTML templates: the text is escaped, then `markup` values (such as <code> snippets) are inserted as HTML.
function localizeHtml(hass, key, values = {}, markup = {}) {
  const tokens = Object.fromEntries(Object.keys(markup).map((name, index) => [name, `\u0001${index}\u0001`]));
  let text = escapeHtml$1(localize(hass, key, { ...values, ...tokens }));
  Object.entries(markup).forEach(([, html], index) => { text = text.replace(`\u0001${index}\u0001`, html); });
  return text;
}

const stores = new WeakMap();
const UNDO_TIMEOUT = 10000;
const SORT_KEY = '\u0000sort';

function getTodoStore(hass, entityId) {
  const connection = hass.connection;
  let entities = stores.get(connection);
  if (!entities) {
    entities = new Map();
    stores.set(connection, entities);
  }
  let store = entities.get(entityId);
  if (!store) {
    store = new TodoStore(hass, entityId, () => {
      if (entities.get(entityId) === store) entities.delete(entityId);
    });
    entities.set(entityId, store);
  }
  store.updateHass(hass);
  return store;
}

class TodoStore {
  constructor(hass, entityId, onDispose) {
    this.connection = hass.connection;
    this.entityId = entityId;
    this.hass = hass;
    this.items = null;
    this.status = 'loading';
    this.error = null;
    this.pending = new Set();
    this.listeners = new Set();
    this.closed = false;
    this._onDispose = onDispose;
    this._generation = 0;
    this._revision = 0;
    this._writeRevision = 0;
    this._confirmedWriteRevision = -1;
    this._subscription = null;
    this._request = null;
    this._retryTimer = null;
    this._retryDelay = 0;
    this._allItems = [];
    this._undo = null;
    this._undoBusy = false;
    this._undoTimer = null;
    this._undoExpired = false;
    this._operationSequence = 0;
    this._undoSequence = 0;
    this._availability = this._availabilityError();
    if (this._availability) {
      this.status = 'unavailable';
      this.error = this._availability;
    }
  }

  get snapshot() {
    return {
      items: this.items, status: this.status, error: this.error, pending: new Set(this.pending),
      undo: this._undo ? {
        id: this._undo.id, count: this._undo.records.length,
        keys: this._undo.records.map(record => record.key),
        summary: this._undo.records[0].item.summary, busy: this._undoBusy,
      } : null,
    };
  }

  get ready() {
    return !this.closed && !this._availability && this.items !== null && this.status === 'ready';
  }

  _availabilityError() {
    if (this.hass.connected === false) return localize(this.hass, 'store.disconnected');
    const entity = this.hass.states?.[this.entityId];
    if (!entity) return localize(this.hass, 'store.entity_not_found', { entity: this.entityId });
    if (entity.state === 'unavailable' || entity.state === 'unknown') return localize(this.hass, 'store.list_unavailable');
    return null;
  }

  updateHass(hass) {
    this.hass = hass;
    const availability = this._availabilityError();
    if (availability === this._availability) return;
    this._availability = availability;
    this._generation++;
    this._request = null;
    this._confirmedWriteRevision = -1;
    this._stopSubscription();
    this._clearRetry();
    this.status = availability ? 'unavailable' : 'loading';
    this.error = availability;
    if (!availability) this._startSubscription();
    this._notify();
  }

  subscribe(listener) {
    if (this.closed) throw new Error('The list subscription has closed.');
    this.listeners.add(listener);
    this._deliver(listener);
    this._startSubscription();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size) return;
      this._stopSubscription();
      this._clearRetry();
      if (!this.pending.size) this._dispose();
    };
  }

  _deliver(listener) {
    try { listener(this.snapshot); }
    catch (error) { console.error('Shopping List Card listener error', error); }
  }

  _notify() {
    for (const listener of this.listeners) this._deliver(listener);
  }

  _current(generation) {
    return !this.closed && !this._availability && this._generation === generation;
  }

  _startSubscription() {
    if (this.closed || this._availability || !this.listeners.size || this._subscription) return;
    const attempt = { generation: this._generation, unsubscribe: null, received: false };
    this._subscription = attempt;
    const current = () => this._current(attempt.generation) && this._subscription === attempt;
    const failed = () => {
      if (!current()) return;
      this._subscription = null;
      this.status = 'reconnecting';
      this.error = localize(this.hass, 'store.live_unavailable');
      this._scheduleRetry();
      this._notify();
      void this._fetch().catch(() => {});
    };
    try {
      const pending = this.connection.subscribeMessage(message => {
        if (!current() || !Array.isArray(message?.items)) return;
        attempt.received = true;
        this._setItems(message.items);
        this._revision++;
        this.status = 'ready';
        this.error = null;
        this._clearRetry();
        this._notify();
      }, { type: 'todo/item/subscribe', entity_id: this.entityId });
      Promise.resolve(pending).then(unsubscribe => {
        if (current()) attempt.unsubscribe = unsubscribe;
        else this._unsubscribe(unsubscribe);
      }).catch(failed);
    } catch { failed(); }
  }

  _activeItems(items) {
    return items.filter(item => item?.status === 'needs_action' && typeof item.summary === 'string');
  }

  _setItems(items) {
    // Subscriptions send unset fields as null; todo/item/list omits them.
    this._allItems = items.filter(item => typeof item?.summary === 'string')
      .map(item => Object.fromEntries(Object.entries(item).filter(([, value]) => value != null)));
    this.items = this._activeItems(this._allItems);
  }

  _unsubscribe(unsubscribe) {
    try { Promise.resolve(unsubscribe?.()).catch(() => {}); }
    catch {}
  }

  _stopSubscription() {
    const attempt = this._subscription;
    this._subscription = null;
    if (attempt?.unsubscribe) this._unsubscribe(attempt.unsubscribe);
  }

  _scheduleRetry() {
    if (this._retryTimer || this.closed || this._availability || !this.listeners.size) return;
    this._retryDelay = this._retryDelay ? Math.min(this._retryDelay * 2, 30000) : 2000;
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      this._startSubscription();
      void this._fetch().catch(() => {});
    }, this._retryDelay);
  }

  _clearRetry() {
    if (this._retryTimer) clearTimeout(this._retryTimer);
    this._retryTimer = null;
    this._retryDelay = 0;
  }

  async _fetch(minimumWriteRevision = 0) {
    if (!this._current(this._generation)) throw new Error(this.error || localize(this.hass, 'store.list_unavailable'));
    if (this._request) {
      if (this._request.writeRevision >= minimumWriteRevision) return this._request.promise;
      await this._request.promise.catch(() => {});
      if (this._confirmedWriteRevision >= minimumWriteRevision) return this.items;
      return this._fetch(minimumWriteRevision);
    }
    const request = {
      generation: this._generation, revision: this._revision,
      writeRevision: this._writeRevision, promise: null,
    };
    this._request = request;
    request.promise = (async () => {
      try {
        const result = await this.hass.callWS({ type: 'todo/item/list', entity_id: this.entityId });
        if (!this._current(request.generation)) return this.items;
        if (!Array.isArray(result?.items)) throw new Error(localize(this.hass, 'store.invalid_list'));
        this._confirmedWriteRevision = Math.max(this._confirmedWriteRevision, request.writeRevision);
        if (request.revision === this._revision) {
          this._setItems(result.items);
          this._revision++;
          this.status = this._subscription?.received ? 'ready' : 'reconnecting';
          this.error = this.status === 'ready' ? null : localize(this.hass, 'store.live_reconnecting');
          if (this.status === 'ready') this._clearRetry();
          this._notify();
        }
        return this.items;
      } catch (error) {
        if (this._current(request.generation)) {
          this.status = 'error';
          this.error = localize(this.hass, 'store.refresh_retrying');
          this._scheduleRetry();
          this._notify();
        }
        throw error;
      } finally {
        if (this._request === request) this._request = null;
      }
    })();
    return request.promise;
  }

  refresh() {
    if (!this._subscription) {
      this._clearRetry();
      this._startSubscription();
    }
    return this._fetch();
  }

  _removalRecord(action) {
    if (action.service !== 'remove_item' && !action.undoRemoval) return null;
    const item = this.items.find(item => item.uid === action.data.item || item.summary === action.data.item);
    if (!item || !action.key) return null;
    return {
      key: action.key, item: { ...item },
      ...(action.service === 'update_item' ? { after: action.data.rename } : {}),
    };
  }

  _rememberRemoval(actions, records, outcomes, sequence) {
    const confirmed = records.filter((record, index) => record
      && outcomes[index].status === 'fulfilled' && actions[index].confirmed(this.items)
      && (record.after !== undefined || !this._allItems.some(item => record.item.uid
        ? item.uid === record.item.uid : item.summary === record.item.summary)));
    if (!confirmed.length || sequence < this._undoSequence) return;
    this._undoSequence = sequence;
    this._undo = { id: sequence, records: confirmed };
    this._scheduleUndoExpiry();
  }

  _scheduleUndoExpiry() {
    clearTimeout(this._undoTimer);
    this._undoTimer = setTimeout(() => {
      this._undoTimer = null;
      if (this._undoBusy) this._undoExpired = true;
      else this.dismissUndo();
    }, UNDO_TIMEOUT);
  }

  _clearUndo() {
    clearTimeout(this._undoTimer);
    this._undoTimer = null;
    this._undoExpired = false;
    this._undo = null;
  }

  dismissUndo() {
    if (this._undoBusy) return;
    this._clearUndo();
    this._notify();
  }

  _restoreAction(record) {
    const features = this.hass.states?.[this.entityId]?.attributes?.supported_features;
    const supports = feature => features === undefined || (features & feature) !== 0;
    const changed = () => new Error(localize(this.hass, 'store.undo_changed'));
    if (record.after !== undefined) {
      const current = this._allItems.find(item => record.item.uid
        ? item.uid === record.item.uid : item.summary === record.after);
      if (!current || current.status !== 'needs_action' || current.summary !== record.after
        || current.description !== record.item.description || current.due !== record.item.due) throw changed();
      if (!supports(4)) throw new Error(localize(this.hass, 'store.undo_no_quantities'));
      return {
        key: record.key, record, service: 'update_item',
        data: { item: current.uid || current.summary, rename: record.item.summary },
        confirmed: items => items.some(item => (current.uid ? item.uid === current.uid : true)
          && item.summary === record.item.summary),
      };
    }
    if (matchItem(this.items, record.key, {}).present
      || (record.item.uid && this._allItems.some(item => item.uid === record.item.uid))) throw changed();
    if (!supports(1)) throw new Error(localize(this.hass, 'store.undo_no_restore'));
    const data = { item: record.item.summary };
    if (record.item.description != null) {
      if (!supports(64)) throw new Error(localize(this.hass, 'store.undo_no_descriptions'));
      data.description = record.item.description;
    }
    if (record.item.due != null) {
      const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(record.item.due);
      if (!supports(dateOnly ? 16 : 32)) throw new Error(localize(this.hass, 'store.undo_no_due_dates'));
      data[dateOnly ? 'due_date' : 'due_datetime'] = record.item.due;
    }
    return {
      key: record.key, record, service: 'add_item', data,
      confirmed: items => items.some(item => item.summary === record.item.summary),
    };
  }

  async undoLastRemoval(expectedId = this._undo?.id) {
    if (!this.ready) throw new Error(this.error || localize(this.hass, 'store.wait_reconnect'));
    if (!this._undo || this._undo.id !== expectedId || this._undoBusy || this.pending.size) return false;
    const batch = this._undo;
    const generation = this._generation;
    this._undoBusy = true;
    this._notify();
    let actions = [];
    try {
      if (this._request) await this._request.promise;
      await this._fetch();
      if (!this._current(generation)) throw new Error(localize(this.hass, 'store.undo_connection_changed'));
      actions = batch.records.map(record => this._restoreAction(record));
      return await this.execute(actions.map(action => action.key), () => actions, { isUndo: true });
    } finally {
      if (this._current(generation) && this._undo === batch) {
        const restored = new Set(actions.filter(action => action.confirmed(this.items)).map(action => action.record));
        batch.records = batch.records.filter(record => !restored.has(record));
        if (!batch.records.length || this._undoExpired) this._clearUndo();
      }
      this._undoBusy = false;
      this._notify();
      if (!this.listeners.size) this._dispose();
    }
  }

  get sorting() {
    return this.pending.has(SORT_KEY);
  }

  // Moves items one at a time, since each move is relative to the list after the previous one.
  async move(planSteps) {
    if (!this.ready) throw new Error(this.error || localize(this.hass, 'store.wait_reconnect'));
    if (this._undoBusy || this.pending.size) return null;
    const steps = planSteps(this.items);
    if (!steps.length) return 0;
    const generation = this._generation;
    const hass = this.hass;
    this.pending.add(SORT_KEY);
    this._notify();
    try {
      for (const step of steps) {
        if (!this._current(generation)) throw new Error(localize(this.hass, 'store.sort_connection_changed'));
        await hass.callWS({ type: 'todo/item/move', entity_id: this.entityId, ...step });
      }
      return steps.length;
    } catch (error) {
      if (this._current(generation)) await this._fetch(++this._writeRevision).catch(() => {});
      throw error;
    } finally {
      this.pending.delete(SORT_KEY);
      this._notify();
      if (!this.listeners.size) this._dispose();
    }
  }

  async execute(keys, createActions, { isUndo = false } = {}) {
    if (!this.ready) throw new Error(this.error || localize(this.hass, 'store.wait_reconnect'));
    if (this._undoBusy && !isUndo) return false;
    if (keys.some(key => this.pending.has(key))) return false;
    const actions = createActions(this.items).filter(Boolean);
    if (!actions.length) return false;
    const sequence = ++this._operationSequence;
    const removals = isUndo ? [] : actions.map(action => this._removalRecord(action));
    if (!isUndo && this._undo) {
      const records = this._undo.records.filter(record => !keys.includes(record.key));
      if (records.length) this._undo = { ...this._undo, records };
      else this._clearUndo();
    }
    const generation = this._generation;
    const hass = this.hass;
    const uniqueKeys = new Set(keys);
    for (const key of uniqueKeys) this.pending.add(key);
    this._notify();
    try {
      const outcomes = await Promise.allSettled(actions.map(action => Promise.resolve().then(() =>
        hass.callService('todo', action.service, { entity_id: this.entityId, ...action.data }))));
      if (!this._current(generation)) throw new Error(localize(hass, 'store.update_connection_changed'));
      const failures = outcomes.filter(outcome => outcome.status === 'rejected');
      const writeRevision = ++this._writeRevision;
      if (failures.length || !actions.every(action => action.confirmed(this.items))) {
        await this._fetch(writeRevision);
      }
      if (!this._current(generation)) throw new Error(localize(hass, 'store.update_connection_changed'));
      if (!isUndo) this._rememberRemoval(actions, removals, outcomes, sequence);
      if (failures.length) {
        const detail = failures[0].reason?.message || localize(hass, 'store.request_rejected');
        throw new Error(localize(hass, 'store.update_failed', { count: failures.length, detail }));
      }
      if (!actions.every(action => action.confirmed(this.items))) {
        this.status = 'error';
        this.error = localize(hass, 'store.update_unconfirmed');
        throw new Error(this.error);
      }
      return true;
    } finally {
      for (const key of uniqueKeys) this.pending.delete(key);
      this._notify();
      if (!this.listeners.size) this._dispose();
    }
  }

  _dispose() {
    if (this.listeners.size || this.pending.size || this._undoBusy) return;
    this.closed = true;
    this._clearUndo();
    this._generation++;
    this._stopSubscription();
    this._clearRetry();
    this._onDispose();
  }
}

const itemFields = [
  'title', 'subtitle', 'types', 'types_sort', 'image', 'image_base', 'list_prefix',
  'layout', 'show_name', 'enable_quantity', 'quantity_step', 'quantity_max',
  'remove_zero', 'on_icon', 'off_icon', 'on_color', 'off_color',
  'colorize_background', 'hold_action', 'haptic', 'show_undo',
];

function itemOptions(options) {
  return Object.fromEntries(itemFields.filter(field => Object.hasOwn(options, field)).map(field => [field, options[field]]));
}

function typeNames(types) {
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

function searchText(value) {
  return foldSpelling(value).normalize('NFKD').replace(/\p{Mark}/gu, '').toLocaleLowerCase();
}

function productDefaults(config) {
  return {
    layout: 'vertical', enable_quantity: true, ...(config.show_undo === false ? { show_undo: false } : {}),
    ...itemOptions(config.item_options || {}),
  };
}

function readCatalog(hass, config) {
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

function productOnList(product, items) {
  return product.names.some(name => matchItem(items, name, product.config).isOn);
}

function findCatalogSource(hass, entityId) {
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

const CARD_DEFAULTS = {
  DEFAULT_ON_ICON: 'mdi:check',
  DEFAULT_OFF_ICON: 'mdi:plus',
  DEFAULT_ON_COLOR: 'green',
  DEFAULT_OFF_COLOR: 'grey',
  COLOR_MAP: {
    red: '#F44336', pink: '#E91E63', purple: '#9C27B0',
    'deep-purple': '#673AB7', indigo: '#3F51B5',
    blue: '#2196F3', 'light-blue': '#03A9F4',
    cyan: '#00BCD4', teal: '#009688', green: '#4CAF50',
    lime: '#CDDC39', yellow: '#FFEB3B', amber: '#FFC107',
    orange: '#FF9800', brown: '#795548', grey: '#9E9E9E',
    'blue-grey': '#607D8B',
  },
};

const CARD_STYLES = `
      ha-card { position: relative; box-sizing: border-box; border-radius: var(--ha-card-border-radius,12px); box-shadow: var(--ha-card-box-shadow); overflow:hidden; background: var(--ha-card-background, var(--card-background-color)); }
      .card-undo { --undo-size: 24px; --undo-icon-size: 20px; --undo-radius: 5px; --undo-background: rgba(128,128,128,0.2); --undo-hover-background: rgba(128,128,128,0.4); position: absolute; z-index: 2; top: 15px; inset-inline-end: 8px; color: var(--primary-text-color); }
      ha-card:has(.types-mode) .card-undo { top: 16px; }
      .card-undo[hidden] { display: none; }
      ha-card.has-undo .card-container:not(.vertical-layout):not(.types-mode) { padding-inline-end: 40px; }
      ha-card.has-undo .types-header:not(.vertical-header) { padding-inline-end: 40px; }
      /* Vertical tiles: sit in the top corner, above the quantity buttons (which start at 30px). */
      ha-card.has-vertical-undo .card-undo { top: 6px; inset-inline-end: 6px; }
      .card-content { padding:0 !important; margin: -1px 0; }
      .card-container { display:flex; align-items:center; padding:10px 12px; gap:10px; cursor:pointer; transition:background-color .2s; box-sizing: border-box; outline: none; }
      .card-container:hover { background: var(--secondary-background-color) }
      .card-container:focus-visible { box-shadow: 0 0 0 2px var(--primary-color); }
      .card-container.is-updating { opacity: .6; cursor: wait; }
      .card-container.is-unavailable { opacity: .6; cursor: not-allowed; }
      .list-status:empty { display: none; }
      .list-status { padding: 8px; overflow-wrap: anywhere; }
      .refresh-list { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0; margin-inline-start: 4px; border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: pointer; vertical-align: middle; }
      .refresh-list:focus-visible { outline: 2px solid var(--primary-color); }
      .quantity-btn { cursor: pointer; }
      .quantity-btn:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }

      /* Icon-only mode */
      .card-container.vertical-layout.no-name { justify-content: center; height: 56px; }
      .card-container.vertical-layout.no-name .vertical-top-block { top: 50%; transform: translateY(-50%); }
      .card-container.vertical-layout.no-name .icon-wrapper.vertical-icon { width: 36px; height: 36px; }
      .card-container.vertical-layout.no-name .icon-wrapper.vertical-icon ha-icon { --mdc-icon-size: 22px; }
      .card-container.vertical-layout.no-name .image-wrapper.vertical-image { max-height: 36px; }
      .card-container.vertical-layout.no-name .image-wrapper.vertical-image img { max-height: 36px; }
      .card-container.vertical-layout.no-name .image-wrapper.vertical-image.image-error { width: 36px; height: 36px; }
      /* Horizontal no-name: keep icon at the start, quantity at the end */
      .card-container:not(.vertical-layout).no-name .quantity-controls { margin-inline-start: auto; }

      /* Vertical Layout */
      .card-container.vertical-layout { display: block; height: 120px; position: relative; }
      .vertical-top-block { position: absolute; top: 18px; left: 16px; right: 16px; display: flex; justify-content: center; }
      .vertical-layout .info-container { position: absolute; bottom: 12px; left: 16px; right: 16px; height: 40px; display: flex; flex-direction: column; justify-content: center; }

      .vertical-icon-container { display: flex; align-items: center; justify-content: center; gap: 8px; }

      .icon-wrapper { display:flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:50%; flex-shrink:0; position: relative; }
      .image-wrapper { position:relative; width:36px; height:36px; flex-shrink:0 }
      .image-wrapper img { width:100%; height:100%; object-fit:cover; border-radius:50% }
      .image-wrapper .icon-wrapper { position:absolute; top:0; left:0; width:100%; height:100%; display:none; }
      .image-wrapper.image-error .icon-wrapper { display:flex; }

      .icon-wrapper.vertical-icon { width: 48px; height: 48px; }
      .icon-wrapper.vertical-icon ha-icon { --mdc-icon-size: 28px; }

      .image-wrapper.vertical-image { width: auto; height: auto; max-height: 48px; position: relative; }
      .image-wrapper.vertical-image img { object-fit: contain; border-radius: 4px; width: auto; height: auto; max-width: 100%; max-height: 48px; }
      .image-wrapper.vertical-image.image-error { width: 48px; height: 48px; }
      .image-wrapper.vertical-image.image-error .icon-wrapper { position: static; }

      .info-container { flex-grow:1; overflow:hidden; min-width:0; }
      .primary { font-size:14px; font-weight:500; line-height:20px; color:var(--primary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .secondary { font-size:12px; font-weight:400; line-height:16px; color:var(--secondary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .vertical-layout .primary, .vertical-layout .secondary { text-align: center; }

      /* Quantity Controls */
      .quantity-controls { display:flex; align-items:center; gap:4px; flex-shrink:0 }
      .quantity { font-size:14px; font-weight:500; min-width:20px; text-align:center }
      .quantity-btn { width:24px; height:24px; background:rgba(128,128,128,0.2); border-radius:5px; display:flex; align-items:center; justify-content:center; transition: background-color 0.2s; }
      .quantity-btn:hover { background:rgba(128,128,128,0.4); }
      .quantity-btn ha-icon { --mdc-icon-size: 20px; }
      .quantity-badge { position: absolute; top: -4px; inset-inline-end: -4px; background-color: var(--primary-color); color: white; border-radius: 50%; width: 18px; height: 18px; font-size: 11px; display: flex; align-items: center; justify-content: center; font-weight: 500; border: 2px solid var(--card-background-color); }
      .quantity-btn-placeholder { width: 24px; height: 24px; flex-shrink: 0; }

      /* Types (variants) mode */
      .card-container.types-mode { display: block; padding: 0; cursor: default; container: shopping-variants / inline-size; }
      .card-container.types-mode:hover { background: transparent; }
      /* Types cards grow with their content; never inherit the fixed 120px
         height from the normal vertical-layout tile. */
      .card-container.types-mode.vertical-layout { height: auto; }
      .types-header { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto 24px; align-items: center; gap: 8px; height: 56px; position: relative; box-sizing: border-box; padding: 10px 12px; cursor: pointer; transition: background-color .2s; }
      .types-header > .info-container { grid-column: 2; grid-row: 1; }
      .types-header:hover { background: var(--secondary-background-color); }
      .types-header:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--primary-color) inset; }
      .types-header.is-updating { opacity: .6; pointer-events: none; }
      .types-header .header-quantity { grid-column: 3; grid-row: 1; width: 80px; flex-wrap: nowrap; }
      .types-header .header-quantity .quantity-btn { flex-shrink: 0; }
      .types-header .header-quantity .quantity { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .header-quantity-badge { display: none; top: 6px; inset-inline: 38px auto; width: auto; min-width: 18px; max-width: 44px; padding-inline: 2px; overflow: hidden; }
      .types-chevron { grid-column: 4; grid-row: 1; flex-shrink: 0; box-sizing: border-box; width: 24px; height: 24px; color: var(--secondary-text-color); transition: transform .25s ease, background-color .2s; cursor: pointer; border-radius: 50%; padding: 2px; }
      .types-chevron:hover { background: var(--divider-color); }
      .types-chevron:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--primary-color); }
      .card-container.types-mode.expanded .types-chevron { transform: rotate(180deg); }
      .types-list { max-height: 0; overflow: hidden; transition: max-height .3s ease; }
      .card-container.types-mode.expanded .types-list { max-height: 2000px; }

      /* Vertical types header: reuse the normal vertical-tile shape. The header
         is a fixed-height (120px) relative block with the icon absolutely
         positioned top-center, the name / subtitle bottom-center, and the
         chevron in the bottom end corner. The variant list expands below,
         exactly like the horizontal layout. */
      .types-header.vertical-header { display: block; height: 120px; position: relative; padding: 0 8px; cursor: default; }
      .types-header.vertical-header:hover { background: transparent; }
      .types-header.vertical-header .vertical-top-block { position: absolute; top: 18px; left: 16px; right: 16px; display: flex; justify-content: center; }
      .types-header.vertical-header .info-container { position: absolute; bottom: 12px; left: 16px; right: 16px; height: 40px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; }
      .types-header.vertical-header .primary,
      .types-header.vertical-header .secondary { text-align: center; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      /* Keep the subtitle clear of the bottom end chevron: symmetric padding
         keeps it centered while ellipsizing before it reaches the button. */
      .types-header.vertical-header .secondary { padding: 0 28px; box-sizing: border-box; }
      .types-header.vertical-header .types-chevron { position: absolute; bottom: 8px; inset-inline-end: 10px; --mdc-icon-size: 22px; opacity: .85; }
      .types-header.vertical-header .header-quantity { position: absolute; top: 30px; left: 16px; right: 16px; width: auto; justify-content: space-between; }
      .types-header.vertical-header .header-quantity .quantity { display: none; }
      .types-header.vertical-header .header-quantity-badge { display: flex; top: 14px; inset-inline-start: calc(50% + 10px); }
      .types-header.vertical-header.has-header-quantity .variant-count-badge { display: none; }
      .type-row, .base-item-row { display: flex; align-items: center; gap: 10px; min-height: 44px; box-sizing: border-box; padding-block: 7px; padding-inline: 14px 12px; cursor: pointer; border-top: 1px solid var(--divider-color); transition: background-color .2s; outline: none; }
      .base-item-row { display: none; }
      .type-row:hover, .base-item-row:hover { background: var(--secondary-background-color); }
      .type-row:focus-visible, .base-item-row:focus-visible { box-shadow: 0 0 0 2px var(--primary-color) inset; }
      .type-row.is-updating, .base-item-row.is-updating { opacity: .6; pointer-events: none; }
      .type-thumb { width: 28px; height: 28px; flex-shrink: 0; }
      .type-thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
      .type-thumb ha-icon { --mdc-icon-size: 28px; color: var(--secondary-text-color); }
      .type-thumb .type-image-fallback, .type-thumb.image-error img { display: none; }
      .type-thumb.image-error .type-image-fallback { display: inline-flex; }
      .type-name { flex: 1; min-width: 0; font-size: 14px; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .type-qty { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
      .type-indicator { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .type-indicator ha-icon { --mdc-icon-size: 20px; }
      .type-indicator.type-add ha-icon { color: var(--secondary-text-color); opacity: .45; }
         @container shopping-variants (max-width: 219px) {
            .types-header:not(.vertical-header) { grid-template-columns: 36px minmax(0, 1fr) 24px; }
            .types-header:not(.vertical-header) .types-chevron { grid-column: 3; }
            .types-header .header-quantity { display: none; }
            .header-quantity-badge { display: flex; }
            .base-item-row { display: flex; }
            .type-row, .base-item-row { flex-wrap: wrap; gap: 6px; padding: 8px; }
            .type-name { flex-basis: 70px; white-space: normal; overflow-wrap: anywhere; }
            .type-qty { margin-inline-start: auto; max-width: 100%; }
            .type-qty .quantity { min-width: 0; }
         }
         @container shopping-variants (max-width: 139px) {
            .types-header:not(.vertical-header) { grid-template-columns: minmax(0, 1fr) 24px; gap: 4px; padding-inline: 6px; }
            .types-header:not(.vertical-header) > .icon-wrapper,
            .types-header:not(.vertical-header) > .image-wrapper { display: none; }
            .types-header:not(.vertical-header) > .info-container { grid-column: 1; }
            .types-header:not(.vertical-header) .types-chevron { grid-column: 2; }
            .types-header:not(.vertical-header).has-header-quantity { grid-template-columns: minmax(0, 1fr) 20px 24px; }
            .types-header:not(.vertical-header).has-header-quantity .types-chevron { grid-column: 3; }
            .types-header:not(.vertical-header) .header-quantity-badge { position: static; grid-column: 2; grid-row: 1; box-sizing: border-box; width: 20px; min-width: 0; height: 20px; padding: 0; }
            .type-row, .base-item-row { padding: 6px 4px; gap: 6px 4px; }
            .type-qty { flex-basis: 100%; justify-content: space-between; }
         }
`;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The value the card uses at runtime when a config sets (or omits) a field.
function effectiveOption(field, config) {
  const value = config[field];
  switch (field) {
    case 'layout': return value === 'vertical' ? 'vertical' : 'horizontal';
    case 'enable_quantity':
    case 'haptic': return !!value;
    case 'show_name':
    case 'remove_zero':
    case 'colorize_background':
    case 'show_undo': return value !== false;
    case 'quantity_step': return Math.max(1, parseInt(value, 10) || 1);
    case 'hold_action': return value?.action && value.action !== 'default' ? value.action : 'default';
    case 'on_icon':
    case 'off_icon':
    case 'on_color':
    case 'off_color': return value || CARD_DEFAULTS[`DEFAULT_${field.toUpperCase()}`];
    default: return value === undefined || value === '' ? null : value;
  }
}

/**
 * Turns the Single editor's form state into a catalog product: fields that match the
 * catalog defaults are omitted, unchanged fields keep their original form, and fields
 * the editor doesn't know are kept as they were.
 */
function productFromForm(form, original, defaults) {
  const merged = { ...defaults, ...original };
  const decide = field => {
    const value = effectiveOption(field, form);
    if (Object.hasOwn(original, field) && same(value, effectiveOption(field, merged))) return [true, original[field]];
    if (same(value, effectiveOption(field, defaults))) return [false];
    return [true, field === 'hold_action' ? { action: value } : value];
  };
  const product = {};
  for (const [key, value] of Object.entries(original)) {
    if (!itemFields.includes(key)) product[key] = value;
    else {
      const [keep, stored] = decide(key);
      if (keep) product[key] = stored;
    }
  }
  for (const field of itemFields) {
    if (Object.hasOwn(original, field)) continue;
    const [keep, stored] = decide(field);
    if (keep) product[field] = stored;
  }
  return product;
}

class ShoppingListVariantsEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._entries = [];
    this._nextId = 1;
    this._sort = 'none';
    this._textField = !customElements.get('ha-textfield') && customElements.get('ha-input')
      ? 'ha-input' : 'ha-textfield';
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; min-width: 0; container-type: inline-size; }
        * { box-sizing: border-box; }
        .variant-row { padding: 8px 0; border-bottom: 1px solid var(--divider-color, #ddd); }
        .variant-main { display: grid; grid-template-columns: 32px minmax(80px, 1fr) auto; align-items: center; gap: 8px; }
        .variant-preview { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color); }
        .variant-preview img { width: 32px; height: 32px; object-fit: contain; border-radius: 4px; }
        [hidden] { display: none !important; }
        .variant-name { width: 100%; min-width: 0; height: 40px; padding: 8px; font: inherit; font-size: 14px; color: var(--primary-text-color); background: var(--input-fill-color, rgba(127,127,127,.08)); border: 1px solid var(--divider-color, #aaa); border-radius: 4px; }
        .variant-name[aria-invalid="true"] { border-color: var(--error-color, #db4437); }
        .variant-tools { display: flex; gap: 2px; }
        button { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 34px; height: 36px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--primary-text-color); cursor: pointer; }
        button:hover:not(:disabled) { background: var(--secondary-background-color, rgba(127,127,127,.12)); }
        button:disabled { opacity: .35; cursor: default; }
        button:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
        ha-icon { --mdc-icon-size: 20px; }
        .variant-media { display: grid; gap: 12px; padding-block: 12px 4px; padding-inline: 40px 0; min-width: 0; }
        ha-textfield, ha-input, ha-picture-upload, ha-icon-picker { display: block; width: 100%; min-width: 0; }
        .variant-error { color: var(--error-color, #db4437); font-size: 12px; line-height: 1.5; padding-block: 4px 0; padding-inline: 40px 0; overflow-wrap: anywhere; }
        .add-variant { width: auto; gap: 6px; padding: 0 8px; margin-top: 8px; font: inherit; font-size: 14px; color: var(--primary-color); }
        @container (max-width: 360px) {
          .variant-main { grid-template-columns: 32px minmax(0, 1fr); }
          .variant-tools { grid-column: 2; justify-self: end; }
          .variant-media { padding-inline-start: 0; }
        }
      </style>
      <div class="variant-list" role="list" aria-label="Variants" data-l10n-label="editor.variants"></div>
      <button type="button" class="add-variant"><ha-icon icon="mdi:plus"></ha-icon><span data-l10n="editor.add_variant">Add variant</span></button>
    `;
    this._list = this.shadowRoot.querySelector('.variant-list');
    this.shadowRoot.querySelector('.add-variant').addEventListener('click', () => {
      const entry = this._entry('');
      this._entries.push(entry);
      this._renderRows();
      entry.element.querySelector('[data-field="name"]').focus();
      this._validate();
    });
  }

  set hass(hass) {
    this._hass = hass;
    if (cardLanguage(hass) !== this._language) {
      this._language = cardLanguage(hass);
      localizeElements(this.shadowRoot, hass);
      this._validate();
    }
    this.shadowRoot.querySelectorAll('ha-icon-picker, ha-picture-upload').forEach(control => {
      control.hass = hass;
    });
  }

  set value(value) {
    const signature = JSON.stringify(value);
    if (signature === this._signature) return;
    this._signature = signature;
    this._value = value;
    const entries = typeof value === 'string'
      ? value.split(/[,\n]/).map(name => name.trim()).filter(Boolean)
      : Array.isArray(value) ? value : [];
    this._entries = entries.map(entry => this._entry(entry));
    this._renderRows();
    this._validate();
  }

  get value() { return this._value; }

  set sort(value) {
    this._sort = value === 'asc' || value === 'desc' ? value : 'none';
    this._updateOrderButtons();
  }

  _entry(value) {
    const object = value !== null && typeof value === 'object';
    return {
      id: this._nextId++,
      object,
      data: object ? { ...value, name: String(value.name ?? '') } : { name: String(value ?? '') },
    };
  }

  _createRow(entry) {
    const row = document.createElement('div');
    row.className = 'variant-row';
    row.setAttribute('role', 'listitem');
    row.dataset.rowId = String(entry.id);
    const t = key => localizeHtml(this._hass, key);
    row.innerHTML = `
      <div class="variant-main">
        <span class="variant-preview" aria-hidden="true"><img alt="" hidden><ha-icon icon="mdi:tag-outline"></ha-icon></span>
        <input class="variant-name" data-field="name" type="text" required aria-label="${t('editor.variant_name')}" placeholder="${t('editor.variant_name')}" data-l10n-label="editor.variant_name" data-l10n-placeholder="editor.variant_name">
        <div class="variant-tools">
          <button type="button" data-action="up" aria-label="${t('editor.move_up')}" title="${t('editor.move_up')}" data-l10n-label="editor.move_up"><ha-icon icon="mdi:arrow-up"></ha-icon></button>
          <button type="button" data-action="down" aria-label="${t('editor.move_down')}" title="${t('editor.move_down')}" data-l10n-label="editor.move_down"><ha-icon icon="mdi:arrow-down"></ha-icon></button>
          <button type="button" data-action="media" aria-label="${t('editor.image_and_icon')}" title="${t('editor.image_and_icon')}" data-l10n-label="editor.image_and_icon" aria-expanded="false" aria-controls="media-${entry.id}"><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          <button type="button" data-action="remove" aria-label="${t('editor.remove_variant')}" title="${t('editor.remove_variant')}" data-l10n-label="editor.remove_variant"><ha-icon icon="mdi:trash-can-outline"></ha-icon></button>
        </div>
      </div>
      <div class="variant-error" id="error-${entry.id}" role="alert" hidden></div>
      <div class="variant-media" id="media-${entry.id}" hidden>
        <ha-picture-upload data-field="upload"></ha-picture-upload>
        <${this._textField} data-field="image" label="${t('editor.image_url')}" placeholder="${t('editor.image_url_placeholder')}" data-l10n-field="editor.image_url" data-l10n-placeholder="editor.image_url_placeholder"></${this._textField}>
        <ha-icon-picker data-field="icon" label="${t('editor.icon')}" data-l10n-field="editor.icon"></ha-icon-picker>
      </div>
    `;
    entry.element = row;
    for (const field of ['name', 'image', 'icon']) {
      const control = row.querySelector(`[data-field="${field}"]`);
      control.value = entry.data[field] || '';
      if (field === 'icon') control.hass = this._hass;
      const change = event => {
        event.stopPropagation();
        this._changeField(entry, field, event.detail?.value ?? control.value ?? '');
      };
      for (const event of ['input', 'change', 'value-changed']) control.addEventListener(event, change);
    }
    const name = row.querySelector('[data-field="name"]');
    name.setAttribute('aria-describedby', `error-${entry.id}`);
    const upload = row.querySelector('[data-field="upload"]');
    upload.hass = this._hass;
    upload.original = false;
    upload.crop = undefined;
    upload.value = entry.data.image || '';
    upload.addEventListener('change', event => {
      event.stopPropagation();
      this._changeField(entry, 'image', event.detail?.value ?? upload.value ?? '');
    });
    row.querySelector('img').addEventListener('error', () => {
      row.querySelector('img').hidden = true;
      row.querySelector('.variant-preview ha-icon').hidden = false;
    });
    for (const button of row.querySelectorAll('[data-action]')) {
      button.addEventListener('click', event => {
        event.stopPropagation();
        if (!this._entries.includes(entry)) return;
        const action = button.dataset.action;
        if (action === 'media') {
          const panel = row.querySelector('.variant-media');
          panel.hidden = !panel.hidden;
          button.setAttribute('aria-expanded', String(!panel.hidden));
          button.querySelector('ha-icon').setAttribute('icon', panel.hidden ? 'mdi:chevron-down' : 'mdi:chevron-up');
          return;
        }
        const index = this._entries.indexOf(entry);
        if (action === 'remove') this._entries.splice(index, 1);
        else {
          if (this._sort !== 'none') return;
          const next = index + (action === 'up' ? -1 : 1);
          if (next < 0 || next >= this._entries.length) return;
          this._entries.splice(index, 1);
          this._entries.splice(next, 0, entry);
        }
        this._renderRows();
        this._publish();
        if (action === 'remove') {
          const next = this._entries[Math.min(index, this._entries.length - 1)];
          (next?.element.querySelector('[data-field="name"]') || this.shadowRoot.querySelector('.add-variant')).focus();
        } else button.focus();
      });
    }
    this._updatePreview(entry);
    return row;
  }

  _changeField(entry, field, value) {
    if (!this._entries.includes(entry)) return;
    const text = String(value);
    if ((entry.data[field] || '') === text) return;
    if (field !== 'name' && !text) delete entry.data[field];
    else entry.data[field] = text;
    if (field === 'image') {
      const input = entry.element.querySelector('[data-field="image"]');
      const upload = entry.element.querySelector('[data-field="upload"]');
      if (input.value !== text) input.value = text;
      if (upload.value !== text) upload.value = text;
    }
    if (field !== 'name') this._updatePreview(entry);
    this._publish();
  }

  _updatePreview(entry) {
    const image = entry.element.querySelector('.variant-preview img');
    const icon = entry.element.querySelector('.variant-preview ha-icon');
    const url = entry.data.image || '';
    if (url && image.getAttribute('src') !== url) image.setAttribute('src', url);
    if (!url) image.removeAttribute('src');
    image.hidden = !url;
    icon.hidden = !!url;
    icon.setAttribute('icon', entry.data.icon || 'mdi:tag-outline');
  }

  _renderRows() {
    const current = new Set(this._entries.map(entry => entry.element || this._createRow(entry)));
    for (const row of [...this._list.children]) if (!current.has(row)) row.remove();
    this._entries.forEach((entry, index) => {
      if (this._list.children[index] !== entry.element) {
        this._list.insertBefore(entry.element, this._list.children[index] || null);
      }
    });
    this._updateOrderButtons();
  }

  _updateOrderButtons() {
    this._entries.forEach((entry, index) => {
      entry.element.querySelector('[data-action="up"]').disabled = this._sort !== 'none' || index === 0;
      entry.element.querySelector('[data-action="down"]').disabled = this._sort !== 'none' || index === this._entries.length - 1;
    });
  }

  _validate() {
    const names = this._entries.map(entry => entry.data.name.trim().toLowerCase());
    let valid = true;
    this._entries.forEach((entry, index) => {
      const message = !names[index] ? localize(this._hass, 'editor.variant_name_required')
        : names.indexOf(names[index]) !== names.lastIndexOf(names[index]) ? localize(this._hass, 'editor.variant_name_unique') : '';
      const error = entry.element.querySelector('.variant-error');
      error.textContent = message;
      error.hidden = !message;
      const input = entry.element.querySelector('[data-field="name"]');
      input.setAttribute('aria-invalid', String(!!message));
      input.setCustomValidity(message);
      if (message) valid = false;
    });
    return valid;
  }

  _publish() {
    if (!this._validate()) return;
    const value = this._entries.map(entry => {
      const data = { ...entry.data, name: entry.data.name.trim() };
      return entry.object || Object.keys(data).length > 1 ? data : data.name;
    });
    const signature = JSON.stringify(value);
    if (signature === this._signature) return;
    this._value = value;
    this._signature = signature;
    this.dispatchEvent(new CustomEvent('value-changed', { detail: { value }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('shopping-list-variants-editor')) {
  customElements.define('shopping-list-variants-editor', ShoppingListVariantsEditor);
}

const COMPANION_DOMAIN = 'shopping_list_catalog';

function isCompanionCatalog(hass, entityId) {
  return hass?.entities?.[entityId]?.platform === COMPANION_DOMAIN;
}

const icon = name => {
  const element = document.createElement('ha-icon');
  element.setAttribute('icon', name);
  return element;
};

function button(label, iconName, className = '', text = false) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  if (iconName) element.append(icon(iconName));
  if (text) element.append(label);
  else {
    element.setAttribute('aria-label', label);
    element.title = label;
  }
  return element;
}

function variantCount(types) {
  return variantList(types).length;
}

function variantList(types) {
  const entries = typeof types === 'string' ? types.split(/[,\n]/) : Array.isArray(types) ? types : [];
  return entries.filter(entry => String(typeof entry === 'string' ? entry : entry?.name ?? '').trim());
}

function shortDate$1(value, hass) {
  const [year, month, day] = String(value).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return String(value);
  try { return date.toLocaleDateString(cardLanguage(hass), { month: 'short', day: 'numeric' }); }
  catch { return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
}

class ShoppingListCatalogProducts extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._nextId = 1;
    this._categories = [];
    this._candidates = [];
    this._view = null;
    // Product forms emit config-changed; it must not reach the card editor.
    for (const type of ['config-changed', 'value-changed']) this.addEventListener(type, event => event.stopPropagation());
  }

  _t(key, values) {
    return localize(this._hass, key, values);
  }

  set hass(hass) {
    this._hass = hass;
    const editor = this.shadowRoot.querySelector('shopping-list-card-editor');
    if (editor) editor.hass = hass;
  }

  /** Load a companion catalog. config is the card config, used for product defaults. */
  async open(entityId, config) {
    this._entityId = entityId;
    this._defaults = productDefaults(config || {});
    this._view = null;
    this._status = { level: 'info', message: this._t('products_editor.loading') };
    this._render();
    await this._load();
  }

  get dirty() {
    return this._loaded && this._signature() !== this._savedSignature;
  }

  async _load() {
    this._loaded = false;
    try {
      const result = await this._hass.callWS({ type: `${COMPANION_DOMAIN}/get`, entity_id: this._entityId });
      this._title = result.title;
      this._path = result.path;
      this._revision = result.revision;
      if (result.error) {
        this._categories = [];
        this._status = { level: 'error', message: this._t('products_editor.file_error', { error: result.error }) };
      } else {
        this._categories = Object.entries(result.catalog || {}).map(([name, products]) => this._category(name, products));
        this._loaded = true;
        this._savedSignature = this._signature();
        this._status = null;
        await this._loadCandidates();
      }
    } catch (error) {
      this._status = { level: 'error', message: error?.message || this._t('products_editor.load_failed') };
    }
    this._view = null;
    this._render();
  }

  async _loadCandidates() {
    try {
      const result = await this._hass.callWS({ type: `${COMPANION_DOMAIN}/candidates`, entity_id: this._entityId });
      this._candidates = Array.isArray(result?.candidates) ? result.candidates : [];
    } catch {
      // Shopping List Catalog before 0.3.0 has no candidates command.
      this._candidates = [];
    }
  }

  _category(name, products = []) {
    return { id: this._nextId++, name, products: products.map(data => ({ id: this._nextId++, data })) };
  }

  _catalog() {
    return Object.fromEntries(this._categories.map(category => [category.name.trim(), category.products.map(product => product.data)]));
  }

  _signature() {
    return JSON.stringify(this._categories.map(category => [category.name.trim(), category.products.map(product => product.data)]));
  }

  _problems() {
    const problems = new Map();
    const names = this._categories.map(category => category.name.trim());
    this._categories.forEach((category, index) => {
      const name = names[index];
      if (!name) problems.set(category.id, this._t('products_editor.category_required'));
      else if (names.indexOf(name) !== index) problems.set(category.id, this._t('products_editor.category_unique'));
      for (const product of category.products) {
        if (typeof product.data.title !== 'string' || !product.data.title.trim()) problems.set(product.id, this._t('products_editor.title_required'));
      }
    });
    return problems;
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; min-width: 0; container-type: inline-size; }
        * { box-sizing: border-box; }
        [hidden] { display: none !important; }
        .products-header { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 8px; min-height: 48px; margin-bottom: 8px; background: var(--card-background-color, var(--primary-background-color)); }
        .products-header .back { color: var(--primary-color); }
        .products-title { flex: 1; min-width: 0; font-size: 16px; font-weight: 500; color: var(--primary-text-color); overflow-wrap: anywhere; }
        .products-path { margin: 0 0 12px; font-size: 12px; color: var(--secondary-text-color); overflow-wrap: anywhere; }
        ha-alert { display: block; margin-bottom: 12px; }
        .category { border: 1px solid var(--divider-color); border-radius: 8px; padding-block: 8px 4px; padding-inline: 12px 8px; margin-bottom: 12px; }
        .category-head, .product { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
        .product { grid-template-columns: 32px minmax(0, 1fr) auto; padding: 4px 0; border-top: 1px solid var(--divider-color); }
        .category-head { padding-bottom: 4px; }
        input.category-name, select { width: 100%; min-width: 0; height: 40px; padding: 8px; font: inherit; font-size: 14px; font-weight: 500; color: var(--primary-text-color); background: var(--input-fill-color, rgba(127,127,127,.08)); border: 1px solid var(--divider-color, #aaa); border-radius: 4px; }
        select { font-weight: 400; }
        [aria-invalid="true"] { border-color: var(--error-color, #db4437); }
        .problem { color: var(--error-color, #db4437); font-size: 12px; padding: 2px 0 4px; }
        .tools { display: flex; gap: 2px; }
        button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; flex-shrink: 0; min-width: 34px; height: 36px; padding: 0 6px; border: 0; border-radius: 4px; background: transparent; color: var(--primary-text-color); font: inherit; font-size: 14px; cursor: pointer; }
        button:hover:not(:disabled) { background: var(--secondary-background-color, rgba(127,127,127,.12)); }
        button:disabled { opacity: .35; cursor: default; }
        button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
        ha-icon { --mdc-icon-size: 20px; }
        .product-open { justify-content: flex-start; height: auto; min-height: 40px; padding: 4px 6px; text-align: start; }
        ha-icon[icon="mdi:arrow-left"]:dir(rtl) { transform: scaleX(-1); }
        .product-text { display: flex; flex-direction: column; min-width: 0; }
        .product-name, .product-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .product-meta { font-size: 12px; color: var(--secondary-text-color); }
        .product-preview { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color); }
        .product-preview img { width: 32px; height: 32px; object-fit: contain; border-radius: 4px; }
        .link { color: var(--primary-color); padding: 0 8px; }
        .danger { color: var(--error-color, #db4437); }
        .product-category { display: grid; gap: 4px; margin-bottom: 12px; font-size: 13px; color: var(--secondary-text-color); }
        .candidates { border: 1px dashed var(--primary-color); border-radius: 8px; padding-block: 8px 4px; padding-inline: 12px 8px; margin-bottom: 12px; }
        .candidates h3 { margin: 4px 0 2px; font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
        .candidates-hint { margin: 0 0 4px; font-size: 12px; color: var(--secondary-text-color); }
        .candidate { padding: 6px 0; border-top: 1px solid var(--divider-color); }
        .candidate-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
        .candidate-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 4px; }
        .candidate-actions .link { height: 32px; }
        .candidate-create { display: flex; flex: 1 1 260px; align-items: center; gap: 4px; min-width: 0; }
        .candidate-create select { flex: 1; height: 36px; }
        .footer { position: sticky; bottom: 0; display: flex; justify-content: flex-end; align-items: center; gap: 8px; padding: 12px 0 4px; margin-top: 8px; background: var(--card-background-color, var(--primary-background-color)); border-top: 1px solid var(--divider-color); }
        .footer-message { flex: 1; min-width: 0; font-size: 13px; color: var(--secondary-text-color); }
        .save { padding: 0 16px; background: var(--primary-color); color: var(--text-primary-color, #fff); font-weight: 500; }
        .save:hover:not(:disabled) { background: var(--primary-color); filter: brightness(1.08); }
        @container (max-width: 360px) {
          .product { grid-template-columns: 32px minmax(0, 1fr); }
          .product .tools { grid-column: 2; justify-self: end; }
        }
      </style>
      <div class="products-header"></div>
      <p class="products-path" hidden></p>
      <ha-alert role="status" aria-live="polite" hidden></ha-alert>
      <div class="products-body"></div>
      <div class="footer" hidden>
        <button type="button" class="link done" hidden><ha-icon icon="mdi:arrow-left"></ha-icon>${localizeHtml(this._hass, 'products_editor.back_to_products')}</button>
        <span class="footer-message" role="status" aria-live="polite"></span>
        <button type="button" class="discard">${localizeHtml(this._hass, 'products_editor.discard')}</button>
        <button type="button" class="save">${localizeHtml(this._hass, 'products_editor.save')}</button>
      </div>
    `;
    const header = this.shadowRoot.querySelector('.products-header');
    const back = button(this._t(this._view ? 'products_editor.all_products' : 'products_editor.card_settings'), 'mdi:arrow-left', 'back', true);
    back.addEventListener('click', () => (this._view ? this._showList() : this._close()));
    const title = document.createElement('span');
    title.className = 'products-title';
    title.textContent = this._view ? this._t('products_editor.edit_product')
      : this._title ? this._t('products_editor.title_named', { title: this._title }) : this._t('products_editor.title');
    header.append(back, title);
    if (this._path && !this._view) {
      const path = this.shadowRoot.querySelector('.products-path');
      path.textContent = this._t('products_editor.saved_to', { path: this._path });
      path.hidden = false;
    }
    this.shadowRoot.querySelector('.discard').addEventListener('click', () => this._discard());
    this.shadowRoot.querySelector('.save').addEventListener('click', () => this._save());
    const done = this.shadowRoot.querySelector('.done');
    done.hidden = !this._view;
    done.addEventListener('click', () => this._showList());
    if (this._loaded) {
      if (this._view) this._renderProduct();
      else this._renderList();
      this.shadowRoot.querySelector('.footer').hidden = false;
    }
    this._renderStatus();
  }

  _renderList() {
    const body = this.shadowRoot.querySelector('.products-body');
    const problems = this._problems();
    if (this._candidates.length) body.append(this._renderCandidates());
    this._categories.forEach((category, index) => {
      const section = document.createElement('section');
      section.className = 'category';
      section.dataset.category = String(category.id);
      const head = document.createElement('div');
      head.className = 'category-head';
      const name = document.createElement('input');
      name.className = 'category-name';
      name.type = 'text';
      name.value = category.name;
      name.placeholder = this._t('products_editor.category_name');
      name.setAttribute('aria-label', this._t('products_editor.category_name'));
      name.addEventListener('input', () => {
        category.name = name.value;
        this._updateProblems();
      });
      const tools = document.createElement('div');
      tools.className = 'tools';
      tools.append(...this._orderButtons(this._categories, index, 'category'));
      const remove = button(this._t('products_editor.delete_category'), 'mdi:trash-can-outline', 'delete-category');
      remove.addEventListener('click', () => {
        const count = category.products.length;
        if (count && !window.confirm(this._t('products_editor.delete_category_confirm', { name: category.name.trim() || this._t('products_editor.this_category'), count }))) return;
        this._categories.splice(this._categories.indexOf(category), 1);
        this._rerender();
      });
      tools.append(remove);
      head.append(name, tools);
      const problem = document.createElement('div');
      problem.className = 'problem';
      problem.dataset.problemFor = String(category.id);
      section.append(head, problem);
      category.products.forEach((product, productIndex) => section.append(this._productRow(category, product, productIndex)));
      const add = button(this._t('products_editor.add_product'), 'mdi:plus', 'link add-product', true);
      add.addEventListener('click', () => {
        const product = { id: this._nextId++, data: { title: '' } };
        category.products.push(product);
        this._showProduct(product.id);
      });
      section.append(add);
      body.append(section);
    });
    if (!this._categories.length) {
      const empty = document.createElement('p');
      empty.className = 'products-path';
      empty.textContent = this._t('products_editor.no_categories');
      body.append(empty);
    }
    const addCategory = button(this._t('products_editor.add_category'), 'mdi:folder-plus-outline', 'link add-category', true);
    addCategory.addEventListener('click', () => {
      this._categories.push(this._category(''));
      this._rerender();
      const inputs = this.shadowRoot.querySelectorAll('input.category-name');
      inputs[inputs.length - 1]?.focus();
    });
    body.append(addCategory);
    this._updateProblems(problems);
  }

  _renderCandidates() {
    const section = document.createElement('section');
    section.className = 'candidates';
    section.setAttribute('aria-labelledby', 'candidates-title');
    const heading = document.createElement('h3');
    heading.id = 'candidates-title';
    heading.textContent = this._t('products_editor.candidates_title');
    const hint = document.createElement('p');
    hint.className = 'candidates-hint';
    hint.textContent = this._t('products_editor.candidates_hint');
    section.append(heading, hint);
    for (const candidate of this._candidates) section.append(this._candidateRow(candidate));
    return section;
  }

  _candidateRow(candidate) {
    const row = document.createElement('div');
    row.className = 'candidate';
    row.dataset.candidate = candidate.key;
    const text = document.createElement('span');
    text.className = 'product-text';
    const name = document.createElement('span');
    name.className = 'product-name';
    name.textContent = candidate.name;
    const meta = document.createElement('span');
    meta.className = 'product-meta';
    meta.textContent = this._t('catalog.missing_bought', { count: candidate.times, date: shortDate$1(candidate.last, this._hass) });
    text.append(name, meta);
    const dismiss = button(this._t('products_editor.dismiss', { name: candidate.name }), 'mdi:close', 'dismiss-candidate');
    dismiss.addEventListener('click', () => this._dismissCandidate(candidate));
    const head = document.createElement('div');
    head.className = 'candidate-head';
    head.append(text, dismiss);
    const actions = document.createElement('div');
    actions.className = 'candidate-actions';
    const target = candidate.variant_of && this._variantTarget(candidate.variant_of);
    if (target) {
      const variant = button(this._t('catalog.add_as_variant', { title: target.title, variant: candidate.variant_of.variant }), 'mdi:plus', 'link add-variant', true);
      variant.addEventListener('click', () => this._addVariant(candidate, target));
      actions.append(variant);
    }
    const select = document.createElement('select');
    select.className = 'candidate-category';
    select.setAttribute('aria-label', this._t('catalog.category_for', { name: candidate.name }));
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = this._t('catalog.choose_category');
    select.append(placeholder);
    for (const category of this._categories) {
      const option = document.createElement('option');
      option.value = String(category.id);
      option.textContent = category.name.trim() || this._t('products_editor.unnamed_category');
      select.append(option);
    }
    const add = button(this._t('products_editor.add_new_product'), 'mdi:plus', 'link add-candidate', true);
    add.disabled = true;
    select.addEventListener('change', () => { add.disabled = !select.value; });
    add.addEventListener('click', () => {
      const category = this._categories.find(entry => String(entry.id) === select.value);
      if (!category) return;
      const product = { id: this._nextId++, data: { title: candidate.name } };
      category.products.push(product);
      this._resolveCandidate(candidate);
      this._showProduct(product.id);
    });
    const create = document.createElement('div');
    create.className = 'candidate-create';
    create.append(select, add);
    actions.append(create);
    row.append(head, actions);
    return row;
  }

  // The product a variant would join: one with variants, or same-titled rows split by subtitle.
  _variantTarget({ category: categoryName, title }) {
    const category = this._categories.find(entry => entry.name.trim() === categoryName);
    const matches = category?.products.filter(product => String(product.data.title ?? '').trim().toLowerCase() === title.toLowerCase()) || [];
    if (!matches.length) return null;
    const bySubtitle = matches.every(product => product.data.subtitle && !variantCount(product.data.types));
    return { category, products: matches, bySubtitle, title: String(matches[0].data.title).trim() };
  }

  _addVariant(candidate, target) {
    const name = candidate.variant_of.variant;
    let product;
    if (target.bySubtitle) {
      product = { id: this._nextId++, data: { title: target.title, subtitle: name } };
      const last = target.products[target.products.length - 1];
      target.category.products.splice(target.category.products.indexOf(last) + 1, 0, product);
    } else {
      product = target.products.find(entry => !entry.data.subtitle) || target.products[0];
      product.data = { ...product.data, types: [...variantList(product.data.types), name] };
    }
    this._resolveCandidate(candidate);
    this._showProduct(product.id);
  }

  _resolveCandidate(candidate) {
    this._candidates = this._candidates.filter(entry => entry !== candidate);
  }

  async _dismissCandidate(candidate) {
    try {
      await this._hass.callWS({ type: `${COMPANION_DOMAIN}/dismiss`, entity_id: this._entityId, key: candidate.key });
      this._resolveCandidate(candidate);
      this._status = null;
    } catch (error) {
      this._status = { level: 'error', message: error?.message || this._t('products_editor.dismiss_failed', { name: candidate.name }) };
    }
    this._rerender();
  }

  _productRow(category, product, index) {
    const row = document.createElement('div');
    row.className = 'product';
    row.dataset.product = String(product.id);
    const preview = document.createElement('span');
    preview.className = 'product-preview';
    preview.setAttribute('aria-hidden', 'true');
    const data = { ...this._defaults, ...product.data };
    if (typeof data.image === 'string' && data.image) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = data.image;
      image.addEventListener('error', () => image.replaceWith(icon(data.off_icon || 'mdi:tag-outline')));
      preview.append(image);
    } else preview.append(icon(data.off_icon || 'mdi:tag-outline'));
    const open = button('', null, 'product-open', true);
    const text = document.createElement('span');
    text.className = 'product-text';
    const name = document.createElement('span');
    name.className = 'product-name';
    name.textContent = String(product.data.title ?? '').trim() || this._t('products_editor.untitled_product');
    const meta = document.createElement('span');
    meta.className = 'product-meta';
    const variants = variantCount(product.data.types);
    // Each part keeps its own direction, so an English subtitle doesn't scramble a Hebrew count.
    [product.data.subtitle, variants ? this._t('products_editor.variant_count', { count: variants }) : '']
      .filter(Boolean).forEach((part, index) => {
        const isolated = document.createElement('bdi');
        isolated.textContent = part;
        meta.append(...(index ? [' \u00b7 '] : []), isolated);
      });
    text.append(name, meta);
    open.append(text);
    open.setAttribute('aria-label', this._t('products_editor.edit', { name: name.textContent }));
    open.addEventListener('click', () => this._showProduct(product.id));
    const tools = document.createElement('div');
    tools.className = 'tools';
    tools.append(...this._orderButtons(category.products, index, 'product'));
    const remove = button(this._t('products_editor.delete_product'), 'mdi:trash-can-outline', 'delete-product');
    remove.addEventListener('click', () => {
      category.products.splice(category.products.indexOf(product), 1);
      this._rerender();
    });
    tools.append(remove);
    row.append(preview, open, tools);
    const problem = document.createElement('div');
    problem.className = 'problem';
    problem.dataset.problemFor = String(product.id);
    problem.style.gridColumn = '2 / -1';
    row.append(problem);
    return row;
  }

  _orderButtons(list, index, kind) {
    return [['up', -1, 'mdi:arrow-up'], ['down', 1, 'mdi:arrow-down']].map(([direction, offset, iconName]) => {
      const control = button(this._t(`products_editor.move_${kind}_${direction}`), iconName, `move-${direction}`);
      control.disabled = index + offset < 0 || index + offset >= list.length;
      control.addEventListener('click', () => {
        const [entry] = list.splice(index, 1);
        list.splice(index + offset, 0, entry);
        this._rerender();
        this.shadowRoot.querySelector(`[data-${kind}="${entry.id}"] .move-${direction}:not(:disabled)`)?.focus();
      });
      return control;
    });
  }

  _renderProduct() {
    const category = this._categories.find(entry => entry.products.some(product => product.id === this._view));
    const product = category?.products.find(entry => entry.id === this._view);
    if (!product) return this._showList();
    const body = this.shadowRoot.querySelector('.products-body');
    const label = document.createElement('label');
    label.className = 'product-category';
    label.append(this._t('products_editor.category'));
    const select = document.createElement('select');
    select.className = 'category-select';
    for (const entry of this._categories) {
      const option = document.createElement('option');
      option.value = String(entry.id);
      option.textContent = entry.name.trim() || this._t('products_editor.unnamed_category');
      select.append(option);
    }
    select.addEventListener('change', () => {
      const current = this._categories.find(entry => entry.products.includes(product));
      const target = this._categories.find(entry => String(entry.id) === select.value);
      if (!current || !target || current === target) return;
      current.products.splice(current.products.indexOf(product), 1);
      target.products.push(product);
      this._updateFooter();
    });
    label.append(select);
    const editor = document.createElement('shopping-list-card-editor');
    editor.productDefaults = this._defaults;
    editor.setConfig(product.data);
    editor.hass = this._hass;
    editor.addEventListener('config-changed', event => {
      event.stopPropagation();
      product.data = event.detail.config;
      this._updateFooter();
    });
    const remove = button(this._t('products_editor.delete_product'), 'mdi:trash-can-outline', 'danger delete-product', true);
    remove.addEventListener('click', () => {
      const current = this._categories.find(entry => entry.products.includes(product));
      current?.products.splice(current.products.indexOf(product), 1);
      this._showList();
    });
    body.append(label, editor, remove);
    select.value = String(category.id);
    this._updateFooter();
  }

  _showProduct(id) {
    this._view = id;
    this._render();
    const editor = this.shadowRoot.querySelector('shopping-list-card-editor');
    editor?.shadowRoot?.querySelector('#title')?.focus();
  }

  _showList() {
    const id = this._view;
    this._view = null;
    this._render();
    this.shadowRoot.querySelector(`[data-product="${id}"] .product-open`)?.focus();
  }

  _rerender() {
    this._render();
  }

  _updateProblems(problems = this._problems()) {
    for (const element of this.shadowRoot.querySelectorAll('[data-problem-for]')) {
      const message = problems.get(Number(element.dataset.problemFor)) || '';
      element.textContent = message;
      element.hidden = !message;
    }
    for (const section of this.shadowRoot.querySelectorAll('section.category')) {
      section.querySelector('input.category-name')
        .setAttribute('aria-invalid', String(problems.has(Number(section.dataset.category))));
    }
    this._updateFooter(problems);
  }

  _updateFooter(problems = this._problems()) {
    const footer = this.shadowRoot.querySelector('.footer');
    if (!footer || !this._loaded) return;
    const dirty = this.dirty;
    const message = footer.querySelector('.footer-message');
    const save = footer.querySelector('.save');
    message.textContent = this._saving ? this._t('products_editor.saving')
      : problems.size ? this._t('products_editor.fix_problems', { count: problems.size })
        : dirty ? this._t('products_editor.unsaved') : this._savedAt ? this._t('products_editor.all_saved') : '';
    save.disabled = this._saving || !dirty || problems.size > 0;
    footer.querySelector('.discard').disabled = this._saving || !dirty;
  }

  _renderStatus() {
    const alert = this.shadowRoot.querySelector('ha-alert');
    alert.hidden = !this._status;
    if (!this._status) return;
    alert.setAttribute('alert-type', this._status.level);
    alert.textContent = this._status.message;
    if (this._status.reload) {
      const reload = button(this._t('products_editor.reload'), 'mdi:refresh', 'link reload', true);
      reload.addEventListener('click', () => this._load());
      alert.append(document.createElement('br'), reload);
    }
  }

  async _save() {
    if (!this.dirty || this._saving || this._problems().size) return;
    this._saving = true;
    this._updateFooter();
    const signature = this._signature();
    try {
      const result = await this._hass.callWS({
        type: `${COMPANION_DOMAIN}/save`, entity_id: this._entityId, catalog: this._catalog(), revision: this._revision,
      });
      this._revision = result.revision;
      this._savedSignature = signature;
      this._savedAt = Date.now();
      this._status = null;
    } catch (error) {
      this._status = error?.code === 'conflict'
        ? { level: 'error', message: this._t('products_editor.conflict'), reload: true }
        : { level: 'error', message: error?.message || this._t('products_editor.save_failed') };
    }
    this._saving = false;
    this._renderStatus();
    this._updateFooter();
  }

  _discard() {
    if (!this.dirty || !window.confirm(this._t('products_editor.discard_confirm'))) return;
    this._load();
  }

  _close() {
    if (this.dirty && !window.confirm(this._t('products_editor.discard_confirm'))) return;
    this.dispatchEvent(new CustomEvent('catalog-products-closed'));
  }
}

if (!customElements.get('shopping-list-catalog-products')) {
  customElements.define('shopping-list-catalog-products', ShoppingListCatalogProducts);
}

const STORE_SORT_MODES = ['category', 'item'];
const MOVE_TODO_ITEM = 8;

const normalize = value => foldSpelling(String(value).trim().toLocaleLowerCase());

// A product with variants is listed by its title so one entry places every variant.
function productLabel(config) {
  return config.subtitle && !typeNames(config.types).length ? `${config.title} - ${config.subtitle}` : config.title;
}

// The full catalog in source order: the walk order ignores display filters and name sorting.
function readStoreCatalog(hass, config) {
  return readCatalog(hass, { ...config, categories: undefined, product_order: undefined });
}

function storeEntries(groups) {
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
function storeSortedItems(items, groups, config = {}) {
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
function planMoves(current, target) {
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

function planStoreSort(items, groups, config) {
  const active = (items || []).filter(item => typeof item.uid === 'string' && item.uid);
  if (active.length !== (items || []).length) throw new Error('This list does not support sorting its items.');
  return planMoves(active, storeSortedItems(active, groups, config));
}

const MISSING_OPTIONS = [
  { value: 'bottom', key: 'catalog_editor.missing_bottom' },
  { value: 'suggested', key: 'catalog_editor.missing_suggested' },
  { value: 'button', key: 'catalog_editor.missing_button' },
  { value: 'hidden', key: 'catalog_editor.missing_hidden' },
];
const SORT_OPTIONS = [
  { value: 'category', key: 'catalog_editor.sort_categories' },
  { value: 'item', key: 'catalog_editor.sort_items' },
];
const SELECTS = { product_order: ['catalog', 'name'], missing_products: MISSING_OPTIONS.map(option => option.value), store_sort: SORT_OPTIONS.map(option => option.value) };
const SHOWN = ['show_category_tabs', 'show_search', 'show_title', 'show_item_count', 'show_list_button', 'show_add_button', 'show_undo', 'show_suggested', 'show_sort_button'];

function option(label, value) {
  const element = document.createElement('option');
  element.value = value;
  element.textContent = label;
  return element;
}

function iconButton(label, iconName, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.title = label;
  button.setAttribute('aria-label', label);
  const icon = document.createElement('ha-icon');
  icon.setAttribute('icon', iconName);
  button.append(icon);
  return button;
}

class ShoppingListCatalogEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._categoryRows = new Map();
  }

  setConfig(config) {
    this._config = { ...config };
    if (this._rendered) this._updateValues();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered) this._render();
    this.shadowRoot.querySelectorAll('ha-entity-picker').forEach(picker => { picker.hass = hass; });
    if (this._products) this._products.hass = hass;
    this._updateCategories();
  }

  _render() {
    const field = !customElements.get('ha-textfield') && customElements.get('ha-input') ? 'ha-input' : 'ha-textfield';
    const t = (key, values) => localizeHtml(this._hass, key, values);
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; min-width: 0; }
        .catalog-form { display: flex; flex-direction: column; gap: 12px; }
        ha-expansion-panel { border: 1px solid var(--divider-color); border-radius: 8px; --expansion-panel-summary-padding: 0 16px; --expansion-panel-content-padding: 0; }
        .catalog-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 0 16px 16px; }
        ha-entity-picker, ha-textfield, ha-input, ha-select { display: block; width: 100%; min-width: 0; }
        .catalog-fields { display: flex; gap: 12px; flex-wrap: wrap; }
        .catalog-fields > * { flex: 1 1 120px; min-width: 0; }
        .catalog-toggle { display: flex; align-items: center; gap: 12px; font-size: 14px; color: var(--primary-text-color); }
        .catalog-toggle ha-switch { flex-shrink: 0; }
        [hidden] { display: none !important; }
        .catalog-category-options { border: 0; margin: 0; padding: 0; min-width: 0; }
        .catalog-category-options legend { font-size: 13px; color: var(--secondary-text-color); padding: 0 0 8px; }
        .catalog-category-choices { display: grid; gap: 8px; }
        .catalog-category-option { display: flex; align-items: center; gap: 8px; font-size: 14px; overflow-wrap: anywhere; }
        input[type="checkbox"] { width: 18px; height: 18px; flex-shrink: 0; accent-color: var(--primary-color); }
        .catalog-source-status { display: block; font-size: 13px; overflow-wrap: anywhere; }
        .catalog-setup-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .catalog-setup-actions button, .catalog-setup-actions a { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; padding: 4px 8px; border: 0; border-radius: 4px; background: transparent; color: var(--primary-color); font: inherit; font-size: 13px; text-decoration: none; cursor: pointer; }
        .catalog-setup-actions button:focus-visible, .catalog-setup-actions a:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
        .catalog-setup-actions ha-icon { --mdc-icon-size: 20px; }
        .store-order { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
        .store-order-head { display: flex; align-items: center; gap: 8px; }
        .store-order-title { flex: 1; font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
        .store-order-hint { margin: 0; font-size: 12px; color: var(--secondary-text-color); }
        .store-order-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--divider-color); border-radius: 8px; }
        .store-order-list:empty { display: none; }
        .store-order-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px; padding-block: 2px; padding-inline: 12px 4px; border-top: 1px solid var(--divider-color); }
        .store-order-row:first-child { border-top: 0; }
        .store-order-text { display: flex; flex-direction: column; min-width: 0; padding: 4px 0; }
        .store-order-name, .store-order-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .store-order-name { font-size: 14px; color: var(--primary-text-color); }
        .store-order-meta { font-size: 12px; color: var(--secondary-text-color); }
        .store-order-tools, .store-order-add { display: flex; align-items: center; gap: 2px; }
        .store-order-add { gap: 8px; }
        .store-order-spacer { width: 34px; flex-shrink: 0; }
        .store-order button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 34px; height: 36px; padding: 0 6px; border: 0; border-radius: 4px; background: transparent; color: var(--primary-text-color); font: inherit; font-size: 13px; cursor: pointer; }
        .store-order button:hover:not(:disabled) { background: var(--secondary-background-color, rgba(127,127,127,.12)); }
        .store-order button:disabled { opacity: .35; cursor: default; }
        .store-order button:focus-visible, .store-order select:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
        .store-order ha-icon { --mdc-icon-size: 20px; }
        .store-order .store-order-reset, .store-order .store-order-add-button, .store-order .store-order-use-learned { color: var(--primary-color); }
        .store-order-learned { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-block: 4px; padding-inline: 12px 4px; border-radius: 8px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
        .store-order-learned-text { flex: 1 1 160px; font-size: 13px; color: var(--secondary-text-color); }
        .store-order select { flex: 1; min-width: 0; height: 36px; padding: 0 8px; font: inherit; font-size: 14px; color: var(--primary-text-color); background: var(--input-fill-color, rgba(127,127,127,.08)); border: 1px solid var(--divider-color, #aaa); border-radius: 4px; }
      </style>
      <div class="catalog-form">
        <ha-expansion-panel header="${t('catalog_editor.panel_catalog')}" outlined expanded>
          <div class="catalog-panel">
            <ha-entity-picker id="catalog_entity" label="${t('catalog_editor.catalog_sensor')}" required></ha-entity-picker>
            <${field} id="catalog_attribute" label="${t('catalog_editor.catalog_attribute')}"></${field}>
            <ha-alert class="catalog-source-status" role="status" aria-live="polite"></ha-alert>
            <div class="catalog-setup-actions">
              <button class="catalog-edit-products" type="button" hidden><ha-icon icon="mdi:pencil"></ha-icon>${t('catalog_editor.edit_products')}</button>
              <button class="catalog-use-source" type="button" hidden></button>
              <button class="catalog-starter" type="button" title="${t('catalog_editor.starter_title')}"><ha-icon icon="mdi:download"></ha-icon>${t('catalog_editor.starter')}</button>
              <a class="catalog-guide" href="https://github.com/eyalgal/ha-shopping-list-card/blob/main/examples/auto-generated-grid/README.md" target="_blank" rel="noopener noreferrer"><ha-icon icon="mdi:open-in-new"></ha-icon>${t('catalog_editor.setup_guide')}</a>
            </div>
            <ha-entity-picker id="todo_list" label="${t('catalog_editor.todo_list')}" required></ha-entity-picker>
            <div class="catalog-fields">
              <${field} id="title" label="${t('editor.title')}" placeholder="${t('catalog.default_title')}"></${field}>
              <${field} id="columns" label="${t('catalog_editor.max_columns')}" type="number" min="1" max="6"></${field}>
            </div>
            <label class="catalog-toggle"><ha-switch id="fixed_columns"></ha-switch><span>${t('catalog_editor.fixed_columns')}</span></label>
          </div>
        </ha-expansion-panel>
        <ha-expansion-panel header="${t('catalog_editor.panel_display')}" outlined>
          <div class="catalog-panel">
            <label class="catalog-toggle"><input type="checkbox" class="catalog-all-categories">${t('catalog_editor.all_categories')}</label>
            <fieldset class="catalog-category-options" hidden>
              <legend>${t('catalog_editor.categories')}</legend>
              <div class="catalog-category-choices"></div>
            </fieldset>
            <ha-select id="product_order" label="${t('catalog_editor.product_order')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="catalog">${t('catalog_editor.order_catalog')}</mwc-list-item>
              <mwc-list-item value="name">${t('catalog_editor.order_name')}</mwc-list-item>
            </ha-select>
            <label class="catalog-toggle"><ha-switch id="show_category_tabs"></ha-switch><span>${t('catalog_editor.show_category_tabs')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_search"></ha-switch><span>${t('catalog_editor.show_search')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_title"></ha-switch><span>${t('editor.title')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_item_count"></ha-switch><span>${t('catalog_editor.show_item_count')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_list_button"></ha-switch><span>${t('catalog_editor.show_list_button')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_add_button"></ha-switch><span>${t('catalog_editor.show_add_button')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_undo"></ha-switch><span>${t('editor.undo')}</span></label>
            <label class="catalog-toggle"><ha-switch id="show_suggested"></ha-switch><span>${t('catalog_editor.show_suggested')}</span></label>
            <ha-select id="missing_products" label="${t('catalog_editor.missing_products')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="bottom">${t('catalog_editor.missing_bottom')}</mwc-list-item>
              <mwc-list-item value="suggested">${t('catalog_editor.missing_suggested')}</mwc-list-item>
              <mwc-list-item value="button">${t('catalog_editor.missing_button')}</mwc-list-item>
              <mwc-list-item value="hidden">${t('catalog_editor.missing_hidden')}</mwc-list-item>
            </ha-select>
          </div>
        </ha-expansion-panel>
        <ha-expansion-panel header="${t('catalog_editor.panel_store_order')}" outlined>
          <div class="catalog-panel">
            <ha-select id="store_sort" label="${t('catalog_editor.store_sort')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="category">${t('catalog_editor.sort_categories')}</mwc-list-item>
              <mwc-list-item value="item">${t('catalog_editor.sort_items')}</mwc-list-item>
            </ha-select>
            <label class="catalog-toggle"><ha-switch id="show_sort_button"></ha-switch><span>${t('catalog_editor.show_sort_button')}</span></label>
            <label class="catalog-toggle"><ha-switch id="auto_sort"></ha-switch><span>${t('catalog_editor.auto_sort')}</span></label>
            <div class="store-order">
              <div class="store-order-head">
                <span class="store-order-title">${t('catalog_editor.walk_order')}</span>
                <button class="store-order-reset" type="button" hidden>${t('catalog_editor.use_catalog_order')}</button>
              </div>
              <p class="store-order-hint"></p>
              <div class="store-order-learned" hidden>
                <span class="store-order-learned-text"></span>
                <button class="store-order-use-learned" type="button"><ha-icon icon="mdi:auto-fix"></ha-icon>${t('catalog_editor.use_learned_order')}</button>
              </div>
              <ol class="store-order-list" aria-label="${t('catalog_editor.walk_order')}"></ol>
              <div class="store-order-add">
                <select class="store-order-picker" aria-label="${t('catalog_editor.order_picker')}"></select>
                <button class="store-order-add-button" type="button"><ha-icon icon="mdi:plus"></ha-icon>${t('catalog.add')}</button>
              </div>
            </div>
          </div>
        </ha-expansion-panel>
        <ha-expansion-panel header="${t('catalog_editor.panel_defaults')}" outlined>
          <div class="catalog-panel">
            <ha-select id="layout" label="${t('editor.layout')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="vertical">${t('editor.vertical')}</mwc-list-item>
              <mwc-list-item value="horizontal">${t('editor.horizontal')}</mwc-list-item>
            </ha-select>
            <${field} id="image_base" label="${t('catalog_editor.image_base')}" placeholder="/local/images/shopping-list/"></${field}>
            <${field} id="list_prefix" label="${t('editor.list_prefix_optional')}"></${field}>
            <label class="catalog-toggle"><ha-switch id="enable_quantity"></ha-switch><span>${t('catalog_editor.quantity_controls')}</span></label>
            <div class="catalog-fields">
              <${field} id="quantity_step" label="${t('editor.quantity_step')}" type="number" min="1"></${field}>
              <${field} id="quantity_max" label="${t('catalog_editor.quantity_max')}" type="number" min="1"></${field}>
            </div>
            <label class="catalog-toggle"><ha-switch id="keep_at_zero"></ha-switch><span>${t('catalog_editor.keep_zero')}</span></label>
          </div>
        </ha-expansion-panel>
      </div>
    `;
    for (const [id, domain] of [['catalog_entity', 'sensor'], ['todo_list', 'todo']]) {
      const picker = this.shadowRoot.getElementById(id);
      picker.includeDomains = [domain];
      picker.allowCustomEntity = false;
    }
    const layout = this.shadowRoot.getElementById('layout');
    const label = key => localize(this._hass, key);
    layout.options = [{ value: 'vertical', label: label('editor.vertical') }, { value: 'horizontal', label: label('editor.horizontal') }];
    this.shadowRoot.getElementById('product_order').options = [
      { value: 'catalog', label: label('catalog_editor.order_catalog') }, { value: 'name', label: label('catalog_editor.order_name') },
    ];
    this.shadowRoot.getElementById('missing_products').options = MISSING_OPTIONS.map(entry => ({ value: entry.value, label: label(entry.key) }));
    this.shadowRoot.getElementById('store_sort').options = SORT_OPTIONS.map(entry => ({ value: entry.value, label: label(entry.key) }));
    this.shadowRoot.querySelector('.catalog-starter').addEventListener('click', () => this._downloadStarter());
    this.shadowRoot.querySelector('.catalog-edit-products').addEventListener('click', () => this._openProducts());
    this.shadowRoot.querySelector('.catalog-use-source').addEventListener('click', () => {
      if (!this._detectedSource || !this._config) return;
      const config = { ...this._config };
      delete config.catalog_attribute;
      this._emitConfig({ ...config, ...this._detectedSource });
      this._updateValues();
    });
    for (const control of this.shadowRoot.querySelectorAll('[id]')) {
      const changed = event => {
        event.stopPropagation();
        let value = event.detail?.value;
        if (control.id === 'layout' && value == null && typeof event.detail?.index === 'number') {
          value = ['vertical', 'horizontal'][event.detail.index];
        }
        if (Object.hasOwn(SELECTS, control.id) && value == null && typeof event.detail?.index === 'number') {
          value = SELECTS[control.id][event.detail.index];
        }
        if (control.localName === 'ha-switch') value = control.checked;
        this._change(control.id, value ?? control.value);
      };
      for (const event of ['input', 'change', 'value-changed']) control.addEventListener(event, changed);
      if (control.id === 'layout' || Object.hasOwn(SELECTS, control.id)) control.addEventListener('selected', changed);
    }
    this.shadowRoot.querySelector('.store-order-reset').addEventListener('click', () => this._setStoreOrder(undefined));
    this.shadowRoot.querySelector('.store-order-use-learned').addEventListener('click', () => {
      const learned = this._learnedOrder();
      if (learned) this._setStoreOrder([...learned.order]);
    });
    this.shadowRoot.querySelector('.store-order-picker').addEventListener('change', () => this._renderStoreOrder(true));
    this.shadowRoot.querySelector('.store-order-add-button').addEventListener('click', () => {
      const picker = this.shadowRoot.querySelector('.store-order-picker');
      if (!picker.value) return;
      this._setStoreOrder([...this._storeOrder(), picker.value]);
      picker.focus();
    });
    this.shadowRoot.querySelector('.catalog-all-categories').addEventListener('change', event => {
      if (!this._config) return;
      const config = { ...this._config };
      if (event.target.checked) delete config.categories;
      else config.categories = [...this._availableCategories];
      this._emitConfig(config);
      this._updateCategories();
    });
    this._rendered = true;
    this._updateValues();
  }

  _updateValues() {
    if (!this._config) return;
    const config = this._config;
    const options = config.item_options || {};
    const values = {
      catalog_entity: config.catalog_entity || '', catalog_attribute: config.catalog_attribute || '',
      todo_list: config.todo_list || '', title: config.title || '', columns: config.columns ?? 4,
      product_order: config.product_order === 'name' ? 'name' : 'catalog',
      missing_products: config.missing_products || 'bottom',
      store_sort: config.store_sort || 'category',
      layout: options.layout || 'vertical', image_base: options.image_base || '', list_prefix: options.list_prefix || '',
      quantity_step: options.quantity_step ?? 1, quantity_max: options.quantity_max ?? '',
    };
    for (const [id, value] of Object.entries(values)) {
      const control = this.shadowRoot.getElementById(id);
      if (String(control.value ?? '') !== String(value)) control.value = String(value);
    }
    this.shadowRoot.getElementById('enable_quantity').checked = options.enable_quantity !== false;
    this.shadowRoot.getElementById('keep_at_zero').checked = options.remove_zero === false;
    this.shadowRoot.getElementById('fixed_columns').checked = config.fixed_columns === true;
    this.shadowRoot.getElementById('columns').setAttribute('label', localize(this._hass, config.fixed_columns ? 'catalog_editor.columns' : 'catalog_editor.max_columns'));
    for (const option of SHOWN) {
      this.shadowRoot.getElementById(option).checked = config[option] !== false;
    }
    this.shadowRoot.getElementById('auto_sort').checked = config.auto_sort === true;
    this._updateCategories();
  }

  _updateCategories() {
    if (!this._rendered || !this._config || !this._hass) return;
    let available = [];
    const sourceStatus = this.shadowRoot.querySelector('.catalog-source-status');
    const useSource = this.shadowRoot.querySelector('.catalog-use-source');
    this._detectedSource = findCatalogSource(this._hass, this._config.catalog_entity);
    useSource.hidden = !this._detectedSource
      || (this._detectedSource.catalog_attribute || '') === (this._config.catalog_attribute || '');
    useSource.textContent = this._detectedSource?.catalog_attribute
      ? localize(this._hass, 'catalog_editor.use_attribute', { name: this._detectedSource.catalog_attribute })
      : localize(this._hass, 'catalog_editor.use_category_attributes');
    let message = localize(this._hass, 'catalog_editor.no_sensor');
    let level = 'info';
    this._storeCatalog = [];
    if (this._config.catalog_entity) {
      try {
        const groups = readCatalog(this._hass, { ...this._config, categories: undefined });
        this._storeCatalog = storeEntries(this._config.product_order === 'name' ? readStoreCatalog(this._hass, this._config) : groups);
        available = groups.map(group => group.name);
        const count = groups.reduce((total, group) => total + group.products.length, 0);
        message = available.length
          ? localize(this._hass, 'catalog_editor.source_summary', {
            categories: localize(this._hass, 'catalog_editor.source_categories', { count: available.length }),
            products: localize(this._hass, 'catalog_editor.source_products', { count }),
          })
          : localize(this._hass, 'catalog_editor.no_categories_found');
        level = available.length && count ? 'success' : 'warning';
      } catch (error) {
        message = error.message;
        level = 'error';
      }
    }
    sourceStatus.setAttribute('alert-type', level);
    sourceStatus.textContent = message;
    const companion = isCompanionCatalog(this._hass, this._config.catalog_entity);
    this.shadowRoot.querySelector('.catalog-edit-products').hidden = !companion || !this._hass.user?.is_admin;
    this.shadowRoot.querySelector('.catalog-starter').hidden = companion;
    this._availableCategories = available;
    const selected = this._config.categories;
    this.shadowRoot.querySelector('.catalog-all-categories').checked = selected === undefined;
    this.shadowRoot.querySelector('.catalog-category-options').hidden = selected === undefined;
    const names = [...new Set([...available, ...(selected || [])])];
    const container = this.shadowRoot.querySelector('.catalog-category-choices');
    for (const [name, label] of this._categoryRows) {
      if (!names.includes(name)) { label.remove(); this._categoryRows.delete(name); }
    }
    names.forEach((name, index) => {
      let label = this._categoryRows.get(name);
      if (!label) {
        label = document.createElement('label');
        label.className = 'catalog-category-option';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = name;
        const text = document.createElement('span');
        text.textContent = name;
        label.append(checkbox, text);
        checkbox.addEventListener('change', () => {
          const categories = new Set(this._config.categories || []);
          if (checkbox.checked) categories.add(name);
          else categories.delete(name);
          this._emitConfig({ ...this._config, categories: [...categories] });
        });
        this._categoryRows.set(name, label);
      }
      label.querySelector('input').checked = selected === undefined || selected.includes(name);
      if (container.children[index] !== label) container.insertBefore(label, container.children[index] || null);
    });
    this._renderStoreOrder();
  }

  _storeOrder() {
    return Array.isArray(this._config?.store_order) ? this._config.store_order
      : (this._storeCatalog || []).map(category => category.name);
  }

  // Shopping List Catalog learns the walk order from the order items are checked off.
  _learnedOrder() {
    const learned = this._hass?.states?.[this._config?.catalog_entity]?.attributes?.walk_order;
    const order = Array.isArray(learned?.order)
      ? learned.order.filter(entry => typeof entry === 'string' && entry.trim()) : [];
    return order.length ? { order, trips: Number(learned.trips) || 0 } : null;
  }

  _renderLearned() {
    const learned = this._learnedOrder();
    const panel = this.shadowRoot.querySelector('.store-order-learned');
    panel.hidden = !learned;
    if (!learned) return;
    const applied = JSON.stringify(this._config.store_order) === JSON.stringify(learned.order);
    const trips = localize(this._hass, 'catalog_editor.trips', { count: learned.trips });
    this.shadowRoot.querySelector('.store-order-learned-text').textContent = applied
      ? localize(this._hass, 'catalog_editor.learned_applied', { trips })
      : localize(this._hass, 'catalog_editor.learned_offer', { trips, order: learned.order.join(', ') });
    this.shadowRoot.querySelector('.store-order-use-learned').hidden = applied;
  }

  _setStoreOrder(order) {
    if (!this._config) return;
    const config = { ...this._config };
    if (order === undefined) delete config.store_order;
    else config.store_order = order;
    this._emitConfig(config);
    this._renderStoreOrder();
  }

  _describeEntry(entry) {
    const key = entry.toLocaleLowerCase();
    const catalog = this._storeCatalog || [];
    const category = catalog.find(group => group.name.toLocaleLowerCase() === key);
    if (category) return { category, meta: localize(this._hass, 'catalog_editor.entry_category', { count: category.products.length }) };
    const owner = catalog.find(group => [...group.products, ...(group.titles || [])].some(product => product.toLocaleLowerCase() === key));
    return { meta: owner ? localize(this._hass, 'catalog_editor.entry_product', { category: owner.name }) : localize(this._hass, 'catalog_editor.entry_unknown') };
  }

  _renderStoreOrder(pickerOnly = false) {
    if (!this._rendered || !this._config) return;
    this._renderLearned();
    const catalog = this._storeCatalog || [];
    const order = this._storeOrder();
    const byItem = this._config.store_sort === 'item';
    const listed = new Set(order.map(entry => entry.toLocaleLowerCase()));
    const picker = this.shadowRoot.querySelector('.store-order-picker');
    const signature = JSON.stringify([catalog, order, byItem, Array.isArray(this._config.store_order)]);
    if (!pickerOnly && signature !== this._storeOrderSignature) {
      this._storeOrderSignature = signature;
      this.shadowRoot.querySelector('.store-order-reset').hidden = !Array.isArray(this._config.store_order);
      this.shadowRoot.querySelector('.store-order-hint').textContent = byItem
        ? localize(this._hass, 'catalog_editor.order_hint_items')
        : localize(this._hass, 'catalog_editor.order_hint_categories');
      const list = this.shadowRoot.querySelector('.store-order-list');
      const focus = this._storeOrderFocus;
      this._storeOrderFocus = null;
      list.replaceChildren(...order.map((entry, index) => this._storeOrderRow(order, entry, index)));
      if (focus) {
        const row = list.children[focus.index];
        (row?.querySelector(`.${focus.className}:not(:disabled)`) || row?.querySelector('button:not(:disabled)'))?.focus();
      }
      const previous = picker.value;
      const options = [option(localize(this._hass, 'catalog_editor.order_picker_placeholder'), '')];
      options[0].disabled = true;
      const categories = catalog.filter(group => !listed.has(group.name.toLocaleLowerCase()));
      if (categories.length) {
        const group = document.createElement('optgroup');
        group.label = localize(this._hass, 'catalog_editor.categories');
        group.append(...categories.map(category => option(category.name, category.name)));
        options.push(group);
      }
      for (const category of catalog) {
        const products = category.products.filter(product => !listed.has(product.toLocaleLowerCase()));
        if (!products.length) continue;
        const group = document.createElement('optgroup');
        group.label = category.name;
        group.append(...products.map(product => option(product, product)));
        options.push(group);
      }
      picker.replaceChildren(...options);
      picker.value = previous && [...picker.querySelectorAll('option')].some(entry => entry.value === previous) ? previous : '';
      picker.disabled = options.length === 1;
    }
    this.shadowRoot.querySelector('.store-order-add-button').disabled = !picker.value;
  }

  _storeOrderRow(order, entry, index) {
    const row = document.createElement('li');
    row.className = 'store-order-row';
    row.dataset.entry = entry;
    const text = document.createElement('span');
    text.className = 'store-order-text';
    const name = document.createElement('span');
    name.className = 'store-order-name';
    name.textContent = entry;
    const meta = document.createElement('span');
    meta.className = 'store-order-meta';
    const { category, meta: description } = this._describeEntry(entry);
    meta.textContent = description;
    text.append(name, meta);
    const tools = document.createElement('span');
    tools.className = 'store-order-tools';
    const edit = (next, focusIndex, className) => {
      this._storeOrderFocus = { index: focusIndex, className };
      this._setStoreOrder(next);
    };
    for (const [direction, offset, iconName] of [['up', -1, 'mdi:arrow-up'], ['down', 1, 'mdi:arrow-down']]) {
      const move = iconButton(localize(this._hass, `catalog_editor.move_${direction}`, { name: entry }), iconName, `store-order-${direction}`);
      move.disabled = index + offset < 0 || index + offset >= order.length;
      move.addEventListener('click', () => {
        const next = [...order];
        next.splice(index + offset, 0, ...next.splice(index, 1));
        edit(next, index + offset, `store-order-${direction}`);
      });
      tools.append(move);
    }
    if (category?.products.length) {
      const split = iconButton(localize(this._hass, 'catalog_editor.split', { name: entry }), 'mdi:arrow-split-horizontal', 'store-order-split');
      split.addEventListener('click', () => {
        const listed = new Set(order.map(value => value.toLocaleLowerCase()));
        const products = category.products.filter(product => !listed.has(product.toLocaleLowerCase()));
        edit([...order.slice(0, index), ...products, ...order.slice(index + 1)], index, 'store-order-down');
      });
      tools.append(split);
    } else {
      const spacer = document.createElement('span');
      spacer.className = 'store-order-spacer';
      tools.append(spacer);
    }
    const remove = iconButton(localize(this._hass, 'catalog_editor.remove', { name: entry }), 'mdi:close', 'store-order-remove');
    remove.addEventListener('click', () => {
      edit(order.filter((_, position) => position !== index), Math.min(index, order.length - 2), 'store-order-remove');
    });
    tools.append(remove);
    row.append(text, tools);
    return row;
  }

  _change(field, value) {
    if (!this._config || value == null) return;
    const config = { ...this._config };
    const defaults = ['layout', 'image_base', 'list_prefix', 'enable_quantity', 'quantity_step', 'quantity_max', 'keep_at_zero'];
    const target = defaults.includes(field) ? { ...(config.item_options || {}) } : config;
    if (defaults.includes(field)) config.item_options = target;
    const key = field === 'keep_at_zero' ? 'remove_zero' : field;
    let next = value;
    if (['columns', 'quantity_step', 'quantity_max'].includes(field)) {
      next = value === '' ? undefined : Number(value);
      if (next !== undefined && (!Number.isInteger(next) || next < 1 || (field === 'columns' && next > 6))) return;
    } else if ([...SHOWN, 'enable_quantity'].includes(field)) next = value ? undefined : false;
    else if (field === 'fixed_columns' || field === 'auto_sort') next = value ? true : undefined;
    else if (field === 'keep_at_zero') next = value ? false : undefined;
    else if (field === 'layout') {
      if (value !== 'vertical' && value !== 'horizontal') return;
      next = value === 'vertical' ? undefined : value;    } else if (field === 'product_order') {
      if (value !== 'catalog' && value !== 'name') return;
      next = value === 'name' ? value : undefined;    } else if (field === 'missing_products') {
      if (!MISSING_OPTIONS.some(option => option.value === value)) return;
      next = value === 'bottom' ? undefined : value;
    } else if (field === 'store_sort') {
      if (!SELECTS.store_sort.includes(value)) return;
      next = value === 'category' ? undefined : value;
    } else if (typeof value === 'string') next = value.trim() || undefined;
    if (next === undefined) delete target[key];
    else target[key] = next;
    if (field === 'catalog_entity') {
      delete config.catalog_attribute;
      Object.assign(config, findCatalogSource(this._hass, config.catalog_entity));
    }
    if (config.item_options && !Object.keys(config.item_options).length) delete config.item_options;
    this._emitConfig(config);
    if (['fixed_columns', 'catalog_entity', 'catalog_attribute'].includes(field)) this._updateValues();
    if (field === 'store_sort') this._renderStoreOrder();
  }

  _openProducts() {
    if (this._products || !this._config?.catalog_entity) return;
    const products = document.createElement('shopping-list-catalog-products');
    this._products = products;
    products.hass = this._hass;
    products.addEventListener('catalog-products-closed', () => {
      if (this._products !== products) return;
      products.remove();
      this._products = null;
      this.shadowRoot.querySelector('.catalog-form').hidden = false;
      this.dispatchEvent(new CustomEvent('catalog-products-toggle', { detail: { open: false } }));
      this.shadowRoot.querySelector('.catalog-edit-products').focus();
    });
    this.shadowRoot.querySelector('.catalog-form').hidden = true;
    this.shadowRoot.append(products);
    this.dispatchEvent(new CustomEvent('catalog-products-toggle', { detail: { open: true } }));
    products.open(this._config.catalog_entity, this._config);
  }

  _downloadStarter() {
    const catalog = {
      Fruits: [{ title: 'Apple', types: ['Gala', 'Granny Smith'] }, { title: 'Banana' }],
      'Dairy and Eggs': [{ title: 'Milk' }, { title: 'Milk', subtitle: 'Lactose-free' }, { title: 'Eggs' }],
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(catalog, null, 2) + '\n'], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'shopping_items.json';
    download.hidden = true;
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  _emitConfig(config) {
    if (JSON.stringify(config) === JSON.stringify(this._config)) return;
    this._config = config;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('shopping-list-catalog-editor')) {
  customElements.define('shopping-list-catalog-editor', ShoppingListCatalogEditor);
}

class ShoppingListCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._rendered = false;
    this._hasInitialized = false;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered) { this._render(); return; }
    if (this._catalogEditor) {
      this._catalogEditor.hass = hass;
      return;
    }
    this.shadowRoot.querySelectorAll(
      'ha-entity-picker, ha-icon-picker, ha-picture-upload, shopping-list-variants-editor'
    ).forEach(el => { el.hass = hass; });
  }

  setConfig(config) {
    const previousMode = this._config?.mode || 'single';
    if (this._productDefaults) {
      this._product = { ...config };
      this._config = { ...this._productDefaults, ...config };
    } else this._config = { ...config };
    if (!this._rendered) return;
    if (previousMode !== (config.mode || 'single')) this._render();
    else if (this._catalogEditor) this._catalogEditor.setConfig(this._config);
    else this._updateFormValues();
  }

  /** Edit one catalog product: set before setConfig; config-changed then carries the product. */
  set productDefaults(defaults) {
    this._productDefaults = defaults;
  }

  _render() {
    if (!this.shadowRoot || !this._hass) return;
    if (this._config?.mode === 'catalog') {
      this._renderCatalog();
      return;
    }
    this._catalogEditor = null;

    const todoEntities = Object.keys(this._hass.states).filter(id => id.startsWith('todo.'));
    const hasTodoEntities = todoEntities.length > 0 || !!this._productDefaults;

    // HA 2026.x removed `ha-textfield` (replaced by web-awesome based
    // `ha-input`). Prefer the legacy element when it is still registered for
    // backward compatibility, otherwise fall back to `ha-input`. Both expose a
    // `.value` property and emit native input/change events, and both ignore
    // each other's helper attribute (`helper` vs `hint`), so we set both.
    const TF = (!customElements.get('ha-textfield') && customElements.get('ha-input'))
      ? 'ha-input' : 'ha-textfield';
    const t = (key, values, markup) => localizeHtml(this._hass, key, values, markup);
    const code = text => `<code>${text}</code>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        [hidden] { display: none !important; }
        .card-config { display: flex; flex-direction: column; gap: 12px; }
        ha-expansion-panel {
          --expansion-panel-summary-padding: 0 16px;
          --expansion-panel-content-padding: 0;
          border: 1px solid var(--divider-color);
          border-radius: 8px;
          background: var(--card-background-color);
          overflow: hidden;
        }
        .panel-body {
          padding: 0 16px 16px 16px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .row { display: flex; gap: 12px; }
        .row > * { flex: 1; min-width: 0; }
        ha-textfield,
        ha-input,
        ha-entity-picker,
        ha-icon-picker,
        ha-select,
        ha-picture-upload { width: 100%; display: block; }
        .toggle-row {
          display: flex; align-items: center; gap: 16px;
          padding: 4px 0;
          cursor: pointer;
          user-select: none;
        }
        .toggle-row ha-switch { flex-shrink: 0; }
        .toggle-text { display: flex; flex-direction: column; flex: 1; min-width: 0; }
        .toggle-title {
          font-size: 14px; font-weight: 500;
          color: var(--primary-text-color);
        }
        .toggle-desc {
          font-size: 12px; line-height: 1.4;
          color: var(--secondary-text-color); margin-top: 2px;
        }
        .color-group { display: flex; flex-direction: column; gap: 8px; }
        .color-group-label {
          font-size: 13px; font-weight: 500;
          color: var(--secondary-text-color);
          text-transform: uppercase; letter-spacing: 0.04em;
          margin-bottom: -4px;
        }
        .color-row {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 8px; align-items: center;
        }
        .swatch {
          width: 40px; height: 40px; padding: 0;
          border: 1px solid var(--divider-color);
          border-radius: 6px; cursor: pointer; background: none;
          flex-shrink: 0;
        }
        .hint {
          font-size: 12px; line-height: 1.4;
          color: var(--secondary-text-color);
        }
        .hint code {
          direction: ltr; unicode-bidi: isolate;
          background: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.08);
          padding: 1px 4px; border-radius: 3px;
          font-size: 11px;
        }
        .info-box {
          background: var(--warning-color);
          color: var(--primary-background-color);
          padding: 10px 14px; border-radius: 8px;
          font-size: 13px; line-height: 1.5;
        }
        .info-box a { color: inherit; text-decoration: underline; }
        .image-fallback {
          display: flex; flex-direction: column; gap: 6px;
        }
        .types-field { display: flex; flex-direction: column; gap: 6px; }
        .types-label {
          font-size: 13px; font-weight: 500;
          color: var(--secondary-text-color);
        }
      </style>

      <div class="card-config">
        ${!hasTodoEntities ? `
          <div class="info-box">
            <strong>${t('editor.no_todo_title')}</strong>
            ${t('editor.no_todo_text')}
            <a href="https://www.home-assistant.io/integrations/todo/" target="_blank" rel="noopener">${t('editor.learn_more')}</a>
          </div>
        ` : ''}

        <ha-expansion-panel outlined expanded header="${t('editor.panel_content')}" data-panel="content">
          <div class="panel-body">
            <ha-entity-picker id="todo_list" label="${t('editor.todo_entity')}" required ${this._productDefaults ? 'hidden' : ''}></ha-entity-picker>
            <div class="row">
              <${TF} id="title" label="${t('editor.title')}" required></${TF}>
              <${TF} id="subtitle" label="${t('editor.subtitle')}"></${TF}>
            </div>
            <div class="types-field">
              <span class="types-label">${t('editor.variants')}</span>
              <shopping-list-variants-editor id="types"></shopping-list-variants-editor>
            </div>
            <ha-select id="types_sort" label="${t('editor.types_sort')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="none">${t('editor.sort_as_listed')}</mwc-list-item>
              <mwc-list-item value="asc">${t('editor.sort_asc')}</mwc-list-item>
              <mwc-list-item value="desc">${t('editor.sort_desc')}</mwc-list-item>
            </ha-select>
            <ha-picture-upload id="image_upload"></ha-picture-upload>
            <div class="image-fallback">
              <${TF} id="image" label="${t('editor.image_url_optional')}" placeholder="${t('editor.image_url_placeholder')}"></${TF}>
              <${TF} id="image_base" label="${t('editor.image_base_optional')}" placeholder="/local/images/shopping-list/"></${TF}>
              <div class="hint">${t('editor.image_hint', {}, { file: code('title.png') })}</div>
            </div>
            <${TF} id="list_prefix" label="${t('editor.list_prefix_optional')}" placeholder="${t('editor.list_prefix_placeholder')}" helper="${t('editor.list_prefix_helper')}" hint="${t('editor.list_prefix_helper')}"></${TF}>
          </div>
        </ha-expansion-panel>

        <ha-expansion-panel outlined header="${t('editor.panel_layout')}" data-panel="layout">
          <div class="panel-body">
            <ha-select id="layout" label="${t('editor.layout')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="horizontal">${t('editor.horizontal')}</mwc-list-item>
              <mwc-list-item value="vertical">${t('editor.vertical')}</mwc-list-item>
            </ha-select>
            <label class="toggle-row">
              <ha-switch id="show_name"></ha-switch>
              <div class="toggle-text">
                <span class="toggle-title">${t('editor.show_name')}</span>
                <span class="toggle-desc">${t('editor.show_name_desc')}</span>
              </div>
            </label>
            <label class="toggle-row">
              <ha-switch id="colorize_background"></ha-switch>
              <div class="toggle-text">
                <span class="toggle-title">${t('editor.colorize')}</span>
                <span class="toggle-desc">${t('editor.colorize_desc')}</span>
              </div>
            </label>
          </div>
        </ha-expansion-panel>

        <ha-expansion-panel outlined header="${t('editor.panel_icons')}" data-panel="icons">
          <div class="panel-body">
            <div class="color-group">
              <span class="color-group-label">${t('editor.off_state')}</span>
              <ha-icon-picker id="off_icon" label="${t('editor.off_icon')}"></ha-icon-picker>
              <div class="color-row">
                <${TF} id="off_color" label="${t('editor.off_color')}"></${TF}>
                <input type="color" class="swatch" id="off_color_picker" title="${t('editor.pick_off_color')}" />
              </div>
            </div>
            <div class="color-group">
              <span class="color-group-label">${t('editor.on_state')}</span>
              <ha-icon-picker id="on_icon" label="${t('editor.on_icon')}"></ha-icon-picker>
              <div class="color-row">
                <${TF} id="on_color" label="${t('editor.on_color')}"></${TF}>
                <input type="color" class="swatch" id="on_color_picker" title="${t('editor.pick_on_color')}" />
              </div>
            </div>
            <div class="hint">
              ${t('editor.color_hint', {}, { names: `${code('red')}, ${code('blue')}, ${code('green')}`, hex: code('#hex') })}
            </div>
          </div>
        </ha-expansion-panel>

        <ha-expansion-panel outlined header="${t('editor.panel_behavior')}" data-panel="behavior">
          <div class="panel-body">
            <label class="toggle-row">
              <ha-switch id="enable_quantity"></ha-switch>
              <div class="toggle-text">
                <span class="toggle-title">${t('editor.enable_quantity')}</span>
                <span class="toggle-desc">${t('editor.enable_quantity_desc')}</span>
              </div>
            </label>
            <div class="row">
              <${TF} id="quantity_step" label="${t('editor.quantity_step')}" type="number" min="1" max="99" helper="${t('editor.quantity_step_helper')}" hint="${t('editor.quantity_step_helper')}"></${TF}>
              <${TF} id="quantity_max" label="${t('editor.quantity_max')}" type="number" min="1" max="999" helper="${t('editor.quantity_max_helper')}" hint="${t('editor.quantity_max_helper')}"></${TF}>
            </div>
            <label class="toggle-row">
              <ha-switch id="keep_at_zero"></ha-switch>
              <div class="toggle-text">
                <span class="toggle-title">${t('editor.keep_zero')}</span>
                <span class="toggle-desc">${t('editor.keep_zero_desc')}</span>
              </div>
            </label>
            <ha-select id="hold_action" label="${t('editor.hold_action')}" naturalMenuWidth fixedMenuPosition>
              <mwc-list-item value="default">${t('editor.hold_remove')}</mwc-list-item>
              <mwc-list-item value="more-info">${t('editor.hold_more_info')}</mwc-list-item>
              <mwc-list-item value="none">${t('editor.hold_none')}</mwc-list-item>
            </ha-select>
            <label class="toggle-row">
              <ha-switch id="haptic"></ha-switch>
              <div class="toggle-text">
                <span class="toggle-title">${t('editor.haptic')}</span>
                <span class="toggle-desc">${t('editor.haptic_desc')}</span>
              </div>
            </label>
            <label class="toggle-row">
              <ha-switch id="show_undo"></ha-switch>
              <div class="toggle-text">
                <span class="toggle-title">${t('editor.undo')}</span>
                <span class="toggle-desc">${t('editor.undo_desc')}</span>
              </div>
            </label>
          </div>
        </ha-expansion-panel>
      </div>
    `;

    if (!this._productDefaults) this._renderModeSelector();

    // Wire hass-consuming components
    const ep = this.shadowRoot.querySelector('#todo_list');
    ep.hass = this._hass;
    ep.includeDomains = ['todo'];
    ep.allowCustomEntity = false;
    this.shadowRoot.querySelectorAll('ha-icon-picker').forEach(el => { el.hass = this._hass; });

    // Trigger lazy-loading of ha-picture-upload if HA hasn't loaded it yet.
    this._ensurePictureUploadLoaded();
    const pu = this.shadowRoot.querySelector('#image_upload');
    if (pu) {
      pu.hass = this._hass;
      pu.original = false;
      pu.crop = undefined;
      pu.addEventListener('change', () => {
        if (this.shadowRoot.querySelector('#image_upload') !== pu) return;
        const tf = this.shadowRoot.querySelector('#image');
        tf.value = pu.value || '';
        this._handleConfigChanged();
      });
    }

    // Field change listeners (non-select)
    this.shadowRoot.querySelectorAll(
      'ha-textfield, ha-input, ha-switch, ha-entity-picker, ha-icon-picker'
    ).forEach(el => {
      const handler = () => this._handleConfigChanged();
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
      el.addEventListener('value-changed', handler);
    });

    const typesEl = this.shadowRoot.querySelector('#types');
    typesEl.hass = this._hass;
    typesEl.addEventListener('value-changed', event => {
      event.stopPropagation();
      if (this.shadowRoot.querySelector('#types') !== typesEl) return;
      const config = { ...this._config };
      if (event.detail.value.length) config.types = event.detail.value;
      else delete config.types;
      this._emitConfig(config);
    });

    // ha-select needs special handling. In HA 2026.x, ha-select was rewritten
    // to use ha-dropdown internally and IGNORES slotted <mwc-list-item>
    // children - it only renders from the `.options` property. Older HA uses
    // slotted children and fires `selected` with ev.detail.index (not value).
    // We set `.options` for the new component and keep the children for the
    // old one, then normalize the event shape.
    const SELECT_OPTIONS = {
      layout: [
        { value: 'horizontal', label: localize(this._hass, 'editor.horizontal') },
        { value: 'vertical', label: localize(this._hass, 'editor.vertical') },
      ],
      hold_action: [
        { value: 'default', label: localize(this._hass, 'editor.hold_remove') },
        { value: 'more-info', label: localize(this._hass, 'editor.hold_more_info') },
        { value: 'none', label: localize(this._hass, 'editor.hold_none') },
      ],
      types_sort: [
        { value: 'none', label: localize(this._hass, 'editor.sort_as_listed') },
        { value: 'asc', label: localize(this._hass, 'editor.sort_asc') },
        { value: 'desc', label: localize(this._hass, 'editor.sort_desc') },
      ],
    };
    this.shadowRoot.querySelectorAll('ha-select').forEach(el => {
      const opts = SELECT_OPTIONS[el.id];
      if (opts) {
        try { el.options = opts; } catch (_) {}
      }
      const capture = (ev) => {
        ev.stopPropagation();
        let v = ev?.detail?.value;
        // Older mwc-select fires `selected` with ev.detail.index. Map it.
        if ((v == null || v === '') && ev?.detail && typeof ev.detail.index === 'number' && opts) {
          v = opts[ev.detail.index]?.value;
        }
        // Final fallback: whatever the element itself reports.
        if (v == null || v === '') v = el.value;
        if (typeof v === 'string' && v !== '') {
          el._slcValue = v;
          try { if (el.value !== v) el.value = v; } catch (_) {}
        }
        this._handleConfigChanged();
      };
      el.addEventListener('selected', capture);
      el.addEventListener('change', capture);
      el.addEventListener('closed', (e) => e.stopPropagation());
    });

    // Color swatch <-> textfield sync
    ['off', 'on'].forEach(type => {
      const tf = this.shadowRoot.querySelector(`#${type}_color`);
      const cp = this.shadowRoot.querySelector(`#${type}_color_picker`);
      cp.addEventListener('input', () => {
        tf.value = cp.value;
        this._handleConfigChanged();
      });
      tf.addEventListener('input', () => {
        const hex = this._getEditorHex(tf.value);
        if (hex) cp.value = hex;
        this._handleConfigChanged();
      });
    });

    this._rendered = true;
    if (this._config) this._updateFormValues();
  }

  _renderCatalog() {
    this.shadowRoot.innerHTML = '<style>:host { display: block; min-width: 0; } shopping-list-catalog-editor { display: block; min-width: 0; }</style>';
    const editor = document.createElement('shopping-list-catalog-editor');
    this._catalogEditor = editor;
    editor.setConfig(this._config);
    editor.hass = this._hass;
    editor.addEventListener('config-changed', event => {
      event.stopPropagation();
      if (this._catalogEditor !== editor) return;
      this._emitConfig({ ...event.detail.config, type: 'custom:shopping-list-card', mode: 'catalog' });
    });
    editor.addEventListener('catalog-products-toggle', event => {
      if (this._catalogEditor === editor && this._modeSelector) this._modeSelector.hidden = event.detail.open;
    });
    this.shadowRoot.append(editor);
    this._renderModeSelector();
    this._rendered = true;
  }

  _renderModeSelector() {
    const container = document.createElement('div');
    const t = key => localizeHtml(this._hass, key);
    container.innerHTML = `
      <style>
        .card-mode { min-width: 0; padding: 0; margin: 0 0 16px; border: 0; }
        .card-mode legend { padding: 0 0 8px; color: var(--primary-text-color); font-size: 14px; font-weight: 500; }
        .card-mode-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px; padding: 2px; border: 1px solid var(--divider-color, #aaa); border-radius: 6px; background: var(--secondary-background-color); }
        .card-mode label { position: relative; cursor: pointer; min-width: 0; }
        .card-mode input { position: absolute; width: 1px; height: 1px; opacity: 0; }
        .card-mode span { display: flex; align-items: center; justify-content: center; height: 40px; border-radius: 4px; font-size: 14px; color: var(--primary-text-color); }
        .card-mode input:checked + span { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
        .card-mode input:focus-visible + span { outline: 2px solid var(--primary-color); outline-offset: 2px; }
      </style>
      <fieldset class="card-mode">
        <legend>${t('editor.card_mode')}</legend>
        <div class="card-mode-options">
          <label><input type="radio" name="card-mode" value="single"><span>${t('editor.mode_single')}</span></label>
          <label><input type="radio" name="card-mode" value="catalog"><span>${t('editor.mode_catalog')}</span></label>
        </div>
      </fieldset>
    `;
    const mode = this._config?.mode || 'single';
    for (const radio of container.querySelectorAll('input')) {
      radio.checked = radio.value === mode;
      radio.addEventListener('change', () => {
        if (radio.checked) this._changeMode(radio.value);
      });
    }
    this.shadowRoot.prepend(container);
    this._modeSelector = container;
  }

  _changeMode(mode) {
    if (mode === (this._config?.mode || 'single')) return;
    const config = { ...this._config, type: 'custom:shopping-list-card', mode };
    if (mode === 'catalog') {
      const defaults = customElements.get('shopping-list-catalog').getStubConfig(this._hass);
      if (!config.catalog_entity && defaults.catalog_entity) {
        config.catalog_entity = defaults.catalog_entity;
        if (!config.catalog_attribute && defaults.catalog_attribute) config.catalog_attribute = defaults.catalog_attribute;
      }
      if (!config.todo_list && defaults.todo_list) config.todo_list = defaults.todo_list;
    }
    this.setConfig(config);
    this._emitConfig(config);
    this.shadowRoot.querySelector(`.card-mode input[value="${mode}"]`).focus();
  }

  /**
   * Force-load ha-picture-upload by creating a hidden ha-form whose schema
   * uses the image-upload media selector. HA lazy-loads ha-picture-upload
   * the first time that selector is rendered, after which the browser will
   * upgrade our existing <ha-picture-upload> placeholder.
   */
  _ensurePictureUploadLoaded() {
    if (customElements.get('ha-picture-upload')) return;
    try {
      const loader = document.createElement('ha-form');
      loader.style.display = 'none';
      loader.schema = [{
        name: 'image',
        selector: { media: { accept: ['image/*'], image_upload: true, clearable: true, hide_content_type: true } },
      }];
      loader.data = {};
      loader.hass = this._hass;
      this.shadowRoot.appendChild(loader);
      customElements.whenDefined('ha-picture-upload').then(() => {
        const pu = this.shadowRoot.querySelector('#image_upload');
        if (pu) {
          pu.hass = this._hass;
          if (this._config?.image) pu.value = this._config.image;
        }
        const types = this.shadowRoot.querySelector('#types');
        if (types) types.hass = this._hass;
      }).catch(() => {});
      setTimeout(() => loader.remove(), 0);
    } catch (_) { /* ignore */ }
  }

  /** Robust ha-select value reader. Prefers the value captured from the
   *  `selected`/`change` event (stashed on the element as _slcValue) because
   *  mwc-select in newer HA sometimes fires `selected` before updating its
   *  own .value. Falls back to .value, then to the selected item's value. */
  _selectVal(id) {
    const el = this.shadowRoot.querySelector('#' + id);
    if (!el) return '';
    if (typeof el._slcValue === 'string' && el._slcValue !== '') return el._slcValue;
    if (typeof el.value === 'string' && el.value !== '') return el.value;
    const sel = el.selected;
    if (sel && typeof sel.value === 'string' && sel.value !== '') return sel.value;
    return '';
  }

  _getEditorHex(val) {
    if (!val) return '#000000';
    if (val.startsWith('#')) return val;
    const hex = CARD_DEFAULTS.COLOR_MAP[val.toLowerCase()];
    return hex || '#000000';
  }

  _updateFormValues() {
    const s = this.shadowRoot;
    const c = this._config;

    let todoEntity = c.todo_list;
    let shouldAutoPopulate = false;
    if (!todoEntity && this._hass && !this._hasInitialized && !this._productDefaults) {
      const todoEntities = Object.keys(this._hass.states).filter(id => id.startsWith('todo.'));
      if (todoEntities.length > 0) { todoEntity = todoEntities[0]; shouldAutoPopulate = true; }
      this._hasInitialized = true;
    }

    s.querySelector('#title').value = c.title || '';
    s.querySelector('#subtitle').value = c.subtitle || '';
    const typesEl = s.querySelector('#types');
    typesEl.value = c.types;
    typesEl.sort = c.types_sort;
    const sortEl = s.querySelector('#types_sort');
    if (sortEl) {
      const sortVal = (c.types_sort === 'asc' || c.types_sort === 'desc') ? c.types_sort : 'none';
      sortEl.value = sortVal;
      sortEl._slcValue = sortVal;
    }
    s.querySelector('#image').value = c.image || '';
    s.querySelector('#image_base').value = c.image_base || '';
    s.querySelector('#list_prefix').value = c.list_prefix || '';
    const pu = s.querySelector('#image_upload');
    if (pu) pu.value = c.image || '';
    s.querySelector('#todo_list').value = c.todo_list || '';
    s.querySelector('#enable_quantity').checked = !!c.enable_quantity;
    s.querySelector('#keep_at_zero').checked = c.remove_zero === false;
    s.querySelector('#colorize_background').checked = c.colorize_background !== false;
    s.querySelector('#show_name').checked = c.show_name !== false;
    const layoutVal = c.layout === 'vertical' ? 'vertical' : 'horizontal';
    const layoutEl = s.querySelector('#layout');
    layoutEl.value = layoutVal;
    layoutEl._slcValue = layoutVal;
    s.querySelector('#haptic').checked = !!c.haptic;
    s.querySelector('#show_undo').checked = c.show_undo !== false;
    const holdVal = (c.hold_action?.action) || 'default';
    const holdEl = s.querySelector('#hold_action');
    holdEl.value = holdVal;
    holdEl._slcValue = holdVal;
    s.querySelector('#quantity_step').value = c.quantity_step != null ? c.quantity_step : '';
    s.querySelector('#quantity_max').value = c.quantity_max != null ? c.quantity_max : '';

    if (shouldAutoPopulate && todoEntity) {
      s.querySelector('#todo_list').value = todoEntity;
      setTimeout(() => this._handleConfigChanged(), 100);
    }

    ['off','on'].forEach(type => {
      s.querySelector(`#${type}_icon`).value = c[`${type}_icon`] || CARD_DEFAULTS[`DEFAULT_${type.toUpperCase()}_ICON`];
      const col = c[`${type}_color`] || CARD_DEFAULTS[`DEFAULT_${type.toUpperCase()}_COLOR`];
      s.querySelector(`#${type}_color`).value = col;
      s.querySelector(`#${type}_color_picker`).value = this._getEditorHex(col);
    });
  }

  _handleConfigChanged() {
    if (this._config?.mode === 'catalog') return;
    const s = this.shadowRoot;
    const n = { ...this._config };

    n.title = s.querySelector('#title').value;
    const sub = s.querySelector('#subtitle').value;
    if (sub) n.subtitle = sub; else delete n.subtitle;
    const sortVal = this._selectVal('types_sort');
    if (sortVal === 'asc' || sortVal === 'desc') n.types_sort = sortVal; else delete n.types_sort;
    s.querySelector('#types').sort = sortVal;
    const img = s.querySelector('#image').value;
    if (img) n.image = img; else delete n.image;
    const imgBase = s.querySelector('#image_base').value.trim();
    if (imgBase) n.image_base = imgBase; else delete n.image_base;
    const prefix = s.querySelector('#list_prefix').value.trim();
    if (prefix) n.list_prefix = prefix; else delete n.list_prefix;
    if (!this._productDefaults) n.todo_list = s.querySelector('#todo_list').value;

    const enableQty = s.querySelector('#enable_quantity').checked;
    if (enableQty) n.enable_quantity = true; else delete n.enable_quantity;

    // `remove_zero` defaults to true (delete at zero); only persist the opt-out.
    const keepAtZero = s.querySelector('#keep_at_zero').checked;
    if (keepAtZero) n.remove_zero = false; else delete n.remove_zero;

    const colorBg = s.querySelector('#colorize_background').checked;
    if (colorBg) delete n.colorize_background; else n.colorize_background = false;

    const showName = s.querySelector('#show_name').checked;
    if (showName) delete n.show_name; else n.show_name = false;

    const haptic = s.querySelector('#haptic').checked;
    if (haptic) n.haptic = true; else delete n.haptic;

    if (s.querySelector('#show_undo').checked) delete n.show_undo; else n.show_undo = false;

    const layoutVal = this._selectVal('layout');
    if (layoutVal === 'vertical') n.layout = 'vertical'; else delete n.layout;

    const holdVal = this._selectVal('hold_action') || 'default';
    if (holdVal === 'default') delete n.hold_action;
    else n.hold_action = { action: holdVal };

    const stepRaw = s.querySelector('#quantity_step').value;
    const stepNum = parseInt(stepRaw, 10);
    if (stepRaw && !isNaN(stepNum) && stepNum > 1) n.quantity_step = stepNum;
    else delete n.quantity_step;

    const maxRaw = s.querySelector('#quantity_max').value;
    const maxNum = parseInt(maxRaw, 10);
    if (maxRaw && !isNaN(maxNum) && maxNum > 0) n.quantity_max = maxNum;
    else delete n.quantity_max;

    ['off','on'].forEach(type => {
      const icon = s.querySelector(`#${type}_icon`).value;
      if (icon === CARD_DEFAULTS[`DEFAULT_${type.toUpperCase()}_ICON`]) delete n[`${type}_icon`];
      else n[`${type}_icon`] = icon;

      const col = s.querySelector(`#${type}_color`).value;
      if (col === CARD_DEFAULTS[`DEFAULT_${type.toUpperCase()}_COLOR`]) delete n[`${type}_color`];
      else n[`${type}_color`] = col;
    });

    this._emitConfig(n);
  }

  _emitConfig(config) {
    this._config = config;
    const detail = { config: this._productDefaults ? productFromForm(config, this._product, this._productDefaults) : config };
    this.dispatchEvent(new CustomEvent('config-changed', { detail, bubbles: true, composed: true }));
  }
}
if (!customElements.get('shopping-list-card-editor')) {
  customElements.define('shopping-list-card-editor', ShoppingListCardEditor);
}

class ShoppingListUndo extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: inline-flex; flex-shrink: 0; width: var(--undo-size, 36px); height: var(--undo-size, 36px); }
        :host([hidden]) { display: none; }
        .undo { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 100%; height: 100%; padding: 0; border: 0; border-radius: var(--undo-radius, 4px); background: var(--undo-background, transparent); color: inherit; font: inherit; cursor: pointer; transition: background-color .2s; }
        .undo:hover { background: var(--undo-hover-background, var(--secondary-background-color)); }
        .undo:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
        .undo:disabled { opacity: .45; cursor: default; }
        .undo.has-error { color: var(--error-color, #db4437); }
        ha-icon { --mdc-icon-size: var(--undo-icon-size, 24px); }
        .live, .error { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      </style>
      <button class="undo" type="button"><ha-icon icon="mdi:undo"></ha-icon></button>
      <span class="live" role="status" aria-live="polite"></span>
      <span class="error" role="alert"></span>
    `;
    this.shadowRoot.querySelector('.undo').addEventListener('click', event => {
      event.stopPropagation();
      void this._restore();
    });
  }

  update(store, snapshot, keys = null) {
    if (this._store !== store || this._undoId !== snapshot?.undo?.id) this._error = '';
    this._store = store;
    this._undoId = snapshot?.undo?.id;
    this._keys = keys;
    this._render(snapshot);
  }

  _render(snapshot) {
    const undo = snapshot?.undo;
    this.hidden = !undo || !!this._keys && !undo.keys.some(key => this._keys.includes(key));
    if (this.hidden) return;
    const hass = this._store?.hass;
    const message = undo.busy ? localize(hass, 'undo.restoring')
      : undo.count === 1 ? localize(hass, 'undo.removed_item', { name: undo.summary })
        : localize(hass, 'undo.removed_items', { count: undo.count });
    const button = this.shadowRoot.querySelector('.undo');
    const label = undo.busy ? message : localize(hass, 'undo.label', { message });
    button.disabled = undo.busy || !this._store?.ready || !!snapshot.pending.size;
    button.title = this._error ? `${label}. ${this._error}` : label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-busy', String(undo.busy));
    button.classList.toggle('has-error', !!this._error);
    this.shadowRoot.querySelector('.live').textContent = message;
    this.shadowRoot.querySelector('.error').textContent = this._error || '';
  }

  async _restore() {
    const store = this._store;
    const undoId = this._undoId;
    if (!store || this.hidden) return;
    this._error = '';
    try {
      await store.undoLastRemoval(undoId);
    } catch (error) {
      if (this.isConnected && this._store === store && this._undoId === undoId) {
        this._error = error.message || localize(store.hass, 'undo.failed');
      }
    } finally {
      if (this.isConnected && this._store === store) this._render(store.snapshot);
    }
  }
}

if (!customElements.get('shopping-list-undo')) {
  customElements.define('shopping-list-undo', ShoppingListUndo);
}

const MISSING_MODES = ['bottom', 'suggested', 'button', 'hidden'];
const AUTO_SORT_DELAY = 800;
const SORT_MESSAGE_TIMEOUT = 4000;

function shortDate(value, language) {
  const [year, month, day] = String(value).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return String(value);
  try { return date.toLocaleDateString(language, { month: 'short', day: 'numeric' }); }
  catch { return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
}

function textButton(label, iconName, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `catalog-text-button ${className}`;
  const icon = document.createElement('ha-icon');
  icon.setAttribute('icon', iconName);
  const text = document.createElement('span');
  text.textContent = label;
  button.append(icon, text);
  return button;
}

function suggestionText(hass, info) {
  const every = Number(info.every) || 0;
  const since = Number(info.since) || 0;
  const frequency = every === 7 ? localize(hass, 'catalog.suggestion_weekly')
    : every === 1 ? localize(hass, 'catalog.suggestion_daily')
      : localize(hass, 'catalog.suggestion_every', { count: every });
  return localize(hass, 'catalog.suggestion', {
    frequency, since: localize(hass, 'catalog.suggestion_since', { count: since }),
  });
}

class ShoppingListCatalogCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._groups = [];
    this._sections = new Map();
    this._products = new Map();
    this._category = null;
    this._query = '';
    this._onList = false;
    this._suggestedOnly = false;
    this._missingOpen = false;
    this._missingState = new Map();
    this._missingSignature = null;
    this._store = null;
    this._unsubscribe = null;
    this._snapshot = null;
    this._sourceError = null;
    this._sourceSignature = null;
    this._sourceEntity = null;
    this._needsSource = true;
    this._listRequest = null;
    this._listCard = null;
    this._addRequest = null;
    this._storeGroups = [];
    this._sortRequest = null;
    this._sortState = null;
    this._sortMessageTimer = null;
    this._autoSortTimer = null;
    this._knownUids = null;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; position: relative; min-width: 0; container-type: inline-size; color: var(--primary-text-color); }
        * { box-sizing: border-box; }
        [hidden] { display: none !important; }
        .catalog-header { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
        .catalog-title { flex: 1; margin: 0; min-width: 0; font-size: 20px; line-height: 1.3; font-weight: 500; overflow-wrap: anywhere; }
        .catalog-counter { color: var(--secondary-text-color); font-size: 12px; white-space: nowrap; direction: ltr; unicode-bidi: isolate; }
        button { font: inherit; color: inherit; cursor: pointer; }
        button:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
        .catalog-icon-button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0; border: 0; border-radius: 4px; background: transparent; flex-shrink: 0; }
        .catalog-icon-button:hover { background: var(--secondary-background-color); }
        .catalog-icon-button:disabled { opacity: .45; cursor: default; }
        .catalog-sort[data-unsorted="true"] { color: var(--primary-color); }
        .catalog-sort-message { margin: 8px 0 0; color: var(--secondary-text-color); font-size: 13px; overflow-wrap: anywhere; }
        .catalog-sort-message:empty { display: none; }
        .catalog-sort-message[data-error="true"] { color: var(--error-color, #db4437); }
        .catalog-list-panel { margin-block: 16px; border-block: 1px solid var(--divider-color); padding-block: 12px; }
        .catalog-list-header { display: flex; align-items: center; gap: 8px; }
        .catalog-list-title { flex: 1; margin: 0; min-width: 0; font-size: 16px; font-weight: 500; overflow-wrap: anywhere; }
        .catalog-list-content { margin-top: 8px; max-height: 65vh; overflow: auto; --ha-card-box-shadow: none; --ha-card-border-width: 0; --ha-card-border-radius: 0; }
        .catalog-list-content > * { display: block; }
        .catalog-add-form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
        .catalog-add-input { flex: 1 1 160px; width: 0; min-width: 0; height: 44px; border: 1px solid var(--divider-color, #aaa); border-radius: 6px; background: var(--card-background-color); color: var(--primary-text-color); padding: 8px 12px; font: inherit; font-size: 14px; }
        .catalog-add-suggestions { flex: 1 0 100%; display: flex; flex-wrap: wrap; gap: 6px; }
        .catalog-add-suggestions:empty { display: none; }
        .catalog-add-message { flex: 1 0 100%; color: var(--secondary-text-color); font-size: 13px; overflow-wrap: anywhere; }
        .catalog-add-message:empty { display: none; }
        .catalog-add-message[data-error="true"] { color: var(--error-color, #db4437); }
        .catalog-toolbar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .catalog-search { display: flex; flex: 1 1 180px; align-items: center; min-width: 0; height: 44px; padding-inline: 10px 4px; gap: 8px; border: 1px solid var(--divider-color, #aaa); border-radius: 6px; background: var(--card-background-color); }
        .catalog-search ha-icon { flex-shrink: 0; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
        .catalog-search input { min-width: 0; width: 100%; padding: 8px 0; border: 0; outline: 0; background: transparent; color: var(--primary-text-color); font: inherit; font-size: 14px; }
        .catalog-search:focus-within { outline: 2px solid var(--primary-color); outline-offset: 1px; }
        .catalog-search input::-webkit-search-cancel-button { -webkit-appearance: none; }
        .catalog-on-list { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; font-size: 14px; cursor: pointer; white-space: nowrap; }
        .catalog-on-list input { width: 18px; height: 18px; accent-color: var(--primary-color); }
        .catalog-tabs { display: flex; gap: 2px; overflow-x: auto; margin: 12px 0 0; border-bottom: 1px solid var(--divider-color); scrollbar-width: thin; }
        .catalog-tab { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; min-height: 44px; padding: 8px 12px; border: 0; border-bottom: 2px solid transparent; background: transparent; font-size: 14px; color: var(--secondary-text-color); white-space: nowrap; }
        .catalog-tab[aria-selected="true"] { color: var(--primary-color); border-bottom-color: var(--primary-color); }
        .catalog-tab-count { font-size: 12px; opacity: .8; }
        .catalog-section { margin: 18px 0 0; }
        .catalog-category-heading { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; }
        .catalog-category-title, .catalog-missing-title { margin: 0; min-width: 0; font-size: 16px; font-weight: 500; line-height: 1.4; overflow-wrap: anywhere; }
        .catalog-category-count, .catalog-missing-count { color: var(--secondary-text-color); font-size: 12px; }
        .catalog-grid { display: grid; grid-template-columns: repeat(var(--catalog-columns, 4), minmax(0, 1fr)); gap: 8px; align-items: start; }
        .catalog-grid > shopping-list-card { display: block; min-width: 0; }
        .catalog-grid > shopping-list-card[hidden] { display: none !important; }
        :host([data-sync-state]:not([data-sync-state="ready"])) shopping-list-card .list-status { display: none; }
        .catalog-status:not(:empty) { margin-top: 12px; overflow-wrap: anywhere; }
        .catalog-empty { padding: 24px 0; margin: 0; color: var(--secondary-text-color); font-size: 14px; }
        .catalog-missing-toggle { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border: 1px solid var(--divider-color, #aaa); border-radius: 18px; background: transparent; font-size: 14px; white-space: nowrap; }
        .catalog-missing-toggle[aria-expanded="true"] { border-color: var(--primary-color); color: var(--primary-color); }
        .catalog-missing-toggle ha-icon { --mdc-icon-size: 18px; }
        .catalog-missing { margin: 18px 0 0; }
        .catalog-missing-hint { margin: -4px 0 8px; color: var(--secondary-text-color); font-size: 12px; }
        .catalog-missing-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 8px; align-items: start; }
        .catalog-missing-item { display: grid; align-content: start; gap: 6px; padding: 10px 12px; border: 1px dashed var(--divider-color, #aaa); border-radius: var(--ha-card-border-radius, 12px); background: var(--card-background-color); }
        .catalog-missing-head { display: flex; align-items: flex-start; gap: 8px; }
        .catalog-missing-text { flex: 1; min-width: 0; display: grid; }
        .catalog-missing-name { font-weight: 500; overflow-wrap: anywhere; }
        .catalog-missing-meta, .catalog-missing-message { color: var(--secondary-text-color); font-size: 12px; }
        .catalog-missing-message:empty { display: none; }
        .catalog-missing-message[data-error="true"] { color: var(--error-color, #db4437); }
        .catalog-missing-actions, .catalog-missing-form { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .catalog-missing-form { padding-top: 8px; border-top: 1px solid var(--divider-color); }
        .catalog-select { position: relative; display: inline-flex; flex: 1 1 150px; min-width: 0; }
        .catalog-select select { width: 100%; min-width: 0; height: 36px; padding-block: 0; padding-inline: 14px 36px; border: 1px solid var(--divider-color, #aaa); border-radius: 18px; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; font-size: 14px; appearance: none; -webkit-appearance: none; cursor: pointer; }
        .catalog-select select:invalid { color: var(--secondary-text-color); }
        .catalog-select select:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
        .catalog-select ha-icon { position: absolute; inset-inline-end: 10px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
        @supports (appearance: base-select) {
          .catalog-select select, .catalog-select select::picker(select) { appearance: base-select; }
          .catalog-select select { display: flex; align-items: center; }
          .catalog-select select::picker-icon { display: none; }
          .catalog-select select::picker(select) { margin-block: 4px; padding: 6px; border: 1px solid var(--divider-color, #ccc); border-radius: 12px; background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 8px 24px rgba(0, 0, 0, .18); }
          .catalog-select option { padding: 10px 12px; border-radius: 8px; font-size: 14px; }
          .catalog-select option::checkmark { display: none; }
          .catalog-select option:hover, .catalog-select option:focus-visible { background: var(--secondary-background-color, rgba(127,127,127,.12)); outline: none; }
          .catalog-select option:checked { color: var(--primary-color); font-weight: 500; }
        }
        .catalog-text-button { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 10px; border: 0; border-radius: 18px; background: var(--secondary-background-color, rgba(127,127,127,.12)); font-size: 14px; }
        .catalog-text-button ha-icon { --mdc-icon-size: 18px; }
        .catalog-text-button:disabled { opacity: .55; cursor: default; }
        .catalog-text-button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); }
        .catalog-text-button.quiet { background: transparent; color: var(--secondary-text-color); }
        .catalog-text-button.quiet:hover:not(:disabled) { background: var(--secondary-background-color, rgba(127,127,127,.12)); }
        @container (max-width: 900px) { .catalog-grid { grid-template-columns: repeat(var(--catalog-medium-columns, 3), minmax(0, 1fr)); } }
        @container (max-width: 560px) { .catalog-grid { grid-template-columns: repeat(var(--catalog-mobile-columns, 2), minmax(0, 1fr)); } }
        @container (max-width: 300px) { .catalog-grid { grid-template-columns: repeat(var(--catalog-narrow-columns, 1), minmax(0, 1fr)); } .catalog-counter { display: none; } }
      </style>
      <div class="catalog-header">
        <h2 class="catalog-title"></h2>
        <span class="catalog-counter" aria-live="polite"></span>
        <button class="catalog-icon-button catalog-add-toggle" type="button" data-l10n-label="catalog.add_item_to_list" aria-label="Add item to shopping list" title="Add item to shopping list" aria-expanded="false" aria-controls="catalog-add-form"><ha-icon icon="mdi:plus"></ha-icon></button>
        <button class="catalog-icon-button catalog-open-list" type="button" data-l10n-label="catalog.open_list" aria-label="Open shopping list" title="Open shopping list" aria-expanded="false" aria-controls="catalog-list-panel"><ha-icon icon="mdi:format-list-checks"></ha-icon></button>
      </div>
      <div class="catalog-toolbar">
        <label class="catalog-search"><ha-icon icon="mdi:magnify"></ha-icon><input type="search" data-l10n-label="catalog.search_label" data-l10n-placeholder="catalog.search_placeholder" aria-label="Search catalog" placeholder="Search products" autocomplete="off"><button class="catalog-icon-button catalog-clear-search" type="button" data-l10n-label="catalog.clear_search" aria-label="Clear search" title="Clear search" hidden><ha-icon icon="mdi:close"></ha-icon></button></label>
        <label class="catalog-on-list catalog-only-on-list"><input type="checkbox"><span data-l10n="catalog.on_list">On list</span></label>
        <label class="catalog-on-list catalog-only-suggested" hidden data-l10n-title="catalog.suggested_hint" title="Products you usually buy around now"><input type="checkbox"><span data-l10n="catalog.suggested">Suggested</span></label>
        <button class="catalog-missing-toggle" type="button" aria-expanded="false" aria-controls="catalog-missing" hidden><ha-icon icon="mdi:cart-plus"></ha-icon><span class="catalog-missing-toggle-text"></span></button>
        <button class="catalog-icon-button catalog-sort" type="button" aria-label="Sort list in store order" title="Sort list in store order"><ha-icon icon="mdi:sort"></ha-icon></button>
      </div>
      <div class="catalog-sort-message" role="status" aria-live="polite"></div>
      <form class="catalog-add-form" id="catalog-add-form" data-l10n-label="catalog.add_item_to_list" aria-label="Add item to shopping list" hidden>
        <input class="catalog-add-input" type="text" data-l10n-label="catalog.add_input" data-l10n-placeholder="catalog.add_placeholder" aria-label="Item to add" placeholder="Add to shopping list" required autocomplete="off">
        <button class="catalog-icon-button catalog-add-submit" type="submit" data-l10n-label="catalog.add_submit" title="Add item" aria-label="Add item"><ha-icon icon="mdi:plus"></ha-icon></button>
        <button class="catalog-icon-button catalog-add-close" type="button" data-l10n-label="catalog.add_close" title="Close add item" aria-label="Close add item"><ha-icon icon="mdi:close"></ha-icon></button>
        <div class="catalog-add-suggestions" role="group" data-l10n-label="catalog.add_suggestions" aria-label="Suggestions"></div>
        <div class="catalog-add-message" role="status" aria-live="polite"></div>
      </form>
      <section class="catalog-list-panel" id="catalog-list-panel" aria-labelledby="catalog-list-title" hidden>
        <div class="catalog-list-header">
          <h3 class="catalog-list-title" id="catalog-list-title"></h3>
          <button class="catalog-icon-button catalog-close-list" type="button" data-l10n-label="catalog.close_list" title="Close shopping list" aria-label="Close shopping list"><ha-icon icon="mdi:close"></ha-icon></button>
        </div>
        <div class="catalog-list-content"></div>
      </section>
      <div class="catalog-tabs" role="tablist" data-l10n-label="catalog.categories" aria-label="Product categories"></div>
      <div class="catalog-status" role="status" aria-live="polite"></div>
      <div class="catalog-content" id="catalog-content" role="tabpanel"></div>
      <p class="catalog-empty" role="status" hidden></p>
      <section class="catalog-missing" id="catalog-missing" aria-labelledby="catalog-missing-title" hidden>
        <div class="catalog-category-heading"><h3 class="catalog-missing-title" id="catalog-missing-title" data-l10n="catalog.missing_title">Not in the catalog yet</h3><span class="catalog-missing-count"></span></div>
        <p class="catalog-missing-hint" data-l10n="catalog.missing_hint">You checked these off on different days, but they aren't products yet.</p>
        <div class="catalog-missing-list"></div>
      </section>
    `;
    this._content = this.shadowRoot.querySelector('.catalog-content');
    this._tabs = this.shadowRoot.querySelector('.catalog-tabs');
    this._status = this.shadowRoot.querySelector('.catalog-status');
    this._search = this.shadowRoot.querySelector('input[type="search"]');
    this._search.addEventListener('input', () => {
      this._query = this._search.value;
      this._applyFilters();
    });
    this.shadowRoot.querySelector('.catalog-clear-search').addEventListener('click', () => {
      this._query = '';
      this._search.value = '';
      this._applyFilters();
      this._search.focus();
    });
    this.shadowRoot.querySelector('.catalog-only-on-list input').addEventListener('change', event => {
      this._onList = event.target.checked;
      if (this._onList) this._setSuggestedOnly(false);
      this._applyFilters();
    });
    this.shadowRoot.querySelector('.catalog-only-suggested input').addEventListener('change', event => {
      this._setSuggestedOnly(event.target.checked);
      if (this._suggestedOnly) {
        this._onList = false;
        this.shadowRoot.querySelector('.catalog-only-on-list input').checked = false;
      }
      this._applyFilters();
    });
    this.shadowRoot.querySelector('.catalog-open-list').addEventListener('click', () => {
      if (!this._config) return;
      this._toggleList(this.shadowRoot.querySelector('.catalog-list-panel').hidden);
    });
    this._missing = this.shadowRoot.querySelector('.catalog-missing');
    this.shadowRoot.querySelector('.catalog-missing-toggle').addEventListener('click', () => {
      this._missingOpen = !this._missingOpen;
      this._renderMissing();
    });
    this.shadowRoot.querySelector('.catalog-close-list').addEventListener('click', () => {
      this._toggleList(false);
      this.shadowRoot.querySelector('.catalog-open-list').focus();
    });
    this.shadowRoot.querySelector('.catalog-list-content').addEventListener('ll-rebuild', event => {
      event.stopPropagation();
      if (!this.shadowRoot.querySelector('.catalog-list-panel').hidden) void this._loadListCard();
    });
    this._addForm = this.shadowRoot.querySelector('.catalog-add-form');
    this.shadowRoot.querySelector('.catalog-sort').addEventListener('click', () => { void this._sortList(); });
    this._addInput = this.shadowRoot.querySelector('.catalog-add-input');
    this._addMessage = this.shadowRoot.querySelector('.catalog-add-message');
    this.shadowRoot.querySelector('.catalog-add-toggle').addEventListener('click', () => {
      this._toggleAddForm(this._addForm.hidden);
    });
    this.shadowRoot.querySelector('.catalog-add-close').addEventListener('click', () => this._toggleAddForm(false));
    this._addInput.addEventListener('input', () => {
      this._setAddMessage('');
      this._updateAddState();
    });
    this._addForm.addEventListener('submit', event => {
      event.preventDefault();
      void this._addItem();
    });
  }

  setConfig(config) {
    if (typeof config.catalog_entity !== 'string' || !/^sensor\.[a-z0-9_]+$/.test(config.catalog_entity)) {
      throw new Error('Select a sensor entity for the catalog.');
    }
    if (typeof config.todo_list !== 'string' || !/^todo\.[a-z0-9_]+$/.test(config.todo_list)) {
      throw new Error('Select a to-do list entity.');
    }
    if (config.catalog_attribute != null && typeof config.catalog_attribute !== 'string') {
      throw new Error('The catalog attribute must be a name.');
    }
    if (config.item_options != null && (typeof config.item_options !== 'object' || Array.isArray(config.item_options))) {
      throw new Error('Item options must be an object.');
    }
    if (config.categories !== undefined && (!Array.isArray(config.categories)
      || config.categories.some(category => typeof category !== 'string' || !category.trim()))) {
      throw new Error('Categories must be a list of category names.');
    }
    for (const option of ['fixed_columns', 'show_category_tabs', 'show_search', 'show_title', 'show_item_count', 'show_list_button', 'show_add_button', 'show_undo', 'show_suggested', 'show_sort_button', 'auto_sort']) {
      if (config[option] !== undefined && typeof config[option] !== 'boolean') {
        throw new Error(`${option} must be true or false.`);
      }
    }
    const columns = config.columns ?? 4;
    if (!Number.isInteger(columns) || columns < 1 || columns > 6) throw new Error('Columns must be an integer from 1 to 6.');
    if (config.product_order !== undefined && !['catalog', 'name'].includes(config.product_order)) {
      throw new Error('product_order must be catalog or name.');
    }
    if (config.missing_products !== undefined && !MISSING_MODES.includes(config.missing_products)) {
      throw new Error(`missing_products must be ${MISSING_MODES.join(', ')}.`);
    }
    if (config.store_sort !== undefined && !STORE_SORT_MODES.includes(config.store_sort)) {
      throw new Error('store_sort must be category or item.');
    }
    if (config.store_order !== undefined && (!Array.isArray(config.store_order)
      || config.store_order.some(entry => typeof entry !== 'string' || !entry.trim()))) {
      throw new Error('store_order must be a list of category or product names.');
    }
    if (this._config?.catalog_entity !== config.catalog_entity || this._config?.catalog_attribute !== config.catalog_attribute) this._category = null;
    if (this._config && this._config.todo_list !== config.todo_list) {
      this._toggleList(false);
      this._toggleAddForm(false);
      this._addInput.value = '';
      this._setAddMessage('');
      this._setSortMessage('');
    }
    if (!config.auto_sort) this._cancelAutoSort();
    this._config = { ...config };
    this._needsSource = true;
    this.style.setProperty('--catalog-columns', String(columns));
    this.style.setProperty('--catalog-medium-columns', String(config.fixed_columns ? columns : Math.min(columns, 3)));
    this.style.setProperty('--catalog-mobile-columns', String(config.fixed_columns ? columns : Math.min(columns, 2)));
    this.style.setProperty('--catalog-narrow-columns', String(config.fixed_columns ? columns : 1));
    this._renderTitle();
    this.shadowRoot.querySelector('.catalog-title').hidden = config.show_title === false;
    this.shadowRoot.querySelector('.catalog-counter').hidden = config.show_item_count === false;
    this.shadowRoot.querySelector('.catalog-header').hidden = [config.show_title, config.show_item_count,
      config.show_list_button, config.show_add_button].every(value => value === false);
    this._tabs.hidden = config.show_category_tabs === false;
    this.shadowRoot.querySelector('.catalog-search').hidden = config.show_search === false;
    if (config.show_search === false) {
      this._query = '';
      this._search.value = '';
    }
    if (config.show_category_tabs === false) this._category = null;
    this._content.setAttribute('role', config.show_category_tabs === false ? 'region' : 'tabpanel');
    if (config.show_category_tabs === false) this._content.removeAttribute('aria-labelledby');
    this.shadowRoot.querySelector('.catalog-open-list').hidden = config.show_list_button === false;
    this.shadowRoot.querySelector('.catalog-add-toggle').hidden = config.show_add_button === false;
    if (config.show_list_button === false) this._toggleList(false);
    if (config.show_add_button === false) this._toggleAddForm(false);
    // As a toolbar panel the section opens under the toolbar; otherwise it follows the products.
    if (config.missing_products === 'button') this.shadowRoot.querySelector('.catalog-toolbar').after(this._missing);
    else this.shadowRoot.querySelector('.catalog-empty').after(this._missing);
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _renderTitle() {
    if (!this._config) return;
    this.shadowRoot.querySelector('.catalog-title').textContent = this._config.title || localize(this._hass, 'catalog.default_title');
    this._content.setAttribute('aria-label', this._config.title || localize(this._hass, 'catalog.region'));
  }

  // Static texts are rendered in English and translated whenever the Home Assistant language changes.
  _applyLanguage() {
    const language = cardLanguage(this._hass);
    if (language === this._language) return;
    this._language = language;
    localizeElements(this.shadowRoot, this._hass);
    this._renderTitle();
    this._renderTabs();
  }

  connectedCallback() { this._update(); }

  disconnectedCallback() {
    this._toggleList(false);
    this._addRequest = null;
    this._sortRequest = null;
    this._cancelAutoSort();
    this._teardownSubscription();
  }

  _teardownSubscription() {
    const unsubscribe = this._unsubscribe;
    this._unsubscribe = null;
    this._store = null;
    this._snapshot = null;
    this._knownUids = null;
    unsubscribe?.();
  }

  _update() {
    if (!this._config || !this._hass) return;
    this._applyLanguage();
    if (this.isConnected) this._ensureSubscription();
    const entity = this._hass.states?.[this._config.catalog_entity];
    if (this._needsSource || entity !== this._sourceEntity) {
      this._needsSource = false;
      this._sourceEntity = entity;
      try {
        const groups = readCatalog(this._hass, this._config);
        this._storeGroups = groups;
        if (this._config.categories || this._config.product_order === 'name') {
          // A broken category this card filters out must not hide the catalog; it only falls back to the visible groups.
          try { this._storeGroups = readStoreCatalog(this._hass, this._config); }
          catch {}
        }
        const signature = JSON.stringify(groups);
        this._sourceError = null;
        if (signature !== this._sourceSignature) {
          this._sourceSignature = signature;
          this._reconcile(groups);
        }
      } catch (error) {
        this._storeGroups = [];
        this._sourceError = error.message;
        this._sourceSignature = null;
        this._reconcile([]);
      }
    }
    for (const product of this._products.values()) product.card.hass = this._hass;
    if (this._listCard) this._listCard.hass = this._hass;
    this.shadowRoot.querySelector('.catalog-list-title').textContent = this._hass.states?.[this._config.todo_list]?.attributes?.friendly_name || localize(this._hass, 'catalog.shopping_list');
    this._updateAddState();
    this._renderSort();
    this._renderStatus();
    this._applyFilters();
  }

  _ensureSubscription() {
    if (this._store?.entityId === this._config.todo_list && this._store.connection === this._hass.connection && this._unsubscribe) {
      this._store.updateHass(this._hass);
      return;
    }
    this._teardownSubscription();
    this._addRequest = null;
    this._sortRequest = null;
    const store = getTodoStore(this._hass, this._config.todo_list);
    this._store = store;
    this._unsubscribe = store.subscribe(snapshot => {
      if (this._store !== store) return;
      this._snapshot = snapshot;
      this._watchAdditions(snapshot.items);
      this._updateAddState();
      this._renderSort();
      this._renderStatus();
      this._applyFilters();
    });
  }

  _canSort() {
    const features = this._hass?.states?.[this._config?.todo_list]?.attributes?.supported_features;
    return features === undefined || (features & MOVE_TODO_ITEM) !== 0;
  }

  _renderSort() {
    const button = this.shadowRoot.querySelector('.catalog-sort');
    if (!this._config || !button) return;
    const visible = this._config.show_sort_button !== false && this._canSort();
    button.hidden = !visible;
    const items = this._snapshot?.items;
    const state = this._sortState;
    // Planning walks the whole catalog, so only redo it when the list, catalog, or settings change.
    if (!state || state.items !== items || state.groups !== this._storeGroups || state.config !== this._config) {
      let unsorted = false;
      if (items && this._storeGroups.length) {
        try { unsorted = planStoreSort(items, this._storeGroups, this._config).length > 0; }
        catch {}
      }
      this._sortState = { items, groups: this._storeGroups, config: this._config, unsorted };
    }
    const unsorted = visible && this._sortState.unsorted;
    const busy = !!this._sortRequest || !!this._store?.sorting;
    button.dataset.unsorted = String(unsorted);
    button.disabled = busy || !this._store?.ready || !this._storeGroups.length;
    button.setAttribute('aria-busy', String(busy));
    button.title = localize(this._hass, busy ? 'catalog.sorting' : unsorted ? 'catalog.sort' : 'catalog.sorted');
    button.setAttribute('aria-label', localize(this._hass, 'catalog.sort'));
  }

  _setSortMessage(message, error = false) {
    const element = this.shadowRoot.querySelector('.catalog-sort-message');
    clearTimeout(this._sortMessageTimer);
    this._sortMessageTimer = null;
    element.textContent = message;
    element.dataset.error = String(error);
    if (message && !error) {
      this._sortMessageTimer = setTimeout(() => {
        this._sortMessageTimer = null;
        element.textContent = '';
      }, SORT_MESSAGE_TIMEOUT);
    }
  }

  async _sortList(automatic = false) {
    const store = this._store;
    if (!store || !this._config || this._sortRequest || !this._canSort() || !this._storeGroups.length) return;
    if (!store.ready) {
      if (!automatic) this._setSortMessage(store.error || localize(this._hass, 'catalog.sort_wait_reconnect'), true);
      return;
    }
    const request = { store };
    this._sortRequest = request;
    this._renderSort();
    try {
      const groups = this._storeGroups;
      const config = this._config;
      const moved = await store.move(items => planStoreSort(items, groups, config));
      if (this._sortRequest !== request) return;
      if (moved === null && automatic) this._scheduleAutoSort();
      else if (!automatic) {
        this._setSortMessage(moved === null ? localize(this._hass, 'catalog.sort_busy')
          : moved ? localize(this._hass, 'catalog.sort_moved', { count: moved }) : localize(this._hass, 'catalog.sort_unchanged'));
      }
    } catch (error) {
      if (this._sortRequest === request) this._setSortMessage(localize(this._hass, 'catalog.sort_failed', { detail: error?.message || '' }).trim(), true);
    } finally {
      if (this._sortRequest === request) {
        this._sortRequest = null;
        this._renderSort();
      }
    }
  }

  // Auto sort reacts to items appearing (added or unchecked), never to reorders made elsewhere.
  _watchAdditions(items) {
    if (!Array.isArray(items)) return;
    const uids = new Set(items.map(item => item.uid));
    const added = this._knownUids && [...uids].some(uid => !this._knownUids.has(uid));
    this._knownUids = uids;
    if (added && this._config?.auto_sort) this._scheduleAutoSort();
  }

  _scheduleAutoSort() {
    clearTimeout(this._autoSortTimer);
    this._autoSortTimer = setTimeout(() => {
      this._autoSortTimer = null;
      if (!this.isConnected || !this._config?.auto_sort) return;
      if (this._sortRequest || this._store?.pending.size) this._scheduleAutoSort();
      else void this._sortList(true);
    }, AUTO_SORT_DELAY);
  }

  _cancelAutoSort() {
    clearTimeout(this._autoSortTimer);
    this._autoSortTimer = null;
  }

  _toggleList(open) {
    const panel = this.shadowRoot.querySelector('.catalog-list-panel');
    panel.hidden = !open;
    const button = this.shadowRoot.querySelector('.catalog-open-list');
    button.setAttribute('aria-expanded', String(open));
    button.dataset.l10nLabel = open ? 'catalog.hide_list' : 'catalog.open_list';
    button.setAttribute('aria-label', localize(this._hass, button.dataset.l10nLabel));
    button.title = button.getAttribute('aria-label');
    if (open) void this._loadListCard();
    else {
      this._listRequest?.cancel?.();
      this._listRequest = null;
      this._listCard = null;
      this.shadowRoot.querySelector('.catalog-list-content').replaceChildren();
    }
  }

  async _loadListCard() {
    if (!this._config || !this._hass || !this.isConnected) return;
    this._listRequest?.cancel?.();
    const request = { entityId: this._config.todo_list };
    this._listRequest = request;
    const current = () => this._listRequest === request && this.isConnected;
    const container = this.shadowRoot.querySelector('.catalog-list-content');
    container.textContent = localize(this._hass, 'catalog.loading_list');
    this._listCard = null;
    try {
      const config = { type: 'todo-list', entity: request.entityId };
      let card;
      if (customElements.get('hui-todo-list-card')) {
        card = document.createElement('hui-todo-list-card');
        card.setConfig(config);
      } else {
        if (typeof window.loadCardHelpers !== 'function') throw new Error(localize(this._hass, 'catalog.card_helpers_unavailable'));
        const helpers = await window.loadCardHelpers();
        if (!current()) return;
        card = await helpers.createCardElement(config);
      }
      if (!current()) return;
      if (!(card instanceof HTMLElement)) throw new Error(localize(this._hass, 'catalog.todo_card_not_created'));
      if (card.localName === 'hui-todo-list-card' && typeof card.setConfig !== 'function') {
        const loaded = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            request.cancel = null;
            reject(new Error(localize(this._hass, 'catalog.todo_card_timeout')));
          }, 10000);
          const finish = result => {
            clearTimeout(timer);
            request.cancel = null;
            resolve(result);
          };
          request.cancel = () => finish(false);
          customElements.whenDefined('hui-todo-list-card').then(() => finish(true));
        });
        if (!loaded || !current()) return;
        card = document.createElement('hui-todo-list-card');
        card.setConfig(config);
      }
      card.hass = this._hass;
      this._listCard = card;
      container.replaceChildren(card);
    } catch (error) {
      if (!current()) return;
      const alert = document.createElement('ha-alert');
      alert.setAttribute('alert-type', 'error');
      alert.textContent = localize(this._hass, 'catalog.open_list_failed', { detail: error.message || '' }).trim();
      const retry = document.createElement('button');
      retry.className = 'catalog-icon-button';
      retry.type = 'button';
      retry.title = localize(this._hass, 'catalog.retry_list');
      retry.setAttribute('aria-label', retry.title);
      retry.innerHTML = '<ha-icon icon="mdi:refresh"></ha-icon>';
      retry.addEventListener('click', () => { void this._loadListCard(); });
      container.replaceChildren(alert, retry);
    }
  }

  _toggleAddForm(open) {
    this._addForm.hidden = !open;
    this.shadowRoot.querySelector('.catalog-add-toggle').setAttribute('aria-expanded', String(open));
    if (open) {
      this._updateAddState();
      this._addInput.focus();
    } else if (this._addForm.contains(this.shadowRoot.activeElement)) {
      this.shadowRoot.querySelector('.catalog-add-toggle').focus();
    }
  }

  _setAddMessage(message, error = false) {
    this._addMessage.textContent = message;
    this._addMessage.dataset.error = String(error);
  }

  _canAddItems() {
    const features = this._hass?.states?.[this._config?.todo_list]?.attributes?.supported_features;
    return features === undefined || (features & 1) !== 0;
  }

  _updateAddState() {
    if (!this._addInput) return;
    const key = this._addInput.value.trim().toLowerCase();
    const busy = !!this._addRequest || !!this._snapshot?.undo?.busy || !!this._store?.pending.has(key);
    const canAdd = this._canAddItems();
    this._addInput.disabled = !!this._addRequest;
    this._addForm.setAttribute('aria-busy', String(busy));
    this.shadowRoot.querySelector('.catalog-add-submit').disabled = !key || busy || !canAdd || !this._store?.ready;
    this.shadowRoot.querySelector('.catalog-add-toggle').disabled = !canAdd;
    this._renderAddSuggestions(busy || !canAdd || !this._store?.ready);
  }

  // Catalog products and things bought that aren't products yet, matching what is typed and not on the list.
  _addSuggestions(text) {
    const terms = searchText(text).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const items = this._snapshot?.items || [];
    const seen = new Set();
    const found = [];
    const offer = (name, config) => {
      const key = searchText(name);
      if (seen.has(key) || !terms.every(term => key.includes(term)) || matchItem(items, name, config).isOn) return;
      seen.add(key);
      const rank = key.startsWith(terms[0]) ? 0 : key.split(/[\s-]+/).some(word => word.startsWith(terms[0])) ? 1 : 2;
      found.push({ name, rank });
    };
    for (const group of this._storeGroups) {
      for (const product of group.products) for (const name of product.names) offer(name, product.config);
    }
    if (this._config?.missing_products !== 'hidden') for (const item of this._missingItems()) offer(item.name, {});
    const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
    return found.sort((a, b) => a.rank - b.rank || collator.compare(a.name, b.name)).slice(0, 6).map(entry => entry.name);
  }

  _renderAddSuggestions(disabled) {
    const container = this.shadowRoot.querySelector('.catalog-add-suggestions');
    const names = this._addForm.hidden || this._addRequest ? [] : this._addSuggestions(this._addInput.value);
    const signature = JSON.stringify(names);
    if (signature !== this._suggestionSignature) {
      this._suggestionSignature = signature;
      container.replaceChildren(...names.map(name => {
        const chip = textButton(name, 'mdi:plus', 'catalog-add-suggestion');
        chip.setAttribute('aria-label', localize(this._hass, 'catalog.add_suggestion', { name }));
        chip.addEventListener('click', () => {
          this._addInput.value = name;
          void this._addItem();
        });
        return chip;
      }));
    }
    for (const chip of container.children) chip.disabled = disabled;
  }

  async _addItem() {
    const name = this._addInput.value.trim();
    if (!name || this._addRequest || !this.isConnected || this._config?.show_add_button === false) return;
    const store = this._store;
    if (!store?.ready || !this._canAddItems()) {
      this._setAddMessage(!this._canAddItems() ? localize(this._hass, 'catalog.add_unsupported')
        : store?.error || localize(this._hass, 'catalog.add_wait_reconnect'), true);
      return;
    }
    if (store.pending.has(name.toLowerCase())) {
      this._setAddMessage(localize(this._hass, 'catalog.add_pending'));
      return;
    }
    if (this._snapshot?.undo?.busy) return;
    const request = { store };
    this._addRequest = request;
    this._setAddMessage(localize(this._hass, 'catalog.adding'));
    this._updateAddState();
    try {
      const added = await store.execute([name.toLowerCase()], items => {
        const action = planListAddition(items, name);
        const features = this._hass.states[this._config.todo_list]?.attributes?.supported_features;
        if (action?.service === 'update_item' && features !== undefined && !(features & 4)) {
          throw new Error(localize(this._hass, 'catalog.update_unsupported'));
        }
        return action ? [action] : [];
      });
      if (this._addRequest !== request || this._store !== store) return;
      if (added) this._addInput.value = '';
      this._setAddMessage(localize(this._hass, added ? 'catalog.added' : 'catalog.already_on_list', { name }));
    } catch (error) {
      if (this._addRequest === request && this._store === store) this._setAddMessage(error.message || localize(this._hass, 'catalog.add_failed'), true);
    } finally {
      if (this._addRequest === request) {
        this._addRequest = null;
        this._updateAddState();
        if (!this._addForm.hidden) this._addInput.focus();
      }
    }
  }

  _reconcile(groups) {
    this._groups = groups;
    if (this._category !== null && !groups.some(group => group.name === this._category)) this._category = null;
    const keepProducts = new Set();
    const keepSections = new Set();
    groups.forEach((group, groupIndex) => {
      keepSections.add(group.name);
      let section = this._sections.get(group.name);
      if (!section) {
        const element = document.createElement('section');
        element.className = 'catalog-section';
        element.innerHTML = '<div class="catalog-category-heading"><h3 class="catalog-category-title"></h3><span class="catalog-category-count"></span></div><div class="catalog-grid"></div>';
        element.querySelector('h3').textContent = group.name;
        section = { element, grid: element.querySelector('.catalog-grid'), count: element.querySelector('.catalog-category-count') };
        this._sections.set(group.name, section);
      }
      if (this._content.children[groupIndex] !== section.element) this._content.insertBefore(section.element, this._content.children[groupIndex] || null);
      group.products.forEach((product, index) => {
        keepProducts.add(product.key);
        let record = this._products.get(product.key);
        if (!record) {
          record = { card: document.createElement('shopping-list-card'), signature: null };
          this._products.set(product.key, record);
        }
        record.product = product;
        const signature = JSON.stringify(product.config);
        if (record.signature !== signature) {
          record.card.setConfig(product.config);
          record.signature = signature;
        }
        record.card.hass = this._hass;
        if (section.grid.children[index] !== record.card) section.grid.insertBefore(record.card, section.grid.children[index] || null);
      });
    });
    for (const [key, record] of this._products) {
      if (!keepProducts.has(key)) { record.card.remove(); this._products.delete(key); }
    }
    for (const [name, section] of this._sections) {
      if (!keepSections.has(name)) { section.element.remove(); this._sections.delete(name); }
    }
    this._renderTabs();
  }

  _renderTabs() {
    const categories = [{ name: null, title: localize(this._hass, 'catalog.all'), count: this._products.size }, ...this._groups.map(group => ({ name: group.name, title: group.name, count: group.products.length }))];
    const signature = JSON.stringify(categories);
    if (signature === this._tabSignature) return;
    this._tabSignature = signature;
    this._tabs.replaceChildren();
    categories.forEach((category, index) => {
      const button = document.createElement('button');
      button.className = 'catalog-tab';
      button.type = 'button';
      button.id = `catalog-tab-${index}`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', 'catalog-content');
      button._category = category.name;
      const title = document.createElement('span');
      title.textContent = category.title;
      const count = document.createElement('span');
      count.className = 'catalog-tab-count';
      count.textContent = String(category.count);
      button.append(title, count);
      button.addEventListener('click', () => {
        if (this._config.show_category_tabs === false) return;
        this._category = category.name;
        this._applyFilters();
      });
      button.addEventListener('keydown', event => {
        const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        const buttons = [...this._tabs.children];
        const direction = event.key === 'ArrowLeft' ? -1 : 1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
          : (buttons.indexOf(button) + direction + buttons.length) % buttons.length;
        buttons[next].click();
        buttons[next].focus();
      });
      this._tabs.append(button);
    });
  }

  _setSuggestedOnly(value) {
    this._suggestedOnly = value;
    this.shadowRoot.querySelector('.catalog-only-suggested input').checked = value;
  }

  // Suggestions come from the Shopping List Catalog integration's purchase history.
  _suggestions() {
    if (this._config?.show_suggested === false) return null;
    const raw = this._hass?.states?.[this._config?.catalog_entity]?.attributes?.suggestions;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return new Map(Object.entries(raw).map(([name, info]) => [name.toLowerCase(), info]));
  }

  _applyFilters() {
    const terms = searchText(this._query).trim().split(/\s+/).filter(Boolean);
    const items = this._snapshot?.items;
    const suggestions = this._suggestions();
    this.shadowRoot.querySelector('.catalog-only-suggested').hidden = !suggestions;
    if (!suggestions && this._suggestedOnly) this._setSuggestedOnly(false);
    // Keep a just-removed product visible under On list so its Undo button stays reachable.
    const undoKeys = new Set(this._snapshot?.undo?.keys || []);
    let visible = 0;
    for (const group of this._groups) {
      let count = 0;
      for (const product of group.products) {
        const record = this._products.get(product.key);
        // Also match the bare title, so purchases from before a product had variants still count.
        const suggestion = suggestions && [...product.names, buildName(product.config, '')]
          .map(name => suggestions.get(name.toLowerCase())).find(Boolean);
        const matches = (this._category === null || this._category === group.name)
          && terms.every(term => product.search.includes(term))
          && (!this._onList || productOnList(product, items)
            || product.names.some(name => undoKeys.has(name.toLowerCase())))
          && (!this._suggestedOnly || !!suggestion);
        if (suggestion) record.card.title = suggestionText(this._hass, suggestion);
        else record.card.removeAttribute('title');
        if (!matches && !record.card.hidden) record.card._clearHolds?.();
        record.card.hidden = !matches;
        record.card.inert = !matches;
        if (matches) count++;
      }
      const section = this._sections.get(group.name);
      section.element.hidden = count === 0;
      section.count.textContent = String(count);
      visible += count;
    }
    for (const tab of this._tabs.children) {
      const selected = tab._category === this._category;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && this._config?.show_category_tabs !== false) this._content.setAttribute('aria-labelledby', tab.id);
    }
    this.shadowRoot.querySelector('.catalog-counter').textContent = `${visible} / ${this._products.size}`;
    this.shadowRoot.querySelector('.catalog-clear-search').hidden = !this._query;
    const empty = this.shadowRoot.querySelector('.catalog-empty');
    empty.hidden = visible > 0 || !!this._sourceError || !this._hass
      || (this._onList && items === null);
    empty.textContent = localize(this._hass, !this._products.size
      ? this._config?.categories ? 'catalog.empty_categories' : 'catalog.empty'
      : this._suggestedOnly ? 'catalog.empty_suggested'
        : this._onList ? 'catalog.empty_on_list' : 'catalog.empty_search');
    this._renderMissing();
  }

  // Products bought repeatedly that the Shopping List Catalog integration doesn't have in the catalog yet.
  _missingItems() {
    const raw = this._hass?.states?.[this._config?.catalog_entity]?.attributes?.missing_products;
    return Array.isArray(raw)
      ? raw.filter(item => item && typeof item.key === 'string' && typeof item.name === 'string' && item.name.trim())
      : [];
  }

  _renderMissing() {
    if (!this._config || !this._missing) return;
    const mode = this._config.missing_products || 'bottom';
    const all = mode === 'hidden' ? [] : this._missingItems();
    const admin = !!this._hass?.user?.is_admin;
    const categories = this._groups.map(group => group.name);
    const list = this._missing.querySelector('.catalog-missing-list');
    const signature = JSON.stringify([all, admin, categories, cardLanguage(this._hass)]);
    if (signature !== this._missingSignature) {
      this._missingSignature = signature;
      list.replaceChildren(...all.map(item => this._missingRow(item, admin, categories)));
      const keys = new Set(all.map(item => item.key));
      for (const key of this._missingState.keys()) if (!keys.has(key)) this._missingState.delete(key);
    }
    if (!all.length) this._missingOpen = false;
    const toggle = this.shadowRoot.querySelector('.catalog-missing-toggle');
    toggle.hidden = mode !== 'button' || !all.length;
    toggle.querySelector('.catalog-missing-toggle-text').textContent = localize(this._hass, 'catalog.missing_new', { count: all.length });
    toggle.setAttribute('aria-label', localize(this._hass, 'catalog.missing_toggle', { count: all.length }));
    toggle.title = toggle.getAttribute('aria-label');
    toggle.setAttribute('aria-expanded', String(this._missingOpen));
    const terms = searchText(this._query).trim().split(/\s+/).filter(Boolean);
    const items = this._snapshot?.items;
    let shown = 0;
    for (const row of list.children) {
      const item = row._item;
      const state = this._missingState.get(item.key) || {};
      row.hidden = mode !== 'button' && !terms.every(term => searchText(item.name).includes(term));
      if (!row.hidden) shown++;
      const onList = !!items && matchItem(items, item.name, {}).present;
      const addList = row.querySelector('.catalog-missing-add-list');
      addList.querySelector('ha-icon').setAttribute('icon', onList ? 'mdi:check' : 'mdi:plus');
      addList.querySelector('span').textContent = localize(this._hass, onList ? 'catalog.on_list' : 'catalog.add_to_list');
      addList.disabled = onList || !!state.busy || !this._store?.ready || !this._canAddItems();
      const form = row.querySelector('.catalog-missing-form');
      if (form) {
        form.hidden = !state.formOpen;
        row.querySelector('.catalog-missing-catalog').setAttribute('aria-expanded', String(!!state.formOpen));
        for (const control of row.querySelectorAll('.catalog-missing-catalog, .catalog-missing-variant, .catalog-missing-cancel, select')) {
          control.disabled = !!state.busy;
        }
        const select = form.querySelector('select');
        const add = form.querySelector('.catalog-missing-add-catalog');
        if (add) add.disabled = !!state.busy || !select.value;
      }
      const dismiss = row.querySelector('.catalog-missing-dismiss');
      if (dismiss) dismiss.disabled = !!state.busy;
      const message = row.querySelector('.catalog-missing-message');
      message.textContent = state.message || '';
      message.dataset.error = String(!!state.error);
    }
    const placed = mode === 'bottom' ? this._category === null && !this._onList
      : mode === 'suggested' ? this._suggestedOnly
        : mode === 'button' && this._missingOpen;
    this._missing.hidden = !placed || !shown;
    this._missing.querySelector('.catalog-missing-count').textContent = String(shown);
  }

  _missingRow(item, admin, categories) {
    const state = () => {
      if (!this._missingState.has(item.key)) this._missingState.set(item.key, {});
      return this._missingState.get(item.key);
    };
    const row = document.createElement('div');
    row.className = 'catalog-missing-item';
    row.dataset.missing = item.key;
    row._item = item;
    const head = document.createElement('div');
    head.className = 'catalog-missing-head';
    const text = document.createElement('div');
    text.className = 'catalog-missing-text';
    const name = document.createElement('span');
    name.className = 'catalog-missing-name';
    name.textContent = item.name;
    const meta = document.createElement('span');
    meta.className = 'catalog-missing-meta';
    meta.textContent = localize(this._hass, 'catalog.missing_bought', { count: item.times, date: shortDate(item.last, cardLanguage(this._hass)) });
    text.append(name, meta);
    head.append(text);
    const actions = document.createElement('div');
    actions.className = 'catalog-missing-actions';
    const addList = textButton(localize(this._hass, 'catalog.add_to_list'), 'mdi:plus', 'catalog-missing-add-list');
    addList.addEventListener('click', () => { void this._addMissingToList(item, state()); });
    actions.append(addList);
    const message = document.createElement('div');
    message.className = 'catalog-missing-message';
    message.setAttribute('role', 'status');
    if (!admin) {
      row.append(head, actions, message);
      return row;
    }
    const place = item.variant_of && categories.includes(item.variant_of.category) ? item.variant_of : null;
    if (place || categories.length) {
      const toCatalog = textButton(localize(this._hass, 'catalog.add_to_catalog'), 'mdi:playlist-plus', 'catalog-missing-catalog');
      toCatalog.addEventListener('click', () => {
        state().formOpen = !state().formOpen;
        this._renderMissing();
      });
      actions.append(toCatalog);
    }
    const dismiss = textButton(localize(this._hass, 'catalog.dont_suggest'), 'mdi:eye-off-outline', 'quiet catalog-missing-dismiss');
    dismiss.title = localize(this._hass, 'catalog.stop_suggesting', { name: item.name });
    dismiss.addEventListener('click', () => {
      if (!window.confirm(localize(this._hass, 'catalog.stop_suggesting_confirm', { name: item.name }))) return;
      void this._missingRequest(item, state(), { type: 'dismiss' }, '');
    });
    actions.append(dismiss);
    if (!place && !categories.length) {
      row.append(head, actions, message);
      return row;
    }
    const form = document.createElement('div');
    form.className = 'catalog-missing-form';
    form.hidden = true;
    if (place) {
      const variant = textButton(localize(this._hass, 'catalog.add_as_variant', { title: place.title, variant: place.variant }), 'mdi:plus', 'catalog-missing-variant');
      variant.addEventListener('click', () => {
        void this._missingRequest(item, state(), { type: 'add_candidate' }, localize(this._hass, 'catalog.added_to', { title: place.title }));
      });
      form.append(variant);
    }
    if (categories.length) {
      const picker = document.createElement('span');
      picker.className = 'catalog-select';
      const select = document.createElement('select');
      select.required = true;
      select.setAttribute('aria-label', localize(this._hass, 'catalog.category_for', { name: item.name }));
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = localize(this._hass, 'catalog.choose_category');
      placeholder.disabled = true;
      placeholder.hidden = true;
      select.append(placeholder);
      for (const category of categories) {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        select.append(option);
      }
      select.value = this._missingState.get(item.key)?.category || '';
      select.addEventListener('change', () => {
        state().category = select.value;
        this._renderMissing();
      });
      const chevron = document.createElement('ha-icon');
      chevron.setAttribute('icon', 'mdi:chevron-down');
      picker.append(select, chevron);
      const add = textButton(localize(this._hass, 'catalog.add'), 'mdi:check', 'primary catalog-missing-add-catalog');
      add.addEventListener('click', () => {
        if (!select.value) return;
        void this._missingRequest(item, state(), { type: 'add_candidate', category: select.value }, localize(this._hass, 'catalog.added_to', { title: select.value }));
      });
      form.append(picker, add);
    }
    const cancel = textButton(localize(this._hass, 'catalog.cancel'), 'mdi:close', 'quiet catalog-missing-cancel');
    cancel.addEventListener('click', () => {
      state().formOpen = false;
      this._renderMissing();
    });
    form.append(cancel);
    row.append(head, actions, form, message);
    return row;
  }

  async _missingRequest(item, state, message, done) {
    if (state.busy || !this._hass) return;
    Object.assign(state, { busy: true, error: false, message: message.type === 'dismiss' ? '' : localize(this._hass, 'catalog.adding_to_catalog') });
    this._renderMissing();
    try {
      await this._hass.callWS({ ...message, type: `shopping_list_catalog/${message.type}`, entity_id: this._config.catalog_entity, key: item.key });
      Object.assign(state, { message: done, formOpen: false });
    } catch (error) {
      Object.assign(state, { error: true, message: error?.message || localize(this._hass, 'catalog.request_failed') });
    } finally {
      state.busy = false;
      this._renderMissing();
    }
  }

  async _addMissingToList(item, state) {
    const store = this._store;
    if (state.busy) return;
    if (!store?.ready || !this._canAddItems()) {
      Object.assign(state, { error: true, message: localize(this._hass, !this._canAddItems() ? 'catalog.add_unsupported' : 'catalog.add_wait_reconnect') });
      this._renderMissing();
      return;
    }
    Object.assign(state, { busy: true, error: false, message: '' });
    this._renderMissing();
    try {
      await store.execute([item.name.toLowerCase()], items => {
        const action = planListAddition(items, item.name);
        const features = this._hass.states[this._config.todo_list]?.attributes?.supported_features;
        if (action?.service === 'update_item' && features !== undefined && !(features & 4)) {
          throw new Error(localize(this._hass, 'catalog.update_unsupported'));
        }
        return action ? [action] : [];
      });
    } catch (error) {
      Object.assign(state, { error: true, message: error?.message || localize(this._hass, 'catalog.add_failed') });
    } finally {
      state.busy = false;
      this._renderMissing();
    }
  }

  _renderStatus() {
    const status = this._snapshot?.status || 'loading';
    this.setAttribute('data-sync-state', status);
    const message = this._sourceError || this._snapshot?.error || (status === 'loading' ? localize(this._hass, 'catalog.loading_list') : '');
    const key = `${status}|${message}|${!!this._sourceError}`;
    if (key === this._statusKey) return;
    this._statusKey = key;
    this._status.replaceChildren();
    if (!message) return;
    const alert = document.createElement('ha-alert');
    alert.setAttribute('alert-type', this._sourceError || status === 'error' ? 'error' : status === 'loading' ? 'info' : 'warning');
    alert.textContent = message;
    if (!this._sourceError && status !== 'loading') {
      const refresh = document.createElement('button');
      refresh.className = 'catalog-icon-button';
      refresh.type = 'button';
      refresh.title = localize(this._hass, 'catalog.refresh_list');
      refresh.setAttribute('aria-label', refresh.title);
      refresh.innerHTML = '<ha-icon icon="mdi:refresh"></ha-icon>';
      refresh.addEventListener('click', () => { void this._store?.refresh().catch(() => {}); });
      alert.append(refresh);
    }
    this._status.append(alert);
  }

  getCardSize() {
    return Math.max(3, 2 + this._groups.reduce((rows, group) => rows + 1 + Math.ceil(group.products.length / (this._config?.columns || 4)) * 2, 0));
  }

  getLayoutOptions() { return { grid_rows: 'auto', grid_columns: 12, grid_min_columns: 4 }; }

  static getConfigElement() { return document.createElement('shopping-list-catalog-editor'); }

  static getStubConfig(hass) {
    const entities = Object.entries(hass?.states || {});
    const catalog = entities.map(([entityId]) => entityId).find(entityId => findCatalogSource(hass, entityId));
    return {
      type: 'custom:shopping-list-card',
      mode: 'catalog',
      ...(findCatalogSource(hass, catalog) || { catalog_entity: '' }),
      todo_list: entities.find(([entityId]) => entityId.startsWith('todo.'))?.[0] || '',
    };
  }
}

if (!customElements.get('shopping-list-catalog')) {
  customElements.define('shopping-list-catalog', ShoppingListCatalogCard);
}

/*
 * Shopping List Card
 *
 * A Home Assistant Lovelace card to manage items on a to-do list with a
 * clean, modern interface and a visual editor.
 *
 * Author: eyalgal
 * License: MIT
 * Version: 3.3.0
 *
 * Note: This card requires a to-do entity to function properly.
 * For more information, visit: https://github.com/eyalgal/ha-shopping-list-card
 */


const CARD_VERSION = '3.5.3';

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Card ─────────────────────────────────────────────────────────────────────

class ShoppingListCard extends HTMLElement {
  static DEFAULT_ON_ICON    = CARD_DEFAULTS.DEFAULT_ON_ICON;
  static DEFAULT_OFF_ICON   = CARD_DEFAULTS.DEFAULT_OFF_ICON;
  static DEFAULT_ON_COLOR   = CARD_DEFAULTS.DEFAULT_ON_COLOR;
  static DEFAULT_OFF_COLOR  = CARD_DEFAULTS.DEFAULT_OFF_COLOR;
  static COLOR_MAP = CARD_DEFAULTS.COLOR_MAP;

  constructor() {
    super();
    this._isUpdating = false;
    this._items = null;
    this._unsubscribe = null;
    this._store = null;
    this._syncState = null;
    this._actionError = null;
    this._configVersion = 0;
    this._catalogCard = null;
    this._lastRenderKey = null;
    this._expanded = false;
    this._holdCleanups = new Set();
    this._suppressClick = false;
    this._clickResetTimer = null;
    this.addEventListener('click', event => {
      if (!this._suppressClick || event.composedPath().some(target => target.matches?.('.types-chevron, shopping-list-undo'))) return;
      this._suppressClick = false;
      clearTimeout(this._clickResetTimer);
      this._clickResetTimer = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  set hass(hass) {
    const languageChanged = !!this._hass && cardLanguage(hass) !== cardLanguage(this._hass);
    this._hass = hass;
    if (this._catalogCard) {
      this._catalogCard.hass = hass;
      return;
    }
    if (this._config && this.isConnected) this._ensureSubscription();
    if (languageChanged && this._syncState) this._render();
  }

  setConfig(config) {
    if (config.mode !== undefined && config.mode !== 'single' && config.mode !== 'catalog') {
      throw new Error('Card mode must be single or catalog.');
    }
    if (config.mode === 'catalog') {
      this._setCatalogConfig(config);
      return;
    }
    if (typeof config.title !== 'string' || !config.title.trim()) throw new Error('You must define a title.');
    if (typeof config.todo_list !== 'string' || !config.todo_list.startsWith('todo.')) {
      throw new Error('You must define a todo_list entity_id.');
    }
    if (this._catalogCard) this._resetView();
    const prev = this._config;
    this._clearHolds();
    this._config = { ...config };
    this._configVersion++;
    this._actionError = null;
    this._isUpdating = false;
    this._lastRenderKey = null;
    if (prev && prev.todo_list !== config.todo_list) {
      this._items = null;
      this._teardownSubscription();
    }
    if (this._hass && this.isConnected) {
      this._ensureSubscription();
      this._render();
    }
  }

  connectedCallback() {
    if (this._catalogCard) {
      if (this._hass) this._catalogCard.hass = this._hass;
      return;
    }
    if (this._hass && this._config) this._ensureSubscription();
  }

  disconnectedCallback() {
    this._clearHolds();
    clearTimeout(this._clickResetTimer);
    this._clickResetTimer = null;
    this._suppressClick = false;
    this._teardownSubscription();
    this._configVersion++;
    this._isUpdating = false;
  }

  _setCatalogConfig(config) {
    const catalog = this._catalogCard || document.createElement('shopping-list-catalog');
    catalog.setConfig(config);
    if (!this._catalogCard) {
      this._resetView();
      this._catalogCard = catalog;
      this.append(catalog);
    }
    this._config = { ...config };
    if (this._hass) catalog.hass = this._hass;
  }

  _resetView() {
    this._clearHolds();
    clearTimeout(this._clickResetTimer);
    this._clickResetTimer = null;
    this._suppressClick = false;
    this._teardownSubscription();
    this._catalogCard = null;
    this._items = null;
    this.content = null;
    this._statusElement = null;
    this._undoControl = null;
    this._lastRenderKey = null;
    this._lastStatusKey = null;
    this._expanded = false;
    this._actionError = null;
    this._isUpdating = false;
    this._configVersion++;
    this.replaceChildren();
  }

  _ensureSubscription() {
    if (this._config?.mode === 'catalog') return;
    if (!this._hass || !this._config?.todo_list) return;
    if (this._store?.entityId === this._config.todo_list
      && this._store.connection === this._hass.connection && this._unsubscribe) {
      this._store.updateHass(this._hass);
      return;
    }
    this._teardownSubscription();
    this._items = null;
    const store = getTodoStore(this._hass, this._config.todo_list);
    this._store = store;
    this._unsubscribe = store.subscribe(snapshot => {
      if (this._store !== store) return;
      this._syncState = snapshot;
      this._items = snapshot.items;
      this._render();
    });
  }

  _teardownSubscription() {
    const unsubscribe = this._unsubscribe;
    this._unsubscribe = null;
    this._store = null;
    this._syncState = null;
    unsubscribe?.();
  }

  static getConfigElement() { return document.createElement('shopping-list-card-editor'); }
  static getStubConfig(hass) {
    return {
      type: 'custom:shopping-list-card',
      mode: 'single',
      title: 'New Item',
      todo_list: Object.keys(hass?.states || {}).find(entityId => entityId.startsWith('todo.')) || '',
    };
  }

  /** Build the todo item summary to match / write, honoring list_prefix. */
  _buildFullName() {
    return this._buildNameFor(this._config.subtitle);
  }

  /** Build a summary for a given subtitle/type, honoring list_prefix. */
  _buildNameFor(subtitle) {
    return buildName(this._config, subtitle);
  }

  /** Normalized list of configured types (variants). Each entry is an object
   *  `{ name, image?, icon? }`. Accepts plain strings or objects in config.
   *  Returns an empty array when no types are configured. */
  _getTypes() {
    let raw = this._config && this._config.types;
    // Accept a comma / newline separated string (handy when the list comes
    // from a JSON catalog, e.g. "Pink Lady, Granny Smith, Gala").
    if (typeof raw === 'string') {
      raw = raw.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
    }
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const entry of raw) {
      if (typeof entry === 'string') {
        const name = entry.trim();
        if (name) out.push({ name });
      } else if (entry && typeof entry === 'object' && entry.name != null) {
        const name = String(entry.name).trim();
        if (name) out.push({ name, image: entry.image, icon: entry.icon });
      }
    }
    const sort = this._config && this._config.types_sort;
    if (sort === 'asc' || sort === 'desc') {
      const dir = sort === 'desc' ? -1 : 1;
      out.sort((a, b) => dir * a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    }
    return out;
  }

  /** When `remove_zero: false`, keep emptied items as `Name (0)` and always
   *  suffix the quantity. Requires quantity mode; defaults off (remove at 0). */
  _keepZero() {
    return keepZero(this._config);
  }

  /** Match a summary against the current items. `present` is whether it exists
   *  at all; `isOn` is whether it's active (a kept `Name (0)` is present but off). */
  _matchSummary(fullName) {
    return matchItem(this._items, fullName, this._config);
  }

  /** Resolve the on-state and stored name for a single type. */
  _typeState(typeName) {
    const fullName = this._buildNameFor(typeName);
    return { fullName, ...this._matchSummary(fullName) };
  }

  /** Resolve the effective image URL: explicit `image` wins, otherwise
   *  derive from `image_base` + slug(title) + '.png'. Returns the first
   *  candidate; use `_imageCandidates()` for the full fallback list. */
  _resolveImage() {
    const list = this._imageCandidates();
    return list[0] || '';
  }

  /** Ordered list of image URL candidates to try. When `image` is set it is
   *  the sole candidate. Otherwise, when `image_base` is set, we generate
   *  multiple slug variants of the title so a file named any of
   *  `ice-cream.png`, `ice_cream.png`, `ice cream.png`, or `icecream.png`
   *  is picked up automatically. */
  _imageCandidates() {
    const c = this._config;
    if (c.image) return [c.image];
    if (!c.image_base) return [];
    const base = c.image_base.endsWith('/') ? c.image_base : c.image_base + '/';
    const raw = String(c.title || '').toLowerCase().trim();
    if (!raw) return [];
    // Split on any non-letter/number run to get word tokens, preserving
    // Unicode letters/numbers only.
    const tokens = raw.split(/[^\p{Letter}\p{Number}]+/gu).filter(Boolean);
    if (!tokens.length) return [];
    const joiners = ['-', '_', ' ', ''];
    const seen = new Set();
    const out = [];
    for (const j of joiners) {
      const slug = tokens.join(j);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      out.push(`${base}${encodeURI(slug)}.png`);
    }
    return out;
  }

  _getColorValue(val) {
    if (!val) return null;
    if (val.startsWith('#')) return val;
    return ShoppingListCard.COLOR_MAP[val.toLowerCase()] || val;
  }

  _hexToRgb(hex) {
    const m = hex.replace('#','').match(/^(.{2})(.{2})(.{2})$/);
    return m ? { r: parseInt(m[1],16), g: parseInt(m[2],16), b: parseInt(m[3],16) } : null;
  }

  _toRgba(hex, a) {
    const c = this._hexToRgb(hex);
    return c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${a})` : hex;
  }

  /** Returns an RGB triplet string ("R, G, B" or a var() with hex fallback) or null. */
  _colorRgbTriplet(val) {
    if (!val) return null;
    if (val.startsWith('#')) {
      const c = this._hexToRgb(val);
      return c ? `${c.r}, ${c.g}, ${c.b}` : null;
    }
    const key = val.toLowerCase();
    const hex = ShoppingListCard.COLOR_MAP[key];
    if (!hex) return null;
    const rgb = this._hexToRgb(hex);
    if (!rgb) return `var(--rgb-${key})`;
    // Hex-triplet fallback so unknown/unset theme vars still render.
    return `var(--rgb-${key}, ${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  /** Theme-aware rgba() string. Falls back to hex when unknown. */
  _rgbaFor(colorName, alpha) {
    const triplet = this._colorRgbTriplet(colorName);
    if (triplet) return `rgba(${triplet}, ${alpha})`;
    const hex = this._getColorValue(colorName);
    return hex ? this._toRgba(hex, alpha) : `rgba(128, 128, 128, ${alpha})`;
  }

  /** Theme-aware solid color string. */
  _solidFor(colorName) {
    const triplet = this._colorRgbTriplet(colorName);
    if (triplet) return `rgb(${triplet})`;
    return this._getColorValue(colorName) || '#808080';
  }

  _ensureShell() {
    if (this.content) return;
    this.innerHTML = `<ha-card><div class="list-status" role="status" aria-live="polite"></div><div class="card-content"></div><shopping-list-undo class="card-undo" hidden></shopping-list-undo></ha-card>`;
    this.content = this.querySelector('div.card-content');
    this._statusElement = this.querySelector('.list-status');
    this._undoControl = this.querySelector('shopping-list-undo');
    this._attachStyles();
  }

  _renderStatus() {
    const keys = this._config ? [this._buildFullName(), ...this._getTypes().map(type => this._buildNameFor(type.name))]
      .map(name => name.toLowerCase()) : [];
    const showUndo = this._config?.show_undo !== false;
    this._undoControl?.update(showUndo ? this._store : null, showUndo ? this._syncState : null, keys);
    const haCard = this.querySelector('ha-card');
    haCard?.classList.toggle('has-undo', !!this._undoControl && !this._undoControl.hidden);
    haCard?.classList.toggle('has-vertical-undo', this._config?.layout === 'vertical');
    const status = this._syncState?.status || 'loading';
    const message = this._actionError || this._syncState?.error || (status === 'loading' ? localize(this._hass, 'card.loading_list') : '');
    const severity = this._actionError || status === 'error' ? 'error' : status === 'loading' ? 'info' : 'warning';
    const refreshLabel = escapeHtml(localize(this._hass, 'card.refresh_list'));
    const key = `${severity}|${message}|${refreshLabel}`;
    if (this._lastStatusKey === key) return;
    this._lastStatusKey = key;
    this._statusElement.innerHTML = message ? `<ha-alert alert-type="${severity}">${escapeHtml(message)}
      ${status !== 'loading' ? `<button class="refresh-list" type="button" title="${refreshLabel}" aria-label="${refreshLabel}"><ha-icon icon="mdi:refresh"></ha-icon></button>` : ''}
    </ha-alert>` : '';
    this._statusElement.querySelector('.refresh-list')?.addEventListener('click', async () => {
      const store = this._store;
      this._actionError = null;
      try { await store?.refresh(); }
      catch (error) { if (this._store === store) this._actionError = error.message || localize(this._hass, 'card.refresh_failed'); }
      if (this._store === store) this._renderStatus();
    });
  }

  _applyBusyState() {
    const card = this.content?.querySelector('.card-container');
    if (!card) return;
    const names = [this._buildFullName(), ...this._getTypes().map(type => this._buildNameFor(type.name))];
    const busy = this._isUpdating || this._syncState?.undo?.busy || names.some(name => this._store?.pending.has(name.toLowerCase()));
    const unavailable = !this._store?.ready;
    card.classList.toggle('is-updating', busy);
    card.classList.toggle('is-unavailable', unavailable);
    card.setAttribute('aria-busy', String(busy));
    for (const control of [card, ...card.querySelectorAll('[role="button"]')]) {
      control.setAttribute('aria-disabled', String(!control.classList.contains('types-chevron') && (busy || unavailable)));
    }
  }

  _render() {
    if (this._catalogCard) return;
    this._ensureShell();
    this._renderStatus();
    this._applyBusyState();
    if (!this._config || !this._hass) return;

    if (this._items === null) {
      this._clearHolds();
      this.content.innerHTML = '';
      this._lastRenderKey = null;
      return;
    }

    const types = this._getTypes();
    if (types.length) { this._renderTypesMode(types); return; }

    const fullName = this._buildFullName();
    const { isOn, qty, matched, matchedUid, present } = this._matchSummary(fullName);

    // Memoize: skip the DOM rewrite when nothing visible (or interaction-relevant)
    // changed for this card. Config changes invalidate _lastRenderKey via setConfig().
    // This avoids rebuilding innerHTML on every WebSocket push that doesn't affect us
    // (e.g. a sibling item being added on a 50-card dashboard).
    const renderKey = `${isOn}|${qty}|${present ? 1 : 0}|${matchedUid || ''}|${matched || ''}|${cardLanguage(this._hass)}`;
    if (this._lastRenderKey === renderKey) return;
    this._lastRenderKey = renderKey;

    const onIcon    = this._config.on_icon    || ShoppingListCard.DEFAULT_ON_ICON;
    const offIcon   = this._config.off_icon   || ShoppingListCard.DEFAULT_OFF_ICON;
    const onColorN  = this._config.on_color   || ShoppingListCard.DEFAULT_ON_COLOR;
    const offColorN = this._config.off_color || ShoppingListCard.DEFAULT_OFF_COLOR;
    const activeColor = isOn ? onColorN : offColorN;

    const icon    = escapeHtml(isOn ? onIcon : offIcon);
    const bg      = escapeHtml(this._rgbaFor(activeColor, 0.2));
    const fg      = escapeHtml(this._solidFor(activeColor));

    let cardBgStyle = '';
    if (isOn && this._config.colorize_background !== false) {
      cardBgStyle = `style="background-color: ${escapeHtml(this._rgbaFor(onColorN, 0.1))};"`;
    }

    const isVertical = this._config.layout === 'vertical';
    const layoutClass = isVertical ? 'vertical-layout' : '';
    const effectiveImage = this._resolveImage();

    let mainContent = '';
    let qtyControls = '';
    let topBlock = '';

    if (isVertical) {
        let quantityBadge = '';
        if (isOn && this._config.enable_quantity) {
            quantityBadge = `<span class="quantity-badge">${qty}</span>`;
        }

        const safeImage = escapeHtml(effectiveImage);
        const safeTitle = escapeHtml(this._config.title || '');
        const decBtn = `<div class="quantity-btn" role="button" tabindex="0" aria-label="${escapeHtml(localize(this._hass, 'card.decrease_quantity'))}" data-action="decrement"><ha-icon icon="mdi:minus"></ha-icon></div>`;
        const incBtn = `<div class="quantity-btn" role="button" tabindex="0" aria-label="${escapeHtml(localize(this._hass, 'card.increase_quantity'))}" data-action="increment"><ha-icon icon="mdi:plus"></ha-icon></div>`;

        let iconElement;
        if (effectiveImage) {
            iconElement = `<div class="image-wrapper vertical-image">
                             <img src="${safeImage}" alt="${safeTitle}" />
                             ${quantityBadge}
                             <div class="icon-wrapper vertical-icon" style="background:${bg}; color:${fg};">
                               <ha-icon icon="${icon}"></ha-icon>
                             </div>
                           </div>`;
        } else {
            iconElement = `<div class="icon-wrapper vertical-icon" style="background:${bg}; color:${fg};">
                             <ha-icon icon="${icon}"></ha-icon>
                             ${quantityBadge}
                           </div>`;
        }

        if (isOn && this._config.enable_quantity) {
            topBlock = `<div class="vertical-icon-container">
                                ${(this._keepZero() || qty > 1) ? decBtn : `<div class="quantity-btn-placeholder"></div>`}
                                ${iconElement}
                                ${incBtn}
                             </div>`;
        } else {
            topBlock = iconElement;
        }
    } else { // Horizontal layout
        const safeImage = escapeHtml(effectiveImage);
        const safeTitle = escapeHtml(this._config.title || '');
        const decBtn = `<div class="quantity-btn" role="button" tabindex="0" aria-label="${escapeHtml(localize(this._hass, 'card.decrease_quantity'))}" data-action="decrement"><ha-icon icon="mdi:minus"></ha-icon></div>`;
        const incBtn = `<div class="quantity-btn" role="button" tabindex="0" aria-label="${escapeHtml(localize(this._hass, 'card.increase_quantity'))}" data-action="increment"><ha-icon icon="mdi:plus"></ha-icon></div>`;

        if (effectiveImage) {
            mainContent = `<div class="image-wrapper">
                             <img src="${safeImage}" alt="${safeTitle}" />
                             <div class="icon-wrapper" style="background:${bg}; color:${fg};">
                               <ha-icon icon="${icon}"></ha-icon>
                             </div>
                           </div>`;
        } else {
            mainContent = `<div class="icon-wrapper" style="background:${bg}; color:${fg};">
                             <ha-icon icon="${icon}"></ha-icon>
                           </div>`;
        }

        if (isOn && this._config.enable_quantity) {
            qtyControls = `<div class="quantity-controls">
                                ${(this._keepZero() || qty > 1) ? decBtn : ''}
                                <span class="quantity" aria-label="${escapeHtml(localize(this._hass, 'card.quantity', { count: qty }))}">${qty}</span>
                                ${incBtn}
                             </div>`;
        }
    }

    const ariaLabelParts = [this._config.title];
    if (this._config.subtitle) ariaLabelParts.push(this._config.subtitle);
    ariaLabelParts.push(isOn ? (this._config.enable_quantity ? `quantity ${qty}` : 'on list') : 'not on list');
    const ariaLabel = escapeHtml(ariaLabelParts.join(', '));

    const showName = this._config.show_name !== false;
    const nameBlock = showName
      ? `<div class="info-container">
          <div class="primary">${escapeHtml(this._config.title)}</div>
          ${this._config.subtitle?`<div class="secondary">${escapeHtml(this._config.subtitle)}</div>`:''}
        </div>`
      : '';
    const nameClass = showName ? '' : 'no-name';

    this._clearHolds();
    this.content.innerHTML = `
      <div class="card-container ${isOn?'is-on':'is-off'} ${layoutClass} ${nameClass}"
           role="button" tabindex="0" aria-pressed="${isOn ? 'true' : 'false'}" aria-label="${ariaLabel}"
           ${cardBgStyle}>
        ${isVertical ? `<div class="vertical-top-block">${topBlock}</div>` : mainContent}
        ${nameBlock}
        ${qtyControls}
      </div>
    `;

    const card = this.content.querySelector('.card-container');
    this._wireInteractions(card);
    this._wireImageError(card);
    this._applyBusyState();
  }

  /** Render the expandable "types" (variants) layout. The header is the bare
   *  title: tapping its body adds / removes the plain item, while the chevron
   *  expands the variant list. Each type row adds / removes / adjusts the
   *  quantity of `Title - Type` independently. */
  _renderTypesMode(types) {
    const onIcon    = this._config.on_icon    || ShoppingListCard.DEFAULT_ON_ICON;
    const offIcon   = this._config.off_icon   || ShoppingListCard.DEFAULT_OFF_ICON;
    const onColorN  = this._config.on_color   || ShoppingListCard.DEFAULT_ON_COLOR;
    const offColorN = this._config.off_color  || ShoppingListCard.DEFAULT_OFF_COLOR;

    // Each type renders as its own row ("Title - Type"). The header itself is
    // the bare title ("Apple"): tapping the header body adds / removes the
    // plain item, while the chevron expands the variant list. Tapping a row
    // toggles that specific variant independently.
    const states = types.map(t => ({
      label: t.name, subtitle: t.name, image: t.image, icon: t.icon,
      ...this._typeState(t.name),
    }));
    // Cache the subtitle per row index for tap handling.
    this._typeEntries = states.map(s => s.subtitle);
    const activeCount = states.filter(s => s.isOn).length;
    const activeQuantity = states.reduce((total, s) => total + (s.isOn ? s.qty : 0), 0);

    // Bare-item state drives the header's add / remove action. When a `subtitle`
    // is configured, the header item is stored as "Title - subtitle"; otherwise
    // it is the plain title.
    const baseSubtitle = this._config.subtitle || null;
    const bare = this._typeState(baseSubtitle);
    const enableQty = !!this._config.enable_quantity;

    // Memoize on header + per-row states. Expansion is a pure CSS toggle applied
    // outside render, so it is intentionally excluded from the key.
    const renderKey = 'types|' + cardLanguage(this._hass) + '|' + (bare.isOn ? 1 : 0) + ':' + bare.qty + ':' + (bare.present ? 1 : 0) + '|' + activeCount + '|' +
      states.map(s => `${s.label}:${s.isOn ? 1 : 0}:${s.qty}:${s.present ? 1 : 0}`).join('|');
    if (this._lastRenderKey === renderKey) { this._applyExpanded(); return; }
    this._lastRenderKey = renderKey;

    const headerOn = bare.isOn;
    const anyOn = bare.isOn || activeCount > 0;
    // The header icon reflects the whole group: it is in the selected state when
    // the bare item OR any variant is on the list.
    const headColor = anyOn ? onColorN : offColorN;
    const headBg = escapeHtml(this._rgbaFor(headColor, 0.2));
    const headFg = escapeHtml(this._solidFor(headColor));
    const headIcon = escapeHtml(anyOn ? onIcon : offIcon);
    const effectiveImage = this._resolveImage();
    const safeImage = escapeHtml(effectiveImage);
    const safeTitle = escapeHtml(this._config.title || '');
    const isVertical = this._config.layout === 'vertical';

    // Badge totals the quantities of selected variants, matching single-item tiles.
    const countBadge = activeCount > 0
      ? `<span class="quantity-badge variant-count-badge">${activeQuantity}</span>` : '';
    const quantityLabel = escapeHtml(`${this._buildNameFor(baseSubtitle)}, quantity ${bare.qty}`);
    const headerBadge = bare.isOn && enableQty
      ? `<span class="quantity-badge header-quantity-badge" aria-label="${quantityLabel}" title="${quantityLabel}">${bare.qty}</span>` : '';

    let parentIcon;
    if (isVertical) {
      parentIcon = effectiveImage
        ? `<div class="image-wrapper vertical-image">
             <img src="${safeImage}" alt="${safeTitle}" />
             ${countBadge}
             <div class="icon-wrapper vertical-icon" style="background:${headBg}; color:${headFg};">
               <ha-icon icon="${headIcon}"></ha-icon>
             </div>
           </div>`
        : `<div class="icon-wrapper vertical-icon" style="background:${headBg}; color:${headFg};">
             <ha-icon icon="${headIcon}"></ha-icon>
             ${countBadge}
           </div>`;
    } else {
      parentIcon = effectiveImage
        ? `<div class="image-wrapper">
             <img src="${safeImage}" alt="${safeTitle}" />
             <div class="icon-wrapper" style="background:${headBg}; color:${headFg};">
               <ha-icon icon="${headIcon}"></ha-icon>
             </div>
           </div>`
        : `<div class="icon-wrapper" style="background:${headBg}; color:${headFg};">
             <ha-icon icon="${headIcon}"></ha-icon>
           </div>`;
    }

    // Parent secondary line: active selections, else the configured subtitle.
    const activeNames = states.filter(s => s.isOn)
      .map(s => s.qty > 1 ? `${s.label} (${s.qty})` : s.label).join(', ');
    const secondary = activeNames || this._config.subtitle || '';

    let cardBgStyle = '';
    if (anyOn && this._config.colorize_background !== false) {
      cardBgStyle = `style="background-color: ${escapeHtml(this._rgbaFor(onColorN, 0.1))};"`;
    }

    const decBtn = `<div class="quantity-btn" role="button" tabindex="0" aria-label="${escapeHtml(localize(this._hass, 'card.decrease_quantity'))}" data-action="decrement"><ha-icon icon="mdi:minus"></ha-icon></div>`;
    const incBtn = `<div class="quantity-btn" role="button" tabindex="0" aria-label="${escapeHtml(localize(this._hass, 'card.increase_quantity'))}" data-action="increment"><ha-icon icon="mdi:plus"></ha-icon></div>`;
    const headerQuantity = bare.isOn && enableQty
      ? `<div class="quantity-controls header-quantity">
           ${(this._keepZero() || bare.qty > 1) ? decBtn : '<div class="quantity-btn-placeholder" aria-hidden="true"></div>'}
           <span class="quantity" aria-label="${escapeHtml(localize(this._hass, 'card.quantity', { count: bare.qty }))}" title="${bare.qty}">${bare.qty}</span>
           ${incBtn}
         </div>` : '';

    const onSolid = escapeHtml(this._solidFor(onColorN));
    const renderRow = (state, index) => {
      const thumb = state.image
        ? `<div class="type-thumb"><img src="${escapeHtml(state.image)}" alt=""><ha-icon class="type-image-fallback" icon="${escapeHtml(state.icon || offIcon)}"></ha-icon></div>`
        : state.icon ? `<div class="type-thumb"><ha-icon icon="${escapeHtml(state.icon)}"></ha-icon></div>` : '';
      let rightHtml;
      if (state.isOn && enableQty) {
        rightHtml = `<div class="type-qty">
            ${(this._keepZero() || state.qty > 1) ? decBtn : ''}
            <span class="quantity" aria-label="${escapeHtml(localize(this._hass, 'card.quantity', { count: state.qty }))}">${state.qty}</span>
            ${incBtn}
          </div>`;
      } else if (state.isOn) {
        // Active without quantity: a flat check indicator (not a toggle button).
        rightHtml = `<div class="type-indicator" style="color:${onSolid};"><ha-icon icon="mdi:check"></ha-icon></div>`;
      } else {
        // Inactive: a muted add affordance. Tapping the row adds the variant.
        rightHtml = `<div class="type-indicator type-add"><ha-icon icon="mdi:plus"></ha-icon></div>`;
      }
      const rowStyle = state.isOn ? ` style="background:${escapeHtml(this._rgbaFor(onColorN, 0.12))};"` : '';
      return `<div class="${index === null ? 'base-item-row' : 'type-row'} ${state.isOn ? 'is-on' : 'is-off'}"${index === null ? '' : ` data-type-index="${index}"`}${rowStyle}
                   role="button" tabindex="0" aria-pressed="${state.isOn ? 'true' : 'false'}"
                   aria-label="${escapeHtml(state.label)}">
                ${thumb}
                <div class="type-name">${escapeHtml(state.label)}</div>
                ${rightHtml}
              </div>`;
    };
    const baseIsVariant = states.some(state => this._buildNameFor(state.subtitle).toLowerCase()
      === this._buildNameFor(baseSubtitle).toLowerCase());
    const baseRow = enableQty && !baseIsVariant
      ? renderRow({ ...bare, label: [this._config.title, baseSubtitle].filter(Boolean).join(' - ') }, null) : '';
    const rowsHtml = baseRow + states.map(renderRow).join('');

    const headerLabel = escapeHtml([this._config.title, secondary].filter(Boolean).join(', '));

    // Vertical mirrors the normal vertical tile: icon top-center, text bottom,
    // chevron pinned bottom-right. Horizontal keeps the inline row.
    const headerInner = isVertical
      ? `<div class="vertical-top-block">${parentIcon}</div>
         <div class="info-container">
           <div class="primary">${safeTitle}</div>
           ${secondary ? `<div class="secondary">${escapeHtml(secondary)}</div>` : ''}
         </div>
         ${headerQuantity}
         <ha-icon class="types-chevron" icon="mdi:chevron-down" role="button" tabindex="0"
                  aria-expanded="false" aria-controls="slc-types-list" aria-label="${escapeHtml(localize(this._hass, 'card.toggle_types'))}"></ha-icon>`
      : `${parentIcon}
         <div class="info-container">
           <div class="primary">${safeTitle}</div>
           ${secondary ? `<div class="secondary">${escapeHtml(secondary)}</div>` : ''}
         </div>
         ${headerQuantity}
         <ha-icon class="types-chevron" icon="mdi:chevron-down" role="button" tabindex="0"
                  aria-expanded="false" aria-controls="slc-types-list" aria-label="${escapeHtml(localize(this._hass, 'card.toggle_types'))}"></ha-icon>`;

    this._clearHolds();
    this.content.innerHTML = `
      <div class="card-container types-mode ${isVertical ? 'vertical-layout' : ''} ${anyOn ? 'is-on' : 'is-off'}" ${cardBgStyle}>
        <div class="types-header ${isVertical ? 'vertical-header' : ''} ${headerQuantity ? 'has-header-quantity' : ''}" role="button" tabindex="0"
             aria-pressed="${headerOn ? 'true' : 'false'}" aria-label="${headerLabel}">
          ${headerInner}
           ${headerBadge}
        </div>
        <div class="types-list" id="slc-types-list" role="group">${rowsHtml}</div>
      </div>
    `;

    const card = this.content.querySelector('.card-container');
    this._wireTypesInteractions(card);
    this._wireImageError(card);
    this._applyExpanded();
    this._applyBusyState();
  }

  _applyExpanded() {
    const card = this.content?.querySelector('.card-container.types-mode');
    if (!card) return;
    const expanded = !!this._expanded;
    card.classList.toggle('expanded', expanded);
    const list = card.querySelector('.types-list');
    if (list) {
      list.inert = !expanded;
      list.setAttribute('aria-hidden', String(!expanded));
    }
    const chevron = card.querySelector('.types-chevron');
    if (chevron) chevron.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  }

  _wireTypesInteractions(card) {
    const header = card.querySelector('.types-header');
    const chevron = card.querySelector('.types-chevron');
    const expand = () => {
      this._expanded = !this._expanded;
      this._vibrate();
      this._applyExpanded();
    };

    // The chevron is the dedicated expand / collapse control.
    if (chevron) {
      chevron.addEventListener('click', (ev) => { ev.stopPropagation(); expand(); });
      chevron.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); expand(); }
      });
    }

    // Tapping the header body (anywhere but the chevron) adds / removes the
    // bare title, like a normal single-item card. Holding it clears every
    // item that belongs to this card (the bare title and all variants).
    if (header) {
      header.addEventListener('click', (ev) => {
        if (ev.target.closest('.types-chevron')) return;
        this._handleHeaderTap(ev);
      });
      header.addEventListener('keydown', (ev) => {
        if ((ev.key === 'Enter' || ev.key === ' ') && !ev.target.closest('.types-chevron')) {
          ev.preventDefault(); this._handleHeaderTap(ev);
        }
      });
      this._attachHold(header, () => this._removeAllTypes());
    }

    card.querySelectorAll('.type-row, .base-item-row').forEach(row => {
      const baseItem = row.classList.contains('base-item-row');
      const idx = +row.dataset.typeIndex;
      const tap = (ev) => baseItem ? this._toggleSubtitle(ev, this._config.subtitle || null) : this._handleTypeTap(ev, idx);
      row.addEventListener('click', tap);
      row.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tap(ev); }
      });
      // Holding a row removes that specific variant entirely, regardless of
      // its quantity.
      this._attachHold(row, () => baseItem ? this._runItemActions([this._config.subtitle || null], 'remove') : this._removeType(idx));
    });
  }

  /** Generic press-and-hold wiring: fires `onHold` after a 500ms hold and
   *  swallows the trailing click so the tap handler doesn't also fire.
   *  Honors `hold_action: { action: none }` to disable holds entirely. */
  _attachHold(el, onHold) {
    if (this._config.hold_action?.action === 'none') return;
    let holdTimer = null;
    let startX = 0;
    let startY = 0;
    const version = this._configVersion;
    const start = event => {
      if (event.button !== 0 || event.isPrimary === false
        || event.target.closest('.quantity-btn, .types-chevron')) return;
      startX = event.clientX;
      startY = event.clientY;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        holdTimer = null;
        if (!el.isConnected || this._configVersion !== version) return;
        this._suppressClick = true;
        clearTimeout(this._clickResetTimer);
        this._clickResetTimer = setTimeout(() => { this._suppressClick = false; }, 1000);
        this._vibrate();
        this._handleHoldAction(onHold);
      }, 500);
    };
    const cancel = () => { clearTimeout(holdTimer); holdTimer = null; };
    const move = event => {
      if (!holdTimer) return;
      if (Math.abs(event.clientX - startX) > 10 || Math.abs(event.clientY - startY) > 10) cancel();
    };
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointermove', move);
    for (const event of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(event, cancel);
    this._holdCleanups.add(() => {
      cancel();
      el.removeEventListener('pointerdown', start);
      el.removeEventListener('pointermove', move);
      for (const event of ['pointerup', 'pointerleave', 'pointercancel']) el.removeEventListener(event, cancel);
    });
  }

  _clearHolds() {
    for (const cleanup of this._holdCleanups) cleanup();
    this._holdCleanups.clear();
  }

  /** Hold on the header: remove every item that belongs to this card, i.e.
   *  the bare title plus each configured variant currently on the list. */
  _removeAllTypes() {
    return this._runItemActions([this._config.subtitle || null, ...this._getTypes().map(type => type.name)], 'remove');
  }

  /** Hold on a variant row: remove that specific variant entirely. */
  _removeType(idx) {
    const entries = this._typeEntries || [];
    if (idx < 0 || idx >= entries.length) return;
    return this._runItemActions([entries[idx]], 'remove');
  }

  _handleHeaderTap(ev) {
    return this._toggleSubtitle(ev, this._config.subtitle || null);
  }

  _handleTypeTap(ev, idx) {
    ev.stopPropagation();
    const entries = this._typeEntries || [];
    if (idx < 0 || idx >= entries.length) return;
    return this._toggleSubtitle(ev, entries[idx]);
  }

  _toggleSubtitle(event, subtitle) {
    event.stopPropagation();
    const action = event.target.closest('.quantity-btn')?.dataset.action || 'toggle';
    return this._runItemActions([subtitle], action);
  }

  async _runItemActions(subtitles, action) {
    if (this._isUpdating || !this.isConnected) return;
    const store = this._store;
    const config = this._config;
    const version = this._configVersion;
    const keys = [...new Set(subtitles.map(subtitle => buildName(config, subtitle).toLowerCase()))];
    if (keys.some(key => store?.pending.has(key))) return;
    if (!store?.ready) {
      this._actionError = store?.error || localize(this._hass, 'card.wait_reconnect');
      this._renderStatus();
      return;
    }
    this._vibrate();
    this._isUpdating = true;
    this._actionError = null;
    this._applyBusyState();
    this._renderStatus();
    try {
      await store.execute(keys, items => {
        const seen = new Set();
        return subtitles.map(subtitle => planItemAction(config, items, subtitle, action)).filter(operation => {
          if (!operation || seen.has(operation.key)) return false;
          seen.add(operation.key);
          return true;
        });
      });
    } catch (error) {
      if (this._store === store && this._configVersion === version) {
        this._actionError = error.message || localize(this._hass, 'card.update_failed');
      }
    } finally {
      if (this._store === store && this._configVersion === version) {
        this._isUpdating = false;
        this._applyBusyState();
        this._renderStatus();
      }
    }
  }

  _wireImageError(card) {
    card.querySelectorAll('.type-thumb img').forEach(image => {
      image.addEventListener('error', () => image.parentElement?.classList.add('image-error'));
    });
    const img = card.querySelector('.image-wrapper img');
    if (!img) return;
    // Try each candidate in order; when all fail, hide the image so the
    // icon-only fallback shows through.
    const candidates = this._imageCandidates();
    let idx = 0;
    img.addEventListener('error', () => {
      idx += 1;
      if (idx < candidates.length) {
        img.src = candidates[idx];
      } else {
        img.style.display = 'none';
        img.parentElement?.classList.add('image-error');
      }
    });
  }

  _wireInteractions(card) {
    const tap = (event) => this._toggleSubtitle(event, this._config.subtitle || null);
    card.addEventListener('click', tap);
    card.addEventListener('keydown', (ev) => {
      if (ev.target.closest('.quantity-btn')) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          tap(ev);
        }
        return;
      }
      if (ev.target === card && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        tap(ev);
      }
    });

    this._attachHold(card, () => this._runItemActions([this._config.subtitle || null], 'remove'));
  }

  _handleHoldAction(onRemove) {
    const cfg = this._config.hold_action;
    const action = cfg?.action || 'default';

    if (action === 'none') return;

    if (action === 'more-info') {
      const event = new CustomEvent('hass-more-info', {
        bubbles: true,
        composed: true,
        detail: { entityId: this._config.todo_list },
      });
      this.dispatchEvent(event);
      return;
    }

    if (action === 'default') return onRemove();
  }

  _vibrate() {
    if (this._config?.haptic && navigator.vibrate) navigator.vibrate(50);
  }

  _attachStyles() {
    if (this.querySelector('style')) return;
    const s = document.createElement('style');
    s.textContent = CARD_STYLES;
    this.appendChild(s);
  }

  getCardSize() {
    if (this._catalogCard) return this._catalogCard.getCardSize();
    if (this._config && this._getTypes().length) return 2;
    if (this._config && this._config.layout === 'vertical') {
      return this._config.show_name === false ? 1 : 2;
    }
    return 1;
  }

  getLayoutOptions() {
    if (this._catalogCard) return this._catalogCard.getLayoutOptions();
    if (this._config && this._getTypes().length) {
      // Expandable: let the card grow with its content. `grid_rows: auto` keeps
      // the height flexible by default so the expanded variant list is never
      // clipped in the sections layout.
      // Vertical types cards are narrower (grid tiles), horizontal span wider.
      const cols = this._config.layout === 'vertical' ? 2 : 4;
      return { grid_rows: 'auto', grid_columns: cols, grid_min_columns: 2 };
    }
    if (this._config && this._config.layout === 'vertical') {
      const rows = this._config.show_name === false ? 1 : 2;
      return { grid_rows: rows, grid_min_rows: rows, grid_columns: 2, grid_min_columns: 2 };
    }
    return { grid_rows: 1, grid_min_rows: 1, grid_columns: 4, grid_min_columns: 2 };
  }
}
if (!customElements.get('shopping-list-card')) {
  customElements.define('shopping-list-card', ShoppingListCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === 'shopping-list-card')) {
  window.customCards.push({
    type: 'shopping-list-card',
    name: 'Shopping List Card',
    preview: true,
    description: 'Single-product tiles or a shared shopping catalog.',
    getEntitySuggestion: (hass, entityId) => {
      if (typeof entityId !== 'string') return null;
      const domain = entityId.split('.')[0];
      if (domain === 'todo') {
        return { config: { type: 'custom:shopping-list-card', title: 'New item', todo_list: entityId } };
      }
      if (domain !== 'sensor') return null;
      const todoList = ShoppingListCard.getStubConfig(hass).todo_list;
      if (!todoList) return null;
      const catalog = findCatalogSource(hass, entityId);
      return catalog ? { config: { type: 'custom:shopping-list-card', mode: 'catalog', ...catalog, todo_list: todoList } } : null;
    },
  });
}

console.info(
  `%c SHOPPING-LIST-CARD %c v${CARD_VERSION} `,
  'color: white; background: #4CAF50; font-weight: 700;',
  'color: #4CAF50; background: white; font-weight: 700;'
);
