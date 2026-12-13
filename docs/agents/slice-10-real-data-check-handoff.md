# Handoff — Slice 10 Real-Ledger Restore Check

## Gate

Post-release validation, not a workflow gate. This closes the last tracked
release-time item from slice 10: restore the pre-change real-ledger backup into
a test copy before the side migration reaches the real ledger.

## Input

| Fact | Value |
|---|---|
| Backup file | `.scratch/budget-backup.json` (gitignored; not committed) |
| SHA-256 | `f158145ecbf9a811cc710ef0746b7ca1cd1bd87b884baa1502b09a51798eb810` |
| Format | `budget-backup`, schema version `1` |
| Exported | 2026-12-12T19:00:26.492Z |
| Accounts | 4 |
| Categories | 9, none carrying a `side` |
| Entries | 111: 92 expenses, 2 income, 4 opening, 13 transfers |
| Date range | 2026-11-01 to 2026-12-12 |

The backup is the same file used for the slice 5 real-data comparison. It was
read only; the real ledger and the file were not modified.

## Method

1. Parsed the v1 file with the real `parseBackupFile`, running the v1 → v2
   migration.
2. Created a throwaway `BudgetDatabase` with a unique fake-indexeddb name and
   called the real `restoreBackup` with the parsed data.
3. Read the restored database back through `readBackupData`.
4. Recomputed sides, monthly totals, category reports, income rows, account
   balances, recents, and missing suggestions independently from the raw file,
   then compared them to the restored ledger's results.
5. Re-exported the restored data with `createBackupFile` and parsed it again.

The check ran as one temporary Vitest file using the app's real modules, then
was deleted:

```
npx vitest run src/data/real-ledger-restore.check.test.ts
```

No production code changed.

## Inferred sides

All nine categories are original starters. `Other` is the only category used
by both kinds, so it becomes **Both**; the other eight are expense-only or
unused starters, so they become **Expenses**.

| Category | Expense entries | Income entries | Inferred side |
|---|---:|---:|---|
| Bills | 16 | 0 | Expenses |
| Eating out | 29 | 0 | Expenses |
| Fun | 3 | 0 | Expenses |
| Groceries | 9 | 0 | Expenses |
| Health & Self-Care | 9 | 0 | Expenses |
| Housing | 0 | 0 | Expenses |
| Other | 13 | 2 | Both |
| Shopping | 5 | 0 | Expenses |
| Transport | 8 | 0 | Expenses |

Distribution: **8 Expenses, 1 Both, 0 Income-only.** No user-created unused
category was present in this backup.

## Results

### Data preserved — passed

- Parsed envelope is schema version `2`; accounts, categories, and entries
  counts are unchanged.
- Restored accounts and entries are byte-for-byte equal to the raw file after
  sorting by id; no entry, date, amount, account, or category id changed.
- Restored categories keep every id, name, and archive flag; only `side` was
  added.
- Settings (`CAD`, exponent `2`) are unchanged.
- No category was added or removed: the count stays 9.

### Monthly reports — passed

| Month | Expense entries | Total |
|---|---:|---:|
| November 2026 | 68 | CA$2,751.54 |
| December 2026 | 24 | CA$1,858.85 |

For both months, `monthSummary` matched an independent sum of the raw
expenses: the total, every current category amount, every previous-month
category amount, the previous-month key, and the previous-month-has-spending
flag. `categoryEntries` matched the per-category expense total and row count
for every category and month. Income is not included in spending totals.

### Income and balances — passed

- `listIncome` returned the two income entries, with the same dates, amounts,
  accounts, and the `Other` category name.
- `listAccountBalances` returned all four accounts; every balance and opening
  balance matched an independent recomputation from the raw entries,
  including the four openings, 13 transfers, 92 expenses, and two income
  entries.

### Picker and suggested action — passed

- `listRecentCategories('expense')` and `listRecentCategories('income')`
  returned at most five, active, side-appropriate categories only.
- `Other` was recent for income, as expected from the two income entries.
- `listMissingSuggestedCategories` returned the four income suggestions
  (Salary, Freelance, Gifts, Other income). The restore added none of them, so
  the suggested action remains additive and opt-in.

### Re-export — passed

- `createBackupFile` produced schema version `2`.
- Every re-exported category carried a valid side.
- Parsing the re-exported file again produced identical data.

## Verdict

**The real-ledger v1 → v2 restore check passed.** The migration classified the
real categories exactly as the slice 10 matrix requires, preserved every
account, entry, name, archive flag, setting, total, income row, and balance,
and produced a valid v2 backup. No defect was found and no production code
changed.

## Limits

- The check used fake-indexeddb through Vitest, not a browser profile or the
  installed PWA. It exercised the same parser, migration, restore, and ledger
  modules the app uses.
- The live ledger itself was not opened or migrated in this session.
- The post-migration v2 backup of the live ledger was not exported; the input
  was the pre-change v1 file.
- A real screen reader and a physical phone were not involved.

## Next

No tracked validation remains for slice 10. When convenient, load the deployed
app once so the real ledger migrates, export a fresh v2 backup, and restore it
into a test copy to confirm the post-migration path as well. That is a prudent
follow-up, not a release blocker.
