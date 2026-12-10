# Personal Workbench

## Overview

An OCB 19 client action for internal users. It provides a card catalog and personal layout without HR or industry dependencies. An installation can opt in to the default homepage through `_default_home()`. Odoo still resolves explicit actions in incoming links first.

## Model Extensions & Schema

`user.workbench` and the `ir.http` extension add no business tables. Layout options use `web.component.preference` under the `workbench` component scope and are isolated by user.

## Business Logic & Data Flow

The client loads the catalog, selected cards and fixed notices. Users can hide, add, reorder and restore cards. The backend validates card keys and options against the active provider. Card content and notices use the current request user. An existing default is used until the user saves a layout. The Odoo control panel stays above a responsive portal. On desktop, business cards have a shared height with scrolling rows when needed. Narrow layouts use a single column with page scrolling. Reading order follows the saved card order across each row. The layout editor uses a native dialog with drag handles and keyboard-accessible reorder buttons. The compact final section occupies one column and shows shortcuts for the visible cards that provide actions, plus app navigation from the current user's Odoo menus.

## Integration & External APIs

Modules extend `_card_definitions`, `_card_content`, `_notices`, and, if needed, `_open_row`, `_normalize_options`, or `_default_home`. A card supplies row keys, label text, a native Odoo action or a provider row key, and optional paging or selection controls. A card can declare top-of-page `metrics` with a key, title, icon and optional detail filter. It supplies matching counts in `totals`, calculated for the current user from complete data before preview or paging. Metrics are independent of saved card visibility. A card can supply a native `headerAction` and `headerActionLabel` for a direct destination. A row can supply `time` to render a left-hand time line before the item title. A card can supply two translated `columns` labels for the item and its detail in the portal preview. Card previews default to five rows and accept a positive integer `preview` up to 15. The portal clips the preview independently of provider response size. Details use the provider's `get_card` paging. Quantitative rows may supply formatted `value` and `target` strings and an optional 0–100 `percent` for the progress bar. The actionable row callback must independently verify that the requested item belongs to the current user and still exists.

## Gotchas & Constraints

Card visibility only controls presentation. Providers must apply company, record and assignment restrictions to both counts and rows. Workbench uses the request transaction for preference writes and never copies source records.
