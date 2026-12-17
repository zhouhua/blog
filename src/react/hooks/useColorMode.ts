import { applyColorMode, readColorMode } from '@lib/color-mode';
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  document.addEventListener('color-mode-change', onChange);
  return () => document.removeEventListener('color-mode-change', onChange);
}

export default function useColorMode() {
  const mode = useSyncExternalStore(subscribe, readColorMode, () => 'light' as const);
  return [mode, applyColorMode] as const;
}
