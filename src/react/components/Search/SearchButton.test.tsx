import { connectSearch } from '@lib/search-trigger';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const loadPanel = vi.hoisted(() => vi.fn());

vi.mock('./Panel', () => {
  loadPanel();
  return {
    default: ({ show }: { show: boolean }) => (show ? <input aria-label="搜索文章" /> : null),
  };
});

let disconnect: () => void;
afterEach(() => {
  act(() => disconnect());
  document.body.replaceChildren();
});

function setup() {
  document.body.innerHTML = `
    <site-search data-app-id="test" data-app-key="test">
      <button>搜索</button><button data-search-status hidden></button>
    </site-search>`;
  disconnect = connectSearch(document.querySelector('site-search')!);
}

it('loads search on demand and does not reopen a cancelled panel when the import finishes', async () => {
  setup();
  expect(loadPanel).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '搜索' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  await vi.dynamicImportSettled();
  expect(loadPanel).toHaveBeenCalledOnce();
  expect(screen.queryByRole('textbox')).toBeNull();

  await act(async () => {
    fireEvent.keyDown(document, { ctrlKey: true, key: 'k' });
    await vi.dynamicImportSettled();
  });
  await screen.findByRole('textbox');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('textbox')).toBeNull();
});

it('removes the shortcut and the panel when the header leaves the page', async () => {
  setup();
  await act(async () => {
    fireEvent.keyDown(document, { key: 'k', metaKey: true });
    await vi.dynamicImportSettled();
  });
  await screen.findByRole('textbox');
  act(() => disconnect());
  fireEvent.keyDown(document, { ctrlKey: true, key: 'k' });
  await vi.dynamicImportSettled();
  expect(screen.queryByRole('textbox')).toBeNull();
});
