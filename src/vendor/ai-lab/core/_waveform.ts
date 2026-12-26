// Keep a high-resolution envelope rather than retaining decoded PCM for every turn.
export function waveformLevels(buffer: AudioBuffer, resolution = 2048) {
  const count = Math.min(resolution, buffer.length);
  const upper = new Float32Array(count);
  const lower = new Float32Array(count);
  const rms = new Float32Array(count);
  let peak = 0.001;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    let start = 0;
    for (let bin = 0; bin < count; bin++) {
      const end = Math.floor((bin + 1) * samples.length / count);
      let high = 0;
      let low = 0;
      let power = 0;
      for (let i = start; i < end; i++) {
        const sample = samples[i]!;
        high = Math.max(high, sample);
        low = Math.max(low, -sample);
        power += sample * sample;
      }
      upper[bin] = Math.max(upper[bin]!, high);
      lower[bin] = Math.max(lower[bin]!, low);
      rms[bin] = Math.max(rms[bin]!, Math.sqrt(power / (end - start)));
      peak = Math.max(peak, high, low);
      start = end;
    }
  }
  return { lower, peak, rms, upper };
}

// Trace the top edge forwards and the bottom edge backwards, sharing the same gain.
export function envelopePath(upper: Float32Array, lower: Float32Array, peak: number) {
  if (!upper.length)
    return '';
  const parts = ['M0 32'];
  const height = (level: number) => 30 * (level / peak) ** 0.7;
  for (let i = 0; i < upper.length; i++)
    parts.push(`L${i + 0.5} ${(32 - height(upper[i]!)).toFixed(2)}`);
  parts.push(`L${upper.length} 32`);
  for (let i = lower.length - 1; i >= 0; i--)
    parts.push(`L${i + 0.5} ${(32 + height(lower[i]!)).toFixed(2)}`);
  return `${parts.join('')}Z`;
}

export function audioTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
