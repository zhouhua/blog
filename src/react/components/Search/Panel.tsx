import type { FC } from 'react';
import { cn } from '@lib/utils';
import { liteClient } from 'algoliasearch/lite';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useRef } from 'react';
import { Configure, InstantSearch } from 'react-instantsearch';
import { useClickAway } from 'react-use';
import Footer from './Footer';
import Header from './Header';
import styles from './index.module.css';
import Result from './Result';

const Panel: FC<{
  show: boolean;
  hide: () => void;
  appId: string;
  appKey: string;
}> = ({ appId, appKey, hide, show }) => {
  const searchClient = useMemo(() => liteClient(
    appId,
    appKey,
  ), [appId, appKey]);
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  useClickAway(ref, hide);
  useEffect(() => {
    const body = document.body;
    body.classList.toggle('no-scroll', show);
    return () => body.classList.remove('no-scroll');
  }, [show]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          animate={{ opacity: 1 }}
          className={cn(
            styles.mask,
            'fixed left-0 top-0 z-50 h-screen w-screen min-w-[360px]  bg-primary/10 backdrop-blur',
            'px-[10vw] py-[10vh] sm:px-[2vw] sm:py-[5vh] md:px-[5vw]',
          )}
          transition={{ duration: reduceMotion ? 0 : 0.12 }}
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
        >
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto flex min-h-0 w-full max-w-2xl flex-col rounded-lg bg-card"
            exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
            ref={ref}
          >
            <InstantSearch indexName="blog" searchClient={searchClient}>
              <Configure
                advancedSyntax
                synonyms
                attributesToRetrieve={['objectID', 'slug', 'title', 'layout']}
                attributesToSnippet={['text:50']}
                attributesToHighlight={['title']}
              />
              <Header hide={hide} />
              <Result hide={hide} />
              <Footer />
            </InstantSearch>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Panel;
