import Giscus from '@giscus/react';
import useColorMode from '@react/hooks/useColorMode';

export default function Comment() {
  const [colorMode] = useColorMode();
  return (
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
  );
}
