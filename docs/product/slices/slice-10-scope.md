# Slice 10 — Separate expense and income categories

## Why this slice

The ledger has one flat category list shared by expenses and income. Adding
“Salary” puts it in the expense picker; adding another shopping category puts
it in the income picker. Slice 9 remembered the last category used for each
kind, but deliberately left the list shared — and deferred recent-first
ordering and an “All categories” choice because the list was about to grow.

This slice gives every category a side: expenses, income, or both. It keeps
the categories and history already on the phone, starts a new ledger with a
sensible set for each side, and keeps the picker quick as the list grows.

## The core moment

The user gets paid. They open **Add income**, and the category choices are
income categories — **Salary** is there, **Groceries** is not. They tap
**Salary** and save. Later, at the store, **Add expense** offers **Groceries**
and not **Salary**.

A user who already has a ledger updates the app and finds their categories
where their history left them: spending categories on the expense side, the
one category they also used for income on both, and nothing renamed or
rewritten. The home report is unchanged.

## What the user can do

### Keep expense and income categories apart

Every category is for **Expenses**, **Income**, or **Both**.

- An expense form offers expense categories and both-categories. It never
  offers an income-only category.
- An income form offers income categories and both-categories. It never offers
  an expense-only category.
- A transfer still asks for no category.
- The Categories screen groups categories into **Expenses**, **Income**, and
  **Both**. A both-category appears once, under **Both**, and is offered in
  both pickers.

Adding a category asks where it can be used: Expenses, Income, or Both.
Adding from one of the groups starts on that group's answer. Renaming and
archiving work as they do now, with the same rule for where a category can be
used.

A name can exist once in the expense list and once in the income list at the
same time; those are two different categories. A both-category counts as being
in both lists, so it cannot reuse a name already used on either side. Two
categories cannot share a name within the same list. The same rule applies
when renaming.

### Keep the categories and history already on the phone

Updating the app sorts existing categories by how they have actually been
used:

- used only by expenses → **Expenses**
- used only by income → **Income**
- used by both → **Both**
- one of the nine starter categories with no entries → **Expenses**
- any other category with no entries → **Both**

The last rule keeps a category the user created but has not used yet from
being hidden, while the original starter categories — the ones that are
expense-shaped, like Housing or Shopping — do not appear in income by default.

No entry is rewritten. Every category keeps its name, its history, and every
past total. The home report stays exactly what it was.

Changing a category's side later is allowed. If it already has entries of the
side being removed, the app warns before saving. Those entries keep their
category name and remain in their list and in the report; the category simply
stops being offered for new entries on that side. A category that still has
expense history stays in the home report even if it is no longer offered for
new expenses.

Archiving hides a category from the lists it belongs to but never removes its
history. Unarchiving brings it back. A category archived while it was **Both**
stays hidden from both lists.

Correcting an old entry always shows the category it was saved with, even if
that category has since been archived or no longer belongs to that entry's
side. The rest of the choices follow the entry's side, so the user can keep the
old category or choose a valid one.

### Start with sensible categories

A new install starts with:

- **Expense:** the nine starter categories the app already has — Bills, Eating
  out, Fun, Groceries, Health, Housing, Other, Shopping, Transport.
- **Income:** Salary, Freelance, Gifts, Other income.

An existing ledger does not silently gain new categories. The Categories
screen offers **Add suggested categories** when any are missing. It adds only
the suggested categories the ledger does not already have, and it can be run
again safely.

It never renames, changes the side of, archives, or unarchives the user's
categories. A suggested category that was renamed or archived counts as
already present. It will not create a duplicate name in a list. The user can
ignore it.

### Pick quickly as the list grows

The amount field still opens with the keyboard already up. The category choice
now shows:

- up to five **recent** categories for that side, most recently used first;
- an **All categories** choice for the rest.

Recent means recently used for that side, not a fixed list. A both-category can
be recent for expenses and for income independently. The last category used
for that side is preselected only if it is still active and still available on
that side.

**All categories** opens the full active list for that side, including
both-categories and excluding archived ones. It is one extra tap. It is not
searched, pinned, or manually ordered.

The common path stays fast: two taps when the remembered category is right
(Add, Save), three when a recent category is one tap away (Add, category,
Save), and one more only when the user needs the full list.

### Backups and offline

A backup includes each category's side. An old backup still restores: its
categories are classified from the entries in the file using the same rules as
an existing ledger. A backup made after this change cannot be opened by an
older copy of the app; the old app shows its existing “newer version” message
rather than silently losing the sides.

Everything works on a phone with no connection. The home report, income list,
transfers, balances, and the rest of the app keep their current behaviour.

## What is deliberately not in this slice

- **No merging, deleting, or splitting categories.** Archive and rename stay
  the only ways to shape the list, as before.
- **No automatic reclassification of past entries.** Changing a category's side
  never rewrites an entry.
- **No nested categories, subcategories, tags, or labels.**
- **No editable suggested list, custom starter packs, or bulk import.** The
  suggested set is fixed and additive.
- **No search, favourites, pinning, or manual ordering in All categories.**
- **No frequency-based or “most used” ordering.** The short row is recent, not
  popular.
- **No category picker on transfers.** A transfer still has no category.
- **No changes to the home headline, the comparison, income totals, balances,
  or transfer totals.** Spending stays expense-only.
- **No new top-level screen.** The Categories screen and the entry forms own
  the change.
- **No budgets, envelopes, multi-currency, sync, sharing, or laptop layout.**

## How we'll know it works

- A fresh install has separate expense and income starter categories.
- The expense picker offers only expense and both-categories; the income picker
  offers only income and both-categories; transfers offer none.
- An existing ledger updates without losing or renaming a category or changing
  an entry. Categories used only by expenses become Expenses, only by income
  become Income, used by both become Both, unused original starters become
  Expenses, and other unused categories become Both.
- Adding or renaming a category chooses its side and refuses a duplicate name
  within a list. The same name can exist once on each side.
- Changing a category's side warns when it would stop offering a category that
  history uses; the entries keep their label and totals, and the category stops
  appearing for new entries on the removed side.
- Correcting an old entry still shows its saved category when that category's
  side no longer matches.
- Archiving hides a category from the lists it belongs to; unarchiving returns
  it; history stays throughout.
- The picker shows up to five recent categories for the side, newest first,
  then All categories. The last-used category is preselected only when it is
  active and available for that side.
- All categories shows every active category for the side, including
  both-categories, and excludes archived ones.
- Add suggested categories adds only missing suggestions, does nothing on a
  second run, and never changes the user's existing categories.
- An old backup restores with categories classified by its entries; a new
  backup restores the sides exactly; an older app refuses a new backup with the
  newer-version message.
- The home comparison is unchanged for a restored pre-change ledger, including
  entries whose category later changes side.
- The app remains usable offline.
- The phone layout has no horizontal scroll at 320px, and the Categories screen
  and All categories list fit the single column.
- A screen reader announces each category's side, the recent group, and the
  All categories control; opening and closing All categories moves focus
  sensibly.
- The quick-add path stays within the ten-second budget: two taps when the
  remembered category is right, three when a recent category is one tap away,
  and no scrolling before the category choice.
