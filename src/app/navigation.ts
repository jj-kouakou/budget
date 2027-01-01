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

export function navigate(
  route: Route,
  options?: { replace?: boolean },
): void {
  const hash = routeToHash(route);
  if (hash === window.location.hash) {
    return;
  }
  const current = routeToHash(parseHash(window.location.hash));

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

export function returnFromEntryForm(fallbackTarget: Route): void {
  const state = readHistoryState();
  const from = state.appNav?.from;
  if (
    (state.appNav?.depth ?? 0) > 0 &&
    from !== undefined &&
    parseHash(from).name === 'account'
  ) {
    window.history.back();
    return;
  }
  returnFromForm(fallbackTarget);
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

interface RouteMeta {
  section: MainSection | null;
  form: boolean;
  back: Route | null;
}

function routeMeta(route: Route): RouteMeta {
  switch (route.name) {
    case 'home':
      return { section: 'home', form: false, back: null };
    case 'category':
      return {
        section: 'home',
        form: false,
        back: { name: 'home', month: route.month },
      };
    case 'income':
      return { section: 'income', form: false, back: null };
    case 'transfers':
      return { section: 'transfers', form: false, back: null };
    case 'accounts':
      return { section: 'accounts', form: false, back: null };
    case 'account':
      return {
        section: 'accounts',
        form: false,
        back: { name: 'accounts' },
      };
    case 'categories':
    case 'backup':
      return {
        section: null,
        form: false,
        back: { name: 'home', month: homeMonthForTab() },
      };
    case 'add':
      return {
        section: null,
        form: true,
        back: { name: 'home', month: homeMonthForTab() },
      };
    case 'add-income':
      return {
        section: null,
        form: true,
        back: { name: 'income' },
      };
    case 'add-transfer':
      return {
        section: null,
        form: true,
        back: { name: 'transfers' },
      };
    case 'entry':
      return {
        section: null,
        form: true,
        back: { name: 'home', month: homeMonthForTab() },
      };
  }
}

export function mainSectionFor(route: Route): MainSection | null {
  return routeMeta(route).section;
}

export function isFormRoute(route: Route): boolean {
  return routeMeta(route).form;
}

export function backFallbackFor(route: Route): Route | null {
  return routeMeta(route).back;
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
