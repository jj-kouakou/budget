# Handoff — Slice 10 Architecture

## Gate

Slice Architecture (workflow step 4) for slice 10, Separate expense and income
categories — complete. The next gate is Slice Program Design.

## Artifacts

- `docs/architecture/slices/slice-10-architecture.md` — new.
- `docs/architecture/north-star.md` — reconciled: the `CATEGORY` ER block
  gains `string side`, the domain model states that a side is stored on the
  category and governs offering rather than history, and the open list no
  longer carries the category seed list. The product scope decided both; this
  gate recorded them.
- This handoff.

No `src/` change, no test run, no build. `CONTEXT.md` is unchanged: the scope
gate already added **Category side**, **Expense/Income/Both category**,
**Suggested category**, and **Recent category**.

## Decisions recorded

- **`Category.side`** is `'expense' | 'income' | 'both'`, stored on the
  category, required after `initialize()`, and unindexed. The code uses
  `side`, not the scope handoff's provisional `kind`, because `CONTEXT.md`
  defines the concept as a side and lists "kind" under _Avoid_. Entry kind and
  category side stay different axes.
- **Old rows get a stored side through an idempotent boot migration** in
  `initialize()`, not a lazy "both until migrated" read. The migration reads
  all entries once, classifies with the shared pure function, and writes only
  rows whose side is missing or invalid. It never rewrites an entry, a name, or
  an archive flag, and a second run writes nothing.
- **Inference:** expense-only → `expense`; income-only → `income`; both →
  `both`; unused original starter → `expense`; any other unused → `both`. The
  original-starter test is by id, so renames keep the exception and user
  categories never gain it. This is the scope's refinement of the research
  note, carried forward deliberately.
- **No Dexie version bump.** `SCHEMA_VERSION` stays `1`; the current
  `categories: 'id'` schema does not index `side`, so Dexie stores it without a
  version change. A bump would make an older cached app unable to open the
  database. An older app that writes a category after the migration produces a
  row without a side; the next boot classifies it by the same rule.
- **Backup v2.** `BACKUP_SCHEMA_VERSION` becomes `2`; categories carry `side`.
  `MIGRATIONS[1]` infers sides from the file's entries and keeps a valid
  embedded side. The latter covers a v1 file exported by an older app from an
  already-migrated database; re-inferring would silently undo a user's side
  change. A genuine pre-change v1 file has no side and is inferred. An older
  app sees `schemaVersion: 2` and shows its existing newer-version message
  before parsing.
- **Uniqueness is name key + side overlap, across active and archived
  categories.** The same name can exist once in the expense list and once in
  the income list. A both category blocks the name on both sides. Renaming
  excludes its own id. The duplicate error carries the existing side.
- **Entry writes are side-aware.** A new expense or income requires an active
  category offered for its kind. On correction, the entry's stored category
  stays allowed even if archived or no longer offered; any other choice must
  be active and offered. New codes: `category-side-mismatch` and
  `invalid-category-side`.
- **Ledger API:** `addCategory(input)` and `updateCategory(id, input)` take
  `{ name, side }`; `renameCategory` is removed, not aliased. New reads:
  `listRecentCategories(kind)` (at most five), `categoryUsage(id)` (counts by
  kind), `listMissingSuggestedCategories()`, `addSuggestedCategories()`.
- **Types:** `SuggestedCategory` (`id`, `name`, `side`) types the seed list
  and the missing-suggestion read, so a suggestion is never mistaken for a
  ledger row. `EntryWriteOptions.allowArchivedCategoryId` becomes
  `allowStoredCategoryId`, since the exemption now covers side as well as
  archive; both update call sites change with it.
- **Recents are derived from entries**, newest by `date` then `id`, filtered
  to active and offered categories, deduped, capped at five. A both category
  is recent independently per side. A corrected date moves the category; a
  deleted entry removes it. No new stored state.
- **Picker:** recent chips plus the selected category when it is not recent,
  then an **All categories** disclosure. Expanded list is vertical, includes
  both categories, excludes other archived categories, and in correction
  includes the stored category. Opening focuses the selected or first option;
  Escape/trigger returns focus to the trigger; selecting focuses the selected
  chip.
- **Categories screen:** active groups Expenses, Income, Both, plus one
  Archived group so unarchive stays reachable. One add form with a side
  choice; each active group's add action presets that side and focuses the
  name field. Editing changes name and side; a side change that strands
  history shows a confirmation naming the count, then saves. The suggested
  action appears only when something is missing and reports how many it
  added.
- **Reports, income list, category entries, balances, and transfers do not
  change.** Side is never a read filter. A category with expense history stays
  in the home report after it stops being offered for expenses.
- **Fresh installs seed 13 categories** — the nine original expense starters
  and Salary, Freelance, Gifts, Other income. Existing ledgers gain nothing
  until the user runs **Add suggested categories**.

## Durable question — no stop-and-flag

The one one-way boundary is the backup format, and the product scope already
decided it; the north star already makes the versioned JSON backup the only
migration path. Nothing else here is expensive to reverse: the side field,
the inference rule, the recents derivation, the picker, the groups, and the
suggested action can change without rewriting entries or backups. The
scope's rule that a category's history may contradict its side is recorded as
an invariant, not reopened.

## Next gate

Slice Program Design (`to-spec`), then ticket breakdown. Read, in order:

1. `docs/architecture/north-star.md`
2. `docs/architecture/slices/slice-10-architecture.md`
3. `docs/product/slices/slice-10-scope.md`
4. `docs/architecture/slices/slice-01-architecture.md` (entries, seeding,
   write path)
5. `docs/architecture/slices/slice-04-architecture.md` (category name rules,
   archive-aware validation, Categories screen)
6. `docs/architecture/slices/slice-07-architecture.md` (income, shared form,
   spending invariants)
7. `docs/architecture/slices/slice-09-architecture.md` (remembered
   categories, form lifecycle)
8. `docs/feature-ideas.md` section C and section 8 (research and data risk)
9. `CONTEXT.md`

Suggested skills: `to-spec`, plus `prototype` if the picker's collapsed and
expanded states need a layout sanity check before the spec fixes markup.
`domain-modeling` only if a term shifts; this gate adds none.

## Open items for the spec

- Exact copy: duplicate message with the existing side, side-change warning,
  side-specific empty state, suggested-action label and status, Recent and All
  categories headings, archived-row side text.
- Exact picker markup and focus order, including how each option announces its
  side and what happens when the expanded list becomes empty.
- Exact Categories screen layout: group add actions, edit form placement,
  warning confirmation, and the 320px treatment.
- Whether the row action keeps the label "Rename" or becomes "Edit" now that it
  changes the side too.
- Ticket split suggestion: (1) domain side algebra + types + seed + backup v2
  and migration tests; (2) boot migration + category CRUD + uniqueness +
  entry-write validation; (3) recents/usage reads + picker + entry form;
  (4) Categories screen groups/edit/warning/suggested action; (5) slice
  acceptance tests and docs reconciliation. Reorder only if a dependency
  demands it.
- Test churn: `addCategory`/`renameCategory` call sites and every fixture that
  constructs a `Category` need the new field; `STARTER_CATEGORIES` becomes
  `SUGGESTED_CATEGORIES`.
- Take a fresh backup of the real ledger and restore it into a test copy before
  the migration work. The existing `.scratch/budget-backup.json` is from
  2026-12-12 and is gitignored; do not treat it as current.
- Verify a real pre-change v1 backup restores with the expected sides and that
  the home comparison is unchanged, including a category whose side changes.
- Do not add: merging/deleting/splitting categories, entry reclassification,
  nested categories, tags, editable suggestion packs, search/favourites/
  pinning/frequency ordering, a category on transfers, a new top-level screen,
  or changes to the home headline, comparison, income totals, balances,
  transfers, budgets, multi-currency, sync, or laptop layout.

## Repo state

- Docs-only gate: architecture doc, north-star reconciliation, this handoff.
- `master` is at the slice-10 scope commits; this gate does not push or deploy.
- Physical-phone checks remain unexercised; the single-tab assumption stands.
