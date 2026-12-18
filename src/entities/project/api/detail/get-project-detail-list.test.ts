// @vitest-environment node
import { unstable_cacheTag } from 'next/cache';
import { vi } from 'vitest';

import {
  getProjectDetailList,
  getProjectDetailListWindow,
} from '@/entities/project/api/detail/get-project-detail-list';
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
 * 아카이브에 나와야 하는 순서(display_order 오름차순 → publish_at 최신순 → id 내림차순)대로 적은 프로젝트입니다.
 */
const VISIBLE_PROJECTS = [
  { displayOrder: 0, id: 'p-1', publishAt: '2026-01-10T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-2', publishAt: '2026-03-05T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-3', publishAt: '2026-03-04T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-5', publishAt: '2026-03-02T00:00:00.000Z' },
  { displayOrder: 1, id: 'p-4', publishAt: '2026-03-02T00:00:00.000Z' },
  { displayOrder: 2, id: 'p-6', publishAt: '2026-03-09T00:00:00.000Z' },
] as const;

const VISIBLE_IDS = VISIBLE_PROJECTS.map(project => project.id);

const createCurrentItem = (id: string) => ({
  description: null,
  id,
  publish_at: '2026-03-02T00:00:00.000Z',
  slug: id,
  title: id,
});

const seed = async () => {
  const db = testDatabase.database;

  // 삽입 순서가 결과 순서에 묻어나지 않도록 거꾸로 넣습니다.
  await db.insert(projects).values(
    [...VISIBLE_PROJECTS].reverse().map(project => ({
      ...project,
      createdAt: project.publishAt,
      slug: project.id,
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
  ]);
  await db.insert(projectTranslations).values([
    ...VISIBLE_IDS.map(id => ({
      description: `${id} 설명`,
      locale: 'ko' as const,
      projectId: id,
      title: `${id} 제목`,
    })),
    { description: 'p-1 desc', locale: 'en', projectId: 'p-1', title: 'p-1 title' },
    { locale: 'ko', projectId: 'p-private', title: '비공개' },
    { locale: 'ko', projectId: 'p-scheduled', title: '예약' },
    { locale: 'ko', projectId: 'p-unpublished', title: '미발행' },
  ]);
};

describe('getProjectDetailList', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await seed();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
    vi.clearAllMocks();
  });

  it('공개되고 발행된 프로젝트 요약을 display_order → publish_at 최신순 → id 순으로 돌려준다', async () => {
    const result = await getProjectDetailList({ locale: 'ko' });

    expect(result.items.map(item => item.id)).toEqual(VISIBLE_IDS);
    expect(result.items[0]).toEqual({
      description: 'p-1 설명',
      id: 'p-1',
      publish_at: '2026-01-10T00:00:00.000Z',
      slug: 'p-1',
      title: 'p-1 제목',
    });
    expect(result.nextCursor).toBeNull();
    expect(unstable_cacheTag).toHaveBeenCalledWith('projects');
  });

  it('비공개, 예약, 미발행 프로젝트는 아카이브에서 뺀다', async () => {
    const result = await getProjectDetailList({ locale: 'ko' });
    const ids = result.items.map(item => item.id);

    expect(ids).not.toContain('p-private');
    expect(ids).not.toContain('p-scheduled');
    expect(ids).not.toContain('p-unpublished');
  });

  it('limit보다 많으면 offset cursor로 다음 페이지를 이어서 읽는다', async () => {
    const firstPage = await getProjectDetailList({ limit: 4, locale: 'ko' });

    expect(firstPage.items.map(item => item.id)).toEqual(VISIBLE_IDS.slice(0, 4));
    expect(firstPage.nextCursor).toBe('4');

    const secondPage = await getProjectDetailList({
      cursor: firstPage.nextCursor,
      limit: 4,
      locale: 'ko',
    });

    expect(secondPage.items.map(item => item.id)).toEqual(VISIBLE_IDS.slice(4));
    expect(secondPage.nextCursor).toBeNull();
  });

  it('요청 언어 번역이 없는 항목은 대체 순서에 따라 다른 언어 번역을 쓴다', async () => {
    const result = await getProjectDetailList({ limit: 2, locale: 'en' });

    expect(result.items.map(item => item.title)).toEqual(['p-1 title', 'p-2 제목']);
  });

  it('대체 순서 어디에도 번역이 없는 공개 프로젝트가 있으면 에러를 던진다', async () => {
    await testDatabase.database.insert(projects).values({
      createdAt: '2026-01-01T00:00:00.000Z',
      displayOrder: -1,
      id: 'p-orphan',
      publishAt: '2026-01-01T00:00:00.000Z',
      slug: 'orphan',
    });

    await expect(getProjectDetailList({ locale: 'ko' })).rejects.toThrow(
      '[projects] 조회 가능한 번역이 없습니다. projectId=p-orphan',
    );
  });
});

describe('getProjectDetailListWindow', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await seed();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('현재 프로젝트를 창의 끝에 두고 앞쪽을 더 위의 프로젝트로 채운다', async () => {
    const result = await getProjectDetailListWindow({
      currentItem: createCurrentItem('p-4'),
      limit: 3,
      locale: 'ko',
    });

    expect(result.items.map(item => item.id)).toEqual(['p-3', 'p-5', 'p-4']);
    expect(result.nextCursor).toBe('5');
  });

  it('현재 프로젝트 위에 항목이 모자라면 맨 위부터 limit개를 채운다', async () => {
    const result = await getProjectDetailListWindow({
      currentItem: createCurrentItem('p-2'),
      limit: 4,
      locale: 'ko',
    });

    expect(result.items.map(item => item.id)).toEqual(VISIBLE_IDS.slice(0, 4));
    expect(result.nextCursor).toBe('4');
  });

  it('창이 목록 끝까지 닿으면 다음 cursor를 주지 않는다', async () => {
    const result = await getProjectDetailListWindow({
      currentItem: createCurrentItem('p-6'),
      limit: 2,
      locale: 'ko',
    });

    expect(result.items.map(item => item.id)).toEqual(['p-4', 'p-6']);
    expect(result.nextCursor).toBeNull();
  });

  it('현재 프로젝트가 공개 목록에 없으면 맨 위부터 창을 만든다', async () => {
    const result = await getProjectDetailListWindow({
      currentItem: createCurrentItem('p-scheduled'),
      limit: 2,
      locale: 'ko',
    });

    expect(result.items.map(item => item.id)).toEqual(['p-1', 'p-2']);
    expect(result.nextCursor).toBe('2');
  });
});
