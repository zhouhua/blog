import type { ChangeEvent, FC, FormEvent } from 'react';
import clsx from 'clsx';
import { throttle } from 'es-toolkit/function';
import { Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useInstantSearch, useSearchBox } from 'react-instantsearch';

function beforeQuery(query: string, search: (value: string) => void) {
  search(query);
}

const throttledSearch = throttle(beforeQuery, 600);

const Header: FC<{ hide: () => void }> = ({ hide }) => {
  const { query, refine } = useSearchBox({
    queryHook: throttledSearch,
  });
  const { status } = useInstantSearch();
  const [inputValue, setInputValue] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);

  function setQuery(newQuery: string) {
    setInputValue(newQuery);
    refine(newQuery);
  }
  function onChange(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.currentTarget.value);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (inputRef.current) {
      refine(inputValue);
      inputRef.current.blur();
    }
  }

  return (
    <header
      className={clsx(
        'border-b border-solid border-gray',
        'relative flex flex-none items-center',
      )}
    >
      <div className="p-4 flex items-center justify-center">
        {status !== 'stalled'
          ? <Search className="size-4" />
          : <span className="loading loading-ring loading-xs" />}
      </div>
      <form noValidate action="" className="flex min-w-0 grow-2" onSubmit={onSubmit}>
        <input
          ref={inputRef}
          autoFocus
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="h-14 min-w-0 w-full appearance-none bg-card px-2 text-base"
          enterKeyHint="search"
          aria-label="搜索文章"
          maxLength={512}
          placeholder="搜索文章"
          spellCheck={false}
          type="text"
          value={inputValue}
          onChange={onChange}
        />
      </form>
      <button
        aria-label="关闭搜索"
        className="p-4 text-center opacity-60 hover:opacity-100"
        type="button"
        onClick={hide}
      >
        <X className="size-4" />
      </button>
    </header>
  );
};

export default Header;
