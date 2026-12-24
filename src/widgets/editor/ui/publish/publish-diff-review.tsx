import React from 'react';
import { css, cva } from 'styled-system/css';

import type {
  PublishBodyLine,
  PublishDiff,
  PublishFieldChange,
} from '@/entities/editor/model/build-publish-diff';
import type { Locale } from '@/entities/editor/model/editor-types';

type PublishDiffReviewProps = {
  diff: PublishDiff;
};

const LOCALE_LABELS: Record<Locale, string> = {
  en: '영어',
  fr: '프랑스어',
  ja: '일본어',
  ko: '한국어',
};

/**
 * 이미 발행된 글을 다시 발행하기 전에, 발행본에서 무엇이 바뀌는지 보여 줍니다.
 *
 * @param props.diff 발행본과 지금 내용의 차이입니다.
 * @returns 설정, 태그, 언어별 제목·설명·본문 차이입니다.
 */
export const PublishDiffReview = ({ diff }: PublishDiffReviewProps) => {
  if (!diff.hasChanges) {
    return <p className={emptyClass}>발행본과 달라진 내용이 없어요.</p>;
  }

  const hasTagChanges = diff.tags.added.length > 0 || diff.tags.removed.length > 0;

  return (
    <div className={reviewClass}>
      {diff.settings.length > 0 || hasTagChanges ? (
        <section aria-labelledby="publish-diff-settings" className={sectionClass}>
          <h3 className={sectionTitleClass} id="publish-diff-settings">
            설정
          </h3>
          <FieldChanges changes={diff.settings} />
          {hasTagChanges ? (
            <dl className={fieldListClass}>
              <div className={fieldRowClass}>
                <dt className={fieldLabelClass}>태그</dt>
                <dd className={tagListClass}>
                  {diff.tags.removed.map(tag => (
                    <span className={tagClass({ kind: 'removed' })} key={`removed-${tag}`}>
                      <span className={srOnlyClass}>뺌 </span>
                      {tag}
                    </span>
                  ))}
                  {diff.tags.added.map(tag => (
                    <span className={tagClass({ kind: 'added' })} key={`added-${tag}`}>
                      <span className={srOnlyClass}>더함 </span>
                      {tag}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          ) : null}
        </section>
      ) : null}

      {diff.locales.map(localeDiff => (
        <section
          aria-labelledby={`publish-diff-${localeDiff.locale}`}
          className={sectionClass}
          key={localeDiff.locale}
        >
          <h3 className={sectionTitleClass} id={`publish-diff-${localeDiff.locale}`}>
            {LOCALE_LABELS[localeDiff.locale]}
          </h3>
          <FieldChanges changes={localeDiff.fields} />
          {localeDiff.body ? <BodyDiff lines={localeDiff.body} /> : null}
        </section>
      ))}
    </div>
  );
};

/**
 * 칸마다 전과 후를 한 줄씩 보여 줍니다.
 *
 * @param props.changes 바뀐 칸 목록입니다.
 * @returns 칸 이름과 전후 값 목록입니다. 바뀐 칸이 없으면 아무것도 그리지 않습니다.
 */
const FieldChanges = ({ changes }: { changes: PublishFieldChange[] }) =>
  changes.length > 0 ? (
    <dl className={fieldListClass}>
      {changes.map(change => (
        <div className={fieldRowClass} key={change.label}>
          <dt className={fieldLabelClass}>{change.label}</dt>
          <dd className={fieldValueClass}>
            <del className={beforeClass}>{change.before}</del>
            <span aria-hidden className={arrowClass}>
              →
            </span>
            <ins className={afterClass}>{change.after}</ins>
          </dd>
        </div>
      ))}
    </dl>
  ) : null;

/**
 * 본문을 줄 단위로 보여 줍니다. 더한 줄은 초록, 뺀 줄은 빨강이고 먼 같은 줄은 개수만 보입니다.
 *
 * @param props.lines 본문 비교 줄입니다.
 * @returns 본문 차이 블록입니다.
 */
const BodyDiff = ({ lines }: { lines: PublishBodyLine[] }) => (
  <div aria-label="본문 차이" className={bodyClass} role="group">
    {lines.map((line, index) =>
      line.kind === 'skipped' ? (
        <p className={skippedClass} key={index}>
          같은 줄 {line.count}개
        </p>
      ) : (
        <p className={lineClass({ kind: line.kind })} key={index}>
          <span aria-hidden className={markClass}>
            {line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' '}
          </span>
          {line.kind === 'same' ? null : (
            <span className={srOnlyClass}>{line.kind === 'added' ? '더한 줄 ' : '뺀 줄 '}</span>
          )}
          {line.text || ' '}
        </p>
      ),
    )}
  </div>
);

const reviewClass = css({ display: 'grid', gap: '8' });

const emptyClass = css({ m: '0', py: '10', color: 'muted', fontSize: 'sm', textAlign: 'center' });

const sectionClass = css({ display: 'grid', gap: '3', minWidth: '0' });

const sectionTitleClass = css({ m: '0', fontSize: 'sm', fontWeight: 'semibold' });

const fieldListClass = css({ display: 'grid', gap: '2', m: '0' });

const fieldRowClass = css({
  display: 'grid',
  gridTemplateColumns: '[6rem minmax(0, 1fr)]',
  gap: '3',
  fontSize: 'sm',
  _mobileLargeDown: { gridTemplateColumns: '1fr', gap: '1' },
});

const fieldLabelClass = css({ color: 'muted' });

const fieldValueClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  gap: '2',
  m: '0',
  minWidth: '0',
  overflowWrap: 'anywhere',
});

const beforeClass = css({ color: 'muted', textDecoration: 'line-through' });

const arrowClass = css({ color: 'muted' });

const afterClass = css({ textDecoration: 'none', fontWeight: 'medium' });

const tagListClass = css({ display: 'flex', flexWrap: 'wrap', gap: '2', m: '0' });

const tagClass = cva({
  base: { px: '2', borderRadius: 'md', fontSize: 'xs', lineHeight: '[1.75rem]' },
  variants: {
    kind: {
      added: { bg: '[color-mix(in srgb, var(--colors-success) 14%, transparent)]' },
      removed: {
        bg: '[color-mix(in srgb, var(--colors-error) 12%, transparent)]',
        textDecoration: 'line-through',
      },
    },
  },
});

const bodyClass = css({
  overflowX: 'auto',
  py: '2',
  borderRadius: 'lg',
  border: '[1px solid var(--colors-surface-strong)]',
  fontFamily: 'mono',
  fontSize: 'xs',
  lineHeight: '[1.6]',
});

const lineClass = cva({
  base: { display: 'flex', m: '0', pr: '3', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
  variants: {
    kind: {
      added: { bg: '[color-mix(in srgb, var(--colors-success) 14%, transparent)]' },
      removed: { bg: '[color-mix(in srgb, var(--colors-error) 12%, transparent)]' },
      same: { color: 'muted' },
    },
  },
});

const markClass = css({ flex: 'none', width: '6', textAlign: 'center', color: 'muted' });

const skippedClass = css({
  m: '0',
  px: '6',
  py: '1',
  color: 'muted',
  fontFamily: 'sans',
  bg: 'surfaceMuted',
});

const srOnlyClass = css({ srOnly: true });
