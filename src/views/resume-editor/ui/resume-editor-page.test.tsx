import { isValidElement } from 'react';

import { createDefaultResumeEditorContentMap } from '@/entities/resume/model/resume-editor.utils';
import { ResumeEditorPage } from '@/views/resume-editor/ui/resume-editor-page';

describe('ResumeEditorPage', () => {
  it('client wrapper에 resume editor 초기 props를 전달한다', () => {
    const initialContents = createDefaultResumeEditorContentMap();
    const element = ResumeEditorPage({
      backHref: '/admin/content',
      hideAppFrameFooter: true,
      initialContents,
      onDraftSave: vi.fn().mockResolvedValue(undefined),
    });

    expect(isValidElement(element)).toBe(true);
    expect(element.props.children.props.backHref).toBe('/admin/content');
    expect(element.props.children.props.hideAppFrameFooter).toBe(true);
    expect(element.props.children.props.initialContents).toEqual(initialContents);
  });
});
