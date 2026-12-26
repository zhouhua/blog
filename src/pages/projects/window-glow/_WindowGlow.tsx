'use client';

import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@lib/utils';
import { useEffect, useRef } from 'react';

const palettes = {
  aurora: '#85ffcb,#197cff,#95faff,#846aff,#85ffcb',
  spectrum: '#74faff,#467aff,#bc62ff,#ff69bc,#ffac60,#fff2a8,#5cfaca,#74faff',
  sunset: '#ffdb90,#ff6651,#fa5ec4,#944aff,#ffdb90',
};

export interface WindowGlowProps extends ComponentPropsWithoutRef<'div'> {
  enabled?: boolean;
  palette?: keyof typeof palettes;
  width?: number;
  glow?: number;
  speed?: number;
  contentClassName?: string;
}

const angle = '--window-glow-angle';

function useOrbit(speed: number) {
  const frameRef = useRef<HTMLDivElement>(null);
  const initialSpeedRef = useRef(speed);
  const orbitRef = useRef<Animation | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame?.animate || !window.CSS?.registerProperty)
      return;

    // 同一文档的所有实例共享角度定义，各自维护动画进度。
    try {
      CSS.registerProperty({ inherits: true, initialValue: '0deg', name: angle, syntax: '<angle>' });
    }
    catch (error) {
      if (!(error instanceof DOMException && error.name === 'InvalidModificationError'))
        throw error;
    }

    const orbit = frame.animate(
      [{ [angle]: '0deg' }, { [angle]: '360deg' }],
      { duration: 6000, iterations: Infinity },
    );
    orbit.playbackRate = initialSpeedRef.current;
    orbitRef.current = orbit;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function syncMotion() {
      if (motion.matches)
        orbit.pause();
      else
        orbit.play();
    }
    syncMotion();
    motion.addEventListener('change', syncMotion);
    return () => {
      motion.removeEventListener('change', syncMotion);
      orbit.cancel();
      orbitRef.current = null;
    };
  }, []);

  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit)
      return;
    const from = orbit.playbackRate;
    if (from === speed)
      return;
    const start = performance.now();
    let id: number;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 280);
      orbit.updatePlaybackRate(speed + (from - speed) * (1 - t) ** 3);
      if (t < 1)
        id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [speed]);

  return frameRef;
}

export function WindowGlow({
  children,
  className,
  contentClassName,
  enabled = true,
  glow = 70,
  palette = 'spectrum',
  speed = 1,
  width = 3,
  ...props
}: WindowGlowProps) {
  const visible = enabled && (width > 0 || glow > 0);
  const frameRef = useOrbit(visible ? speed : 0);
  return (
    <div
      {...props}
      ref={frameRef}
      data-slot="window-glow"
      className={cn('relative isolate rounded-xl', className)}
    >
      {Object.entries(palettes).map(([name, colors]) => (
        <div
          key={name}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[inherit] transition-[inset,opacity] duration-300"
          style={{
            background: `conic-gradient(from var(${angle}, 0deg), ${colors})`,
            inset: -width,
            opacity: visible && name === palette ? 1 : 0,
          }}
        >
          <div
            className="absolute inset-0 rounded-[inherit] blur-[22px] transition-opacity duration-300"
            style={{ background: 'inherit', opacity: glow / 100 }}
          />
        </div>
      ))}
      <div
        data-slot="window-glow-content"
        className={cn('relative flow-root rounded-[inherit] bg-card text-card-foreground', contentClassName)}
      >
        {children}
      </div>
    </div>
  );
}
