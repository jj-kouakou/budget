# Slice 11 Tickets — Monthly category targets

- **Gate:** Ticket Breakdown (workflow step 6).
- **Status:** tickets defined 2026-12-30; built, reviewed, and closed out
  2026-12-30; deployed 2026-12-30.
- **Spec:** `docs/program-design/slices/slice-11-spec.md`.
- **Scope:** `docs/product/slices/slice-11-scope.md`.
- **Architecture:** `docs/architecture/slices/slice-11-architecture.md`.

Build order is dependency order, not spec order. Ticket 1 establishes the
target vocabulary and pure rules. Ticket 2 moves the backup boundary to v3
before any code can write a target, so a target is never exported under a v2
envelope. Ticket 3 adds target writes, and ticket 4 exposes target progress in
the read models. The two UI tracks start after those prerequisites: ticket 5
edits targets on Categories; ticket 6 shows progress on Home with the shared
formatter; ticket 7 shows progress on category detail. Ticket 8 proves the
slice.

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Target domain model and pure rules | none | data foundation |
| 2 | Backup v3 records and restores targets | 1 | data safety |
| 3 | Category target writes and preservation | 1, 2 | data foundation |
| 4 | Report target progress and targeted zero rows | 1, 3 | read model |
| 5 | Set and clear targets on the Categories form | 3 | category management |
| 6 | Shared progress formatter and Home target display | 4 | progress UI |
| 7 | Category detail target progress | 4, 6 | progress UI |
| 8 | Slice acceptance, manual verification, and docs | 1–7 | close-out |

Critical path: **1 → 2 → 3 → 4 → 6 → 7 → 8**, with **5** able to run after 3
alongside ticket 4. Ticket 7 depends on ticket 6 only because ticket 6 creates
the shared formatter; the two screens themselves do not otherwise share files.

No ticket changes a route, `SCHEMA_VERSION`, or a Dexie table/index. Ticket 2
is the only ticket that changes `BACKUP_SCHEMA_VERSION`. No ticket writes an
entry or changes an existing report total, balance, income, or transfer path.

---

## 1. Target domain model and pure rules

**Goal:** The domain represents an optional monthly target on a category and
exposes one pure module for target validity, visibility, and progress. No
screen, write path, or backup path uses it yet; existing behavior is
unchanged because the new category property is optional.

**Blocked by:** none — can start immediately.

**Spec:** §5.1–5.2, §8.2.

**Files:** `src/domain/types.ts`, `src/domain/targets.ts` (new),
`src/domain/targets.test.ts` (new).

**Build**

- Add `TargetProgress { targetMinor: number; remainingMinor: number }` to
  `domain/types`.
- Add `monthlyTargetMinor?: number` to `Category` in `domain/types`; keep it
  optional everywhere.
- Create `domain/targets.ts` with exactly the §5.2 surface:
  - `isValidMonthlyTarget(value: unknown): value is number`;
  - `visibleExpenseTarget(category: Category | undefined): number | undefined`;
  - `targetProgressFor(targetMinor: number | undefined, spentMinor: number):
    TargetProgress | undefined`.
- `isValidMonthlyTarget` accepts only safe integers greater than zero.
- `visibleExpenseTarget` returns the stored target only for an existing,
  non-archived, expense-capable category; otherwise `undefined`.
- `targetProgressFor` returns `undefined` for no target; otherwise
  `remainingMinor = targetMinor - spentMinor`, where zero is remaining and
  negative is over.
- The module imports no Dexie and does not mutate inputs.
- Do not change any ledger write, report, backup, or screen yet.

**Tests** — Spec §8.2:

1. `isValidMonthlyTarget` returns true for positive safe integers and false for
   zero, negative, fractional, NaN, Infinity, strings, null, and undefined.
2. `visibleExpenseTarget` returns the target for active Expense and Both rows,
   and undefined for Income-only, archived, missing, and target-less rows.
3. `targetProgressFor` returns undefined for no target and exact literals for
   remaining positive, zero, and negative.
4. Existing domain, ledger, backup, and screen tests still pass with the
   optional property.

**Acceptance**

- [x] `domain/targets.ts` has no Dexie or React import and matches §5.2.
- [x] `Category` and `TargetProgress` types match §5.1.
- [x] No existing runtime behavior or fixture changed.
- [x] `npm test` and `npm run typecheck` pass.

---

## 2. Backup v3 records and restores targets

**Goal:** A backup written after this ticket is schema version 3 and carries
each category’s optional target. A pre-change v2 backup still restores with no
targets. An invalid target is damaged data, and an older app refuses a v3 file
with its existing newer-version message.

**Blocked by:** 1.

**Spec:** §4.6, §5.6, §7 backup rows, §8.5, §8.7 backup test changes.

**Files:** `src/domain/backup.ts`, `src/domain/backup.test.ts`,
`src/data/ledger.test.ts` (backup-version assertions),
`src/app/screens/BackupScreen.test.tsx` if its fixtures assert version.

**Build**

- Set `BACKUP_SCHEMA_VERSION = 3`.
- Add `MIGRATIONS[2] = migrateV2ToV3`, where `migrateV2ToV3(data)` returns
  `data` unchanged. Do not strip or synthesize targets.
- Update `parseCategory`:
  - keep existing `id`, `name`, `side`, and `archived` validation;
  - if `monthlyTargetMinor !== undefined`, validate it with
    `isValidMonthlyTarget` from `domain/targets`; invalid is `damaged`;
  - include the property on the returned `Category` only when present;
  - absent property returns a category without the property.
- Leave `createBackupFile`, `readBackupData`, `restoreBackup`, and
  `ledgerBackup` structurally unchanged; category rows already carry the
  optional property.
- Keep backup sorting by category id.
- Update existing backup version assertions from 2 to 3 and newer-version
  cases from 3 to 4. Keep v2 fixtures valid; do not delete tests.

**Tests** — Spec §8.5 and §8.7:

1. A v1 fixture without sides still infers sides and ends at schema version 3
   with no targets.
2. A v2 fixture without targets restores with no target properties.
3. A v3 fixture with targets round-trips through `createBackupFile` /
   `serializeBackup` / `parseBackupFile` with exact values.
4. A v3 category without a target parses and restores without the property.
5. A v3 category with zero, negative, fractional, NaN, Infinity, or non-number
   target reports `damaged`.
6. A v4 file reports `newer-version`.
7. `createBackupFile` writes `schemaVersion: 3` and sorts categories by id.
8. Backup flow: export v3, restore, and assert targets; restore a v2 fixture
   and assert no targets; read/restore through `Ledger` preserves target.
9. Existing v2 backup tests remain green after version fixture updates.

**Acceptance**

- [x] `BACKUP_SCHEMA_VERSION` is `3`; v2 backups restore without targets.
- [x] v3 target values round-trip exactly; invalid targets are `damaged`.
- [x] A v4 file reports `newer-version`; older apps would refuse v3 with the
      same mechanism.
- [x] No target can be written into a v2 envelope by the new app.
- [x] `npm test` and `npm run typecheck` pass.

---

## 3. Category target writes and preservation

**Goal:** Adding and editing categories accepts, validates, changes, clears,
and preserves monthly targets according to the spec. Targets are stored on the
category row only; hidden targets survive archive and Income-side changes.

**Blocked by:** 1, 2.

**Spec:** §4.2–4.3, §5.3–5.4, §7 target-write rows, §8.3.

**Files:** `src/data/ledgerShared.ts`, `src/data/ledgerCategories.ts`,
`src/data/ledger.ts` (re-export check only), `src/data/ledger.test.ts`.

**Build**

- Add `monthlyTargetMinor?: number | null` to `CategoryInput` with the §5.3
  semantics: omitted preserves on update; `null` clears; number sets.
- Add `invalid-category-target` and `category-target-not-allowed` to
  `LedgerErrorCode`; exact messages in §5.3.
- In `ledgerCategories`, add the private target validator over
  `isValidMonthlyTarget`.
- `addCategory(input)`:
  - validate name and side as today;
  - `undefined`/`null` target means no target;
  - any other value validates via `isValidMonthlyTarget` and requires
    `sideOffers(input.side, 'expense')`;
  - uniqueness unchanged;
  - add the category row with `monthlyTargetMinor` only when supplied.
- `updateCategory(id, input)`:
  - read row; validate name and side;
  - resolve next target: `undefined` preserves `row.monthlyTargetMinor`
    (visible or hidden); `null` clears; number validates and requires
    expense-capable resulting side;
  - uniqueness unchanged;
  - build a normalized `Category` and write it with `db.categories.put` so a
    cleared target removes the optional property; preserve `archived`.
- `setCategoryArchived` remains an update of `archived` only; do not write a
  target.
- `listCategories` and `listRecentCategories` keep their signatures/order and
  return the target property as stored.
- Existing callers that omit `monthlyTargetMinor` continue to compile and work.

**Tests** — Spec §8.3:

1. `addCategory` with a positive target stores and returns the exact value.
2. `addCategory` without a target returns a row with no target property.
3. `addCategory` on Income with a target rejects
   `category-target-not-allowed`; without target succeeds.
4. Invalid targets reject `invalid-category-target`.
5. `updateCategory` with a number sets it; `null` clears and removes the
   property; `undefined` preserves visible and hidden targets.
6. Expense→Income with `monthlyTargetMinor` omitted preserves a hidden target;
   changing back to Expense with omitted makes it visible again.
7. Explicit target on an Income side rejects `category-target-not-allowed`;
   `null` on Income clears a hidden target.
8. Name-only edit preserves target; duplicate/uniqueness and existing errors
   stay green.
9. `setCategoryArchived` preserves target; `listCategories` ordering and
   fields remain unchanged.
10. Existing category tests that omit the new field remain green.

**Acceptance**

- [x] Add/update semantics match §5.4 exactly.
- [x] Clearing removes the property; archive/side changes preserve hidden
      targets.
- [x] Invalid targets and Income-side explicit targets produce the exact
      error codes.
- [x] No entry is read or written by category writes.
- [x] `npm test` and `npm run typecheck` pass.

---

## 4. Report target progress and targeted zero rows

**Goal:** `monthSummary` rows carry optional target progress for visible
targets and include active targeted categories even at zero spending.
`categoryEntries` carries optional target progress. Totals, previous-month
values, ordering, and untargeted row shapes stay unchanged.

**Blocked by:** 1, 3.

**Spec:** §4.4–4.5, §5.5, §7 report rows, §8.4.

**Files:** `src/data/ledgerShared.ts`, `src/data/ledgerReports.ts`,
`src/data/ledger.test.ts`.

**Build**

- Add optional `target?: TargetProgress` to `CategorySpend` and
  `CategoryEntries` in `ledgerShared`; import `TargetProgress` from
  `domain/types`.
- `monthSummary(month)`:
  - keep current/previous entry reads and `expenseTotals` unchanged;
  - read all categories once into a map;
  - build the id set from current totals, previous totals, and active
    categories with `visibleExpenseTarget(category) !== undefined`;
  - for each row, attach `targetProgressFor(visibleExpenseTarget(category),
    amountMinor)` only when defined; otherwise omit the `target` key;
  - do not attach a target to uncategorized rows;
  - keep existing name fallback, `compareSummaryRows`, `totalMinor`,
    `previousMonth`, and `previousMonthHasSpending` behavior.
- `categoryEntries(month, categoryId)`:
  - keep existing expense filter, ordering, account lookup, and name fallback;
  - compute `totalMinor` before attaching target;
  - attach `targetProgressFor(visibleExpenseTarget(category), totalMinor)` when
    defined; omit otherwise;
  - uncategorized and missing categories have no target.
- No screen reads/uses the new target fields yet; do not change UI files.

**Tests** — Spec §8.4:

1. `monthSummary` attaches exact `TargetProgress` for active Expense and Both
   categories; Both counts expenses only.
2. Targeted zero-spend category appears with amount 0, previous 0, target
   progress; untargeted zero-spend category does not appear.
3. Archived and Income-only categories omit `target` even with stored target
   and history.
4. Previous-month amounts, `totalMinor`, `previousMonthHasSpending`, and
   ordering remain unchanged; untargeted rows have no `target` key and match
   pre-slice equality.
5. Under/equal/over remaining values are exact; no target yields no key.
6. `categoryEntries` attaches target with and without entries; uncategorized
   and hidden targets omit it; existing entries/total unchanged.
7. All existing report tests remain green.

**Acceptance**

- [x] `monthSummary` target progress matches §5.5 and includes targeted zero
      rows only.
- [x] `categoryEntries` target progress matches §5.5.
- [x] Totals, previous values, ordering, and untargeted row shapes are
      unchanged.
- [x] No target visibility logic is duplicated in screens.
- [x] `npm test` and `npm run typecheck` pass.

---

## 5. Set and clear targets on the Categories form

**Goal:** CategoriesScreen lets the owner set, change, and clear a monthly
target on Expense/Both categories, hides the field for Income, validates input
with exact copy, and preserves hidden targets across name/side edits and the
side-change warning.

**Blocked by:** 3.

**Spec:** §4.2–4.3, §6.2, §6.5, §7 target-form rows, §8.6 Categories, §11.

**Files:** `src/app/screens/CategoriesScreen.tsx`,
`src/app/screens/CategoriesScreen.test.tsx`.

**Build**

- Add `settings = useLiveQuery(() => ledger.getSettings(), [ledger])`; include
  `settings === undefined` in the loading gate.
- Import `formatAmountInput` and `parseAmount` from `domain/money`.
- Add the local `parseTargetInput(value, exponent)` helper exactly as §6.2.
- Add `addTarget` and `editTarget` state; initialize edit target from
  `formatAmountInput(category.monthlyTargetMinor, settings.currencyExponent)`
  or blank; clear on cancel and on add success.
- Add form:
  - show **Monthly target (optional)** only when
    `sideOffers(addSide, 'expense')`;
  - label/input id exactly per §6.2 and §6.5;
  - retain text when side switches; omit target for Income;
  - parse on submit; invalid shows `Enter a positive monthly target.` and
    does not call ledger;
  - success clears name and target, keeps side, focuses name.
- Edit form:
  - extend `CategoryEditPanel` with target value/change props; show field only
    when `sideOffers(editSide, 'expense')`;
  - use the unique edit accessible name from §6.5;
  - resolve `CategoryInput` once: blank on expense side → `null`; valid number
    → number; Income side → omit `monthlyTargetMinor` to preserve hidden
    target;
  - pass the same resolved input to direct `updateCategory` or into
    `warning.input` for side-change confirmation;
  - add error mapping for `invalid-category-target` and
    `category-target-not-allowed` with exact copy.
- Keep the existing warning copy, grouping, archive, suggested action, stale
  row handling, and row actions unchanged.
- Do not add target display to category rows; no new route.

**Tests** — Spec §8.6 Categories:

1. Add target field appears for Expenses and Both, absent for Income;
   switching sides hides/shows it and retains text.
2. Add valid target stores it and clears target/name; blank adds no target;
   invalid input shows the exact error and does not call ledger.
3. Edit initializes target formatted with currency exponent; blank clears;
   valid changes; invalid shows error.
4. Editing name/side on Income with a hidden target omits target and preserves
   it; switching back shows it.
5. Side-change warning carries target semantics; Cancel keeps draft; Save
   anyway applies.
6. Existing grouping, side, archive, suggested action, and stale-row tests
   stay green.

**Acceptance**

- [x] Add/edit target field visibility and copy match §6.2 and §6.5.
- [x] Blank/clear/preserve semantics reach the ledger correctly.
- [x] Invalid input never calls the ledger; ledger errors map to exact copy.
- [x] Hidden targets survive name/side edits and warning confirmation.
- [x] Existing Categories behavior is unchanged.
- [x] `npm test` and `npm run typecheck` pass.

---

## 6. Shared progress formatter and Home target display

**Goal:** Home shows target progress on targeted category rows in both
comparison and current-only variants, using one shared formatter; targeted
zero-spend rows are tappable; untargeted rows and the headline are unchanged.

**Blocked by:** 4.

**Spec:** §4.4 step 9, §6.1, §6.3, §6.5, §6.6, §7 Home rows, §8.6 Home.

**Files:** `src/app/targetProgress.ts` (new),
`src/app/screens/HomeScreen.tsx`, `src/app/screens/HomeScreen.test.tsx`,
`src/styles.css`.

**Build**

- Create `app/targetProgress.ts` with `TargetProgressCopy` and
  `targetProgressCopy(target, currency, exponent)` exactly as §6.1:
  - visible `Target {target} · {amount} remaining` or `... over`;
  - accessible `target {target}, {amount} remaining` or `... over`;
  - `isOver = remainingMinor < 0`.
- HomeScreen:
  - for each row, compute `targetCopy` only when `row.target` exists;
  - render `<span className="target-progress">{targetCopy.visible}</span>` as
    the last child of the row button in both comparison and current-only
    variants;
  - append `, ${targetCopy.accessible}` to the existing `aria-label` only
    when target exists; preserve existing names exactly otherwise;
  - set `tappable = row.amountMinor > 0 || row.target !== undefined`;
  - keep `homeBreakdown`, `Spent`, month controls, previous column, and empty
    state logic otherwise unchanged.
- Add `.target-progress` styling per §6.6; make comparison target span span all
  columns and current-only rows wrap without horizontal scroll; no colour-only
  status.
- Do not change CategoryEntriesScreen yet (ticket 7).

**Tests** — Spec §8.6 Home and formatter:

1. `targetProgressCopy` exact visible/accessible output for remaining, zero,
   and over, including `isOver`.
2. Targeted rows in comparison and current-only variants show exact visible
   text and append exact accessible fragment.
3. Targeted zero-spend row appears, is tappable, and navigates to category
   detail; untargeted zero row behavior stays.
4. Untargeted rows, headline, previous column, and existing accessible names
   unchanged.
5. All existing Home tests stay green with fixtures lacking targets.

**Acceptance**

- [x] One shared formatter produces exact copy from §6.1.
- [x] Home shows target progress for both list variants and target zero rows.
- [x] Untargeted rows and all existing report numbers are unchanged.
- [x] 320px layout has no horizontal scroll in tests/styles.
- [x] `npm test` and `npm run typecheck` pass.

---

## 7. Category detail target progress

**Goal:** Category detail shows the same target progress above its entries
when the ledger returns a target, while leaving entries, empty state, and
navigation unchanged.

**Blocked by:** 4, 6.

**Spec:** §4.5, §6.4, §7 category-detail rows, §8.6 CategoryEntries.

**Files:** `src/app/screens/CategoryEntriesScreen.tsx`,
`src/app/screens/CategoryEntriesScreen.test.tsx`.

**Build**

- Import `targetProgressCopy`.
- After the existing `Spent` paragraph and before the empty/list branch, render
  `<p className="target-progress">{copy.visible}</p>` when `entries.target` is
  defined.
- Use the shared `.target-progress` styles; no new layout.
- Do not change row markup, entry list, empty state, Back button, or target
  derivation.

**Tests** — Spec §8.6 CategoryEntries:

1. Targeted category shows exact progress text above its entries.
2. Untargeted, archived, and Income-hidden categories show no target line.
3. Target with no entries shows target progress plus existing empty message.
4. Existing entry list, back, and not-found behavior stay green.

**Acceptance**

- [x] Target progress appears only when `entries.target` exists.
- [x] Copy matches the shared formatter and Home.
- [x] Entry list, empty state, back navigation, and accessibility remain
      unchanged.
- [x] `npm test` and `npm run typecheck` pass.

---

## 8. Slice acceptance, manual verification, and docs

**Goal:** Prove the slice end to end: target setup/clear, Home and category
detail progress, hidden target preservation, archive/side changes, backup v3
and v2 restore, and 320px layout. Record manual evidence and limits, and
reconcile docs with what was built.

**Blocked by:** 1–7.

**Spec:** §8, §9, §10, §11; `docs/product/slices/slice-11-scope.md`.

**Files:** cross-track test files, `docs/agents/slice-11-build-handoff.md`
(new), `docs/product/backlog.md`, and slice spec/architecture only if a
divergence is found.

**Build**

- Add/check the cross-track cases not fully covered by one ticket:
  1. Create an Expense and Both category, set targets, add expense/income
     entries, verify Home and category detail progress and expense-only
     counting.
  2. Clear target, verify both screens remove progress and untargeted rows
     return to old shape.
  3. Archive/unarchive and Expense→Income→Expense preserve/restore hidden
     target; name-only edit on Income preserves it.
  4. Backup v3 export/restore keeps targets; v2 restore has no targets;
     invalid target backup reports damaged; v4 newer-version.
  5. Targeted zero-spend row appears/tappable; untargeted zero rows remain
     omitted.
  6. Quick-add expense/income flow remains unchanged.
- Run Spec §9 manual verification at 320px and a wider phone width; check
  keyboard/focus and accessible names; no real screen reader required unless
  available, and record the limit if not.
- Record manual evidence, limits, and any divergence in
  `docs/agents/slice-11-build-handoff.md`.
- Update `docs/product/backlog.md` only at close-out; leave slice 11 in
  progress until ticket 8 passes.
- Update spec/architecture only where the build actually diverged; do not
  rewrite them for incidental choices.

**Tests / checks**

1. `npm test`, `npm run typecheck`, `npm run build`.
2. All ticket tests and existing suites green.
3. Cross-track backup/test cases listed above.
4. Browser manual verification of Categories, Home, category detail, backup,
   and 320px layout.

**Acceptance**

- [x] Tickets 1–7 pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [x] Target setup/clear, Home/detail progress, hidden target preservation,
      and backup v3/v2 restore are covered by tests.
- [x] 320px has no horizontal scroll; quick-add path is unchanged.
- [x] `docs/agents/slice-11-build-handoff.md` records manual evidence and
      limits.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `3`.
- [x] No deploy until ticket 8 passes.

---

## Existing tests that must change

| Existing test / assertion | File | Ticket | Becomes |
|---|---|---|---|
| Backup envelope version `2` assertions | `src/domain/backup.test.ts`, `src/data/ledger.test.ts`, `src/app/screens/BackupScreen.test.tsx` | 2 | Version `3`; v2 fixtures remain valid and restore without targets |
| Newer-version case uses version `3` | `src/domain/backup.test.ts`, `src/app/screens/BackupScreen.test.tsx` | 2 | Version `4` |
| Category/backup fixtures with no target | existing suites | 1–4 | Remain valid unchanged; add target fixtures only for new cases |
| Category add/edit tests | `src/app/screens/CategoriesScreen.test.tsx` | 5 | Add target field/visibility/clear/preserve cases; existing fields/copy stay |
| Home exact accessible names | `src/app/screens/HomeScreen.test.tsx` | 6 | Preserve existing names when no target; add target suffix cases |
| Category detail tests | `src/app/screens/CategoryEntriesScreen.test.tsx` | 7 | Add target progress/no-target cases; existing rows/empty state stay |
| Any test asserting `MonthSummary`/`CategoryEntries` exact shape | `src/data/ledger.test.ts`, screen tests | 4 | Remain green with no target key when no target; add optional target key only for targeted fixtures |

No test is deleted without a replacement at the same seam. No existing
assertion is re-pinned to incidental behavior.

---

## Boundary decisions

1. **Target property is optional from ticket 1.** There is no expand–contract
   cutover like slice 10’s required side: existing rows and fixtures without
   `monthlyTargetMinor` mean no target and remain valid. Ticket 1 can land
   without touching writes or screens.
2. **Backup v3 lands in ticket 2 before any target write or UI in tickets 3–7.**
   This preserves the scope’s compatibility boundary: no code path can put a
   target into a v2 envelope. The no-op v2 → v3 migration is the smallest safe
   implementation.
3. **Report read models land in ticket 4 before progress UI.** Home and
   category detail consume `TargetProgress` from `Ledger`; neither screen
   resolves category visibility or required arithmetic. This keeps the
   deletion-test seam intact.
4. **Category form target input (5) is independent of reports (4).** Both need
   ticket 3; after 3 they can be built in parallel. Ticket 5 does not touch
   `ledgerReports`; ticket 4 does not touch CategoriesScreen.
5. **Home formatter (6) and category detail (7) are separate for session size.**
   Ticket 6 creates the shared formatter so Home is user-visible on its own;
   ticket 7 reuses it. If a build session is short, merge 6 and 7; they share
   only `app/targetProgress`.
6. **No target visibility arithmetic in screens.** `visibleExpenseTarget` and
   `targetProgressFor` live in `domain/targets` and are used by writes, reports,
   and backup; screens only format the returned `TargetProgress`.
7. **No schema/Dexie change.** `SCHEMA_VERSION` remains 1; no table/index/boot
   migration. If a build finds a reason to change storage beyond the optional
   category property, stop and revisit the architecture.
8. **No new route or dependency.** Targets are edited on the existing category
   form and displayed on existing Home/category-detail routes. No prototype is
   needed.

## Slice close-out checklist

- [x] All eight tickets pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` are green.
- [x] Architecture, spec, and tickets reflect what was built.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `3`.
- [x] `docs/product/backlog.md` marks slice 11 done and records the next step.
- [x] `docs/agents/slice-11-build-handoff.md` records build/manual evidence
      and limits.
- [x] No deploy until ticket 8 passes.
