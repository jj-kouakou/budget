import { useEffect, useRef, useState } from 'react';
import type { LocalDate, MonthKey } from '../domain/types';
import {
  isValidMonthKey,
  monthOf,
  todayLocalDate,
} from '../domain/calendar';

export const NAVIGATE_EVENT = 'app:navigate';

export type Route =
  | { name: 'home'; month: MonthKey }
  | { name: 'add' }
  | { name: 'add-income' }
  | { name: 'add-transfer' }
  | { name: 'accounts' }
  | { name: 'account'; accountId: string }
  | { name: 'backup' }
  | { name: 'categories' }
  | { name: 'category'; month: MonthKey; categoryId: string }
  | { name: 'entry'; entryId: string }
  | { name: 'income' }
  | { name: 'transfers' };

function parseAccountId(path: string): string | null {
  const raw = path.slice('/accounts/'.length);
  if (raw === '' || raw.includes('/')) {
    return null;
  }
  try {
    const accountId = decodeURIComponent(raw);
    return accountId === '' ? null : accountId;
  } catch {
    return null;
  }
}

function parseEntryId(path: string): string | null {
  const raw = path.slice('/entry/'.length);
  if (raw === '' || raw.includes('/')) {
    return null;
  }
  try {
    const entryId = decodeURIComponent(raw);
    return entryId === '' ? null : entryId;
  } catch {
    return null;
  }
}

export function parseHash(hash: string, today?: LocalDate): Route {
  const withoutHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const queryIndex = withoutHash.indexOf('?');
  const path =
    queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : withoutHash.slice(queryIndex + 1);

  if (path === '/add') {
    return { name: 'add' };
  }
  if (path === '/add/income') {
    return { name: 'add-income' };
  }
  if (path === '/add/transfer') {
    return { name: 'add-transfer' };
  }
  if (path === '/accounts') {
    return { name: 'accounts' };
  }
  if (path.startsWith('/accounts/')) {
    const accountId = parseAccountId(path);
    if (accountId === null) {
      return { name: 'accounts' };
    }
    return { name: 'account', accountId };
  }
  if (path === '/backup') {
    return { name: 'backup' };
  }
  if (path === '/categories') {
    return { name: 'categories' };
  }
  if (path === '/income') {
    return { name: 'income' };
  }
  if (path === '/transfers') {
    return { name: 'transfers' };
  }

  const requestedMonth = new URLSearchParams(query).get('m');
  const currentMonth = monthOf(today ?? todayLocalDate());
  const month =
    requestedMonth !== null && isValidMonthKey(requestedMonth)
      ? requestedMonth
      : currentMonth;

  if (path === '/category') {
    const categoryId = new URLSearchParams(query).get('c');
    if (categoryId === null || categoryId === '') {
      return { name: 'home', month };
    }
    return { name: 'category', month, categoryId };
  }

  if (path.startsWith('/entry/')) {
    const entryId = parseEntryId(path);
    if (entryId === null) {
      return { name: 'home', month: currentMonth };
    }
    return { name: 'entry', entryId };
  }

  return { name: 'home', month };
}

export function routeToHash(route: Route): string {
  switch (route.name) {
    case 'home':
      return `#/?m=${route.month}`;
    case 'add':
      return '#/add';
    case 'add-income':
      return '#/add/income';
    case 'add-transfer':
      return '#/add/transfer';
    case 'accounts':
      return '#/accounts';
    case 'account':
      return `#/accounts/${encodeURIComponent(route.accountId)}`;
    case 'backup':
      return '#/backup';
    case 'categories':
      return '#/categories';
    case 'category':
      return `#/category?m=${route.month}&c=${encodeURIComponent(route.categoryId)}`;
    case 'entry':
      return `#/entry/${encodeURIComponent(route.entryId)}`;
    case 'income':
      return '#/income';
    case 'transfers':
      return '#/transfers';
  }
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  const lastHashRef = useRef(window.location.hash);

  useEffect(() => {
    const update = () => {
      if (window.location.hash === lastHashRef.current) {
        return;
      }
      lastHashRef.current = window.location.hash;
      setRoute(parseHash(window.location.hash));
    };
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    window.addEventListener(NAVIGATE_EVENT, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener(NAVIGATE_EVENT, update);
    };
  }, []);

  return route;
}
