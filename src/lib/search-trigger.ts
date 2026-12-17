type Search = ReturnType<typeof import('@react/components/Search/mount').mountSearch>;

export function connectSearch(host: HTMLElement) {
  const trigger = host.querySelector('button')!;
  const feedback = host.querySelector<HTMLButtonElement>('[data-search-status]')!;
  const modifier = host.querySelector('[data-modifier]');
  if (modifier && navigator.userAgent.includes('Macintosh'))
    modifier.textContent = '⌘';

  const controller = new AbortController();
  const { signal } = controller;
  let panel: Search | undefined;
  let state: 'closed' | 'failed' | 'loading' | 'open' = 'closed';

  function close() {
    if (state === 'open')
      panel?.render(false);
    state = 'closed';
    feedback.hidden = true;
  }

  async function open() {
    if (state === 'loading' || state === 'open')
      return;
    if (!panel) {
      state = 'loading';
      feedback.textContent = '搜索加载中，点击取消';
      feedback.hidden = false;
      try {
        const { mountSearch } = await import('@react/components/Search/mount');
        if (signal.aborted || state !== 'loading')
          return;
        const { appId, appKey } = host.dataset;
        if (!appId || !appKey)
          throw new Error('Missing search configuration');
        panel = mountSearch(appId, appKey, close);
      }
      catch {
        if (signal.aborted || state !== 'loading')
          return;
        state = 'failed';
        feedback.textContent = '加载失败，重试';
        return;
      }
    }
    state = 'open';
    feedback.hidden = true;
    panel.render(true);
  }

  trigger.addEventListener('click', open, { signal });
  feedback.addEventListener('click', () => (state === 'failed' ? open() : close()), { signal });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      open();
    }
    if (event.key === 'Escape' && state !== 'closed') {
      close();
      trigger.focus();
    }
  }, { signal });

  return () => {
    controller.abort();
    panel?.unmount();
  };
}
