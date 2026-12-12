# Handoff — Slice 05 Real-Data Comparison Check

## Gate

Post-release validation, not a workflow gate. This closes the last tracked
validation item from the slice 5 close-out: “the comparison cannot be validated
against real data until December 2026 at the earliest.” The real ledger was
exported on 2026-12-12 and the comparison was checked in the production build.

## Input

| Fact | Value |
|---|---|
| Backup file | `.scratch/budget-backup.json` (gitignored; not committed) |
| SHA-256 | `f158145ecbf9a811cc710ef0746b7ca1cd1bd87b884baa1502b09a51798eb810` |
| Format | `budget-backup`, schema version `1` |
| Exported | 2026-12-12T19:00:26.492Z |
| Accounts | 4 |
| Categories | 9 |
| Entries | 111: 92 expenses, 2 income, 4 opening, 13 transfers |
| Date range | 2026-11-01 to 2026-12-12 |

The real ledger and its backup were not modified. The backup was restored only
into a throwaway headless Chromium profile.

## Method

1. Started `npm run preview` on `127.0.0.1:4173` from the released production
   build.
2. Opened `#/backup` in a throwaway browser profile.
3. Selected the backup file. The app previewed “4 accounts and 111 entries”.
4. Confirmed restore. The app replaced the throwaway profile’s empty database
   and navigated to the current month.
5. Independently summed the backup’s expense entries by category and month
   with a separate script, then compared every displayed row and total.
6. Opened a category row and checked its December total against the comparison
   row.
7. Checked the previous-only month state and the 390px / 320px layouts.

## Results

### December 2026 vs November 2026 — passed

- Home header showed both month labels: `December 2026` and
  `November 2026`.
- Total for December: **CA$1,858.85** (`185885` minor units). This equals the
  sum of the December expense entries in the backup and the sum of the
  displayed current-month amounts.
- Eight category rows rendered. Every current amount and previous amount
  matched the backup-derived values exactly.
- Rows with December spending came first, largest December amount first. The
  three previous-only rows followed, each showing `CA$0.00` for December and
  its November amount, largest November amount first.
- `Housing` had no spending in either month and did not appear.
- The renamed category `Health & Self-Care` appeared with its November
  spending; the rename did not split history.
- Accessible names included both months and both amounts, for example
  `Other, December 2026: CA$1,351.95, November 2026: CA$108.50`.
- Previous-only rows were disabled; rows with December spending remained
  actionable.

### November 2026 vs October 2026 — passed

- Total for November: **CA$2,751.54** (`275154` minor units), equal to the
  backup’s November expense total.
- The screen showed `No spending recorded in October 2026.` rather than a
  zero column.
- The eight November rows were ordered by November amount, largest first.

### Category drill-down — passed

Opening `Other` for December 2026 showed `Spent CA$1,351.95`, the same amount
as the comparison row, with the individual entries behind it.

### Layout with real amounts — passed

At 390px and 320px, `document.documentElement.scrollWidth` equalled the
viewport width; there was no horizontal page scroll. The largest amount
(`CA$1,351.95`) had a 92px column and a 93px scroll width with
`overflow: visible`, so the 1px overhang goes into the gap without clipping, as
the slice 5 close-out’s fixed-column note describes.

## Verdict

**The slice 5 real-data comparison passed.** The home comparison is derived
from the restored entries, agrees with an independent sum of those entries,
handles previous-only rows and the previous-empty month, and fits the phone
column with the real category names and amounts.

No defect was found and no production code changed.

## Limits

- Headless Chromium against the production build, not a physical phone.
- A real screen reader was not run; the accessibility tree exposed both month
  labels and amounts, and previous-only rows as disabled.
- The backup stays in `.scratch/` and was not written to the repository or the
  real browser profile.
- The restored throwaway profile was discarded after the check.

## Next

The real-data validation left open since slice 5 is closed. No tracked
validation remains; slice 10 — separate expense and income categories — can
start, with a fresh backup before its backup-format work.
