# Slice 13 Architecture — See every entry on an account

**Slice scope:** opening any account from Accounts shows its name, type,
current balance, and every expense, income, and transfer affecting it, all
time, newest date first; tapping an entry opens the existing correction
screen, and save, cancel, or remove returns to the account list with place
kept. Phone UI and one read model only — no new entry kind, no stored shape,
no backup change, no statement import, notes, filters, or global list.

**Status:** architecture decided 2027-01-01; built and reviewed 2027-01-01;
closed out 2027-01-01; deployed 2027-01-01.

Extends `docs/architecture/north-star.md`,
`docs/architecture/slices/slice-02-architecture.md`,
`docs/architecture/slices/slice-06-architecture.md`,
`docs/architecture/slices/slice-07-architecture.md`,
`docs/architecture/slices/slice-08-architecture.md`, and
`docs/architecture/slices/slice-12-architecture.md`. It reopens nothing they
settled. It adds one route under Accounts, one read model over the existing
entries collection, one screen, one navigation return helper, and the way into
the account view from Accounts. No table, field, index, or backup version
changes.

## What this slice adds

- One new route, `{ name: 'account'; accountId }`, at
  `#/accounts/<encoded account id>`. `#/accounts` stays the Accounts list.
- One new read model on the existing `Ledger` seam,
  `accountEntries(accountId): Promise<AccountEntries | null>`, returning the
  account's name, type, ledger-signed balance, and its movement rows with
  direction and resolved category/counterparty names.
- One pure effect helper, `accountEffects(entry)`, shared by
  `listAccountBalances()` and `accountEntries()` so the balance rule has one
  implementation.
- One new screen, `app/screens/AccountEntriesScreen.tsx`, rendered for the
  `account` route, with loading, not-found, empty, and list states.
- Accounts rows gain an open action (a button wrapping the account's name,
  type, and balance) that navigates to the account route. Rename, starting
  point, Start logging, and Restore from backup stay as they are.
- One navigation helper, `returnFromEntryForm(fallbackTarget)`, used by the
  entry correction screen's save and remove paths: when the entry was opened
  from an account list, history goes Back to that list; otherwise existing
  category/Home, Income, and Transfers returns are unchanged.
- Shared presentation helpers: `accountBalanceText()` (moved out of
  `AccountsScreen`) and `accountEntryCopy.ts` for row kind, label, amount
  direction, and accessible name.
- Minimal styles for the open-account button and the account entry list;
  reuse the existing palette, borders, focus ring, dark-mode, reduced-motion,
  and safe-area rules.
- **No storage change**: `SCHEMA_VERSION` stays `1`; no table, index, or
  migration.
- **No backup change**: `BACKUP_SCHEMA_VERSION` stays `3`; no backup field.
- **No settings write**: the account read is read-only and never touches
  `settings`.
- **No ledger write change**: adding, correcting, and removing expenses,
  income, transfers, accounts, openings, categories, and targets is untouched.
- **No existing route change**: every existing `Route` variant and hash shape
  is unchanged; no screen is removed or renamed.

There are **no endpoints**. The app remains static files plus IndexedDB
(ADR 0001); `Ledger` is still the whole application API.

## The durable question — checked, none

This slice is a read model, a route, and a screen over existing entries. Every
decision is reversible at slice cost:

- **The account route is a URL shape.** Adding `#/accounts/<id>` does not
  change stored data or existing hashes; an old bookmark to `#/accounts` still
  opens the list. Removing or reshaping the route later breaks only deep links
  to the account view.
- **The read model is derived, never stored.** It computes from `accounts`,
  `entries`, and `categories` on every call. No balance cache, no per-account
  history table, no denormalized name on an entry. A future change to the
  response shape is an internal seam change, not a migration.
- **The shared effect helper preserves the north-star rule.** Balance is
  always the sum of an entry's effects on accounts. Extracting
  `accountEffects(entry)` keeps that one rule in one place; it adds no second
  balance convention.
- **The correction return helper is session history behavior.** It reads
  `history.state.appNav.from` and decides Back versus replace; it stores
  nothing durable and cannot change the ledger.
- **Accounts row markup and account-list styles are presentation.** The way
  into the account view can change without touching data or routes.
- **Direction copy is presentation over a stored fact.** Expense/income kind
  and transfer source/destination are already stored; "out/in" and "more/less
  owed" are display rules, not new fields.

The one thing that **would** be expensive later is storing a per-account
movement list, a running balance per row, or an account name snapshot on each
entry. That would create a second source of truth, enter the backup shape, and
need a migration to unwind. This slice deliberately does none of them.
**No flag is raised. No ADR is warranted:** the decision is not hard to
reverse, not surprising without context, and not a trade-off against a viable
alternative — the north-star already made balances derived and entries the
only facts.

**Domain-language check.** `CONTEXT.md` already defines Account, Entry,
Expense, Income, Transfer, Balance, and Opening balance. "Account view",
"account entries", "out/in", and "more/less owed" are UI descriptions, not new
ledger terms. No entry is called a "transaction" in the docs or code; the
domain word remains **entry** (or **movement** in user-facing prose). No ADR is
warranted. `CONTEXT.md` is unchanged.

## Inherited, not re-decided

- Single user, local-first, installable PWA; IndexedDB via Dexie (ADR 0001,
  0005). No backend, auth, sync, or server-side validation.
- One `entries` collection with a `kind` discriminator; integer minor units;
  local `YYYY-MM-DD` dates; months are `YYYY-MM` prefixes.
- Spending counts expenses only; accounts carry balances; entries are effects
  on accounts. Credit balances are negative by convention; the UI flips the
  sign and says owed/in credit/overdrawn.
- A transfer is one row with `accountId` (source) and `toAccountId`
  (destination).
- An opening balance is one entry dated the account's creation date; it is
  included in the balance and never listed as a movement.
- `Ledger` is the only persistence seam; screens read through `useLiveQuery`.
  Correction is in place; removal is final; restore replaces, never merges.
- Slice 12's bottom bar, top Back/More row, history model
  (`appNav.depth/from`), `goBack`, `returnFromForm`, remembered Home month,
  scroll memory keyed by canonical hash, and route metadata table.
- Zero-account gate forces Accounts except for Backup; unknown routes fall
  back to Home; malformed month falls back to the current month.
- Phone-first column; wider screens keep working without a redesign.
- No bank sync, CSV/statement import, reconciliation markers, notes,
  search/filters, global transaction list, net worth, refund rule, splits,
  recurring detection, or multi-currency.

## Route and navigation

### New route

`app/router.ts` adds one `Route` variant:

```ts
| { name: 'account'; accountId: string }
```

- `routeToHash({ name: 'account', accountId })` →
  `#/accounts/${encodeURIComponent(accountId)}`.
- `parseHash` handles `/accounts` exactly as before, then `/accounts/<id>`:
  strip the `/accounts/` prefix, reject an empty remainder or a remainder
  containing `/`, `decodeURIComponent`, reject empty or malformed encoding.
  Valid → `{ name: 'account', accountId }`; invalid → `{ name: 'accounts' }`
  (the account list is the parent, not Home).
- Query strings on the account path are ignored, matching `/entry/<id>`.
- Existing routes and their parsing are unchanged.

### Route metadata

`app/navigation.ts` adds one `routeMeta` case:

| Route | Main section | Bar | Top Back | More | Back fallback |
|---|---|---|---|---|---|
| `account` | `accounts` | shown | yes | shown | `{ name: 'accounts' }` |

Rules:

- `mainSectionFor({ name: 'account' })` returns `'accounts'`, so the Accounts
  tab is marked current/`aria-current="page"` and the bar stays visible.
- `isFormRoute({ name: 'account' })` is false: the bar and More are visible.
- `backFallbackFor({ name: 'account' })` is `{ name: 'accounts' }`: on a normal
  path the shell Back calls `history.back()` to the Accounts list; on a deep
  link it replaces with Accounts.
- Tapping the Accounts tab while on the account route navigates to
  `{ name: 'accounts' }` (push), mirroring Home from category detail. Tapping
  Accounts while already on `#/accounts` remains a no-op.
- Home tab from the account route uses `homeMonthForTab()` (existing default
  branch).
- Scroll memory is keyed by `routeToHash(route)`, so `#/accounts/<id>` gets
  its own saved place, separate from `#/accounts` and from other accounts.
- The zero-account gate keeps its rule: with no accounts, an `account` route
  is replaced by `#/accounts`.

### Returning from entry correction

Existing `goBack` already handles cancel and top Back from an entry opened on
an account: history Back returns to the account list with its scroll place.
The save and remove paths currently call `returnFromForm(target)`, which
replaces the form with the kind's list when the origin is not that target. Add:

```ts
export function returnFromEntryForm(fallbackTarget: Route): void;
```

Behavior:

1. Read `history.state.appNav`.
2. If `depth > 0`, `from` is defined, and `parseHash(from).name === 'account'`,
   call `window.history.back()` and return. The form entry is popped, the
   account list is restored with its saved scroll, and the live query reflects
   the saved/removed entry.
3. Otherwise call `returnFromForm(fallbackTarget)` — every existing
   category/Home, Income, and Transfers return path is unchanged.

`EntryEditorScreen` replaces its `onSaved` and `onRemoved` `returnFromForm`
calls with `returnFromEntryForm` for all three editable kinds. Cancel
(`goBack`), top Back (`goBack`), and `onNotFoundBack` stay as they are.
Expense removal still computes its existing empty-category fallback before
calling the helper; when the origin is an account, the helper ignores that
fallback and goes Back. Add forms (`add`, `add-income`, `add-transfer`) keep
`returnFromForm` and are unaffected: adding an expense from the account view
still lands on Home at the entry's month, not back on the account.

## Account entries read model

### One effect rule

Add a pure helper in `data/ledgerShared.ts`:

```ts
export interface AccountEffect {
  accountId: string;
  amountMinor: number; // signed change to that account's balance
}

export function accountEffects(entry: Entry): AccountEffect[];
```

- `opening` → `[{ accountId, amountMinor: entry.amountMinor }]` (already
  signed).
- `expense` → `[{ accountId, amountMinor: -entry.amountMinor }]`.
- `income` → `[{ accountId, amountMinor: entry.amountMinor }]`.
- `transfer` → source `{ accountId, amountMinor: -entry.amountMinor }`, plus
  destination `{ toAccountId, amountMinor: entry.amountMinor }` when
  `toAccountId` is defined.
- Unknown kind → exhaustive `never` throw, matching existing switches.

`listAccountBalances()` is refactored to iterate `accountEffects(entry)` for
each entry, keeping its existing `knownAccountIds` filtering and its opening
sum/`hasOpeningBalance` bookkeeping. Output, order, and normalization are
unchanged; existing balance tests must pass unchanged. `accountEntries()` uses
the same helper to sum the target account's balance, so the two reads cannot
drift.

### `accountEntries(accountId)`

Add to `createAccountsApi(db)` (and `Ledger` in `ledgerShared.ts`):

```ts
async accountEntries(accountId: string): Promise<AccountEntries | null>
```

Read transaction over `accounts`, `entries`, `categories`:

1. `db.accounts.get(accountId)`. If missing, return `null` (matching
   `getEntry`'s null-not-throw read convention). No write, no throw, no
   settings read.
2. Read `db.entries.toArray()` once.
3. For every entry, compute `accountEffects(entry)`. If any effect targets
   `accountId`, add the sum of those effects to `balanceMinor`. For every
   non-opening entry that affects the account, build a row:
   - `id`, `date`, `amountMinor` (positive magnitude), `kind`.
   - `direction`: `'out'` for expense; `'in'` for income; for a transfer,
     `'out'` when `entry.accountId === accountId` (source), otherwise `'in'`
     (destination). A self-transfer (invalid write path, possible only in a
     hand-edited backup) appears once as `'out'` and nets zero in the balance.
   - `categoryName`: for expense/income, resolved from `categories`; missing
     or undefined category id → `UNCATEGORIZED_LABEL`; for transfer, `null`.
   - `otherAccountId`, `otherAccountName`, `otherAccountType`: for transfer,
     the counterparty account (`toAccountId` when source, `accountId` when
     destination); missing/undefined id → `''`, unknown account → name
     `'Unknown account'`, type `null`, matching `listTransfers()`; for
     expense/income, `null`.
4. Sort rows by `date` descending, then `id` descending — the same deterministic
   order as `listIncome`, `listTransfers`, and `categoryEntries`. Entries store
   a local date, not an added timestamp, so "newest" means newest date; the id
   tie-break only makes same-date order stable. No creation-order promise.
5. Resolve category names and counterparty accounts with `bulkGet` over the
   distinct ids used by the rows (same pattern as `listIncome`/`listTransfers`),
   not per-row gets.
6. Return:

```ts
{
  accountId,
  accountName: account.name,
  accountType: account.type,
  balanceMinor: balance === 0 ? 0 : balance, // ledger-signed, same as balances
  rows,
}
```

Opening entries are never in `rows`; they are always in `balanceMinor`.
Expense/income rows appear only on their own account; transfer rows appear on
both source and destination accounts with opposite `direction` and the other
account named. Archived categories resolve to their stored name (no archive
filter); renamed categories resolve to the current name.

### Indexes and performance

No new index or table. The read needs the account row (primary key), every
entry (to compute balance and filter movements), and the referenced
categories/counterparty accounts. At one user and a few thousand entries, a
full entries read in one `r` transaction is the same cost the existing balance
read already pays. An `accountId` index would only narrow a query the app does
not need to optimize yet, and adding one is a Dexie version bump for no user
gain. No aggregate table, no cache, no stored balance.

## Screens and copy

### Accounts screen

Each account row keeps its existing name, type, balance, Rename button, and
Set/Edit starting point button, plus its hint. The name, type, and balance are
wrapped in one button that opens the account view:

```tsx
<button
  type="button"
  className="account-open"
  aria-label={`View entries for ${row.name}, ${ACCOUNT_TYPE_LABELS[row.type]}, ${accountBalanceText(row.type, row.balanceMinor, settings)}`}
  onClick={() => navigate({ name: 'account', accountId: row.id })}
>
  <span className="account-name">{row.name}</span>
  <span className="account-type">{ACCOUNT_TYPE_LABELS[row.type]}</span>
  <span className="account-balance">
    {accountBalanceText(row.type, row.balanceMinor, settings)}
  </span>
</button>
```

Rename and starting-point buttons remain siblings (no nested buttons). The
existing rename/opening inline forms replace the row's normal content as
today. `balanceText` moves from `AccountsScreen.tsx` to
`app/accountBalance.ts` as `accountBalanceText(type, balanceMinor, settings)`
with identical copy; both screens use it so owed/in credit/overdrawn wording
cannot drift. CSS gives `.account-open` a left-aligned transparent button
look, `flex: 1`, a minimum 44×44 target, and wrap at 320px; the row still
wraps its Rename/starting-point buttons below or beside without horizontal
scroll. No other Accounts content or copy changes.

### Account entries screen

New `app/screens/AccountEntriesScreen.tsx`:

```ts
export function AccountEntriesScreen({
  ledger,
  accountId,
}: {
  ledger: Ledger;
  accountId: string;
})
```

- `useLiveQuery(() => ledger.accountEntries(accountId), [ledger, accountId])`
  and `useLiveQuery(() => ledger.getSettings(), [ledger])`.
- Loading: existing `<p>Loading…</p>`.
- Not found (`accountEntries` returns `null`): a section with heading
  `Account not found`, copy `This account no longer exists.`, and one
  `Go to Accounts` button calling `goBack({ name: 'accounts' })`. Top Back
  from the shell also works; on a deep link both replace with Accounts.
- Header: `<h1>{accountName}</h1>` and a summary line
  `{ACCOUNT_TYPE_LABELS[accountType]} · {accountBalanceText(accountType, balanceMinor, settings)}`.
  Account type labels come from `app/labels.ts` (`pj-account-type-labels`).
- Empty (`rows.length === 0`): `<p className="empty-state">No entries on this
  account yet.</p>` — includes an account with only an opening balance; the
  header balance still includes the opening.
- List: `<ul className="account-entry-list">`, one `li` per row with one
  button that calls `navigate({ name: 'entry', entryId: row.id })`. Visible
  row content: kind label, label, amount copy, date. The button's
  `aria-label` is the full spoken sentence so a screen reader gets kind,
  label, direction, and date in one utterance.
- Copy helpers live in `app/accountEntryCopy.ts`:

| Helper | Rule |
|---|---|
| `ACCOUNT_ENTRY_KIND_LABELS[kind]` | `Expense` / `Income` / `Transfer` |
| `accountEntryLabel(row)` | expense/income → `row.categoryName`; transfer → `to <other>` when out, `from <other>` when in; `<other>` is `accountWithTypeLabel(row.otherAccountName ?? 'Unknown account', row.otherAccountType)` |
| `accountEntryAmountText(accountType, row, settings)` | format `row.amountMinor` with `formatAmount`; checking/savings → `<amount> out` or `<amount> in`; credit → `<amount> more owed` or `<amount> less owed` |
| `accountEntryAccessibleName(accountType, row, settings)` | `<kind label>: <label>, <amount text>, <date>` |

Examples: `Expense: Groceries, $12.34 out, 2026-12-01`;
`Income: Salary, $2,000.00 in, 2026-12-15`;
`Transfer: to Visa · Credit card, $240.00 out, 2026-12-10` from checking;
`Transfer: from Checking · Checking, $240.00 less owed, 2026-12-10` on the
credit card. Direction is always carried by words, never colour alone.

CSS adds `.account-entry-list` modelled on the existing `.income-list` grid:
full-width transparent row button, kind/label left, amount and date right,
`min-height` at least 44px, `overflow-wrap: anywhere` on labels, tabular
amounts, dark-mode border/date colors, focus ring inherited. No visual
restyle beyond the new button and list.

### Entry correction

`EntryEditorScreen` imports `returnFromEntryForm` and uses it for
`onSaved`/`onRemoved` of expense, income, and transfer. Cancel, top Back, and
not-found stay `goBack` with their existing kind fallbacks. `EntryEditor`
itself, its form, validation, fields, copy, and add flows are unchanged.

## Module seams

```mermaid
flowchart LR
  App["App"] --> Router["app/router\nRoute · parseHash · routeToHash"]
  App --> Shell["AppShell (unchanged)"]
  App --> Screens["AccountsScreen · AccountEntriesScreen\nEntryEditorScreen"]
  Shell --> NavMod["app/navigation\nroute metadata · goBack\nreturnFromForm · returnFromEntryForm"]
  Screens --> NavMod
  Screens --> Ledger["createLedger(db)"]
  Ledger --> Accounts["ledgerAccounts\nlistAccountBalances · accountEntries"]
  Ledger --> Shared["ledgerShared\naccountEffects"]
  Accounts --> Shared
  Accounts --> DB[("BudgetDatabase\naccounts · entries · categories")]
  Screens --> Copy["app/accountBalance\napp/accountEntryCopy\napp/labels"]
  Screens --> Money["domain/money\nformatAmount"]
```

- **`app/router`** gains the `account` route and its parse/format cases; no
  other route changes.
- **`app/navigation`** gains the `account` metadata row and
  `returnFromEntryForm`; `goBack`, `returnFromForm`, Home month, scroll
  memory, and More history are unchanged.
- **`app/AccountsScreen`** gains the open button; `balanceText` moves to
  `app/accountBalance.ts`. Its rename, opening, add, Start logging, and
  Restore behavior is unchanged.
- **`app/AccountEntriesScreen`** is new and reads only through `Ledger`;
  it imports no `data/db` or Dexie table.
- **`app/EntryEditorScreen`** swaps two return calls; `entryEditor.tsx` is
  unchanged.
- **`data/ledgerShared`** gains the read-model types and the pure
  `accountEffects` helper; `data/ledger` re-exports the new types.
- **`data/ledgerAccounts`** gains `accountEntries` and refactors
  `listAccountBalances` onto `accountEffects`.
- **`data/ledgerEntries`**, `ledgerReports`, `ledgerCategories`, `ledgerBackup`,
  `domain/*`, `data/db`, and backup parsing are unchanged.
- **`app/labels.ts`** keeps account type labels; no screen re-declares them.

Applying the deletion test: deleting `accountEntries` would put entry
filtering, direction derivation, category/counterparty joining, and balance
summing into the screen, duplicating the balance rule. Deleting
`accountEntryCopy` would duplicate direction wording between visible rows and
accessible names. Deleting `returnFromEntryForm` would duplicate origin
inspection across every editable kind in `EntryEditorScreen`. Deleting the
account route would force the list inline into Accounts, losing per-account
scroll memory and deep links. Each earns its place.

## Interfaces

```ts
// app/router.ts
export type Route =
  | { name: 'home'; month: MonthKey }
  | { name: 'add' }
  | { name: 'add-income' }
  | { name: 'add-transfer' }
  | { name: 'accounts' }
  | { name: 'account'; accountId: string } // new
  | { name: 'backup' }
  | { name: 'categories' }
  | { name: 'category'; month: MonthKey; categoryId: string }
  | { name: 'entry'; entryId: string }
  | { name: 'income' }
  | { name: 'transfers' };

// app/navigation.ts
export function returnFromEntryForm(fallbackTarget: Route): void;

// data/ledgerShared.ts
export type AccountEntryKind = 'expense' | 'income' | 'transfer';
export type AccountEntryDirection = 'out' | 'in';

export interface AccountEntryListItem {
  id: string;
  kind: AccountEntryKind;
  date: LocalDate;
  amountMinor: number; // positive magnitude
  direction: AccountEntryDirection; // relative to this account
  categoryName: string | null; // expense/income; null for transfer
  otherAccountId: string | null; // transfer counterparty; null otherwise
  otherAccountName: string | null;
  otherAccountType: AccountType | null;
}

export interface AccountEntries {
  accountId: string;
  accountName: string;
  accountType: AccountType;
  balanceMinor: number; // ledger-signed; matches listAccountBalances
  rows: AccountEntryListItem[]; // all time, newest date first, no openings
}

export interface AccountEffect {
  accountId: string;
  amountMinor: number; // signed change to that account's balance
}

export function accountEffects(entry: Entry): AccountEffect[];

export interface Ledger {
  // unchanged: initialize, listAccounts, listAccountBalances, addAccount,
  // setOpeningBalance, renameAccount, categories, entries, reports, backup
  accountEntries(accountId: string): Promise<AccountEntries | null>;
}

// app/accountBalance.ts
export function accountBalanceText(
  type: AccountType,
  balanceMinor: number,
  settings: Settings,
): string;

// app/accountEntryCopy.ts
export const ACCOUNT_ENTRY_KIND_LABELS: Record<AccountEntryKind, string>;
export function accountEntryLabel(row: AccountEntryListItem): string;
export function accountEntryAmountText(
  accountType: AccountType,
  row: Pick<AccountEntryListItem, 'direction' | 'amountMinor'>,
  settings: Settings,
): string;
export function accountEntryAccessibleName(
  accountType: AccountType,
  row: AccountEntryListItem,
  settings: Settings,
): string;
```

`AccountsScreen` and `AccountEntriesScreen` props stay `{ ledger }` plus
`accountId` for the latter. No `Settings`, `Entry`, `Account`, `Category`, or
backup interface changes.

## Edge cases

| Case | Result |
|---|---|
| `#/accounts/<id>` deep link | Account view opens; Accounts tab active; Back replaces with Accounts; More visible |
| `#/accounts/<id>` unknown id | `Account not found`; Go to Accounts and Back replace/navigate to Accounts |
| `#/accounts/`, `#/accounts/a/b`, bad encoding | Parses as `accounts` list; no crash |
| `#/accounts/<id>?x=1` | Account view; query ignored |
| Account id with reserved characters | Encodes/decodes round-trip like entry ids |
| Accounts row open | Pushes account route; Accounts list scroll saved |
| Rename or starting point on Accounts | Unchanged inline flow; open button is a sibling, not a wrapper around those buttons |
| Account with only an opening | Header balance includes it; empty message; no movement row |
| Account with no entries and no opening | Balance zero; empty message |
| Opening set/changed/cleared while account view open | Balance updates through live query; no row appears |
| Expense on account | Appears on that account only; `out`; category name resolved |
| Income on account | Appears on that account only; `in`; category name resolved |
| Transfer source | Appears as `out` on source, label `to <destination>` |
| Transfer destination | Appears as `in` on destination, label `from <source>` |
| Self-transfer in hand-edited backup | One `out` row; balance net zero; no crash |
| Archived category | Row keeps its stored category name |
| Renamed category | Row shows current category name |
| Missing/uncategorized category | `Uncategorized` label, matching other lists |
| Unknown counterparty account | `Unknown account` label, type null |
| Credit card row | `more owed` for out, `less owed` for in; header balance uses owed/in credit wording |
| Same-date entries | Deterministic id-desc tie-break; newest date first |
| Tap row → correct amount/category/date → save | Returns to account list with place kept; row updated |
| Tap row → move expense/income to another account → save | Returns to origin account list; row no longer appears |
| Tap row → remove → last entry | Returns to account list; empty message shows |
| Tap row → cancel | Returns to account list with place kept |
| Tap row → top Back | Returns to account list with place kept |
| Deep link to entry (depth 0) | Existing fallback behavior (Home/category/income/transfers); no account origin |
| Entry opened from category/income/transfers | Existing save/remove/cancel returns unchanged |
| Add expense from account view via bar | Saves to Home at entry month as existing; not back to account |
| Zero accounts, account route | Gate replaces with `#/accounts` |
| Restore backup while account route open | Account view live-updates; unknown account → not found |
| 320px width | Account summary button, Rename/start buttons, and entry rows fit without horizontal scroll; targets ≥44px |
| Dark mode / reduced motion / focus / safe area | Existing rules preserved; new row button and list use them |
| Offline | All reads are local; no network path |

## Invariants the program design and tests must preserve

- Existing `Route` variants and hash shapes are unchanged; only the `account`
  route is added. `#/accounts` remains the list; `#/accounts/<id>` is the view.
- `location.hash` remains the source of truth; history state is optional
  metadata only. `returnFromEntryForm` uses history Back only when the origin
  is an account route and `depth > 0`; otherwise it delegates to
  `returnFromForm` unchanged.
- Account view metadata: main section `accounts`, not a form route, Back
  fallback `{ name: 'accounts' }`, More visible, Accounts tab current.
- One balance rule: `listAccountBalances()` and `accountEntries()` both sum
  `accountEffects(entry)`; the account view's `balanceMinor` equals the
  Accounts row balance for the same account in every state.
- `accountEntries` rows exclude `opening` entries and include every expense,
  income, and transfer affecting the account; a transfer appears once on each
  of its two accounts with opposite direction.
- Rows are all time, sorted date descending then id descending; no month,
  category, type, or text filter is applied.
- Rows never write; `accountEntries` is a read transaction and writes no
  settings, entries, accounts, or categories.
- Correction return: from an account origin, save and remove go Back to the
  account list; from any other origin, existing targets are unchanged.
- No ledger data, balance, spending total, category, target, account, or
  backup format changes; `SCHEMA_VERSION` stays `1`;
  `BACKUP_SCHEMA_VERSION` stays `3`.
- Accounts keeps rename, starting point, Start logging, Restore from backup,
  and its balance wording; the open button is separate from those controls.
- Screen content and copy outside the new account view, the Accounts open
  action, and the shared balance helper are unchanged; Income, Transfers,
  Home, Category detail, Categories, and Backup keep their behavior.
- Direction is never shown by colour alone; every row and control has a clear
  label and a ≥44×44px target; 320px has no horizontal scroll; dark mode,
  reduced motion, visible focus, and safe-area spacing keep working.
- Tests use real in-memory Dexie databases and synthetic data only; no
  `.scratch/` or real-ledger data.

## Testing

| Seam | Cases |
|---|---|
| `app/router` | Parse `#/accounts/<id>`, encoded id round-trip, query ignored; `#/accounts/`, multi-segment, invalid encoding → `accounts`; existing parse cases unchanged; `routeToHash` account |
| `app/navigation` | Route metadata row for `account` (section accounts, not form, Back `{accounts}`); `homeTabRoute` from account; `returnFromEntryForm` backs when origin is account and depth > 0, delegates to `returnFromForm` for category/income/transfers origin and depth 0; existing route metadata tests updated for the new route |
| `data/ledger` | `accountEntries`: null for unknown account; includes expense/income/transfer source and destination with direction; excludes opening from rows; includes opening in balance; balance equals `listAccountBalances`; all-time newest-date/id order; category names incl archived/renamed/uncategorized; counterparty names/types/unknown fallback; self-transfer edge; account with no entries; read writes nothing; `listAccountBalances` behavior unchanged after helper extraction |
| `app/accountBalance` / `app/accountEntryCopy` | Balance wording for checking, savings, credit owed/in credit/overdrawn; direction copy for checking/savings out/in and credit more/less owed; transfer to/from labels; accessible name format |
| `AccountsScreen` | Open button per account navigates to `account` route; accessible name includes name/type/balance; rename and starting point still work; existing balances/order/Start logging/Restore tests pass; inline forms replace row content without nested buttons |
| `AccountEntriesScreen` | Header name/type/balance wording; rows for expense/income/transfer both directions; clicking a row navigates to `entry`; empty message for no entries and opening-only account; not-found state and Go to Accounts; archived/renamed category labels; live update after add/correct/remove; loading state |
| `EntryEditorScreen` | From account origin: save, cancel, remove return to the account list (history Back), including moving an entry to another account and removing the last entry; from category/income/transfers origins existing returns unchanged; deep link fallbacks unchanged |
| `App` | Account route renders account view; deep link and unknown id; zero-account gate redirects account route to Accounts; Back returns Accounts; Accounts tab current; scroll/place restoration from entry correction; existing shell/nav suites updated for the new route |
| Existing suites | All ledger, domain, backup, and screen tests pass; no schema/backup/version expectation changes; tests use synthetic ledgers |

## Decision log

| Decision | Choice | Reversibility |
|---|---|---|
| Account view route | `#/accounts/<encoded id>`; `#/accounts` stays list | High; URL shape |
| Account route metadata | Accounts tab current, bar/More shown, Back → Accounts | High |
| Read model | `accountEntries(accountId): AccountEntries \| null`; derived, read-only | High; internal seam |
| Balance rule | Extract `accountEffects(entry)`; shared by balances and account view | High; pure helper |
| Starting point | Excluded from rows; included in balance | Scope-fixed |
| Direction model | Explicit `out`/`in` relative to the account; UI words `out`/`in` or `more owed`/`less owed` | High; presentation over stored facts |
| Ordering | Date desc, id desc; no creation-order promise | High |
| Accounts entry point | Button wrapping name/type/balance; rename/start remain sibling buttons | High |
| Correction return | `returnFromEntryForm`: Back when origin is an account, else existing `returnFromForm` | High; session history |
| Categories/counterparties | Resolved current names; archived kept; missing → Uncategorized/Unknown account | High |
| Indexes/storage | No new index, table, cache, or stored balance | High |
| Backup / schema | No change; `SCHEMA_VERSION` 1, `BACKUP_SCHEMA_VERSION` 3 | High |
| Filters/notes/statement import/global list | Deferred out of this slice | Scope-fixed |
| Visual restyle | None beyond the new open button and entry list | High |

## Wayfinder check

The destination is unchanged: the owner uses the app as their only ledger —
records movements quickly, sees this month by category against targets, and
can trust and audit the ledger. Slice 13 is the next movement from the
2027-01-01 scope gate: the ledger records every movement and shows balances,
and the missing view is one account's history for checking what was just added
and comparing against a statement.

The scope fixed the content (all movements on one account, all time, newest
first), the direction requirement, correction return, and the exclusions
(no filters, notes, statement import, reconciliation, global list, net worth,
or data change). This architecture introduces no new fog or ticket-sized
question beyond the implementation decisions recorded above. The only
compatibility surface is the new account URL, which affects no stored data or
backups and can fall back to Accounts for unknown ids.

## Domain-model check

No new domain term. `CONTEXT.md` already defines Account, Entry, Expense,
Income, Transfer, Balance, Opening balance, Correction, and Removal. "Account
view", "account entries", "out/in", and "more/less owed" are UI descriptions,
not ledger concepts. The docs keep **entry** (and user-facing **movement**)
rather than "transaction". No ADR is warranted: no stored shape, compatibility
boundary, or hard-to-reverse decision moves.
