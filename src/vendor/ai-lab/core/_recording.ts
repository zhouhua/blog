export const sampleRate = 16000;

export function recordingBlob(frames: Float32Array[]) {
  const size = frames.reduce((n, frame) => n + frame.length * 2, 0);
  const data = new DataView(new ArrayBuffer(44 + size));
  const write = (index: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      data.setUint8(index + i, value.charCodeAt(i));
  };
  write(0, 'RIFF');
  data.setUint32(4, 36 + size, true);
  write(8, 'WAVEfmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, sampleRate, true);
  data.setUint32(28, sampleRate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  write(36, 'data');
  data.setUint32(40, size, true);
  let offset = 44;
  for (const frame of frames) {
    for (const sample of frame) {
      data.setInt16(offset, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
      offset += 2;
    }
  }
  return new Blob([data.buffer], { type: 'audio/wav' });
}

export interface SpeechSegment {
  samples: Float32Array;
  final: boolean;
}

// Update the current phrase every three seconds. A pause or the 12 s bound commits it.
export function createSegmenter() {
  let frames: Float32Array[] = [];
  let quiet = 0;
  let voiced = false;

  function read(final: boolean): null | SpeechSegment {
    let segment: null | SpeechSegment = null;
    if (voiced) {
      const length = frames.reduce((n, frame) => n + frame.length, 0);
      // Moonshine uses whole seconds for its token budget.
      const samples = new Float32Array(Math.max(sampleRate, length));
      let offset = 0;
      for (const frame of frames) {
        samples.set(frame, offset);
        offset += frame.length;
      }
      segment = { final, samples };
    }
    if (final) {
      frames = [];
      quiet = 0;
      voiced = false;
    }
    return segment;
  }

  function push(frame: Float32Array, level: number) {
    if (level >= 0.003) {
      voiced = true;
      quiet = 0;
    }
    else {
      quiet++;
    }
    frames.push(frame);
    if (frames.length >= 120 || (frames.length >= 15 && quiet >= 5))
      return read(true);
    return frames.length % 30 === 0 ? read(false) : null;
  }

  return { flush: () => read(true), push };
}
