import { findCatalogSource, readCatalog } from './catalog-model.js';
import { isCompanionCatalog } from './catalog-products-editor.js';
import { localize, localizeHtml } from './localize.js';
import { readStoreCatalog, storeEntries } from './store-sort.js';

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