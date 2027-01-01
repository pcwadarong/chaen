/* @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { enterGallery } from '@/features/gallery-ticket/api/enter-gallery';
import { GalleryCodeEntry } from '@/features/gallery-ticket/ui/gallery-code-entry';
import { koMessages } from '@/i18n/testing/ko-messages';
import { createActionFailure, createActionSuccess } from '@/shared/lib/action/action-result';
import { loadDocument } from '@/shared/lib/dom/load-document';

import '@testing-library/jest-dom/vitest';

vi.mock('@/features/gallery-ticket/api/enter-gallery', () => ({ enterGallery: vi.fn() }));
vi.mock('@/shared/lib/dom/load-document', () => ({ loadDocument: vi.fn() }));

/** 코드 창을 열고 코드를 넣습니다. */
const submit = () => {
  render(
    <IntlProvider locale="ko" messages={koMessages}>
      <GalleryCodeEntry />
    </IntlProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: '비공개 작품' }));
  fireEvent.change(screen.getByLabelText('받으신 코드를 넣어주세요'), {
    target: { value: 'ABCDE-FGHJK' },
  });
  fireEvent.click(screen.getByRole('button', { name: '확인' }));
};

describe('GalleryCodeEntry', () => {
  beforeEach(() => vi.clearAllMocks());

  it('맞는 코드를 넣으면, 3D가 아니라 글 화면을 열고 다시 누를 수 없어야 한다', async () => {
    vi.mocked(enterGallery).mockResolvedValue(createActionSuccess('/ko/gallery/commercial'));
    submit();

    await waitFor(() =>
      expect(loadDocument).toHaveBeenCalledWith('/ko/gallery/commercial?reading=1'),
    );
    expect(screen.getByRole('button', { name: '확인' })).toBeDisabled();
  });

  it('틀린 코드를 넣으면, 이유를 알리고 이동하지 않은 채 바로 고칠 수 있어야 한다', async () => {
    vi.mocked(enterGallery).mockResolvedValue(createActionFailure('코드를 다시 확인해주세요.'));
    submit();

    expect(await screen.findByText('코드를 다시 확인해주세요.')).toBeInTheDocument();
    expect(loadDocument).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText('받으신 코드를 넣어주세요')).toHaveFocus());
  });
});
