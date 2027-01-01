# Slice 13 Program Design Spec — See every entry on an account

- **Gate:** Slice Program Design (workflow step 5).
- **Status:** program design decided 2027-01-01; built and reviewed
  2027-01-01; closed out 2027-01-01; deployed 2027-01-01.
- **Sources:** `docs/product/slices/slice-13-scope.md`,
  `docs/architecture/slices/slice-13-architecture.md`,
  `docs/agents/slice-13-architecture-handoff.md`,
  `docs/architecture/north-star.md`, `CONTEXT.md`, and the current `src/` code.
- **Endpoints:** none. The app is static files plus IndexedDB; `Ledger` is the
  whole application API. This slice adds one hash route, one read-only ledger
  method, one screen, one navigation helper, and presentation helpers. No
  network call, server-side validation, table, index, or backup change.
- **Prototype:** none. The account view is a list over an existing derived read
  model; the only width-sensitive surface is the Accounts row with its new
  open button and the entry row grid, both specified in §6.6 and verified
  manually in §9. No new interaction state machine or uncertain layout needs a
  throwaway prototype.

---

## 1. Problem Statement

The owner can see each account's balance, this month's spending by category,
all income, and all transfers. They cannot open one account and see everything
that happened on it. To check an entry just added or compare an account with a
statement, they must search Home by category and month, the Income list, and
the Transfers list separately and reconstruct the account's history by hand.

This slice makes each account open into its complete list of movements. It
changes no entry kind, balance rule, spending total, category, target, or
backup. It adds one account view, the way into it from Accounts, and the
correction return path back to it.

## 2. Solution

1. Add one route, `{ name: 'account'; accountId }`, at
   `#/accounts/<encoded account id>`; `#/accounts` stays the Accounts list.
2. Add one read-only ledger method,
   `accountEntries(accountId): Promise<AccountEntries | null>`, returning the
   account's name, type, ledger-signed balance, and its non-opening movement
   rows with direction, category name, or counterparty account. Extract
   `accountEffects(entry)` so `listAccountBalances()` and `accountEntries()`
   share one balance rule.
3. Add `AccountEntriesScreen` with loading, not-found, empty, and list states.
   Rows show kind, category or `to/from <other account>`, direction copy
   (`out`/`in` for checking and savings, `more owed`/`less owed` for credit),
   and date. Tapping a row opens the existing correction screen.
4. Make each Accounts row's name, type, and balance one button that opens the
   account view; keep Rename and starting-point controls as sibling buttons.
   Move balance wording into a shared `accountBalanceText` helper.
5. Add `returnFromEntryForm(fallbackTarget)` so save and remove from an entry
   opened on an account go Back to that account list; all other origins keep
   their existing `returnFromForm` behavior.

No existing route shape, screen content outside these additions, ledger write
path, or backup format changes. `SCHEMA_VERSION` stays `1`;
`BACKUP_SCHEMA_VERSION` stays `3`.

## 3. User Stories

### Open an account and see its entries

1. As a user, I want to open any account from Accounts so that I can see its
   full history in one place.
2. As a user, I want the account view to show the account's name, type, and
   current balance so that I know which account and amount I am looking at.
3. As a user, I want every expense, income, and transfer that affected the
   account listed all time, newest date first, so that the latest entry is at
   the top and I can scan a statement by date.
4. As a user, I want a transfer to appear as leaving the account on the source
   and arriving on the destination, naming the other account, so that I can
   understand both sides of a card payment or savings move.
5. As a user, I want each row to make direction clear in words, so that I can
   tell money out from money in, and on a credit card whether what I owed went
   up or down.
6. As a user, I want the starting point excluded from the movement list but
   still included in the balance, so that the list holds movements only and the
   balance still matches Accounts.
7. As a user, I want an archived category to keep its label and a renamed
   category to show its current name, so that history stays readable.
8. As a user, I want an empty account to say so, including an account whose
   only entry is its starting point, so that I do not think data failed to load.
9. As a user, I want the account balance to match Accounts and update straight
   away after an add, correction, or removal, so that I can trust the number.

### Correct an entry from the account list

10. As a user, I want tapping an entry to open the same correction screen used
    everywhere else, so that I do not learn a second edit flow.
11. As a user, I want saving, cancelling, or removing an entry to return to the
    account list at the same place, so that correcting one row does not lose
    my position.
12. As a user, I want moving an entry to another account to remove it from this
    account's list after saving, so that the list matches the account.
13. As a user, I want Back and the phone's Back gesture to return to Accounts
    and keep my place, so that the account view is not a dead end.

### Keep everything else unchanged

14. As a user, I want Accounts to keep rename and starting-point controls, so
    that the new way into the account does not take them away.
15. As a user, I want Home, Income, Transfers, Category detail, Categories,
    and Backup unchanged, so that this slice only adds the account view.
16. As a user, I want spending totals, targets, balances, and backups unchanged,
    so that viewing an account cannot change my data.
17. As a user, I want the app to keep working offline, so that the account view
    adds no network dependency.

### Phone-first and accessible

18. As a phone user, I want the account view to fit at 320px with no horizontal
    scroll and all targets at least 44×44px.
19. As a screen-reader user, I want each row announced with its kind, category
    or other account, amount direction, and date, and the account header
    announced with name, type, and balance.
20. As a dark-mode, reduced-motion, or keyboard user, I want the existing
    contrast, motion, focus, and safe-area behavior preserved.

## 4. Seams and Call Stacks

### 4.1 Seams

| Module | Responsibility in this slice |
|---|---|
| `app/router.ts` | Adds `account` to `Route`; parses `#/accounts/<encoded id>` with fallback to `accounts`; formats the account hash. Existing routes unchanged. |
| `app/navigation.ts` | Adds the `account` `routeMeta` row (section `accounts`, not form, Back `{ accounts }`) and `returnFromEntryForm(fallbackTarget)`. Existing navigation behavior unchanged. |
| `app/App.tsx` | Adds the `account` switch case rendering `AccountEntriesScreen`; imports it. Zero-account gate unchanged (account route redirects to Accounts when no accounts exist). |
| `app/AccountsScreen.tsx` | Wraps name/type/balance in an open button navigating to the account route; imports `accountBalanceText` instead of local `balanceText`; keeps rename, starting point, add, Start logging, Restore. |
| `app/screens/AccountEntriesScreen.tsx` (new) | Reads `accountEntries(accountId)` and settings through `Ledger`; renders loading, not-found, empty, and list states; row buttons navigate to `entry`. |
| `app/accountBalance.ts` (new) | `accountBalanceText(type, balanceMinor, settings)` shared by Accounts and the account view. |
| `app/accountEntryCopy.ts` (new) | `ACCOUNT_ENTRY_KIND_LABELS`, `accountEntryLabel`, `accountEntryAmountText`, `accountEntryAccessibleName` for row copy and spoken labels. |
| `app/screens/EntryEditorScreen.tsx` | Uses `returnFromEntryForm` for save/remove of expense, income, and transfer; cancel/top Back/not-found keep `goBack`. |
| `data/ledgerShared.ts` | Adds `AccountEntryKind`, `AccountEntryDirection`, `AccountEntryListItem`, `AccountEntries`, `AccountEffect`, `accountEffects(entry)`, and `Ledger.accountEntries`. |
| `data/ledger.ts` | Re-exports the new types; `createLedger` composition unchanged (picks up `accountEntries` from `createAccountsApi`). |
| `data/ledgerAccounts.ts` | Adds `accountEntries(accountId)`; refactors `listAccountBalances()` onto `accountEffects(entry)` with identical output. |
| `styles.css` | Adds `.account-open`, `.account-entry-list*`, and `.account-view-summary`; reuses global 44px button minimum, focus ring, palette, dark-mode, reduced-motion, safe-area rules. |
| `src/app/router.test.ts`, `navigation.test.ts`, `App.test.tsx`, `AccountsScreen.test.tsx`, `EntryEditorScreen.test.tsx`, new `AccountEntriesScreen.test.tsx`, `src/data/ledger.test.ts` | New coverage and table updates per §8. |

No `data/db.ts`, `domain/*`, backup parser, `Settings`, `Entry`, `Account`, or
`Category` shape changes. No new dependency. `Ledger` remains the single
persistence seam; the new screen imports no `data/db` or Dexie table.

### 4.2 Open an account from Accounts

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps the account summary button | `AccountsScreen` open button | Button has accessible name `View entries for <name>, <type>, <balance>`. |
| 2 | button `onClick` | `navigate({ name: 'account', accountId: row.id })` | Pushes `#/accounts/<encodeURIComponent(id)>` with `{ appNav: { depth: depth + 1, from: '#/accounts' } }`. |
| 3 | `navigate` | `window.history.pushState` + `app:navigate` | URL updates; `useHashRoute` parses `account`; `App` renders `AccountEntriesScreen`; `AppShell` keeps the bar and More visible, marks Accounts current, shows top Back, restores the account view's saved scroll or top. |
| 4 | `AccountEntriesScreen` | `useLiveQuery(() => ledger.accountEntries(accountId))` | Renders loading, not-found, empty, or rows. |

The open button wraps only the name, type, and balance spans. Rename and
starting-point buttons remain siblings; there are no nested buttons.

### 4.3 Read the account view

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | screen mount / live query invalidation | `ledger.accountEntries(accountId)` | One `r` transaction over `accounts`, `entries`, `categories`. |
| 2 | read | `db.accounts.get(accountId)` | Missing → `null`; screen shows Account not found. |
| 3 | read | `db.entries.toArray()` | For each entry, `accountEffects(entry)`; sum effects matching `accountId` into `balanceMinor`; keep non-opening affecting entries as rows with direction. |
| 4 | sort | rows | `date` descending, then `id` descending. |
| 5 | resolve | `db.categories.bulkGet(categoryIds)` + `db.accounts.bulkGet(otherAccountIds)` | Expense/income rows get current category name or `Uncategorized`; transfer rows get counterparty name/type or `Unknown account`/`null`. |
| 6 | return | `{ accountId, accountName, accountType, balanceMinor, rows }` | Screen renders header and list; no write occurs. |

### 4.4 Correct an entry from the account list

| Step | Caller | Callee | Effect |
|---|---|---|---|
| 1 | user taps a row | `AccountEntriesScreen` row button | `navigate({ name: 'entry', entryId: row.id })`; history `from` is the account hash. |
| 2 | user cancels or taps top Back | `EntryEditorScreen` / shell | `goBack(kindFallback)` / `goBack(routeFallback)`; depth > 0 → `history.back()` returns to the account list with scroll restored. |
| 3 | user saves or removes | `EntryEditorScreen` callback | `returnFromEntryForm(fallbackTarget)`. |
| 4 | `returnFromEntryForm` | `readHistoryState()` + `parseHash(from)` | If `depth > 0` and origin parses to `account`, `window.history.back()`; else delegate to `returnFromForm(fallbackTarget)`. |
| 5 | history back | `useHashRoute` + live query | Account list reappears with restored scroll; rows/balance reflect the saved, moved, or removed entry. |

Expense removal keeps its existing `categoryEntries` empty-category fallback
calculation before calling `returnFromEntryForm`; when the origin is an
account, the helper backs and ignores that fallback. Add forms keep
`returnFromForm` and are unaffected.

### 4.5 Deep link and unknown account

| Step | Caller | Effect |
|---|---|---|
| 1 | `#/accounts/<id>` with accounts present | `parseHash` returns `account`; `App` renders the screen; Accounts tab current; top Back present. |
| 2 | top Back at depth 0 | `goBack({ name: 'accounts' })` replaces the entry with `#/accounts`. |
| 3 | unknown account id | `accountEntries` returns `null`; screen shows `Account not found`; Go to Accounts calls `goBack({ name: 'accounts' })` (back if history exists, replace at depth 0). |
| 4 | zero accounts | `App` gate redirects the account route to `#/accounts`, as for other non-Accounts/Backup routes. |
| 5 | malformed `#/accounts/`, `#/accounts/a/b`, bad encoding | `parseHash` returns `{ name: 'accounts' }`; Accounts list renders. |

## 5. Data Contract

### 5.1 Route union and hash parsing

`app/router.ts`:

```ts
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
```

Replace the duplicate per-route segment parsers with one shared helper:

```ts
function parsePathSegment(path: string, prefix: string): string | null {
  const raw = path.slice(prefix.length);
  if (raw === '' || raw.includes('/')) {
    return null;
  }
  try {
    const segment = decodeURIComponent(raw);
    return segment === '' ? null : segment;
  } catch {
    return null;
  }
}
```

In `parseHash`, after the exact `if (path === '/accounts')` check and before
the generic month/category handling:

```ts
if (path.startsWith('/accounts/')) {
  const accountId = parsePathSegment(path, '/accounts/');
  if (accountId === null) {
    return { name: 'accounts' };
  }
  return { name: 'account', accountId };
}
```

`routeToHash` adds:

```ts
case 'account':
  return `#/accounts/${encodeURIComponent(route.accountId)}`;
```

Exact parse cases:

| Hash | Result |
|---|---|
| `#/accounts` | `{ name: 'accounts' }` (unchanged) |
| `#/accounts?x=1` | `{ name: 'accounts' }` (unchanged) |
| `#/accounts/acct-a` | `{ name: 'account', accountId: 'acct-a' }` |
| `#/accounts/acct-a?x=1` | `{ name: 'account', accountId: 'acct-a' }` |
| `#/accounts/abc%2Fdef` | `{ name: 'account', accountId: 'abc/def' }` |
| `#/accounts/` | `{ name: 'accounts' }` |
| `#/accounts/a/b` | `{ name: 'accounts' }` |
| `#/accounts/%E0%A4%A` | `{ name: 'accounts' }` |

### 5.2 Navigation metadata and `returnFromEntryForm`

`app/navigation.ts` adds one `routeMeta` case:

```ts
case 'account':
  return {
    section: 'accounts',
    form: false,
    back: { name: 'accounts' },
  };
```

Exact metadata:

| Route | `isFormRoute` | `mainSectionFor` | `backFallbackFor` |
|---|---|---|---|
| `account` | `false` | `accounts` | `{ name: 'accounts' }` |

`homeTabRoute({ name: 'account', accountId })` returns
`{ name: 'home', month: homeMonthForTab() }` via the existing default branch.
The shell Accounts tab calls `navigate({ name: 'accounts' })` from the account
route because `route.name !== 'accounts'`; tapping Accounts while already on
`#/accounts` remains a no-op.

Add:

```ts
export function returnFromEntryForm(fallbackTarget: Route): void {
  const state = readHistoryState();
  const from = state.appNav?.from;
  if (
    (state.appNav?.depth ?? 0) > 0 &&
    from !== undefined &&
    parseHash(from).name === 'account'
  ) {
    window.history.back();
    return;
  }
  returnFromForm(fallbackTarget);
}
```

Exact behavior:

| Current state | Result |
|---|---|
| depth > 0, `from` parses to `account` | `window.history.back()`; fallback ignored |
| depth 0, even if `from` is an account hash | delegates to `returnFromForm(fallbackTarget)` (replace target) |
| depth > 0, `from` is category/Home/Income/Transfers/other | delegates to `returnFromForm(fallbackTarget)` unchanged |
| malformed/missing state | depth 0 → delegates to `returnFromForm(fallbackTarget)` |

### 5.3 Read-model types and `accountEffects`

`data/ledgerShared.ts` adds:

```ts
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

export function accountEffects(entry: Entry): AccountEffect[] {
  switch (entry.kind) {
    case 'opening':
      return [{ accountId: entry.accountId, amountMinor: entry.amountMinor }];
    case 'expense':
      return [
        { accountId: entry.accountId, amountMinor: -entry.amountMinor },
      ];
    case 'income':
      return [{ accountId: entry.accountId, amountMinor: entry.amountMinor }];
    case 'transfer': {
      const effects: AccountEffect[] = [
        { accountId: entry.accountId, amountMinor: -entry.amountMinor },
      ];
      if (entry.toAccountId !== undefined) {
        effects.push({
          accountId: entry.toAccountId,
          amountMinor: entry.amountMinor,
        });
      }
      return effects;
    }
    default: {
      const exhaustive: never = entry.kind;
      throw new Error(`Unhandled entry kind: ${exhaustive}`);
    }
  }
}
```

`Ledger` adds:

```ts
accountEntries(accountId: string): Promise<AccountEntries | null>;
```

`data/ledger.ts` re-exports `AccountEffect`, `AccountEntries`,
`AccountEntryDirection`, `AccountEntryKind`, and `AccountEntryListItem`.

### 5.4 `listAccountBalances` refactor

In `data/ledgerAccounts.ts`, replace the per-entry `switch` with:

```ts
for (const entry of entries) {
  if (entry.kind === 'opening' && knownAccountIds.has(entry.accountId)) {
    addEffect(openingSums, entry.accountId, entry.amountMinor);
    openingAccountIds.add(entry.accountId);
  }
  for (const effect of accountEffects(entry)) {
    if (knownAccountIds.has(effect.accountId)) {
      addEffect(balances, effect.accountId, effect.amountMinor);
    }
  }
}
```

All existing `knownAccountIds` filtering, opening sums,
`hasOpeningBalance`, `balance === 0 ? 0 : balance`, output order, and return
shape are unchanged.

### 5.5 `accountEntries(accountId)` implementation

In `createAccountsApi(db)`:

```ts
async accountEntries(
  accountId: string,
): Promise<AccountEntries | null> {
  return db.transaction(
    'r',
    db.accounts,
    db.entries,
    db.categories,
    async () => {
      const account = await db.accounts.get(accountId);
      if (!account) {
        return null;
      }

      const entries = await db.entries.toArray();
      let balance = 0;
      const affecting: Array<{
        entry: Entry;
        direction: AccountEntryDirection;
      }> = [];

      for (const entry of entries) {
        let effect = 0;
        let affects = false;
        for (const part of accountEffects(entry)) {
          if (part.accountId === accountId) {
            affects = true;
            effect += part.amountMinor;
          }
        }
        if (!affects) {
          continue;
        }
        balance += effect;
        if (entry.kind === 'opening') {
          continue;
        }
        const direction: AccountEntryDirection =
          entry.kind === 'expense'
            ? 'out'
            : entry.kind === 'income'
              ? 'in'
              : entry.accountId === accountId
                ? 'out'
                : 'in';
        affecting.push({ entry, direction });
      }

      affecting.sort(
        (left, right) =>
          right.entry.date.localeCompare(left.entry.date) ||
          right.entry.id.localeCompare(left.entry.id),
      );

      const categoryIds = [
        ...new Set(
          affecting.flatMap(({ entry }) =>
            (entry.kind === 'expense' || entry.kind === 'income') &&
            entry.categoryId !== undefined
              ? [entry.categoryId]
              : [],
          ),
        ),
      ];
      const otherAccountIds = [
        ...new Set(
          affecting.flatMap(({ entry }) => {
            if (entry.kind !== 'transfer') {
              return [];
            }
            const otherId =
              entry.accountId === accountId
                ? entry.toAccountId
                : entry.accountId;
            return otherId === undefined || otherId === ''
              ? []
              : [otherId];
          }),
        ),
      ];

      const categories = await db.categories.bulkGet(categoryIds);
      const categoryById = new Map<string, Category>();
      categories.forEach((category, index) => {
        const categoryId = categoryIds[index];
        if (category && categoryId !== undefined) {
          categoryById.set(categoryId, category);
        }
      });

      const otherAccounts = await db.accounts.bulkGet(otherAccountIds);
      const otherAccountById = new Map<string, Account>();
      otherAccounts.forEach((other, index) => {
        const otherId = otherAccountIds[index];
        if (other && otherId !== undefined) {
          otherAccountById.set(otherId, other);
        }
      });

      const rows: AccountEntryListItem[] = affecting.map(
        ({ entry, direction }) => {
          if (entry.kind === 'transfer') {
            const otherId =
              entry.accountId === accountId
                ? (entry.toAccountId ?? '')
                : entry.accountId;
            const other =
              otherId === '' ? undefined : otherAccountById.get(otherId);
            return {
              id: entry.id,
              kind: 'transfer',
              date: entry.date,
              amountMinor: entry.amountMinor,
              direction,
              categoryName: null,
              otherAccountId: otherId,
              otherAccountName: other?.name ?? 'Unknown account',
              otherAccountType: other?.type ?? null,
            };
          }
          const category =
            entry.categoryId === undefined
              ? undefined
              : categoryById.get(entry.categoryId);
          return {
            id: entry.id,
            kind: entry.kind,
            date: entry.date,
            amountMinor: entry.amountMinor,
            direction,
            categoryName: category?.name ?? UNCATEGORIZED_LABEL,
            otherAccountId: null,
            otherAccountName: null,
            otherAccountType: null,
          };
        },
      );

      return {
        accountId,
        accountName: account.name,
        accountType: account.type,
        balanceMinor: balance === 0 ? 0 : balance,
        rows,
      };
    },
  );
}
```

Imports in `ledgerAccounts.ts` add `Account`, `Category`, `Entry` from
`../domain/types`, and `accountEffects`, `AccountEntries`,
`AccountEntryDirection`, `AccountEntryListItem` from `./ledgerShared`.
`UNCATEGORIZED_LABEL` is already exported from `./ledgerShared`; import it.

Exact rules:

- Rows include expense where `accountId` matches; income where `accountId`
  matches; transfer where `accountId` or `toAccountId` matches, once per
  matching account.
- Rows exclude every `opening` entry. Balance includes openings.
- Direction: expense `out`, income `in`; transfer `out` when
  `entry.accountId === accountId` (source), else `in` (destination). A
  self-transfer (same source and destination id) is one `out` row and nets
  zero in the balance.
- Category name for expense/income: current stored name; missing/undefined
  category → `UNCATEGORIZED_LABEL`; archived categories are not filtered.
- Transfer counterparty: `otherAccountId` is `toAccountId` when source,
  `accountId` when destination; missing `toAccountId` → `''`; unknown
  account → `otherAccountName: 'Unknown account'`, `otherAccountType: null`;
  expense/income fields are `null`.
- Ordering: `date` descending, then `id` descending. Entries store a date, not
  an added timestamp; "newest" means newest date, and the id tie-break is
  deterministic only.
- `balanceMinor` is `0` not `-0`, ledger-signed, and equal to the matching
  `listAccountBalances()` row.
- No write path, index, table, cache, or settings write changes.

## 6. UI Contract

### 6.1 `app/accountBalance.ts` (new)

```ts
import type { AccountType, Settings } from '../domain/types';
import { formatAmount } from '../domain/money';

export function accountBalanceText(
  type: AccountType,
  balanceMinor: number,
  settings: Settings,
): string {
  const formatted = (amountMinor: number) =>
    formatAmount(
      amountMinor,
      settings.currency,
      settings.currencyExponent,
    );

  if (type === 'credit') {
    if (balanceMinor < 0) {
      return `${formatted(-balanceMinor)} owed`;
    }
    if (balanceMinor === 0) {
      return `${formatted(0)} owed`;
    }
    return `${formatted(balanceMinor)} in credit`;
  }

  if (balanceMinor < 0) {
    return `${formatted(balanceMinor)} overdrawn`;
  }
  return formatted(balanceMinor);
}
```

This is the exact body currently in `AccountsScreen.tsx`'s `balanceText`,
with the row argument replaced by `(type, balanceMinor)`. `AccountsScreen`
deletes its local helper and calls
`accountBalanceText(row.type, row.balanceMinor, settings)`.

### 6.2 `app/accountEntryCopy.ts` (new)

```ts
import type { AccountType, Settings } from '../domain/types';
import {
  UNCATEGORIZED_LABEL,
  type AccountEntryKind,
  type AccountEntryListItem,
} from '../data/ledger';
import { formatAmount } from '../domain/money';
import { accountWithTypeLabel } from './labels';

export const ACCOUNT_ENTRY_KIND_LABELS: Record<AccountEntryKind, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
};

export function accountEntryLabel(row: AccountEntryListItem): string {
  if (row.kind !== 'transfer') {
    return row.categoryName ?? UNCATEGORIZED_LABEL;
  }
  const other = accountWithTypeLabel(
    row.otherAccountName ?? 'Unknown account',
    row.otherAccountType,
  );
  return row.direction === 'out' ? `to ${other}` : `from ${other}`;
}

export function accountEntryAmountText(
  accountType: AccountType,
  row: Pick<AccountEntryListItem, 'direction' | 'amountMinor'>,
  settings: Settings,
): string {
  const formatted = formatAmount(
    row.amountMinor,
    settings.currency,
    settings.currencyExponent,
  );
  if (accountType === 'credit') {
    return row.direction === 'out'
      ? `${formatted} more owed`
      : `${formatted} less owed`;
  }
  return row.direction === 'out' ? `${formatted} out` : `${formatted} in`;
}

export function accountEntryAccessibleName(
  accountType: AccountType,
  row: AccountEntryListItem,
  settings: Settings,
): string {
  return `${ACCOUNT_ENTRY_KIND_LABELS[row.kind]}: ${accountEntryLabel(row)}, ${accountEntryAmountText(accountType, row, settings)}, ${row.date}`;
}
```

Exact copy examples:

| Account type | Row | Visible kind | Visible label | Visible amount | Accessible name |
|---|---|---|---|---|---|
| checking | expense Groceries 1234 | `Expense` | `Groceries` | `$12.34 out` | `Expense: Groceries, $12.34 out, 2026-12-01` |
| checking | income Salary 200000 | `Income` | `Salary` | `$2,000.00 in` | `Income: Salary, $2,000.00 in, 2026-12-15` |
| checking | transfer to Visa 24000 | `Transfer` | `to Visa · Credit card` | `$240.00 out` | `Transfer: to Visa · Credit card, $240.00 out, 2026-12-10` |
| credit | expense Groceries 1234 | `Expense` | `Groceries` | `$12.34 more owed` | `Expense: Groceries, $12.34 more owed, 2026-12-01` |
| credit | transfer from Checking 24000 | `Transfer` | `from Checking · Checking` | `$240.00 less owed` | `Transfer: from Checking · Checking, $240.00 less owed, 2026-12-10` |

Direction is carried by words in both visible and accessible copy; no
colour-only cue.

### 6.3 `AccountsScreen` row

In the normal (non-editor) branch of each `li`, replace the three standalone
spans with one open button and keep the existing buttons:

```tsx
<button
  type="button"
  className="account-open"
  disabled={rowBusy}
  aria-label={`View entries for ${row.name}, ${ACCOUNT_TYPE_LABELS[row.type]}, ${accountBalanceText(row.type, row.balanceMinor, settings)}`}
  onClick={() => navigate({ name: 'account', accountId: row.id })}
>
  <span className="account-name">{row.name}</span>
  <span className="account-type">
    {ACCOUNT_TYPE_LABELS[row.type]}
  </span>
  <span className="account-balance">
    {accountBalanceText(row.type, row.balanceMinor, settings)}
  </span>
</button>
<button
  type="button"
  disabled={rowBusy}
  onClick={() => startRename(row.id, row.name)}
>
  Rename
</button>
<button
  type="button"
  disabled={rowBusy}
  onClick={() => startOpening(row)}
>
  {row.hasOpeningBalance
    ? `Edit starting point for ${row.name}`
    : `Set starting point for ${row.name}`}
</button>
{!row.hasOpeningBalance ? (
  <p className="hint account-hint">
    No starting point set. The balance is the sum of recorded movements.
  </p>
) : null}
```

- Rename and opening inline forms replace the normal branch as today; the open
  button is not rendered while a row editor is open.
- `Start logging`, `Restore from backup`, the add-account form, hints, and
  all copy are unchanged.
- The open button's accessible name is exactly
  `View entries for <name>, <type label>, <balance text>`.

### 6.4 `AccountEntriesScreen` (new)

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import type { Ledger } from '../../data/ledger';
import { accountBalanceText } from '../accountBalance';
import {
  ACCOUNT_ENTRY_KIND_LABELS,
  accountEntryAccessibleName,
  accountEntryAmountText,
  accountEntryLabel,
} from '../accountEntryCopy';
import { ACCOUNT_TYPE_LABELS } from '../labels';
import { goBack, navigate } from '../navigation';

export function AccountEntriesScreen({
  ledger,
  accountId,
}: {
  ledger: Ledger;
  accountId: string;
}) {
  const entries = useLiveQuery(
    () => ledger.accountEntries(accountId),
    [ledger, accountId],
  );
  const settings = useLiveQuery(() => ledger.getSettings(), [ledger]);

  if (entries === undefined || settings === undefined) {
    return <p>Loading…</p>;
  }

  if (entries === null) {
    return (
      <section>
        <h1>Account not found</h1>
        <p>This account no longer exists.</p>
        <div className="actions">
          <button
            type="button"
            onClick={() => goBack({ name: 'accounts' })}
          >
            Go to Accounts
          </button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <h1>{entries.accountName}</h1>
      <p className="account-view-summary">
        <span className="account-type">
          {ACCOUNT_TYPE_LABELS[entries.accountType]}
        </span>{' · '}
        <span className="account-balance">
          {accountBalanceText(
            entries.accountType,
            entries.balanceMinor,
            settings,
          )}
        </span>
      </p>

      {entries.rows.length === 0 ? (
        <p className="empty-state">No entries on this account yet.</p>
      ) : (
        <ul className="account-entry-list">
          {entries.rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                aria-label={accountEntryAccessibleName(
                  entries.accountType,
                  row,
                  settings,
                )}
                onClick={() =>
                  navigate({ name: 'entry', entryId: row.id })
                }
              >
                <span className="account-entry-kind">
                  {ACCOUNT_ENTRY_KIND_LABELS[row.kind]}
                </span>
                <span className="account-entry-label">
                  {accountEntryLabel(row)}
                </span>
                <span className="account-entry-amount">
                  {accountEntryAmountText(
                    entries.accountType,
                    row,
                    settings,
                  )}
                </span>
                <span className="account-entry-date">{row.date}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

Exact copy:

| Context | Copy |
|---|---|
| Heading (existing account) | account name |
| Summary line | `<type label> · <balance text>` via `.account-type` and `.account-balance` spans |
| Empty state | `No entries on this account yet.` |
| Not-found heading | `Account not found` |
| Not-found copy | `This account no longer exists.` |
| Not-found button | `Go to Accounts` |
| Loading | `Loading…` (existing) |

### 6.5 `App` and `EntryEditorScreen`

`app/App.tsx` imports `AccountEntriesScreen` and adds:

```tsx
case 'account':
  screen = (
    <AccountEntriesScreen
      ledger={ledger}
      accountId={route.accountId}
    />
  );
  break;
```

The zero-account gate and route redirect effect are unchanged. Because
`route.name !== 'accounts'` and `!== 'backup'`, an `account` route with zero
accounts is redirected to `#/accounts` like other gated routes.

`app/screens/EntryEditorScreen.tsx` imports `returnFromEntryForm` instead of
`returnFromForm` (keeping `goBack` and `homeMonthForTab`) and changes exactly
these callbacks:

- Expense `onSaved`:
  `returnFromEntryForm({ name: 'category', month: monthOf(saved.date), categoryId: saved.categoryId ?? UNCATEGORIZED_CATEGORY_ID })`.
- Expense `onRemoved`: keep the existing `ledger.categoryEntries` remaining
  calculation, then
  `returnFromEntryForm(remaining.rows.length === 0 ? { name: 'home', month } : { name: 'category', month, categoryId })`.
- Income `onSaved` / `onRemoved`: `returnFromEntryForm({ name: 'income' })`.
- Transfer `onSaved` / `onRemoved`:
  `returnFromEntryForm({ name: 'transfers' })`.

Expense/income/transfer `onCancel` and `onNotFoundBack` stay `goBack(...)`;
`goHome` and `EntryGone` stay unchanged. Add forms (`AddExpenseScreen`,
`AddIncomeScreen`, `AddTransferScreen`) keep `returnFromForm`/`goBack`.

### 6.6 Styling contract

Add to `src/styles.css` (existing global `button` already gives 44×44px
minimum, focus-visible ring, and `font: inherit`; existing `.account-type`
color `#475569`, `.account-balance` tabular numerals, `.account-hint`, and
`.empty-state` are reused):

```css
.account-open {
  display: flex;
  flex: 1 1 12rem;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
}

.account-open .account-name {
  flex: 1;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.account-view-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0 0 1rem;
}

.account-entry-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.account-entry-list li {
  border-bottom: 1px solid #e2e8f0;
}

.account-entry-list button {
  display: grid;
  width: 100%;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.25rem 1rem;
  padding: 0.75rem 0;
  border: 0;
  background: transparent;
  text-align: left;
}

.account-entry-kind {
  grid-column: 1 / -1;
  color: #475569;
  font-size: 0.85rem;
}

.account-entry-label {
  overflow-wrap: anywhere;
}

.account-entry-amount {
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.account-entry-date {
  color: #475569;
}

@media (prefers-color-scheme: dark) {
  .account-entry-list li {
    border-bottom-color: #334155;
  }

  .account-entry-kind,
  .account-entry-date {
    color: #94a3b8;
  }
}
```

- `.account-open` uses `flex: 1 1 12rem` so the summary takes the row and
  Rename/starting-point buttons stay beside it when width allows and wrap below
  at 320px, with no horizontal scroll.
- `.account-entry-list button` inherits the global 44px minimum height; the
  grid gives kind on its own line, label left, amount right, date below.
- No new colour palette, typography scale, icon, card, transition, or
  breakpoint. Dark mode reuses the existing border/date colors; focus ring and
  reduced-motion behavior are unchanged.

## 7. Edge Cases

| Case | Result |
|---|---|
| `#/accounts/<id>` with existing account | Account view renders; Accounts tab current; bar/More visible; top Back present |
| `#/accounts/<id>` with unknown id | `Account not found`; `Go to Accounts` and Back go to Accounts (back if history, replace at depth 0) |
| `#/accounts/`, `#/accounts/a/b`, bad encoding | `parseHash` → `{ name: 'accounts' }`; Accounts list renders |
| `#/accounts/<id>?x=1` | Account view; query ignored |
| Account id with reserved characters | Encodes/decodes round-trip like entry ids |
| Accounts row open button | Pushes account route; Accounts list scroll saved under `#/accounts` |
| Accounts rename or starting point | Inline flow unchanged; open button not rendered while row editor is open; no navigation occurs |
| Account with only opening | Empty message; header balance includes opening; no opening row |
| Account with no entries and no opening | Balance zero; empty message |
| Opening set/changed/cleared while account view open | Header balance updates live; no row appears |
| Expense on account | One `out` row on that account only; current category name |
| Income on account | One `in` row on that account only; current category name |
| Transfer source | One `out` row on source with label `to <destination>`; balance decreases by amount |
| Transfer destination | One `in` row on destination with label `from <source>`; balance increases by amount |
| Self-transfer in hand-edited backup | One `out` row; balance nets zero; no crash |
| Archived category | Row keeps stored name; no archive filter |
| Renamed category | Row shows current name |
| Missing/undefined category | `Uncategorized` label |
| Unknown counterparty account | `Unknown account` label, type null |
| Credit card row | `more owed` for out, `less owed` for in; header balance uses owed/in credit wording |
| Same-date entries | Deterministic id-desc tie-break; newest date first |
| Tap row → correct amount/category/date → save | Returns to account list with scroll restored; row updated; balance updated |
| Tap row → move expense/income to another account → save | Returns to origin account list; row no longer appears there |
| Tap row → remove → last entry | Returns to account list; empty message shows |
| Tap row → cancel | Returns to account list with scroll restored; entry unchanged |
| Tap row → top Back | Returns to account list with scroll restored |
| Deep link to entry at depth 0 | Existing fallback behavior; no account origin |
| Entry opened from category/income/transfers | Existing save/remove/cancel returns unchanged via `returnFromForm` delegation |
| Add expense from account view via bar | Saves to Home at entry month as existing; not back to account |
| Accounts tab tapped on account view | Navigates to `#/accounts` (push) |
| Zero accounts, account route | Gate replaces with `#/accounts` |
| Restore backup while account view open | Live query updates; account disappearing shows not found |
| 320px width | Account summary button, Rename/start buttons, and entry rows fit without horizontal scroll; targets ≥44px |
| Dark mode / reduced motion / focus / safe area | Existing rules preserved |
| Offline | All reads local; no network path |

## 8. Test Coverage Map

### 8.1 Test approach

- Ledger tests cross the public `createLedger` seam with a real
  `BudgetDatabase` on `fake-indexeddb`, unique names, deleted in `afterEach`.
- Screen/navigation tests render `App` or the screen with a real ledger; assert
  visible/accessible copy and hash/history state at the public seam.
- Use known-good literals (`#/accounts`, `#/accounts/acct-1`,
  `#/category?m=2026-11&c=cat_groceries`, etc.); do not recompute expected
  hashes with implementation helpers.
- Use synthetic values only; never `.scratch/` or real-ledger data.
- Keep existing ledger, domain, backup, Home, Income, Transfers, Categories,
  Category detail, Backup, and Accounts behavior tests green; update only the
  route tables and tests named below.

### 8.2 `src/app/router.test.ts`

Keep all existing cases. Add to `parseHash` `it.each`:

- `['#/accounts/acct-a', { name: 'account', accountId: 'acct-a' }]`
- `['#/accounts/acct-a?x=1', { name: 'account', accountId: 'acct-a' }]`
- `['#/accounts/abc%2Fdef', { name: 'account', accountId: 'abc/def' }]`
- `['#/accounts/', { name: 'accounts' }]`
- `['#/accounts/a/b', { name: 'accounts' }]`
- `['#/accounts/%E0%A4%A', { name: 'accounts' }]`

Add to `routeToHash`:

- `{ name: 'account', accountId: 'acct-a' }` → `#/accounts/acct-a`.
- Round-trip an account id containing reserved characters
  (`'acct &? #/space'`) through `routeToHash` and `parseHash`.

### 8.3 `src/app/navigation.test.ts`

- Add `{ name: 'account', accountId: 'acct-1' }` to the `routes` table and
  expected `mainSectionFor` (`accounts`), `isFormRoute` (false), and
  `backFallbackFor` (`{ name: 'accounts' }`).
- Add `account` to the `homeTabRoute` non-Home loop expecting
  `{ name: 'home', month: '2026-11' }` with remembered month.
- Add a `describe('returnFromEntryForm')`:
  1. depth > 0 with `from: '#/accounts/acct-1'` → `history.back()` called,
     fallback not navigated, hash unchanged.
  2. depth > 0 with `from: '#/category?m=2026-11&c=cat_groceries'` and target
     category same hash → delegates to `returnFromForm` → `history.back()`.
  3. depth > 0 with `from: '#/income'` and target `{ name: 'home', month:
     '2026-11' }` → delegates to `returnFromForm` → replaces with Home.
  4. depth 0 with `from: '#/accounts/acct-1'` → delegates to
     `returnFromForm(fallback)` → replaces with fallback, does not back.
  5. malformed `from`/state → delegates to `returnFromForm(fallback)`.

### 8.4 `src/data/ledger.test.ts`

Add a `describe('account entries')` block near `account balances`:

1. `accountEntries('missing')` returns `null`.
2. Expense, income, transfer source/destination, and opening fixture:
   returns account name/type, `balanceMinor` equal to the matching
   `listAccountBalances()` row, rows exclude the opening, and transfer appears
   on each side with the right `direction` and counterparty fields.
3. Expense/income rows carry current `categoryName`; archived category keeps
   its name; renamed category shows the new name; missing category id and
   undefined category id both yield `UNCATEGORIZED_LABEL`.
4. Transfer counterparty resolves name/type; missing/unknown counterparty
   yields `otherAccountId: ''` or the raw id, `otherAccountName:
   'Unknown account'`, `otherAccountType: null`.
5. Ordering is `date` descending then `id` descending (fixture ids chosen to
   prove the tie-break), all time across multiple months.
6. Account with no entries returns `rows: []`, `balanceMinor: 0`; account with
   only an opening returns `rows: []`, `balanceMinor` equal to the opening.
7. Self-transfer raw row (same `accountId` and `toAccountId`) appears once as
   `out` and leaves the balance unchanged.
8. `accountEntries` is read-only: snapshot `accounts`, `entries`, `categories`,
   and `settings` before/after and assert unchanged.
9. A shared-rule regression: after adding opening + expense + income +
   transfer through ledger methods, `accountEntries(id).balanceMinor` equals
   `balanceRow(await ledger.listAccountBalances(), id).balanceMinor` for every
   account.
10. Existing `account balances` tests pass unchanged after the
    `accountEffects` refactor.

### 8.5 `src/app/screens/AccountsScreen.test.tsx`

Add:

1. Each row has an open button with exact accessible name
   `View entries for <name>, <type label>, <balance text>`, including an
   overdrawn/owed case.
2. Clicking the open button navigates to `#/accounts/<account id>`.
3. Clicking Rename or Set/Edit starting point does not navigate to the account
   route and still opens the existing inline editor.
4. While an inline editor is open, the open button for that row is absent;
   saving/cancelling restores it.
5. Existing balance, starting point, add, Start logging, and Restore tests stay
   green (the `balanceText` move must not change copy).

### 8.6 `src/app/screens/AccountEntriesScreen.test.tsx` (new)

Render the screen directly with a real ledger (and/or `App` for navigation):

1. Header shows account name, type label, and balance text for checking
   (positive and overdrawn) and credit (owed, zero owed, in credit).
2. Rows show expense, income, transfer out, and transfer in with exact visible
   labels/amount copy and exact accessible names from §6.2, newest date first.
3. Credit-card transfer shows `less owed`/`more owed` and `to`/`from` labels
   correctly.
4. Archived category keeps its label; renamed category shows current name;
   uncategorized raw entry shows `Uncategorized`.
5. Empty account shows `No entries on this account yet.`; opening-only account
   shows the same empty message and a header balance including the opening.
6. Clicking a row navigates to `#/entry/<entry id>`.
7. Unknown account id shows `Account not found`, copy
   `This account no longer exists.`, and `Go to Accounts` navigates to
   `#/accounts` (direct render at depth 0 replaces).
8. Live update: add/update/delete an entry while rendered; rows and header
   balance update via `waitFor`; deleting the account shows not found.

### 8.7 `src/app/screens/EntryEditorScreen.test.tsx`

Keep all existing category/income/transfer origin tests green. Add
account-origin tests using `App`:

1. Open `#/accounts/<checking id>`, tap an expense row, correct amount, save →
   returns to `#/accounts/<checking id>`, row and balance updated.
2. Cancel from an account-origin expense edit → returns to account view; entry
   unchanged.
3. Remove the last entry from an account-origin expense edit → returns to
   account view and shows `No entries on this account yet.`.
4. Move an expense to another account from an account-origin edit → save
   returns to the origin account view and the row is gone there.
5. Income edit from the account view: save and remove return to the account
   view.
6. Transfer edit from the account view: save and remove return to the account
   view; destination-side edit also returns to that account.
7. Deep-link entry at depth 0 keeps existing fallback behavior (no account
   origin).

### 8.8 `src/app/App.test.tsx`

Update exhaustive route tables and add:

1. Add `#/accounts/<id>` to the active-tab table expecting Accounts current.
2. Add `#/accounts/<id>` to the bar/More/Back table expecting bar + More +
   top Back.
3. Add `#/accounts/<id>` to the Add expense reachability list (bar-visible
   non-form route).
4. Render `#/accounts/<id>`: account heading/rows render; Accounts tab
   current; Back returns to `#/accounts`; deep link Back replaces with
   `#/accounts`.
5. Accounts list → open account → Back returns Accounts; tapping Accounts tab
   from the account view goes to `#/accounts`.
6. Unknown account deep link renders `Account not found`; `Go to Accounts`
   works.
7. Zero-account gate redirects `#/accounts/<id>` to `#/accounts`.
8. Scroll restoration: leaving the account view and returning calls
   `scrollTo` with the saved offset (same mocked-scroll pattern as existing
   tests), and `#/accounts` and `#/accounts/<id>` keep separate offsets.
9. Existing zero-account, restore, bar, More, remembered-place, and form-return
   tests stay green.

### 8.9 Existing tests that must change

| File | Change |
|---|---|
| `src/app/router.test.ts` | Add account parse/format/round-trip cases. |
| `src/app/navigation.test.ts` | Add account route metadata and `returnFromEntryForm` cases; include account in `homeTabRoute` loop. |
| `src/data/ledger.test.ts` | Add `account entries` describe block; existing balance tests unchanged. |
| `src/app/screens/AccountsScreen.test.tsx` | Add open-button/navigation/no-nested-action cases; existing tests unchanged. |
| `src/app/screens/AccountEntriesScreen.test.tsx` | New file per §8.6. |
| `src/app/screens/EntryEditorScreen.test.tsx` | Add account-origin save/cancel/remove/move tests for all editable kinds; existing tests unchanged. |
| `src/app/App.test.tsx` | Add account route to active-tab, bar/More/Back, and Add expense tables; add account view navigation, not-found, gate, and scroll tests. |
| Other screen tests | No expected changes; all existing content and hash assertions stay green. |
| Schema/backup tests | No change; `SCHEMA_VERSION` 1 and `BACKUP_SCHEMA_VERSION` 3 assertions stay green. |

### 8.10 Test setup

No test-setup change is required. Existing `resetNavigationMemory()` and
`window.scrollTo` stub remain. New screen tests follow the existing pattern:
unique `BudgetDatabase` name, `window.location.hash = ''`, `ledger.initialize()`,
and `db.delete()` in `afterEach`. Account-origin navigation tests render `App`
so the real history/shell path runs.

## 9. Manual Verification

1. On a 390×844 viewport with accounts and mixed entries, open Accounts. Each
   row shows name, type, balance, Rename, and starting-point control. Tap the
   account summary; the account view opens with the account name, type, and
   matching balance; the Accounts tab is current; Back and More are visible and
   the bar stays.
2. Confirm the list shows every expense, income, and transfer affecting the
   account, all time, newest date first. On checking, transfers show
   `to <account>` with `out`; on the destination account they show
   `from <account>` with `in`. On a credit card, expenses show `more owed` and
   payments show `less owed`; the header balance uses owed/in credit wording.
3. Confirm an account with only a starting point shows the empty message and a
   balance including the starting point; the starting point is not a row.
4. Tap an expense, an income, and a transfer row; confirm each opens the
   existing correction screen. Cancel returns to the same account and place;
   save returns there with the row/balance updated; move an expense to another
   account and save, confirm it disappears from the origin account; remove the
   last entry and confirm the empty message.
5. Confirm Rename and Set/Edit starting point on Accounts still work and do not
   open the account view. Add expense from the account view still saves to Home
   as before; Start logging and Restore from backup are unchanged.
6. Deep-link `#/accounts/<id>`: Back goes to Accounts. Deep-link an unknown id:
   `Account not found` and `Go to Accounts` work. Visit `#/accounts/`: Accounts
   list opens.
7. At 320px, confirm the Accounts summary button, Rename/starting-point
   controls, and account entry rows fit with no horizontal scroll and every
   target is at least 44×44px.
8. With a screen reader, confirm the Accounts open button reads
   `View entries for <name>, <type>, <balance>` and each row reads
   `<kind>: <label>, <amount direction>, <date>`; confirm header balance is
   announced.
9. Enable dark mode, reduced motion, and keyboard focus; confirm contrast,
   focus ring, and no new motion. Confirm safe-area spacing on the bottom bar.
10. Check Home, Income, Transfers, Category detail, Categories, and Backup
    still work unchanged; export and restore a backup; confirm schema 3 data is
    unchanged; go offline and repeat opening an account, correcting an entry,
    and returning.

## 10. Invariants

- Existing `Route` variants and hashes are unchanged; only `account` is added.
  `#/accounts` stays the list; `#/accounts/<encoded id>` is the view; invalid
  account paths parse to `accounts`.
- `location.hash` remains the source of truth; `returnFromEntryForm` backs only
  when origin is an account route and depth > 0; otherwise it delegates to
  `returnFromForm` unchanged.
- Account route metadata: main section `accounts`, not a form route, Back
  fallback `{ name: 'accounts' }`, More visible.
- One balance rule: `listAccountBalances()` and `accountEntries()` both sum
  `accountEffects(entry)`; `accountEntries().balanceMinor` equals the matching
  Accounts balance in every state, including `0` not `-0`.
- `accountEntries` rows exclude `opening` and include every expense, income,
  and transfer affecting the account, once per matching account; transfers
  have opposite directions on source and destination.
- Rows are all time, sorted date descending then id descending; no filters are
  applied; category/counterparty names resolve current stored values.
- `accountEntries` is read-only: one `r` transaction, no settings or data
  writes, no new index/table/cache.
- Correction return: from an account origin, save and remove go Back to the
  account list; from any other origin, existing targets are unchanged; add
  forms keep `returnFromForm`.
- Accounts keeps rename, starting point, Start logging, Restore from backup,
  and balance wording; the open button is separate from those controls.
- No ledger, entry, balance, spending, category, target, account, or backup
  data changes; `SCHEMA_VERSION` stays `1`; `BACKUP_SCHEMA_VERSION` stays `3`.
- Direction is never colour-only; every control/row has a clear label and
  ≥44×44px target; 320px has no horizontal scroll; dark mode, reduced motion,
  visible focus, and safe-area spacing keep working.
- Tests use real in-memory Dexie databases and synthetic data only.

## 11. Resolved Ambiguities

| Architecture/handoff question | Resolution |
|---|---|
| Exact account hash and invalid paths | `#/accounts/<encodeURIComponent(id)>`; shared `parsePathSegment(path, prefix)` rejects empty, `/`, empty decode, bad encoding → `{ name: 'accounts' }`; query ignored. |
| Route metadata | `account`: section `accounts`, form false, back `{ name: 'accounts' }`; `homeTabRoute` falls through to remembered/current Home; Accounts tab from account view navigates to `#/accounts`. |
| `returnFromEntryForm` exact rule | Back only when depth > 0 and `parseHash(from).name === 'account'`; otherwise call `returnFromForm(fallbackTarget)`; depth 0 always delegates. |
| `accountEffects` shape and refactor | Pure helper in `ledgerShared` returning `{ accountId, amountMinor }[]`; `listAccountBalances` and `accountEntries` both use it; existing balance output unchanged. |
| `accountEntries` read shape | `AccountEntries \| null`; read transaction over accounts/entries/categories; null for missing account; `balanceMinor` includes openings; rows exclude openings; all-time date/id desc. |
| Direction derivation | Expense `out`, income `in`, transfer source `out`/destination `in`; self-transfer one `out` row net zero; UI words carry direction. |
| Category/counterparty resolution | `bulkGet` distinct ids; archived kept; missing category → `Uncategorized`; missing/unknown counterparty → `''` or raw id with `Unknown account`/type null; expense/income counterparty fields null. |
| Accounts open button | Button wraps name/type/balance spans; exact `aria-label` `View entries for <name>, <type>, <balance>`; Rename/starting-point buttons stay siblings; disabled while row busy; absent while row editor open. |
| Account screen markup/copy | Exact header, summary, empty, not-found copy and row markup in §6.4; accessible name `<kind>: <label>, <amount direction>, <date>`. |
| Direction copy | checking/savings: `<amount> out` / `<amount> in`; credit: `<amount> more owed` / `<amount> less owed`; transfer label `to`/`from <other label>`. |
| Balance wording reuse | Move `balanceText` body to `app/accountBalance.ts` as `accountBalanceText(type, balanceMinor, settings)`; both screens import it; copy unchanged. |
| EntryEditorScreen call sites | `returnFromEntryForm` replaces `returnFromForm` only for save/remove of expense/income/transfer; expense removal keeps its category fallback computation; cancel/top Back/not-found and add forms unchanged. |
| App route switch and gate | Add `case 'account'` rendering `AccountEntriesScreen`; gate unchanged and redirects zero-account account routes to Accounts. |
| CSS contract | `.account-open`, `.account-view-summary`, `.account-entry-list*` rules in §6.6; reuse global 44px button, focus ring, palette, dark-mode border/date colors; no new breakpoint or motion. |
| Test changes | Exact additions/updates in §8.2–§8.9; no test-setup change; no schema/backup test changes. |
| Prototype needed? | No; derived list over existing data with straightforward row/grid CSS; no new interaction state machine or uncertain visual direction. |

## 12. Prototype Findings

No prototype was run. The slice is a read-only list over an existing derived
balance/entry model plus one button on an existing row. There is no new
interaction state machine, no multi-step flow, and no uncertain visual
direction; the only width-sensitive details are fixed by the row CSS contract
in §6.6 and checked at 320px in §9. If the build finds the Accounts summary
button plus Rename/starting-point buttons wrapping badly at 320px, the fallback
is to let the summary take full width and put the two action buttons on the
next line, not to change the screen's content or routes.

## 13. Out of Scope

- No search, text filter, type filter, category filter, or month selector on
  the account list; it is all time, newest first.
- No notes, merchant descriptions, or memos.
- No statement import, CSV import, statement matching, reconciled marking, or
  balance adjustment from a statement.
- No global list across all accounts and no combined or net-worth total.
- No new entry kind, direct balance editing, balance history, charts, trends,
  or forecasts.
- No refund rule, split entries, recurring detection, or templates.
- No account deletion, archiving, hiding, reordering, or type changes.
- No visual restyle beyond the open button, summary line, and entry list.
- No changes to Home, Income, Transfers, Category detail, Categories, Backup,
  targets, or the backup file.
- No laptop/desktop layout, sync, sharing, multi-currency, or bank connection.

## 14. Further Notes

- **The read model is derived, never stored.** No balance cache, per-account
  history table, running balance per row, or account-name snapshot enters the
  database or backup.
- **"Newest" means newest date.** Entries store a local date, not an added
  timestamp. Same-date rows use a deterministic id-desc tie-break; the UI does
  not claim creation order.
- **Direction is presentation over stored facts.** Expense/income kind and
  transfer source/destination are already stored; `out`/`in` and
  `more owed`/`less owed` are display rules.
- **The account route is a URL shape only.** Removing it later breaks only
  deep links; existing `#/accounts` links and all data stay valid.
- **No index is added.** The read scans the small entries table once, the same
  cost the existing balance read pays. An `accountId` index can be added later
  with a Dexie version bump if the ledger grows enough to need it.
- **No ADR or `CONTEXT.md` change.** All terms already exist; docs keep
  **entry** (and user-facing **movement**) rather than "transaction".
