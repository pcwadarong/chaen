// @vitest-environment node

import { vi } from 'vitest';

import { getResumeEditorSeed } from '@/entities/resume/api/resume-editor-read';
import { resumeContents, resumeDrafts } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const seedContent = () =>
  testDatabase.database.insert(resumeContents).values({
    body: '한국어 본문',
    description: '한국어 설명',
    locale: 'ko',
    title: '이력서',
    updatedAt: '2026-03-30T00:00:00.000Z',
  });

describe('resume-editor-read', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  it('returns the default seed when nothing is published yet', async () => {
    const result = await getResumeEditorSeed();

    expect(result.initialDraftId).toBeNull();
    expect(result.initialSavedAt).toBeNull();
    expect(result.initialContents.ko.title).toBe('박채원 (Park Chaewon)');
  });

  it('opens the latest draft over the published content', async () => {
    await seedContent();
    await testDatabase.database.insert(resumeDrafts).values([
      {
        contents: { ko: { body: '옛 초안', description: '', title: '옛 초안' } },
        id: 'old',
        updatedAt: '2026-04-01T00:00:00.000Z',
      },
      {
        contents: { ko: { body: '새 초안', description: '', title: '새 초안' } },
        id: 'new',
        updatedAt: '2026-04-02T00:00:00.000Z',
      },
    ]);

    const latest = await getResumeEditorSeed();
    const chosen = await getResumeEditorSeed({ draftId: 'old' });

    expect(latest.initialDraftId).toBe('new');
    expect(latest.initialContents.ko.title).toBe('새 초안');
    expect(chosen.initialDraftId).toBe('old');
    expect(chosen.initialContents.ko.title).toBe('옛 초안');
  });

  it('keeps the published content when reading drafts fails', async () => {
    await seedContent();
    testDatabase.sqlite.exec('DROP TABLE resume_drafts');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await getResumeEditorSeed();

    expect(result.initialDraftId).toBeNull();
    expect(result.initialContents.ko.title).toBe('이력서');
    expect(result.initialSavedAt).toBe('2026-03-30T00:00:00.000Z');
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
