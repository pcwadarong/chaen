/* @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'use-intl';

import { enterGallery } from '@/features/gallery-ticket/api/enter-gallery';
import { TicketForm } from '@/features/gallery-ticket/ui/ticket-form';
import { koMessages } from '@/i18n/testing/ko-messages';
import { createActionFailure, createActionSuccess } from '@/shared/lib/action/action-result';
import { loadDocument } from '@/shared/lib/dom/load-document';

import '@testing-library/jest-dom/vitest';

vi.mock('@/features/gallery-ticket/api/enter-gallery', () => ({ enterGallery: vi.fn() }));
vi.mock('@/shared/lib/dom/load-document', () => ({ loadDocument: vi.fn() }));

/**
 * 코드를 넣고 입장을 누릅니다.
 */
const submit = (onEnter?: (path: string) => void, isReading = false) => {
  render(
    <IntlProvider locale="ko" messages={koMessages}>
      <TicketForm isReading={isReading} onEnter={onEnter} />
    </IntlProvider>,
  );
  fireEvent.change(screen.getByLabelText('입장 코드'), { target: { value: 'ABCDE-FGHJK' } });
  fireEvent.click(screen.getByRole('button', { name: '입장' }));
};

describe('TicketForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('맞는 코드를 넣으면, 열린 곳을 새 문서로 열고 다시 누를 수 없어야 한다', async () => {
    vi.mocked(enterGallery).mockResolvedValue(createActionSuccess('/ko/gallery'));
    submit();

    await waitFor(() => expect(loadDocument).toHaveBeenCalledWith('/ko/gallery'));
    expect(screen.getByRole('button', { name: '입장' })).toBeDisabled();
  });

  it('맞는 코드를 넣으면, 이동하기 전에 갈 주소를 알려야 한다', async () => {
    vi.mocked(enterGallery).mockResolvedValue(createActionSuccess('/ko/gallery/commercial'));
    const onEnter = vi.fn(() => expect(loadDocument).not.toHaveBeenCalled());
    submit(onEnter);

    await waitFor(() => expect(loadDocument).toHaveBeenCalledWith('/ko/gallery/commercial'));
    expect(onEnter).toHaveBeenCalledExactlyOnceWith('/ko/gallery/commercial');
  });

  it('글 화면에서 맞는 코드를 넣으면, 3D가 아니라 글 화면을 열어야 한다', async () => {
    vi.mocked(enterGallery).mockResolvedValue(createActionSuccess('/ko/gallery/commercial'));
    submit(undefined, true);

    await waitFor(() =>
      expect(loadDocument).toHaveBeenCalledWith('/ko/gallery/commercial?reading=1'),
    );
  });

  it('틀린 코드를 넣으면, 이유를 알리고 이동하지 않아야 한다', async () => {
    vi.mocked(enterGallery).mockResolvedValue(createActionFailure('코드를 다시 확인해주세요.'));
    submit();

    expect(await screen.findByText('코드를 다시 확인해주세요.')).toBeInTheDocument();
    expect(loadDocument).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: '입장' })).toBeEnabled());
  });
});
