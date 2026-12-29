// @vitest-environment node

import { vi } from 'vitest';

import { getProjects } from '@/entities/project/api/list/get-projects';
import { getProjectListPageData } from '@/views/project/model/get-project-list-page-data';

vi.mock('@/entities/project/api/list/get-projects', () => ({
  getProjects: vi.fn(),
}));

describe('getProjectListPageData', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('요청한 언어의 첫 목록과 다음 커서를 반환해야 한다', async () => {
    vi.mocked(getProjects).mockResolvedValue({ items: [], nextCursor: 'next' });

    await expect(getProjectListPageData({ locale: 'ko' })).resolves.toEqual({
      initialCursor: 'next',
      initialItems: [],
      locale: 'ko',
    });
    expect(getProjects).toHaveBeenCalledWith({ locale: 'ko' });
  });

  it('프로젝트 목록 조회 실패 시 빈 초기 목록으로 폴백한다', async () => {
    vi.mocked(getProjects).mockRejectedValue(new Error('temporary failure'));

    const data = await getProjectListPageData({ locale: 'ko' });

    expect(data.initialItems).toEqual([]);
    expect(data.initialCursor).toBeNull();
  });
});
