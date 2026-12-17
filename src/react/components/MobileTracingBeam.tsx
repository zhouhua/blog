import { lazy, Suspense, useEffect, useState } from 'react';
import { useMedia } from 'react-use';

const TracingBeam = lazy(() => import('./TracingBeam'));

export default function MobileTracingBeam() {
  const enabled = useMedia('(width < 40rem) and (prefers-reduced-motion: no-preference)', false);
  const [started, setStarted] = useState(() => window.scrollY > 0 || document.body.scrollTop > 0);
  useEffect(() => {
    if (!enabled || started)
      return;
    const start = () => setStarted(true);
    window.addEventListener('scroll', start, { capture: true, once: true, passive: true });
    return () => window.removeEventListener('scroll', start, true);
  }, [enabled, started]);

  if (!enabled || !started)
    return null;
  return (
    <Suspense fallback={null}>
      <TracingBeam />
    </Suspense>
  );
}
