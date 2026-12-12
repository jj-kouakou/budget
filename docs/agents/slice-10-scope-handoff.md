# Handoff — Slice 10 Scope

## Gate

Slice scoping (workflow step 3) for slice 10 — complete. The gate re-checked
the backlog order and kept slice 10 next. No reordering; the user did not need
to decide a shift. Slice 10 is in progress; the next gate is architecture.

## Artifacts

- `docs/product/slices/slice-10-scope.md` — new, user-facing scope only.
- `docs/product/backlog.md` — slice 10 marked `In progress — scoped
  2026-12-12`; the order rationale records this gate.
- `CONTEXT.md` — category side and the expense, income, both, suggested, and
  recent category terms.
- This handoff.

## Repository state

- Scope doc: `86719d9` — `docs: scope slice 10 category sides`.
- Status move: `f5a4e6a` — `docs: open slice 10`.
- `master` is ahead of `origin/master` by the status and handoff commits;
  this gate does not push or deploy.

## Priority check (wayfinder)

**Destination:** the user can use the app as their only ledger — log in
seconds, see this month by category, trust the number, and keep the ledger
safe.

**Next slice on the backlog was 10 — Separate expense and income categories.**
The check found no reason to reorder.

Evidence:

- The ledger is complete and live. Slices 6–9 are merged, pushed, and deployed;
  `master` equals `origin/master` at `2736478`. Slice 5's real-data comparison
  now passes, so no validation is blocking new work.
- The shared category list is the remaining user-facing gap. Adding “Salary”
  today still puts it in the expense picker; adding more expense categories
  still puts them in income. The real ledger already has income entries filed
  under a category that expenses also use, so migration by inference is not
  hypothetical.
- Slice 9 deliberately deferred recent-first ordering and an “All categories”
  picker to this slice. Adding the suggested sets without that scaling would
  make the quick-add flow worse, not better.
- No higher-priority gap appears in the vision or the research. Budgets,
  reports, search, and recent activity are lower-value than fixing the
  category list that both entry flows use.

**Result: slice 10 remains next.** No release blocker.

## Scope decisions made

- **Every category has one side: Expenses, Income, or Both.** Expense forms
  offer expenses and both-categories; income forms offer income and
  both-categories; transfers still have no category.
- **The Categories screen groups Expenses, Income, and Both.** A both-category
  appears once, under Both, and is offered in both pickers.
- **Adding and renaming choose a side.** A name is unique within a list; the
  same name can exist once on each side. A both-category counts in both, so it
  cannot reuse a name used on either side.
- **Existing categories migrate by use.** Expense-only → Expenses;
  income-only → Income; both → Both. An unused original starter becomes
  Expenses; any other unused category becomes Both. No entry is rewritten and
  every id, name, and history label stays.
  This refines the research note's “unused → both”: the real ledger has an
  unused original starter, and putting Housing in the income picker would
  recreate the pollution this slice removes. The exception for user-created
  unused categories keeps them from being hidden.
- **Changing a category's side warns when history still uses the removed side.**
  Those entries keep their label and remain in their list and report; the
  category stops being offered for new entries on that side. A category with
  expense history stays in the home report even if it is no longer an expense
  category.
- **Archiving hides a category from its side(s); unarchiving returns it.**
  History stays throughout. A both-category archived while Both stays hidden
  from both.
- **Correcting an old entry shows its saved category even if the side changed.**
  The rest of the choices follow the entry's side.
- **New installs seed two sets.** Expense: the current nine starters. Income:
  Salary, Freelance, Gifts, Other income.
- **Existing ledgers get an additive suggested-category action.** It adds only
  missing suggestions, can be run again safely, skips renamed or archived
  suggestions and name collisions, and never unarchives or changes an existing
  category.
- **The picker shows up to five recent categories per side, then All
  categories.** Recent is derived from use for that side. The last-used
  category is preselected only if it is active and valid for that side. All
  categories is the complete active list for the side, including
  both-categories; no search, favourites, or manual order.
- **A backup includes each category's side.** An old backup restores with
  sides inferred from its entries; a new backup is refused by an older app with
  its existing newer-version message.
- **No change to the home report, income list, balances, or transfers.**
  Spending stays expense-only, and category history is never filtered by side.
- **The phone layout, offline behaviour, and quick-add budget stay.** No
  horizontal scroll at 320px; screen-reader labels cover the side, the recent
  group, and All categories.

## Deliberately out of this slice

- Merging, deleting, or splitting categories.
- Automatic reclassification or rewriting of past entries.
- Nested categories, subcategories, tags, or labels.
- Editable suggested lists, custom starter packs, or bulk import.
- Search, favourites, pinning, frequency ordering, or manual ordering in All
  categories.
- Any category on transfers.
- Changes to the home headline, comparison shape, income totals, balances, or
  transfers.
- A new top-level screen.
- Budgets, envelopes, multi-currency, sync, sharing, or laptop layout.

## Next gate

Slice 10 Architecture — read, in order:

1. `docs/architecture/north-star.md`
2. `docs/architecture/slices/slice-09-architecture.md` (latest slice)
3. `docs/architecture/slices/slice-01-architecture.md` (categories and the
   entry write path)
4. `docs/architecture/slices/slice-04-architecture.md` (category management)
5. `docs/architecture/slices/slice-07-architecture.md` (income)
6. `docs/architecture/slices/slice-02-architecture.md` (correction and entry
   display)
7. `docs/product/slices/slice-10-scope.md`
8. `docs/feature-ideas.md` section C (category-kind research)

The architecture gate must decide:

- `Category.kind` values (`expense`, `income`, `both`), whether old rows get a
  stored kind or are treated as `both` until migrated, and the idempotent
  migration. The research says no Dexie version bump is needed because `kind`
  is not indexed; confirm that against the current schema.
- `BACKUP_SCHEMA_VERSION` 2 and the v1 → v2 inference, including the unused
  original-starter exception. An old app must refuse a v2 file with the
  existing newer-version message.
- Seed ids and names for the income starter set, the additive suggested-
  category action, and how it detects renamed/archived suggestions and name
  collisions.
- The Categories screen groups, add/edit side control, and uniqueness scoped
  by side.
- The picker's recent query per side, the five-item bound, and the All
  categories list. The last-used settings from slice 9 must preselect only when
  the category is active and valid for the side.
- Reports and lists must not filter history by kind. An expense entry whose
  category became income-only must still appear in the home report and its
  category entries; an income entry whose category became expense-only must
  still appear in income history.
- The existing `lastExpenseCategoryId` / `lastIncomeCategoryId` settings are
  device-only and absent from backups; keep them working across the migration.

Reconcile the north-star's “category seed list is deliberately left open”
wording and any category-model language with the nine fixed starters and the
new sides. Update `CONTEXT.md` only if the architecture finds a term it
changes; the scope already defines the user-facing terms.

## Open items carried forward

- A real backup exported 2026-12-12 is at `.scratch/budget-backup.json`
  (gitignored). Take a fresh backup and restore it into a test copy before the
  migration work; the real ledger must not be the first restore.
- The backup format changes in this slice. Old v1 backups must keep restoring,
  and the new v2 backup must be refused by an old cached app.
- Slice 9's remembered-category settings are device-only and must survive the
  migration without preselecting a category that is no longer valid.
- A follow-up re-check on 2026-12-12 re-read the vision, backlog, and north
  star against the real ledger (111 entries; both income entries filed under
  `Other`, which expenses also use) and found no reason to reorder. Slice 10
  moved to in progress; the scope doc is unchanged.
- Physical-phone checks remain unexercised.
- Single-tab assumption; no cross-tab coordination.
- The scope's unused-original-starter rule diverges from the research note's
  “unused → both”; the reason is recorded above and must carry into the
  architecture and spec.
