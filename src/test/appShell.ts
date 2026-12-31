import { within } from '@testing-library/react';

export function queryTopbarBack(): HTMLElement | null {
  const topbar = document.querySelector<HTMLElement>('.app-topbar');
  if (topbar === null) {
    return null;
  }
  return within(topbar).queryByRole('button', { name: 'Back' });
}

export function topbarBack(): HTMLElement {
  const back = queryTopbarBack();
  if (back === null) {
    throw new Error('Expected app topbar Back');
  }
  return back;
}
