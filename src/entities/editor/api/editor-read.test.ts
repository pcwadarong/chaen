import { getEditorDraftSummaries, getEditorSeed } from '@/entities/editor/api/editor-read';
import { createOptionalServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

vi.mock('@/shared/lib/supabase/service-role', () => ({
  createOptionalServiceRoleSupabaseClient: vi.fn(),
}));

describe('editor-read', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('article/project draft와 resume_drafts를 합쳐 최신순으로 반환한다', async () => {
    const draftsQuery = {
      from: vi.fn(),
      order: vi.fn().mockResolvedValue({
        data: [
          {
            content_id: 'article-1',
            content_type: 'article',
            id: 'draft-1',
            title: { ko: '아티클 초안' },
            updated_at: '2026-03-12T10:00:00.000Z',
          },
        ],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const resumeDraftsQuery = {
      from: vi.fn(),
      order: vi.fn().mockResolvedValue({
        data: [
          {
            id: 'resume-draft-1',
            title: '이력서 초안',
            updated_at: '2026-03-13T09:00:00.000Z',
          },
        ],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi
        .fn()
        .mockImplementation((table: string) =>
          table === 'drafts' ? draftsQuery : resumeDraftsQuery,
        ),
    } as never);

    await expect(getEditorDraftSummaries()).resolves.toEqual([
      {
        contentId: null,
        contentType: 'resume',
        id: 'resume-draft-1',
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
    ]);
  });

  it('resume_drafts의 한국어 제목이 없으면 기본 제목을 사용한다', async () => {
    const draftsQuery = {
      from: vi.fn(),
      order: vi.fn().mockResolvedValue({
        data: [],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };
    const resumeDraftsQuery = {
      from: vi.fn(),
      order: vi.fn().mockResolvedValue({
        data: [
          {
            id: 'resume-draft-1',
            title: '   ',
            updated_at: '2026-03-13T09:00:00.000Z',
          },
        ],
        error: null,
      }),
      select: vi.fn().mockReturnThis(),
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: vi
        .fn()
        .mockImplementation((table: string) =>
          table === 'drafts' ? draftsQuery : resumeDraftsQuery,
        ),
    } as never);

    await expect(getEditorDraftSummaries()).resolves.toEqual([
      {
        contentId: null,
        contentType: 'resume',
        id: 'resume-draft-1',
        title: '(제목 없음)',
        updatedAt: '2026-03-13T09:00:00.000Z',
      },
    ]);
  });

  it('임시저장 목록을 조회할 때, 이력서는 본문을 받지 않고 한국어 제목만 받아야 한다', async () => {
    const select = vi.fn().mockReturnThis();

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: () => ({ order: vi.fn().mockResolvedValue({ data: [], error: null }), select }),
    } as never);

    await getEditorDraftSummaries();

    expect(select).toHaveBeenCalledWith('id,title:contents->ko->>title,updated_at');
  });

  it('글을 열 때, 글과 번역과 태그와 임시저장은 서로의 응답을 기다리지 않고 함께 조회되어야 한다', async () => {
    const requested: string[] = [];
    const releases: (() => void)[] = [];
    /** 풀어줄 때까지 응답하지 않는 조회입니다. */
    const createPendingQuery = (table: string) => {
      const pending = new Promise(resolve => {
        releases.push(() => resolve({ data: table === 'articles' ? null : [], error: null }));
      });
      const query: Record<string, unknown> = { then: pending.then.bind(pending) };
      ['eq', 'limit', 'maybeSingle', 'order', 'select'].forEach(method => {
        query[method] = () => query;
      });
      requested.push(table);

      return query;
    };

    vi.mocked(createOptionalServiceRoleSupabaseClient).mockReturnValue({
      from: createPendingQuery,
    } as never);

    const result = getEditorSeed({ contentId: 'article-1', contentType: 'article' });
    await Promise.resolve();

    expect(requested.sort()).toEqual([
      'article_tags',
      'article_translations',
      'articles',
      'drafts',
    ]);

    releases.forEach(release => release());
    await expect(result).resolves.toBeNull();
  });
});
