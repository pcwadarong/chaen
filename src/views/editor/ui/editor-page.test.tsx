import { isValidElement } from 'react';

import { EditorPage } from '@/views/editor/ui/editor-page';
import { createEmptyTranslations } from '@/widgets/editor/ui/core/editor-core.utils';

describe('EditorPage', () => {
  it('client wrapper에 editor 초기 props를 전달한다', () => {
    const element = EditorPage({
      availableTags: [{ id: 'tag-1', label: '리액트', slug: 'react' }],
      contentType: 'article',
      backHref: '/admin/content',
      hideAppFrameFooter: true,
      initialTranslations: createEmptyTranslations(),
    });

    expect(isValidElement(element)).toBe(true);
    expect(element.props.children.props.availableTags).toEqual([
      { id: 'tag-1', label: '리액트', slug: 'react' },
    ]);
    expect(element.props.children.props.contentType).toBe('article');
    expect(element.props.children.props.backHref).toBe('/admin/content');
    expect(element.props.children.props.hideAppFrameFooter).toBe(true);
  });
});
