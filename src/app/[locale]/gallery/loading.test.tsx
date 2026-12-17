import { render, screen } from '@testing-library/react';
import React from 'react';

import GalleryLoading from '@/app/[locale]/gallery/loading';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => `Common.${key}`,
}));

describe('GalleryLoading', () => {
  it('갤러리로 이동하는 중 로딩 상태를 알려야 한다', () => {
    render(<GalleryLoading />);

    expect(screen.getByRole('status')).toBeTruthy();
  });
});
