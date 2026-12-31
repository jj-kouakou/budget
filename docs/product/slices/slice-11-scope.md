# Slice 11 — Monthly category targets

## Why this slice

The app records spending and shows this month beside last month, but it does
not help answer “am I on track?” or “where do I change?” Those are the other
half of the owner’s goal: know where the money is and make changes where
necessary.

The vision now permits optional monthly category targets — planned versus
actual comparisons — without turning the app into an envelope budget. This
slice adds that single missing piece. It is deliberately narrow: one recurring
monthly amount per expense category, shown against spending, with no rollover,
enforcement, or forecast.

## The core moment

The owner opens **Categories**, edits an expense category such as Groceries,
and sets a monthly target of $500. On **Home**, the Groceries row for this month
shows the $500 target, what was actually spent, and either what remains or how
much it is over. Tapping Groceries shows the same progress above its entries.

Next month the target is still $500. The owner can change it whenever they
want; clearing it returns the category to its current actual-only display.
Categories without a target look exactly as they do today.

## What the user can do

### Set one recurring monthly target per expense category

A category offered for expenses — an **Expenses** category or a **Both**
category — can have one optional **monthly target**. Income-only categories
cannot have targets.

- The target is entered on the category’s add/edit form, in the same currency
  and format as the app.
- A target is a positive amount. Leaving the field blank removes the target.
- One target applies to every month the owner opens. It has no start date, no
  per-month override, and no automatic change from month to month.
- Changing or clearing the target changes how every month is compared with
  that target. It never changes an entry, a category name, a category side, or
  any history.
- A target is not an overall monthly budget. There is no total target across
  categories.
- If a category is archived or changed to **Income**, its target is hidden and
  stops appearing in comparisons; changing it back to an expense-capable side
  or unarchiving it restores the same target. It is never silently applied to
  an income category.

### See target progress without turning targets into limits

Target progress appears in two places:

- **Home:** for the month being viewed, each category with a target shows the
  target, the amount spent, and either the amount remaining or the amount over.
  Categories without a target keep their current display. The overall spending
  headline and the last-month comparison remain actual spending; no overall
  target or second target column is added.
- **Category detail:** for the selected month, a targeted category shows the
  same target, spent, and remaining/over figures above its entries. The entry
  list itself is unchanged.

Remaining and over amounts use clear text labels, not colour alone. Going over
a target is informational: nothing is blocked, nothing warns outside these
views, and nothing carries over into another month. Targets are a comparison,
not an envelope.

Every month the owner opens uses the same recurring target. Moving to another
month shows that month’s actual spending against the category’s current
target. The target history is not kept separately.

### Keep the rest of the app unchanged

- Adding, correcting, and removing entries keeps the same flow and the
  ten-second quick-add path.
- Spending totals still count expenses only. Income, transfers, and opening
  balances never count toward a target.
- Categories, balances, the income list, transfers, and the home comparison keep
  their existing behaviour for untargeted categories.
- Targets are included in backups and restores. A backup made before this
  change restores with no targets. A backup made after this change restores
  the targets exactly. An older copy of the app refuses the newer backup with
  its existing “newer version” message rather than silently losing targets.
- Everything works offline.

## What is deliberately not in this slice

- **No envelope budgeting.** No rollover, carried balances, borrowing from
  another category, or month-to-month funding.
- **No enforcement.** No blocking an entry, hard limits, alerts, reminders, or
  notifications when a category goes over.
- **No forecasting.** No projected month-end spending, pace indicators, or
  suggested target amounts.
- **No overall monthly target.** Targets are per category only.
- **No income targets.** Income categories cannot be targeted.
- **No per-month overrides or start months.** One recurring target per
  category applies to every month.
- **No target history or change log.** The current target is the comparison
  for every month.
- **No new target-specific screen or route.** Targets are edited on the
  category form and shown on Home and category detail.
- **No notes, merchant descriptions, searchable all-transactions list, or
  refund rule.** Those remain separate future work.
- **No statement import, reconciliation, recurring-bill detection, splits,
  multi-currency, sync, sharing, or laptop layout.**

## How we'll know it works

- An active Expenses or Both category can be given a positive monthly target
  from its add/edit form; an Income-only category cannot. Clearing the field
  removes the target.
- A target applies to every month viewed, with the correct target, spent, and
  remaining or over amounts; categories without a target are unchanged.
- Spending used against a target includes expenses only; income, transfers,
  and opening balances do not affect it.
- Home shows target progress on targeted category rows without changing its
  spending headline or last-month comparison; category detail shows the same
  progress for the selected month and leaves its entries unchanged.
- Over-target is shown as text as well as any visual treatment; entries,
  balances, and navigation are never blocked.
- Archiving a category or changing it to Income hides its target; unarchiving
  or returning it to an expense-capable side restores the same target.
- The category add/edit form, Home, and category detail work at phone width,
  including 320px with no horizontal scroll, and the quick-add path is
  unchanged.
- A screen reader announces the target, spent amount, and remaining or over
  status, not colour alone.
- An old backup restores with no targets; a new backup restores targets; an
  older app refuses the newer backup with its newer-version message.
- The app remains usable offline.
