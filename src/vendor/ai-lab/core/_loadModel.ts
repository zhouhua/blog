import type { LoadedSession, RunControls, RunOutput } from './_runtime';
import type { TextRequest, TextResponse } from './_textWorker';
import { resolveCatalogLoad } from './_logic';
import { loadCatalogModel } from './_runtime';

interface PendingRun {
  controls: RunControls;
  resolve: (output: RunOutput) => void;
  reject: (error: Error) => void;
}

// Give each text model a separate ONNX/WASM heap while the previous one is still usable.
export function loadModel(options: Parameters<typeof loadCatalogModel>[0]): Promise<LoadedSession> {
  const { capability, localFiles, modelId, onProgress, signal } = options;
  if (signal?.aborted)
    return Promise.reject(signal.reason);
  if (capability !== 'text-generation' || typeof Worker === 'undefined')
    return loadCatalogModel(options);

  const model = resolveCatalogLoad(capability, modelId);
  const worker = new Worker(new URL('./_textWorker.ts', import.meta.url), { type: 'module' });
  const send = (message: TextRequest) => worker.postMessage(message);
  let pending: PendingRun | undefined;
  let closed = false;
  function close(error: Error) {
    closed = true;
    worker.terminate();
    pending?.reject(error);
    pending = undefined;
  }

  return new Promise((resolve, reject) => {
    let ready = false;
    function cancel() {
      fail(signal?.reason);
    }
    function fail(error: Error) {
      signal?.removeEventListener('abort', cancel);
      close(error);
      reject(error);
    }
    signal?.addEventListener('abort', cancel, { once: true });
    worker.onerror = event => fail(new Error(event.message || '加载失败，仍停留在当前能力。'));
    worker.onmessageerror = () => fail(new Error('加载失败，仍停留在当前能力。'));
    worker.onmessage = ({ data }: MessageEvent<TextResponse>) => {
      switch (data.type) {
        case 'error':
          if (!ready)
            fail(new Error(data.message));
          else
            pending?.reject(new Error(data.message));
          pending = undefined;
          break;
        case 'progress':
          onProgress?.(data.progress);
          break;
        case 'ready':
          signal?.removeEventListener('abort', cancel);
          ready = true;
          resolve({
            dispose: async () => close(new Error('上次运行中断')),
            interrupt: () => send({ type: 'interrupt' }),
            model,
            run(input, controls = {}) {
              return new Promise<RunOutput>((resolve, reject) => {
                if (closed || pending) {
                  reject(new Error('当前模型还没有接通推理'));
                  return;
                }
                send({ directAnswer: Boolean(controls.directAnswer), input, type: 'run' });
                pending = { controls, reject, resolve };
              });
            },
          });
          break;
        case 'result':
          pending?.resolve(data.output);
          pending = undefined;
          break;
        case 'text':
          pending?.controls.onText?.(data.text);
          break;
        case 'timing':
          pending?.controls.onTiming?.(data.timing);
          break;
      }
    };
    send({ localFiles, modelId: model.id, type: 'load' });
  });
}
