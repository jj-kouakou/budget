# Slice 13 — See every entry on an account

## Why this slice

The owner can see each account's balance, this month's spending by category,
all income, and all transfers. What they cannot do is look at one account and
see everything that happened on it. To check an entry just added or match a
statement line by line, they have to search across Home by category and month,
the Income list, and the Transfers list separately, and mentally put the
account's history back together.

This slice makes each account open into its complete list of entries. It adds
no new kind of entry and changes no balance, spending total, category, target,
or backup.

## The core moment

The owner opens **Accounts** and opens **Checking**. They see the account's
name, type, and current balance, then every entry that affected it, newest
first: the paycheck, the grocery purchase, the transfer to the card, the
transfer in from savings. The entry they just added is at the top. With a
statement beside them, they scan down by date, tap a mistaken entry, correct
it, and come back to the same account and place in the list.

## What the user can do

### Open an account and see its entries

- The owner can open any account from **Accounts** to see that account's
  entries. Renaming the account and setting or editing its starting point
  remain available on **Accounts**.
- The account view shows the account's name, its type, and its current
  balance, using the same wording as **Accounts** (including owed, in credit,
  and overdrawn).
- The list shows every entry that affects the account, across all time,
  newest date first:
  - **expenses** on the account, with category, amount, and date;
  - **income** on the account, with category, amount, and date;
  - **transfers** where the account is the source, shown as leaving the
    account, with the destination account, amount, and date;
  - **transfers** where the account is the destination, shown as arriving on
    the account, with the source account, amount, and date.
- Each row makes the direction clear: money leaving the account, money
  arriving on the account, or on a credit card, increasing what is owed or
  reducing it. Direction is never shown by colour alone.
- Entries recorded from any screen appear in the account's list. Entries
  filed under an archived category still appear and keep their category
  label; a renamed category shows its current name.
- An account with no entries yet shows a clear empty message. An account
  whose only entry is its starting point shows the empty message while its
  balance still reflects the starting point.
- The account's starting point is not listed as a movement; it stays on
  **Accounts** and remains included in the balance.
- The balance shown on the account view always matches the balance on
  **Accounts** and updates straight away when an entry is added, corrected,
  or removed.

### Correct an entry from the account list

- Tapping an entry opens the same correction screen used everywhere else for
  that expense, income, or transfer.
- Saving a correction returns to the account's list at the same place;
  cancelling returns there too.
- Removing an entry returns to the account's list, showing the empty message
  if no entries remain.
- If a correction moves an entry to another account, the entry no longer
  appears in this account's list after saving.
- **Back** returns to **Accounts**; opening an entry from an account and
  returning keeps the account and the place in its list. The phone's Back
  gesture behaves the same way.

### Keep everything else unchanged

- **Accounts** keeps showing each account's name, type, current balance,
  rename action, and starting-point action. The only addition is the way
  into each account's entries.
- **Home** keeps its spending headline, category breakdown, last-month
  comparison, target progress, and month controls.
- **Income** and **Transfers** remain all-time lists with their current
  content and behaviour. **Category detail**, **Categories**, **Backup**,
  the bottom bar, and the remembered place work as before.
- Spending totals, category totals, target progress, and balances are
  unchanged; transfers and income never enter spending totals.
- The ledger, accounts, entries, balances, categories, targets, and backups
  are unchanged. Existing backups restore exactly as before, and older
  copies of the app keep working the same way.
- The app remains usable offline.

### Phone-first and accessible

- The phone layout is the target; the existing wider-screen layout keeps
  working without a redesign.
- The account view works at 320 pixels wide with no horizontal scrolling.
- Every row and control has a clear label and a touch target of at least
  44×44 pixels.
- A screen reader announces each entry's kind, category or other account,
  amount and direction, and date; it also announces the account's name,
  type, and balance.
- Dark mode, reduced motion, safe-area spacing, and visible keyboard focus
  keep working.

## What is deliberately not in this slice

- **No search, text filter, type filter, category filter, or month selector
  on the account list.** The list is all time, newest first.
- **No notes, merchant descriptions, or memos.** Entries have none today;
  adding them is separate work.
- **No statement import, CSV import, statement matching, marking a statement
  reconciled, or adjusting a balance from a statement.** Comparing with a
  statement is visual only.
- **No global list across all accounts and no combined or net-worth total.**
  The list is one account at a time.
- **No new kind of entry, no direct editing of a balance total, no balance
  history, charts, trends, or forecasts.**
- **No refund rule, split entries, recurring detection, or templates.**
- **No account deletion, archiving, hiding, reordering, or type changes.**
- **No visual restyle beyond what the account view and its way in need.**
- **No changes to Home, Income, Transfers, Category detail, Categories,
  Backup, targets, or the backup file.**
- **No laptop or desktop layout, sync, sharing, multi-currency, or bank
  connection.**

## How we'll know it works

- From Accounts, the owner can open any account and see its name, type,
  current balance, and entries; rename and starting-point actions still work.
- The account's list includes every expense and income on the account and
  every transfer where the account is the source or the destination, all
  time, newest date first.
- Entries on other accounts do not appear, apart from the other account named
  on a transfer.
- A transfer shows whether money left or arrived on the account; an expense
  and income show their direction; credit-card entries make clear whether
  what is owed went up or down.
- Archived categories keep their label; a renamed category shows its current
  name.
- An account with no entries shows the empty message; an account with only a
  starting point shows the empty message and still shows the balance
  including the starting point.
- The starting point is not listed as a movement.
- The account balance matches Accounts and updates straight away after
  adding, correcting, or removing an entry.
- Tapping an entry opens its correction screen; saving, cancelling, or
  removing returns to the account list with the place kept; moving the entry
  to another account removes it from this list; the phone's Back gesture
  behaves the same way.
- Back from the account list returns to Accounts; the bottom bar and
  remembered place work as before.
- Home, Income, Transfers, Category detail, Categories, and Backup are
  unchanged; existing flows still work end to end.
- Spending totals, targets, and balances are unchanged; transfers and income
  never enter spending totals.
- Backups restore exactly as before; offline use works.
- The account view fits 320 pixels wide with no horizontal scroll, has at
  least 44×44 pixel targets, announces entries and balance to a screen
  reader, and keeps dark mode, reduced motion, visible focus, and safe-area
  spacing.
