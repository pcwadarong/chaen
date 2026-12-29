import { render, screen } from '@testing-library/react';
import React from 'react';

import { VillageHomePage } from '@/views/home/ui/village-home-page';

const query = vi.hoisted(() => ({ value: '' }));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query.value) }));
vi.mock('@/shared/providers', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('@/widgets/village/ui/village-world', () => ({ VillageWorld: () => <p>3D 마을</p> }));
vi.mock('@/widgets/village/ui/village-directory', () => ({
  VillageDirectory: ({ canToggle }: { canToggle?: boolean }) => (
    <p>{canToggle ? '3D로 돌아갈 수 있는 목록' : '목록'}</p>
  ),
}));

describe('VillageHomePage', () => {
  it.each([
    ['글로 보기를 골랐다면, 3D를 받지 않고 목록을', 'reading=1', '3D로 돌아갈 수 있는 목록'],
    ['주소에 아무것도 없다면, 3D 마을을', '', '3D 마을'],
  ])('%s 보여줘야 한다', (_, value, text) => {
    query.value = value;
    render(<VillageHomePage />);

    expect(screen.getByRole('main').textContent).toBe(`chaen${text}`);
  });
});
