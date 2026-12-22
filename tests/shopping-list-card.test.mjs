import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Window } from 'happy-dom';
import { localize } from '../src/localize.js';

const source = readFileSync(new URL('../shopping-list-card.js', import.meta.url), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
const item = (summary, uid = summary) => ({ summary, uid, status: 'needs_action' });

function createEnvironment(context) {
  const window = new Window({ url: 'http://localhost/' });
  const timers = new Map();
  const errors = [];
  let nextTimer = 1;
  window.console.info = () => {};
  window.console.error = (...args) => errors.push(args);
  window.setTimeout = (callback, delay) => {
    const timer = nextTimer++;
    timers.set(timer, { callback, delay });
    return timer;
  };
  window.clearTimeout = timer => timers.delete(timer);
  window.eval(source);
  context.after(() => window.happyDOM.close());
  return { window, document: window.document, timers, errors };
}

function createHass(items = [], options = {}) {
  const subscriptions = [];
  const services = [];
  const fetches = [];
  const state = { items };
  const hass = {
    connected: true,
    states: { 'todo.shopping': { state: String(items.length) }, 'todo.other': { state: '0' } },
    connection: {
      subscribeMessage(callback, message) {
        const record = { callback, message, active: true };
        subscriptions.push(record);
        if (options.subscribe) return options.subscribe(record);
        queueMicrotask(() => { if (record.active) callback({ items: message.entity_id === 'todo.other' ? [] : state.items }); });
        return Promise.resolve(() => { record.active = false; });
      },
    },
    async callWS(message) {
      fetches.push(message);
      return options.fetch ? options.fetch(message) : { items: state.items };
    },
    async callService(domain, service, data) {
      services.push({ domain, service, data });
      return options.service?.(domain, service, data);
    },
  };
  const push = next => {
    state.items = next;
    for (const record of subscriptions) if (record.active) record.callback({ items: next });
  };
  return { hass, state, services, subscriptions, fetches, push };
}

function mount(environment, hass, config = {}) {
  const card = environment.document.createElement('shopping-list-card');
  card.setConfig({ title: 'Milk', todo_list: 'todo.shopping', ...config });
  card.hass = hass;
  environment.document.body.append(card);
  return card;
}

test('standalone cards offer shared Undo only for the affected item', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')], { service(domain, service, data) {
    setup.push(service === 'remove_item' ? [] : [item(data.item, 'restored')]);
  } });
  const milk = mount(environment, setup.hass);
  const otherMilk = mount(environment, setup.hass);
  const bread = mount(environment, setup.hass, { title: 'Bread' });
  await settle();
  milk.querySelector('.card-container').click();
  await settle();
  const undo = otherMilk.querySelector('shopping-list-undo');
  assert.equal(undo.hidden, false);
  assert.equal(bread.querySelector('shopping-list-undo').hidden, true);
  const button = undo.shadowRoot.querySelector('.undo');
  assert.equal(button.getAttribute('aria-label'), 'Undo: Removed Milk');
  assert.equal(button.textContent.trim(), '');
  assert.equal(undo.parentElement.localName, 'ha-card');
  assert.equal(otherMilk.querySelector('ha-card').classList.contains('has-undo'), true);
  assert.equal(bread.querySelector('ha-card').classList.contains('has-undo'), false);
  button.click();
  await settle();
  assert.equal(setup.services.length, 2);
  assert.equal(setup.services[1].service, 'add_item');
  assert.equal(setup.services[1].data.item, 'Milk');
  assert.equal(undo.hidden, true);
  assert.equal(milk.querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  assert.equal(setup.subscriptions.length, 1);
  assert.deepEqual(environment.errors, []);
});

test('catalog Undo stays on the removed tile, which remains visible under On list', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk (2)', 'milk'), item('Milk - Lactose-free (3)', 'lactose-free')], {
    service(domain, service, data) {
      setup.push(service === 'remove_item' ? setup.state.items.filter(entry => entry.uid !== data.item)
        : [...setup.state.items, item(data.item, `restored-${data.item}`)]);
    },
  });
  catalogSource(setup, { Dairy: [{ title: 'Milk' }, { title: 'Milk', subtitle: 'Lactose-free' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const milk = catalog.shadowRoot.querySelector('shopping-list-card');
  const onList = catalog.shadowRoot.querySelector('.catalog-on-list input');
  onList.checked = true;
  onList.dispatchEvent(new environment.window.Event('change'));
  await milk._removeAllTypes();
  const undo = milk.querySelector('shopping-list-undo');
  assert.equal(milk.hidden, false);
  assert.equal(undo.hidden, false);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-header shopping-list-undo'), null);
  assert.equal(undo.shadowRoot.querySelector('.undo').getAttribute('aria-label'), 'Undo: Removed 2 items');
  undo.shadowRoot.querySelector('.undo').click();
  await settle();
  assert.equal(undo.hidden, true);
  assert.equal(milk.hidden, false);
  assert.deepEqual(setup.state.items.map(entry => entry.summary), ['Milk (2)', 'Milk - Lactose-free (3)']);
  assert.equal(setup.services.length, 4);
  assert.equal(setup.subscriptions.length, 1);
  assert.deepEqual(environment.errors, []);
});

test('Undo errors retain the icon and expired removals are not replayed', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')], { service(domain, service) {
    if (service === 'remove_item') setup.push([]);
    else throw new Error('<img src=x onerror=alert(1)> denied');
  } });
  const card = mount(environment, setup.hass);
  await settle();
  card.querySelector('.card-container').click();
  await settle();
  const undo = card.querySelector('shopping-list-undo');
  undo.shadowRoot.querySelector('.undo').click();
  await settle();
  assert.equal(undo.hidden, false);
  assert.match(undo.shadowRoot.querySelector('.error').textContent, /denied/);
  assert.match(undo.shadowRoot.querySelector('.undo').title, /denied/);
  assert.equal(undo.shadowRoot.querySelector('.error img'), null);
  const expiry = [...environment.timers.entries()].find(([, timer]) => timer.delay === 10000);
  environment.timers.delete(expiry[0]);
  expiry[1].callback();
  assert.equal(undo.hidden, true);
  assert.equal(card.querySelector('ha-card').classList.contains('has-undo'), false);
  setup.push([]);
  await settle();
  assert.equal(setup.services.length, 2);
});

test('the variant badge totals selected quantities to match the subtitle', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Apple - Gala (2)', 'gala'), item('Apple - Granny Smith', 'granny')]);
  const card = mount(environment, setup.hass, {
    title: 'Apple', layout: 'vertical', enable_quantity: true, types: ['Gala', 'Granny Smith', 'Pink Lady'],
  });
  await settle();
  assert.equal(card.querySelector('.variant-count-badge').textContent, '3');
  assert.equal(card.querySelector('.types-header .secondary').textContent, 'Gala (2), Granny Smith');
});

test('show_undo false hides the Undo button in Single and Catalog modes', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk'), item('Eggs', 'eggs')], { service(domain, service, data) {
    setup.push(setup.state.items.filter(entry => entry.uid !== data.item));
  } });
  catalogSource(setup, { Dairy: [{ title: 'Eggs' }] });
  const card = mount(environment, setup.hass, { show_undo: false });
  const catalog = mountCatalog(environment, setup.hass, { show_undo: false });
  await settle();
  card.querySelector('.card-container').click();
  await settle();
  const eggs = catalog.shadowRoot.querySelector('shopping-list-card');
  eggs.querySelector('.card-container').click();
  await settle();
  assert.equal(setup.state.items.length, 0);
  assert.equal(card.querySelector('shopping-list-undo').hidden, true);
  assert.equal(card.querySelector('ha-card').classList.contains('has-undo'), false);
  assert.equal(eggs._config.show_undo, false);
  assert.equal(eggs.querySelector('shopping-list-undo').hidden, true);
});

test('Undo after a long press is not swallowed by the trailing-click guard', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk (2)')], { service(domain, service, data) {
    setup.push(service === 'remove_item' ? [] : [item(data.item, 'restored')]);
  } });
  const card = mount(environment, setup.hass, { enable_quantity: true });
  await settle();
  card.querySelector('.card-container').dispatchEvent(new environment.window.PointerEvent('pointerdown', {
    bubbles: true, button: 0, isPrimary: true,
  }));
  const hold = [...environment.timers.values()].find(timer => timer.delay === 500);
  hold.callback();
  await settle();
  assert.equal(card._suppressClick, true);
  const undo = card.querySelector('shopping-list-undo');
  undo.shadowRoot.querySelector('.undo').click();
  await settle();
  assert.equal(setup.services.length, 2);
  assert.equal(setup.state.items[0].summary, 'Milk (2)');
  assert.equal(undo.hidden, true);
});

test('shopping-list-card catalog mode renders products without requiring a single-item title', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  catalogSource(setup, { Dairy: [{ title: 'Milk' }], Fruits: [{ title: 'Apple', types: ['Gala'] }] });
  const card = environment.document.createElement('shopping-list-card');
  card.setConfig({ type: 'custom:shopping-list-card', mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  card.hass = setup.hass;
  environment.document.body.append(card);
  await settle();
  const catalog = card.querySelector('shopping-list-catalog');
  assert.ok(catalog);
  const products = [...catalog.shadowRoot.querySelectorAll('shopping-list-card')];
  assert.deepEqual(products.map(product => product._config.title), ['Milk', 'Apple']);
  assert.equal(products[0].querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  assert.ok(products[1].querySelector('.types-chevron'));
  assert.equal(products.some(product => product.querySelector('shopping-list-catalog')), false);
  assert.equal(card.getLayoutOptions().grid_columns, 12);
  assert.equal(card.getLayoutOptions().grid_rows, 'auto');
  assert.equal(setup.subscriptions.length, 1);
  assert.equal(setup.fetches.length, 0);
  assert.equal(setup.services.length, 0);
  assert.deepEqual(environment.errors, []);
});

test('single mode remains the default and invalid modes leave the current view intact', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  const card = mount(environment, setup.hass);
  await settle();
  const container = card.querySelector('.card-container');
  assert.equal(container.getAttribute('aria-pressed'), 'true');
  assert.equal(card.getCardSize(), 1);
  assert.throws(() => card.setConfig({ title: 'Milk', todo_list: 'todo.shopping', mode: 'invalid' }), /single or catalog/);
  assert.equal(card.querySelector('.card-container'), container);
  assert.throws(() => card.setConfig({ todo_list: 'todo.shopping', mode: 'catalog' }), /sensor entity/);
  assert.equal(card.querySelector('.card-container'), container);
  card.setConfig({ title: 'Milk', todo_list: 'todo.shopping', mode: 'single' });
  assert.equal(card.querySelectorAll('shopping-list-catalog').length, 0);
  assert.equal(card.querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  assert.equal(setup.subscriptions.length, 1);
});

test('switching modes cleans up holds, old product tiles, and subscriptions', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  catalogSource(setup, { Dairy: [{ title: 'Milk' }], Fruits: [{ title: 'Apple' }] });
  const card = mount(environment, setup.hass);
  await settle();
  card.querySelector('.card-container').dispatchEvent(new environment.window.PointerEvent('pointerdown', {
    bubbles: true, button: 0, isPrimary: true,
  }));
  assert.equal([...environment.timers.values()].filter(timer => timer.delay === 500).length, 1);
  card.setConfig({ mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  await settle();
  const catalog = card.querySelector('shopping-list-catalog');
  const product = catalog.shadowRoot.querySelector('shopping-list-card');
  assert.equal([...environment.timers.values()].filter(timer => timer.delay === 500).length, 0);
  assert.equal(card.querySelectorAll('.card-container').length, 0);
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 1);
  card.setConfig({ mode: 'single', title: 'Milk', todo_list: 'todo.shopping' });
  await settle();
  assert.equal(catalog.isConnected, false);
  assert.equal(product.isConnected, false);
  assert.equal(catalog._store, null);
  assert.equal(card.querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  assert.equal(card.getLayoutOptions().grid_columns, 4);
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 1);
  card.remove();
  await settle();
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 0);
  assert.equal(setup.services.length, 0);
  assert.deepEqual(environment.errors, []);
});

test('catalog mode retains its view across configuration echoes, source updates, and reattachment', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple', types: ['Gala'] }] });
  const card = mount(environment, setup.hass, { mode: 'catalog', catalog_entity: 'sensor.catalog' });
  await settle();
  const catalog = card.querySelector('shopping-list-catalog');
  const apple = catalog.shadowRoot.querySelector('shopping-list-card');
  apple.querySelector('.types-chevron').click();
  card.setConfig({ ...card._config, columns: 2, show_search: false });
  assert.equal(card.querySelector('shopping-list-catalog'), catalog);
  assert.equal(catalog.shadowRoot.querySelector('shopping-list-card'), apple);
  assert.equal(apple._expanded, true);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-search').hidden, true);
  setup.push([item('Apple - Gala')]);
  assert.equal(apple.querySelector('.type-row').getAttribute('aria-pressed'), 'true');
  catalogSource(setup, { Fruits: [{ title: 'Apple', types: ['Gala'] }, { title: 'Pear' }] });
  card.hass = { ...setup.hass };
  await settle();
  assert.equal(catalog.shadowRoot.querySelectorAll('shopping-list-card').length, 2);
  card.remove();
  await settle();
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 0);
  environment.document.body.append(card);
  await settle();
  assert.equal(card.querySelector('shopping-list-catalog'), catalog);
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 1);
  assert.equal(setup.services.length, 0);
});

test('a pending single-item write stays guarded after switching to catalog mode', async context => {
  const environment = createEnvironment(context);
  let finishService;
  const setup = createHass([], { service: () => new Promise(resolve => { finishService = resolve; }) });
  catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  const card = mount(environment, setup.hass);
  await settle();
  card.querySelector('.card-container').click();
  await settle();
  card.setConfig({ mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  await settle();
  const catalog = card.querySelector('shopping-list-catalog');
  const milk = catalog.shadowRoot.querySelector('shopping-list-card');
  milk.querySelector('.card-container').click();
  await settle();
  assert.equal(setup.services.length, 1);
  assert.equal(milk.querySelector('.card-container').getAttribute('aria-busy'), 'true');
  setup.push([item('Milk')]);
  finishService();
  await settle();
  assert.equal(card.querySelector('shopping-list-catalog'), catalog);
  assert.equal(milk.querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  assert.equal(milk.querySelector('.card-container').getAttribute('aria-busy'), 'false');
  assert.equal(card.querySelectorAll('.card-content').length, 0);
  assert.deepEqual(environment.errors, []);
});

test('one visual editor switches between single and catalog without losing saved settings', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  const editor = environment.document.createElement('shopping-list-card-editor');
  const variants = [{ name: 'Whole', image: '/local/whole.png', custom: true }];
  editor.setConfig({
    type: 'custom:shopping-list-card', title: 'Milk', todo_list: 'todo.shopping', types: variants,
    item_options: { quantity_max: 5 }, show_search: false, card_mod: { style: 'ha-card {}' },
  });
  editor.hass = setup.hass;
  environment.document.body.append(editor);
  const changes = [];
  editor.addEventListener('config-changed', event => {
    changes.push(JSON.parse(JSON.stringify(event.detail.config)));
    editor.setConfig(JSON.parse(JSON.stringify(event.detail.config)));
  });
  const selectMode = mode => {
    const radio = editor.shadowRoot.querySelector(`.card-mode input[value="${mode}"]`);
    assert.ok(radio);
    radio.checked = true;
    radio.dispatchEvent(new environment.window.Event('change', { bubbles: true }));
  };
  selectMode('catalog');
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, 'custom:shopping-list-card');
  assert.equal(changes[0].mode, 'catalog');
  assert.equal(changes[0].catalog_entity, 'sensor.catalog');
  assert.equal(changes[0].todo_list, 'todo.shopping');
  const catalogEditor = editor.shadowRoot.querySelector('shopping-list-catalog-editor');
  assert.ok(catalogEditor);
  const columns = catalogEditor.shadowRoot.getElementById('columns');
  columns.value = '2';
  columns.dispatchEvent(new environment.window.Event('input', { bubbles: true, composed: true }));
  assert.equal(changes.length, 2);
  assert.equal(changes[1].columns, 2);
  assert.equal(changes[1].mode, 'catalog');
  assert.deepEqual(changes[1].types, variants);
  assert.equal(editor.shadowRoot.querySelector('shopping-list-catalog-editor'), catalogEditor);
  selectMode('single');
  assert.equal(changes.at(-1).mode, 'single');
  assert.deepEqual(changes.at(-1).types, variants);
  assert.deepEqual(changes.at(-1).card_mod, { style: 'ha-card {}' });
  assert.deepEqual(changes.at(-1).item_options, { quantity_max: 5 });
  assert.equal(editor.shadowRoot.querySelector('#title').value, 'Milk');
  assert.equal(editor.shadowRoot.querySelector('shopping-list-variants-editor').value[0].name, 'Whole');
  selectMode('catalog');
  assert.equal(editor.shadowRoot.querySelector('shopping-list-catalog-editor').shadowRoot.getElementById('columns').value, '2');
  assert.equal(setup.services.length, 0);
});

test('switching out of catalog mode cancels pending native-list loading', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  let finishLoading;
  let created = 0;
  environment.window.loadCardHelpers = () => new Promise(resolve => { finishLoading = resolve; });
  const card = mount(environment, setup.hass, { mode: 'catalog', catalog_entity: 'sensor.catalog' });
  await settle();
  const catalog = card.querySelector('shopping-list-catalog');
  catalog.shadowRoot.querySelector('.catalog-open-list').click();
  card.setConfig({ mode: 'single', title: 'Milk', todo_list: 'todo.shopping' });
  await settle();
  finishLoading({ createCardElement() { created++; return environment.document.createElement('hui-todo-list-card'); } });
  await settle();
  assert.equal(created, 0);
  assert.equal(catalog.isConnected, false);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-list-content').children.length, 0);
  assert.equal(card.querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 1);
  assert.equal(setup.services.length, 0);
});

test('inactive editor callbacks cannot modify the newly selected mode', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  const editor = environment.document.createElement('shopping-list-card-editor');
  const single = { type: 'custom:shopping-list-card', title: 'Milk', todo_list: 'todo.shopping', types: ['Whole'] };
  editor.setConfig(single);
  editor.hass = setup.hass;
  const oldUpload = editor.shadowRoot.querySelector('#image_upload');
  const oldVariants = editor.shadowRoot.querySelector('#types');
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  const catalog = { ...single, mode: 'catalog', catalog_entity: 'sensor.catalog' };
  editor.setConfig(catalog);
  const catalogEditor = editor.shadowRoot.querySelector('shopping-list-catalog-editor');
  assert.ok(catalogEditor);
  assert.equal(editor.shadowRoot.querySelector('.card-mode input[value="catalog"]').checked, true);
  oldUpload.value = '/local/late-upload.png';
  oldUpload.dispatchEvent(new environment.window.Event('change'));
  oldVariants.dispatchEvent(new environment.window.CustomEvent('value-changed', { detail: { value: ['Late variant'] } }));
  assert.equal(changes.length, 0);
  editor.setConfig({ ...single, mode: 'single' });
  catalogEditor.dispatchEvent(new environment.window.CustomEvent('config-changed', { detail: { config: { ...catalog, title: 'Stale title' } } }));
  assert.equal(changes.length, 0);
  assert.equal(editor.shadowRoot.querySelector('#title').value, 'Milk');
  assert.equal(editor.shadowRoot.querySelector('#image').value, '');
  assert.equal(setup.services.length, 0);
});

test('variant header hold honors more-info without deleting items', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Apple'), item('Apple - Pink Lady')]);
  const card = mount(environment, setup.hass, {
    title: 'Apple', types: ['Pink Lady'], hold_action: { action: 'more-info' },
  });
  const events = [];
  card.addEventListener('hass-more-info', event => events.push(event));
  await settle();
  card.querySelector('.types-header').dispatchEvent(new environment.window.PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true }));
  const hold = [...environment.timers.values()].find(timer => timer.delay === 500);
  assert.ok(hold);
  hold.callback();
  await settle();
  assert.equal(setup.services.length, 0);
  assert.equal(events.length, 1);
  assert.equal(events[0].detail.entityId, 'todo.shopping');
});

test('the Single editor turns the Undo button off and back on without persisting the default', context => {
  const environment = createEnvironment(context);
  const editor = environment.document.createElement('shopping-list-card-editor');
  const events = [];
  editor.addEventListener('config-changed', event => events.push(JSON.parse(JSON.stringify(event.detail.config))));
  editor.setConfig({ title: 'Milk', todo_list: 'todo.shopping' });
  editor.hass = createHass().hass;
  const toggle = editor.shadowRoot.querySelector('#show_undo');
  assert.equal(toggle.checked, true);
  toggle.checked = false;
  toggle.dispatchEvent(new environment.window.Event('change'));
  assert.equal(events.at(-1).show_undo, false);
  toggle.checked = true;
  toggle.dispatchEvent(new environment.window.Event('change'));
  assert.equal('show_undo' in events.at(-1), false);
});

test('editing an unrelated field preserves object-based variant configuration', context => {
  const environment = createEnvironment(context);
  const editor = environment.document.createElement('shopping-list-card-editor');
  const variants = [{ name: 'Pink Lady', image: '/local/pink.png', icon: 'mdi:food-apple' }];
  const events = [];
  editor.addEventListener('config-changed', event => events.push(event));
  editor.setConfig({ title: 'Apple', todo_list: 'todo.shopping', types: variants });
  editor.hass = createHass().hass;
  const title = editor.shadowRoot.querySelector('#title');
  title.value = 'Apples';
  title.dispatchEvent(new environment.window.Event('input'));
  assert.deepEqual(JSON.parse(JSON.stringify(events[0].detail.config.types)), variants);
});

test('the variants editor exposes editable rows without dropping existing metadata', context => {
  const environment = createEnvironment(context);
  const editor = environment.document.createElement('shopping-list-card-editor');
  const variants = ['Pink Lady', { name: 'Granny Smith', image: '/local/granny.png', icon: 'mdi:food-apple', custom: true }];
  editor.setConfig({ title: 'Apple', todo_list: 'todo.shopping', types: variants });
  editor.hass = createHass().hass;
  const control = editor.shadowRoot.querySelector('shopping-list-variants-editor');
  assert.ok(control);
  const rows = control.shadowRoot.querySelectorAll('.variant-row');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].querySelector('[data-field="name"]').value, 'Pink Lady');
  assert.equal(rows[1].querySelector('[data-field="image"]').value, '/local/granny.png');
  assert.deepEqual(JSON.parse(JSON.stringify(control.value)), variants);
});

function mountEditor(context, types, config = {}) {
  const environment = createEnvironment(context);
  const setup = createHass();
  const editor = environment.document.createElement('shopping-list-card-editor');
  const changes = [];
  editor.setConfig({ title: 'Apple', todo_list: 'todo.shopping', types, ...config });
  editor.hass = setup.hass;
  environment.document.body.append(editor);
  editor.addEventListener('config-changed', event => {
    changes.push(JSON.parse(JSON.stringify(event.detail.config)));
    editor.setConfig(JSON.parse(JSON.stringify(event.detail.config)));
  });
  const control = editor.shadowRoot.querySelector('shopping-list-variants-editor');
  const rows = () => [...control.shadowRoot.querySelectorAll('.variant-row')];
  const change = (row, field, value, event = 'input') => {
    const input = row.querySelector(`[data-field="${field}"]`);
    input.value = value;
    input.dispatchEvent(new environment.window.Event(event, { bubbles: true, composed: true }));
    return input;
  };
  return { ...environment, setup, editor, control, changes, rows, change };
}

test('variant edits keep focus, caret, expanded settings, and unrelated fields', context => {
  const setup = mountEditor(context, [{ name: 'Gala', icon: 'mdi:food-apple', custom: { aisle: 4 } }], {
    subtitle: 'Default', card_mod: { style: 'ha-card {}' },
  });
  const row = setup.rows()[0];
  row.querySelector('[data-action="media"]').click();
  const name = row.querySelector('[data-field="name"]');
  name.focus();
  name.value = 'Royal Gala';
  name.setSelectionRange(3, 3);
  name.dispatchEvent(new setup.window.Event('input'));
  assert.equal(setup.rows()[0], row);
  assert.equal(setup.control.shadowRoot.activeElement, name);
  assert.equal(name.selectionStart, 3);
  assert.equal(row.querySelector('.variant-media').hidden, false);
  assert.equal(setup.changes.length, 1);
  assert.deepEqual(setup.changes[0].types, [{ name: 'Royal Gala', icon: 'mdi:food-apple', custom: { aisle: 4 } }]);
  assert.equal(setup.changes[0].subtitle, 'Default');
  assert.deepEqual(setup.changes[0].card_mod, { style: 'ha-card {}' });
  assert.equal(setup.setup.services.length, 0);
});

test('adding a variant focuses a draft and publishes only a valid name', context => {
  const setup = mountEditor(context, ['Gala']);
  setup.control.shadowRoot.querySelector('.add-variant').click();
  const row = setup.rows()[1];
  const name = row.querySelector('[data-field="name"]');
  assert.equal(setup.control.shadowRoot.activeElement, name);
  assert.equal(name.getAttribute('aria-invalid'), 'true');
  assert.equal(setup.changes.length, 0);
  setup.change(row, 'name', ' Granny Smith ');
  assert.deepEqual(setup.changes.at(-1).types, ['Gala', 'Granny Smith']);
  assert.equal(setup.rows()[1], row);
  assert.equal(name.value, ' Granny Smith ');
});

test('duplicate and empty variant names retain the last valid configuration', context => {
  const setup = mountEditor(context, ['Gala', 'Pink Lady']);
  const row = setup.rows()[1];
  setup.change(row, 'name', ' gala ');
  assert.equal(setup.changes.length, 0);
  assert.ok(setup.rows().every(entry => entry.querySelector('[data-field="name"]').getAttribute('aria-invalid') === 'true'));
  assert.match(row.querySelector('.variant-error').textContent, /unique/);
  const title = setup.editor.shadowRoot.querySelector('#title');
  title.value = 'Apples';
  title.dispatchEvent(new setup.window.Event('input'));
  assert.deepEqual(setup.changes.at(-1).types, ['Gala', 'Pink Lady']);
  assert.equal(setup.rows()[1], row);
  setup.change(row, 'name', ' ');
  assert.equal(setup.changes.length, 1);
  assert.match(row.querySelector('.variant-error').textContent, /Enter/);
  setup.change(row, 'name', 'Fuji');
  assert.deepEqual(setup.changes.at(-1).types, ['Gala', 'Fuji']);
  assert.ok(setup.rows().every(entry => entry.querySelector('[data-field="name"]').getAttribute('aria-invalid') === 'false'));
});

test('existing string catalogs stay strings until a variant is edited', context => {
  const setup = mountEditor(context, 'Gala, Pink Lady\nFuji');
  assert.equal(setup.rows().length, 3);
  const title = setup.editor.shadowRoot.querySelector('#title');
  title.value = 'Apples';
  title.dispatchEvent(new setup.window.Event('input'));
  assert.equal(setup.changes.at(-1).types, 'Gala, Pink Lady\nFuji');
  setup.change(setup.rows()[0], 'name', 'Royal Gala');
  assert.deepEqual(setup.changes.at(-1).types, ['Royal Gala', 'Pink Lady', 'Fuji']);
});

test('variant media converts strings to objects and preserves unknown object fields', context => {
  const setup = mountEditor(context, ['Gala', { name: 'Fuji', custom: true, icon: 'mdi:tag' }]);
  const row = setup.rows()[0];
  setup.change(row, 'image', '/local/gala.png');
  assert.deepEqual(setup.changes.at(-1).types[0], { name: 'Gala', image: '/local/gala.png' });
  assert.equal(row.querySelector('[data-field="upload"]').value, '/local/gala.png');
  assert.equal(row.querySelector('.variant-preview img').getAttribute('src'), '/local/gala.png');
  const icon = row.querySelector('[data-field="icon"]');
  icon.dispatchEvent(new setup.window.CustomEvent('value-changed', { detail: { value: 'mdi:food-apple' } }));
  assert.equal(setup.changes.at(-1).types[0].icon, 'mdi:food-apple');
  setup.change(row, 'image', '');
  assert.equal(row.querySelector('.variant-preview img').hidden, true);
  assert.equal(row.querySelector('.variant-preview ha-icon').getAttribute('icon'), 'mdi:food-apple');
  setup.change(row, 'icon', '');
  assert.equal(setup.changes.at(-1).types[0], 'Gala');
  setup.change(setup.rows()[1], 'icon', '');
  assert.deepEqual(setup.changes.at(-1).types[1], { name: 'Fuji', custom: true });
});

test('an uploaded image follows its row through reorder and is ignored after removal', context => {
  const setup = mountEditor(context, ['Gala', 'Fuji']);
  const row = setup.rows()[0];
  const upload = row.querySelector('[data-field="upload"]');
  row.querySelector('[data-action="down"]').click();
  assert.equal(setup.rows()[1], row);
  assert.equal(row.querySelector('[data-field="upload"]'), upload);
  upload.value = '/api/image/serve/test/original';
  upload.dispatchEvent(new setup.window.Event('change'));
  assert.deepEqual(setup.changes.at(-1).types, ['Fuji', { name: 'Gala', image: '/api/image/serve/test/original' }]);
  row.querySelector('[data-action="remove"]').click();
  assert.deepEqual(setup.changes.at(-1).types, ['Fuji']);
  const count = setup.changes.length;
  upload.value = '/api/image/serve/late/original';
  upload.dispatchEvent(new setup.window.Event('change'));
  assert.equal(setup.changes.length, count);
  assert.equal(setup.setup.services.length, 0);
});

test('external configuration replaces drafts and invalidates old upload callbacks', context => {
  const setup = mountEditor(context, ['Gala']);
  const previousUpload = setup.rows()[0].querySelector('[data-field="upload"]');
  setup.editor.setConfig({ title: 'Apple', todo_list: 'todo.shopping', types: ['Fuji'] });
  previousUpload.value = '/local/old.png';
  previousUpload.dispatchEvent(new setup.window.Event('change'));
  assert.equal(setup.changes.length, 0);
  assert.equal(setup.rows()[0].querySelector('[data-field="name"]').value, 'Fuji');
});

test('manual variant ordering is disabled in alphabetical sort modes', context => {
  const setup = mountEditor(context, ['Gala', 'Fuji'], { types_sort: 'asc' });
  assert.ok(setup.rows().every(row => row.querySelector('[data-action="up"]').disabled && row.querySelector('[data-action="down"]').disabled));
  const sort = setup.editor.shadowRoot.querySelector('#types_sort');
  sort.dispatchEvent(new setup.window.CustomEvent('selected', { detail: { value: 'none' } }));
  assert.equal(setup.rows()[0].querySelector('[data-action="up"]').disabled, true);
  assert.equal(setup.rows()[0].querySelector('[data-action="down"]').disabled, false);
  assert.equal(setup.rows()[1].querySelector('[data-action="down"]').disabled, true);
  setup.rows()[1].querySelector('[data-action="up"]').click();
  assert.deepEqual(setup.changes.at(-1).types, ['Fuji', 'Gala']);
});

test('deleting the last variant removes the types option but never a to-do item', context => {
  const setup = mountEditor(context, ['Gala'], { subtitle: 'Default' });
  setup.rows()[0].querySelector('[data-action="remove"]').click();
  assert.equal('types' in setup.changes.at(-1), false);
  assert.equal(setup.changes.at(-1).subtitle, 'Default');
  assert.equal(setup.control.shadowRoot.activeElement, setup.control.shadowRoot.querySelector('.add-variant'));
  assert.equal(setup.setup.services.length, 0);
});

test('configured variant icons render and provide independent image fallbacks', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const card = mount(environment, setup.hass, { types: [
    { name: 'Whole', image: '/local/whole.png', icon: 'mdi:bottle-soda' },
    { name: 'Skim', image: '/local/skim.png', icon: 'mdi:cup' },
    { name: 'Oat', icon: 'mdi:barley' },
  ] });
  await settle();
  const rows = card.querySelectorAll('.type-row');
  assert.equal(rows[2].querySelector('.type-thumb ha-icon').getAttribute('icon'), 'mdi:barley');
  rows[1].querySelector('img').dispatchEvent(new environment.window.Event('error'));
  assert.equal(rows[1].querySelector('.type-thumb').classList.contains('image-error'), true);
  assert.equal(rows[1].querySelector('.type-image-fallback').getAttribute('icon'), 'mdi:cup');
  assert.equal(rows[0].querySelector('.type-thumb').classList.contains('image-error'), false);
});

test('50 mounted cards use one subscription without initial list fetches', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  for (let index = 0; index < 50; index++) mount(environment, setup.hass, { title: `Item ${index}` });
  await settle();
  assert.equal(setup.subscriptions.length, 1);
  assert.equal(setup.fetches.length, 0);
  assert.equal(environment.document.querySelectorAll('.card-container').length, 50);
  assert.deepEqual(environment.errors, []);
});

test('changing lists ignores a late fetch from the previous entity', async context => {
  const environment = createEnvironment(context);
  let resolveFetch;
  const setup = createHass([], { fetch: () => new Promise(resolve => { resolveFetch = resolve; }) });
  const card = mount(environment, setup.hass);
  await settle();
  const refresh = card._store.refresh();
  card.setConfig({ title: 'Milk', todo_list: 'todo.other' });
  await settle();
  resolveFetch({ items: [item('Milk', 'from-old-list')] });
  await refresh;
  assert.equal(card._store.entityId, 'todo.other');
  assert.equal(card.querySelector('.card-container').getAttribute('aria-pressed'), 'false');
  assert.equal(card._items.length, 0);
});

test('disconnection is visible and reconnecting restores interactive state', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  const card = mount(environment, setup.hass);
  await settle();
  card.hass = { ...setup.hass, connected: false };
  assert.match(card.querySelector('.list-status').textContent, /Disconnected/);
  assert.equal(card.querySelector('.card-container').getAttribute('aria-disabled'), 'true');
  card.hass = { ...setup.hass };
  await settle();
  assert.equal(card.querySelector('.list-status').textContent, '');
  assert.equal(card.querySelector('.card-container').getAttribute('aria-disabled'), 'false');
  assert.equal(setup.subscriptions.length, 2);
});

test('unrelated pushes and duplicate tiles do not unlock a pending add', async context => {
  const environment = createEnvironment(context);
  let finishService;
  const setup = createHass([], { service: () => new Promise(resolve => { finishService = resolve; }) });
  const first = mount(environment, setup.hass);
  const second = mount(environment, setup.hass);
  await settle();
  first.querySelector('.card-container').click();
  await settle();
  setup.push([item('Bread')]);
  first.querySelector('.card-container').click();
  second.querySelector('.card-container').click();
  await settle();
  assert.equal(setup.services.length, 1);
  assert.equal(first.querySelector('.card-container').getAttribute('aria-busy'), 'true');
  assert.equal(second.querySelector('.card-container').getAttribute('aria-busy'), 'true');
  setup.push([item('Bread'), item('Milk')]);
  finishService();
  await settle();
  for (const card of [first, second]) {
    assert.equal(card.querySelector('.card-container').getAttribute('aria-busy'), 'false');
    assert.equal(card.querySelector('.card-container').getAttribute('aria-pressed'), 'true');
  }
});

test('failed writes show a text-only error and refresh never repeats the write', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([], { service: () => { throw new Error('Denied <img src=x>'); } });
  const card = mount(environment, setup.hass);
  await settle();
  card.querySelector('.card-container').click();
  await settle();
  assert.match(card.querySelector('.list-status').textContent, /Denied <img src=x>/);
  assert.equal(card.querySelector('.list-status img'), null);
  assert.equal(card.querySelector('ha-alert').getAttribute('alert-type'), 'error');
  card.querySelector('.refresh-list').click();
  await settle();
  assert.equal(setup.services.length, 1);
  assert.equal(card.querySelector('.list-status').textContent, '');
  assert.equal(card.querySelector('.card-container').getAttribute('aria-busy'), 'false');
});

test('offline clicks cannot submit writes', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const card = mount(environment, setup.hass);
  await settle();
  card.hass = { ...setup.hass, connected: false };
  card.querySelector('.card-container').click();
  await settle();
  assert.equal(setup.services.length, 0);
});

test('hold timers are cancelled on rerender, reconfiguration, and disconnect', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  const card = mount(environment, setup.hass);
  await settle();
  const start = () => card.querySelector('.card-container').dispatchEvent(
    new environment.window.PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true }));
  const holds = () => [...environment.timers.values()].filter(timer => timer.delay === 500);
  start();
  assert.equal(holds().length, 1);
  setup.push([item('Milk (2)')]);
  assert.equal(holds().length, 0);
  start();
  card.setConfig({ title: 'Bread', todo_list: 'todo.shopping' });
  assert.equal(holds().length, 0);
  start();
  card.remove();
  assert.equal(holds().length, 0);
  assert.equal(setup.services.length, 0);
});

test('right clicks, chevron holds, and scrolling never start removal', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Apple')]);
  const card = mount(environment, setup.hass, { title: 'Apple', types: ['Pink Lady'] });
  await settle();
  const header = card.querySelector('.types-header');
  const pointer = (type, options = {}) => new environment.window.PointerEvent(type, {
    bubbles: true, button: 0, isPrimary: true, clientX: 0, clientY: 0, ...options,
  });
  header.dispatchEvent(pointer('pointerdown', { button: 2 }));
  card.querySelector('.types-chevron').dispatchEvent(pointer('pointerdown'));
  assert.equal(environment.timers.size, 0);
  header.dispatchEvent(pointer('pointerdown'));
  header.dispatchEvent(pointer('pointermove', { clientY: 20 }));
  assert.equal(environment.timers.size, 0);
  assert.equal(setup.services.length, 0);
});

for (const layout of ['horizontal', 'vertical']) {
  test(`variant header adjusts plain Milk quantity independently in ${layout} layout`, async context => {
    const environment = createEnvironment(context);
    const lactoseFree = item('Milk - Lactose-free', 'lactose-free');
    const setup = createHass([item('Milk', 'plain-milk'), lactoseFree], {
      service(domain, service, data) {
        assert.equal(domain, 'todo');
        assert.equal(service, 'update_item');
        assert.equal(data.item, 'plain-milk');
        setup.push([item(data.rename, 'plain-milk'), lactoseFree]);
      },
    });
    const card = mount(environment, setup.hass, { layout, enable_quantity: true, types: ['Lactose-free'] });
    await settle();
    const increment = card.querySelector('.types-header .quantity-btn[data-action="increment"]');
    assert.ok(increment, 'The main Milk item needs its own quantity control.');
    assert.ok(card.querySelector('.header-quantity .quantity-btn-placeholder'));
    increment.click();
    await settle();
    assert.equal(setup.services.length, 1);
    assert.equal(setup.services[0].data.rename, 'Milk (2)');
    assert.deepEqual(setup.state.items, [item('Milk (2)', 'plain-milk'), lactoseFree]);
    assert.equal(card.querySelector('.types-header .quantity').textContent, '2');
    assert.equal(card.querySelector('.header-quantity .quantity-btn-placeholder'), null);
    assert.equal(card.querySelector('.type-row .quantity').textContent, '1');
    assert.equal(card._expanded, false);
    card.querySelector('.types-header .quantity-btn[data-action="decrement"]').dispatchEvent(
      new environment.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    await settle();
    assert.equal(setup.services.length, 2);
    assert.equal(setup.services[1].data.rename, 'Milk');
    assert.equal(card.querySelector('.types-header .quantity').textContent, '1');
    assert.equal(card.querySelector('.types-header .quantity-btn[data-action="decrement"]'), null);
    assert.deepEqual(environment.errors, []);
  });
}

test('compact variant cards expose the main item separately without changing variant indexes', async context => {
  const environment = createEnvironment(context);
  const lactoseFree = item('Milk - Lactose-free (3)', 'lactose-free');
  const setup = createHass([item('Milk (2)', 'plain-milk'), lactoseFree], {
    service(domain, service, data) {
      assert.equal(domain, 'todo');
      assert.equal(service, 'update_item');
      assert.equal(data.item, 'plain-milk');
      setup.push([item(data.rename, 'plain-milk'), lactoseFree]);
    },
  });
  const card = mount(environment, setup.hass, { enable_quantity: true, types: ['Lactose-free'] });
  await settle();
  const mainRow = card.querySelector('.base-item-row');
  assert.ok(mainRow, 'Narrow cards need a main-item row when header controls are hidden.');
  assert.equal(mainRow.querySelector('.type-name').textContent, 'Milk');
  assert.equal(card.querySelectorAll('.type-row').length, 1);
  assert.equal(card.querySelector('.type-row').dataset.typeIndex, '0');
  assert.equal(card.querySelector('.header-quantity-badge').textContent, '2');
  card.querySelector('.types-chevron').click();
  mainRow.querySelector('[data-action="increment"]').click();
  await settle();
  assert.deepEqual(setup.state.items, [item('Milk (3)', 'plain-milk'), lactoseFree]);
  assert.equal(card.querySelector('.header-quantity-badge').textContent, '3');
  assert.equal(card.querySelector('.base-item-row .quantity').textContent, '3');
  assert.equal(card.querySelector('.type-row .quantity').textContent, '3');
  assert.equal(card._expanded, true);
  assert.equal(setup.services.length, 1);
  assert.deepEqual(environment.errors, []);
});

test('compact variant cards do not duplicate a configured default variant', async context => {
  const environment = createEnvironment(context);
  const card = mount(environment, createHass([item('Milk - Lactose-free (2)')]).hass, {
    subtitle: 'Lactose-free', enable_quantity: true, types: ['Lactose-free', 'Whole'],
  });
  await settle();
  assert.equal(card.querySelector('.base-item-row'), null);
  assert.equal(card.querySelectorAll('.type-row').length, 2);
  const badge = card.querySelector('.header-quantity-badge');
  assert.ok(badge);
  assert.equal(badge.textContent, '2');
  assert.match(badge.getAttribute('aria-label'), /Milk - Lactose-free.*2/);
});

test('compact main-item rows add, adjust, and hold-remove only their own item', async context => {
  const environment = createEnvironment(context);
  const lactoseFree = item('Dairy - Milk - Lactose-free (3)', 'lactose-free');
  const setup = createHass([lactoseFree], {
    service(domain, service, data) {
      assert.equal(domain, 'todo');
      if (service === 'add_item') setup.push([lactoseFree, item(data.item, 'whole')]);
      else {
        assert.equal(data.item, 'whole');
        setup.push(service === 'remove_item' ? [lactoseFree] : [lactoseFree, item(data.rename, 'whole')]);
      }
    },
  });
  const card = mount(environment, setup.hass, {
    subtitle: 'Whole', list_prefix: 'Dairy', enable_quantity: true,
    quantity_step: 2, quantity_max: 3, remove_zero: false, types: ['Lactose-free'],
  });
  await settle();
  card.querySelector('.types-chevron').click();
  assert.equal(card.querySelector('.base-item-row .type-name').textContent, 'Milk - Whole');
  card.querySelector('.base-item-row').click();
  await settle();
  assert.equal(setup.services[0].data.item, 'Dairy - Milk - Whole (1)');
  card.querySelector('.base-item-row [data-action="increment"]').dispatchEvent(
    new environment.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
  );
  await settle();
  assert.equal(setup.services[1].data.rename, 'Dairy - Milk - Whole (3)');
  assert.equal(card.querySelector('.header-quantity-badge').textContent, '3');
  card.querySelector('.base-item-row').dispatchEvent(new environment.window.PointerEvent('pointerdown', {
    bubbles: true, button: 0, isPrimary: true,
  }));
  const hold = [...environment.timers.values()].find(timer => timer.delay === 500);
  assert.ok(hold);
  hold.callback();
  await settle();
  assert.equal(setup.services[2].service, 'remove_item');
  assert.deepEqual(setup.state.items, [lactoseFree]);
  assert.equal(card.querySelector('.header-quantity-badge'), null);
  assert.equal(card.querySelector('.base-item-row').getAttribute('aria-pressed'), 'false');
  assert.equal(card._expanded, true);
  assert.deepEqual(environment.errors, []);
});

test('variant cards without quantities do not add compact quantity UI', async context => {
  const environment = createEnvironment(context);
  const card = mount(environment, createHass([item('Milk')]).hass, {
    enable_quantity: false, types: ['Lactose-free'],
  });
  await settle();
  assert.equal(card.querySelector('.base-item-row'), null);
  assert.equal(card.querySelector('.header-quantity-badge'), null);
  assert.equal(card.querySelector('.header-quantity'), null);
  assert.equal(card.querySelectorAll('.type-row').length, 1);
});

test('a catalog Milk card adds and increments the plain item without changing its variant', async context => {
  const environment = createEnvironment(context);
  const lactoseFree = item('Milk - Lactose-free (3)', 'lactose-free');
  const setup = createHass([lactoseFree], {
    service(domain, service, data) {
      assert.equal(domain, 'todo');
      if (service === 'add_item') setup.push([lactoseFree, item(data.item, 'plain-milk')]);
      else {
        assert.equal(service, 'update_item');
        assert.equal(data.item, 'plain-milk');
        setup.push([lactoseFree, item(data.rename, 'plain-milk')]);
      }
    },
  });
  catalogSource(setup, { Dairy: [{ title: 'Milk' }, { title: 'Milk', subtitle: 'Lactose-free' }] });
  const catalog = mountCatalog(environment, setup.hass, { item_options: { layout: 'horizontal' } });
  await settle();
  const milk = catalog.shadowRoot.querySelector('shopping-list-card');
  assert.equal(milk._config.subtitle, undefined);
  assert.equal(milk.querySelector('.header-quantity'), null);
  milk.querySelector('.types-header').click();
  await settle();
  assert.equal(setup.services[0].service, 'add_item');
  assert.equal(setup.services[0].data.item, 'Milk');
  assert.equal(milk.querySelector('.header-quantity .quantity').textContent, '1');
  milk.querySelector('.header-quantity [data-action="increment"]').click();
  await settle();
  assert.equal(setup.services.length, 2);
  assert.equal(setup.services[1].data.rename, 'Milk (2)');
  assert.deepEqual(setup.state.items, [lactoseFree, item('Milk (2)', 'plain-milk')]);
  assert.equal(milk.querySelector('.type-row .quantity').textContent, '3');
  assert.equal(milk._expanded, false);
  assert.deepEqual(environment.errors, []);
});

test('variant header quantities honor the default subtitle, prefix, step, maximum, and kept zero', async context => {
  const environment = createEnvironment(context);
  const plain = item('Dairy - Milk (7)', 'plain');
  const setup = createHass([plain, item('Dairy - Milk - Lactose-free (1)', 'lactose-free')], {
    service(domain, service, data) {
      assert.equal(domain, 'todo');
      assert.equal(service, 'update_item');
      assert.equal(data.item, 'lactose-free');
      setup.push([plain, item(data.rename, 'lactose-free')]);
    },
  });
  const card = mount(environment, setup.hass, {
    subtitle: 'Lactose-free', list_prefix: 'Dairy', types: ['Lactose-free'],
    enable_quantity: true, quantity_step: 2, quantity_max: 3, remove_zero: false,
  });
  await settle();
  card.querySelector('.header-quantity [data-action="increment"]').click();
  await settle();
  assert.equal(card.querySelector('.header-quantity .quantity').textContent, '3');
  assert.equal(card.querySelector('.type-row .quantity').textContent, '3');
  card.querySelector('.header-quantity [data-action="increment"]').click();
  await settle();
  assert.equal(setup.services.length, 1);
  for (const quantity of [1, 0]) {
    card.querySelector('.header-quantity [data-action="decrement"]').click();
    await settle();
    assert.equal(setup.services.at(-1).data.rename, `Dairy - Milk - Lactose-free (${quantity})`);
  }
  assert.equal(card.querySelector('.header-quantity'), null);
  assert.equal(card.querySelector('.types-header').getAttribute('aria-pressed'), 'false');
  card.querySelector('.types-header').click();
  await settle();
  assert.equal(card.querySelector('.header-quantity .quantity').textContent, '1');
  assert.equal(setup.services.length, 4);
  assert.deepEqual(setup.state.items[0], plain);
  assert.deepEqual(environment.errors, []);
});

test('variant header quantities keep pending protection and preserve values after a failed update', async context => {
  const environment = createEnvironment(context);
  let finishService;
  const initial = [item('Milk', 'plain-milk'), item('Milk - Lactose-free', 'lactose-free')];
  const setup = createHass(initial, {
    async service() {
      await new Promise(resolve => { finishService = resolve; });
      throw new Error('Quantity update rejected');
    },
  });
  const card = mount(environment, setup.hass, { enable_quantity: true, types: ['Lactose-free'] });
  await settle();
  card.querySelector('.types-chevron').click();
  card.querySelector('.header-quantity [data-action="increment"]').click();
  await settle();
  try {
    assert.equal(card.querySelector('.types-header').getAttribute('aria-disabled'), 'true');
    card.querySelector('.header-quantity [data-action="increment"]').click();
    assert.equal(setup.services.length, 1);
    card.querySelector('.types-chevron').click();
    assert.equal(card._expanded, false);
  } finally {
    finishService();
    await settle();
  }
  assert.deepEqual(setup.state.items, initial);
  assert.equal(card.querySelector('.header-quantity .quantity').textContent, '1');
  assert.match(card.querySelector('.list-status').textContent, /Quantity update rejected/);
  assert.equal(card.querySelector('.types-chevron').getAttribute('aria-disabled'), 'false');
  assert.equal(card._expanded, false);
  assert.equal(setup.services.length, 1);
});

test('variant chevrons remain enabled during pending writes and disconnection', async context => {
  const environment = createEnvironment(context);
  let finishService;
  const setup = createHass([], {
    service: () => new Promise(resolve => { finishService = resolve; }),
  });
  const card = mount(environment, setup.hass, { types: ['Lactose-free'] });
  await settle();
  card.querySelector('.types-chevron').click();
  card.querySelector('.type-row').click();
  await settle();
  try {
    const chevron = card.querySelector('.types-chevron');
    assert.equal(card.querySelector('.types-header').getAttribute('aria-disabled'), 'true');
    assert.equal(chevron.getAttribute('aria-disabled'), 'false');
    chevron.click();
    assert.equal(card._expanded, false);
    setup.push([item('Bread')]);
    assert.equal(card._expanded, false);
    assert.equal(card.querySelector('.types-list').inert, true);
  } finally {
    setup.push([item('Bread'), item('Milk - Lactose-free')]);
    finishService();
    await settle();
  }
  assert.equal(card._expanded, false);
  card.hass = { ...setup.hass, connected: false };
  const chevron = card.querySelector('.types-chevron');
  assert.equal(card.querySelector('.types-header').getAttribute('aria-disabled'), 'true');
  assert.equal(chevron.getAttribute('aria-disabled'), 'false');
  chevron.dispatchEvent(new environment.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  assert.equal(card._expanded, true);
  chevron.click();
  assert.equal(card._expanded, false);
  assert.equal(setup.services.length, 1);
  assert.deepEqual(environment.errors, []);
});

test('a post-hold click guard never swallows the variant collapse control', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  const card = mount(environment, setup.hass, {
    types: ['Lactose-free'], hold_action: { action: 'more-info' },
  });
  await settle();
  card.querySelector('.types-chevron').click();
  const header = card.querySelector('.types-header');
  const events = [];
  card.addEventListener('hass-more-info', event => events.push(event));
  header.dispatchEvent(new environment.window.PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true }));
  const hold = [...environment.timers.values()].find(timer => timer.delay === 500);
  assert.ok(hold);
  hold.callback();
  header.dispatchEvent(new environment.window.PointerEvent('pointercancel', { bubbles: true }));
  assert.equal(events.length, 1);
  card.querySelector('.types-chevron').click();
  assert.equal(card._expanded, false);
  assert.equal(card.querySelector('.types-list').inert, true);
  header.click();
  await settle();
  assert.equal(setup.services.length, 0);
});

test('collapsed variant rows are removed from keyboard interaction', async context => {
  const environment = createEnvironment(context);
  const card = mount(environment, createHass().hass, { types: ['Whole'] });
  await settle();
  const list = card.querySelector('.types-list');
  assert.equal(list.inert, true);
  card.querySelector('.types-chevron').click();
  assert.equal(list.inert, false);
  assert.equal(list.getAttribute('aria-hidden'), 'false');
});

test('a native catalog reads category attributes and shares the existing to-do subscription', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  setup.hass.states['sensor.catalog'] = {
    state: '1',
    attributes: {
      friendly_name: 'Shopping catalog',
      Fruits: [{ title: 'Apple', types: 'Pink Lady, Gala' }, { title: 'Pear' }],
      Dairy: [{ title: 'Milk', image: '/local/milk.png' }],
    },
  };
  const catalog = environment.document.createElement('shopping-list-catalog');
  assert.equal(typeof catalog.setConfig, 'function');
  catalog.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  catalog.hass = setup.hass;
  environment.document.body.append(catalog);
  await settle();
  const cards = catalog.shadowRoot.querySelectorAll('shopping-list-card');
  assert.equal(cards.length, 3);
  assert.deepEqual([...catalog.shadowRoot.querySelectorAll('.catalog-category-title')].map(heading => heading.textContent), ['Fruits', 'Dairy']);
  assert.equal(cards[0]._config.types, 'Pink Lady, Gala');
  assert.equal(cards[2]._config.todo_list, 'todo.shopping');
  assert.equal(cards[2]._config.image, '/local/milk.png');
  assert.equal(setup.subscriptions.length, 1);
  assert.equal(setup.fetches.length, 0);
  assert.equal(setup.services.length, 0);
  assert.deepEqual(environment.errors, []);
});

test('catalog groups repeated title and subtitle rows into a variant dropdown', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Chicken - Legs')]);
  const entries = [
    { title: 'Apple' },
    { title: 'Apple', subtitle: 'Pink lady' },
    { title: 'Chicken', subtitle: 'Breast' },
    { title: 'Chicken', subtitle: 'Legs' },
  ];
  catalogSource(setup, { Products: entries });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const cards = [...catalog.shadowRoot.querySelectorAll('shopping-list-card')];
  assert.equal(cards.length, 2);
  assert.equal(cards[0]._config.title, 'Apple');
  assert.equal(cards[0]._config.subtitle, undefined);
  assert.deepEqual(Array.from(cards[0]._getTypes(), type => type.name), ['Pink lady']);
  const chicken = cards[1];
  assert.equal(chicken._config.subtitle, 'Breast');
  assert.deepEqual(Array.from(chicken._getTypes(), type => type.name), ['Breast', 'Legs']);
  assert.ok(chicken.querySelector('.types-chevron'));
  chicken.querySelector('.types-chevron').click();
  assert.equal(chicken.querySelector('.types-list').inert, false);
  assert.equal(chicken.querySelectorAll('.type-row')[1].getAttribute('aria-pressed'), 'true');
  assert.deepEqual(setup.hass.states['sensor.catalog'].attributes.Products, entries);
  assert.equal(setup.services.length, 0);
});

test('repeated products without subtitles retain their original order', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }, { title: 'Pear' }, { title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  assert.deepEqual([...catalog.shadowRoot.querySelectorAll('shopping-list-card')].map(card => card._config.title), ['Milk', 'Pear', 'Milk']);
});

test('grouping keeps the bare header and variant images even when the bare row is last', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [
    { title: 'Apple', subtitle: 'Pink lady', image: '/local/pink.png' },
    { title: 'Pear' },
    { title: 'Apple', subtitle: 'Gala', image: '/local/gala.png' },
    { title: 'Apple', image: '/local/apple.png' },
  ] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const cards = [...catalog.shadowRoot.querySelectorAll('shopping-list-card')];
  assert.deepEqual(cards.map(card => card._config.title), ['Apple', 'Pear']);
  assert.equal(cards[0]._config.subtitle, undefined);
  assert.equal(cards[0]._config.image, '/local/apple.png');
  assert.deepEqual(JSON.parse(JSON.stringify(cards[0]._config.types)), [
    { name: 'Pink lady', image: '/local/pink.png' }, { name: 'Gala', image: '/local/gala.png' },
  ]);
});

test('grouping respects categories, prefixes, explicit types, product IDs, and quantity overrides', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, {
    Dairy: [
      { title: 'Milk', subtitle: 'Whole', list_prefix: 'Dairy' },
      { title: 'Milk', subtitle: 'Skim', list_prefix: 'Dairy' },
      { title: 'Milk', subtitle: 'Oat', list_prefix: 'Plant' },
      { title: 'Milk', subtitle: 'Soy', list_prefix: 'Plant' },
      { title: 'Milk', types: 'Almond, Cashew' },
      { title: 'Milk', subtitle: 'Heavy', quantity_max: 4 },
      { title: 'Milk', subtitle: 'Light', quantity_max: 9 },
      { title: 'Milk', subtitle: 'A', id: 'first' },
      { title: 'Milk', subtitle: 'B', id: 'second' },
      { title: 'Milk', subtitle: 'Uncombined', types: [] },
    ],
    Frozen: [{ title: 'Milk', subtitle: 'Whole' }, { title: 'Milk', subtitle: 'Skim' }],
  });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const sections = catalog.shadowRoot.querySelectorAll('.catalog-section');
  const cards = [...sections[0].querySelectorAll('shopping-list-card')];
  assert.equal(cards.length, 8);
  assert.equal(cards[0]._config.list_prefix, 'Dairy');
  assert.deepEqual(Array.from(cards[0]._getTypes(), type => type.name), ['Whole', 'Skim']);
  assert.equal(cards[1]._config.list_prefix, 'Plant');
  assert.equal(cards[2]._config.types, 'Almond, Cashew');
  assert.equal(cards[3]._config.quantity_max, 4);
  assert.equal(cards[4]._config.quantity_max, 9);
  assert.equal(cards[5]._config.subtitle, 'A');
  assert.equal(cards[6]._config.subtitle, 'B');
  assert.equal(cards[7]._getTypes().length, 0);
  assert.equal(sections[1].querySelectorAll('shopping-list-card').length, 1);
});

test('inferred variant actions preserve stored names and do not remove an unconfigured bare item', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Chicken - Legs', 'legs'), item('Chicken', 'unrelated')], {
    service(domain, service, data) {
      let next = setup.state.items.map(entry => ({ ...entry }));
      if (service === 'add_item') next.push(item(data.item, 'breast'));
      else if (service === 'update_item') next.find(entry => entry.uid === data.item).summary = data.rename;
      else next = next.filter(entry => entry.uid !== data.item);
      setup.push(next);
    },
  });
  catalogSource(setup, { Meat: [
    { title: 'Chicken', subtitle: 'Breast' }, { title: 'Chicken', subtitle: 'Legs' },
  ] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const chicken = catalog.shadowRoot.querySelector('shopping-list-card');
  chicken.querySelector('.types-header').click();
  await settle();
  assert.equal(setup.services[0].data.item, 'Chicken - Breast');
  chicken.querySelectorAll('.type-row')[1].querySelector('[data-action="increment"]').click();
  await settle();
  assert.equal(setup.services[1].data.item, 'legs');
  assert.equal(setup.services[1].data.rename, 'Chicken - Legs (2)');
  await chicken._removeAllTypes();
  assert.deepEqual(setup.state.items, [item('Chicken', 'unrelated')]);
  assert.equal(setup.services.filter(call => call.service === 'remove_item').length, 2);
});

function mountCatalog(environment, hass, config = {}) {
  const card = environment.document.createElement('shopping-list-card');
  card.setConfig({ type: 'custom:shopping-list-card', mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', ...config });
  card.hass = hass;
  environment.document.body.append(card);
  return card.querySelector('shopping-list-catalog');
}

function catalogSource(setup, categories, extraAttributes = {}) {
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: { ...extraAttributes, ...categories } };
}

function visibleProducts(catalog) {
  return [...catalog.shadowRoot.querySelectorAll('shopping-list-card')].filter(card => !card.hidden);
}

test('product_order sorts products by name within each category or keeps the catalog order', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, {
    Fruits: [{ title: 'pear' }, { title: 'Apple', subtitle: 'Pink Lady' }, { title: 'banana' }, { title: 'Apple' }],
    Bakery: [{ title: 'Rolls' }, { title: 'Bagels' }],
  });
  const catalog = mountCatalog(environment, setup.hass, { product_order: 'name', show_category_tabs: false });
  await settle();
  const names = () => visibleProducts(catalog).map(card => card._config.title + (card._config.types ? ` [${card._config.types.map(type => type.name ?? type).join(', ')}]` : ''));
  assert.deepEqual(names(), ['Apple [Pink Lady]', 'banana', 'pear', 'Bagels', 'Rolls']);

  catalog.closest('shopping-list-card').setConfig({ type: 'custom:shopping-list-card', mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', show_category_tabs: false });
  await settle();
  assert.deepEqual(names(), ['pear', 'Apple [Pink Lady]', 'banana', 'Rolls', 'Bagels']);
  assert.throws(() => catalog.closest('shopping-list-card').setConfig({
    type: 'custom:shopping-list-card', mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', product_order: 'price',
  }), /product_order must be catalog or name/);
});

test('catalog search matches category, subtitle, and variants without rebuilding product tiles', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, {
    Fruits: [{ title: 'Apple', types: 'Pink Lady, Gala' }],
    Drinks: [{ title: 'Coffee', subtitle: 'Caf\u00e9 blend' }, { title: 'Water' }],
  });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const originalApple = catalog.shadowRoot.querySelector('shopping-list-card');
  originalApple.querySelector('.types-chevron').click();
  const search = catalog.shadowRoot.querySelector('input[type="search"]');
  search.focus();
  const query = value => {
    search.value = value;
    search.dispatchEvent(new environment.window.Event('input'));
  };
  query('pink LADY');
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Apple']);
  query('drinks cafe');
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Coffee']);
  assert.equal(originalApple.inert, true);
  query('no matching product');
  assert.equal(visibleProducts(catalog).length, 0);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-empty').hidden, false);
  assert.equal(catalog.shadowRoot.activeElement, search);
  catalog.shadowRoot.querySelector('.catalog-clear-search').click();
  assert.equal(visibleProducts(catalog).length, 3);
  assert.equal(visibleProducts(catalog)[0], originalApple);
  assert.equal(originalApple._expanded, true);
  assert.equal(setup.subscriptions.length, 1);
  assert.equal(setup.services.length, 0);
});

test('category tabs support keyboard selection and preserve search text', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }], Drinks: [{ title: 'Water' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const tabs = catalog.shadowRoot.querySelectorAll('.catalog-tab');
  tabs[0].dispatchEvent(new environment.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(tabs[1].getAttribute('aria-selected'), 'true');
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Apple']);
  tabs[1].dispatchEvent(new environment.window.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  assert.equal(catalog.shadowRoot.activeElement, tabs[2]);
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Water']);
  tabs[2].dispatchEvent(new environment.window.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  assert.equal(visibleProducts(catalog).length, 2);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-content').getAttribute('aria-labelledby'), tabs[0].id);
});

test('On list includes selected variants and respects kept-zero quantities and prefixes', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([
    item('Apple - Gala (3)'), item('Milk (0)'), item('Dairy - Cheese'),
    { summary: 'Pear', uid: 'pear', status: 'completed' }, item('Uncatalogued item'),
  ]);
  catalogSource(setup, { Products: [
    { title: 'Apple', types: ['Gala'] },
    { title: 'Milk', remove_zero: false },
    { title: 'Cheese', list_prefix: 'Dairy' },
    { title: 'Pear' },
  ] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const filter = catalog.shadowRoot.querySelector('.catalog-on-list input');
  filter.checked = true;
  filter.dispatchEvent(new environment.window.Event('change'));
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Apple', 'Cheese']);
  setup.push([item('Milk (2)')]);
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Milk']);
  setup.push([]);
  assert.equal(visibleProducts(catalog).length, 0);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-empty').hidden, false);
  assert.equal(setup.services.length, 0);
});

test('Suggested shows products due from purchase history and explains why', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Apple')]);
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: {
    catalog: { Products: [{ title: 'Apple' }, { title: 'Milk', types: ['Oat'] }, { title: 'Cheese', list_prefix: 'Dairy' }, { title: 'Pear' }, { title: 'Grapes', subtitle: 'Green' }, { title: 'Grapes', subtitle: 'Red' }] },
    suggestions: { Apple: { every: 7, since: 8, quantity: 1 }, 'Milk - Oat': { every: 4, since: 5, quantity: 2 }, 'dairy - cheese': { every: 1, since: 1, quantity: 1 }, Grapes: { every: 5, since: 9 } },
  } };
  const catalog = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog' });
  await settle();
  const label = catalog.shadowRoot.querySelector('.catalog-only-suggested');
  const onList = catalog.shadowRoot.querySelector('.catalog-only-on-list input');
  assert.equal(label.hidden, false);
  const [apple, milk, cheese, pear] = catalog.shadowRoot.querySelectorAll('shopping-list-card');
  assert.equal(apple.title, 'Suggested: you usually buy this weekly, last bought 8 days ago');
  assert.equal(milk.title, 'Suggested: you usually buy this every 4 days, last bought 5 days ago');
  assert.equal(cheese.title, 'Suggested: you usually buy this daily, last bought 1 day ago');
  assert.equal(pear.hasAttribute('title'), false);

  onList.checked = true;
  onList.dispatchEvent(new environment.window.Event('change'));
  const suggested = label.querySelector('input');
  suggested.checked = true;
  suggested.dispatchEvent(new environment.window.Event('change'));
  assert.equal(onList.checked, false);
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Apple', 'Milk', 'Cheese', 'Grapes']);
  onList.checked = true;
  onList.dispatchEvent(new environment.window.Event('change'));
  assert.equal(suggested.checked, false);
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Apple']);

  onList.checked = false;
  onList.dispatchEvent(new environment.window.Event('change'));
  suggested.checked = true;
  suggested.dispatchEvent(new environment.window.Event('change'));
  setup.hass.states['sensor.catalog'] = { ...setup.hass.states['sensor.catalog'], attributes: { ...setup.hass.states['sensor.catalog'].attributes, suggestions: {} } };
  catalog.hass = { ...setup.hass, states: { ...setup.hass.states } };
  assert.equal(visibleProducts(catalog).length, 0);
  assert.match(catalog.shadowRoot.querySelector('.catalog-empty').textContent, /No suggestions right now/);
  assert.equal(setup.services.length, 0);
});

test('Suggested stays hidden without suggestions or when show_suggested is false', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: { catalog: { Products: [{ title: 'Apple' }] }, suggestions: { Apple: { every: 7, since: 8 } } } };
  const plain = createHass();
  catalogSource(plain, { Products: [{ title: 'Apple' }] });
  const off = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', show_suggested: false });
  const none = mountCatalog(environment, plain.hass);
  await settle();
  assert.equal(off.shadowRoot.querySelector('.catalog-only-suggested').hidden, true);
  assert.equal(off.shadowRoot.querySelector('shopping-list-card').hasAttribute('title'), false);
  assert.equal(none.shadowRoot.querySelector('.catalog-only-suggested').hidden, true);
  assert.throws(() => off.setConfig({ ...off._config, show_suggested: 'no' }), /show_suggested/);

  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', catalog_attribute: 'catalog' });
  editor.hass = setup.hass;
  const toggle = editor.shadowRoot.getElementById('show_suggested');
  assert.equal(toggle.checked, true);
  toggle.checked = false;
  toggle.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).show_suggested, false);
  toggle.checked = true;
  toggle.dispatchEvent(new environment.window.Event('change'));
  assert.equal('show_suggested' in changes.at(-1), false);
});

test('catalog refresh adds and removes products while preserving unchanged cards and the source', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const apple = { title: 'Apple', types: ['Gala'] };
  catalogSource(setup, { Fruits: [apple], Drinks: [{ title: 'Water' }] });
  const originalSource = JSON.stringify(setup.hass.states['sensor.catalog']);
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const card = catalog.shadowRoot.querySelector('shopping-list-card');
  card.querySelector('.types-chevron').click();
  catalog.hass = { ...setup.hass, states: { ...setup.hass.states } };
  assert.equal(card, catalog.shadowRoot.querySelector('shopping-list-card'));
  assert.equal(JSON.stringify(setup.hass.states['sensor.catalog']), originalSource);
  catalogSource(setup, { Fruits: [apple, { title: 'Pear' }], Dairy: [{ title: 'Milk' }] });
  catalog.hass = { ...setup.hass };
  await settle();
  assert.deepEqual(visibleProducts(catalog).map(product => product._config.title), ['Apple', 'Pear', 'Milk']);
  assert.equal(visibleProducts(catalog)[0], card);
  assert.equal(card._expanded, true);
  assert.deepEqual([...catalog.shadowRoot.querySelectorAll('.catalog-category-title')].map(title => title.textContent), ['Fruits', 'Dairy']);
  assert.equal(setup.subscriptions.length, 1);
  assert.equal(setup.services.length, 0);
});

test('catalog configuration supports a nested JSON attribute and forces one target list', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const data = { Dairy: [{ title: 'Milk', layout: 'horizontal', todo_list: 'todo.other' }] };
  catalogSource(setup, {}, { products: JSON.stringify(data) });
  const catalog = mountCatalog(environment, setup.hass, {
    catalog_attribute: 'products', item_options: { image_base: '/local/catalog/', quantity_step: 2, todo_list: 'todo.other' },
  });
  await settle();
  const card = catalog.shadowRoot.querySelector('shopping-list-card');
  assert.equal(card._config.todo_list, 'todo.shopping');
  assert.equal(card._config.image_base, '/local/catalog/');
  assert.equal(card._config.layout, 'horizontal');
  assert.equal(card._config.quantity_step, 2);
  assert.equal(setup.subscriptions[0].message.entity_id, 'todo.shopping');
});

test('invalid catalog sources show errors and cannot leave stale product controls active', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const previous = catalog.shadowRoot.querySelector('shopping-list-card');
  setup.hass.states['sensor.catalog'] = { state: 'unavailable', attributes: {} };
  catalog.hass = { ...setup.hass };
  assert.equal(catalog.shadowRoot.querySelectorAll('shopping-list-card').length, 0);
  assert.equal(previous.isConnected, false);
  assert.match(catalog.shadowRoot.querySelector('.catalog-status').textContent, /unavailable/);
  catalogSource(setup, { Products: [{ title: 'Milk' }, { title: '' }] });
  catalog.hass = { ...setup.hass };
  assert.match(catalog.shadowRoot.querySelector('.catalog-status').textContent, /Product 2.*title/);
  assert.equal(catalog.shadowRoot.querySelectorAll('shopping-list-card').length, 0);
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  catalog.hass = { ...setup.hass };
  await settle();
  assert.equal(visibleProducts(catalog).length, 1);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-status').textContent, '');
  assert.equal(setup.services.length, 0);
});

test('catalog can switch list targets without accepting old list snapshots', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')]);
  catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const old = setup.subscriptions[0];
  catalog.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.other' });
  await settle();
  old.callback({ items: [item('Milk (5)')] });
  const card = catalog.shadowRoot.querySelector('shopping-list-card');
  assert.equal(card._config.todo_list, 'todo.other');
  assert.equal(card.querySelector('.card-container').getAttribute('aria-pressed'), 'false');
  assert.equal(old.active, false);
});

test('shopping selections persist through catalog remounts and sync across independent devices', async context => {
  const firstEnvironment = createEnvironment(context);
  const secondEnvironment = createEnvironment(context);
  const backend = [];
  const setups = [];
  const service = async (domain, action, data) => {
    assert.equal(domain, 'todo');
    assert.equal(data.entity_id, 'todo.shopping');
    if (action === 'add_item') backend.push(item(data.item, 'milk'));
    else if (action === 'update_item') backend.find(entry => entry.uid === data.item).summary = data.rename;
    else backend.splice(backend.findIndex(entry => entry.uid === data.item), 1);
    for (const setup of setups) setup.push(backend.map(entry => ({ ...entry })));
  };
  const firstSetup = createHass([], { service });
  const secondSetup = createHass([], { service });
  setups.push(firstSetup, secondSetup);
  for (const setup of setups) catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  const first = mountCatalog(firstEnvironment, firstSetup.hass);
  const second = mountCatalog(secondEnvironment, secondSetup.hass);
  await settle();
  first.shadowRoot.querySelector('shopping-list-card .card-container').click();
  await settle();
  assert.equal(second.shadowRoot.querySelector('shopping-list-card .card-container').getAttribute('aria-pressed'), 'true');
  second.shadowRoot.querySelector('shopping-list-card [data-action="increment"]').click();
  await settle();
  assert.equal(first.shadowRoot.querySelector('shopping-list-card .quantity-badge').textContent, '2');
  assert.equal(backend[0].summary, 'Milk (2)');
  first.remove();
  const remounted = mountCatalog(firstEnvironment, firstSetup.hass);
  await settle();
  assert.equal(remounted.shadowRoot.querySelector('shopping-list-card .quantity-badge').textContent, '2');
  assert.equal(firstSetup.services.length, 1);
  assert.equal(secondSetup.services.length, 1);
});

test('catalog filters remain independent across dashboards sharing the same catalog and list', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Apple' }, { title: 'Milk' }] });
  const first = mountCatalog(environment, setup.hass);
  const second = mountCatalog(environment, setup.hass);
  await settle();
  const search = first.shadowRoot.querySelector('input[type="search"]');
  search.value = 'Milk';
  search.dispatchEvent(new environment.window.Event('input'));
  assert.equal(visibleProducts(first).length, 1);
  assert.equal(visibleProducts(second).length, 2);
  assert.equal(setup.subscriptions.length, 1);
});

test('catalog metadata renders as text', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { '<img src=x>': [{ title: '<b>Milk</b>' }] });
  const catalog = mountCatalog(environment, setup.hass, { title: '<script>test</script>' });
  await settle();
  assert.equal(catalog.shadowRoot.querySelector('.catalog-title').textContent, '<script>test</script>');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-category-title img'), null);
  assert.equal(catalog.shadowRoot.querySelector('script'), null);
  assert.equal(setup.services.length, 0);
});

test('catalog icons and colors cannot inject elements into product tiles', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Apple - Gala')]);
  const injectedIcon = 'mdi:plus"><img data-injected src=x><ha-icon icon="mdi:plus';
  const injectedColor = 'red;"><img data-injected src=x><div style="color:red';
  catalogSource(setup, { Products: [
    { title: 'Milk', off_icon: injectedIcon, off_color: injectedColor },
    { title: 'Apple', types: ['Gala'], on_icon: injectedIcon, on_color: injectedColor },
  ] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  assert.equal(Boolean(catalog.shadowRoot.querySelector('[data-injected]')), false);
});

test('catalog setup detects a selected sensor attribute and clears it for direct categories', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['sensor.wrapped'] = {
    state: '1', attributes: { products: JSON.stringify({ Fruits: [{ title: 'Apple' }], Dairy: [{ title: 'Milk' }] }) },
  };
  catalogSource(setup, { Dairy: [{ title: 'Milk' }] });
  const Catalog = environment.window.customElements.get('shopping-list-catalog');
  assert.equal(Catalog.getStubConfig(setup.hass).catalog_attribute, 'products');
  const editor = Catalog.getConfigElement();
  editor.setConfig({ type: 'custom:shopping-list-card', mode: 'catalog', todo_list: 'todo.shopping', item_options: { quantity_max: 4 } });
  editor.hass = setup.hass;
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(JSON.parse(JSON.stringify(event.detail.config))));
  const picker = editor.shadowRoot.getElementById('catalog_entity');
  picker.dispatchEvent(new environment.window.CustomEvent('value-changed', { detail: { value: 'sensor.wrapped' } }));
  assert.equal(changes.at(-1).catalog_attribute, 'products');
  assert.equal(editor.shadowRoot.getElementById('catalog_attribute').value, 'products');
  assert.match(editor.shadowRoot.querySelector('.catalog-source-status').textContent, /2 categories, 2 products/);
  picker.dispatchEvent(new environment.window.CustomEvent('value-changed', { detail: { value: 'sensor.catalog' } }));
  assert.equal('catalog_attribute' in changes.at(-1), false);
  assert.equal(editor.shadowRoot.getElementById('catalog_attribute').value, '');
  assert.deepEqual(changes.at(-1).item_options, { quantity_max: 4 });
  assert.equal(setup.services.length, 0);
});

test('switching to Catalog prefills a detected wrapped source without changing the to-do list', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['sensor.wrapped'] = { state: '1', attributes: { products: { Fruits: [{ title: 'Apple' }] } } };
  const editor = environment.window.customElements.get('shopping-list-card').getConfigElement();
  editor.setConfig({ type: 'custom:shopping-list-card', title: 'Apple', todo_list: 'todo.other', types: ['Gala'] });
  editor.hass = setup.hass;
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  const catalogMode = editor.shadowRoot.querySelector('.card-mode input[value="catalog"]');
  catalogMode.checked = true;
  catalogMode.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).catalog_entity, 'sensor.wrapped');
  assert.equal(changes.at(-1).catalog_attribute, 'products');
  assert.equal(changes.at(-1).todo_list, 'todo.other');
  assert.deepEqual(Array.from(changes.at(-1).types), ['Gala']);
  const settings = editor.shadowRoot.querySelector('shopping-list-catalog-editor');
  assert.match(settings.shadowRoot.querySelector('.catalog-source-status').textContent, /1 category, 1 product/);
  assert.equal(setup.services.length, 0);
});

test('catalog setup validates source errors and offers detected attributes without rewriting config', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: { products: { Fruits: [{ title: 'Apple' }] } } };
  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', catalog_attribute: 'missing' });
  editor.hass = setup.hass;
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  const status = editor.shadowRoot.querySelector('.catalog-source-status');
  assert.match(status.textContent, /"missing" was not found/);
  const detected = editor.shadowRoot.querySelector('.catalog-use-source');
  assert.equal(detected.hidden, false);
  assert.equal(changes.length, 0);
  detected.click();
  assert.equal(changes[0].catalog_attribute, 'products');
  assert.match(status.textContent, /1 category, 1 product/);
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: { products: { Fruits: [{ title: 'Apple' }, {}] } } };
  editor.hass = { ...setup.hass };
  assert.match(status.textContent, /Product 2 in "Fruits" needs a title/);
  assert.equal(status.getAttribute('alert-type'), 'error');
  assert.equal(changes.length, 1);
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: { products: { Fruits: [] } } };
  editor.hass = setup.hass;
  assert.equal(status.getAttribute('alert-type'), 'warning');
  assert.match(status.textContent, /0 products/);
  assert.equal(setup.services.length, 0);
});

test('catalog setup downloads valid starter JSON without changing configuration or lists', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  const config = { todo_list: 'todo.shopping', item_options: { haptic: true } };
  editor.setConfig(config);
  editor.hass = setup.hass;
  let downloaded;
  let filename;
  let revoked;
  environment.window.URL.createObjectURL = blob => { downloaded = blob; return 'blob:starter'; };
  environment.window.URL.revokeObjectURL = url => { revoked = url; };
  environment.window.HTMLAnchorElement.prototype.click = function () {
    assert.equal(this.isConnected, true);
    filename = this.download;
  };
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  editor.shadowRoot.querySelector('.catalog-starter').click();
  assert.equal(filename, 'shopping_items.json');
  assert.equal(downloaded.type, 'application/json');
  const data = JSON.parse(await downloaded.text());
  assert.deepEqual(Object.keys(data), ['Fruits', 'Dairy and Eggs']);
  catalogSource(setup, data);
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  assert.equal(catalog.shadowRoot.querySelectorAll('shopping-list-card').length, 4);
  assert.equal(changes.length, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(editor._config)), config);
  [...environment.timers.values()].find(timer => timer.delay === 0).callback();
  assert.equal(revoked, 'blob:starter');
  assert.equal(setup.services.length, 0);
});

test('catalog visual editor changes only selected options and preserves advanced defaults', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const Catalog = environment.window.customElements.get('shopping-list-catalog');
  const editor = Catalog.getConfigElement();
  const initial = {
    type: 'custom:shopping-list-card', mode: 'catalog', catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping',
    catalog_attribute: 'products', item_options: { haptic: true, hold_action: { action: 'none' }, on_color: 'teal' },
    grid_options: { columns: 12 },
  };
  editor.setConfig(initial);
  editor.hass = setup.hass;
  const changes = [];
  editor.addEventListener('config-changed', event => {
    changes.push(JSON.parse(JSON.stringify(event.detail.config)));
    editor.setConfig(JSON.parse(JSON.stringify(event.detail.config)));
  });
  const root = editor.shadowRoot;
  assert.deepEqual([...root.getElementById('catalog_entity').includeDomains], ['sensor']);
  assert.deepEqual([...root.getElementById('todo_list').includeDomains], ['todo']);
  const title = root.getElementById('title');
  title.value = 'Household';
  title.dispatchEvent(new environment.window.Event('input'));
  assert.equal(changes.at(-1).title, 'Household');
  assert.deepEqual(changes.at(-1).item_options, initial.item_options);
  assert.deepEqual(changes.at(-1).grid_options, initial.grid_options);
  const layout = root.getElementById('layout');
  layout.dispatchEvent(new environment.window.CustomEvent('selected', { detail: { index: 1 } }));
  assert.equal(changes.at(-1).item_options.layout, 'horizontal');
  const quantity = root.getElementById('enable_quantity');
  quantity.checked = false;
  quantity.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).item_options.enable_quantity, false);
  const columns = root.getElementById('columns');
  columns.value = '3';
  columns.dispatchEvent(new environment.window.Event('input'));
  assert.equal(changes.at(-1).columns, 3);
  const count = changes.length;
  columns.value = '2.5';
  columns.dispatchEvent(new environment.window.Event('input'));
  assert.equal(changes.length, count);
  root.getElementById('catalog_attribute').value = '';
  root.getElementById('catalog_attribute').dispatchEvent(new environment.window.Event('input'));
  assert.equal('catalog_attribute' in changes.at(-1), false);
  assert.equal(setup.services.length, 0);
});

test('one card picker entry exposes both modes without registering the old catalog type', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['sensor.actual_products'] = { state: '1', attributes: { Dairy: [{ title: 'Milk' }] } };
  const Catalog = environment.window.customElements.get('shopping-list-catalog');
  const suggestion = Catalog.getStubConfig(setup.hass);
  assert.equal(suggestion.type, 'custom:shopping-list-card');
  assert.equal(suggestion.mode, 'catalog');
  assert.equal(suggestion.catalog_entity, 'sensor.actual_products');
  assert.equal(suggestion.todo_list, 'todo.shopping');
  assert.equal(Catalog.getStubConfig({ states: {} }).catalog_entity, '');
  const Card = environment.window.customElements.get('shopping-list-card');
  assert.equal(Card.getStubConfig(setup.hass).mode, 'single');
  assert.equal(Card.getStubConfig(setup.hass).todo_list, 'todo.shopping');
  assert.deepEqual(Array.from(environment.window.customCards, card => card.type), ['shopping-list-card']);
  assert.equal(environment.window.customElements.get('shopping-list-catalog-card'), undefined);
});

test('entity picker recommends catalog mode for the selected JSON catalog sensor', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['sensor.other_products'] = { state: '1', attributes: { Dairy: [{ title: 'Milk' }] } };
  setup.hass.states['sensor.selected_products'] = {
    state: '1',
    attributes: {
      friendly_name: 'Shopping products',
      Fruits: [{ title: 'Apple' }, { title: 'Apple', subtitle: 'Pink Lady' }],
    },
  };
  const entry = environment.window.customCards.find(card => card.type === 'shopping-list-card');
  const suggestion = entry.getEntitySuggestion(setup.hass, 'sensor.selected_products');
  assert.ok(suggestion);
  assert.deepEqual(JSON.parse(JSON.stringify(suggestion.config)), {
    type: 'custom:shopping-list-card', mode: 'catalog',
    catalog_entity: 'sensor.selected_products', todo_list: 'todo.shopping',
  });
  const card = environment.document.createElement('shopping-list-card');
  card.setConfig(suggestion.config);
  card.hass = setup.hass;
  environment.document.body.append(card);
  await settle();
  const catalog = card.querySelector('shopping-list-catalog');
  assert.ok(catalog);
  const product = catalog.shadowRoot.querySelector('shopping-list-card');
  assert.equal(product._config.title, 'Apple');
  assert.ok(product.querySelector('.types-chevron'));
  const editor = environment.window.customElements.get('shopping-list-card').getConfigElement();
  editor.setConfig(suggestion.config);
  editor.hass = setup.hass;
  assert.equal(editor.shadowRoot.querySelector('.card-mode input[value="catalog"]').checked, true);
  const settings = editor.shadowRoot.querySelector('shopping-list-catalog-editor');
  assert.equal(settings.shadowRoot.getElementById('catalog_entity').value, 'sensor.selected_products');
  assert.equal(settings.shadowRoot.getElementById('todo_list').value, 'todo.shopping');
  assert.equal(setup.services.length, 0);
  assert.deepEqual(environment.errors, []);
});

test('entity picker detects catalogs in object and JSON-string attributes', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const entry = environment.window.customCards.find(card => card.type === 'shopping-list-card');
  const products = { Fruits: [{ title: 'Apple', types: ['Gala'] }], Dairy: [] };
  for (const value of [products, JSON.stringify(products)]) {
    setup.hass.states['sensor.catalog'] = {
      state: '2',
      attributes: {
        friendly_name: 'Catalog', invalid_json: '{broken',
        diagnostics: [{ temperature: 21 }], products: value,
      },
    };
    const before = JSON.stringify(setup.hass.states);
    const suggestion = entry.getEntitySuggestion(setup.hass, 'sensor.catalog');
    assert.ok(suggestion);
    assert.deepEqual(JSON.parse(JSON.stringify(suggestion.config)), {
      type: 'custom:shopping-list-card', mode: 'catalog',
      catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', catalog_attribute: 'products',
    });
    const card = environment.document.createElement('shopping-list-card');
    card.setConfig(suggestion.config);
    card.hass = setup.hass;
    const catalog = card.querySelector('shopping-list-catalog');
    assert.equal(catalog.shadowRoot.querySelector('shopping-list-card')._config.title, 'Apple');
    assert.equal(JSON.stringify(setup.hass.states), before);
  }
  assert.equal(setup.services.length, 0);
  assert.deepEqual(environment.errors, []);
});

test('entity picker declines unrelated, invalid, unavailable, and empty sensors', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const entry = environment.window.customCards.find(card => card.type === 'shopping-list-card');
  const valid = { Fruits: [{ title: 'Apple' }] };
  const attributes = [
    { unit_of_measurement: 'C' },
    { forecast: [{ temperature: 21 }], options: ['Apple', 'Milk'] },
    { Fruits: [] },
    { Fruits: [{ title: ' ' }] },
    { Fruits: [{ title: 'Apple' }, { subtitle: 'Missing title' }] },
    { Fruits: [{ title: 'Apple', types: 42 }] },
    { products: '{broken' },
    { products: JSON.stringify([{ title: 'Apple' }]) },
    { products: { Fruits: [{ title: 'Apple' }], Invalid: 42 } },
  ];
  for (const value of attributes) {
    setup.hass.states['sensor.other'] = { state: '1', attributes: value };
    assert.equal(entry.getEntitySuggestion(setup.hass, 'sensor.other'), null);
  }
  for (const state of ['unknown', 'unavailable']) {
    setup.hass.states['sensor.catalog'] = { state, attributes: valid };
    assert.equal(entry.getEntitySuggestion(setup.hass, 'sensor.catalog'), null);
  }
  setup.hass.states['binary_sensor.catalog'] = { state: 'on', attributes: valid };
  for (const entityId of ['sensor.missing', 'binary_sensor.catalog', null, undefined, 42]) {
    assert.equal(entry.getEntitySuggestion(setup.hass, entityId), null);
  }
  assert.equal(entry.getEntitySuggestion(undefined, 'sensor.catalog'), null);
  assert.equal(entry.getEntitySuggestion({ states: { 'sensor.catalog': { state: '1', attributes: valid } } }, 'sensor.catalog'), null);
  assert.equal(setup.services.length, 0);
});

test('entity picker preserves the selected to-do list and single-mode default', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  setup.hass.states['todo.second_list'] = { state: '0', attributes: {} };
  const entry = environment.window.customCards.find(card => card.type === 'shopping-list-card');
  const suggestion = entry.getEntitySuggestion(setup.hass, 'todo.second_list');
  assert.deepEqual(JSON.parse(JSON.stringify(suggestion)), {
    config: { type: 'custom:shopping-list-card', title: 'New item', todo_list: 'todo.second_list' },
  });
  const card = environment.document.createElement('shopping-list-card');
  card.setConfig(suggestion.config);
  assert.equal(card.querySelector('shopping-list-catalog'), null);
  assert.equal(environment.window.customElements.get('shopping-list-card').getStubConfig(setup.hass).mode, 'single');
  assert.equal(setup.services.length, 0);
});

test('catalog fixed columns retain the chosen count at every container breakpoint', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }, { title: 'Pear' }] });
  const catalog = mountCatalog(environment, setup.hass, { columns: 4, fixed_columns: true });
  await settle();
  for (const size of ['', 'medium-', 'mobile-', 'narrow-']) {
    assert.equal(catalog.style.getPropertyValue(`--catalog-${size}columns`), '4');
  }
  const product = catalog.shadowRoot.querySelector('shopping-list-card');
  catalog.setConfig({ ...catalog._config, fixed_columns: false });
  assert.equal(catalog.style.getPropertyValue('--catalog-columns'), '4');
  assert.equal(catalog.style.getPropertyValue('--catalog-medium-columns'), '3');
  assert.equal(catalog.style.getPropertyValue('--catalog-mobile-columns'), '2');
  assert.equal(catalog.style.getPropertyValue('--catalog-narrow-columns'), '1');
  assert.equal(catalog.shadowRoot.querySelector('shopping-list-card'), product);
  assert.equal(setup.subscriptions.filter(subscription => subscription.active).length, 1);
  assert.equal(setup.services.length, 0);
});

test('catalog can hide the top item counter without changing category counts', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }, { title: 'Pear' }] });
  const catalog = mountCatalog(environment, setup.hass, { show_item_count: false });
  await settle();
  const counter = catalog.shadowRoot.querySelector('.catalog-counter');
  assert.equal(counter.hidden, true);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-category-count').textContent, '2');
  const search = catalog.shadowRoot.querySelector('input[type="search"]');
  search.value = 'apple';
  search.dispatchEvent(new environment.window.Event('input'));
  assert.equal(counter.hidden, true);
  assert.equal(counter.textContent, '1 / 2');
  catalog.setConfig({
    ...catalog._config, show_title: false, show_list_button: false, show_add_button: false,
  });
  assert.equal(catalog.shadowRoot.querySelector('.catalog-header').hidden, true);
  catalog.setConfig({ ...catalog._config, show_item_count: true });
  assert.equal(counter.hidden, false);
  assert.equal(counter.textContent, '1 / 2');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-header').hidden, false);
  catalog.setConfig({ ...catalog._config, show_item_count: undefined });
  assert.equal(counter.hidden, false);
  assert.equal(setup.services.length, 0);
});

test('catalog layout options reject non-booleans without changing the current view', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const product = catalog.shadowRoot.querySelector('shopping-list-card');
  assert.equal(catalog.style.getPropertyValue('--catalog-mobile-columns'), '2');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-counter').hidden, false);
  for (const option of ['fixed_columns', 'show_item_count']) {
    for (const value of ['true', 'false', 1, 0, null]) {
      assert.throws(() => catalog.setConfig({ ...catalog._config, [option]: value }), new RegExp(`${option} must be true or false`));
    }
  }
  assert.equal(catalog.shadowRoot.querySelector('shopping-list-card'), product);
  assert.equal(catalog.style.getPropertyValue('--catalog-mobile-columns'), '2');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-counter').hidden, false);
  assert.equal(setup.services.length, 0);
});

test('catalog editor saves fixed columns and item count without losing other settings', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }] });
  const editor = environment.window.customElements.get('shopping-list-card').getConfigElement();
  const initial = {
    type: 'custom:shopping-list-card', mode: 'catalog',
    catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', columns: 4,
    categories: ['Fruits'], item_options: { quantity_max: 5 }, show_search: false,
  };
  editor.setConfig(initial);
  editor.hass = setup.hass;
  const changes = [];
  editor.addEventListener('config-changed', event => {
    changes.push(JSON.parse(JSON.stringify(event.detail.config)));
    editor.setConfig(event.detail.config);
  });
  const settings = editor.shadowRoot.querySelector('shopping-list-catalog-editor');
  const root = settings.shadowRoot;
  const fixed = root.getElementById('fixed_columns');
  const counter = root.getElementById('show_item_count');
  const columns = root.getElementById('columns');
  assert.equal(fixed.checked, false);
  assert.equal(counter.checked, true);
  assert.equal(columns.getAttribute('label'), 'Maximum columns');
  fixed.checked = true;
  fixed.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).fixed_columns, true);
  assert.equal(columns.getAttribute('label'), 'Columns');
  counter.checked = false;
  counter.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).show_item_count, false);
  columns.value = '3';
  columns.dispatchEvent(new environment.window.Event('input'));
  assert.equal(changes.at(-1).columns, 3);
  assert.equal(changes.at(-1).fixed_columns, true);
  assert.equal(changes.at(-1).show_item_count, false);
  assert.deepEqual(changes.at(-1).categories, initial.categories);
  assert.deepEqual(changes.at(-1).item_options, initial.item_options);
  assert.equal(changes.at(-1).show_search, false);
  assert.equal(editor.shadowRoot.querySelector('shopping-list-catalog-editor'), settings);
  fixed.checked = false;
  fixed.dispatchEvent(new environment.window.Event('change'));
  counter.checked = true;
  counter.dispatchEvent(new environment.window.Event('change'));
  assert.equal('fixed_columns' in changes.at(-1), false);
  assert.equal('show_item_count' in changes.at(-1), false);
  assert.equal(changes.at(-1).columns, 3);
  assert.equal(columns.getAttribute('label'), 'Maximum columns');
  assert.equal(setup.services.length, 0);
});

test('catalog category restrictions and display options clear inaccessible filters', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, {
    Fruits: [{ title: 'Apple' }],
    Dairy: [{ title: 'Milk' }],
    Grains: [{ title: 'Rice' }],
  });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  catalog.shadowRoot.querySelectorAll('.catalog-tab')[1].click();
  const search = catalog.shadowRoot.querySelector('input[type="search"]');
  search.value = 'apple';
  search.dispatchEvent(new environment.window.Event('input'));
  catalog.setConfig({
    catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping',
    categories: ['Dairy', 'Grains'], show_category_tabs: false, show_search: false, show_title: false,
  });
  await settle();
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Milk', 'Rice']);
  assert.equal(catalog.shadowRoot.querySelectorAll('shopping-list-card').length, 2);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-tabs').hidden, true);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-search').hidden, true);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-title').hidden, true);
  assert.equal(search.value, '');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-content').getAttribute('role'), 'region');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-content').hasAttribute('aria-labelledby'), false);
  assert.equal(setup.services.length, 0);
});

test('catalog can show all categories without tabs and never exposes excluded categories', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }], Dairy: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass, { show_category_tabs: false });
  await settle();
  assert.equal(visibleProducts(catalog).length, 2);
  catalog.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', categories: ['Missing'] });
  assert.equal(visibleProducts(catalog).length, 0);
  assert.equal(catalog.shadowRoot.querySelectorAll('shopping-list-card').length, 0);
  catalogSource(setup, { Fruits: [{ title: 'Apple' }], Missing: [{ title: 'Bread' }] });
  catalog.hass = { ...setup.hass };
  await settle();
  assert.deepEqual(visibleProducts(catalog).map(card => card._config.title), ['Bread']);
  assert.equal(setup.services.length, 0);
});

test('catalog editor saves category restrictions and independent visibility options', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Fruits: [{ title: 'Apple' }], Dairy: [{ title: 'Milk' }] });
  const editor = environment.document.createElement('shopping-list-catalog-editor');
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', item_options: { haptic: true } });
  editor.hass = setup.hass;
  const changes = [];
  editor.addEventListener('config-changed', event => {
    changes.push(JSON.parse(JSON.stringify(event.detail.config)));
    editor.setConfig(event.detail.config);
  });
  const root = editor.shadowRoot;
  const all = root.querySelector('.catalog-all-categories');
  assert.equal(all.checked, true);
  all.checked = false;
  all.dispatchEvent(new environment.window.Event('change'));
  assert.deepEqual(changes.at(-1).categories, ['Fruits', 'Dairy']);
  const fruits = [...root.querySelectorAll('.catalog-category-option input')].find(input => input.value === 'Fruits');
  fruits.checked = false;
  fruits.dispatchEvent(new environment.window.Event('change'));
  assert.deepEqual(changes.at(-1).categories, ['Dairy']);
  for (const option of ['show_category_tabs', 'show_search', 'show_title', 'show_list_button', 'show_add_button', 'show_undo']) {
    const control = root.getElementById(option);
    control.checked = false;
    control.dispatchEvent(new environment.window.Event('change'));
    assert.equal(changes.at(-1)[option], false);
  }
  assert.deepEqual(changes.at(-1).item_options, { haptic: true });
  editor.hass = { ...setup.hass, states: {} };
  assert.equal(root.querySelector('.catalog-category-option input').value, 'Dairy');
  assert.equal(root.querySelector('.catalog-category-option input').checked, true);
  all.checked = true;
  all.dispatchEvent(new environment.window.Event('change'));
  assert.equal('categories' in changes.at(-1), false);
  assert.equal(root.querySelector('.catalog-category-options').hidden, true);
  assert.equal(setup.services.length, 0);
});

test('the list button opens the native full list independently of catalog filters', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk'), item('Not in the catalog')]);
  catalogSource(setup, { Dairy: [{ title: 'Milk' }], Fruits: [{ title: 'Apple' }] });
  const created = [];
  environment.window.loadCardHelpers = async () => ({ createCardElement(config) {
    const card = environment.document.createElement('hui-todo-list-card');
    card.setConfig = () => {};
    created.push({ card, config });
    return card;
  } });
  const catalog = mountCatalog(environment, setup.hass, { categories: ['Fruits'], show_title: false, show_category_tabs: false });
  let moreInfo = 0;
  catalog.addEventListener('hass-more-info', () => { moreInfo++; });
  await settle();
  const button = catalog.shadowRoot.querySelector('.catalog-open-list');
  button.click();
  await settle();
  assert.equal(created.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(created[0].config)), { type: 'todo-list', entity: 'todo.shopping' });
  assert.equal(created[0].card.hass, setup.hass);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-list-panel').hidden, false);
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(created[0].card.isConnected, true);
  assert.equal(moreInfo, 0);
  assert.equal(setup.services.length, 0);
  const updatedHass = { ...setup.hass };
  catalog.hass = updatedHass;
  assert.equal(created[0].card.hass, updatedHass);
  catalog.shadowRoot.querySelector('.catalog-close-list').click();
  assert.equal(catalog.shadowRoot.querySelector('.catalog-list-panel').hidden, true);
  assert.equal(created[0].card.isConnected, false);
  assert.equal(catalog.shadowRoot.activeElement, button);
});

test('late native-list loading is discarded after close, list switch, or disconnect', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  for (const action of ['close', 'switch', 'disconnect']) {
    let resolveHelpers;
    let creations = 0;
    environment.window.loadCardHelpers = () => new Promise(resolve => { resolveHelpers = resolve; });
    catalog.shadowRoot.querySelector('.catalog-open-list').click();
    if (action === 'close') catalog.shadowRoot.querySelector('.catalog-close-list').click();
    else if (action === 'switch') catalog.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.other' });
    else catalog.remove();
    resolveHelpers({ createCardElement() { creations++; return environment.document.createElement('hui-todo-list-card'); } });
    await settle();
    assert.equal(creations, 0);
    assert.equal(catalog.shadowRoot.querySelector('.catalog-list-content').children.length, 0);
  }
});

test('native list loading failures are visible and retry never writes to the list', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  environment.window.loadCardHelpers = async () => { throw new Error('Load failed <b>test</b>'); };
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  catalog.shadowRoot.querySelector('.catalog-open-list').click();
  await settle();
  const container = catalog.shadowRoot.querySelector('.catalog-list-content');
  assert.match(container.textContent, /Load failed <b>test<\/b>/);
  assert.equal(container.querySelectorAll('b').length, 0);
  environment.window.loadCardHelpers = async () => ({ createCardElement: () => {
    const card = environment.document.createElement('hui-todo-list-card');
    card.setConfig = () => {};
    return card;
  } });
  container.querySelector('button').click();
  await settle();
  assert.equal(container.querySelectorAll('hui-todo-list-card').length, 1);
  assert.equal(setup.services.length, 0);
});

test('native list lazy-load rebuilds are handled without recreating the catalog', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  let calls = 0;
  environment.window.loadCardHelpers = async () => ({ createCardElement() {
    const card = environment.document.createElement(++calls === 1 ? 'hui-error-card' : 'hui-todo-list-card');
    card.setConfig = () => {};
    return card;
  } });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  const tile = catalog.shadowRoot.querySelector('shopping-list-card');
  catalog.shadowRoot.querySelector('.catalog-open-list').click();
  await settle();
  catalog.shadowRoot.querySelector('hui-error-card').dispatchEvent(new environment.window.Event('ll-rebuild', { bubbles: true, composed: true }));
  await settle();
  assert.equal(calls, 2);
  assert.equal(catalog.shadowRoot.querySelectorAll('hui-todo-list-card').length, 1);
  assert.equal(catalog.shadowRoot.querySelector('shopping-list-card'), tile);
});

test('native list waits for custom-element upgrade and cancels its loading timer', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  environment.window.loadCardHelpers = async () => ({ createCardElement: () => environment.document.createElement('hui-todo-list-card') });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  catalog.shadowRoot.querySelector('.catalog-open-list').click();
  await settle();
  assert.match(catalog.shadowRoot.querySelector('.catalog-list-content').textContent, /Loading shopping list/);
  assert.ok([...environment.timers.values()].some(timer => timer.delay === 10000));
  catalog.shadowRoot.querySelector('.catalog-close-list').click();
  assert.equal([...environment.timers.values()].some(timer => timer.delay === 10000), false);
  catalog.shadowRoot.querySelector('.catalog-open-list').click();
  await settle();
  environment.window.customElements.define('hui-todo-list-card', class extends environment.window.HTMLElement {
    setConfig(config) { this.config = config; }
  });
  await settle();
  const native = catalog.shadowRoot.querySelector('hui-todo-list-card');
  assert.equal(native.config.entity, 'todo.shopping');
  assert.equal(native.hass, setup.hass);
  assert.equal([...environment.timers.values()].some(timer => timer.delay === 10000), false);
});

test('native list reports a lazy-load timeout instead of leaving a blank section', async context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  environment.window.loadCardHelpers = async () => ({ createCardElement: () => environment.document.createElement('hui-todo-list-card') });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  catalog.shadowRoot.querySelector('.catalog-open-list').click();
  await settle();
  [...environment.timers.values()].find(timer => timer.delay === 10000).callback();
  await settle();
  assert.match(catalog.shadowRoot.querySelector('.catalog-list-content').textContent, /timed out/);
  assert.equal(catalog.shadowRoot.querySelectorAll('.catalog-list-content button').length, 1);
});

function quickAdd(environment, catalog, name) {
  const root = catalog.shadowRoot;
  const form = root.querySelector('.catalog-add-form');
  if (form.hidden) root.querySelector('.catalog-add-toggle').click();
  const input = root.querySelector('.catalog-add-input');
  input.value = name;
  input.dispatchEvent(new environment.window.Event('input'));
  form.dispatchEvent(new environment.window.Event('submit', { bubbles: true, cancelable: true }));
}

test('quick-add writes a missing item to the existing list without changing the catalog', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([], { service(domain, service, data) {
    assert.equal(domain, 'todo');
    assert.equal(service, 'add_item');
    setup.push([item(data.item)]);
  } });
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const source = JSON.stringify(setup.hass.states['sensor.catalog']);
  const first = mountCatalog(environment, setup.hass);
  const second = mountCatalog(environment, setup.hass);
  await settle();
  quickAdd(environment, first, '  Dishwasher tablets  ');
  await settle();
  assert.equal(setup.services.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(setup.services[0].data)), { entity_id: 'todo.shopping', item: 'Dishwasher tablets' });
  assert.equal(second._snapshot.items[0].summary, 'Dishwasher tablets');
  assert.equal(first.shadowRoot.querySelector('.catalog-add-input').value, '');
  assert.match(first.shadowRoot.querySelector('.catalog-add-message').textContent, /Added Dishwasher tablets/);
  assert.equal(first.shadowRoot.querySelector('.catalog-add-form').getAttribute('aria-busy'), 'false');
  assert.equal(JSON.stringify(setup.hass.states['sensor.catalog']), source);
  assert.equal(first.shadowRoot.querySelectorAll('shopping-list-card').length, 1);
  quickAdd(environment, first, ' ');
  await settle();
  assert.equal(setup.services.length, 1);
});

test('quick-add ignores repeated submits and shares its pending guard with product tiles', async context => {
  const environment = createEnvironment(context);
  let finish;
  const setup = createHass([], { service: () => new Promise(resolve => { finish = resolve; }) });
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const first = mountCatalog(environment, setup.hass);
  const second = mountCatalog(environment, setup.hass);
  await settle();
  quickAdd(environment, first, 'Milk');
  await settle();
  setup.push([item('Bread')]);
  quickAdd(environment, first, 'Milk');
  quickAdd(environment, second, 'Milk');
  second.shadowRoot.querySelector('shopping-list-card .card-container').click();
  await settle();
  assert.equal(setup.services.length, 1);
  assert.equal(first.shadowRoot.querySelector('.catalog-add-input').disabled, true);
  assert.equal(second.shadowRoot.querySelector('.catalog-add-submit').disabled, true);
  setup.push([item('Bread'), item('Milk')]);
  finish();
  await settle();
  assert.equal(first.shadowRoot.querySelector('.catalog-add-input').value, '');
  assert.equal(first.shadowRoot.querySelector('.catalog-add-input').disabled, false);
});

test('quick-add preserves drafts and escapes rejected-write errors without replaying writes', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([], { service: () => { throw new Error('Denied <img src=x>'); } });
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  quickAdd(environment, catalog, 'Bread');
  await settle();
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-input').value, 'Bread');
  assert.match(catalog.shadowRoot.querySelector('.catalog-add-message').textContent, /Denied <img src=x>/);
  assert.equal(catalog.shadowRoot.querySelectorAll('.catalog-add-message img').length, 0);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-message').dataset.error, 'true');
  await catalog._store.refresh();
  assert.equal(setup.services.length, 1);
});

test('quick-add rejects offline and read-only requests and does not duplicate existing quantities', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('MILK (3)')]);
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  quickAdd(environment, catalog, 'Milk');
  await settle();
  assert.match(catalog.shadowRoot.querySelector('.catalog-add-message').textContent, /already on the list/);
  catalog.hass = { ...setup.hass, connected: false };
  quickAdd(environment, catalog, 'Bread');
  await settle();
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-submit').disabled, true);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-input').value, 'Bread');
  catalog.hass = { ...setup.hass, states: { ...setup.hass.states, 'todo.shopping': { state: '1', attributes: { supported_features: 0 } } } };
  await settle();
  quickAdd(environment, catalog, 'Bread');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-toggle').disabled, true);
  assert.equal(setup.services.length, 0);
});

test('late quick-add results cannot clear a draft entered for another list', async context => {
  const environment = createEnvironment(context);
  let finish;
  const setup = createHass([], { service: () => new Promise(resolve => { finish = resolve; }) });
  catalogSource(setup, { Products: [{ title: 'Milk' }] });
  const catalog = mountCatalog(environment, setup.hass);
  await settle();
  quickAdd(environment, catalog, 'Bread');
  await settle();
  catalog.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.other' });
  await settle();
  catalog.shadowRoot.querySelector('.catalog-add-toggle').click();
  catalog.shadowRoot.querySelector('.catalog-add-input').value = 'Rice';
  setup.state.items = [item('Bread')];
  finish();
  await settle();
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-input').value, 'Rice');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-add-message').textContent, '');
  assert.equal(setup.services[0].data.entity_id, 'todo.shopping');
  assert.equal(setup.services.length, 1);
});
const MISSING = [
  { key: 'bamba', name: 'Bamba', times: 3, last: '2026-09-28', quantity: 1, variant_of: null },
  { key: 'apple | fuji', name: 'Apple - Fuji', times: 2, last: '2026-10-12', quantity: 1, variant_of: { category: 'Fruits', title: 'Apple', variant: 'Fuji' } },
];

function missingSetup(options = {}, admin = true) {
  const setup = createHass([], options);
  setup.hass.user = { is_admin: admin };
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: {
    catalog: { Fruits: [{ title: 'Apple', types: ['Gala'] }], Snacks: [{ title: 'Chips' }] },
    suggestions: { Chips: { every: 7, since: 9 } },
    missing_products: structuredClone(MISSING),
  } };
  return setup;
}

const missingRows = catalog => [...catalog.shadowRoot.querySelectorAll('.catalog-missing-item')].filter(row => !row.hidden);
const missingRow = (catalog, key) => catalog.shadowRoot.querySelector(`[data-missing="${key}"]`);
const pressButton = element => element.dispatchEvent(new element.ownerDocument.defaultView.MouseEvent('click', { bubbles: true }));

test('missing products show at the bottom of All and can be added to the list', async context => {
  const environment = createEnvironment(context);
  const setup = missingSetup({ service(domain, service, data) {
    assert.equal(`${domain}.${service}`, 'todo.add_item');
    setup.push([item(data.item)]);
  } }, false);
  const catalog = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog' });
  await settle();
  const section = catalog.shadowRoot.querySelector('.catalog-missing');
  assert.equal(section.hidden, false);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-content').nextElementSibling.nextElementSibling, section);
  assert.equal(section.querySelector('.catalog-missing-title').textContent, 'Not in the catalog yet');
  assert.deepEqual(missingRows(catalog).map(row => row.querySelector('.catalog-missing-name').textContent), ['Bamba', 'Apple - Fuji']);
  assert.match(missingRow(catalog, 'bamba').querySelector('.catalog-missing-meta').textContent, /^Bought 3 times, last on /);
  // Only administrators can change the catalog.
  assert.equal(missingRow(catalog, 'bamba').querySelector('.catalog-missing-catalog'), null);
  assert.equal(missingRow(catalog, 'bamba').querySelector('.catalog-missing-dismiss'), null);
  assert.equal(catalog.shadowRoot.querySelector('.catalog-missing-toggle').hidden, true);

  const search = catalog.shadowRoot.querySelector('input[type="search"]');
  search.value = 'fuj';
  search.dispatchEvent(new environment.window.Event('input'));
  assert.deepEqual(missingRows(catalog).map(row => row.dataset.missing), ['apple | fuji']);
  search.value = 'zzz';
  search.dispatchEvent(new environment.window.Event('input'));
  assert.equal(section.hidden, true);
  search.value = '';
  search.dispatchEvent(new environment.window.Event('input'));

  catalog.shadowRoot.querySelectorAll('.catalog-tab')[1].click();
  assert.equal(section.hidden, true);
  catalog.shadowRoot.querySelectorAll('.catalog-tab')[0].click();
  assert.equal(section.hidden, false);
  const onList = catalog.shadowRoot.querySelector('.catalog-only-on-list input');
  onList.checked = true;
  onList.dispatchEvent(new environment.window.Event('change'));
  assert.equal(section.hidden, true);
  onList.checked = false;
  onList.dispatchEvent(new environment.window.Event('change'));

  const add = missingRow(catalog, 'bamba').querySelector('.catalog-missing-add-list');
  assert.equal(add.textContent, 'Add to list');
  pressButton(add);
  await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(setup.services[0].data)), { entity_id: 'todo.shopping', item: 'Bamba' });
  assert.equal(add.textContent, 'On list');
  assert.equal(add.disabled, true);
  assert.equal(setup.fetches.some(message => message.type?.startsWith('shopping_list_catalog/')), false);
});

test('administrators add missing products to a category or as a variant, or dismiss them', async context => {
  const environment = createEnvironment(context);
  let fail = false;
  const setup = missingSetup({ fetch(message) {
    if (fail) throw { message: 'The catalog changed since it was loaded.' };
    return message.type === 'shopping_list_catalog/add_candidate' ? { revision: 'r2' } : null;
  } });
  const catalog = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog' });
  await settle();
  const bamba = missingRow(catalog, 'bamba');
  const open = bamba.querySelector('.catalog-missing-catalog');
  const form = bamba.querySelector('.catalog-missing-form');
  assert.equal(form.hidden, true);
  pressButton(open);
  assert.equal(form.hidden, false);
  assert.equal(open.getAttribute('aria-expanded'), 'true');
  assert.equal(form.querySelector('.catalog-missing-variant'), null);
  assert.deepEqual([...form.querySelectorAll('option')].map(option => option.textContent), ['Choose a category', 'Fruits', 'Snacks']);
  const add = form.querySelector('.catalog-missing-add-catalog');
  assert.equal(add.disabled, true);
  const select = form.querySelector('.catalog-select select');
  assert.equal(select.value, '');
  assert.equal(form.querySelector('.catalog-select ha-icon').getAttribute('icon'), 'mdi:chevron-down');
  pressButton(form.querySelector('.catalog-missing-cancel'));
  assert.equal(form.hidden, true);
  assert.equal(setup.fetches.some(message => message.type?.startsWith('shopping_list_catalog/')), false);
  pressButton(open);
  select.value = 'Snacks';
  select.dispatchEvent(new environment.window.Event('change'));
  assert.equal(add.disabled, false);

  fail = true;
  pressButton(add);
  await settle();
  assert.match(bamba.querySelector('.catalog-missing-message').textContent, /changed since it was loaded/);
  assert.equal(bamba.querySelector('.catalog-missing-message').dataset.error, 'true');
  assert.equal(form.hidden, false);

  fail = false;
  pressButton(add);
  await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(setup.fetches.at(-1))), { type: 'shopping_list_catalog/add_candidate', category: 'Snacks', entity_id: 'sensor.catalog', key: 'bamba' });
  assert.equal(bamba.querySelector('.catalog-missing-message').textContent, 'Added to Snacks.');

  const fuji = missingRow(catalog, 'apple | fuji');
  pressButton(fuji.querySelector('.catalog-missing-catalog'));
  const variant = fuji.querySelector('.catalog-missing-variant');
  assert.equal(variant.textContent, 'Add to Apple as Fuji');
  pressButton(variant);
  await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(setup.fetches.at(-1))), { type: 'shopping_list_catalog/add_candidate', entity_id: 'sensor.catalog', key: 'apple | fuji' });

  const dismiss = fuji.querySelector('.catalog-missing-dismiss');
  assert.equal(dismiss.textContent, 'Don\'t suggest');
  const prompts = [];
  environment.window.confirm = text => { prompts.push(text); return false; };
  pressButton(dismiss);
  await settle();
  assert.match(prompts[0], /^Stop suggesting Apple - Fuji\?/);
  assert.equal(setup.fetches.at(-1).type, 'shopping_list_catalog/add_candidate');
  environment.window.confirm = () => true;
  pressButton(dismiss);
  await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(setup.fetches.at(-1))), { type: 'shopping_list_catalog/dismiss', entity_id: 'sensor.catalog', key: 'apple | fuji' });

  // The integration removes added and dismissed products from the sensor.
  setup.hass.states['sensor.catalog'] = { ...setup.hass.states['sensor.catalog'], attributes: { ...setup.hass.states['sensor.catalog'].attributes, missing_products: [] } };
  catalog.hass = { ...setup.hass, states: { ...setup.hass.states } };
  assert.equal(catalog.shadowRoot.querySelector('.catalog-missing').hidden, true);
  assert.equal(catalog.shadowRoot.querySelectorAll('.catalog-missing-item').length, 0);
});

test('missing products can show with Suggested, behind a toolbar button, or not at all', async context => {
  const environment = createEnvironment(context);
  const setup = missingSetup();
  const withSuggested = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', missing_products: 'suggested' });
  const behindButton = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', missing_products: 'button' });
  const hidden = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', missing_products: 'hidden' });
  await settle();

  const suggestedSection = withSuggested.shadowRoot.querySelector('.catalog-missing');
  assert.equal(suggestedSection.hidden, true);
  const suggested = withSuggested.shadowRoot.querySelector('.catalog-only-suggested input');
  suggested.checked = true;
  suggested.dispatchEvent(new environment.window.Event('change'));
  assert.equal(suggestedSection.hidden, false);
  assert.equal(missingRows(withSuggested).length, 2);

  const toggle = behindButton.shadowRoot.querySelector('.catalog-missing-toggle');
  const panel = behindButton.shadowRoot.querySelector('.catalog-missing');
  assert.equal(toggle.hidden, false);
  assert.equal(toggle.textContent, '2 new');
  assert.equal(toggle.getAttribute('aria-label'), '2 products not in the catalog');
  assert.equal(behindButton.shadowRoot.querySelector('.catalog-toolbar').nextElementSibling, panel);
  assert.equal(panel.hidden, true);
  pressButton(toggle);
  assert.equal(panel.hidden, false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  pressButton(toggle);
  assert.equal(panel.hidden, true);

  assert.equal(hidden.shadowRoot.querySelector('.catalog-missing').hidden, true);
  assert.equal(hidden.shadowRoot.querySelector('.catalog-missing-toggle').hidden, true);
  assert.equal(hidden.shadowRoot.querySelectorAll('.catalog-missing-item').length, 0);
  assert.throws(() => hidden.setConfig({ ...hidden._config, missing_products: 'top' }), /missing_products must be bottom, suggested, button, hidden/);

  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', catalog_attribute: 'catalog' });
  editor.hass = setup.hass;
  const select = editor.shadowRoot.getElementById('missing_products');
  assert.equal(select.value, 'bottom');
  select.dispatchEvent(new environment.window.CustomEvent('selected', { detail: { value: 'button' } }));
  assert.equal(changes.at(-1).missing_products, 'button');
  select.dispatchEvent(new environment.window.CustomEvent('selected', { detail: { value: 'bottom' } }));
  assert.equal('missing_products' in changes.at(-1), false);
});

test('without visible categories, missing products offer only what can be done', async context => {
  const environment = createEnvironment(context);
  const setup = missingSetup();
  const catalog = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', categories: ['Nope'] });
  await settle();
  const bamba = missingRow(catalog, 'bamba');
  assert.equal(bamba.querySelector('.catalog-missing-catalog'), null);
  assert.equal(bamba.querySelector('.catalog-missing-form'), null);
  assert.ok(bamba.querySelector('.catalog-missing-add-list'));
  assert.ok(bamba.querySelector('.catalog-missing-dismiss'));

  const fruitsOnly = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', categories: ['Fruits'] });
  await settle();
  const fuji = missingRow(fruitsOnly, 'apple | fuji');
  pressButton(fuji.querySelector('.catalog-missing-catalog'));
  assert.ok(fuji.querySelector('.catalog-missing-variant'));
  assert.deepEqual([...fuji.querySelectorAll('option')].map(option => option.textContent), ['Choose a category', 'Fruits']);
});

function sortSetup(items) {
  const setup = createHass(items, {
    fetch(message) {
      if (message.type !== 'todo/item/move') return { items: setup.state.items };
      const list = [...setup.state.items];
      const [moved] = list.splice(list.findIndex(entry => entry.uid === message.uid), 1);
      list.splice(message.previous_uid ? list.findIndex(entry => entry.uid === message.previous_uid) + 1 : 0, 0, moved);
      setup.push(list);
      return null;
    },
  });
  setup.hass.states['todo.shopping'].attributes = { supported_features: 15 };
  catalogSource(setup, { Produce: [{ title: 'Banana' }], Dairy: [{ title: 'Milk' }, { title: 'Eggs' }] });
  setup.moves = () => setup.fetches.filter(message => message.type === 'todo/item/move');
  return setup;
}

const runTimers = (environment, delay) => {
  for (const [id, timer] of [...environment.timers]) {
    if (timer.delay !== delay) continue;
    environment.timers.delete(id);
    timer.callback();
  }
};

test('the sort button moves the list into the full catalog order with the fewest moves', async context => {
  const environment = createEnvironment(context);
  const setup = sortSetup([item('Milk (2)'), item('Hummus'), item('Banana'), item('Eggs')]);
  // Display filters do not change the walk order.
  const catalog = mountCatalog(environment, setup.hass, { categories: ['Dairy'] });
  await settle();
  const button = catalog.shadowRoot.querySelector('.catalog-sort');
  const message = catalog.shadowRoot.querySelector('.catalog-sort-message');
  assert.equal(button.hidden, false);
  assert.equal(button.dataset.unsorted, 'true');
  pressButton(button);
  await settle();
  await settle();
  assert.deepEqual(setup.state.items.map(entry => entry.summary), ['Banana', 'Milk (2)', 'Eggs', 'Hummus']);
  assert.equal(setup.moves().length, 2);
  assert.ok(setup.moves().every(move => move.entity_id === 'todo.shopping'));
  assert.equal(message.textContent, 'Moved 2 items into store order.');
  assert.equal(button.dataset.unsorted, 'false');

  pressButton(button);
  await settle();
  assert.equal(setup.moves().length, 2);
  assert.equal(message.textContent, 'The list is already in store order.');

  setup.hass.states['todo.shopping'] = { ...setup.hass.states['todo.shopping'], attributes: { supported_features: 1 } };
  catalog.hass = { ...setup.hass };
  assert.equal(button.hidden, true);
});

test('auto sort reacts only to added items and stays off by default', async context => {
  const environment = createEnvironment(context);
  const setup = sortSetup([item('Banana'), item('Milk')]);
  const manual = mountCatalog(environment, setup.hass);
  await settle();
  setup.push([item('Banana'), item('Milk'), item('Hummus'), item('Eggs')]);
  await settle();
  assert.equal([...environment.timers.values()].some(timer => timer.delay === 800), false);
  manual.closest('shopping-list-card').remove();

  const automatic = mountCatalog(environment, setup.hass, { auto_sort: true, store_sort: 'item', store_order: ['Dairy'] });
  await settle();
  setup.push([item('Hummus'), item('Banana'), item('Eggs'), item('Milk')]);
  await settle();
  assert.equal([...environment.timers.values()].some(timer => timer.delay === 800), false, 'reorders made elsewhere are kept');

  setup.push([item('Hummus'), item('Banana'), item('Eggs'), item('Milk'), item('Apple')]);
  await settle();
  runTimers(environment, 800);
  await settle();
  await settle();
  assert.deepEqual(setup.state.items.map(entry => entry.summary), ['Milk', 'Eggs', 'Banana', 'Hummus', 'Apple']);
  assert.equal(automatic.shadowRoot.querySelector('.catalog-sort-message').textContent, '');
  assert.throws(() => automatic.setConfig({ ...automatic._config, store_sort: 'aisle' }), /store_sort must be category or item/);
  assert.throws(() => automatic.setConfig({ ...automatic._config, store_order: 'Dairy' }), /store_order must be a list/);
  assert.throws(() => automatic.setConfig({ ...automatic._config, auto_sort: 'yes' }), /auto_sort must be true or false/);
});

test('the sort button sits on the search line and stays when the header is hidden', async context => {
  const environment = createEnvironment(context);
  const setup = sortSetup([]);
  const hidden = { show_title: false, show_item_count: false, show_list_button: false, show_add_button: false };
  const catalog = mountCatalog(environment, setup.hass, hidden);
  await settle();
  const button = catalog.shadowRoot.querySelector('.catalog-sort');
  assert.equal(catalog.shadowRoot.querySelector('.catalog-header').hidden, true);
  assert.equal(button.parentElement.className, 'catalog-toolbar');
  assert.equal(button.hidden, false);
  catalog.setConfig({ ...catalog._config, show_sort_button: false });
  assert.equal(button.hidden, true);

  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping', ...hidden });
  editor.hass = setup.hass;
  const toggle = editor.shadowRoot.getElementById('show_sort_button');
  assert.equal(toggle.checked, true);
  toggle.checked = false;
  toggle.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).show_sort_button, false);
});

test('a broken category outside the selected ones still leaves the card working', async context => {
  const environment = createEnvironment(context);
  const setup = sortSetup([item('Milk'), item('Banana')]);
  setup.hass.states['sensor.catalog'].attributes.Draft = [{}];
  const catalog = mountCatalog(environment, setup.hass, { categories: ['Produce', 'Dairy'] });
  await settle();
  assert.equal(catalog.shadowRoot.querySelector('.catalog-status').textContent, '');
  assert.equal(visibleProducts(catalog).length, 3);
  pressButton(catalog.shadowRoot.querySelector('.catalog-sort'));
  await settle();
  await settle();
  assert.deepEqual(setup.state.items.map(entry => entry.summary), ['Banana', 'Milk']);
});

test('the editor edits the walk order, splits categories, and sets sorting options', async context => {
  const environment = createEnvironment(context);
  const setup = sortSetup([]);
  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  editor.hass = setup.hass;
  const rows = () => [...editor.shadowRoot.querySelectorAll('.store-order-row')].map(row => row.dataset.entry);
  const row = name => editor.shadowRoot.querySelector(`.store-order-row[data-entry="${name}"]`);
  assert.deepEqual(rows(), ['Produce', 'Dairy']);
  assert.equal(editor.shadowRoot.querySelector('.store-order-reset').hidden, true);

  pressButton(row('Dairy').querySelector('.store-order-split'));
  assert.deepEqual([...changes.at(-1).store_order], ['Produce', 'Milk', 'Eggs']);
  pressButton(row('Eggs').querySelector('.store-order-up'));
  assert.deepEqual([...changes.at(-1).store_order], ['Produce', 'Eggs', 'Milk']);
  assert.equal(row('Eggs').querySelector('.store-order-meta').textContent, 'Product \u00b7 Dairy');
  pressButton(row('Produce').querySelector('.store-order-remove'));
  assert.deepEqual([...changes.at(-1).store_order], ['Eggs', 'Milk']);

  const picker = editor.shadowRoot.querySelector('.store-order-picker');
  assert.deepEqual([...picker.querySelectorAll('option')].map(option => option.value), ['', 'Produce', 'Dairy', 'Banana']);
  picker.value = 'Produce';
  picker.dispatchEvent(new environment.window.Event('change'));
  pressButton(editor.shadowRoot.querySelector('.store-order-add-button'));
  assert.deepEqual([...changes.at(-1).store_order], ['Eggs', 'Milk', 'Produce']);

  const sort = editor.shadowRoot.getElementById('store_sort');
  assert.equal(sort.value, 'category');
  sort.dispatchEvent(new environment.window.CustomEvent('selected', { detail: { value: 'item' } }));
  assert.equal(changes.at(-1).store_sort, 'item');
  const automatic = editor.shadowRoot.getElementById('auto_sort');
  automatic.checked = true;
  automatic.dispatchEvent(new environment.window.Event('change'));
  assert.equal(changes.at(-1).auto_sort, true);

  pressButton(editor.shadowRoot.querySelector('.store-order-reset'));
  assert.equal('store_order' in changes.at(-1), false);
  assert.deepEqual(rows(), ['Produce', 'Dairy']);
});

test('the editor offers the store order learned by Shopping List Catalog', async context => {
  const environment = createEnvironment(context);
  const setup = sortSetup([]);
  const editor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  const changes = [];
  editor.addEventListener('config-changed', event => changes.push(event.detail.config));
  editor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  editor.hass = setup.hass;
  const learned = editor.shadowRoot.querySelector('.store-order-learned');
  assert.equal(learned.hidden, true);

  setup.hass.states['sensor.catalog'].attributes.walk_order = { order: ['Dairy', 'Banana', 'Produce'], trips: 6 };
  editor.hass = { ...setup.hass };
  assert.equal(learned.hidden, false);
  assert.match(learned.textContent, /last 6 trips: Dairy, Banana, Produce/);
  pressButton(editor.shadowRoot.querySelector('.store-order-use-learned'));
  assert.deepEqual([...changes.at(-1).store_order], ['Dairy', 'Banana', 'Produce']);
  assert.match(learned.textContent, /Using the order learned from your last 6 trips/);
  assert.equal(editor.shadowRoot.querySelector('.store-order-use-learned').hidden, true);
});

test('quick add suggests catalog and missing products that are not on the list', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk')], {
    service(domain, service, data) {
      if (service === 'add_item') setup.push([...setup.state.items, item(data.item)]);
    },
  });
  setup.hass.states['sensor.catalog'] = { state: '1', attributes: {
    catalog: { Dairy: [{ title: 'Milk' }, { title: 'Crème fraîche' }], Fruit: [{ title: 'Apple', types: ['Gala', 'Fuji'] }] },
    missing_products: [{ key: 'hummus', name: 'Hummus', times: 3, last: '2026-12-01' }],
  } };
  const catalog = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog' });
  await settle();
  pressButton(catalog.shadowRoot.querySelector('.catalog-add-toggle'));
  const input = catalog.shadowRoot.querySelector('.catalog-add-input');
  const chips = () => [...catalog.shadowRoot.querySelectorAll('.catalog-add-suggestion')].map(chip => chip.textContent);
  const type = text => {
    input.value = text;
    input.dispatchEvent(new environment.window.Event('input'));
  };
  type('m');
  assert.deepEqual(chips(), ['Crème fraîche', 'Hummus']);
  type('ap');
  assert.deepEqual(chips(), ['Apple', 'Apple - Fuji', 'Apple - Gala']);
  type('creme');
  assert.deepEqual(chips(), ['Crème fraîche']);
  pressButton(catalog.shadowRoot.querySelector('.catalog-add-suggestion'));
  await settle();
  await settle();
  assert.deepEqual(setup.services.map(call => call.data.item), ['Crème fraîche']);
  assert.equal(input.value, '');
  type('creme');
  assert.deepEqual(chips(), [], 'items already on the list are not offered');
  type('');
  assert.deepEqual(chips(), []);
});

test('cards follow the Home Assistant language and fall back to English', async context => {
  const environment = createEnvironment(context);
  const setup = createHass([item('Milk (2)'), item('Bread')], {
    service(domain, service, data) { setup.push(setup.state.items.filter(entry => entry.summary !== data.item)); },
  });
  setup.hass.locale = { language: 'nl' };
  const milk = mount(environment, setup.hass, { enable_quantity: true, show_undo: true });
  await settle();
  const quantity = () => milk.querySelector('.quantity').getAttribute('aria-label');
  assert.equal(quantity(), 'Aantal: 2');
  assert.equal(milk.querySelector('.quantity-btn[data-action="increment"]').getAttribute('aria-label'), 'Aantal verhogen');

  milk.hass = { ...setup.hass, locale: { language: 'de-AT' } };
  assert.equal(quantity(), 'Menge: 2');
  milk.hass = { ...setup.hass, locale: { language: 'xx' } };
  assert.equal(quantity(), 'Quantity: 2');

  const bread = mount(environment, { ...setup.hass, locale: { language: 'fr' } }, { title: 'Bread' });
  await settle();
  bread.querySelector('.card-container').click();
  await settle();
  const undo = bread.querySelector('shopping-list-undo').shadowRoot.querySelector('.undo');
  assert.equal(undo.getAttribute('aria-label'), 'Annuler : Supprimé : Bread');
  assert.deepEqual(environment.errors, []);
});

test('the catalog translates its static and dynamic texts when the language changes', async context => {
  const environment = createEnvironment(context);
  const setup = missingSetup();
  setup.hass.locale = { language: 'nl' };
  const catalog = mountCatalog(environment, setup.hass, { catalog_attribute: 'catalog', missing_products: 'button' });
  await settle();
  const root = catalog.shadowRoot;
  const search = root.querySelector('input[type="search"]');
  const toggle = root.querySelector('.catalog-missing-toggle');
  assert.equal(root.querySelector('.catalog-title').textContent, 'Boodschappen');
  assert.equal(search.placeholder, 'Producten zoeken');
  assert.equal(search.getAttribute('aria-label'), 'Catalogus doorzoeken');
  assert.equal(root.querySelector('.catalog-only-on-list span').textContent, 'Op de lijst');
  assert.equal(root.querySelector('.catalog-only-on-list input').type, 'checkbox');
  assert.equal(root.querySelector('.catalog-tab span').textContent, 'Alles');
  assert.equal(root.querySelector('.catalog-open-list').title, 'Boodschappenlijst openen');
  assert.equal(toggle.textContent.trim(), '2 nieuw');
  assert.equal(toggle.getAttribute('aria-label'), '2 producten niet in de catalogus');
  assert.match(missingRow(catalog, 'bamba').querySelector('.catalog-missing-meta').textContent, /^3 keer gekocht, laatst op /);
  const chips = [...root.querySelectorAll('shopping-list-card')].find(card => card._config.title === 'Chips');
  assert.equal(chips.title, 'Voorgesteld: je koopt dit meestal wekelijks, voor het laatst 9 dagen geleden gekocht');

  root.querySelector('.catalog-open-list').click();
  assert.equal(root.querySelector('.catalog-open-list').title, 'Boodschappenlijst verbergen');

  catalog.parentElement.hass = { ...setup.hass, locale: { language: 'de' } };
  assert.equal(root.querySelector('.catalog-title').textContent, 'Einkaufen');
  assert.equal(search.placeholder, 'Produkte suchen');
  assert.equal(root.querySelector('.catalog-only-on-list span').textContent, 'Auf der Liste');
  assert.equal(root.querySelector('.catalog-tab span').textContent, 'Alle');
  assert.equal(root.querySelector('.catalog-open-list').title, 'Einkaufsliste ausblenden');
  assert.equal(toggle.textContent.trim(), '2 neu');
  assert.match(missingRow(catalog, 'bamba').querySelector('.catalog-missing-meta').textContent, /^3-mal gekauft, zuletzt am /);
  assert.equal(chips.title, 'Vorgeschlagen: Du kaufst das meist wöchentlich, zuletzt vor 9 Tagen gekauft');

  catalog.parentElement.hass = { ...setup.hass, locale: { language: 'en' } };
  assert.equal(search.placeholder, 'Search products');
  assert.equal(root.querySelector('.catalog-tab span').textContent, 'All');
});

test('the visual editors follow the Home Assistant language', context => {
  const environment = createEnvironment(context);
  const setup = createHass();
  const de = { locale: { language: 'de' } };
  const sv = { locale: { language: 'sv' } };
  const editor = environment.document.createElement('shopping-list-card-editor');
  editor.setConfig({ title: 'Apple', todo_list: 'todo.shopping', types: ['Gala'] });
  editor.hass = { ...setup.hass, ...de };
  environment.document.body.append(editor);
  const root = editor.shadowRoot;
  assert.notEqual(localize(de, 'editor.panel_content'), 'Content');
  assert.equal(root.querySelector('[data-panel="content"]').getAttribute('header'), localize(de, 'editor.panel_content'));
  assert.equal(root.querySelector('#title').getAttribute('label'), localize(de, 'editor.title'));
  assert.equal(root.querySelector('.card-mode legend').textContent, localize(de, 'editor.card_mode'));
  assert.deepEqual([...root.querySelector('#hold_action').options].map(option => option.label),
    ['editor.hold_remove', 'editor.hold_more_info', 'editor.hold_none'].map(key => localize(de, key)));
  const variants = root.querySelector('shopping-list-variants-editor');
  assert.equal(variants.shadowRoot.querySelector('.add-variant').textContent.trim(), localize(de, 'editor.add_variant'));
  assert.equal(variants.shadowRoot.querySelector('[data-action="remove"]').title, localize(de, 'editor.remove_variant'));
  // The variants editor builds its markup before hass arrives, so it also follows a later language change.
  variants.hass = { ...setup.hass, ...sv };
  assert.equal(variants.shadowRoot.querySelector('.add-variant').textContent.trim(), localize(sv, 'editor.add_variant'));
  assert.equal(variants.shadowRoot.querySelector('[data-action="remove"]').title, localize(sv, 'editor.remove_variant'));

  catalogSource(setup, { Produce: [{ title: 'Banana' }], Dairy: [{ title: 'Milk' }, { title: 'Eggs' }] });
  const catalogEditor = environment.window.customElements.get('shopping-list-catalog').getConfigElement();
  catalogEditor.setConfig({ catalog_entity: 'sensor.catalog', todo_list: 'todo.shopping' });
  catalogEditor.hass = { ...setup.hass, ...sv };
  const catalogRoot = catalogEditor.shadowRoot;
  assert.equal(catalogRoot.querySelector('ha-expansion-panel').getAttribute('header'), localize(sv, 'catalog_editor.panel_catalog'));
  assert.deepEqual([...catalogRoot.getElementById('store_sort').options].map(option => option.label),
    [localize(sv, 'catalog_editor.sort_categories'), localize(sv, 'catalog_editor.sort_items')]);
  assert.equal(catalogRoot.querySelector('.catalog-source-status').textContent, localize(sv, 'catalog_editor.source_summary', {
    categories: localize(sv, 'catalog_editor.source_categories', { count: 2 }),
    products: localize(sv, 'catalog_editor.source_products', { count: 3 }),
  }));
  assert.equal(catalogRoot.querySelector('.store-order-row .store-order-meta').textContent,
    localize(sv, 'catalog_editor.entry_category', { count: 1 }));
});
