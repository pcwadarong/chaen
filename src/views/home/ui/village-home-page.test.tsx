import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { VillageHomePage } from '@/views/home/ui/village-home-page';

const query = vi.hoisted(() => ({ value: '' }));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query.value) }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ prefetch: _prefetch, ...props }: React.ComponentProps<'a'> & { prefetch?: boolean }) => (
    <a {...props} />
  ),
}));
vi.mock('@/shared/providers', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('@/widgets/village/ui/village-world', () => ({
  VillageWorld: ({ coverFrom }: { coverFrom?: number }) => (
    <p>{coverFrom === undefined ? '3D 마을' : '그림에서 이어진 3D 마을'}</p>
  ),
}));

describe('VillageHomePage', () => {
  it('주소에 아무것도 없다면, 3D 마을을 바로 보여줘야 한다', () => {
    query.value = '';
    render(<VillageHomePage />);

    expect(screen.queryByText('3D 마을')).not.toBeNull();
  });

  it('글 화면에서 그림을 누르면, 그 그림에서 이어지는 3D 마을을 보여줘야 한다', () => {
    query.value = 'reading=1';
    const { rerender } = render(<VillageHomePage />);
    expect(screen.queryByText('3D 마을')).toBeNull();
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeTruthy();

    const enter = screen.getByRole('link', { name: 'enter' });
    expect(enter.getAttribute('href')).toBe('/');
    enter.addEventListener('click', event => event.preventDefault());
    fireEvent.click(enter);
    query.value = '';
    rerender(<VillageHomePage />);

    expect(screen.queryByText('그림에서 이어진 3D 마을')).not.toBeNull();
  });
});
