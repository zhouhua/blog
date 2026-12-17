import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Panel from './Panel';

vi.mock('react-instantsearch', () => ({
  Configure: () => null,
  InstantSearch: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./Header', () => ({ default: () => null }));
vi.mock('./Result', () => ({ default: () => null }));
vi.mock('./Footer', () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('tracks keyboard resize and pan only while search is open', () => {
  const viewport = Object.assign(new EventTarget(), { height: 667, offsetTop: 0 });
  vi.stubGlobal('visualViewport', viewport);
  const props = { appId: 'test', appKey: 'test', hide: vi.fn() };
  const { rerender } = render(<Panel {...props} show />);
  const dialog = screen.getByRole('dialog');
  expect(dialog.style.height).toBe('667px');

  viewport.height = 322;
  viewport.dispatchEvent(new Event('resize'));
  expect(dialog.style.height).toBe('322px');
  viewport.offsetTop = 30;
  viewport.dispatchEvent(new Event('scroll'));
  expect(dialog.style.top).toBe('30px');

  rerender(<Panel {...props} show={false} />);
  viewport.height = 667;
  viewport.dispatchEvent(new Event('resize'));
  expect(dialog.style.height).toBe('322px');
  expect(document.body.classList.contains('no-scroll')).toBe(false);
});
