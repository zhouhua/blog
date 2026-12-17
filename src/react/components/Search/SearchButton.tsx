import type { FC } from 'react';
import { cn } from '@lib/utils';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Kbd from '../Keyboard';

export const SearchButton: FC<{ appId: string; appKey: string }> = ({ appId, appKey }) => {
  const [SearchPanel, setSearchPanel] = useState<typeof import('./Panel').default>();
  const [showSearchPanel, setShowSearchPanel] = useState(false);
  const [failed, setFailed] = useState(false);
  const isMac = navigator.userAgent.includes('Macintosh');

  function open() {
    setFailed(false);
    setShowSearchPanel(true);
  }

  useEffect(() => {
    if (!showSearchPanel || SearchPanel)
      return;
    let cancelled = false;
    import('./Panel').then(({ default: Panel }) => {
      if (!cancelled)
        setSearchPanel(() => Panel);
    }).catch(() => {
      if (!cancelled) {
        setFailed(true);
        setShowSearchPanel(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showSearchPanel, SearchPanel]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        open();
      }
      if (event.key === 'Escape')
        setShowSearchPanel(false);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  function hide() {
    setShowSearchPanel(false);
  }

  return (
    <>
      <button
        aria-label="搜索"
        type="button"
        className={cn(
          'colorModeTransition',
          'flex size-11 sm:size-10 cursor-pointer items-center justify-center rounded-full border-0 p-2 text-2xl opacity-70 sm:opacity-50',
          'md:w-40 md:justify-between md:border md:border-solid md:border-gray md:px-3 md:text-sm md:text-gray md:opacity-100',
        )}
        onClick={open}
      >
        <span className="flex items-center gap-1 md:h-6">
          <Search className="inline-block" />
          <span className="hidden md:inline"> 搜索</span>
        </span>
        <span className="hidden md:flex">
          <Kbd>{isMac ? '⌘' : 'ctrl'}</Kbd>
          <Kbd>k</Kbd>
        </span>
      </button>
      {showSearchPanel && !SearchPanel && (
        <button
          className="fixed inset-x-0 top-24 mx-auto w-fit rounded-lg bg-card px-5 py-3 shadow motion-safe:animate-pulse"
          type="button"
          onClick={hide}
        >
          搜索加载中，点击取消
        </button>
      )}
      {failed && <button className="absolute top-full right-4 bg-card p-3" type="button" onClick={open}>加载失败，重试</button>}
      {SearchPanel && createPortal(
        <SearchPanel
          appId={appId}
          appKey={appKey}
          hide={hide}
          show={showSearchPanel}
        />,
        document.body,
      )}
    </>
  );
};
export default SearchButton;
