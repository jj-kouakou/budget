import { useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Ledger } from '../data/ledger';
import { navigate } from './navigation';
import { useHashRoute } from './router';
import { AppShell } from './AppShell';
import { AccountEntriesScreen } from './screens/AccountEntriesScreen';
import { AccountsScreen } from './screens/AccountsScreen';
import { AddExpenseScreen } from './screens/AddExpenseScreen';
import { AddIncomeScreen } from './screens/AddIncomeScreen';
import { AddTransferScreen } from './screens/AddTransferScreen';
import { BackupScreen } from './screens/BackupScreen';
import { CategoriesScreen } from './screens/CategoriesScreen';
import { CategoryEntriesScreen } from './screens/CategoryEntriesScreen';
import { EntryEditorScreen } from './screens/EntryEditorScreen';
import { HomeScreen } from './screens/HomeScreen';
import { IncomeScreen } from './screens/IncomeScreen';
import { TransfersScreen } from './screens/TransfersScreen';

export function App({ ledger }: { ledger: Ledger }) {
  const route = useHashRoute();
  const accounts = useLiveQuery(() => ledger.listAccounts(), [ledger]);
  const [pendingRestore, setPendingRestore] = useState(false);

  useEffect(() => {
    if (accounts !== undefined && accounts.length > 0) {
      setPendingRestore(false);
    }
  }, [accounts]);

  useEffect(() => {
    if (
      accounts !== undefined &&
      accounts.length === 0 &&
      route.name !== 'accounts' &&
      route.name !== 'backup' &&
      !pendingRestore
    ) {
      navigate({ name: 'accounts' }, { replace: true });
    }
  }, [accounts, route.name, pendingRestore]);

  if (accounts === undefined) {
    return <p>Loading…</p>;
  }

  if (
    accounts.length === 0 &&
    route.name !== 'accounts' &&
    route.name !== 'backup' &&
    !pendingRestore
  ) {
    return <p>Loading…</p>;
  }

  let screen: ReactNode = null;
  switch (route.name) {
    case 'home':
      screen = <HomeScreen ledger={ledger} month={route.month} />;
      break;
    case 'add':
      screen = <AddExpenseScreen ledger={ledger} />;
      break;
    case 'accounts':
      screen = <AccountsScreen ledger={ledger} />;
      break;
    case 'account':
      screen = (
        <AccountEntriesScreen
          ledger={ledger}
          accountId={route.accountId}
        />
      );
      break;
    case 'backup':
      screen = (
        <BackupScreen
          ledger={ledger}
          onRestored={(accountCount) => {
            if (accountCount > 0) {
              setPendingRestore(true);
            }
          }}
        />
      );
      break;
    case 'categories':
      screen = <CategoriesScreen ledger={ledger} />;
      break;
    case 'category':
      screen = (
        <CategoryEntriesScreen
          ledger={ledger}
          month={route.month}
          categoryId={route.categoryId}
        />
      );
      break;
    case 'entry':
      screen = <EntryEditorScreen ledger={ledger} entryId={route.entryId} />;
      break;
    case 'transfers':
      screen = <TransfersScreen ledger={ledger} />;
      break;
    case 'add-transfer':
      screen = <AddTransferScreen ledger={ledger} />;
      break;
    case 'income':
      screen = <IncomeScreen ledger={ledger} />;
      break;
    case 'add-income':
      screen = <AddIncomeScreen ledger={ledger} />;
      break;
  }

  return <AppShell route={route}>{screen}</AppShell>;
}
