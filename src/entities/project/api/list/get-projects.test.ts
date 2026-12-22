// @vitest-environment node
import { unstable_cacheTag } from 'next/cache';
import { vi } from 'vitest';

import { getProjects } from '@/entities/project/api/list/get-projects';
import { projects, projectTranslations } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const FUTURE = '2999-01-01T00:00:00.000Z';

/**
 * 공개 목록에 나와야 하는 순서(display_order 오름차순 → publish_at 최신순 → id 내림차순)대로 적은 프로젝트입니다.
 */
const VISIBLE_PROJECTS = [
  { displayOrder: 0, id: 'p-pinned', publishAt: '2026-01-05T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-newer', publishAt: '2026-03-01T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-b', publishAt: '2026-02-01T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-a', publishAt: '2026-02-01T00:00:00.000Z' },
] as const;

const seed = async () => {
  const db = testDatabase.database;

  // 삽입 순서가 결과 순서에 묻어나지 않도록 거꾸로 넣습니다.
  await db.insert(projects).values(
    [...VISIBLE_PROJECTS].reverse().map(project => ({
      ...project,
      createdAt: project.publishAt,
      periodEnd: '2025-12-31',
      periodStart: '2025-01-01',
      slug: project.id.replace('p-', ''),
      thumbnailUrl: `https://cdn.example.com/${project.id}.png`,
      visibility: 'public' as const,
    })),
  );
  await db.insert(projects).values([
    {
      createdAt: '2026-01-01T00:00:00.000Z',
      displayOrder: -1,
      id: 'p-private',
      publishAt: '2026-01-01T00:00:00.000Z',
      slug: 'private',
      visibility: 'private',
    },
    {
      createdAt: '2026-01-01T00:00:00.000Z',
      displayOrder: -1,
      id: 'p-scheduled',
      publishAt: FUTURE,
      slug: 'scheduled',
    },
    {
      createdAt: '2026-01-01T00:00:00.000Z',
      displayOrder: -1,
      id: 'p-unpublished',
      publishAt: null,
      slug: 'unpublished',
    },
    {
      createdAt: '2026-01-01T00:00:00.000Z',
      displayOrder: -1,
      id: 'p-no-slug',
      publishAt: '2026-01-01T00:00:00.000Z',
      slug: null,
    },
  ]);
  await db.insert(projectTranslations).values([
    { description: '고정 설명', locale: 'ko', projectId: 'p-pinned', title: '고정' },
    { description: 'pinned desc', locale: 'en', projectId: 'p-pinned', title: 'Pinned' },
    { description: '최신 설명', locale: 'ko', projectId: 'p-newer', title: '최신' },
    { description: 'B 설명', locale: 'ko', projectId: 'p-b', title: '비' },
    { description: 'A desc', locale: 'en', projectId: 'p-a', title: 'A' },
    { locale: 'ko', projectId: 'p-private', title: '비공개' },
    { locale: 'ko', projectId: 'p-scheduled', title: '예약' },
    { locale: 'ko', projectId: 'p-unpublished', title: '미발행' },
    { locale: 'ko', projectId: 'p-no-slug', title: 'slug 없음' },
  ]);
};

describe('getProjects', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await seed();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
    vi.clearAllMocks();
  });

  it('공개되고 발행된 프로젝트만 display_order → publish_at 최신순 → id 순으로 돌려준다', async () => {
    const result = await getProjects({ locale: 'ko' });

    expect(result.items.map(item => item.id)).toEqual(VISIBLE_PROJECTS.map(project => project.id));
    expect(result.nextCursor).toBeNull();
  });

  it('비공개, 예약, 미발행, slug 없는 프로젝트는 목록에서 뺀다', async () => {
    const result = await getProjects({ locale: 'ko' });
    const ids = result.items.map(item => item.id);

    expect(ids).not.toContain('p-private');
    expect(ids).not.toContain('p-scheduled');
    expect(ids).not.toContain('p-unpublished');
    expect(ids).not.toContain('p-no-slug');
  });

  it('각 항목에 목록 카드에 필요한 필드와 요청 언어 번역을 붙인다', async () => {
    const result = await getProjects({ locale: 'ko' });

    expect(result.items[0]).toEqual({
      description: '고정 설명',
      id: 'p-pinned',
      period_end: '2025-12-31',
      period_start: '2025-01-01',
      publish_at: '2026-01-05T00:00:00.000Z',
      slug: 'pinned',
      thumbnail_url: 'https://cdn.example.com/p-pinned.png',
      title: '고정',
    });
  });

  it('요청 언어 번역이 없는 프로젝트는 대체 순서에 따라 다른 언어 번역을 붙인다', async () => {
    const result = await getProjects({ locale: 'EN' });

    expect(result.items.map(item => item.title)).toEqual(['Pinned', '최신', '비', 'A']);
  });

  it('limit보다 많으면 offset cursor로 다음 페이지를 이어서 읽는다', async () => {
    const firstPage = await getProjects({ limit: 3, locale: 'ko' });

    expect(firstPage.items.map(item => item.id)).toEqual(['p-pinned', 'p-newer', 'p-b']);
    expect(firstPage.nextCursor).toBe('3');

    const secondPage = await getProjects({ cursor: firstPage.nextCursor, limit: 3, locale: 'ko' });

    expect(secondPage.items.map(item => item.id)).toEqual(['p-a']);
    expect(secondPage.nextCursor).toBeNull();
  });

  it('남은 항목이 정확히 limit개면 다음 cursor를 주지 않는다', async () => {
    const result = await getProjects({ limit: 4, locale: 'ko' });

    expect(result.items).toHaveLength(4);
    expect(result.nextCursor).toBeNull();
  });

  it('프로젝트 캐시 태그를 단다', async () => {
    await getProjects({ locale: 'ko' });

    expect(unstable_cacheTag).toHaveBeenCalledWith('projects');
  });

  it('대체 순서 어디에도 번역이 없는 공개 프로젝트가 있으면 에러를 던진다', async () => {
    await testDatabase.database.insert(projects).values({
      createdAt: '2026-01-01T00:00:00.000Z',
      id: 'p-orphan',
      publishAt: '2026-01-01T00:00:00.000Z',
      slug: 'orphan',
    });

    await expect(getProjects({ locale: 'ko' })).rejects.toThrow(
      '[projects] 조회 가능한 번역이 없습니다. projectId=p-orphan',
    );
  });
});
