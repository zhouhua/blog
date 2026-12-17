export function readColorMode(): ColorMode {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function applyColorMode(mode: ColorMode) {
  document.documentElement.classList.toggle('dark', mode === 'dark');
  try {
    localStorage.setItem('colorMode', mode);
  }
  catch {
    // The in-page switch still works when storage is blocked.
  }
  document.dispatchEvent(new Event('color-mode-change'));
}
