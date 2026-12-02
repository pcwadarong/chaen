'use client';

import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryArtworkText } from '@/entities/gallery/model/schema';
import {
  getLocalizedText,
  setLocalizedText,
  WORK_LOCALES,
} from '@/features/manage-gallery/model/work-text';
import { ChevronRightIcon } from '@/shared/ui/icons/app-icons';

type WorkTextFieldsProps = {
  /** 사진을 옮기는 동안처럼 작품 id가 바뀌는 중에는 고칠 수 없습니다. 고친 글이 옛 id에 남습니다. */
  disabled?: boolean;
  onChange: (text: GalleryArtworkText) => void;
  text: GalleryArtworkText;
};

/**
 * 제목과 설명을 고칩니다. 한국어만 먼저 보여주고 나머지 언어는 접어 둡니다.
 * 비워둔 언어에는 방문자에게 대신 보이는 한국어를 흐리게 보여줍니다.
 */
export const WorkTextFields = ({ disabled = false, onChange, text }: WorkTextFieldsProps) => (
  <>
    <LocaleFields
      disabled={disabled}
      locales={WORK_LOCALES.slice(0, 1)}
      onChange={onChange}
      text={text}
    />
    <details className={detailsClass}>
      <summary className={moreClass}>
        다른 언어
        <ChevronRightIcon aria-hidden color="current" size="sm" />
      </summary>
      <LocaleFields
        disabled={disabled}
        locales={WORK_LOCALES.slice(1)}
        onChange={onChange}
        text={text}
      />
    </details>
  </>
);

type LocaleFieldsProps = WorkTextFieldsProps & {
  locales: readonly (typeof WORK_LOCALES)[number][];
};

/**
 * 언어마다 제목과 설명을 적는 칸입니다.
 */
const LocaleFields = ({ disabled, locales, onChange, text }: LocaleFieldsProps) => (
  <div className={boxClass}>
    {locales.map(locale => {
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
              disabled={disabled}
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
              disabled={disabled}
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

const detailsClass = css({ '&[open] > summary svg': { rotate: '[90deg]' } });

const moreClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '1',
  minHeight: '10',
  color: 'muted',
  fontSize: 'sm',
  listStyle: 'none',
  cursor: 'pointer',
  '&::-webkit-details-marker': { display: 'none' },
  '& svg': { transition: '[rotate 160ms ease-out]', _motionReduce: { transition: '[none]' } },
  '@media (hover: hover)': { _hover: { color: 'text' } },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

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
