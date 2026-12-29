# Shopping List Card
[![GitHub Release][release_badge]][release]
[![Downloads][downloads_badge]][release]
[![Community Forum][forum_badge]][forum]

A Home Assistant card that turns your existing to-do list into product tiles or a browsable shopping catalog. Tap a product to add it to your list instead of typing it in every time, then pick variants and adjust quantities.

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/catalog-hero.png" alt="Shopping catalog with the Suggested filter on, showing the Fruit, Dairy, and Pantry products usually bought around now with a tooltip explaining one suggestion, and a Not in the catalog yet section offering Hummus, Oat milk, and Sourdough to add to the list or the catalog" width="960"/>

The catalog learns what you buy: **Suggested** shows what you usually need around now, and **Not in the catalog yet** catches what you keep buying that isn't a product yet.

### Learns What You Buy

With the companion [Shopping List Catalog](https://github.com/eyalgal/ha-shopping-list-catalog) integration, every item you check off is remembered, whichever app you use.

- **Suggested:** one tap shows the products you're probably out of, based on how often you buy them and when you last did. Hover a tile to see why it's there.
- **Not in the catalog yet:** things you keep adding by hand show up at the bottom of the catalog. Add one to your list, add it to the catalog in the category you choose (or as a variant, like Oat for Milk), or tell it not to suggest that item again.
- **Store order:** the order you check items off in the store is the order you walk through it, so the catalog learns it and the card can sort your list that way.
- **Automations too:** a suggestions sensor per catalog lists what's due, ready for a reminder or a notification.

### Features

- **Single or Catalog:** a few favorite products, or a shared catalog with categories, search, and **On list** and **Suggested** filters.
- **Variants and quantities:** group related products on one expandable tile, like Gala and Granny Smith apples, each with its own quantity.
- **Full list, quick-add, and Undo:** manage the complete list, add a one-off item with suggestions as you type, or restore an accidental removal.
- **Sort by store:** one tap puts the to-do list in your walk order, by category or by item, with an optional automatic sort.
- **Edit products in Home Assistant:** with Shopping List Catalog, keep one catalog per store and edit it from the card editor.
- **Shared across dashboards:** selections stay in your existing to-do integration, with live updates through Home Assistant.
- **Your language:** the card and its editor follow your Home Assistant language, in English, Chinese (Simplified and Traditional), Danish, Dutch, French, German, Hebrew, Italian, Polish, Portuguese (Portugal and Brazil), Spanish, and Swedish.

## Get Started

1. Use an existing `todo` entity or add [Local To-do](https://www.home-assistant.io/integrations/local_todo/) under **Settings > Devices & Services > Add Integration**. Other to-do integrations work according to their supported actions.
2. In **Settings > Marketplace** (fka HACS), search for **Shopping List Card** and download it.
3. Edit your dashboard, add **Shopping List Card**, and choose **Single** or **Catalog** at the top of the visual editor.
4. Select your to-do list, configure the products or catalog source, and save.

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=eyalgal&repository=ha-shopping-list-card)

## Card Modes

### Single

Use individual tiles for favorites, pantry staples, or recurring tasks. Enter a title and optionally add **Content > Variants**. Customize images, icons, colors, quantities, and horizontal or vertical layout. No sensor is needed.

<details>
<summary>Minimal Single configuration</summary>

```yaml
type: custom:shopping-list-card
title: Milk
todo_list: todo.shopping_list
enable_quantity: true
types:
  - Lactose-free
```

</details>

<a id="native-catalog"></a>

### Catalog

Browse products from a shared JSON-backed sensor. Choose categories, search, open the full list, or quick-add an item. Columns can adapt to available width or stay fixed; title, count, and controls can be hidden independently.

The editor validates the source and offers **Starter JSON** for a new catalog. Follow the [JSON catalog setup guide](https://github.com/eyalgal/ha-shopping-list-card/tree/main/examples/auto-generated-grid/) to connect the sensor. No `auto-entities`, `layout-card`, or generated grid is required.

To edit products without touching JSON, install the companion [Shopping List Catalog](https://github.com/eyalgal/ha-shopping-list-catalog) integration. It provides one sensor per catalog, such as one per store, and administrators get **Edit products** in this card's editor.

<details>
<summary>Minimal Catalog configuration</summary>

```yaml
type: custom:shopping-list-card
mode: catalog
catalog_entity: sensor.shopping_list_items
todo_list: todo.shopping_list
```

Replace the sensor and list IDs with your own. Products live in the sensor's source data; selections and quantities live in the to-do integration.

</details>

<details>
<summary>More screenshots: the whole catalog, product cards, a mobile catalog, suggestions on a real dashboard, and the products editor</summary>

### Browsing the Catalog

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/catalog-overview.png" alt="Shopping catalog with Fruit, Dairy, and Pantry categories, selected products, and expanded Milk variants with independent quantities" width="960"/>

Category tabs, search, quantities, and expanded variants.

### Product Cards

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/single-cards.png" alt="Single-mode Milk and Apple variant groups above vertical Bread, Coffee, Eggs, and Cheddar tiles" width="920"/>

Horizontal variant groups and vertical tiles can share the same shopping list.

### Mobile Catalog and Undo

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/catalog-mobile-undo.png" alt="Two-column catalog at phone width, showing the Undo button on the Eggs tile after removing it, and separate Milk and Lactose-free quantities" width="390"/>

Compact tiles keep the main item and its variants accessible. Screenshots use demo data and sample photos; product-photo files are not bundled with the card.

### Suggestions on a Real Dashboard

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/catalog-suggested.png" alt="Catalog with the Suggested filter on, showing nine usually bought products across Fruits, Vegetables, and Condiments, with Snap Peas already on the list and a tooltip on Pear: usually bought every 10 days, last bought 9 days ago" width="812"/>

With Shopping List Catalog, **Suggested** shows what you usually buy around now, learned from the items you check off.

### Sort by Store

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/store-sort.gif" alt="The sort button next to search moves an out-of-order shopping list into the store's walk order: Carrots and Cilantro move to the top, then fruit, dairy, Sweet Potato, chicken, bread, peas, with Birthday candles, which isn't in the catalog, last" width="900"/>

One tap puts the to-do list in the order you walk through the store. Only the items that are out of place move.

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/store-auto-sort.gif" alt="With auto sort on, tapping Yogurt and then Grapes adds each to the list, and a moment later each slides into its place, Yogurt after Eggs and Grapes after Apple" width="900"/>

With auto sort on, new items go straight to their aisle.

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/store-order-editor.gif" alt="Store order in the card editor: the order learned from 13 trips is applied with Use learned order, putting Vegetables first, Cilantro on its own after them, and Sweet Potato on its own after Dairy" width="620"/>

With Shopping List Catalog, the walk order is learned from the order you check items off, including products you pick up away from their category.

### Editing Products

<img src="https://raw.githubusercontent.com/eyalgal/ha-shopping-list-card/main/docs/images/products-editor.png" alt="Products editor inside the card editor, listing categories with their products, variant counts, and reorder and delete buttons above a Save products bar" width="560"/>

With Shopping List Catalog, **Edit products** opens the catalog's categories and products inside the card editor.

</details>

<a id="undo-removal"></a>

## Good to Know

- **Quick-add does not change the catalog.** It adds a one-off item to the shopping list. Add permanent products in the JSON source, or with **Edit products** when using Shopping List Catalog.
- **Undo is temporary.** A 10-second Undo button on the removed tile covers this card's last removal batch in the current browser, not edits through other apps or the native list. Turn it off with `show_undo: false`. [Undo details](https://github.com/eyalgal/ha-shopping-list-card/blob/main/docs/usage.md#undo-removal).
- **Quantities affect removal.** Above one, use the minus button or default hold action; a normal tap does not remove the item. Kept-zero mode behaves differently. [Quantity behavior](https://github.com/eyalgal/ha-shopping-list-card/blob/main/docs/usage.md#quantities).
- **No offline write queue.** The card waits for Home Assistant confirmation and does not automatically repeat failed changes.

<a id="configuration"></a><a id="options"></a><a id="catalog-options"></a><a id="custom-images"></a><a id="item-types-variants"></a>

## Documentation

| Guide | Contents |
|---|---|
| [Using the card](https://github.com/eyalgal/ha-shopping-list-card/blob/main/docs/usage.md) | Variants, quantities, images, prefixes, Undo, and shared-list behavior |
| [Configuration reference](https://github.com/eyalgal/ha-shopping-list-card/blob/main/docs/configuration.md) | Every Single/Catalog option, defaults, and layout examples |
| [JSON catalog setup](https://github.com/eyalgal/ha-shopping-list-card/tree/main/examples/auto-generated-grid/) | Sensor setup, product data, flat variants, existing-grid migration, and troubleshooting |
| [Complete dashboard example](https://github.com/eyalgal/ha-shopping-list-card/blob/main/examples/auto-generated-grid/dashboard.yaml) | Native Sections dashboard with one Catalog card |
| [Contributing](https://github.com/eyalgal/ha-shopping-list-card/blob/main/CONTRIBUTING.md) | Development, browser fixtures, and release device checks |

## Support

[Community discussion][forum] · [Report an issue](https://github.com/eyalgal/ha-shopping-list-card/issues) · [Buy me a coffee][bmac]

[release_badge]: https://img.shields.io/github/v/release/eyalgal/ha-shopping-list-card
[release]: https://github.com/eyalgal/ha-shopping-list-card/releases
[downloads_badge]: https://img.shields.io/github/downloads/eyalgal/ha-shopping-list-card/total.svg
[forum_badge]: https://img.shields.io/badge/Community-Forum-5294E2.svg
[forum]: https://community.home-assistant.io/t/shopping-list-card-a-simple-card-for-quick-adding-items-to-any-to-do-list/905005
[bmac]: https://www.buymeacoffee.com/eyalgal
