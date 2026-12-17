import { afterEach, expect, it, vi } from 'vitest';
import { applyColorMode, readColorMode } from './color-mode';

afterEach(() => {
  document.documentElement.classList.remove('dark');
  localStorage.removeItem('colorMode');
  vi.restoreAllMocks();
});

it('publishes the new theme to on-demand widgets and persists it', () => {
  const listener = vi.fn(() => readColorMode());
  document.addEventListener('color-mode-change', listener, { once: true });
  applyColorMode('dark');
  expect(listener).toHaveReturnedWith('dark');
  expect(localStorage.getItem('colorMode')).toBe('dark');
  applyColorMode('light');
  expect(readColorMode()).toBe('light');
});

it('still changes the current page if storage is unavailable', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  applyColorMode('dark');
  expect(readColorMode()).toBe('dark');
});
