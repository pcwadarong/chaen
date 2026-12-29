// @vitest-environment node
import { vi } from 'vitest';

import { getProject, getResolvedProject } from '@/entities/project/api/detail/get-project';
import {
  projects,
  projectTechStacks,
  projectTranslations,
  techStacks,
} from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('@/shared/lib/cache/request-cache', () => ({
  memoizePerRequest:
    (fn: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) =>
      fn(...args),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const PAST = '2026-01-01T00:00:00.000Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

const seed = async () => {
  const db = testDatabase.database;

  await db.insert(projects).values([
    {
      createdAt: PAST,
      id: 'p-public',
      periodStart: '2025-01-01',
      publishAt: PAST,
      slug: 'funda',
      visibility: 'public',
    },
    { createdAt: PAST, id: 'p-bare', publishAt: PAST, slug: 'bare', visibility: 'public' },
    { createdAt: PAST, id: 'p-private', publishAt: PAST, slug: 'secret', visibility: 'private' },
    { createdAt: PAST, id: 'p-scheduled', publishAt: FUTURE, slug: 'later', visibility: 'public' },
    { createdAt: PAST, id: 'p-unpublished', publishAt: null, slug: 'draft', visibility: 'public' },
    { createdAt: PAST, id: 'p-no-translation', publishAt: PAST, slug: 'empty' },
  ]);
  await db.insert(projectTranslations).values([
    { content: '본문', description: '설명', locale: 'ko', projectId: 'p-public', title: '펀다' },
    { content: 'body', description: 'desc', locale: 'en', projectId: 'p-public', title: 'Funda' },
    { locale: 'ko', projectId: 'p-bare', title: '기술 스택 없음' },
    { locale: 'ko', projectId: 'p-private', title: '비공개' },
    { locale: 'ko', projectId: 'p-scheduled', title: '예약' },
    { locale: 'ko', projectId: 'p-unpublished', title: '미발행' },
  ]);
  await db.insert(techStacks).values([
    { category: 'backend', id: 'ts-node', name: 'Node.js', slug: 'nodejs' },
    { category: 'frontend', id: 'ts-react', name: 'React', slug: 'react' },
    { category: 'frontend', id: 'ts-next', name: 'Next.js', slug: 'nextjs' },
    { category: 'infra', id: 'ts-aws', name: 'AWS', slug: 'aws' },
  ]);
  await db.insert(projectTechStacks).values([
    { projectId: 'p-public', techStackId: 'ts-aws' },
    { projectId: 'p-public', techStackId: 'ts-react' },
    { projectId: 'p-public', techStackId: 'ts-node' },
    { projectId: 'p-public', techStackId: 'ts-next' },
  ]);
};

describe('getProject', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await seed();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('공개 프로젝트를 요청 언어 번역과 기술 스택을 붙여 돌려준다', async () => {
    const result = await getProject('funda', 'ko');

    expect(result).toMatchObject({
      content: '본문',
      description: '설명',
      id: 'p-public',
      period_start: '2025-01-01',
      publish_at: PAST,
      slug: 'funda',
      title: '펀다',
      visibility: 'public',
    });
  });

  it('기술 스택은 카테고리 순서, 같은 카테고리 안에서는 이름 순으로 정렬하고 tags에 이름을 같은 순서로 담는다', async () => {
    const result = await getProject('funda', 'ko');

    expect(result?.tech_stacks?.map(techStack => techStack.slug)).toEqual([
      'nextjs',
      'react',
      'nodejs',
      'aws',
    ]);
    expect(result?.tags).toEqual(['Next.js', 'React', 'Node.js', 'AWS']);
  });

  it('연결된 기술 스택이 없으면 빈 목록으로 돌려준다', async () => {
    const result = await getProject('bare', 'ko');

    expect(result).toMatchObject({ tags: [], tech_stacks: [], title: '기술 스택 없음' });
  });

  it('요청 언어 번역이 없으면 ko → en → ja → fr 순서로 대체 번역을 고르고 실제 언어를 알려준다', async () => {
    const result = await getResolvedProject('funda', 'fr');

    expect(result.item?.title).toBe('펀다');
    expect(result.resolvedLocale).toBe('ko');
  });

  it('요청 언어는 대소문자와 관계없이 첫 번째로 고른다', async () => {
    const result = await getResolvedProject('funda', 'EN');

    expect(result.item?.title).toBe('Funda');
    expect(result.resolvedLocale).toBe('en');
  });

  it('번역이 있는 언어 목록을 함께 돌려준다', async () => {
    const result = await getResolvedProject('funda', 'ko');

    expect([...result.availableLocales].sort()).toEqual(['en', 'ko']);
  });

  it('번역이 하나도 없으면 프로젝트와 언어 정보를 비워 돌려준다', async () => {
    await expect(getResolvedProject('empty', 'ko')).resolves.toEqual({
      availableLocales: [],
      item: null,
      resolvedLocale: null,
    });
  });

  it('없는 slug는 null을 돌려준다', async () => {
    await expect(getProject('missing', 'ko')).resolves.toBeNull();
  });

  it('비공개 프로젝트는 slug로 열 수 없다', async () => {
    await expect(getProject('secret', 'ko')).resolves.toBeNull();
  });

  it('발행 시각이 미래인 예약 프로젝트는 slug로 미리 열 수 없다', async () => {
    await expect(getResolvedProject('later', 'ko')).resolves.toEqual({
      availableLocales: [],
      item: null,
      resolvedLocale: null,
    });
  });

  it('발행 시각이 없는 프로젝트는 slug로 열 수 없다', async () => {
    await expect(getProject('draft', 'ko')).resolves.toBeNull();
  });
});
