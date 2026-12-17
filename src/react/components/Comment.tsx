import type { FC } from 'react';
import useColorMode from '@react/hooks/useColorMode';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const Giscus = lazy(() => import('@giscus/react'));

const Comment: FC = () => {
  const [colorMode] = useColorMode();
  const containerRef = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (nearby || !containerRef.current)
      return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting)
        setNearby(true);
    }, { rootMargin: '600px' });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [nearby]);

  return (
    <div
      ref={containerRef}
      className="relative z-10 mb-32 mt-10 border-t border-solid border-bgAlt pt-10"
    >
      <div className="mx-auto max-w-[680px]">
        {nearby && (
          <Suspense fallback={null}>
            <Giscus
              key={colorMode}
              category="Announcements"
              categoryId="DIC_kwDOB2WHq84CZHl_"
              emitMetadata="0"
              inputPosition="top"
              lang="zh-CN"
              loading="lazy"
              mapping="title"
              reactionsEnabled="1"
              repo="zhouhua/blog-comment"
              repoId="MDEwOlJlcG9zaXRvcnkxMjQwOTQzNzk="
              strict="0"
              theme={`${colorMode}_protanopia`}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};
export default Comment;
