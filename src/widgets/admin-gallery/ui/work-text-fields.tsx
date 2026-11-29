'use client';

import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryArtworkText } from '@/entities/gallery/model/schema';
import {
  getLocalizedText,
  setLocalizedText,
  WORK_LOCALES,
} from '@/features/manage-gallery/model/work-text';

type WorkTextFieldsProps = {
  onChange: (text: GalleryArtworkText) => void;
  text: GalleryArtworkText;
};

/**
 * 네 언어의 제목과 설명을 한 상자에서 바로 고칩니다.
 * 비워둔 언어에는 방문자에게 대신 보이는 한국어를 흐리게 보여줍니다.
 */
export const WorkTextFields = ({ onChange, text }: WorkTextFieldsProps) => (
  <div className={boxClass}>
    {WORK_LOCALES.map(locale => {
      const value = getLocalizedText(text, locale);
      const isKorean = locale === 'ko';

      return (
        <div className={rowClass} key={locale}>
          <span aria-hidden className={localeClass}>
            {locale.toUpperCase()}
          </span>
          <div className={inputsClass} lang={locale}>
            <input
              aria-label={`${locale.toUpperCase()} 제목`}
              className={titleClass}
              maxLength={120}
              onChange={event =>
                onChange(setLocalizedText(text, locale, { ...value, title: event.target.value }))
              }
              placeholder={(isKorean ? '' : text.title) || '제목'}
              value={value.title}
            />
            <textarea
              aria-label={`${locale.toUpperCase()} 설명`}
              className={descriptionClass}
              maxLength={2000}
              onChange={event =>
                onChange(
                  setLocalizedText(text, locale, { ...value, description: event.target.value }),
                )
              }
              placeholder={(isKorean ? '' : text.description) || '설명'}
              rows={1}
              value={value.description}
            />
          </div>
        </div>
      );
    })}
  </div>
);

const boxClass = css({
  overflow: 'hidden',
  borderRadius: 'xl',
  border: '[1px solid var(--colors-border)]',
});

const rowClass = css({
  display: 'grid',
  gridTemplateColumns: '[2.75rem minmax(0, 1fr)]',
  py: '2.5',
  pr: '3',
  fontSize: 'sm',
  lineHeight: 'normal',
  borderBottom: '[1px solid var(--colors-border)]',
  _last: { borderBottom: 'none' },
  _focusWithin: { background: 'surfaceMuted' },
});

const localeClass = css({
  pl: '3.5',
  pt: '0.5',
  color: 'muted',
  fontSize: 'xs',
  fontWeight: 'semibold',
});

const inputsClass = css({
  display: 'grid',
  minWidth: '0',
  '& > *': {
    width: 'full',
    background: 'transparent',
    border: 'none',
    borderRadius: 'xs',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
    // iOS는 16px보다 작은 입력에 초점이 가면 화면을 확대합니다.
    '@media (pointer: coarse)': { fontSize: 'md' },
    _placeholder: { color: 'muted', opacity: '0.7' },
  },
});

const titleClass = css({ fontWeight: 'semibold', _placeholder: { fontWeight: 'normal' } });

const descriptionClass = css({
  display: 'block',
  resize: 'none',
  fieldSizing: '[content]',
  minHeight: '[1lh]',
  maxHeight: '[14lh]',
});
