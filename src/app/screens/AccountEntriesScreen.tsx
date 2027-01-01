import { useLiveQuery } from 'dexie-react-hooks';
import type { Ledger } from '../../data/ledger';
import { accountBalanceText } from '../accountBalance';
import {
  ACCOUNT_ENTRY_KIND_LABELS,
  accountEntryAccessibleName,
  accountEntryAmountText,
  accountEntryLabel,
} from '../accountEntryCopy';
import { ACCOUNT_TYPE_LABELS } from '../labels';
import { goBack, navigate } from '../navigation';

export function AccountEntriesScreen({
  ledger,
  accountId,
}: {
  ledger: Ledger;
  accountId: string;
}) {
  const entries = useLiveQuery(
    () => ledger.accountEntries(accountId),
    [ledger, accountId],
  );
  const settings = useLiveQuery(() => ledger.getSettings(), [ledger]);

  if (entries === undefined || settings === undefined) {
    return <p>Loading…</p>;
  }

  if (entries === null) {
    return (
      <section>
        <h1>Account not found</h1>
        <p>This account no longer exists.</p>
        <div className="actions">
          <button
            type="button"
            onClick={() => goBack({ name: 'accounts' })}
          >
            Go to Accounts
          </button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <h1>{entries.accountName}</h1>
      <p className="account-view-summary">
        <span className="account-type">
          {ACCOUNT_TYPE_LABELS[entries.accountType]}
        </span>{' · '}
        <span className="account-balance">
          {accountBalanceText(
            entries.accountType,
            entries.balanceMinor,
            settings,
          )}
        </span>
      </p>

      {entries.rows.length === 0 ? (
        <p className="empty-state">No entries on this account yet.</p>
      ) : (
        <ul className="account-entry-list">
          {entries.rows.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                aria-label={accountEntryAccessibleName(
                  entries.accountType,
                  row,
                  settings,
                )}
                onClick={() =>
                  navigate({ name: 'entry', entryId: row.id })
                }
              >
                <span className="account-entry-kind">
                  {ACCOUNT_ENTRY_KIND_LABELS[row.kind]}
                </span>
                <span className="account-entry-label">
                  {accountEntryLabel(row)}
                </span>
                <span className="account-entry-amount">
                  {accountEntryAmountText(
                    entries.accountType,
                    row,
                    settings,
                  )}
                </span>
                <span className="account-entry-date">{row.date}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
