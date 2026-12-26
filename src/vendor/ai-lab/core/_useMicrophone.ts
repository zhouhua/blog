import type { SpeechSegment } from './_recording';
import { useEffect, useRef, useState } from 'react';
import captureUrl from './_capture.js?url&no-inline';
import { createSegmenter, recordingBlob, sampleRate } from './_recording';

interface Recording {
  phase: 'finishing' | 'recording' | 'requesting';
  live: boolean;
  seconds: number;
  levels: Float32Array;
  text: string;
}

interface Capture {
  release: () => void;
  stop: () => void;
}

export function useMicrophone() {
  const captureRef = useRef<Capture | null>(null);
  const [recording, setRecording] = useState<null | Recording>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    function cancel() {
      captureRef.current?.release();
      captureRef.current = null;
      setRecording(null);
    }
    window.addEventListener('pagehide', cancel);
    return () => {
      window.removeEventListener('pagehide', cancel);
      cancel();
    };
  }, []);

  async function start(
    complete: (blob: Blob, transcript?: string) => void,
    transcribe?: (samples: Float32Array) => Promise<string>,
  ) {
    if (captureRef.current)
      return;
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') {
      setError('当前环境无法录音，请使用 HTTPS 或 localhost 打开页面。');
      return;
    }
    let context: AudioContext | undefined;
    let stream: MediaStream | undefined;
    let node: AudioWorkletNode | undefined;
    const frames: Float32Array[] = [];
    const segments = createSegmenter();
    let pending = Promise.resolve();
    let text = '';
    let failed = false;
    let finishing = false;
    let length = 0;
    const job = { release, stop };
    const current = () => captureRef.current === job;
    function release() {
      stream?.getTracks().forEach(track => track.stop());
      node?.disconnect();
      if (context && context.state !== 'closed')
        void context.close();
    }
    function update(values: Partial<Recording>) {
      if (current())
        setRecording(previous => previous && { ...previous, ...values });
    }
    let latest = 0;
    function enqueue(segment: null | SpeechSegment) {
      if (!transcribe || !segment)
        return;
      const revision = ++latest;
      pending = pending.then(async () => {
        // Skip queued drafts on slower devices, but never lose a finished phrase.
        if (!current() || failed || (!segment.final && revision !== latest))
          return;
        const part = (await transcribe(segment.samples)).trim();
        const transcript = [text, part].filter(Boolean).join('\n');
        if (segment.final)
          text = transcript;
        update({ text: transcript });
      }).catch(() => {
        failed = true;
        if (current())
          setError('分段转写失败，停止后可用完整录音重试。');
      });
    }
    async function finish() {
      if (finishing || !current())
        return;
      finishing = true;
      release();
      update({ phase: 'finishing' });
      enqueue(segments.flush());
      await pending;
      if (!current())
        return;
      captureRef.current = null;
      setRecording(null);
      if (!length) {
        setError('没有录到声音，请检查麦克风。');
        return;
      }
      if (transcribe && !text && !failed)
        setError('未识别到语音，可试听录音后重试。');
      complete(recordingBlob(frames), failed || !text ? undefined : text);
    }
    function stop() {
      if (!node || context?.state !== 'running') {
        void finish();
        return;
      }
      update({ phase: 'finishing' });
      node.port.postMessage('flush');
    }
    captureRef.current = job;
    setRecording({ levels: new Float32Array(640), live: Boolean(transcribe), phase: 'requesting', seconds: 0, text: '' });
    try {
      // Capture does not need an output device. A suspended output can stall the recording clock.
      const options = { sampleRate, sinkId: { type: 'none' } };
      context = new AudioContext(options);
      await context.resume();
      if (!current())
        return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
      if (!current()) {
        release();
        return;
      }
      await context.audioWorklet.addModule(captureUrl);
      if (!current())
        return;
      const source = context.createMediaStreamSource(stream);
      node = new AudioWorkletNode(context, 'lab-capture', { numberOfOutputs: 0 });
      node.port.onmessage = ({ data }: MessageEvent<Float32Array | null>) => {
        if (!current() || finishing)
          return;
        if (!data) {
          void finish();
          return;
        }
        frames.push(data);
        length += data.length;
        const level = Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length);
        if (transcribe)
          enqueue(segments.push(data, level));
        const seconds = length / sampleRate;
        const peaks = new Float32Array(Math.ceil(data.length / 100));
        for (let i = 0; i < data.length; i++) {
          const bin = Math.floor(i / 100);
          peaks[bin] = Math.max(peaks[bin]!, Math.abs(data[i]!));
        }
        setRecording((previous) => {
          if (!previous)
            return null;
          const levels = previous.levels.slice();
          levels.copyWithin(0, peaks.length);
          levels.set(peaks, levels.length - peaks.length);
          return { ...previous, levels, seconds };
        });
      };
      node.onprocessorerror = () => void finish();
      stream.getAudioTracks()[0]?.addEventListener('ended', stop);
      source.connect(node);
      update({ phase: 'recording' });
    }
    catch (caught) {
      release();
      if (!current())
        return;
      captureRef.current = null;
      setRecording(null);
      setError(caught instanceof Error && caught.name === 'NotAllowedError'
        ? '麦克风权限被拒绝，请在浏览器中允许录音。'
        : '无法启动录音，请检查麦克风和浏览器权限。');
    }
  }

  function cancel() {
    captureRef.current?.release();
    captureRef.current = null;
    setRecording(null);
    setError('');
  }

  return { cancel, error, recording, start, stop: () => captureRef.current?.stop() };
}
