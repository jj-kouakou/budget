import { renderHook } from '@testing-library/react';
import type { Mock } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monthOf, todayLocalDate } from '../domain/calendar';
import {
  backFallbackFor,
  goBack,
  homeMonthForTab,
  homeTabRoute,
  isFormRoute,
  mainSectionFor,
  navigate,
  pushMoreMenuEntry,
  rememberHomeMonth,
  resetNavigationMemory,
  returnFromEntryForm,
  returnFromForm,
  useScrollRestoration,
} from './navigation';
import { NAVIGATE_EVENT, routeToHash } from './router';

const currentMonth = monthOf(todayLocalDate());
const currentHomeHash = `#/?m=${currentMonth}`;

beforeEach(() => {
  window.location.hash = '';
  window.history.replaceState(null, '');
  resetNavigationMemory();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('navigate', () => {
  it('pushes the hash and records depth and origin', () => {
    navigate({ name: 'income' });

    expect(window.location.hash).toBe('#/income');
    expect(window.history.state).toEqual({
      appNav: { depth: 1, from: currentHomeHash },
    });

    navigate({ name: 'accounts' });

    expect(window.history.state).toEqual({
      appNav: { depth: 2, from: '#/income' },
    });
  });

  it('replaces the hash while keeping depth and origin and dropping moreMenu', () => {
    window.location.hash = '#/add';
    window.history.replaceState(
      { appNav: { depth: 2, from: '#/income' }, moreMenu: true },
      '',
    );
    const before = window.history.length;
    const historyReplace = vi.spyOn(window.history, 'replaceState');

    navigate({ name: 'accounts' }, { replace: true });

    expect(window.location.hash).toBe('#/accounts');
    expect(window.history.state).toEqual({
      appNav: { depth: 2, from: '#/income' },
    });
    expect(window.history.length).toBe(before);
    expect(historyReplace).toHaveBeenCalledTimes(1);
  });

  it('normalizes a non-canonical home hash when navigating home', () => {
    window.location.hash = '#/';

    navigate({ name: 'home', month: currentMonth });

    expect(window.location.hash).toBe(currentHomeHash);
    expect(window.history.state).toEqual({
      appNav: { depth: 1, from: currentHomeHash },
    });
  });

  it('does nothing for the current hash', () => {
    window.location.hash = '#/add';
    window.history.replaceState({ appNav: { depth: 1, from: '#/' } }, '');
    const length = window.history.length;
    let events = 0;
    const listener = () => {
      events += 1;
    };
    window.addEventListener(NAVIGATE_EVENT, listener);

    navigate({ name: 'add' });

    window.removeEventListener(NAVIGATE_EVENT, listener);
    expect(window.history.length).toBe(length);
    expect(events).toBe(0);
    expect(window.history.state).toEqual({
      appNav: { depth: 1, from: '#/' },
    });
  });

  it('dispatches one app:navigate event when the hash changes', () => {
    let events = 0;
    const listener = () => {
      events += 1;
    };
    window.addEventListener(NAVIGATE_EVENT, listener);

    navigate({ name: 'income' });

    window.removeEventListener(NAVIGATE_EVENT, listener);
    expect(events).toBe(1);
  });
});

describe('goBack', () => {
  it('uses history back when depth is greater than zero', () => {
    navigate({ name: 'income' });
    const back = vi
      .spyOn(window.history, 'back')
      .mockImplementation(() => {});

    goBack({ name: 'home', month: '2026-11' });

    expect(back).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#/income');
  });

  it('replaces with the fallback at depth zero', () => {
    window.location.hash = '#/category?m=2026-11&c=cat_groceries';
    window.history.replaceState({ appNav: { depth: 0 } }, '');
    const before = window.history.length;

    goBack({ name: 'home', month: '2026-11' });

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(window.history.state).toEqual({ appNav: { depth: 0 } });
    expect(window.history.length).toBe(before);
  });

  it('treats malformed history state as depth zero', () => {
    window.location.hash = '#/backup';
    window.history.replaceState(
      { appNav: { depth: -3, from: 42 } },
      '',
    );

    goBack({ name: 'home', month: '2026-11' });

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(window.history.state).toEqual({ appNav: { depth: 0 } });
  });
});

describe('returnFromForm', () => {
  it('uses history back when the target is the origin', () => {
    window.location.hash = '#/add';
    window.history.replaceState(
      { appNav: { depth: 1, from: '#/income' } },
      '',
    );
    const back = vi
      .spyOn(window.history, 'back')
      .mockImplementation(() => {});

    returnFromForm({ name: 'income' });

    expect(back).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#/add');
  });

  it('replaces the form entry when the target differs from the origin', () => {
    window.location.hash = '#/add';
    window.history.replaceState(
      { appNav: { depth: 1, from: '#/income' } },
      '',
    );

    returnFromForm({ name: 'home', month: '2026-11' });

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(window.history.state).toEqual({
      appNav: { depth: 1, from: '#/income' },
    });
  });

  it('replaces with the target at depth zero', () => {
    window.location.hash = '#/add';
    const before = window.history.length;

    returnFromForm({ name: 'income' });

    expect(window.location.hash).toBe('#/income');
    expect(window.history.state).toEqual({ appNav: { depth: 0 } });
    expect(window.history.length).toBe(before);
  });
});

describe('returnFromEntryForm', () => {
  it('uses history back when the origin is an account', () => {
    window.location.hash = '#/entry/entry-1';
    window.history.replaceState(
      { appNav: { depth: 1, from: '#/accounts/acct-1' } },
      '',
    );
    const back = vi
      .spyOn(window.history, 'back')
      .mockImplementation(() => {});

    returnFromEntryForm({ name: 'home', month: '2026-11' });

    expect(back).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#/entry/entry-1');
  });

  it('delegates to returnFromForm for a matching category origin', () => {
    window.location.hash = '#/entry/entry-1';
    window.history.replaceState(
      {
        appNav: {
          depth: 1,
          from: '#/category?m=2026-11&c=cat_groceries',
        },
      },
      '',
    );
    const back = vi
      .spyOn(window.history, 'back')
      .mockImplementation(() => {});

    returnFromEntryForm({
      name: 'category',
      month: '2026-11',
      categoryId: 'cat_groceries',
    });

    expect(back).toHaveBeenCalledTimes(1);
  });

  it('delegates to returnFromForm when the target differs', () => {
    window.location.hash = '#/entry/entry-1';
    window.history.replaceState(
      { appNav: { depth: 1, from: '#/income' } },
      '',
    );

    returnFromEntryForm({ name: 'home', month: '2026-11' });

    expect(window.location.hash).toBe('#/?m=2026-11');
    expect(window.history.state).toEqual({
      appNav: { depth: 1, from: '#/income' },
    });
  });

  it('replaces with the fallback at depth zero even with an account origin', () => {
    window.location.hash = '#/entry/entry-1';
    window.history.replaceState(
      { appNav: { depth: 0, from: '#/accounts/acct-1' } },
      '',
    );
    const back = vi
      .spyOn(window.history, 'back')
      .mockImplementation(() => {});

    returnFromEntryForm({ name: 'income' });

    expect(back).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/income');
    expect(window.history.state).toEqual({
      appNav: { depth: 0, from: '#/accounts/acct-1' },
    });
  });

  it('delegates to returnFromForm for malformed state', () => {
    window.location.hash = '#/entry/entry-1';
    window.history.replaceState(
      { appNav: { depth: 1, from: 42 } },
      '',
    );

    returnFromEntryForm({ name: 'transfers' });

    expect(window.location.hash).toBe('#/transfers');
  });
});

describe('home month memory', () => {
  it('defaults to the current month and remembers a viewed month', () => {
    expect(homeMonthForTab()).toBe(currentMonth);

    rememberHomeMonth('2026-11');

    expect(homeMonthForTab()).toBe('2026-11');
  });

  it('chooses the Home tab destination', () => {
    rememberHomeMonth('2026-11');

    expect(homeTabRoute({ name: 'home', month: '2026-10' })).toBeNull();
    expect(
      homeTabRoute({
        name: 'category',
        month: '2026-09',
        categoryId: 'cat_groceries',
      }),
    ).toEqual({ name: 'home', month: '2026-09' });

    for (const route of [
      { name: 'income' as const },
      { name: 'transfers' as const },
      { name: 'accounts' as const },
      { name: 'account' as const, accountId: 'acct-1' },
      { name: 'categories' as const },
      { name: 'backup' as const },
      { name: 'add' as const },
      { name: 'add-income' as const },
      { name: 'add-transfer' as const },
      { name: 'entry' as const, entryId: 'entry-1' },
    ]) {
      expect(homeTabRoute(route)).toEqual({ name: 'home', month: '2026-11' });
    }
  });

  it('falls back to the current month after reset', () => {
    rememberHomeMonth('2026-11');
    resetNavigationMemory();

    expect(homeMonthForTab()).toBe(currentMonth);
  });
});

describe('route metadata', () => {
  const routes = [
    { name: 'home' as const, month: '2026-11' },
    { name: 'category' as const, month: '2026-11', categoryId: 'cat_groceries' },
    { name: 'income' as const },
    { name: 'transfers' as const },
    { name: 'accounts' as const },
    { name: 'account' as const, accountId: 'acct-1' },
    { name: 'categories' as const },
    { name: 'backup' as const },
    { name: 'add' as const },
    { name: 'add-income' as const },
    { name: 'add-transfer' as const },
    { name: 'entry' as const, entryId: 'entry-1' },
  ];

  it('maps every route to its main section and form flag', () => {
    expect(routes.map((route) => [route.name, mainSectionFor(route)])).toEqual([
      ['home', 'home'],
      ['category', 'home'],
      ['income', 'income'],
      ['transfers', 'transfers'],
      ['accounts', 'accounts'],
      ['account', 'accounts'],
      ['categories', null],
      ['backup', null],
      ['add', null],
      ['add-income', null],
      ['add-transfer', null],
      ['entry', null],
    ]);
    expect(routes.filter(isFormRoute).map((route) => route.name)).toEqual([
      'add',
      'add-income',
      'add-transfer',
      'entry',
    ]);
  });

  it('maps every route to its Back fallback', () => {
    rememberHomeMonth('2026-11');

    expect(routes.map((route) => [route.name, backFallbackFor(route)])).toEqual([
      ['home', null],
      ['category', { name: 'home', month: '2026-11' }],
      ['income', null],
      ['transfers', null],
      ['accounts', null],
      ['account', { name: 'accounts' }],
      ['categories', { name: 'home', month: '2026-11' }],
      ['backup', { name: 'home', month: '2026-11' }],
      ['add', { name: 'home', month: '2026-11' }],
      ['add-income', { name: 'income' }],
      ['add-transfer', { name: 'transfers' }],
      ['entry', { name: 'home', month: '2026-11' }],
    ]);
  });

  it('uses the route month for category detail even when Home memory differs', () => {
    rememberHomeMonth('2026-12');

    expect(
      backFallbackFor({
        name: 'category',
        month: '2026-11',
        categoryId: 'cat_groceries',
      }),
    ).toEqual({ name: 'home', month: '2026-11' });
  });
});

describe('pushMoreMenuEntry', () => {
  it('preserves appNav and restores the exact base state', () => {
    const base = { appNav: { depth: 1, from: '#/income' } };
    window.history.replaceState(base, '');
    const restore = pushMoreMenuEntry();

    expect(window.history.state).toEqual({ ...base, moreMenu: true });

    restore();

    expect(window.history.state).toEqual(base);
  });

  it('does nothing when the current state is no longer the More entry', () => {
    window.history.replaceState(null, '');
    const restore = pushMoreMenuEntry();
    const replacement = { appNav: { depth: 2, from: '#/income' } };
    window.history.replaceState(replacement, '');

    restore();

    expect(window.history.state).toEqual(replacement);
  });
});

describe('useScrollRestoration', () => {
  let scrollY = 0;
  let scrollTo: Mock;

  beforeEach(() => {
    scrollY = 0;
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: () => scrollY,
    });
    scrollTo = vi.fn();
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  it('starts a first visit at the top', () => {
    renderHook(() => useScrollRestoration('#/income'));

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('restores a saved offset for the same route key', () => {
    const first = renderHook(() => useScrollRestoration('#/?m=2026-11'));
    scrollY = 240;
    window.dispatchEvent(new Event('scroll'));
    first.unmount();

    const second = renderHook(() => useScrollRestoration('#/?m=2026-11'));

    expect(scrollTo).toHaveBeenLastCalledWith(0, 240);
    second.unmount();
  });

  it('keeps separate offsets per route key', () => {
    const first = renderHook(() => useScrollRestoration('#/income'));
    scrollY = 120;
    window.dispatchEvent(new Event('scroll'));
    first.unmount();

    const second = renderHook(() => useScrollRestoration('#/accounts'));

    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    second.unmount();
  });

  it('clears saved offsets on reset', () => {
    const first = renderHook(() => useScrollRestoration('#/income'));
    scrollY = 120;
    window.dispatchEvent(new Event('scroll'));
    first.unmount();
    resetNavigationMemory();

    const second = renderHook(() => useScrollRestoration('#/income'));

    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    second.unmount();
  });

  it('tracks the route key in routeToHash form', () => {
    expect(routeToHash({ name: 'income' })).toBe('#/income');
  });

  it('retries restoring until the route content is tall enough', () => {
    const first = renderHook(() => useScrollRestoration('#/?m=2026-11'));
    scrollY = 240;
    window.dispatchEvent(new Event('scroll'));
    first.unmount();

    let height = 0;
    const scrollHeight = vi
      .spyOn(document.documentElement, 'scrollHeight', 'get')
      .mockImplementation(() => height);
    const queued: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      queued.push(callback);
      return queued.length;
    });
    scrollTo.mockClear();

    const second = renderHook(() => useScrollRestoration('#/?m=2026-11'));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 240);

    height = 2000;
    const callback = queued.shift();
    callback?.(0);

    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 240);
    second.unmount();
    scrollHeight.mockRestore();
  });
});
