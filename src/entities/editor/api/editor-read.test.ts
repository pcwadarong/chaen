// @vitest-environment node

import { vi } from 'vitest';

import {
  getEditorDraftSeed,
  getEditorDraftSummaries,
  getEditorSeed,
} from '@/entities/editor/api/editor-read';
import {
  articles,
  articleTags,
  articleTranslations,
  drafts,
  projects,
  projectTechStacks,
  projectTranslations,
  resumeDrafts,
  tags,
  techStacks,
} from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const db = () => testDatabase.database;

beforeEach(async () => {
  testDatabase = createTestDatabase();
  await db()
    .insert(tags)
    .values([
      { id: 'tag-react', slug: 'react' },
      { id: 'tag-next', slug: 'next' },
    ]);
});

afterEach(() => testDatabase.sqlite.close());

describe('getEditorDraftSummaries', () => {
  it('글·프로젝트 초안과 이력서 초안을 합쳐 최신순으로, 제목은 한국어로 돌려준다', async () => {
    await db()
      .insert(drafts)
      .values([
        {
          content: {},
          contentId: 'article-1',
          contentType: 'article',
          description: {},
          id: 'draft-1',
          tags: [],
          title: { en: 'Draft', ko: '아티클 초안' },
          updatedAt: '2026-03-12T10:00:00.000Z',
        },
        {
          content: {},
          contentType: 'project',
          description: {},
          id: 'draft-2',
          tags: [],
          title: { ko: '  ' },
          updatedAt: '2026-03-11T10:00:00.000Z',
        },
      ]);
    await db()
      .insert(resumeDrafts)
      .values([
        {
          contents: { ko: { title: '이력서 초안' } },
          id: 'resume-1',
          updatedAt: '2026-03-13T09:00:00.000Z',
        },
        {
          contents: { en: { title: 'Resume' } },
          id: 'resume-2',
          updatedAt: '2026-03-01T09:00:00.000Z',
        },
      ]);

    await expect(getEditorDraftSummaries()).resolves.toEqual([
      {
        contentId: null,
        contentType: 'resume',
        id: 'resume-1',
        title: '이력서 초안',
        updatedAt: '2026-03-13T09:00:00.000Z',
      },
      {
        contentId: 'article-1',
        contentType: 'article',
        id: 'draft-1',
        title: '아티클 초안',
        updatedAt: '2026-03-12T10:00:00.000Z',
      },
      {
        contentId: null,
        contentType: 'project',
        id: 'draft-2',
        title: '(제목 없음)',
        updatedAt: '2026-03-11T10:00:00.000Z',
      },
      {
        contentId: null,
        contentType: 'resume',
        id: 'resume-2',
        title: '(제목 없음)',
        updatedAt: '2026-03-01T09:00:00.000Z',
      },
    ]);
  });
});

describe('getEditorSeed', () => {
  it('글의 설정, 언어별 번역, 태그 slug로 편집 초기값을 만든다', async () => {
    await db().insert(articles).values({
      allowComments: false,
      createdAt: '2026-03-01T00:00:00.000Z',
      id: 'article-1',
      publishAt: '2026-03-02T00:00:00.000Z',
      slug: 'hello',
      visibility: 'public',
    });
    await db()
      .insert(articleTranslations)
      .values([
        { articleId: 'article-1', content: '본문', description: null, locale: 'ko', title: '제목' },
        {
          articleId: 'article-1',
          content: 'Body',
          description: 'Desc',
          locale: 'en',
          title: 'Title',
        },
      ]);
    await db()
      .insert(articleTags)
      .values([{ articleId: 'article-1', tagId: 'tag-next' }]);

    const seed = await getEditorSeed({ contentId: 'article-1', contentType: 'article' });

    expect(seed).toMatchObject({
      contentId: 'article-1',
      initialDraftId: null,
      initialPublicationState: 'published',
      initialPublished: true,
      initialSettings: { allowComments: false, slug: 'hello', visibility: 'public' },
      initialTags: ['next'],
    });
    expect(seed?.initialTranslations.ko).toEqual({
      content: '본문',
      description: '',
      title: '제목',
    });
    expect(seed?.initialTranslations.en.title).toBe('Title');
  });

  it('같은 글의 초안이 있으면 초안 내용으로 덮어 이어쓰기 값을 만든다', async () => {
    await db().insert(projects).values({
      createdAt: '2026-03-01T00:00:00.000Z',
      id: 'project-1',
      slug: 'proj',
      websiteUrl: 'https://example.com',
    });
    await db()
      .insert(projectTranslations)
      .values({ locale: 'ko', projectId: 'project-1', title: '프로젝트' });
    await db()
      .insert(techStacks)
      .values({ category: 'frontend', id: 'stack-react', name: 'React', slug: 'react' });
    await db()
      .insert(projectTechStacks)
      .values({ projectId: 'project-1', techStackId: 'stack-react' });
    await db()
      .insert(drafts)
      .values({
        content: { ko: '초안 본문' },
        contentId: 'project-1',
        contentType: 'project',
        description: {},
        id: 'draft-1',
        slug: 'draft-slug',
        tags: ['stack-react'],
        title: { ko: '초안 제목' },
        updatedAt: '2026-03-05T00:00:00.000Z',
      });

    const seed = await getEditorSeed({ contentId: 'project-1', contentType: 'project' });

    expect(seed).toMatchObject({
      initialDraftId: 'draft-1',
      initialSavedAt: '2026-03-05T00:00:00.000Z',
      initialSlug: 'draft-slug',
      initialTags: ['react'],
    });
    expect(seed?.initialTranslations.ko.title).toBe('초안 제목');
  });

  it('없는 글이면 null을 돌려준다', async () => {
    await expect(
      getEditorSeed({ contentId: 'missing', contentType: 'article' }),
    ).resolves.toBeNull();
  });
});

describe('getEditorDraftSeed', () => {
  it('초안 id로 새 글 작성 화면의 이어쓰기 값을 만든다', async () => {
    await db()
      .insert(drafts)
      .values({
        content: {},
        contentType: 'article',
        description: {},
        id: 'draft-1',
        tags: ['tag-react', 'tag-deleted'],
        title: { ko: '초안' },
      });

    await expect(
      getEditorDraftSeed({ contentType: 'article', draftId: 'draft-1' }),
    ).resolves.toMatchObject({
      initialDraftId: 'draft-1',
      initialPublished: false,
      initialTags: ['react'],
    });
  });

  it('종류가 다른 초안은 찾지 않는다', async () => {
    await db().insert(drafts).values({
      content: {},
      contentType: 'article',
      description: {},
      id: 'draft-1',
      tags: [],
      title: {},
    });

    await expect(
      getEditorDraftSeed({ contentType: 'project', draftId: 'draft-1' }),
    ).resolves.toBeNull();
  });
});
