import type { CapabilitySlug, ImageOpMode } from './_catalog';
import type { VectorMode } from './_modes';
import type { RunInput, RunOutput } from './_runtime';
import { STORAGE_PREFIX } from './_logic';

export interface Conversation {
  id: string;
  capability: CapabilitySlug;
  title: string;
  updated: number;
}

export interface Turn {
  id: string;
  chatId: string;
  created: number;
  model: string;
  mode?: ImageOpMode | undefined | VectorMode;
  input: RunInput;
  output?: RunOutput;
  error?: string;
}

const mediaFields = ['imageUrl', 'imageUrl2', 'audioUrl', 'videoUrl'] as const;
type MediaField = typeof mediaFields[number];
type StoredMedia<T> = Omit<T, MediaField> & Partial<Record<MediaField, Blob>>;
type StoredTurn = {
  input: StoredMedia<RunInput>;
  output?: StoredMedia<RunOutput>;
} & Omit<Turn, 'input' | 'output'>;

// Blob URLs expire on navigation. Keep the underlying data with its turn.
export async function snapshot<T extends RunInput | RunOutput>(value: T): Promise<StoredMedia<T>> {
  const result: Record<string, unknown> = { ...value };
  for (const key of mediaFields) {
    const url = result[key];
    if (typeof url !== 'string' || !url) {
      delete result[key];
      continue;
    }
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(response.statusText);
    result[key] = await response.blob();
  }
  return result as StoredMedia<T>;
}

function materialize<T extends RunInput | RunOutput>(data: StoredMedia<T>, urls: Set<string>): T {
  const result: Record<string, unknown> = { ...data };
  for (const key of mediaFields) {
    const blob = data[key];
    if (blob) {
      const url = URL.createObjectURL(blob);
      urls.add(url);
      result[key] = url;
    }
  }
  return result as T;
}

export function displayTurn(stored: StoredTurn, urls: Set<string>): Turn {
  const { input, output, ...turn } = stored;
  return {
    ...turn,
    input: materialize<RunInput>(input, urls),
    ...(output && { output: materialize<RunOutput>(output, urls) }),
  };
}

export async function snapshotTurn(turn: Turn): Promise<StoredTurn> {
  const { input, output, ...rest } = turn;
  return {
    ...rest,
    input: await snapshot(input),
    ...(output && { output: await snapshot(output) }),
  };
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(`${STORAGE_PREFIX}chats`, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('conversations', { keyPath: 'id' });
      db.createObjectStore('turns', { keyPath: 'id' }).createIndex('chatId', 'chatId');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  work: (chats: IDBObjectStore, turns: IDBObjectStore) => () => T,
) {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['conversations', 'turns'], mode);
      tx.onabort = () => reject(tx.error);
      try {
        const result = work(tx.objectStore('conversations'), tx.objectStore('turns'));
        tx.oncomplete = () => resolve(result());
      }
      catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }
  finally {
    db.close();
  }
}

export function listConversations() {
  return transaction('readonly', (chats) => {
    const request = chats.getAll();
    return () => (request.result as Conversation[]).sort((a, b) => b.updated - a.updated);
  });
}

export function readConversation(id: string) {
  return transaction('readonly', (chats, turns) => {
    const chat = chats.get(id);
    const rows = turns.index('chatId').getAll(id);
    return () => ({
      chat: chat.result as Conversation | undefined,
      turns: (rows.result as StoredTurn[]).sort((a, b) => a.created - b.created),
    });
  });
}

function done() {
  return undefined;
}

export function saveTurn(chat: Conversation, turn: StoredTurn) {
  return transaction('readwrite', (chats, turns) => {
    chats.put(chat);
    turns.put(turn);
    return done;
  });
}

export function saveConversation(chat: Conversation) {
  return transaction('readwrite', (chats) => {
    chats.put(chat);
    return done;
  });
}

export function deleteConversation(id: string) {
  return transaction('readwrite', (chats, turns) => {
    chats.delete(id);
    const request = turns.index('chatId').openKeyCursor(id);
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        turns.delete(cursor.primaryKey);
        cursor.continue();
      }
    };
    return done;
  });
}
