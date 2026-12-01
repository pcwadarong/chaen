import { describe, expect, it } from 'vitest';

import { buildDraftContinueHref } from '@/entities/editor/model/build-draft-continue-href';

describe('editor drafts utils', () => {
  it('resume draft는 resume 편집 화면으로 연결한다', () => {
    expect(
      buildDraftContinueHref({
        contentId: null,
        contentType: 'resume',
        id: 'resume-draft-1',
        title: '이력서 초안',
        updatedAt: '2026-03-13T09:00:00.000Z',
      }),
    ).toBe('/admin/resume/edit?draftId=resume-draft-1');
  });
});
