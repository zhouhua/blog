/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

type ColorMode = 'dark' | 'light';

type GtagEvent = 'open_search_box' | 'search_hit' | 'search_query';

declare interface Window {
  gtag: (type: 'event', name: GtagEvent, data?: unknown) => void;
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}

interface Navigator {
  gpu?: {
    requestAdapter: () => Promise<unknown>;
  };
}

interface FileSystemDirectoryHandle {
  entries: () => AsyncIterableIterator<[string, FileSystemHandle]>;
  queryPermission: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

interface FileSystemFileHandle {
  getFile: () => Promise<File>;
}
