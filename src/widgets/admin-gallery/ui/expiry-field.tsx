'use client';

import React from 'react';
import { css } from 'styled-system/css';

import { isTicketExpired } from '@/entities/gallery/lib/ticket-expiry';
import type { GalleryTicketSettings } from '@/entities/gallery/model/schema';
import { getKoreanDate } from '@/features/manage-gallery/model/ticket-status';
import { formatExpiry, formatExpiryTime } from '@/widgets/admin-gallery/model/describe-ticket';
import { fieldClass, fieldLabelClass, hintClass } from '@/widgets/admin-gallery/ui/field-styles';
import { Segmented } from '@/widgets/admin-gallery/ui/segmented';

export type ExpiryValue = Pick<GalleryTicketSettings, 'expiresOn' | 'expiresTime'>;

type ExpiryFieldProps = { onChange: (value: ExpiryValue) => void; value: ExpiryValue };

const EXPIRY_PRESETS = [
  { days: 7, label: '1주', value: '7' },
  { days: 30, label: '1달', value: '30' },
  { days: 90, label: '3달', value: '90' },
] as const;

type PresetValue = (typeof EXPIRY_PRESETS)[number]['value'] | 'none';

/**
 * 코드의 기한을 고릅니다. 날짜와 시간 글자가 곧 달력과 시계를 여는 버튼입니다.
 */
export const ExpiryField = ({ onChange, value }: ExpiryFieldProps) => {
  const { expiresOn, expiresTime } = value;
  const preset: PresetValue | null =
    expiresOn === null
      ? 'none'
      : (EXPIRY_PRESETS.find(({ days }) => getKoreanDate(days) === expiresOn)?.value ?? null);

  return (
    <div className={fieldClass}>
      <span className={fieldLabelClass}>기한</span>
      <Segmented
        isFull
        label="기한"
        onChange={next =>
          onChange(
            next === 'none'
              ? { expiresOn: null, expiresTime: null }
              : { expiresOn: getKoreanDate(Number(next)), expiresTime },
          )
        }
        options={[
          ...EXPIRY_PRESETS.map(({ label, value: presetValue }) => ({ label, value: presetValue })),
          { ariaLabel: '무기한', label: '∞', value: 'none' },
        ]}
        value={preset}
      />
      <div className={lineClass}>
        <label className={pickerClass}>
          <span>{expiresOn ? formatExpiry(expiresOn) : '기한 없음'}</span>
          <input
            aria-label="만료일"
            className={inputClass}
            onChange={event =>
              onChange({
                expiresOn: event.target.value || null,
                expiresTime: event.target.value ? expiresTime : null,
              })
            }
            onClick={event => event.currentTarget.showPicker?.()}
            type="date"
            value={expiresOn ?? ''}
          />
        </label>
        {expiresOn ? (
          <>
            <label className={pickerClass}>
              <span>{expiresTime ? formatExpiryTime(expiresTime) : '밤'}</span>
              <input
                aria-label="만료 시간"
                className={inputClass}
                onChange={event => onChange({ expiresOn, expiresTime: event.target.value || null })}
                onClick={event => event.currentTarget.showPicker?.()}
                type="time"
                value={expiresTime ?? ''}
              />
            </label>
            <span>까지</span>
            {expiresTime ? (
              <button
                className={clearClass}
                onClick={() => onChange({ expiresOn, expiresTime: null })}
                type="button"
              >
                시간 빼기
              </button>
            ) : null}
          </>
        ) : null}
      </div>
      {isTicketExpired(value) ? <p className={hintClass}>이미 지난 시간이에요</p> : null}
    </div>
  );
};

const lineClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '2',
  minHeight: '8',
  color: 'muted',
  fontSize: 'sm',
});

const pickerClass = css({
  position: 'relative',
  py: '1',
  color: 'text',
  textDecoration: '[underline dotted]',
  textUnderlineOffset: '[0.25em]',
  cursor: 'pointer',
  _focusWithin: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const inputClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  opacity: '0',
  cursor: 'pointer',
});

const clearClass = css({
  ml: 'auto',
  minHeight: '8',
  cursor: 'pointer',
  '@media (hover: hover)': { _hover: { color: 'text' } },
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});
