/* @vitest-environment node */

import { getLocalizedText, setLocalizedText } from '@/features/manage-gallery/model/work-text';

const text = { description: '설명', period: '2026', title: '제목', translations: {} };

describe('work-text', () => {
  it('한국어를 고치면, 바깥 값만 바뀌고 기간은 그대로여야 한다', () => {
    expect(setLocalizedText(text, 'ko', { description: '', title: '새 제목' })).toEqual({
      ...text,
      description: '',
      title: '새 제목',
    });
  });

  it('번역이 없는 언어이면, 한국어를 대신 채우지 않고 빈 값이어야 한다', () => {
    expect(getLocalizedText(text, 'en')).toEqual({ description: '', title: '' });
  });

  it('번역을 모두 비우면, 한국어가 대신 보이도록 번역을 지워야 한다', () => {
    const translated = setLocalizedText(text, 'en', { description: '', title: 'Title' });

    expect(translated.translations).toEqual({ en: { description: '', title: 'Title' } });
    expect(setLocalizedText(translated, 'en', { description: '', title: '' })).toEqual(text);
  });
});
