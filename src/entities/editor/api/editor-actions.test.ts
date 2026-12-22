// @vitest-environment node

import { eq } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { vi } from 'vitest';

import type * as SlugCheckModule from '@/entities/editor/api/check-slug-duplicate';
import {
  deleteEditorDraftAction,
  publishEditorContentAction,
  saveEditorDraftAction,
} from '@/entities/editor/api/editor-actions';
import type { EditorState, PublishSettings } from '@/entities/editor/model/editor-types';
import {
  articles,
  articleTags,
  articleTranslations,
  drafts,
  projects,
  projectTechStacks,
  resumeDrafts,
  tags,
  techStacks,
} from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

const slugCheck = vi.hoisted(() => ({ beforeCheck: null as null | (() => Promise<void>) }));

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: vi.fn(() => undefined) })),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(async () => ({ isAdmin: true })),
}));

// 확인 조회와 쓰기 사이에 다른 창이 끼어드는 상황을 만들려고, 실제 slug 확인 앞에 끼울 자리를 둡니다.
vi.mock('./check-slug-duplicate', async importOriginal => {
  const original = await importOriginal<typeof SlugCheckModule>();

  return {
    checkSlugDuplicate: async (...args: Parameters<typeof original.checkSlugDuplicate>) => {
      await slugCheck.beforeCheck?.();
      return original.checkSlugDuplicate(...args);
    },
  };
});

const OLD_TIME = '2026-03-01T00:00:00.000Z';
const PAST_PUBLISH_AT = '2026-03-10T09:00:00.000Z';
const FUTURE_PUBLISH_AT = '2099-01-01T00:00:00.000Z';

const emptyField = { content: '', description: '', title: '' };

const createState = (overrides: Partial<EditorState> = {}): EditorState => ({
  dirty: true,
  slug: '',
  tags: [],
  translations: {
    en: emptyField,
    fr: emptyField,
    ja: emptyField,
    ko: { content: '본문', description: '설명', title: '제목' },
  },
  ...overrides,
});

const createSettings = (overrides: Partial<PublishSettings> = {}): PublishSettings => ({
  allowComments: true,
  githubUrl: '',
  publishAt: null,
  slug: 'new-slug',
  thumbnailUrl: '',
  visibility: 'public',
  websiteUrl: '',
  ...overrides,
});

const db = () => testDatabase.database;

/** 발행된 글 하나와 번역, 태그를 넣습니다. */
const insertArticle = async ({
  id = 'article-1',
  publishAt = PAST_PUBLISH_AT,
  slug = 'old-slug',
  visibility = 'public' as const,
} = {}) => {
  await db().insert(articles).values({ createdAt: OLD_TIME, id, publishAt, slug, visibility });
  await db()
    .insert(articleTranslations)
    .values({ articleId: id, content: '옛 본문', locale: 'ko', title: '옛 제목' });
  await db().insert(articleTags).values({ articleId: id, tagId: 'tag-old' });
};

/** 수정 시각을 정해 둔 초안을 넣습니다. */
const insertDraft = async ({
  contentId = null as string | null,
  contentType = 'article' as const,
  id = 'draft-1',
  updatedAt = OLD_TIME,
} = {}) => {
  await db()
    .insert(drafts)
    .values({
      content: { ko: '초안 본문' },
      contentId,
      contentType,
      description: {},
      id,
      tags: [],
      title: { ko: '초안 제목' },
      updatedAt,
    });
};

const readDraft = (id = '') => db().select().from(drafts).where(eq(drafts.id, id)).get();

beforeEach(async () => {
  testDatabase = createTestDatabase();
  slugCheck.beforeCheck = null;
  await db()
    .insert(tags)
    .values([
      { id: 'tag-old', slug: 'old' },
      { id: 'tag-react', slug: 'react' },
      { id: 'tag-next', slug: 'next' },
    ]);
  await db()
    .insert(techStacks)
    .values([{ category: 'frontend', id: 'stack-react', name: 'React', slug: 'react' }]);
});

afterEach(() => {
  testDatabase.sqlite.close();
  vi.clearAllMocks();
});

describe('saveEditorDraftAction', () => {
  it('새 초안은 설정과 태그 id를 함께 저장하고, 저장된 수정 시각을 돌려준다', async () => {
    const result = await saveEditorDraftAction({
      contentType: 'article',
      settings: createSettings({ slug: ' My-Slug ', thumbnailUrl: ' https://x.test/a.png ' }),
      state: createState({ tags: ['react', 'missing', 'next'] }),
    });

    const saved = await readDraft(result.draftId);
    expect(saved).toMatchObject({
      contentType: 'article',
      slug: 'my-slug',
      tags: ['tag-react', 'tag-next'],
      thumbnailUrl: 'https://x.test/a.png',
      title: { en: '', fr: '', ja: '', ko: '제목' },
    });
    expect(result.savedAt).toBe(saved?.updatedAt);
    expect(revalidatePath).toHaveBeenCalledWith('/admin/drafts');
  });

  it('돌려받은 수정 시각으로 다시 저장하면 충돌 없이 덮어쓴다', async () => {
    // 수정 시각은 트리거가 덮어써서, 돌려준 값이 저장된 값과 다르면 두 번째 저장부터 충돌로 막힌다
    const first = await saveEditorDraftAction({
      contentType: 'article',
      settings: createSettings(),
      state: createState(),
    });

    const second = await saveEditorDraftAction({
      contentType: 'article',
      draftId: first.draftId,
      expectedUpdatedAt: first.savedAt,
      settings: createSettings({ slug: 'second' }),
      state: createState(),
    });

    const saved = await readDraft(first.draftId);
    expect(saved?.slug).toBe('second');
    expect(second.savedAt).toBe(saved?.updatedAt);
  });

  it('다른 곳에서 먼저 고친 초안은 덮어쓰지 않고 충돌로 알린다', async () => {
    await insertDraft({ updatedAt: '2026-03-02T00:00:00.000Z' });

    await expect(
      saveEditorDraftAction({
        contentType: 'article',
        draftId: 'draft-1',
        expectedUpdatedAt: OLD_TIME,
        settings: createSettings({ slug: 'overwrite' }),
        state: createState(),
      }),
    ).rejects.toThrow(':draftConflict:');
    expect((await readDraft('draft-1'))?.slug).toBeNull();
  });

  it('초안 없이 연 창이 그사이 다른 창이 만든 초안을 덮지 않는다', async () => {
    await insertArticle();
    await insertDraft({ contentId: 'article-1' });

    await expect(
      saveEditorDraftAction({
        contentId: 'article-1',
        contentType: 'article',
        settings: createSettings(),
        state: createState(),
      }),
    ).rejects.toThrow(':draftConflict:');
  });

  it('이미 공개된 글의 초안은 화면의 예약 시각 대신 기존 발행 시각을 유지한다', async () => {
    await insertArticle();

    const result = await saveEditorDraftAction({
      contentId: 'article-1',
      contentType: 'article',
      settings: createSettings({ publishAt: FUTURE_PUBLISH_AT }),
      state: createState(),
    });

    expect((await readDraft(result.draftId))?.publishAt).toBe(PAST_PUBLISH_AT);
  });

  it('아직 공개 전인 예약 글의 초안은 바꾼 예약 시각으로 저장한다', async () => {
    await insertArticle({ publishAt: '2098-01-01T00:00:00.000Z' });

    const result = await saveEditorDraftAction({
      contentId: 'article-1',
      contentType: 'article',
      settings: createSettings({ publishAt: FUTURE_PUBLISH_AT }),
      state: createState(),
    });

    expect((await readDraft(result.draftId))?.publishAt).toBe(FUTURE_PUBLISH_AT);
  });
});

describe('publishEditorContentAction', () => {
  it('새 글을 발행하면 본문, 채운 언어의 번역, 태그를 쓰고 초안을 지운 뒤 공개 주소로 보낸다', async () => {
    await insertDraft();

    const result = await publishEditorContentAction({
      contentType: 'article',
      draftId: 'draft-1',
      editorState: createState({ tags: ['react'] }),
      expectedUpdatedAt: OLD_TIME,
      locale: 'ko',
      settings: createSettings({ slug: 'fresh' }),
    });

    const article = await db().select().from(articles).where(eq(articles.slug, 'fresh')).get();
    expect(article).toMatchObject({ allowComments: true, visibility: 'public' });
    expect(article?.publishAt).toEqual(expect.any(String));
    await expect(
      db().select().from(articleTranslations).where(eq(articleTranslations.articleId, article!.id)),
    ).resolves.toEqual([expect.objectContaining({ content: '본문', locale: 'ko', title: '제목' })]);
    await expect(
      db().select().from(articleTags).where(eq(articleTags.articleId, article!.id)),
    ).resolves.toEqual([expect.objectContaining({ tagId: 'tag-react' })]);
    expect(await readDraft('draft-1')).toBeUndefined();
    expect(result).toEqual({ redirectPath: '/ko/articles/fresh' });
    expect(revalidatePath).toHaveBeenCalledWith('/en/articles/fresh');
    expect(revalidateTag).toHaveBeenCalledWith(`article:${article!.id}`);
  });

  it('공개된 글을 고치면 번역과 태그를 바꾸고 기존 발행 시각은 그대로 둔다', async () => {
    await insertArticle();

    await publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      editorState: createState({ tags: ['next'] }),
      locale: 'ko',
      settings: createSettings({ slug: 'old-slug' }),
    });

    await expect(
      db().select().from(articles).where(eq(articles.id, 'article-1')).get(),
    ).resolves.toMatchObject({ publishAt: PAST_PUBLISH_AT });
    await expect(
      db().select({ title: articleTranslations.title }).from(articleTranslations),
    ).resolves.toEqual([{ title: '제목' }]);
    await expect(db().select({ tagId: articleTags.tagId }).from(articleTags)).resolves.toEqual([
      { tagId: 'tag-next' },
    ]);
  });

  it('비공개로 발행하면 관리자 편집 화면으로 보낸다', async () => {
    await insertArticle();

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        editorState: createState(),
        locale: 'ko',
        settings: createSettings({ slug: 'old-slug', visibility: 'private' }),
      }),
    ).resolves.toEqual({ redirectPath: '/admin/articles/article-1/edit' });
  });

  it('예약 발행한 프로젝트는 기술 스택을 연결하고 목록 주소로 보낸다', async () => {
    const result = await publishEditorContentAction({
      contentType: 'project',
      editorState: createState({ tags: ['react'] }),
      locale: 'en',
      settings: createSettings({
        publishAt: FUTURE_PUBLISH_AT,
        slug: 'scheduled-project',
        websiteUrl: 'https://example.com',
      }),
    });

    const project = await db()
      .select()
      .from(projects)
      .where(eq(projects.slug, 'scheduled-project'))
      .get();
    expect(project).toMatchObject({
      publishAt: FUTURE_PUBLISH_AT,
      websiteUrl: 'https://example.com/',
    });
    await expect(
      db().select({ id: projectTechStacks.techStackId }).from(projectTechStacks),
    ).resolves.toEqual([{ id: 'stack-react' }]);
    expect(result).toEqual({ redirectPath: '/en/project' });
  });

  it('주소를 정하지 않으면 입력 쿠키의 언어로 공개 주소를 만든다', async () => {
    vi.mocked(cookies).mockResolvedValueOnce({
      get: vi.fn(() => ({ name: 'NEXT_LOCALE', value: 'ja' })),
    } as never);

    await expect(
      publishEditorContentAction({
        contentType: 'article',
        editorState: createState(),
        settings: createSettings({ slug: 'cookie-locale' }),
      }),
    ).resolves.toEqual({ redirectPath: '/ja/articles/cookie-locale' });
  });

  it('이미 공개된 글에 예약 시각을 다시 넣으면 거절한다', async () => {
    await insertArticle();

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        editorState: createState(),
        settings: createSettings({ publishAt: FUTURE_PUBLISH_AT, slug: 'old-slug' }),
      }),
    ).rejects.toThrow(':publishedContentCannotBeRescheduled:');
  });

  it('다른 글이 쓰는 주소면 아무것도 쓰지 않고 거절한다', async () => {
    await insertArticle({ slug: 'taken' });

    await expect(
      publishEditorContentAction({
        contentType: 'article',
        editorState: createState(),
        settings: createSettings({ slug: 'taken' }),
      }),
    ).rejects.toThrow(':duplicateSlug:');
    await expect(db().select().from(articles)).resolves.toHaveLength(1);
  });

  it('들고 있던 초안이 사라졌으면(다른 창이 먼저 발행) 발행하지 않는다', async () => {
    await expect(
      publishEditorContentAction({
        contentType: 'article',
        draftId: 'draft-gone',
        editorState: createState(),
        expectedUpdatedAt: OLD_TIME,
        settings: createSettings({ slug: 'stale' }),
      }),
    ).rejects.toThrow(':draftConflict:');
    await expect(db().select().from(articles)).resolves.toHaveLength(0);
  });

  it('확인 조회 뒤 다른 창이 초안을 저장하면 쓰기 묶음이 되돌아가고 충돌로 알린다', async () => {
    await insertArticle();
    await insertDraft({ contentId: 'article-1' });
    // 초안 확인 조회가 끝난 뒤, 쓰기 전에 다른 창이 저장한 상황입니다
    slugCheck.beforeCheck = async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
      testDatabase.sqlite
        .prepare("UPDATE drafts SET slug = 'other-window' WHERE id = 'draft-1'")
        .run();
    };

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        draftId: 'draft-1',
        editorState: createState({ tags: ['next'] }),
        expectedUpdatedAt: OLD_TIME,
        settings: createSettings({ slug: 'old-slug' }),
      }),
    ).rejects.toThrow(':draftConflict:');

    expect((await readDraft('draft-1'))?.slug).toBe('other-window');
    await expect(
      db().select({ title: articleTranslations.title }).from(articleTranslations),
    ).resolves.toEqual([{ title: '옛 제목' }]);
    await expect(db().select({ tagId: articleTags.tagId }).from(articleTags)).resolves.toEqual([
      { tagId: 'tag-old' },
    ]);
  });

  it('번역 쓰기가 실패하면 본문, 태그, 초안 삭제까지 모두 되돌린다', async () => {
    await insertArticle();
    await insertDraft({ contentId: 'article-1' });
    testDatabase.sqlite.exec(`
      CREATE TRIGGER fail_translation_insert BEFORE INSERT ON article_translations
      BEGIN SELECT RAISE(ABORT, 'test failure'); END;
    `);

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        draftId: 'draft-1',
        editorState: createState({ tags: ['next'] }),
        expectedUpdatedAt: OLD_TIME,
        settings: createSettings({ slug: 'old-slug', thumbnailUrl: 'https://x.test/new.png' }),
      }),
    ).rejects.toThrow(':publishFailed:');

    await expect(
      db().select().from(articles).where(eq(articles.id, 'article-1')).get(),
    ).resolves.toMatchObject({ thumbnailUrl: null });
    await expect(
      db().select({ title: articleTranslations.title }).from(articleTranslations),
    ).resolves.toEqual([{ title: '옛 제목' }]);
    await expect(db().select({ tagId: articleTags.tagId }).from(articleTags)).resolves.toEqual([
      { tagId: 'tag-old' },
    ]);
    expect(await readDraft('draft-1')).toBeDefined();
  });
});

describe('deleteEditorDraftAction', () => {
  it('글 초안은 drafts에서 지우고 초안 목록을 갱신한다', async () => {
    await insertDraft();

    await deleteEditorDraftAction({ contentType: 'article', draftId: 'draft-1' });

    expect(await readDraft('draft-1')).toBeUndefined();
    expect(revalidatePath).toHaveBeenCalledWith('/admin/drafts');
  });

  it('종류가 다른 초안은 지우지 않는다', async () => {
    await insertDraft();

    await deleteEditorDraftAction({ contentType: 'project', draftId: 'draft-1' });

    expect(await readDraft('draft-1')).toBeDefined();
  });

  it('이력서 초안은 resume_drafts에서 지운다', async () => {
    await db().insert(resumeDrafts).values({ contents: {}, id: 'resume-1' });

    await deleteEditorDraftAction({ contentType: 'resume', draftId: 'resume-1' });

    await expect(db().select().from(resumeDrafts)).resolves.toEqual([]);
    expect(revalidatePath).toHaveBeenCalledWith('/admin/resume/edit');
  });
});
