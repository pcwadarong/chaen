import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { VillageGuestbookDialog } from '@/widgets/village/ui/village-guestbook-dialog';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

describe('마을 방명록', () => {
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
