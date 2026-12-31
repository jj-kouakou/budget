import type { Ledger } from '../../data/ledger';
import { EntryEditor } from '../entryEditor';
import { goBack, returnFromForm } from '../navigation';

export function AddTransferScreen({ ledger }: { ledger: Ledger }) {
  return (
    <EntryEditor
      ledger={ledger}
      kind="transfer"
      mode="add"
      onSaved={() => returnFromForm({ name: 'transfers' })}
      onCancel={() => goBack({ name: 'transfers' })}
      onNotFoundBack={() => goBack({ name: 'transfers' })}
    />
  );
}
