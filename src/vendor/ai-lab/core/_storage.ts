import type { CapabilitySlug } from './_catalog';
import type { LastUsedRecord } from './_logic';
import { lastUsedKey, parseLastUsed, STORAGE_PREFIX } from './_logic';

const DB_NAME = `${STORAGE_PREFIX}handles`;
const STORE_NAME = 'directories';

export function readLastUsed(capability: CapabilitySlug): LastUsedRecord | null {
  if (typeof localStorage === 'undefined')
    return null;
  return parseLastUsed(localStorage.getItem(lastUsedKey(capability)));
}

export function writeLastUsed(capability: CapabilitySlug, record: LastUsedRecord): void {
  localStorage.setItem(lastUsedKey(capability), JSON.stringify(record));
}

export function clearLastUsed(capability: CapabilitySlug): void {
  localStorage.removeItem(lastUsedKey(capability));
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME))
        db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开目录授权存储'));
  });
}

export async function saveDirectoryHandle(
  capability: CapabilitySlug,
  handle: FileSystemDirectoryHandle,
): Promise<void> {
  const db = await openHandleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(handle, capability);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('无法记住本地目录'));
  });
  db.close();
}

export async function readDirectoryHandle(
  capability: CapabilitySlug,
): Promise<FileSystemDirectoryHandle | null> {
  if (typeof indexedDB === 'undefined')
    return null;
  const db = await openHandleDb();
  const handle = await new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(capability);
    request.onsuccess = () => resolve((request.result as FileSystemDirectoryHandle | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error('无法读取本地目录授权'));
  });
  db.close();
  return handle;
}

export async function ensureDirectoryPermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  const mode = { mode: 'read' as const };
  const current = await handle.queryPermission(mode);
  if (current === 'granted')
    return true;
  const next = await handle.requestPermission(mode);
  return next === 'granted';
}

export async function collectDirectoryFiles(
  handle: FileSystemDirectoryHandle,
  prefix = '',
): Promise<Map<string, File>> {
  const files = new Map<string, File>();
  for await (const [name, entry] of handle.entries()) {
    const path = prefix ? `${prefix}/${name}` : name;
    if (entry.kind === 'file') {
      files.set(path, await (entry as FileSystemFileHandle).getFile());
    }
    else {
      await collectDirectoryFiles(entry as FileSystemDirectoryHandle, path)
        .then(nested => nested.forEach((file, key) => files.set(key, file)));
    }
  }
  return files;
}

export function filesFromWebkitList(list: FileList): Map<string, File> {
  const files = new Map<string, File>();
  for (const file of Array.from(list)) {
    const relative = file.webkitRelativePath || file.name;
    const parts = relative.split('/');
    const path = parts.length > 1 ? parts.slice(1).join('/') : relative;
    files.set(path, file);
  }
  return files;
}
