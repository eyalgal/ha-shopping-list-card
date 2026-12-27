import { productDefaults } from './catalog-model.js';
import { cardLanguage, localize, localizeHtml } from './localize.js';

export const COMPANION_DOMAIN = 'shopping_list_catalog';

export function isCompanionCatalog(hass, entityId) {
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

function shortDate(value, hass) {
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
    meta.textContent = this._t('catalog.missing_bought', { count: candidate.times, date: shortDate(candidate.last, this._hass) });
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
