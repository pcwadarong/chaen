import { describe, expect, it } from 'vitest';

import {
  buildPublishDiff,
  type PublishedSnapshot,
} from '@/entities/editor/model/build-publish-diff';
import type { Locale, TranslationField } from '@/entities/editor/model/editor-types';

const emptyTranslation: TranslationField = { content: '', description: '', title: '' };

const createSnapshot = (
  overrides: Partial<Record<Locale, TranslationField>> = {},
  tags: string[] = ['react'],
): PublishedSnapshot => ({
  settings: {
    allowComments: true,
    githubUrl: '',
    publishAt: '2026-12-01T00:00:00.000Z',
    slug: 'hello',
    thumbnailUrl: '',
    visibility: 'public',
    websiteUrl: '',
  },
  tags,
  translations: {
    en: emptyTranslation,
    fr: emptyTranslation,
    ja: emptyTranslation,
    ko: { content: '첫 줄\n둘째 줄', description: '설명', title: '제목' },
    ...overrides,
  },
});

describe('buildPublishDiff', () => {
  it('발행본과 같으면 바뀐 것이 없다고 알려야 한다', () => {
    const published = createSnapshot();

    expect(buildPublishDiff(published, published).hasChanges).toBe(false);
  });

  it('예약 시각만 다르면 바뀐 것으로 보지 않아야 한다', () => {
    const published = createSnapshot();
    const current = { ...published, settings: { ...published.settings, publishAt: null } };

    expect(buildPublishDiff(published, current).hasChanges).toBe(false);
  });

  it('바뀐 설정과 제목은 전후 값을, 태그는 더하고 뺀 것을 보여야 한다', () => {
    const published = createSnapshot();
    const current = createSnapshot(
      { ko: { content: '첫 줄\n둘째 줄', description: '설명', title: '새 제목' } },
      ['react-query'],
    );

    current.settings = { ...current.settings, visibility: 'private' };

    const diff = buildPublishDiff(published, current);

    expect(diff.settings).toEqual([{ after: '비공개', before: '공개', label: '공개 범위' }]);
    expect(diff.tags).toEqual({ added: ['react-query'], removed: ['react'] });
    expect(diff.locales).toEqual([
      { body: null, fields: [{ after: '새 제목', before: '제목', label: '제목' }], locale: 'ko' },
    ]);
  });

  it('처음 채운 언어는 빈 값에서 바뀐 것으로 보여야 한다', () => {
    const diff = buildPublishDiff(
      createSnapshot(),
      createSnapshot({ en: { content: 'Hello', description: '', title: 'Title' } }),
    );

    expect(diff.locales.map(locale => locale.locale)).toEqual(['en']);
    expect(diff.locales[0]?.fields[0]).toEqual({ after: 'Title', before: '(없음)', label: '제목' });
    expect(diff.locales[0]?.body).toEqual([{ kind: 'added', text: 'Hello' }]);
  });

  it('본문은 바뀐 줄 앞뒤 두 줄만 남기고 먼 같은 줄은 개수로 줄여야 한다', () => {
    const lines = Array.from({ length: 10 }, (_, index) => `줄 ${index + 1}`);
    const changed = lines.map(line => (line === '줄 8' ? '줄 8 고침' : line));
    const diff = buildPublishDiff(
      createSnapshot({ ko: { content: lines.join('\n'), description: '', title: '' } }),
      createSnapshot({ ko: { content: changed.join('\n'), description: '', title: '' } }),
    );

    expect(diff.locales[0]?.body).toEqual([
      { count: 5, kind: 'skipped' },
      { kind: 'same', text: '줄 6' },
      { kind: 'same', text: '줄 7' },
      { kind: 'removed', text: '줄 8' },
      { kind: 'added', text: '줄 8 고침' },
      { kind: 'same', text: '줄 9' },
      { kind: 'same', text: '줄 10' },
    ]);
  });

  it('줄바꿈 문자만 다른 본문은 같은 본문으로 봐야 한다', () => {
    const diff = buildPublishDiff(
      createSnapshot(),
      createSnapshot({ ko: { content: '첫 줄\r\n둘째 줄', description: '설명', title: '제목' } }),
    );

    expect(diff.hasChanges).toBe(false);
  });
});
