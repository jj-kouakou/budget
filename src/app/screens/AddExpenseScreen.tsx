import type { Ledger } from '../../data/ledger';
import { monthOf } from '../../domain/calendar';
import { EntryEditor } from '../entryEditor';
import { goBack, homeMonthForTab, returnFromForm } from '../navigation';

export function AddExpenseScreen({ ledger }: { ledger: Ledger }) {
  return (
    <EntryEditor
      ledger={ledger}
      kind="expense"
      mode="add"
      onSaved={(entry) =>
        returnFromForm({ name: 'home', month: monthOf(entry.date) })
      }
      onCancel={() =>
        goBack({ name: 'home', month: homeMonthForTab() })
      }
      onNotFoundBack={() =>
        goBack({ name: 'home', month: homeMonthForTab() })
      }
    />
  );
}
