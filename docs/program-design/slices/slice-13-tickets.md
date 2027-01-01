# Slice 13 Tickets — See every entry on an account

- **Gate:** Ticket Breakdown (workflow step 6).
- **Status:** tickets defined 2027-01-01; built, reviewed, and closed out
  2027-01-01; deployed 2027-01-01.
- **Spec:** `docs/program-design/slices/slice-13-spec.md`.
- **Scope:** `docs/product/slices/slice-13-scope.md`.
- **Architecture:** `docs/architecture/slices/slice-13-architecture.md`.

Build order is dependency order, not spec order. Ticket 1 establishes the
ledger read model (`accountEffects`, `listAccountBalances` refactor,
`accountEntries`) with no UI. Ticket 2 establishes the account route,
navigation metadata, and `returnFromEntryForm` independently of the ledger and
can run alongside ticket 1. Ticket 3 delivers the account view itself
(`AccountEntriesScreen`, shared balance/copy helpers, `App` route switch, list
CSS, and tests), so the new route renders a real screen in one vertical step.
Tickets 4 and 5 can then run in parallel: ticket 4 adds the Accounts open
button and the Accounts→account flow; ticket 5 wires entry correction returns
back to an account-origin list. Ticket 6 proves the whole slice end to end,
runs manual verification, and records the build handoff.

| # | Ticket | Blocked by | Track |
|---|---|---|---|
| 1 | Account entries read model and shared balance effects | none | ledger |
| 2 | Account route, navigation metadata, and entry-form return helper | none | routing/navigation |
| 3 | Account entries screen, shared copy helpers, and App route | 1, 2 | account view |
| 4 | Accounts open button and Accounts→account flow | 2, 3 | accounts entry |
| 5 | Entry correction returns to an account-origin list | 2, 3 | correction return |
| 6 | Slice acceptance, manual verification, and docs | 1–5 | close-out |

Critical path: **1 → 3 → 4 → 6** and **2 → 3 → 5 → 6**. Tickets **1** and **2**
can run in parallel; tickets **4** and **5** can run in parallel after ticket
3. Ticket 5's tests open the account view by deep link `#/accounts/<id>`, so it
does not need ticket 4's Accounts open button; ticket 4 proves the Accounts
entry point, and ticket 6 proves the complete Accounts→account→entry→return
flow.

No ticket changes an existing route shape, `SCHEMA_VERSION` (`1`),
`BACKUP_SCHEMA_VERSION` (`3`), a Dexie table/index, ledger write behavior,
settings, backup data, or screen content/copy beyond the account view, the
Accounts open button, and the shared balance/copy helpers in the spec. No
ticket adds a dependency, search/filter, notes, statement import,
reconciliation, global list, or visual restyle.

---

## 1. Account entries read model and shared balance effects

**Goal:** One pure effect helper and one read model give the account view its
name, type, ledger-signed balance, and movement rows. `listAccountBalances`
uses the same helper with identical output, so the two balances cannot drift.
No UI changes.

**Blocked by:** none — can start immediately.

**Spec:** §5.3–5.5, §8.1, §8.4, §10 balance/read-model invariants, §11
effect/read-model rows.

**Files:** `src/data/ledgerShared.ts`, `src/data/ledger.ts`,
`src/data/ledgerAccounts.ts`, `src/data/ledger.test.ts`.

**Build**

- `data/ledgerShared.ts`:
  - add `AccountEntryKind = 'expense' | 'income' | 'transfer'`;
  - add `AccountEntryDirection = 'out' | 'in'`;
  - add `AccountEntryListItem`, `AccountEntries`, and `AccountEffect` exactly
    as §5.3;
  - add pure `accountEffects(entry)` with opening/expense/income/transfer
    cases and the exhaustive `never` default;
  - add `accountEntries(accountId: string): Promise<AccountEntries | null>`
    to `Ledger`.
- `data/ledger.ts`: re-export `AccountEffect`, `AccountEntries`,
  `AccountEntryDirection`, `AccountEntryKind`, and `AccountEntryListItem`.
- `data/ledgerAccounts.ts`:
  - import the new types/helper and `Account`, `Category`, `Entry`,
    `UNCATEGORIZED_LABEL`;
  - refactor `listAccountBalances` onto `accountEffects(entry)` exactly as
    §5.4, keeping `knownAccountIds` filtering, opening sums,
    `hasOpeningBalance`, `0` normalization, and output order;
  - implement `accountEntries(accountId)` exactly as §5.5: read transaction
    over accounts/entries/categories, null for missing account, balance sums
    all effects including openings, rows exclude openings, direction rules,
    date desc then id desc, `bulkGet` category/counterparty resolution,
    `Uncategorized`/`Unknown account` fallbacks, `0` normalization;
  - no write path, index, table, cache, or settings change.
- No UI, route, navigation, or style files change in this ticket.

**Tests** — Spec §8.4:

1. `accountEntries('missing')` returns `null`.
2. Mixed fixture with expense, income, transfer source/destination, and
   opening: returns name/type, rows exclude opening, transfer appears on each
   side with the right direction/counterparty, and `balanceMinor` equals the
   matching `listAccountBalances()` row.
3. Category resolution: current name, archived category kept, renamed category
   current name, missing/undefined category → `UNCATEGORIZED_LABEL`.
4. Counterparty resolution: name/type; missing `toAccountId` → `''`; unknown
   account → `'Unknown account'`/type `null`.
5. Ordering: date descending then id descending across multiple months
   (fixture ids prove tie-break).
6. Empty account → `rows: []`, `balanceMinor: 0`; opening-only account →
   `rows: []`, `balanceMinor` equal to opening.
7. Self-transfer raw row appears once as `out` and nets zero.
8. Read-only check: accounts, entries, categories, and settings unchanged
   before/after `accountEntries`.
9. Shared-rule regression: for every account after opening + expense + income
   + transfer, `accountEntries(id).balanceMinor` equals
   `listAccountBalances()` balance.
10. All existing `account balances` tests pass unchanged after the refactor.

**Acceptance**

- [x] `accountEffects` is the single effect helper used by both
      `listAccountBalances` and `accountEntries`.
- [x] `accountEntries` matches §5.3/§5.5 types, null handling, direction,
      ordering, name resolution, and balance equality.
- [x] Existing balance behavior/output is unchanged.
- [x] No route, UI, style, schema, backup, or settings change.
- [x] `npm test` and `npm run typecheck` pass.

---

## 2. Account route, navigation metadata, and entry-form return helper

**Goal:** Add the account route and its hash parsing/formatting, route
metadata, and `returnFromEntryForm` to the navigation seam. No UI changes; the
route is ready for the screen and Accounts open button in later tickets.

**Blocked by:** none — can start immediately; runs parallel to ticket 1.

**Spec:** §5.1–5.2, §8.2–8.3, §10 route/navigation invariants, §11
route/navigation rows.

**Files:** `src/app/router.ts`, `src/app/navigation.ts`,
`src/app/router.test.ts`, `src/app/navigation.test.ts`.

**Build**

- `app/router.ts`:
  - add `{ name: 'account'; accountId: string }` to `Route`;
  - use shared `parsePathSegment(path, prefix)` exactly as §5.1 (reject empty,
    `/`, empty decode, bad encoding);
  - in `parseHash`, handle `/accounts/<id>` after the exact `/accounts` check
    and return `{ name: 'account', accountId }` or fall back to
    `{ name: 'accounts' }`;
  - `routeToHash` adds the encoded `#/accounts/<id>` case;
  - existing route parse/format behavior unchanged.
- `app/navigation.ts`:
  - add the `account` `routeMeta` case: `section: 'accounts'`, `form: false`,
    `back: { name: 'accounts' }`;
  - `homeTabRoute` default branch already returns remembered/current Home for
    `account`; no code change beyond tests;
  - add `returnFromEntryForm(fallbackTarget: Route)` exactly as §5.2: back only
    when depth > 0 and `parseHash(from).name === 'account'`; otherwise delegate
    to `returnFromForm(fallbackTarget)`.
- No `App`, screen, ledger, or style change in this ticket.

**Tests** — Spec §8.2–8.3:

1. `parseHash` account cases: valid id, query ignored, encoded reserved id,
   `#/accounts/`, multi-segment, bad encoding → `accounts`.
2. `routeToHash` account case and reserved-character round-trip.
3. Existing router parse/format/useHashRoute tests stay green.
4. `navigation.test.ts` adds `{ name: 'account', accountId: 'acct-1' }` to the
   route metadata table: section `accounts`, not form, Back `{ accounts }`.
5. `homeTabRoute` from account returns remembered/current Home.
6. `returnFromEntryForm`: account origin with depth > 0 backs; category origin
   delegates to `returnFromForm`; income/Home target mismatch replaces; depth 0
   delegates/replaces; malformed state delegates.
7. Existing `navigate`, `goBack`, `returnFromForm`, Home month, More history,
   and scroll tests stay green.

**Acceptance**

- [x] `#/accounts/<encoded id>` parses/formats; malformed account paths parse
      to `accounts`; existing hashes unchanged.
- [x] Account metadata is Accounts tab current, not a form route, Back
      `{ name: 'accounts' }`.
- [x] `returnFromEntryForm` backs only for an account origin at depth > 0 and
      otherwise preserves `returnFromForm` behavior.
- [x] No UI, ledger, schema, backup, or style change.
- [x] `npm test` and `npm run typecheck` pass.

---

## 3. Account entries screen, shared copy helpers, and App route

**Goal:** The account route renders a real account view: header with name,
type, and balance; all-time newest-first movement rows with direction copy and
accessible names; empty and not-found states; row click opens entry
correction. Balance wording moves into a shared helper with unchanged Accounts
copy. App switch and styles land with the screen so the route is usable in one
vertical step.

**Blocked by:** 1, 2.

**Spec:** §4.3, §4.5, §6.1–6.2, §6.4, §6.5 (`App` case only), §6.6 summary
and entry-list CSS, §8.6, §8.8 account route coverage, §11 helper/screen rows.

**Files:** `src/app/accountBalance.ts` (new),
`src/app/accountEntryCopy.ts` (new),
`src/app/screens/AccountEntriesScreen.tsx` (new),
`src/app/AccountsScreen.tsx` (import shared balance helper; copy unchanged),
`src/app/App.tsx`, `src/styles.css`,
`src/app/screens/AccountEntriesScreen.test.tsx` (new),
`src/app/App.test.tsx`.

**Build**

- `app/accountBalance.ts`: add `accountBalanceText(type, balanceMinor,
  settings)` exactly as §6.1 (the current `balanceText` body with row replaced
  by type/balance args).
- `AccountsScreen.tsx`: delete local `balanceText`; import and call
  `accountBalanceText(row.type, row.balanceMinor, settings)` in the existing
  balance rendering. Copy and behavior unchanged; do not add the open button
  yet (ticket 4).
- `app/accountEntryCopy.ts`: add the four helpers exactly as §6.2
  (`ACCOUNT_ENTRY_KIND_LABELS`, `accountEntryLabel`, `accountEntryAmountText`,
  `accountEntryAccessibleName`) with exact out/in and more/less owed copy.
- `app/screens/AccountEntriesScreen.tsx`: implement exactly as §6.4:
  `useLiveQuery` for `accountEntries(accountId)` and settings; loading; null →
  `Account not found` / `This account no longer exists.` / `Go to Accounts`
  using `goBack({ name: 'accounts' })`; header name/type/balance; empty
  `No entries on this account yet.`; row list with kind, label, amount copy,
  date, accessible name, row click `navigate({ name: 'entry', entryId })`.
- `app/App.tsx`: import `AccountEntriesScreen`; add `case 'account'` rendering
  it with `route.accountId`; gate unchanged.
- `styles.css`: add `.account-view-summary` and `.account-entry-list*` rules
  exactly as §6.6; reuse global 44px button, focus ring, palette, dark-mode
  border/date colors. Do not add `.account-open` yet (ticket 4).
- No Accounts open button, EntryEditor return change, ledger, or backup change
  in this ticket.

**Tests** — Spec §8.6, §8.8 (account route coverage):

1. `AccountEntriesScreen.test.tsx`: header name/type/balance for checking
   (positive/overdrawn) and credit (owed/zero owed/in credit).
2. Rows for expense, income, transfer out/in with exact visible labels,
   amount copy, and accessible names from §6.2; newest date first.
3. Credit-card transfer shows `more owed`/`less owed` and `to`/`from` labels.
4. Archived category keeps label; renamed category current name; uncategorized
   raw entry shows `Uncategorized`.
5. Empty account and opening-only account show the empty message; opening-only
   header balance includes opening.
6. Row click navigates to `#/entry/<id>`.
7. Unknown account shows `Account not found`, copy, and `Go to Accounts` goes
   to `#/accounts`; direct render at depth 0 replaces.
8. Live update: add/update/delete entry updates rows/balance via `waitFor`;
   deleting the account shows not found.
9. `App.test.tsx`: render `#/accounts/<id>` → account heading/rows, Accounts
   tab current, bar/More/top Back present; Add expense from account view
   reaches `#/add`; deep-link top Back replaces with `#/accounts`; unknown id
   shows not found; zero-account gate redirects account route to `#/accounts`.
10. Existing `AccountsScreen` balance/copy tests stay green after moving
    `accountBalanceText`.

**Acceptance**

- [x] `#/accounts/<id>` renders the account view with exact §6.4 copy and §6.2
      row copy/accessible names.
- [x] Loading, not-found, empty, list, and live-update states work; row click
      navigates to `entry`.
- [x] Accounts balance wording is unchanged via the shared helper.
- [x] Account route metadata/gate/Back behavior is proven at App level.
- [x] No Accounts open button, EntryEditor return change, ledger, schema,
      backup, or extra style change.
- [x] `npm test` and `npm run typecheck` pass.

---

## 4. Accounts open button and Accounts→account flow

**Goal:** Each Accounts row gains one button wrapping its name, type, and
balance that opens the account view, while Rename and starting-point controls
remain sibling actions. The Accounts→account→Back flow works end to end.

**Blocked by:** 2, 3. Can run alongside ticket 5 after ticket 3.

**Spec:** §4.2, §6.3, §6.6 `.account-open`, §8.5, §8.8 Accounts→account flow,
§11 Accounts row.

**Files:** `src/app/screens/AccountsScreen.tsx`, `src/styles.css`,
`src/app/screens/AccountsScreen.test.tsx`, `src/app/App.test.tsx`.

**Build**

- `AccountsScreen.tsx` normal row branch: wrap the existing name/type/balance
  spans in one `<button className="account-open" disabled={rowBusy}
  aria-label={`View entries for ${row.name}, ${ACCOUNT_TYPE_LABELS[row.type]},
  ${accountBalanceText(row.type, row.balanceMinor, settings)}`}
  onClick={() => navigate({ name: 'account', accountId: row.id })}>`; keep
  Rename and Set/Edit starting-point buttons as siblings; keep the hint below.
  Inline rename/opening editors still replace the normal branch (open button
  absent while editing).
- `styles.css`: add `.account-open` and `.account-open .account-name` exactly
  as §6.6; no other Accounts styling change.
- Do not change Add account, Start logging, Restore from backup, hints, or any
  copy.

**Tests** — Spec §8.5, §8.8:

1. Each row exposes an open button with exact accessible name
   `View entries for <name>, <type label>, <balance text>`, including an
   overdrawn/owed case.
2. Clicking the open button navigates to `#/accounts/<account id>`.
3. Clicking Rename or Set/Edit starting point does not navigate to the
   account route and still opens the existing inline editor.
4. While an inline editor is open, that row's open button is absent; saving or
   cancelling restores it.
5. Existing Accounts balance, starting point, add, Start logging, and Restore
   tests stay green.
6. `App.test.tsx`: Accounts list → open account → account view renders and
   Accounts tab stays current; top Back returns to `#/accounts`; tapping
   Accounts tab from the account view navigates to `#/accounts`; Rename/
   starting-point clicks from the list do not navigate.

**Acceptance**

- [x] Accounts rows have the open button with exact §6.3 accessible name; no
      nested buttons; Rename/starting-point controls still work.
- [x] Opening an account and returning to Accounts works at App level; Accounts
      tab current on the account view.
- [x] Inline editors hide the open button and restore it on close.
- [x] No other Accounts content/copy, ledger, schema, backup, or style change
      beyond `.account-open`.
- [x] `npm test` and `npm run typecheck` pass.

---

## 5. Entry correction returns to an account-origin list

**Goal:** Saving or removing an expense, income, or transfer opened from an
account view returns to that account list with its place kept; correcting the
entry's account removes it from the origin list. Other origins keep their
existing returns. Cancel/top Back already return through history.

**Blocked by:** 2, 3. Can run alongside ticket 4 after ticket 3.

**Spec:** §4.4, §5.2 (`returnFromEntryForm` use), §6.5 (`EntryEditorScreen`),
§8.7, §11 EntryEditor row.

**Files:** `src/app/screens/EntryEditorScreen.tsx`,
`src/app/screens/EntryEditorScreen.test.tsx`.

**Build**

- `EntryEditorScreen.tsx`: import `returnFromEntryForm` (replace the
  `returnFromForm` import; keep `goBack`/`homeMonthForTab`); change exactly:
  - expense `onSaved` → `returnFromEntryForm({ name: 'category', month:
    monthOf(saved.date), categoryId: saved.categoryId ??
    UNCATEGORIZED_CATEGORY_ID })`;
  - expense `onRemoved` keeps the existing `categoryEntries` remaining query
    and passes its Home/category fallback to `returnFromEntryForm`;
  - income `onSaved`/`onRemoved` → `returnFromEntryForm({ name: 'income' })`;
  - transfer `onSaved`/`onRemoved` →
    `returnFromEntryForm({ name: 'transfers' })`;
  - cancel, top Back, `onNotFoundBack`, `goHome`, and `EntryGone` unchanged.
- No change to `entryEditor.tsx`, add forms, navigation module (helper exists
  from ticket 2), ledger, or styles.

**Tests** — Spec §8.7:

1. Account-origin expense edit: change amount, save → returns to
   `#/accounts/<id>`, row/balance updated.
2. Account-origin expense edit: cancel → returns to account view, entry
   unchanged.
3. Account-origin expense edit: remove last entry → returns to account view
   with `No entries on this account yet.`.
4. Account-origin expense edit: move entry to another account, save → returns
   to origin account view and the row is gone there.
5. Account-origin income edit: save and remove return to account view.
6. Account-origin transfer edit: save and remove return to account view;
   destination-side edit returns to that account.
7. Deep-link entry at depth 0 keeps existing fallback behavior (no account
   origin).
8. All existing category/income/transfer origin tests stay green via
   `returnFromForm` delegation.

**Acceptance**

- [x] Save and remove from an account-origin edit return to that account list;
      moving the entry to another account removes it there; removing the last
      entry shows the empty message.
- [x] Cancel and top Back still return to the account list through history.
- [x] Non-account origins and depth-0 deep links behave exactly as before.
- [x] Add forms, `entryEditor.tsx`, navigation, ledger, and styles are
      untouched.
- [x] `npm test` and `npm run typecheck` pass.

---

## 6. Slice acceptance, manual verification, and docs

**Goal:** Prove the slice end to end: Accounts open → account view → rows and
balance → correction return → Back/place → deep links/unknown/gate → 320px,
screen reader, dark mode, reduced motion, offline → backup unchanged. Record
manual evidence and limits; reconcile docs with what was built.

**Blocked by:** 1–5.

**Spec:** §7 edge cases, §8.8 scroll and cross-track cases, §9 manual
verification, §10 invariants, §13–§14;
`docs/product/slices/slice-13-scope.md`.

**Files:** cross-track test files as needed (`src/app/App.test.tsx`,
`src/app/screens/AccountEntriesScreen.test.tsx`),
`docs/agents/slice-13-build-handoff.md` (new), and spec/architecture/tickets
only if a divergence is found.

**Build**

- Add/check cross-track cases not fully covered by one ticket:
  1. Accounts list → open account → account view → Back returns Accounts with
     place; tapping Accounts tab from account view goes to `#/accounts`.
  2. Account view → entry edit → save/cancel/remove/move → returns to account
     list with place kept; balance and rows update; removing last entry shows
     empty state.
  3. Account view Add expense via bar → saves to Home at entry month; Back
     returns to origin as existing (not back to account).
  4. Scroll restoration: mocked `scrollTo`/`scrollY`; `#/accounts` and
     `#/accounts/<id>` keep separate offsets; returning from entry edit
     restores account-list place.
  5. Restore backup while account view is open: live query updates; if the
     account disappears, screen shows not found.
  6. Existing route metadata, zero-account gate, unknown account, and
     malformed account paths stay covered.
  7. Ledger/backup invariants: `SCHEMA_VERSION` is `1`,
     `BACKUP_SCHEMA_VERSION` is `3`, no data change from viewing an account.
- Run Spec §9 manual verification at 390×844, 320px, and wider:
  - Accounts open button; account header/balance; all-time newest-first rows;
    expense/income/transfer directions; credit more/less owed; archived/renamed
    categories; empty/opening-only; correction cancel/save/remove/move;
    Back/place; deep links/unknown/malformed; zero-account gate;
    rename/starting point/Start logging/Restore unchanged; Add expense from
    account view; Home/Income/Transfers/Category detail/Categories/Backup
    unchanged; dark mode, reduced motion, focus, safe area, offline, backup
    restore.
  - Check keyboard focus and accessible names; a real screen-reader check only
    if available, otherwise record the limit.
- Record manual evidence, limits, and any divergence in
  `docs/agents/slice-13-build-handoff.md`.
- Update `docs/product/backlog.md` only at close-out; leave slice 13 in
  progress until ticket 6 passes.
- Update spec/architecture/tickets only where the build actually diverged; do
  not rewrite for incidental choices.
- Do not weaken or delete a test without a replacement at the same seam.

**Tests / checks**

1. `npm test`, `npm run typecheck`, `npm run build`.
2. All ticket tests and existing suites green.
3. Cross-track navigation/correction/scroll/restore/gate cases above.
4. Browser manual verification of the account view at phone width, 320px, and
   wider; dark/reduced-motion/offline/backup checks.

**Acceptance**

- [x] Tickets 1–5 pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` pass.
- [x] Account view, direction copy, correction return, Accounts entry point,
      deep links, unknown/malformed/gate, scroll place, and backup/restore are
      covered by tests and manual verification.
- [x] 320px has no horizontal scroll; 44×44px targets; screen-reader names;
      dark mode, reduced motion, focus, safe-area, and offline work.
- [x] `docs/agents/slice-13-build-handoff.md` records manual evidence and
      limits.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `3`; no ledger,
      settings, or backup data change.
- [x] No deploy until ticket 6 passes.

---

## Existing tests that must change

| Existing test / assertion | File | Ticket | Becomes |
|---|---|---|---|
| Account balance list/effect assertions | `src/data/ledger.test.ts` | 1 | Unchanged; add `account entries` describe with new read-model cases |
| Existing `parseHash`/`routeToHash` tables | `src/app/router.test.ts` | 2 | Add account cases; existing cases unchanged |
| Route metadata table and `homeTabRoute` loop | `src/app/navigation.test.ts` | 2 | Add `account` route row and expectations; add `returnFromEntryForm` describe |
| Balance wording in Accounts row | `src/app/screens/AccountsScreen.test.tsx` | 3 | Unchanged; screen now uses shared `accountBalanceText` with same copy |
| App route tables and account route | `src/app/App.test.tsx` | 3–4, 6 | Add account route coverage for active tab/bar/More/Back, Add expense, open-from-Accounts, Back, Accounts tab, unknown/gate; scroll/restore cross-track in ticket 6 |
| Accounts row buttons | `src/app/screens/AccountsScreen.test.tsx` | 4 | Existing rename/opening/start-logging/restore tests unchanged; add open-button/no-navigation/editor-hidden tests |
| EntryEditorScreen return assertions | `src/app/screens/EntryEditorScreen.test.tsx` | 5 | Existing category/income/transfer origin tests unchanged; add account-origin save/cancel/remove/move tests |
| Schema/backup version tests | `src/data/ledger.test.ts`, `src/domain/backup.test.ts` | 6 | Unchanged; confirm `SCHEMA_VERSION` 1 and `BACKUP_SCHEMA_VERSION` 3 |
| Test setup | `src/test/setup.ts` | — | No change; existing `resetNavigationMemory`/`scrollTo` stub reused |

No test is deleted without a replacement at the same seam. No existing
assertion is re-pinned to incidental behavior.

---

## Boundary decisions

1. **Ledger read model lands first (ticket 1) with no UI change.** It adds
   `accountEffects`, refactors `listAccountBalances` onto it, and adds
   `accountEntries` with ledger tests. Existing balances stay byte-for-byte
   equivalent, and the UI has no dependency on unfinished route work.
2. **Routing/navigation seam (ticket 2) is independent of the ledger.** It adds
   the account route, metadata, and `returnFromEntryForm` with unit tests. It
   can run alongside ticket 1 because the files are disjoint; neither ticket
   needs the other to compile.
3. **Account view + shared helpers + App route land together (ticket 3).**
   This avoids a horizontal helper-only ticket: the new screen, the shared
   balance helper, the row-copy helpers, the App switch, and the list CSS are
   delivered with tests for the visible account view. Deep-link entry is enough
   to test the screen before ticket 4's Accounts button exists.
4. **Accounts open button (ticket 4) and EntryEditor return (ticket 5) split
   for session size and parallel work.** Both depend only on ticket 3's account
   route/screen; they touch different screens and test files. Ticket 4 completes
   the Accounts→account flow; ticket 5 completes correction return. Ticket 5's
   tests start from the account deep link, so it does not wait on ticket 4.
5. **Cross-track acceptance and manual verification are last (ticket 6).**
   Scroll place, Add expense from the account view, restore/live updates, full
   Accounts→account→entry→return flow, 320px/accessibility/dark/reduced/offline
   checks, build, and build handoff belong here. It fixes only integration
   gaps exposed by those checks.
6. **No data/backup/existing-route change.** `SCHEMA_VERSION` stays `1`,
   `BACKUP_SCHEMA_VERSION` stays `3`; no existing hash shape changes, no new
   index/table/cache, and no settings write. If a build finds a need to change
   stored data or backup parsing, stop and revisit the architecture.
7. **No visual restyle or scope creep.** Only `.account-open`,
   `.account-view-summary`, `.account-entry-list*`, and the exact copy in the
   spec are added. No search/filter, notes, statement import, reconciliation
   marker, global list, net worth, charts, or laptop layout.
8. **No new dependency.** Everything uses React, Dexie hooks, existing
   formatting/labels, DOM history/scroll, and current CSS.

## Slice close-out checklist

- [x] All six tickets pass their tests.
- [x] `npm test`, `npm run typecheck`, and `npm run build` are green.
- [x] Architecture, spec, and tickets reflect what was built.
- [x] `SCHEMA_VERSION` is `1`; `BACKUP_SCHEMA_VERSION` is `3`.
- [x] `docs/product/backlog.md` marks slice 13 done and records the next step
      at close-out.
- [x] `docs/agents/slice-13-build-handoff.md` records build/manual evidence and
      limits.
- [x] No deploy until ticket 6 passes.
