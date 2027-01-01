import { useLiveQuery } from 'dexie-react-hooks';
import type { Ledger } from '../../data/ledger';
import { UNCATEGORIZED_CATEGORY_ID } from '../../data/ledger';
import { monthOf } from '../../domain/calendar';
import { EntryEditor } from '../entryEditor';
import {
  goBack,
  homeMonthForTab,
  returnFromEntryForm,
} from '../navigation';

function EntryGone({
  copy,
  onBack,
}: {
  copy: string;
  onBack: () => void;
}) {
  return (
    <section>
      <h1>Entry not found</h1>
      <p>{copy}</p>
      <div className="actions">
        <button type="button" onClick={onBack}>
          Go home
        </button>
      </div>
    </section>
  );
}

export function EntryEditorScreen({
  ledger,
  entryId,
}: {
  ledger: Ledger;
  entryId: string;
}) {
  const entry = useLiveQuery(
    () => ledger.getEntry(entryId),
    [ledger, entryId],
  );

  const goHome = () =>
    goBack({ name: 'home', month: homeMonthForTab() });

  if (entry === undefined) {
    return <p>Loading…</p>;
  }
  if (entry === null) {
    return <EntryGone copy="This entry no longer exists." onBack={goHome} />;
  }
  if (entry.kind === 'opening') {
    return (
      <EntryGone copy="This entry can't be edited." onBack={goHome} />
    );
  }

  if (entry.kind === 'expense') {
    return (
      <EntryEditor
        ledger={ledger}
        kind="expense"
        mode="edit"
        entryId={entryId}
        onSaved={(saved) =>
          returnFromEntryForm({
            name: 'category',
            month: monthOf(saved.date),
            categoryId:
              saved.categoryId ?? UNCATEGORIZED_CATEGORY_ID,
          })
        }
        onRemoved={async (removed) => {
          const month = monthOf(removed.date);
          const categoryId =
            removed.categoryId ?? UNCATEGORIZED_CATEGORY_ID;
          const remaining = await ledger.categoryEntries(
            month,
            categoryId,
          );
          returnFromEntryForm(
            remaining.rows.length === 0
              ? { name: 'home', month }
              : { name: 'category', month, categoryId },
          );
        }}
        onCancel={(current) => {
          if (current === null) {
            goBack({ name: 'home', month: homeMonthForTab() });
            return;
          }
          goBack({
            name: 'category',
            month: monthOf(current.date),
            categoryId:
              current.categoryId ?? UNCATEGORIZED_CATEGORY_ID,
          });
        }}
        onNotFoundBack={goHome}
      />
    );
  }

  if (entry.kind === 'income') {
    return (
      <EntryEditor
        ledger={ledger}
        kind="income"
        mode="edit"
        entryId={entryId}
        onSaved={() => returnFromEntryForm({ name: 'income' })}
        onRemoved={() => returnFromEntryForm({ name: 'income' })}
        onCancel={() => goBack({ name: 'income' })}
        onNotFoundBack={() => goBack({ name: 'income' })}
      />
    );
  }

  return (
    <EntryEditor
      ledger={ledger}
      kind="transfer"
      mode="edit"
      entryId={entryId}
      onSaved={() => returnFromEntryForm({ name: 'transfers' })}
      onRemoved={() => returnFromEntryForm({ name: 'transfers' })}
      onCancel={() => goBack({ name: 'transfers' })}
      onNotFoundBack={() => goBack({ name: 'transfers' })}
    />
  );
}
