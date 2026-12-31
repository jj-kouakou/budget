import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { randomUUID } from 'node:crypto';
import { afterEach } from 'vitest';
import { resetNavigationMemory } from '../app/navigation';

// fake-indexeddb live queries occasionally exceed the 1s default while the
// full suite runs in parallel; assertions are unchanged.
configure({ asyncUtilTimeout: 3000 });

afterEach(cleanup);
afterEach(() => {
  resetNavigationMemory();
});

window.scrollTo = () => {};

if (typeof globalThis.crypto?.randomUUID !== 'function') {
  Object.defineProperty(globalThis.crypto, 'randomUUID', {
    configurable: true,
    value: randomUUID,
  });
}
