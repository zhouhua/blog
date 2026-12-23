import type { CapabilitySlug } from './_catalog';
import type { Conversation, Turn } from './_chats';
import type { RunOutput } from './_runtime';
import { useEffect, useRef, useState } from 'react';
import { CAPABILITIES } from './_catalog';
import { displayTurn, readConversation, saveConversation, saveTurn, snapshot, snapshotTurn } from './_chats';
import { draftChatTitle } from './_logic';

function changeChatUrl(id?: string) {
  const url = new URL(window.location.href);
  if (id)
    url.searchParams.set('chat', id);
  else
    url.searchParams.delete('chat');
  history.replaceState(history.state, '', url);
}

const saveWarning = '会话未完整保存，请检查浏览器存储空间和权限。';

export function useChats(capability: CapabilitySlug) {
  const [chat, setChat] = useState<Conversation>();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [warning, setWarning] = useState('');
  const [initialId] = useState(() => new URLSearchParams(window.location.search).get('chat'));
  const [opening, setOpening] = useState(Boolean(initialId));
  const urlsRef = useRef(new Set<string>());
  const chatRef = useRef<Conversation | undefined>(undefined);
  chatRef.current = chat;
  const capabilityLabel = CAPABILITIES.find(item => item.slug === capability)?.label ?? capability;

  useEffect(() => {
    const owned = urlsRef.current;
    let cancelled = false;
    if (initialId) {
      void readConversation(initialId).then(({ chat, turns }) => {
        if (cancelled)
          return;
        if (!chat || chat.capability !== capability) {
          // A stale deep link should open a fresh draft, not follow future model loads.
          if (new URLSearchParams(window.location.search).get('chat') === initialId) {
            changeChatUrl();
            setWarning('');
          }
          return;
        }
        setChat(chat);
        setTurns(turns.map(turn => displayTurn(turn, owned)));
      }).catch(() => {
        if (!cancelled)
          setWarning('无法读取本地会话。');
      }).finally(() => {
        if (!cancelled)
          setOpening(false);
      });
    }
    return () => {
      cancelled = true;
      chatRef.current = undefined;
      owned.forEach(url => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, [capability, initialId]);

  function reset() {
    changeChatUrl();
    chatRef.current = undefined;
    urlsRef.current.forEach(url => URL.revokeObjectURL(url));
    urlsRef.current.clear();
    setTurns([]);
    setChat(undefined);
    setWarning('');
  }

  async function retitle(id: string, title: string) {
    const current = chatRef.current;
    if (!current || current.id !== id || !title || current.title === title)
      return current?.title ?? title;
    const next = { ...current, title, updated: Date.now() };
    setChat(next);
    try {
      await saveConversation(next);
    }
    catch {
      setWarning(saveWarning);
    }
    return next.title;
  }

  async function begin(
    data: Pick<Turn, 'input' | 'mode' | 'model'>,
    labels?: { modeLabel?: string | undefined },
  ) {
    const created = Date.now();
    const next: Conversation = {
      capability,
      id: chat?.id ?? crypto.randomUUID(),
      title: chat?.title || draftChatTitle({
        capabilityLabel,
        lyrics: data.input.lyrics,
        modeLabel: labels?.modeLabel,
        prompt: data.input.prompt,
        prompt2: data.input.prompt2,
        query: data.input.query,
      }),
      updated: created,
    };
    const turn: Turn = { ...data, chatId: next.id, created, id: crypto.randomUUID() };
    chatRef.current = next;
    setChat(next);
    setTurns(previous => [...previous, turn]);
    const persist = async (saved: Awaited<ReturnType<typeof snapshotTurn>>) => {
      await saveTurn(next, saved);
      // Only publish a restorable URL after the transaction commits.
      if (chatRef.current?.id === next.id && new URLSearchParams(window.location.search).get('chat') !== next.id)
        changeChatUrl(next.id);
    };
    let stored: Awaited<ReturnType<typeof snapshotTurn>> | undefined;
    try {
      stored = await snapshotTurn(turn);
      await persist(stored);
    }
    catch {
      setWarning(saveWarning);
    }
    const finish = async (result: { error: string } | { output: RunOutput }) => {
      let completed: Turn = { ...turn, ...result };
      try {
        const saved = stored
          ? { ...stored, ...('output' in result ? { output: await snapshot(result.output) } : result) }
          : await snapshotTurn(completed);
        completed = displayTurn(saved, urlsRef.current);
        if ('output' in result) {
          for (const url of [result.output.imageUrl, result.output.audioUrl, result.output.videoUrl]) {
            if (url?.startsWith('blob:'))
              URL.revokeObjectURL(url);
          }
        }
        await persist(saved);
      }
      catch {
        setWarning(saveWarning);
      }
      setTurns(previous => previous.map(item => (item.id === completed.id ? completed : item)));
    };
    return { finish, id: next.id, isNew: !chat, title: next.title };
  }

  return { begin, chat, opening, reset, retitle, turns, warning };
}
