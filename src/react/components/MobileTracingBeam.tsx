import { lazy, Suspense } from 'react';
import { useMedia } from 'react-use';

const TracingBeam = lazy(() => import('./TracingBeam'));

export default function MobileTracingBeam() {
  const enabled = useMedia('(width < 40rem) and (prefers-reduced-motion: no-preference)', false);
  if (!enabled)
    return null;
  return (
    <Suspense fallback={null}>
      <TracingBeam />
    </Suspense>
  );
}
