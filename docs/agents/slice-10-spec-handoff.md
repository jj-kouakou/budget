# Handoff — Slice 10 Program Design

## Gate

Slice Program Design (workflow step 5) for slice 10, Separate expense and
income categories — complete. The next gate is Ticket Breakdown.

## Artifacts

- `docs/program-design/slices/slice-10-spec.md` — new, 1,950+ lines.
- This handoff.

No `src/` change, no test run, no build. `AGENTS.md` already lists
`docs/program-design/slices/`; no path update needed. `CONTEXT.md` is
unchanged: the scope gate already defined every term.

## What the spec resolves

- **No endpoints.** `Ledger` remains the whole API; no route, network call,
  Dexie version, or server-side validation is added.
- **Types:** `CategorySide`, `CategorizedEntryKind`, required
  `Category.side`, `SuggestedCategory`, `CategoryInput`, `CategoryUsage`,
  `CategoryUse`, and the four new/changed `Ledger` methods. `renameCategory`
  is removed; `updateCategory(id, { name, side })` replaces it.
- **One pure module** `domain/categories` carries `isCategorySide`,
  `sideOffers`, `sidesOverlap`, `collectCategoryUse`, `inferCategorySide`,
  and the original-starter id record. The boot migration and the backup v1 →
  v2 migration share the use map and inference.
- **Boot migration:** `StoredCategoryRow[]` read, all-valid fast path, one
  entries read, `update(id, { side })` per invalid row. No entry, name,
  archive, or setting write.
- **Backup v2:** `BACKUP_SCHEMA_VERSION = 2`; `MIGRATIONS[1]` returns
  malformed data unchanged, keeps a valid embedded side, and infers the rest;
  `parseCategory` requires a valid side for v2.
- **Exact copy:** duplicate message with the existing side, side-mismatch
  message, side-specific empty states, warning text and count, suggested
  action label and status, Recent / All categories headings, archived-row
  side text.
- **Picker:** exact props, derived recent/selected lists, collapsed and
  expanded markup, `aria-expanded` / `aria-controls`, accessible names with
  the side, focus transitions, no outside-click close, no focus trap.
- **Categories screen:** exact state model, three active groups plus
  Archived, bottom add form with a group-preset side and focus, row edit with
  the side, warning computed from `categoryUsage` and `removedUsedSide`,
  suggested action with a stale-read-safe write, focus to Cancel.
- **Entry editor:** available list, stored-category append in correction,
  side-aware preselection, side-specific empty gate, recent query, and the
  `allowStoredCategoryId` exemption.
- **Test map:** domain, backup, boot, category writes, entry writes, recents,
  suggested, reports, screens, backup flow, and the existing tests that must
  change. The largest mechanical change is every income fixture that calls
  `addIncome` with `cat_other`; it moves to `cat_income_other` (or a both
  category). Direct `db.entries.add` history fixtures may keep `cat_other`.
- **Resolved ambiguities:** the spec’s §11 table records every question the
  architecture left open, including the row action label (**Rename** stays),
  the original-starter set representation (frozen record, not `Set`), the
  empty-expanded-list behavior, and the `ChoiceGroup` readonly options
  widening.

## Prototype

One throwaway UI prototype, `prototype/category-picker.html`, was built and
rendered at a 320px phone column (318px content) in a 360px viewport. It is
deleted; nothing from it ships.

It exercised four states — selected in recents, selected not recent, nothing
selected, archived stored — and the expanded list. Findings:

- Selected chip + five recents + All categories wrap to three chip rows; no
  horizontal scroll (`scrollWidth === clientWidth === 318`).
- The selected-not-recent chip reads clearly above the **Recent** heading; no
  “Selected” heading is needed.
- The archived stored chip reads `Old stuff (archived)`.
- Opening All categories focuses the selected option; Escape returns focus to
  the trigger; selecting collapses and focuses the new chip.
- The collapsed control is shorter than the old nine-category chip wall.

These are locked into the spec’s §6.2 and §12.

## Verification

- Document-only gate. No code was edited and no test was run.
- The spec has 64 code fences (even), sequential sections 1–14, and the
  throwaway `prototype/` directory is gone.
- No claims of a build, typecheck, or test result are made.

## Open items for the ticket breakdown

- Suggested split: (1) domain types + pure category module + seed + backup
  v2/migration tests; (2) boot migration + category CRUD + uniqueness +
  entry-write validation; (3) recents/usage reads + picker + entry form;
  (4) Categories screen groups/edit/warning/suggested action; (5) slice
  acceptance tests and docs reconciliation. Reorder only if a dependency
  demands it.
- Test churn is broad but mechanical: `addCategory`/`renameCategory` call
  sites, `Category` fixtures, `STARTER_CATEGORIES` → `SUGGESTED_CATEGORIES`,
  `BACKUP_SCHEMA_VERSION` assertions, income fixtures, and category button
  names. The spec’s §8.11 is the checklist.
- Take a fresh backup of the real ledger and restore it into a test copy
  before the migration work. The existing `.scratch/budget-backup.json` is
  from 2026-12-12 and is gitignored; do not treat it as current.
- Verify a real pre-change v1 backup restores with the expected sides and that
  the home comparison is unchanged, including a category whose side changes.
- Physical-phone checks for 320px, screen-reader announcements, and focus
  order remain unexercised until the build gate.

## Next gate

Ticket Breakdown (`to-tickets`) against
`docs/program-design/slices/slice-10-spec.md`. Read the spec’s §4 (seams and
call stacks), §5 (data contract), §6 (UI contract), §8 (test map), and §11
(resolved ambiguities) before splitting. Do not reopen the side model, the
backup v2 boundary, the picker shape, or the no-report-change rule; those are
settled by the scope and architecture gates.
