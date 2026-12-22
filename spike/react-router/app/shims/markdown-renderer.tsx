import { useContext } from 'react';

import { ArticleBody } from '../article-body';
import { BodyHtmlContext } from '../body-html';

/** 화면에서는 마크다운을 변환하지 않고 loader가 보낸 HTML을 보여 줍니다. */
export const MarkdownRenderer = () => {
  const body = useContext(BodyHtmlContext);
  if (!body) throw new Error('loader가 만든 본문을 BodyHtmlContext로 넘겨야 합니다.');

  return <ArticleBody html={body.html} key={body.id} />;
};
