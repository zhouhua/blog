import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import SearchButton from './SearchButton';

const loadPanel = vi.hoisted(() => vi.fn());

vi.mock('./Panel', () => {
  loadPanel();
  return {
    default: ({ show }: { show: boolean }) => (show ? <input aria-label="搜索文章" /> : null),
  };
});

afterEach(cleanup);

it('loads search on demand and does not reopen a cancelled panel when the import finishes', async () => {
  render(<SearchButton appId="test" appKey="test" />);
  expect(loadPanel).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '搜索' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  await vi.dynamicImportSettled();
  expect(loadPanel).toHaveBeenCalledOnce();
  expect(screen.queryByRole('textbox')).toBeNull();

  fireEvent.keyDown(document, { ctrlKey: true, key: 'k' });
  await screen.findByRole('textbox');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('textbox')).toBeNull();
});
