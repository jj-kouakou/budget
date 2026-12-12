# Slice 9 — Faster entry and a menu

## Why this slice

The ledger is complete: expenses, income, transfers, balances, categories,
and backup. The remaining constraint is the product's own survival metric —
logging a purchase at the moment it happens. Today, adding an expense costs
four taps plus typing, the Add expense button can sit below the category list,
and the amount field does not open the keyboard. Every other screen is reached
only from five buttons at the bottom of home, after the report.

This slice makes the common action fast from anywhere and gives every screen
one front door, without changing a single stored entry.

## The core moment

The user is at the counter. They open the app, tap **Add expense** on the bar
that is always there, type the amount with the keyboard already open, check the
remembered category, and tap **Save**. Two or three taps, no scrolling.

Back home, they open the menu to reach Accounts, Categories, Backup, Income, or
Transfers without returning to a pile of buttons at the bottom of the report.

## What the user can do

### Add an expense from anywhere

A bar stays at the bottom of the screen on the report and the lists. It has one
primary action, **Add expense**, and one secondary action, **Menu**. The bar is
absent on the add and edit forms themselves, so it never covers Save or the
keyboard.

The add-expense form opens with the amount field focused, so the keyboard is
already up. The app remembers the category used on the last expense and
preselects it if it still exists and is active. The user can change it with one
tap. The same remembering applies separately to income: the last expense
category never becomes the income default, and the last income category never
becomes the expense default.

A short line above the buttons names the current choice — category, account,
and date ("Groceries · Checking · Today") — so a remembered category is never
invisible.

The account and date defaults stay as they are: the last account used for an
expense, and today.

### Add income and transfers the same way

The income and transfer add forms also open with the amount focused. Income
preselects its last-used category. A transfer has no category, so it keeps its
existing account defaults.

### Reach every screen from one menu

The menu opens from the bar on any screen that is not a form. It is grouped:

- **Record** — Add expense, Add income, Add transfer
- **Browse** — Home, Income, Transfers, Accounts
- **Manage** — Categories, Backup

Choosing an item goes there and closes the menu. The menu closes on a backdrop
tap, Escape, or the phone's back button. Focus moves into the menu when it
opens and returns to the Menu button when it closes. The phone's back button
closes the menu instead of leaving the app.

On a phone the menu rises from the bottom as a sheet. On a wider screen it is a
popover under the Menu button. The content stays a single phone-width column;
this is not a laptop layout.

### A quieter home screen

The five navigation buttons at the bottom of home are removed; the menu owns
them. The duplicate Add expense buttons inside the report are removed; the bar
owns that action. The first-run "Add your first expense" invitation, the
storage warning, the month controls, the comparison, and the category rows are
unchanged.

## What is deliberately not in this slice

- **No new categories and no expense/income category kinds.** That is the next
  category slice. This slice only remembers the last category used.
- **No recent activity list, repeat entry, notes, search, or undo.**
- **No change to any entry, total, balance, or backup file.** The only stored
  change is two device-only settings fields that are not in a backup.
- **No new route.** The menu points at the routes that already exist.
- **No laptop layout.** The phone-first column stays; the menu is a popover on
  a wide screen.
- **No swipe gestures, docked sidebar, or customizable menu.**
- **No animation beyond a short open/close transition,** and none when the user
  asks for reduced motion.

## How we'll know it works

- From the report, a user can add an expense in two taps when the remembered
  category is right (Add expense, Save) and three when it is not (Add expense,
  category, Save), with no scrolling and the keyboard already open.
- The last expense category and the last income category are remembered
  separately and are preselected only when still active.
- An archived or removed remembered category is not preselected.
- The menu is reachable from the report, the lists, Accounts, Categories, and
  Backup; every item navigates to its existing screen.
- The menu closes on selection, backdrop, Escape, and the phone's back button;
  focus moves in on open and returns to the trigger on close.
- The bar is absent on every add/edit form and present everywhere else.
- Home no longer carries the five bottom navigation buttons or duplicate Add
  expense buttons.
- No entry, total, balance, category, or backup file changes.
- The layout has no horizontal scroll at 320px, and the bar respects the
  phone's safe area.
- A keyboard and a screen reader can open the menu, reach every item, and close
  it without trapping focus.
- The app works offline as before.
