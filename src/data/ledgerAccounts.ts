import type { Account, Category, Entry } from '../domain/types';
import type { BudgetDatabase } from './db';
import { createEntry, requireOpeningAmount } from './ledgerEntryWrite';
import {
  LedgerError,
  UNCATEGORIZED_LABEL,
  accountEffects,
  compareAccountsByCreation,
  openingDateFor,
  requireAccountName,
} from './ledgerShared';
import type {
  AccountBalanceListItem,
  AccountEntries,
  AccountEntryDirection,
  AccountEntryKind,
  AccountEntryListItem,
  AddAccountInput,
} from './ledgerShared';

export function createAccountsApi(db: BudgetDatabase) {
  return {
    async listAccounts(): Promise<Account[]> {
      const accounts = await db.accounts.toArray();
      return accounts.sort(compareAccountsByCreation);
    },

    async listAccountBalances(): Promise<AccountBalanceListItem[]> {
      return db.transaction('r', db.accounts, db.entries, async () => {
        const accounts = (await db.accounts.toArray()).sort(
          compareAccountsByCreation,
        );
        const entries = await db.entries.toArray();
        const knownAccountIds = new Set(
          accounts.map((account) => account.id),
        );
        const balances = new Map<string, number>();
        const openingSums = new Map<string, number>();
        const openingAccountIds = new Set<string>();

        const addEffect = (
          totals: Map<string, number>,
          accountId: string,
          amountMinor: number,
        ) => {
          totals.set(accountId, (totals.get(accountId) ?? 0) + amountMinor);
        };

        for (const entry of entries) {
          if (
            entry.kind === 'opening' &&
            knownAccountIds.has(entry.accountId)
          ) {
            addEffect(openingSums, entry.accountId, entry.amountMinor);
            openingAccountIds.add(entry.accountId);
          }
          for (const effect of accountEffects(entry)) {
            if (knownAccountIds.has(effect.accountId)) {
              addEffect(balances, effect.accountId, effect.amountMinor);
            }
          }
        }

        return accounts.map((account) => {
          const balance = balances.get(account.id) ?? 0;
          const opening = openingSums.get(account.id) ?? 0;

          return {
            id: account.id,
            name: account.name,
            type: account.type,
            balanceMinor: balance === 0 ? 0 : balance,
            openingBalanceMinor: opening === 0 ? 0 : opening,
            hasOpeningBalance: openingAccountIds.has(account.id),
          };
        });
      });
    },

    async accountEntries(
      accountId: string,
    ): Promise<AccountEntries | null> {
      return db.transaction(
        'r',
        db.accounts,
        db.entries,
        db.categories,
        async () => {
          const account = await db.accounts.get(accountId);
          if (!account) {
            return null;
          }

          const entries = await db.entries.toArray();
          let balance = 0;
          const affecting: Array<{
            entry: Entry;
            kind: AccountEntryKind;
            direction: AccountEntryDirection;
          }> = [];

          for (const entry of entries) {
            let effect = 0;
            let affects = false;
            for (const part of accountEffects(entry)) {
              if (part.accountId === accountId) {
                affects = true;
                effect += part.amountMinor;
              }
            }
            if (!affects) {
              continue;
            }
            balance += effect;
            if (entry.kind === 'opening') {
              continue;
            }
            let kind: AccountEntryKind;
            let direction: AccountEntryDirection;
            if (entry.kind === 'expense') {
              kind = 'expense';
              direction = 'out';
            } else if (entry.kind === 'income') {
              kind = 'income';
              direction = 'in';
            } else {
              kind = 'transfer';
              direction = entry.accountId === accountId ? 'out' : 'in';
            }
            affecting.push({ entry, kind, direction });
          }

          affecting.sort(
            (left, right) =>
              right.entry.date.localeCompare(left.entry.date) ||
              right.entry.id.localeCompare(left.entry.id),
          );

          const categoryIds = [
            ...new Set(
              affecting.flatMap(({ entry }) =>
                (entry.kind === 'expense' || entry.kind === 'income') &&
                entry.categoryId !== undefined
                  ? [entry.categoryId]
                  : [],
              ),
            ),
          ];
          const otherAccountIds = [
            ...new Set(
              affecting.flatMap(({ entry }) => {
                if (entry.kind !== 'transfer') {
                  return [];
                }
                const otherId =
                  entry.accountId === accountId
                    ? entry.toAccountId
                    : entry.accountId;
                return otherId === undefined || otherId === ''
                  ? []
                  : [otherId];
              }),
            ),
          ];

          const categories = await db.categories.bulkGet(categoryIds);
          const categoryById = new Map<string, Category>();
          categories.forEach((category, index) => {
            const categoryId = categoryIds[index];
            if (category && categoryId !== undefined) {
              categoryById.set(categoryId, category);
            }
          });

          const otherAccounts = await db.accounts.bulkGet(otherAccountIds);
          const otherAccountById = new Map<string, Account>();
          otherAccounts.forEach((other, index) => {
            const otherId = otherAccountIds[index];
            if (other && otherId !== undefined) {
              otherAccountById.set(otherId, other);
            }
          });

          const rows: AccountEntryListItem[] = affecting.map(
            ({ entry, kind, direction }) => {
              if (kind === 'transfer') {
                const otherId =
                  entry.accountId === accountId
                    ? (entry.toAccountId ?? '')
                    : entry.accountId;
                const other =
                  otherId === ''
                    ? undefined
                    : otherAccountById.get(otherId);
                return {
                  id: entry.id,
                  kind: 'transfer',
                  date: entry.date,
                  amountMinor: entry.amountMinor,
                  direction,
                  categoryName: null,
                  otherAccountId: otherId,
                  otherAccountName: other?.name ?? 'Unknown account',
                  otherAccountType: other?.type ?? null,
                };
              }
              const category =
                entry.categoryId === undefined
                  ? undefined
                  : categoryById.get(entry.categoryId);
              return {
                id: entry.id,
                kind,
                date: entry.date,
                amountMinor: entry.amountMinor,
                direction,
                categoryName: category?.name ?? UNCATEGORIZED_LABEL,
                otherAccountId: null,
                otherAccountName: null,
                otherAccountType: null,
              };
            },
          );

          return {
            accountId,
            accountName: account.name,
            accountType: account.type,
            balanceMinor: balance === 0 ? 0 : balance,
            rows,
          };
        },
      );
    },

    async addAccount(input: AddAccountInput): Promise<Account> {
      const name = requireAccountName(input.name);
      if (
        input.type !== 'checking' &&
        input.type !== 'savings' &&
        input.type !== 'credit'
      ) {
        throw new LedgerError(
          'invalid-account-type',
          'Choose a valid account type.',
        );
      }
      if (input.openingBalanceMinor !== undefined) {
        requireOpeningAmount(input.openingBalanceMinor);
      }

      const openingBalanceMinor =
        input.openingBalanceMinor === 0
          ? 0
          : input.openingBalanceMinor;

      const account: Account = {
        id: crypto.randomUUID(),
        name,
        type: input.type,
        createdAt: new Date().toISOString(),
      };

      await db.transaction('rw', db.accounts, db.entries, async () => {
        await db.accounts.add(account);
        if (openingBalanceMinor !== undefined) {
          await createEntry(db, {
            kind: 'opening',
            date: openingDateFor(account),
            amountMinor: openingBalanceMinor,
            accountId: account.id,
          });
        }
      });

      return account;
    },

    async setOpeningBalance(
      accountId: string,
      amountMinor: number | null,
    ): Promise<void> {
      if (amountMinor !== null) {
        requireOpeningAmount(amountMinor);
      }

      const normalized = amountMinor === 0 ? 0 : amountMinor;

      await db.transaction('rw', db.accounts, db.entries, async () => {
        const account = await db.accounts.get(accountId);
        if (!account) {
          throw new LedgerError(
            'unknown-account',
            'That account no longer exists. Choose another.',
          );
        }

        const openings = (await db.entries.toArray())
          .filter(
            (entry) =>
              entry.kind === 'opening' && entry.accountId === accountId,
          )
          .sort((left, right) => left.id.localeCompare(right.id));

        if (normalized === null) {
          if (openings.length > 0) {
            await db.entries.bulkDelete(
              openings.map((entry) => entry.id),
            );
          }
          return;
        }

        if (openings.length === 0) {
          await createEntry(db, {
            kind: 'opening',
            date: openingDateFor(account),
            amountMinor: normalized,
            accountId,
          });
          return;
        }

        const first = openings[0];
        if (first === undefined) {
          return;
        }
        await db.entries.update(first.id, { amountMinor: normalized });
        const extraIds = openings.slice(1).map((entry) => entry.id);
        if (extraIds.length > 0) {
          await db.entries.bulkDelete(extraIds);
        }
      });
    },

    async renameAccount(id: string, name: string): Promise<void> {
      const trimmed = requireAccountName(name);
      await db.transaction('rw', db.accounts, async () => {
        const updated = await db.accounts.update(id, { name: trimmed });
        if (updated === 0) {
          throw new LedgerError(
            'unknown-account',
            'That account no longer exists.',
          );
        }
      });
    },
  };
}
