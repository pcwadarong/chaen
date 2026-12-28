import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { Modal } from '@/shared/ui/modal/modal';
import { VillageGuestbookDialog } from '@/widgets/village/ui/village-guestbook-dialog';

vi.mock('@/i18n/navigation', () => ({ Link: 'a' }));
vi.mock('next-intl', () => ({
  useLocale: () => 'ja',
  useTranslations: () => (key: string) => key,
}));

describe('마을 방명록', () => {
  it('편집 창과 방명록을 함께 제거하면 첫 창이 열리기 전의 스크롤을 복원해야 한다', () => {
    const original = document.body.style.overflow;
    try {
      document.body.style.overflow = 'auto';
      const { unmount } = render(
        <VillageGuestbookDialog onClose={vi.fn()}>
          <Modal isOpen closeAriaLabel="닫기" onClose={vi.fn()}>
            편집
          </Modal>
        </VillageGuestbookDialog>,
      );
      expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(2);
      expect(document.body.style.overflow).toBe('hidden');
      unmount();
      expect(document.body.style.overflow).toBe('auto');
    } finally {
      document.body.style.overflow = original;
    }
  });

  it('포털로 열린 제목과 닫기 버튼은 페이지의 언어를 따라야 한다', () => {
    render(<VillageGuestbookDialog onClose={vi.fn()}>본문</VillageGuestbookDialog>);
    for (const role of ['heading', 'button']) {
      expect(screen.getByRole(role).closest('[lang]')?.getAttribute('lang')).toBe('ja');
    }
  });

  it('열린 동안 닫기 버튼에 초점을 두고 Escape로 닫으면 게시판으로 돌아가야 한다', async () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const close = vi.fn();
    const { unmount } = render(
      <VillageGuestbookDialog onClose={close}>안녕하세요</VillageGuestbookDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'villageTitle' }).textContent).toContain(
      '안녕하세요',
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'close' })),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
