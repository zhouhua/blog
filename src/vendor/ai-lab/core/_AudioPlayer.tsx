import { Attachment } from './ui/attachment';
import { Download, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { memo, useEffect, useId, useRef, useState } from 'react';
import styles from './_AudioPlayer.module.css';
import { useLabLanguage } from './_language';
import { audioTime, envelopePath, waveformLevels } from './_waveform';

const speeds = [0.75, 1, 1.25, 1.5, 2];
let playingAudio: HTMLAudioElement | null = null;

function AudioPlayer({ name, src }: { src: string; name?: string }) {
  const { tr } = useLabLanguage();
  const audioRef = useRef<HTMLAudioElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLSpanElement>(null);
  const seekRef = useRef<HTMLInputElement>(null);
  const waveId = useId();
  const [wave, setWave] = useState({ inner: '', length: 1, outer: '' });
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    const audio = audioRef.current!;
    const track = trackRef.current!;
    const controller = new AbortController();
    async function decode() {
      const { signal } = controller;
      const response = await fetch(src, { signal });
      const data = await response.arrayBuffer();
      signal.throwIfAborted();
      const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data);
      if (signal.aborted)
        return;
      const { lower, peak, rms, upper } = waveformLevels(buffer);
      setWave({
        inner: envelopePath(rms, rms, peak),
        length: upper.length,
        outer: envelopePath(upper, lower, peak),
      });
    }

    // Don't decode an entire conversation when opening its history.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting)
        return;
      observer.disconnect();
      audio.preload = 'metadata';
      // Some formats supported by <audio> can't be decoded by Web Audio.
      void decode().catch(() => {});
    });
    observer.observe(track);
    return () => {
      controller.abort();
      observer.disconnect();
      audio.pause();
      if (playingAudio === audio)
        playingAudio = null;
    };
  }, [src]);

  function syncPosition() {
    const audio = audioRef.current;
    if (!audio || !trackRef.current || !seekRef.current)
      return;
    const seconds = audio.currentTime;
    const progress = audio.duration > 0 ? seconds / audio.duration : 0;
    trackRef.current.style.setProperty('--played', `${progress * 100}%`);
    seekRef.current.value = String(seconds);
  }

  useEffect(() => {
    if (!playing)
      return;
    let frame: number;
    function tick() {
      syncPosition();
      frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const playLabel = tr(playing ? '暂停' : '播放');
  const silent = muted || !volume;
  const muteLabel = tr(silent ? '取消静音' : '静音');
  return (
    <Attachment className="block w-full min-w-0 rounded-2xl border-border">
      <div className={styles.player} role="group" aria-label={name || tr('音频播放器')}>
        <audio
          ref={audioRef}
          src={src}
          preload="none"
          onDurationChange={({ currentTarget }) => {
            if (Number.isFinite(currentTarget.duration))
              setDuration(currentTarget.duration);
          }}
          onPlay={({ currentTarget }) => {
            if (playingAudio !== currentTarget)
              playingAudio?.pause();
            playingAudio = currentTarget;
            setPlaying(true);
            setFailed(false);
          }}
          onTimeUpdate={event => setTime(Math.floor(event.currentTarget.currentTime))}
          onPause={() => {
            setPlaying(false);
            syncPosition();
          }}
          onEnded={syncPosition}
          onSeeked={syncPosition}
          onError={() => setFailed(true)}
        />
        <button
          type="button"
          className={styles.toggle}
          aria-label={playLabel}
          title={playLabel}
          onClick={() => {
            const audio = audioRef.current!;
            if (audio.paused)
              void audio.play().catch((error: Error) => error.name !== 'AbortError' && setFailed(true));
            else
              audio.pause();
          }}
        >
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} className="ml-0.5" fill="currentColor" />}
        </button>
        <div ref={trackRef} className={styles.track}>
          <svg aria-hidden="true" viewBox={`0 0 ${wave.length} 64`} preserveAspectRatio="none">
            <defs>
              <g id={waveId} fill="currentColor">
                <path d={wave.outer} opacity="0.52" />
                <path d={wave.inner} />
                <path d={`M0 32H${wave.length}`} stroke="currentColor" vectorEffect="non-scaling-stroke" />
              </g>
            </defs>
            <use href={`#${waveId}`} />
            <use href={`#${waveId}`} className={styles.played} />
          </svg>
          <span className={styles.needle} />
          <span ref={previewRef} aria-hidden="true" className={styles.preview} />
          <input
            ref={seekRef}
            type="range"
            min={0}
            max={duration}
            step="any"
            defaultValue={0}
            disabled={!duration}
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
              const preview = previewRef.current!;
              preview.style.left = `clamp(1.5rem, ${ratio * 100}%, 100% - 1.5rem)`;
              preview.textContent = audioTime(ratio * duration);
            }}
            aria-label={tr('播放进度')}
            aria-valuetext={`${audioTime(time)} / ${audioTime(duration)}`}
            onChange={(event) => {
              audioRef.current!.currentTime = event.target.valueAsNumber;
              syncPosition();
            }}
          />
        </div>
        <div className={styles.controls}>
          {failed
            ? <span role="alert">{tr('音频无法播放')}</span>
            : (
                <span className="font-mono text-xs tabular-nums">
                  <span className="font-semibold text-foreground">{audioTime(time)}</span>
                  {' / '}
                  {audioTime(duration)}
                </span>
              )}
          <button
            type="button"
            title={tr('播放速度')}
            aria-label={`${tr('播放速度')} ${speed}×`}
            onClick={() => {
              const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length]!;
              audioRef.current!.playbackRate = next;
              setSpeed(next);
            }}
          >
            {speed}
            ×
          </button>
          <button
            type="button"
            aria-label={muteLabel}
            title={muteLabel}
            onClick={() => {
              const audio = audioRef.current!;
              if (!volume) {
                audio.volume = 1;
                setVolume(1);
              }
              audio.muted = !silent;
              setMuted(!silent);
            }}
          >
            {silent ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            type="range"
            aria-label={tr('音量')}
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(event) => {
              const audio = audioRef.current!;
              audio.volume = event.target.valueAsNumber;
              audio.muted = false;
              setVolume(audio.volume);
              setMuted(false);
            }}
          />
          <a href={src} download={name || 'audio'} aria-label={tr('下载音频')} title={tr('下载音频')}>
            <Download size={16} />
          </a>
        </div>
      </div>
    </Attachment>
  );
}
export default memo(AudioPlayer);
