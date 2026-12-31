import { useLayoutEffect } from 'react';
import type { MonthKey } from '../domain/types';
import { monthOf, todayLocalDate } from '../domain/calendar';
import {
  NAVIGATE_EVENT,
  parseHash,
  routeToHash,
  type Route,
} from './router';

export interface AppNavState {
  depth: number;
  from?: string;
}

export interface AppHistoryState {
  appNav?: AppNavState;
  moreMenu?: boolean;
}

export type MainSection = 'home' | 'income' | 'transfers' | 'accounts';
export type NavTarget = MainSection | 'add';

let lastHomeMonth: MonthKey | undefined;
const scrollPositions = new Map<string, number>();

function readHistoryState(): AppHistoryState {
  const raw = window.history.state;
  if (typeof raw !== 'object' || raw === null) {
    return {};
  }
  const moreMenu = raw.moreMenu === true ? { moreMenu: true } : {};
  const appNav = raw.appNav;
  if (typeof appNav !== 'object' || appNav === null) {
    return moreMenu;
  }
  const depthValue = appNav.depth;
  const depth =
    typeof depthValue === 'number' &&
    Number.isSafeInteger(depthValue) &&
    depthValue >= 0
      ? depthValue
      : 0;
  const fromValue = appNav.from;
  const from = typeof fromValue === 'string' ? { from: fromValue } : {};
  return { ...moreMenu, appNav: { depth, ...from } };
}

function canonicalCurrentHash(): string {
  return routeToHash(parseHash(window.location.hash));
}

export function navigate(
  route: Route,
  options?: { replace?: boolean },
): void {
  const hash = routeToHash(route);
  if (hash === window.location.hash) {
    return;
  }
  const current = canonicalCurrentHash();

  const state = readHistoryState();
  const depth = state.appNav?.depth ?? 0;

  if (options?.replace) {
    window.history.replaceState(
      {
        appNav: {
          depth,
          ...(state.appNav?.from !== undefined
            ? { from: state.appNav.from }
            : {}),
        },
      } satisfies AppHistoryState,
      '',
      hash,
    );
  } else {
    window.history.pushState(
      {
        appNav: { depth: depth + 1, from: current },
      } satisfies AppHistoryState,
      '',
      hash,
    );
  }
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export function goBack(fallback: Route): void {
  if ((readHistoryState().appNav?.depth ?? 0) > 0) {
    window.history.back();
    return;
  }
  navigate(fallback, { replace: true });
}

export function returnFromForm(target: Route): void {
  const state = readHistoryState();
  const targetHash = routeToHash(target);
  if (
    (state.appNav?.depth ?? 0) > 0 &&
    state.appNav?.from === targetHash
  ) {
    window.history.back();
    return;
  }
  navigate(target, { replace: true });
}

export function rememberHomeMonth(month: MonthKey): void {
  lastHomeMonth = month;
}

export function homeMonthForTab(): MonthKey {
  return lastHomeMonth ?? monthOf(todayLocalDate());
}

export function homeTabRoute(current: Route): Route | null {
  if (current.name === 'home') {
    return null;
  }
  if (current.name === 'category') {
    return { name: 'home', month: current.month };
  }
  return { name: 'home', month: homeMonthForTab() };
}

export function mainSectionFor(route: Route): MainSection | null {
  switch (route.name) {
    case 'home':
    case 'category':
      return 'home';
    case 'income':
      return 'income';
    case 'transfers':
      return 'transfers';
    case 'accounts':
      return 'accounts';
    default:
      return null;
  }
}

export function isFormRoute(route: Route): boolean {
  return (
    route.name === 'add' ||
    route.name === 'add-income' ||
    route.name === 'add-transfer' ||
    route.name === 'entry'
  );
}

export function backFallbackFor(route: Route): Route | null {
  switch (route.name) {
    case 'category':
      return { name: 'home', month: route.month };
    case 'categories':
    case 'backup':
    case 'add':
    case 'entry':
      return { name: 'home', month: homeMonthForTab() };
    case 'add-income':
      return { name: 'income' };
    case 'add-transfer':
      return { name: 'transfers' };
    default:
      return null;
  }
}

export function pushMoreMenuEntry(): () => void {
  const baseState: unknown = window.history.state;
  const baseRecord =
    typeof baseState === 'object' && baseState !== null ? baseState : {};
  window.history.pushState({ ...baseRecord, moreMenu: true }, '');

  return () => {
    const current = window.history.state;
    if (
      typeof current === 'object' &&
      current !== null &&
      current.moreMenu === true
    ) {
      window.history.replaceState(baseState, '');
    }
  };
}

export function useScrollRestoration(routeKey: string): void {
  useLayoutEffect(() => {
    const saved = scrollPositions.get(routeKey) ?? 0;
    let latest = saved;
    let frame = 0;
    let restoreFrame = 0;
    let restoreAttempts = 0;

    const restore = () => {
      window.scrollTo(0, saved);
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (saved > maxScroll && restoreAttempts < 20) {
        restoreAttempts += 1;
        restoreFrame = window.requestAnimationFrame(restore);
      } else {
        restoreFrame = 0;
      }
    };

    restore();

    const onScroll = () => {
      latest = window.scrollY;
      if (frame !== 0) {
        return;
      }
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        scrollPositions.set(routeKey, latest);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
      if (restoreFrame !== 0) {
        window.cancelAnimationFrame(restoreFrame);
      }
      scrollPositions.set(routeKey, latest);
      window.removeEventListener('scroll', onScroll);
    };
  }, [routeKey]);
}

export function resetNavigationMemory(): void {
  lastHomeMonth = undefined;
  scrollPositions.clear();
}
