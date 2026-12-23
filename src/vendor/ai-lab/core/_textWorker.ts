import type { ReplyTiming } from './_logic';
import type { LoadProgress, RunInput, RunOutput } from './_runtime';
import { loadCatalogModel } from './_runtime';

export type TextRequest
  = | { type: 'interrupt' }
    | { type: 'load'; modelId: string; localFiles?: Map<string, File> | undefined }
    | { type: 'run'; input: RunInput; directAnswer: boolean };

export type TextResponse
  = | { type: 'error'; message: string }
    | { type: 'progress'; progress: LoadProgress }
    | { type: 'ready' }
    | { type: 'result'; output: RunOutput }
    | { type: 'text'; text: string }
    | { type: 'timing'; timing: ReplyTiming };

function send(message: TextResponse) {
  globalThis.postMessage(message);
}

let session: Awaited<ReturnType<typeof loadCatalogModel>> | undefined;
globalThis.onmessage = async ({ data }: MessageEvent<TextRequest>) => {
  try {
    if (data.type === 'load') {
      session = await loadCatalogModel({
        capability: 'text-generation',
        localFiles: data.localFiles,
        modelId: data.modelId,
        onProgress: progress => send({ progress, type: 'progress' }),
      });
      send({ type: 'ready' });
    }
    else if (data.type === 'interrupt') {
      session?.interrupt?.();
    }
    else if (session) {
      const output = await session.run(data.input, {
        directAnswer: data.directAnswer,
        onText: text => send({ text, type: 'text' }),
        onTiming: timing => send({ timing, type: 'timing' }),
      });
      send({ output, type: 'result' });
    }
  }
  catch (error) {
    send({ message: error instanceof Error ? error.message : String(error), type: 'error' });
  }
};
