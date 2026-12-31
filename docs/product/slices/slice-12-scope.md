# Slice 12 — Visible phone navigation and remembered place

## Why this slice

The ledger is complete and live, but the phone navigation hides the main
screens behind a menu and forgets where the owner was. Moving from Home to
Income, Transfers, or Accounts takes two taps through a menu that closes after
every pick; returning takes another two. Back from Income lands on today’s
month instead of the month being viewed, returning to a list loses the place in
it, and Accounts and Backup have no way back at all.

This slice changes how the owner moves between screens. It does not change
what the screens show or what the ledger holds. The goal is simple: every main
screen is visible and one tap away, the owner can always see where they are,
and returning keeps the month and place they left.

## The core moment

The owner opens **Home** on **November** and sees the month’s spending. They
tap **Income** in the bottom bar to check a paycheck, then **Transfers** to
check a card payment, then **Accounts** to see balances — each in one tap,
with the current destination clearly marked.

They tap **Home** again and are still on November, at the same place in the
list. They tap a category, open an entry, correct it, and return to the same
category at the same month and place. From any main screen they tap **Add
expense** once and the quick-add form opens; cancelling returns them to the
screen and month they came from.

**Categories** and **Backup** are reached from a small **More** control rather
than being mixed into main navigation. They have a clear way back, and the
main bar is still available.

## What the user can do

### See and reach the main screens directly

On the phone, a bar at the bottom shows the main destinations at all times:

- **Home**
- **Income**
- **Add expense** (centre)
- **Transfers**
- **Accounts**

- Tapping any main destination opens it in one tap. No menu is needed to move
  between Home, Income, Transfers, and Accounts.
- The current destination is clearly marked, not by colour alone.
- The bar is visible on every screen except the entry add/correct forms, where
  the owner is focused on finishing the entry. Those forms keep a clear
  **Cancel** and a top **Back**.
- The centre **Add expense** action always starts an expense; it is not a
  chooser. Income and transfers start from their own screens, as they do now.

### Keep the management screens reachable without mixing them into the bar

- **Categories** and **Backup** are reached from a small **More** control at the
  top of the main screens.
- Categories and Backup have a clear way back to the screen the owner came
  from, and the main bar remains visible.
- The old modal **Menu** is gone. Its destinations are now either in the bar,
  on the screen where they belong, or under **More**.

### Return to the screen, month, and place you left

- **Back** returns to the screen the owner came from, not always today’s Home.
  If they opened a category from Home at November, opening an entry and
  returning puts them back on that category at November.
- Returning to a list keeps the owner’s place in that list.
- If the owner switches from Home at November to another main screen and back
  to Home in the same session, Home is still on November.
- The phone’s Back gesture or button behaves the same way: it returns to the
  previous screen and keeps the month and place, rather than dropping the
  owner on today’s Home.
- Cancelling an add or correction returns to the screen, month, and place the
  owner came from.
- Saving, cancelling, or removing an entry returns to the list the owner came
  from, at the entry’s month, with the place kept; if that list is now empty,
  it returns to the list’s parent as it does today.
- Accounts and Backup are no longer dead ends.

### Keep everything else unchanged

- **Home** keeps its spending headline, category breakdown, last-month
  comparison, target progress, and month controls. This slice changes how the
  owner reaches and leaves Home, not what Home shows.
- **Category detail**, **Income**, **Transfers**, **Accounts**, **Categories**,
  and **Backup** keep their current content, wording, forms, and behaviour
  apart from the navigation and back controls described above.
- The quick-add flow keeps the same fields and the same ten-second path; the
  only change is that **Add expense** is available from every main screen.
- **Income** and **Transfers** remain all-time lists. This slice does not add
  month filtering, search, or other filters to them.
- The ledger, accounts, entries, balances, spending totals, categories, monthly
  targets, target progress, and backups are unchanged. Existing backups restore
  exactly as before, and older copies of the app keep working the same way.
- The app remains usable offline.

### Phone-first and accessible

- The phone layout is the target. The existing wider-screen layout keeps
  working, but this slice does not redesign it.
- The current destination is announced by a screen reader and is not shown by
  colour alone.
- Every bar item, back control, and More item has a clear label and a touch
  target of at least 44×44 pixels.
- The layout works at 320 pixels wide with no horizontal scrolling, including
  five bar items.
- Dark mode, reduced motion, safe-area spacing, visible keyboard focus, and the
  phone’s Back gesture keep working.

## What is deliberately not in this slice

- **No visual restyle.** No new typography, colour system, spacing scale, icon
  set, card style, or row design. Only the navigation affordances needed for
  this slice are added.
- **No content or layout cleanup.** The audit’s separate findings — duplicate
  account labels such as “Checking · Checking”, the long target sentences on
  Home, the two large buttons on every Categories row, the mixed jobs on
  Accounts, and the repeated “Restore from backup” wording — stay as they are.
- **No new features or screens.** No notes, merchant descriptions, searchable
  all-transactions list, cash-flow or net-worth summary, refund rule, statement
  import, recurring detection, splits, multi-month trends, or CSV export.
- **No month filter, search, or saved filters for Income or Transfers.** They
  stay all-time lists.
- **No add-type chooser from the centre action.** It always starts an expense.
- **No tab personalisation, reordering, or hiding.**
- **No ledger, balance, spending, category, target, or backup change.** No
  data migration, no backup version change, no new stored field.
- **No laptop or desktop layout.** Wider screens keep working without a
  redesign.
- **No sync, sharing, multi-currency, or bank connection.**

## How we'll know it works

- On the phone, the bottom bar shows Home, Income, Add expense, Transfers, and
  Accounts, with the current destination clearly marked and announced by a
  screen reader.
- From any main screen, every other main screen and Add expense is one tap
  away, with no menu needed.
- Categories and Backup are reachable from the More control, both have a clear
  way back, and the main bar remains available on them.
- The old modal Menu is no longer the way to reach main screens or Add income /
  Add transfer.
- Back from a category or entry returns to the exact screen and month the
  owner left, with the list’s place kept; the phone’s Back gesture does the
  same.
- Home stays on the month being viewed when the owner switches to another main
  screen and back in the same session.
- Cancelling an add or correction returns to the screen, month, and place the
  owner came from; saving or removing an entry returns to the list they came
  from at the entry’s month, with the place kept.
- Accounts and Backup are no longer dead ends.
- Entry add/correct forms hide the bar, keep a clear Cancel and top Back, and
  saving or cancelling returns to the expected screen.
- The bar and More control work at 320 pixels wide with no horizontal scroll,
  have at least 44×44 pixel targets, clear labels, visible focus, dark-mode
  contrast, reduced-motion behaviour, and safe-area spacing.
- Existing flows still work end to end: adding, correcting, and removing
  expenses, income, and transfers; category drill-down; accounts and opening
  balances; category management; monthly targets; backup and restore; and
  offline use.
- The ledger, balances, spending totals, targets, and backup files are
  unchanged; existing backups restore exactly as before.
