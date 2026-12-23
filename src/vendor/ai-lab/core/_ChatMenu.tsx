import type { CapabilitySlug } from './_catalog';
import type { Conversation } from './_chats';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { History, MessageSquarePlus, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { CAPABILITIES, capabilityHref } from './_catalog';
import { deleteConversation, listConversations } from './_chats';
import DeletePopover from './_DeletePopover';
import { useLabLanguage } from './_language';
import { isUnmodifiedLeftClick } from './_logic';

export default function ChatMenu({ activeId, disabled, onNew, onOpenChat }: {
  activeId: string | undefined;
  disabled: boolean;
  onNew: () => void;
  onOpenChat: (capability: CapabilitySlug, chatId: string) => void;
}) {
  const { en, tr } = useLabLanguage();
  const reducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Conversation[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const tool = (chat: Conversation) => tr(CAPABILITIES.find(item => item.slug === chat.capability)?.label);
  const filtered = rows.filter(chat => [chat.title, tool(chat)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const date = new Intl.DateTimeFormat(en ? 'en' : 'zh', { dateStyle: 'medium', timeStyle: 'short' });

  async function open() {
    setSearch('');
    setError('');
    setLoading(true);
    dialogRef.current?.showModal();
    try {
      setRows(await listConversations());
    }
    catch {
      setError('无法读取本地会话。');
    }
    finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    try {
      await deleteConversation(id);
      setRows(items => items.filter(item => item.id !== id));
      if (activeId === id)
        onNew();
    }
    catch {
      setError('无法删除会话。');
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={tr('新建会话')}
        title={tr('新建会话')}
        disabled={disabled}
        className="flex min-h-11 min-w-10 items-center justify-center gap-2 rounded-lg text-sm hover:bg-primary/10 md:px-3"
        onClick={onNew}
      >
        <MessageSquarePlus size={18} />
        <span className="hidden lg:inline">{tr('新建会话')}</span>
      </button>
      <button
        type="button"
        aria-label={tr('历史记录')}
        title={tr('历史记录')}
        disabled={disabled}
        className="grid size-10 place-items-center rounded-full hover:bg-primary/10"
        onClick={() => void open()}
      >
        <History size={19} />
      </button>
      <dialog
        aria-label={tr('历史记录')}
        ref={dialogRef}
        className="fixed inset-0 m-auto max-h-[80dvh] w-[min(32rem,92vw)] rounded-2xl border border-border bg-card text-foreground shadow-xl backdrop:bg-black/35"
      >
        <form method="dialog" className="flex items-center justify-between px-5 py-3">
          <h2 className="font-semibold">{tr('历史记录')}</h2>
          <button type="submit" className="grid size-10 place-items-center" aria-label={tr('关闭')}><X size={18} /></button>
        </form>
        <label className="mx-5 flex items-center gap-2 rounded-xl border border-border px-3 focus-within:border-primary">
          <Search size={16} />
          <input
            type="search"
            className="h-11 min-w-0 flex-1 bg-transparent outline-none"
            aria-label={tr('搜索会话')}
            placeholder={tr('搜索会话')}
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </label>
        <div className="mt-3 max-h-[45dvh] overflow-y-auto px-3">
          {error && <p role="alert" className="p-4">{tr(error)}</p>}
          {loading && <p className="p-4">{tr('正在读取会话…')}</p>}
          {!loading && !error && !filtered.length && (
            <p className="p-8 text-center text-sm">{tr(search ? '没有匹配的会话' : '暂无会话')}</p>
          )}
          <AnimatePresence key={search} initial={false}>
            {!loading && filtered.map(chat => (
              <motion.div
                key={chat.id}
                exit={{ height: 0, opacity: 0, pointerEvents: 'none' }}
                transition={{ duration: reducedMotion ? 0 : 0.19, ease: 'easeOut' }}
                className="overflow-hidden"
              >
                <div className="flex items-center rounded-xl hover:bg-primary/5 has-[[aria-current]]:bg-primary/10">
                  <a
                    aria-current={chat.id === activeId ? 'page' : undefined}
                    className="min-w-0 flex-1 p-3 text-sm"
                    href={capabilityHref(chat.capability, chat.id)}
                    onClick={(event) => {
                      if (!isUnmodifiedLeftClick(event))
                        return;
                      event.preventDefault();
                      dialogRef.current?.close();
                      onOpenChat(chat.capability, chat.id);
                    }}
                  >
                    <span className="block truncate font-medium">{chat.title || tool(chat)}</span>
                    <span className="text-xs text-muted-foreground">
                      {tool(chat)}
                      {' '}
                      ·
                      {' '}
                      {date.format(chat.updated)}
                    </span>
                  </a>
                  <DeletePopover
                    label={tr('删除会话')}
                    name={chat.title || tool(chat)}
                    description={tr('删除这段会话及其附件？此操作无法撤销。')}
                    onDelete={() => void remove(chat.id)}
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <p className="p-4 text-center text-xs text-muted-foreground">{tr('仅保存在当前浏览器')}</p>
      </dialog>
    </>
  );
}
