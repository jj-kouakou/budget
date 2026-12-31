import type { Ledger } from '../../data/ledger';
import { EntryEditor } from '../entryEditor';
import { goBack, returnFromForm } from '../navigation';

export function AddIncomeScreen({ ledger }: { ledger: Ledger }) {
  return (
    <EntryEditor
      ledger={ledger}
      kind="income"
      mode="add"
      onSaved={() => returnFromForm({ name: 'income' })}
      onCancel={() => goBack({ name: 'income' })}
      onNotFoundBack={() => goBack({ name: 'income' })}
    />
  );
}
