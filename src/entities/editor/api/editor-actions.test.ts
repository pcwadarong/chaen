import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';

import { checkSlugDuplicate } from '@/entities/editor/api/check-slug-duplicate';
import {
  deleteEditorDraftAction,
  publishEditorContentAction,
  saveEditorDraftAction,
} from '@/entities/editor/api/editor-actions';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { createOptionalServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn(() => undefined),
  })),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(),
}));

vi.mock('@/shared/lib/supabase/service-role', () => ({
  createOptionalServiceRoleSupabaseClient: vi.fn(),
}));

vi.mock('./check-slug-duplicate', () => ({
  checkSlugDuplicate: vi.fn(),
}));

describe('editor-actions', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('draft 저장 시 publish settings를 drafts payload에 함께 저장한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const tagsQuery = {
      from: vi.fn(),
      in: vi.fn().mockResolvedValue({
        data: [{ id: 'tag-id-1', slug: 'react' }],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const draftsInsertQuery = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: {
          id: 'draft-1',
          updated_at: '2026-03-13T10:00:00.000Z',
        },
        error: null,
      }),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi
        .fn()
        .mockImplementation((table: string) => (table === 'tags' ? tagsQuery : draftsInsertQuery)),
    } as never);

    await saveEditorDraftAction({
      contentType: 'article',
      locale: 'ko',
      settings: {
        allowComments: false,
        githubUrl: '',
        publishAt: '2026-03-20T01:00:00.000Z',
        slug: 'draft-slug',
        thumbnailUrl: 'https://example.com/thumb.png',
        visibility: 'private',
        websiteUrl: '',
      },
      state: {
        dirty: true,
        slug: '',
        tags: ['react'],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
    });

    expect(draftsInsertQuery.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        allow_comments: false,
        publish_at: '2026-03-20T01:00:00.000Z',
        slug: 'draft-slug',
        tags: ['tag-id-1'],
        thumbnail_url: 'https://example.com/thumb.png',
        visibility: 'private',
      }),
    );
  });

  it('이미 등록된 article draft를 저장해도 기존 publish_at은 덮어쓰지 않는다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-10T09:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const draftsUpdateQuery = {
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: 'draft-1',
          updated_at: '2026-03-14T10:00:00.000Z',
        },
        error: null,
      }),
      update: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn().mockResolvedValue({
        data: [{ id: 'tag-id-1', slug: 'react' }],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') return articleReadQuery;
        if (table === 'tags') return tagsQuery;
        if (table === 'drafts') return draftsUpdateQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    await saveEditorDraftAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-1',
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: '2026-03-20T01:00:00.000Z',
        slug: 'draft-slug',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
      state: {
        dirty: true,
        slug: '',
        tags: ['react'],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
    });

    expect(draftsUpdateQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        publish_at: '2026-03-10T09:00:00.000Z',
      }),
    );
  });

  it('다른 곳에서 먼저 고친 draft는 덮어쓰지 않고 충돌로 알린다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-10T09:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const draftsUpdateQuery = {
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn().mockResolvedValue({
        data: [{ id: 'tag-id-1', slug: 'react' }],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') return articleReadQuery;
        if (table === 'tags') return tagsQuery;
        if (table === 'drafts') return draftsUpdateQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const save = saveEditorDraftAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-1',
      expectedUpdatedAt: '2026-03-14T09:00:00.000Z',
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: '2026-03-20T01:00:00.000Z',
        slug: 'draft-slug',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
      state: {
        dirty: true,
        slug: '',
        tags: ['react'],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
    });

    await expect(save).rejects.toThrow('draftConflict');
    expect(draftsUpdateQuery.eq).toHaveBeenCalledWith('updated_at', '2026-03-14T09:00:00.000Z');
  });

  it('초안 없이 연 창이 그사이 다른 창이 만든 초안을 덮지 않는다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { publish_at: '2026-03-10T09:00:00.000Z', visibility: 'public' },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const draftsQuery = {
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [{ id: 'draft-made-elsewhere' }], error: null }),
      order: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn().mockResolvedValue({ data: [], error: null }),
      select: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') return articleReadQuery;
        if (table === 'tags') return tagsQuery;
        if (table === 'drafts') return draftsQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    await expect(
      saveEditorDraftAction({
        contentId: 'article-1',
        contentType: 'article',
        draftId: null,
        locale: 'ko',
        settings: {
          allowComments: true,
          githubUrl: '',
          publishAt: null,
          slug: 'draft-slug',
          thumbnailUrl: '',
          visibility: 'public',
          websiteUrl: '',
        },
        state: {
          dirty: true,
          slug: '',
          tags: [],
          translations: {
            en: { content: '', description: '', title: '' },
            fr: { content: '', description: '', title: '' },
            ja: { content: '', description: '', title: '' },
            ko: { content: '본문', description: '설명', title: '제목' },
          },
        },
      }),
    ).rejects.toThrow('draftConflict');
    expect(draftsQuery.update).not.toHaveBeenCalled();
  });

  it('들고 있던 초안이 사라졌으면(다른 창이 먼저 발행) 발행하지 않는다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const draftsQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesQuery = {
      eq: vi.fn().mockReturnThis(),
      insert: vi.fn(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { publish_at: '2026-03-10T09:00:00.000Z', visibility: 'public' },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
      update: vi.fn(),
    };
    const from = vi.fn((table: string) => {
      if (table === 'drafts') return draftsQuery;
      if (table === 'articles') return articlesQuery;
      throw new Error(`unexpected table: ${table}`);
    });
    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({ from } as never);

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        draftId: 'draft-1',
        expectedUpdatedAt: '2026-03-14T09:00:00.000Z',
        editorState: {
          dirty: true,
          slug: '',
          tags: [],
          translations: {
            en: { content: '', description: '', title: '' },
            fr: { content: '', description: '', title: '' },
            ja: { content: '', description: '', title: '' },
            ko: { content: '본문', description: '설명', title: '제목' },
          },
        },
        locale: 'ko',
        settings: {
          allowComments: true,
          githubUrl: '',
          publishAt: null,
          slug: 'old-window',
          thumbnailUrl: '',
          visibility: 'public',
          websiteUrl: '',
        },
      }),
    ).rejects.toThrow('draftConflict');
    expect(articlesQuery.update).not.toHaveBeenCalled();
    expect(articlesQuery.insert).not.toHaveBeenCalled();
    expect(from.mock.calls.map(([table]) => table).sort()).toEqual(['articles', 'drafts']);
  });

  it('아직 공개 전인 예약 article draft 저장은 변경한 publish_at으로 다시 저장한다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T00:00:00.000Z'));

    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-20T01:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const draftsUpdateQuery = {
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: 'draft-2',
          updated_at: '2026-03-14T10:00:00.000Z',
        },
        error: null,
      }),
      update: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') return articleReadQuery;
        if (table === 'tags') {
          return {
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
            select: vi.fn().mockReturnThis(),
          };
        }
        if (table === 'drafts') return draftsUpdateQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    await saveEditorDraftAction({
      contentId: 'article-2',
      contentType: 'article',
      draftId: 'draft-2',
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: '2026-03-22T01:00:00.000Z',
        slug: 'draft-slug',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
      state: {
        dirty: true,
        slug: '',
        tags: [],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
    });

    expect(draftsUpdateQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        publish_at: '2026-03-22T01:00:00.000Z',
      }),
    );
  });

  it('article draft를 공용 drafts 테이블에서 삭제한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'content_type' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn().mockReturnValue(draftsDeleteQuery),
    } as never);

    await deleteEditorDraftAction({
      contentType: 'article',
      draftId: 'draft-1',
      locale: 'ko',
    });

    expect(draftsDeleteQuery.eq).toHaveBeenNthCalledWith(1, 'id', 'draft-1');
    expect(draftsDeleteQuery.eq).toHaveBeenNthCalledWith(2, 'content_type', 'article');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/drafts');
  });

  it('article 지금 발행 후에는 공개 slug 경로로 이동한다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-14T06:15:00.000Z'));

    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-10T09:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const translationsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const translationsInsertQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const articleTagsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'id' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };
    const articleTranslationsFromCalls: string[] = [];

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') {
          return articleReadQuery.select.mock.calls.length === 0
            ? articleReadQuery
            : articlesUpdateQuery;
        }
        if (table === 'article_translations') {
          articleTranslationsFromCalls.push(table);
          return articleTranslationsFromCalls.length === 1
            ? translationsDeleteQuery
            : translationsInsertQuery;
        }
        if (table === 'article_tags') return articleTagsDeleteQuery;
        if (table === 'drafts') return draftsDeleteQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const result = await publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-1',
      editorState: {
        dirty: true,
        slug: '',
        tags: [],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: null,
        slug: 'published-article',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
    });

    expect(articlesUpdateQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        publish_at: '2026-03-10T09:00:00.000Z',
      }),
    );
    expect(articlesUpdateQuery.update.mock.calls[0]?.[0]).not.toHaveProperty('updated_at');
    expect(result).toEqual({ redirectPath: '/ko/articles/published-article' });
    expect(revalidatePath).toHaveBeenCalledWith('/ko/articles');
    expect(revalidatePath).toHaveBeenCalledWith('/en/articles');
    expect(revalidatePath).toHaveBeenCalledWith('/ko/articles/published-article');
    expect(revalidatePath).toHaveBeenCalledWith('/en/articles/published-article');
  });

  it('비공개 article 즉시 발행 수정 후에는 관리자 편집 경로로 이동한다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-14T06:15:00.000Z'));

    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-10T09:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const translationsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const translationsInsertQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const articleTagsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'id' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };
    const articleTranslationsFromCalls: string[] = [];

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') {
          return articleReadQuery.select.mock.calls.length === 0
            ? articleReadQuery
            : articlesUpdateQuery;
        }
        if (table === 'article_translations') {
          articleTranslationsFromCalls.push(table);
          return articleTranslationsFromCalls.length === 1
            ? translationsDeleteQuery
            : translationsInsertQuery;
        }
        if (table === 'article_tags') return articleTagsDeleteQuery;
        if (table === 'drafts') return draftsDeleteQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const result = await publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-4',
      editorState: {
        dirty: true,
        slug: '',
        tags: [],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: null,
        slug: 'published-article',
        thumbnailUrl: '',
        visibility: 'private',
        websiteUrl: '',
      },
    });

    expect(result).toEqual({ redirectPath: '/admin/articles/article-1/edit' });
  });

  it('아직 공개 전인 예약 article은 예약 발행 시각을 수정한 뒤 목록 경로로 이동한다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T00:00:00.000Z'));

    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-20T01:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const translationsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const translationsInsertQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const articleTagsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'id' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };
    const articleTranslationsFromCalls: string[] = [];

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') {
          return articleReadQuery.select.mock.calls.length === 0
            ? articleReadQuery
            : articlesUpdateQuery;
        }
        if (table === 'article_translations') {
          articleTranslationsFromCalls.push(table);
          return articleTranslationsFromCalls.length === 1
            ? translationsDeleteQuery
            : translationsInsertQuery;
        }
        if (table === 'article_tags') return articleTagsDeleteQuery;
        if (table === 'drafts') return draftsDeleteQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const result = await publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-2',
      editorState: {
        dirty: true,
        slug: '',
        tags: [],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: '2026-03-22T01:00:00.000Z',
        slug: 'scheduled-article',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
    });

    expect(articlesUpdateQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        publish_at: '2026-03-22T01:00:00.000Z',
      }),
    );
    expect(result).toEqual({ redirectPath: '/ko/articles' });
    expect(revalidatePath).toHaveBeenCalledWith('/ko/articles');
    expect(revalidatePath).toHaveBeenCalledWith('/ja/articles');
    expect(revalidatePath).toHaveBeenCalledWith('/ko/articles/scheduled-article');
  });

  it('발행 redirect locale은 입력값이 없으면 NEXT_LOCALE 쿠키를 따른다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-14T06:15:00.000Z'));

    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });
    vi.mocked(cookies).mockResolvedValue({
      get: vi.fn((name: string) => (name === 'NEXT_LOCALE' ? { value: 'ja' } : undefined)),
    } as never);

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-10T09:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const translationsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const translationsInsertQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const articleTagsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'id' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };
    const articleTranslationsFromCalls: string[] = [];

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') {
          return articleReadQuery.select.mock.calls.length === 0
            ? articleReadQuery
            : articlesUpdateQuery;
        }
        if (table === 'article_translations') {
          articleTranslationsFromCalls.push(table);
          return articleTranslationsFromCalls.length === 1
            ? translationsDeleteQuery
            : translationsInsertQuery;
        }
        if (table === 'article_tags') return articleTagsDeleteQuery;
        if (table === 'drafts') return draftsDeleteQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const result = await publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-1',
      editorState: {
        dirty: true,
        slug: '',
        tags: [],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: null,
        slug: 'published-article',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
    });

    expect(result).toEqual({ redirectPath: '/ja/articles/published-article' });
  });

  it('이미 등록된 article은 server action에서도 예약 발행 재설정을 거부한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-10T09:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') return articleReadQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        draftId: 'draft-1',
        editorState: {
          dirty: true,
          slug: '',
          tags: [],
          translations: {
            en: { content: '', description: '', title: '' },
            fr: { content: '', description: '', title: '' },
            ja: { content: '', description: '', title: '' },
            ko: { content: '본문', description: '설명', title: '제목' },
          },
        },
        locale: 'ko',
        settings: {
          allowComments: true,
          githubUrl: '',
          publishAt: '2026-03-20T01:00:00.000Z',
          slug: 'published-article',
          thumbnailUrl: '',
          visibility: 'public',
          websiteUrl: '',
        },
      }),
    ).rejects.toThrow(
      `__EDITOR_ERROR__:publishedContentCannotBeRescheduled:이미 공개된 글은 예약 발행으로 다시 전환할 수 없습니다.`,
    );
  });

  it('아직 공개 전인 예약 project는 예약 발행 시각을 수정한 뒤 목록 경로로 이동한다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T00:00:00.000Z'));

    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const projectReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          publish_at: '2026-03-20T01:00:00.000Z',
          visibility: 'public',
        },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const projectsUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const translationsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const translationsInsertQuery = {
      insert: vi.fn().mockResolvedValue({ error: null }),
    };
    const projectTechStacksDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'id' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };
    const projectTranslationsFromCalls: string[] = [];

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'projects') {
          return projectReadQuery.select.mock.calls.length === 0
            ? projectReadQuery
            : projectsUpdateQuery;
        }
        if (table === 'project_translations') {
          projectTranslationsFromCalls.push(table);
          return projectTranslationsFromCalls.length === 1
            ? translationsDeleteQuery
            : translationsInsertQuery;
        }
        if (table === 'project_tech_stacks') return projectTechStacksDeleteQuery;
        if (table === 'drafts') return draftsDeleteQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const result = await publishEditorContentAction({
      contentId: 'project-1',
      contentType: 'project',
      draftId: 'draft-3',
      editorState: {
        dirty: true,
        slug: '',
        tags: [],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      locale: 'ko',
      settings: {
        allowComments: false,
        githubUrl: '',
        publishAt: '2026-03-22T01:00:00.000Z',
        slug: 'scheduled-project',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
    });

    expect(projectsUpdateQuery.update).toHaveBeenCalledWith(
      expect.objectContaining({
        publish_at: '2026-03-22T01:00:00.000Z',
      }),
    );
    expect(projectsUpdateQuery.update.mock.calls[0]?.[0]).not.toHaveProperty('allow_comments');
    expect(result).toEqual({ redirectPath: '/ko/project' });
    expect(revalidatePath).toHaveBeenCalledWith('/ko/project');
    expect(revalidatePath).toHaveBeenCalledWith('/fr/project');
    expect(revalidatePath).toHaveBeenCalledWith('/ko/project/scheduled-project');
    expect(revalidatePath).toHaveBeenCalledWith('/ko');
    expect(revalidatePath).toHaveBeenCalledWith('/en');
  });

  it('resume draft를 전용 resume_drafts 테이블에서 삭제한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const resumeDraftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn().mockReturnValue(resumeDraftsDeleteQuery),
    } as never);

    await deleteEditorDraftAction({
      contentType: 'resume',
      draftId: 'resume-draft-1',
      locale: 'ko',
    });

    expect(resumeDraftsDeleteQuery.eq).toHaveBeenCalledWith('id', 'resume-draft-1');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/resume/edit');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/drafts');
  });

  it('다른 cache helper에는 영향 없이 draft 관련 경로만 갱신한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'content_type' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn().mockReturnValue(draftsDeleteQuery),
    } as never);

    await deleteEditorDraftAction({
      contentType: 'project',
      draftId: 'draft-2',
      locale: 'ko',
    });

    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('발행 전 확인 조회(초안 충돌, 기존 발행 상태, slug 중복, 태그 id)는 서로의 응답을 기다리지 않고 함께 시작해야 한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const slugCheck = createDeferred<Awaited<ReturnType<typeof checkSlugDuplicate>>>();
    const draftRead = createDeferred<{ data: { updated_at: string }; error: null }>();
    const articleRead = createDeferred<{
      data: { publish_at: string; visibility: string };
      error: null;
    }>();
    const tagsRead = createDeferred<{ data: { id: string; slug: string }[]; error: null }>();
    vi.mocked(checkSlugDuplicate).mockReturnValue(slugCheck.promise);

    const draftsReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => draftRead.promise),
      select: vi.fn().mockReturnThis(),
    };
    const draftsDeleteQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi
        .fn()
        .mockImplementation((column: string) =>
          column === 'updated_at' ? Promise.resolve({ error: null }) : draftsDeleteQuery,
        ),
    };
    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => articleRead.promise),
      select: vi.fn().mockReturnThis(),
    };
    const articlesUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn(() => tagsRead.promise),
      select: vi.fn().mockReturnThis(),
    };
    const deleteThenInsert = () => ({
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
      insert: vi.fn().mockResolvedValue({ error: null }),
    });
    const translationsQuery = deleteThenInsert();
    const articleTagsQuery = deleteThenInsert();

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'drafts') {
          return draftsReadQuery.select.mock.calls.length === 0
            ? draftsReadQuery
            : draftsDeleteQuery;
        }
        if (table === 'articles') {
          return articleReadQuery.select.mock.calls.length === 0
            ? articleReadQuery
            : articlesUpdateQuery;
        }
        if (table === 'tags') return tagsQuery;
        if (table === 'article_translations') return translationsQuery;
        if (table === 'article_tags') return articleTagsQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const publishPromise = publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      draftId: 'draft-1',
      editorState: {
        dirty: true,
        slug: '',
        tags: ['react'],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      expectedUpdatedAt: '2026-03-14T09:00:00.000Z',
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: null,
        slug: 'parallel-article',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
    });

    await vi.waitFor(() => {
      expect(draftsReadQuery.maybeSingle).toHaveBeenCalled();
      expect(articleReadQuery.maybeSingle).toHaveBeenCalled();
      expect(checkSlugDuplicate).toHaveBeenCalled();
      expect(tagsQuery.in).toHaveBeenCalled();
    });
    expect(articlesUpdateQuery.update).not.toHaveBeenCalled();

    draftRead.resolve({ data: { updated_at: '2026-03-14T09:00:00.000Z' }, error: null });
    articleRead.resolve({
      data: { publish_at: '2026-03-10T09:00:00.000Z', visibility: 'public' },
      error: null,
    });
    slugCheck.resolve({ data: { duplicate: false, source: null }, schemaMissing: false });
    tagsRead.resolve({ data: [{ id: 'tag-id-1', slug: 'react' }], error: null });

    await expect(publishPromise).resolves.toEqual({
      redirectPath: '/ko/articles/parallel-article',
    });
    expect(articleTagsQuery.insert).toHaveBeenCalledWith([
      { article_id: 'article-1', tag_id: 'tag-id-1' },
    ]);
  });

  it('태그 id 조회가 실패하면 본문, 번역, 태그를 하나도 쓰지 않고 발행 실패로 끝나야 한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { publish_at: '2026-03-10T09:00:00.000Z', visibility: 'public' },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn().mockResolvedValue({ data: null, error: { message: 'timeout' } }),
      select: vi.fn().mockReturnThis(),
    };
    const from = vi.fn((table: string) => {
      if (table === 'articles') return articleReadQuery;
      if (table === 'tags') return tagsQuery;
      throw new Error(`unexpected table: ${table}`);
    });
    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({ from } as never);

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        editorState: {
          dirty: true,
          slug: '',
          tags: ['react'],
          translations: {
            en: { content: '', description: '', title: '' },
            fr: { content: '', description: '', title: '' },
            ja: { content: '', description: '', title: '' },
            ko: { content: '본문', description: '설명', title: '제목' },
          },
        },
        locale: 'ko',
        settings: {
          allowComments: true,
          githubUrl: '',
          publishAt: null,
          slug: 'tag-lookup-failed',
          thumbnailUrl: '',
          visibility: 'public',
          websiteUrl: '',
        },
      }),
    ).rejects.toThrow('publishFailed');
    expect(from.mock.calls.map(([table]) => table).sort()).toEqual(['articles', 'tags']);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('draft 저장 전 조회(기존 발행 상태, 태그 id, 기존 초안 id)는 서로의 응답을 기다리지 않고 함께 시작해야 한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });

    const articleRead = createDeferred<{ data: null; error: null }>();
    const tagsRead = createDeferred<{ data: { id: string; slug: string }[]; error: null }>();
    const draftIdRead = createDeferred<{ data: never[]; error: null }>();

    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(() => articleRead.promise),
      select: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn(() => tagsRead.promise),
      select: vi.fn().mockReturnThis(),
    };
    const draftIdQuery = {
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn(() => draftIdRead.promise),
      order: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
    };
    const draftsInsertQuery = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: { id: 'draft-1', updated_at: '2026-03-14T10:00:00.000Z' },
        error: null,
      }),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') return articleReadQuery;
        if (table === 'tags') return tagsQuery;
        if (table === 'drafts') {
          return draftIdQuery.select.mock.calls.length === 0 ? draftIdQuery : draftsInsertQuery;
        }
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    const savePromise = saveEditorDraftAction({
      contentId: 'article-1',
      contentType: 'article',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: null,
        slug: 'draft-slug',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
      state: {
        dirty: true,
        slug: '',
        tags: ['react'],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
    });

    await vi.waitFor(() => {
      expect(articleReadQuery.maybeSingle).toHaveBeenCalled();
      expect(tagsQuery.in).toHaveBeenCalled();
      expect(draftIdQuery.limit).toHaveBeenCalled();
    });
    expect(draftsInsertQuery.insert).not.toHaveBeenCalled();

    articleRead.resolve({ data: null, error: null });
    tagsRead.resolve({ data: [{ id: 'tag-id-1', slug: 'react' }], error: null });
    draftIdRead.resolve({ data: [], error: null });

    await expect(savePromise).resolves.toEqual({
      draftId: 'draft-1',
      savedAt: '2026-03-14T10:00:00.000Z',
    });
    expect(draftsInsertQuery.insert).toHaveBeenCalledWith(
      expect.objectContaining({ tags: ['tag-id-1'] }),
    );
  });

  it('오래된 창에서 발행하면서 태그 id 조회도 실패하면, 재시도가 아니라 새로고침을 안내하는 draftConflict로 끝나야 한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const draftsQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { updated_at: '2026-03-14T10:00:00.000Z' },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { publish_at: '2026-03-10T09:00:00.000Z', visibility: 'public' },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
      update: vi.fn(),
    };
    const tagsQuery = {
      in: vi.fn().mockResolvedValue({ data: null, error: { message: 'timeout' } }),
      select: vi.fn().mockReturnThis(),
    };
    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'drafts') return draftsQuery;
        if (table === 'articles') return articlesQuery;
        if (table === 'tags') return tagsQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    await expect(
      publishEditorContentAction({
        contentId: 'article-1',
        contentType: 'article',
        draftId: 'draft-1',
        editorState: {
          dirty: true,
          slug: '',
          tags: ['react'],
          translations: {
            en: { content: '', description: '', title: '' },
            fr: { content: '', description: '', title: '' },
            ja: { content: '', description: '', title: '' },
            ko: { content: '본문', description: '설명', title: '제목' },
          },
        },
        expectedUpdatedAt: '2026-03-14T09:00:00.000Z',
        locale: 'ko',
        settings: {
          allowComments: true,
          githubUrl: '',
          publishAt: null,
          slug: 'stale-window',
          thumbnailUrl: '',
          visibility: 'public',
          websiteUrl: '',
        },
      }),
    ).rejects.toThrow('draftConflict');
    expect(articlesQuery.update).not.toHaveBeenCalled();
  });

  it('번역 동기화가 실패하면, 태그 동기화가 끝난 뒤에야 발행 실패를 알리고 초안은 지우지 않아야 한다', async () => {
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
    vi.mocked(checkSlugDuplicate).mockResolvedValue({
      data: { duplicate: false, source: null },
      schemaMissing: false,
    });

    const tagInsert = createDeferred<{ error: null }>();
    const articleReadQuery = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { publish_at: '2026-03-10T09:00:00.000Z', visibility: 'public' },
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const articlesUpdateQuery = {
      eq: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnThis(),
    };
    const tagsQuery = {
      in: vi.fn().mockResolvedValue({ data: [{ id: 'tag-id-1', slug: 'react' }], error: null }),
      select: vi.fn().mockReturnThis(),
    };
    const translationsQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
      insert: vi.fn().mockResolvedValue({ error: { message: 'insert failed' } }),
    };
    const articleTagsQuery = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
      insert: vi.fn(() => tagInsert.promise),
    };
    const draftsQuery = { delete: vi.fn() };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === 'articles') {
          return articleReadQuery.select.mock.calls.length === 0
            ? articleReadQuery
            : articlesUpdateQuery;
        }
        if (table === 'tags') return tagsQuery;
        if (table === 'article_translations') return translationsQuery;
        if (table === 'article_tags') return articleTagsQuery;
        if (table === 'drafts') return draftsQuery;
        throw new Error(`unexpected table: ${table}`);
      }),
    } as never);

    let settled = false;
    const publishPromise = publishEditorContentAction({
      contentId: 'article-1',
      contentType: 'article',
      editorState: {
        dirty: true,
        slug: '',
        tags: ['react'],
        translations: {
          en: { content: '', description: '', title: '' },
          fr: { content: '', description: '', title: '' },
          ja: { content: '', description: '', title: '' },
          ko: { content: '본문', description: '설명', title: '제목' },
        },
      },
      locale: 'ko',
      settings: {
        allowComments: true,
        githubUrl: '',
        publishAt: null,
        slug: 'sync-failed',
        thumbnailUrl: '',
        visibility: 'public',
        websiteUrl: '',
      },
    }).finally(() => {
      settled = true;
    });
    publishPromise.catch(() => undefined);

    await vi.waitFor(() => expect(articleTagsQuery.insert).toHaveBeenCalled());
    expect(settled).toBe(false);

    tagInsert.resolve({ error: null });

    await expect(publishPromise).rejects.toThrow('publishFailed');
    expect(draftsQuery.delete).not.toHaveBeenCalled();
  });
});

/**
 * 테스트가 직접 응답 시점을 정하는 promise를 만듭니다.
 *
 * @returns 대기 중인 promise와 그 promise를 이행시키는 함수입니다.
 */
const createDeferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(resolvePromise => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};
