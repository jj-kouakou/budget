# Feature ideas — next round

Research date: 2026-12-12. No code was changed and no test suite was run.
Everything below comes from reading `src/`, `docs/`, the git history, and the
live bundle at <https://jj-kouakou.github.io/budget/>.

## 1. What the app does today

A local-first, phone-sized ledger PWA. One user, one device, no backend, no
sync, no auth. It records four kinds of entry — expense, income, transfer,
opening balance — against accounts (checking, savings, credit card), and
derives every balance from those entries.

Today the user can:

- Add an expense, income, or transfer; correct or remove any of them.
- See the current month's spend total and a category breakdown with last
  month beside it; tap a category to see its entries.
- Move between months with previous/next arrows.
- Manage accounts (rename, optional opening balance) and see each balance
  ("owed" for credit cards).
- Manage categories: add, rename, archive, unarchive. Categories are flat,
  never deleted, and shared by expenses and income.
- Export the whole ledger to a JSON backup, restore it all-or-nothing, and see
  when the last backup was made plus whether storage is persisted.

### Categories that exist

Exactly nine seeded categories, all in one shared list:

`Groceries`, `Eating out`, `Transport`, `Housing`, `Bills`, `Shopping`,
`Health`, `Fun`, `Other`.

There are no income-specific categories. Recording a paycheck means filing it
under one of those nine or creating a new category that then also appears in
the expense picker.

### How data is stored

- IndexedDB via Dexie, database `budget`, schema version `1`, four tables:
  `accounts`, `categories`, `entries`, `settings`.
- Amounts are integer minor units (cents). Dates are local `YYYY-MM-DD`.
  Months are `YYYY-MM` string prefixes.
- One `entries` table with a `kind` discriminator. A transfer is one row with
  `accountId` (source) and `toAccountId` (destination). An opening balance is
  an entry with a signed amount, not a field on the account.
- `settings` holds currency (`CAD`, exponent `2`), `lastAccountId`, and
  `lastBackupAt`. The last two are device state and are not in a backup.
- Backup file: JSON, `format: "budget-backup"`, `schemaVersion: 1`, containing
  accounts, categories, entries, and currency settings. Restore replaces
  everything, never merges.

## 2. Docs vs code — where they disagree

The code and the deployed app are ahead of several docs. Trust the code.

| Doc claim | Actual state |
|---|---|
| `docs/standards.md`: "there is no `package.json`, `tsconfig.json`, or ESLint config" | `package.json` and `tsconfig.json` exist; only ESLint is still absent. The standards doc predates the scaffold. |
| `docs/architecture/slices/slice-06-architecture.md`: "Not yet merged, pushed, or deployed" | `master` equals `origin/master` at `948560a`; the live site serves `index-C5rszhKj.js`, the same bundle as local `dist/`. Income and balances are live. |
| `docs/agents/slice-06-closeout-handoff.md`: "Slice 6 is not merged… `master` also still holds the unpushed slice 07 merge" | Both are merged and pushed. The release step described there is done. |
| `docs/product/backlog.md`: slice 7 is "Done — built and reviewed"; slice 6 "built and reviewed"; next action is release | Both are released. The backlog status and the closing note are stale. |
| `docs/product/vision.md` and `docs/product/backlog.md`: "A laptop view" is out of scope | The app is a single `max-width: 32rem` column with no desktop layout. The request for a desktop menu conflicts with this; treat it as a scope decision, not a UI tweak. |
| `docs/architecture/north-star.md`: "the category seed list" is deliberately left open | It is settled in code: nine fixed seed ids. The doc should record the list or stop calling it open. |
| `CONTEXT.md`: Category is "attached to expenses and income" | True, but it omits that both kinds share one list. That sharing is the main limitation behind the request for income categories. |
| `docs/product/backlog.md`: slice 5's real-data comparison cannot be validated until December 2026 | It is December 2026 now. That validation is due and should be done before adding more reporting. |

One more code-level fact that matters for the category goal: `initialize()`
seeds the nine categories only when `settings` is absent. Editing `seed.ts`
does not add anything to an existing ledger. Any "more built-in categories"
plan has to account for that.

## 3. How adding an expense works today

From the home screen:

1. Tap **Add expense**. With any spending this month, that button sits below
   the category list and can require scrolling. On a fresh month the empty
   state puts it mid-screen.
2. Tap the **Amount** field. It is not focused automatically, so the keyboard
   does not open by itself.
3. Type the amount.
4. Tap a **category** chip. There is no default, so this is mandatory.
5. Tap **Save**.

The account defaults to `settings.lastAccountId` and the date defaults to
today, so those are usually zero taps. That is **four taps plus typing and
possible scrolling**, before any category choice that needs scanning. If the
account or date is different, add one tap each plus picker interaction.

After saving, the app returns to the month view. There is no confirmation
beyond the totals changing, and no list of recent entries to check.

This is the flow the vision says must fit in ten seconds, one thumb. It
mostly does, but the scroll and the missing focus are avoidable friction.

## 4. Feature proposals

Each proposal follows the same shape: what it is, the problem, effort, what
changes, and risks to saved data.

### A. Quick-add entry path

**What.** A persistent bottom action bar with **Add expense** as the primary
button, amount focused automatically, and the last-used category preselected.
Keep the account and date defaults. Show a small summary next to Save
("Groceries · Checking · Today") so a default is never invisible. This slice
preselects the last category only; recent-first chip ordering and an "All
categories" sheet are deferred to the category-kind slice.

**Problem.** The primary action can be below the fold, costs four taps, and
gives no confirmation that the entry landed. This is the exact flow the
product's survival metric depends on.

**Effort.** Small.

**What changes.**

- `src/app/App.tsx` — render the action bar outside the route switch so it
  appears on every screen; hide it on the add/edit forms themselves.
- `src/app/entryEditor.tsx` — focus the amount on mount; initialize the
  category from the remembered id for that kind; do not reorder the chips.
- `src/app/categorizedEntryForm.tsx` — accept an autofocus flag.
- `src/domain/types.ts` — add optional `Settings.lastExpenseCategoryId` and
  `Settings.lastIncomeCategoryId`. Two fields, because expense and income
  currently share one category list; one field would let income overwrite the
  expense default.
- `src/data/ledgerEntries.ts` — write the matching field on add only; updates
  leave both unchanged.
- `src/styles.css` — sticky bar, safe-area padding, focus styles.

No database schema or backup change: both remembered ids are device state,
like `lastAccountId`.

**Risks.** A preselected category can cause misfiling if the user taps Save
without looking. Mitigate with the summary line and by only defaulting after
the first successful save. iOS may ignore autofocus until a user gesture;
the field still works, it just does not save the tap there. The sticky bar
must not cover the Save button or the last list row.

**Result.** Two taps after launch when the default category is right (Add,
Save), three when it is not (Add, category, Save), and no scrolling.

### B. Collapsible menu / app shell

**What.** One navigation surface instead of five buttons at the bottom of the
home screen. A menu button opens a drawer or bottom sheet containing every
destination; the primary Add expense action stays outside the menu.

**Problem.** Home currently carries the only navigation: five buttons after
the content, plus per-screen Back buttons. Reaching Accounts, Categories, or
Backup means going home first, and the home screen is doing navigation and
reporting at once.

**Effort.** Small to medium.

**What changes.**

- New `src/app/Menu.tsx` (or `nav.tsx`) — the menu surface, items, and
  accessibility wiring.
- `src/app/App.tsx` — render the menu trigger and the menu alongside the
  route; close on route change.
- `src/app/screens/HomeScreen.tsx` — remove the five bottom navigation
  buttons once the menu covers them.
- `src/styles.css` — drawer/backdrop, breakpoint behavior, focus ring,
  safe-area insets.
- No route changes: every item navigates an existing route.
- No data model change.

**Risks.** Almost entirely interaction risk, not data risk: focus trap,
Escape to close, focus returning to the trigger, background scroll lock,
`aria-expanded`/`aria-controls`, and the phone back button. If the menu opens
without a history entry, back leaves the app instead of closing the menu.
Push a history state on open and close on `popstate`. Do not put the primary
Add action behind the menu; that would make the common case slower.

### C. Expense and income categories that are actually separate

**What.** Give each category a kind (`expense`, `income`, or legacy `both`),
filter the picker by the entry kind, and offer a starter pack of suggested
categories. Existing categories migrate by inference: used only by expenses →
expense; only by income → income; both or unused → both. The kind is editable
later with a warning.

**Problem.** The app has one flat list for two different jobs. Adding "Salary"
today also adds it to the expense picker; adding more expense categories
pollutes income. This is the real gap behind "add more expense and income
categories", and adding built-ins alone cannot fix it.

**Effort.** Medium to large.

**What changes.**

- `src/domain/types.ts` — `CategoryKind` and `Category.kind`.
- `src/domain/backup.ts` — `BACKUP_SCHEMA_VERSION` 2; a v1→v2 migration that
  infers kinds from the entries in the file; `parseCategory` accepts and
  requires a kind for v2. Old v1 backups still restore. A new v2 backup is
  refused by an old app with the existing "newer version" message, which is
  the safe failure.
- `src/data/seed.ts` — full starter list with kinds for new installs.
- `src/data/ledgerCategories.ts` — `addCategory(name, kind)`; uniqueness
  scoped by kind so "Other" can exist in both lists.
- `src/data/ledgerEntryWrite.ts` — reject a category whose kind does not match
  the entry kind (new `LedgerErrorCode`).
- `src/app/entryEditor.tsx` / `categorizedEntryForm.tsx` — filter options by
  kind; keep showing a stored category even if its kind changed.
- `src/app/screens/CategoriesScreen.tsx` — show kind, choose it on add, edit
  it with a warning; add an "Add suggested categories" action.
- `src/data/ledger.ts` — an idempotent kind migration for existing databases.
  No Dexie version bump is required because `kind` is not indexed; a version
  bump would make an old cached app unable to open the database.
- Tests: v1 backup restore, inferred kinds, mismatch rejection, duplicate
  names across kinds.

**Risks.** This is the only proposal that touches existing rows. Inference can
misclassify a category used by both kinds; the result is `both`, which is
safe, and the kind is editable. A category whose kind changes keeps its id,
so history stays labelled. Do not rewrite entry rows. Bumping the backup
version is deliberate: silently dropping `kind` on restore in an old app
would be worse than refusing the file. Take a backup and restore it into a
test copy before shipping.

### D. Recent activity on Home

**What.** A short "Recent" list on the home screen: the last five or so
entries across all kinds, with amount, category/route, account, and date.
Tap one to correct it.

**Problem.** After saving, the only feedback is a changed total. To check or
fix the last entry, the user has to drill into the right category and month,
or the income/transfer list. That is a lot of taps for "did that save?" and
"fix the amount".

**Effort.** Small to medium.

**What changes.**

- `src/data/ledgerReports.ts` (or a new read model) — `recentEntries(limit)`
  joining accounts and categories.
- `src/app/screens/HomeScreen.tsx` — the list and its navigation.
- `src/app/router.ts` — no new route; reuse `entry` for expenses/income and
  the existing transfer editor route.
- No schema or backup change.

**Risks.** Home gets longer; pair it with the menu and the sticky bar so it
does not push the primary action down again. Read-only, so no data risk.

### E. Repeat last entry

**What.** A "Repeat" action on a recent or historical entry that opens the add
form pre-filled with its amount, category, account, and kind, dated today.
The user confirms and saves.

**Problem.** Recurring purchases (coffee, transit, the same bill) are retyped
from scratch every time.

**Effort.** Small.

**What changes.**

- `src/app/router.ts` — allow `#/add?repeat=<entryId>` (or a small draft
  store, but a route is more robust across reloads).
- `src/app/entryEditor.tsx` — load the source entry and pre-fill in add mode.
- Entry list components — a Repeat button.
- No schema or backup change; a new entry is written, the source is untouched.

**Risks.** Accidental duplicates; the form is pre-filled but still requires
Save, so the risk is low. Do not copy the date; default to today.

### F. Merge categories

**What.** Choose a source category and a target; every entry pointing at the
source is reassigned to the target in one transaction, and the source is
archived.

**Problem.** After a few months of adding categories, duplicates and
near-duplicates accumulate ("Eating out" / "Restaurants"), and archiving alone
leaves history split.

**Effort.** Medium.

**What changes.**

- `src/data/ledgerCategories.ts` — `mergeCategories(sourceId, targetId)`
  inside a transaction over `entries` and `categories`.
- `src/app/screens/CategoriesScreen.tsx` — a merge action and confirmation
  showing how many entries move.
- No schema or backup change; no category is deleted, the source is archived.

**Risks.** Irreversible. Show the entry count, require an explicit confirm,
and suggest a backup first. Never merge across kinds once kinds exist; reject
that pair.

### G. Notes on entries

**What.** An optional short note on an expense, income, or transfer ("lunch
with Sam", "October hydro").

**Problem.** "Other" and "Shopping" entries lose their meaning a month later,
which hurts correction and reconciliation.

**Effort.** Medium.

**What changes.**

- `src/domain/types.ts` — optional `Entry.note`.
- `src/data/ledgerEntryWrite.ts`, `ledgerEntries.ts` — validate and persist.
- `src/domain/backup.ts` — parse the optional field; a v2 backup is the clean
  boundary (see the category risk note).
- `src/app/entryEditor.tsx`, `categorizedEntryForm.tsx`,
  `transferForm.tsx` — the field.
- Entry lists — show the note when present.

**Risks.** If the backup stays v1, an old app restoring a new file would drop
notes silently. Bump the version with the category change if both ship
together. Cap the length (say 200 characters) so lists stay readable.

### H. Jump to the current month / month picker

**What.** A "Today" button when the viewed month is not the current one, and
optionally a month input instead of only arrows.

**Problem.** Returning from a past month takes one tap per month; after a year
that is a dozen taps.

**Effort.** Small.

**What changes.** `src/app/screens/HomeScreen.tsx` only; the route already
accepts `?m=YYYY-MM`. No data change.

**Risks.** None to data. Keep the arrows for one-month stepping.

### I. Backup nudge on Home

**What.** A gentle banner when there are entries and the last backup is older
than 30 days (or never). Links to Backup.

**Problem.** The only copy of the ledger lives in one browser. The storage
warning covers eviction risk but not "you have not exported in months".

**Effort.** Small.

**What changes.** `src/app/screens/HomeScreen.tsx`; `lastBackupAt` already
exists. No schema change.

**Risks.** Nagging. Make it dismissible for the session and do not show it on
the Backup screen itself.

### J. All-entries search and month list

**What.** One screen listing every entry in a month, filterable by kind,
account, category, or text (if notes exist), with search across months.

**Problem.** There is no global transaction list. Expenses are reachable only
through a month + category; income and transfers have their own all-time
lists. Finding a specific entry is guesswork.

**Effort.** Medium to large.

**What changes.** A new route, a new read model, a new screen, and links from
the menu. No schema change unless search needs an index; the data is tiny, so
it does not.

**Risks.** Scope creep; it duplicates some of the category drill-down. Defer
until recent activity and notes prove the need.

### K. PWA shortcuts

**What.** Long-press the installed app icon to get "Add expense", "Add
income", and "Add transfer" shortcuts.

**Problem.** Saves the launch-to-home-to-add steps for the most common action.

**Effort.** Small.

**What changes.** `vite.config.ts` manifest `shortcuts` pointing at the
existing hashes. No data change.

**Risks.** Platform support is uneven, especially iOS; it is an enhancement,
not a replacement for the in-app quick add.

### L. Undo removal (not recommended now)

**What.** Undo after deleting an entry.

**Problem.** Removal is final and only guarded by a confirmation.

**Effort.** Large if done properly: soft delete or an undo buffer, every read
path filtering deleted rows, and a backup shape change.

**Risks.** High: a missed filter silently changes totals and balances. The
confirmation already names the amount, date, and account. Keep removal final
for now; revisit only if real mistakes happen.

## 5. Categories: built-in vs user-managed

The premise needs correcting: users can already create, rename, and archive
categories. The missing pieces are **kind separation**, **ordering/recent
use**, and **a starter set for income**.

| Approach | What it gives | Cost | Fatal weakness |
|---|---|---|---|
| More built-ins only | Consistent names, zero user effort for new installs | Small: edit `seed.ts` and tests | Existing ledgers get nothing (`initialize()` only seeds when settings are absent), and income still shares the expense list |
| User-managed only (today) | Full control; already shipped | Already paid | Blank-slate effort, inconsistent names, still one shared list, no guidance |
| Hybrid: user-managed + kind + suggested pack | Fit plus guidance; no silent changes | Medium: category kind, backup v2, picker filtering, a "Add suggested" action | Migration and backup compatibility work; needs a picker that scales |

**Recommendation:** hybrid. Keep the existing nine (do not rename them in a
migration — renames would confuse history), add a kind, seed the full list
only for new installs, and offer existing users an explicit "Add suggested
categories" button that only adds missing names. Never unarchive or rename
anything automatically.

### Proposed starting list

Expense (existing names kept, new ones added):

| Category | Note |
|---|---|
| Groceries | existing |
| Eating out | existing |
| Transport | existing |
| Housing | existing; rent/mortgage |
| Bills | existing; keep for now |
| Phone & internet | new |
| Insurance | new |
| Health | existing |
| Shopping | existing |
| Subscriptions | new; streaming, software |
| Fun | existing |
| Travel | new |
| Gifts & donations | new |
| Fees & interest | new; bank fees, card interest |
| Personal care | new |
| Other | existing |

Income:

| Category | Note |
|---|---|
| Salary | new |
| Freelance | new |
| Interest | new |
| Investment income | new |
| Refunds | new; see the open question below |
| Gifts received | new |
| Other income | new |

Sixteen expense categories and seven income categories is more than a chip
wall can carry comfortably. Pair the list with a picker change: show the six
most recent/frequent categories as chips, and put the rest behind an "All
categories" sheet or a native select. Without that, "more categories" makes
the four-tap flow worse.

**Refund caveat.** The north star deliberately leaves refund handling open.
Today an expense must be positive, so a refund can only be recorded as
income, which does not reduce the month's spending. Do not add a "Refunds"
income category and call the problem solved; decide the domain rule first.

## 6. Menu: contents and behavior

### Contents

Group the items so the menu is scannable, not a flat list of nine:

- **Record** — Add expense, Add income, Add transfer.
- **Browse** — Home, Income, Transfers, Accounts.
- **Manage** — Categories, Backup.

If the sticky bar already has Add expense, the menu can still list all three
adds for discoverability; the bar is the shortcut, not the only path. Show the
last-backup age or a small warning dot on Backup when storage is at risk or
the last backup is old.

### Mobile

- Closed by default. A menu button in the top bar, or a second button in the
  bottom action bar next to Add expense.
- Bottom sheet is better for thumb reach than a left drawer; either is fine.
  Use the full width, 44px rows, safe-area padding.
- Open: focus moves into the sheet, background is inert, body scroll locks.
- Close: item selected, backdrop tap, Escape, or phone back. On back, close
  the menu instead of leaving the app (push a history state on open).
- Do not cover the Save button on forms; hide the bar on add/edit screens.
- Keep the menu out of the way of the keyboard.

### Desktop

The product currently says "no laptop view", and the app is a 32rem column.
Two honest options:

1. **Phone-first, desktop-tolerant (recommended).** Keep the column. At
   ≥48rem, move the bar to a top bar with a menu popover and the primary Add
   expense button. No new layout, no new data, no scope change.
2. **Real laptop layout.** A persistent sidebar and a wider content area.
   This contradicts the current vision and backlog; it is a scope decision
   first, a UI feature second.

Do not silently build option 2 as part of "a collapsible menu".

### Accessibility

`aria-expanded` on the trigger, `aria-controls` on the sheet, a focus trap
while open, focus returned to the trigger on close, Escape to close, visible
focus rings, and no keyboard trap. Test with the phone's screen reader, not
just the DOM.

## 7. Ranked top 5

| Rank | Feature | Effort | Why it ranks here |
|---|---|---|---|
| 1 | **A. Quick-add entry path** | Small | Directly serves the 90%-logged-within-a-day metric. Removes scrolling, one tap, and gives confirmation. No stored-data risk. |
| 2 | **B. Collapsible menu / app shell** | Small–medium | Declutters home, makes every screen reachable in one place, and shares the same shell work as A. No stored-data risk. |
| 3 | **C. Separate expense/income categories + suggested pack** | Medium–large | The real answer to the category goal. Needs a migration and a backup version bump, so it should follow the shell and picker work. |
| 4 | **D. Recent activity + quick correct** | Small–medium | Makes the ledger auditable at a glance and turns "did that save?" into zero guesswork. Read-only. |
| 5 | **E. Repeat last entry** | Small | Cheap speed win for recurring purchases, with no schema change. |

Also worth doing, in rough order: H (month jump), I (backup nudge), K (PWA
shortcuts), F (merge categories), G (notes). Defer J (global search) until
recent activity and notes show the need. Do not do L (undo) now.

### The one to build first

**A, paired with B in the same slice.** They share one layout change: a
persistent shell with a primary Add expense button and a menu. Doing them
together avoids two passes over the same screen and removes the current
home-screen navigation pile-up at the same time.

Why A first: the vision's primary metric is whether logging happens at the
moment of spending. The current flow can require a scroll, always costs four
taps, and opens no keyboard. A cuts it to two or three taps and no scroll,
touches no existing rows, and is easy to reverse. The menu is the natural
second half because it is pure UI and makes room for the category work that
follows.

## 8. Risks to already-saved data

- **No feature here needs to rewrite entry amounts or ids.** The only
  proposals that touch existing rows are category kind changes (C) and merge
  (F). Both must run in a transaction and both should prompt for a backup
  first.
- **Category kind (C)** is the compatibility boundary. Keep Dexie at version
  1 (no new index, no downgrade lockout), run an idempotent kind migration on
  boot, bump the backup file to version 2, and migrate v1 files on restore by
  inferring from their entries. A v2 file refused by an old app is the safe
  outcome; a v1 file silently losing `kind` is not.
- **Notes (G)** have the same backup boundary. If C and G ship together, one
  v2 bump covers both.
- **Menu (B), quick add (A), recent activity (D), repeat (E), month jump (H),
  backup nudge (I), PWA shortcuts (K)** change no stored shape.
- **Merge (F)** is irreversible. Show the entry count and require a confirm.
  Never merge across kinds.
- **Do not test migrations against the live ledger.** Export it, restore the
  file into a local copy, and run the migration there first.
- **Backups are the only recovery path.** Any slice that bumps the backup
  version should also verify that a real pre-change backup restores and that
  the migrated data still produces the same month totals and balances.

## 9. Decisions recorded 2026-12-12

| Question | Answer | Consequence |
|---|---|---|
| Live ledger | Real entries, must not be lost | C is a migration project, not a quick edit. Export and restore into a local copy before any schema work. |
| Category model | Separate expense/income lists, infer kinds for existing rows, backup v2 | C stays rank 3, behind the shell and quick-add work. |
| "Collapsible menu" | Navigation drawer or bottom sheet | B is the drawer/sheet design in section 6, not collapsible home sections. |
| Desktop | Keep the phone-first column; menu is a popover on desktop | No laptop layout. Option 2 in section 6 is explicitly out of scope. |
| Priority | Speed of entry | A first, paired with B in the same shell slice. |
| Implementation scope | A + B: quick add + menu. Two remembered ids; no picker reorder | 2026-12-12. Picker ordering moves to the category-kind slice. |

**Chosen 2026-12-12: A + B**, planned as slice 9. See
`docs/product/slices/slice-09-scope.md`,
`docs/architecture/slices/slice-09-architecture.md`, and
`docs/agents/slice-09-build-handoff.md`. C remains the next category slice and
must not start without a fresh backup of the real ledger.
