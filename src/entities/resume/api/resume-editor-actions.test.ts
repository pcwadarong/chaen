// @vitest-environment node

import { eq } from 'drizzle-orm';
import { revalidatePath, revalidateTag } from 'next/cache';
import { vi } from 'vitest';

import {
  publishResumeContentAction,
  saveResumeDraftAction,
} from '@/entities/resume/api/resume-editor-actions';
import type { ResumeEditorState } from '@/entities/resume/model/resume-editor.types';
import { RESUME_EDITOR_ERROR_MESSAGE } from '@/entities/resume/model/resume-editor-error';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { resumeContents, resumeDrafts } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(),
}));

const empty = { body: '', description: '', title: '' };

const createState = (ko = { body: '  본문  ', description: '설명', title: '  제목  ' }) =>
  ({
    contents: { en: { ...empty, title: 'Title' }, fr: empty, ja: empty, ko },
    dirty: true,
  }) satisfies ResumeEditorState;

const readContents = () =>
  testDatabase.database.select().from(resumeContents).orderBy(resumeContents.locale).all();
const readDrafts = () => testDatabase.database.select().from(resumeDrafts).all();

describe('resume-editor-actions', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
    vi.mocked(requireAdmin).mockResolvedValue({
      isAdmin: true,
      isAuthenticated: true,
      userEmail: 'admin@example.com',
      userId: 'admin-id',
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('saveResumeDraftAction', () => {
    it('creates a draft, then keeps saving into the latest draft with the trigger-updated time', async () => {
      const first = await saveResumeDraftAction({ state: createState() });
      testDatabase.sqlite.exec(
        `UPDATE resume_drafts SET updated_at = '2000-01-01T00:00:00.000Z' WHERE id = '${first.draftId}'`,
      );

      const second = await saveResumeDraftAction({ state: createState() });

      expect(second.draftId).toBe(first.draftId);
      const [draft] = await readDrafts();
      expect(second.savedAt).toBe(draft?.updatedAt);
      expect(String(second.savedAt) > '2000-01-01T00:00:00.000Z').toBe(true);
      expect(draft?.contents).toMatchObject({ ko: { title: '  제목  ' } });
      expect(revalidatePath).toHaveBeenCalledWith('/admin/drafts');
      expect(revalidatePath).toHaveBeenCalledWith('/admin/resume/edit');
    });

    it('fails instead of silently creating a new draft when the given draft is gone', async () => {
      await expect(
        saveResumeDraftAction({ draftId: 'deleted-draft', state: createState() }),
      ).rejects.toThrow(RESUME_EDITOR_ERROR_MESSAGE.draftSaveFailed);
      expect(await readDrafts()).toEqual([]);
    });
  });

  describe('publishResumeContentAction', () => {
    it('writes all four locales trimmed, removes the draft, and refreshes public resume pages', async () => {
      const { draftId } = await saveResumeDraftAction({ state: createState() });

      const result = await publishResumeContentAction({ draftId, state: createState() });

      expect(result).toEqual({ redirectPath: '/resume' });
      const rows = await readContents();
      expect(rows.map(row => row.locale)).toEqual(['en', 'fr', 'ja', 'ko']);
      expect(rows.find(row => row.locale === 'ko')).toMatchObject({ body: '본문', title: '제목' });
      expect(await readDrafts()).toEqual([]);
      expect(revalidateTag).toHaveBeenCalledWith('pdf-file-content:resume');
      expect(revalidatePath).toHaveBeenCalledWith('/ko/resume');
      expect(revalidatePath).toHaveBeenCalledWith('/fr/project');
    });

    it('overwrites an earlier publish instead of failing on the existing locales', async () => {
      await publishResumeContentAction({ state: createState() });
      await publishResumeContentAction({
        state: createState({ body: '새 본문', description: '', title: '새 제목' }),
      });

      expect((await readContents()).find(row => row.locale === 'ko')).toMatchObject({
        body: '새 본문',
        title: '새 제목',
      });
    });

    it('keeps other drafts when no draftId is given', async () => {
      await saveResumeDraftAction({ state: createState() });

      await publishResumeContentAction({ state: createState() });

      expect(await readDrafts()).toHaveLength(1);
    });

    it('rolls back the published content when removing the draft fails', async () => {
      await publishResumeContentAction({ state: createState() });
      const { draftId } = await saveResumeDraftAction({ state: createState() });
      testDatabase.sqlite.exec(
        `CREATE TRIGGER fail_draft_delete BEFORE DELETE ON resume_drafts BEGIN SELECT RAISE(ABORT, 'forced'); END;`,
      );
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await expect(
        publishResumeContentAction({
          draftId,
          state: createState({ body: '바뀐 본문', description: '', title: '바뀐 제목' }),
        }),
      ).rejects.toThrow(RESUME_EDITOR_ERROR_MESSAGE.publishFailed);

      expect((await readContents()).find(row => row.locale === 'ko')).toMatchObject({
        body: '본문',
        title: '제목',
      });
      expect(
        await testDatabase.database
          .select()
          .from(resumeDrafts)
          .where(eq(resumeDrafts.id, String(draftId))),
      ).toHaveLength(1);
    });

    it('rejects a publish without a Korean title before writing', async () => {
      await expect(
        publishResumeContentAction({
          state: createState({ body: '본문', description: '', title: '' }),
        }),
      ).rejects.toThrow(RESUME_EDITOR_ERROR_MESSAGE.missingKoTitle);
      expect(await readContents()).toEqual([]);
    });
  });
});
