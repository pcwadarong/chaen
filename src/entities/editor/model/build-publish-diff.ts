import { diffLines } from 'diff';

import {
  EDITOR_LOCALES,
  type Locale,
  type PublishSettings,
  type TranslationField,
} from '@/entities/editor/model/editor-types';
import { normalizeHttpUrl } from '@/shared/lib/url/normalize-http-url';

/** 이미 발행된 글의 지금 모습입니다. 임시저장을 덮어쓰기 전에 읽은 값입니다. */
export type PublishedSnapshot = {
  settings: PublishSettings;
  tags: string[];
  translations: Record<Locale, TranslationField>;
};

/** 한 칸의 전과 후입니다. */
export type PublishFieldChange = { after: string; before: string; label: string };

/** 본문 비교의 한 줄입니다. 바뀌지 않은 긴 구간은 `skipped`로 줄여 셉니다. */
export type PublishBodyLine =
  | { kind: 'added' | 'removed' | 'same'; text: string }
  | { count: number; kind: 'skipped' };

/** 언어 하나에서 바뀐 것입니다. 본문이 같으면 `body`가 null입니다. */
export type PublishLocaleDiff = {
  body: PublishBodyLine[] | null;
  fields: PublishFieldChange[];
  locale: Locale;
};

export type PublishDiff = {
  hasChanges: boolean;
  /** 바뀐 것이 있는 언어만 담습니다. */
  locales: PublishLocaleDiff[];
  settings: PublishFieldChange[];
  tags: { added: string[]; removed: string[] };
};

/** 바뀐 줄 앞뒤로 함께 보여 줄 같은 줄 수입니다. */
const CONTEXT_LINES = 2;
/**
 * 줄 비교가 따라갈 최대 편집 거리입니다. 넘으면 비교를 멈추고 본문 전체를 바뀐 것으로 보여 줍니다.
 * 수천 줄을 통째로 바꾸면 비교에 몇 초가 걸려 화면이 멈추기 때문입니다.
 */
const MAX_BODY_EDIT_LENGTH = 1000;
const EMPTY_VALUE = '(없음)';
const IMMEDIATE_LABEL = '바로 발행';

type Current = {
  settings: PublishSettings;
  tags: string[];
  translations: Record<Locale, TranslationField>;
};

type BuildPublishDiffOptions = {
  /** 예약 시각도 비교할지입니다. 아직 공개 전이라 예약을 바꿀 수 있는 글에서만 켭니다. */
  compareSchedule?: boolean;
};

/**
 * 발행본과 지금 고친 내용을 비교해 발행 전에 보여 줄 차이를 만듭니다.
 *
 * 예약 시각은 `compareSchedule`일 때만 비교합니다. 이미 공개된 글은 예약을 잠가 늘 "바로 발행"이라,
 * 값이 달라 보여도 실제로 바뀌지 않습니다.
 *
 * @param published 발행된 글의 설정, 태그, 언어별 내용입니다.
 * @param current 발행하려는 설정, 태그, 언어별 내용입니다.
 * @param options 예약 시각을 비교할지입니다.
 * @returns 설정, 태그, 언어별 차이와 바뀐 것이 있는지입니다.
 */
export const buildPublishDiff = (
  published: PublishedSnapshot,
  current: Current,
  { compareSchedule = false }: BuildPublishDiffOptions = {},
): PublishDiff => {
  const settings = [
    ...compareSettings(published.settings, current.settings),
    ...(compareSchedule ? compareScheduleTime(published.settings, current.settings) : []),
  ];
  const tags = compareTags(published.tags, current.tags);
  const locales = EDITOR_LOCALES.map(locale =>
    compareLocale(locale, published.translations[locale], current.translations[locale]),
  ).filter(diff => diff.fields.length > 0 || diff.body !== null);

  return {
    hasChanges:
      settings.length > 0 || tags.added.length > 0 || tags.removed.length > 0 || locales.length > 0,
    locales,
    settings,
    tags,
  };
};

/**
 * 발행 설정에서 바뀐 칸만 고릅니다.
 *
 * @param before 발행된 설정입니다.
 * @param after 발행하려는 설정입니다.
 * @returns 바뀐 칸의 전과 후입니다.
 */
const compareSettings = (before: PublishSettings, after: PublishSettings) => {
  const fields: [string, (settings: PublishSettings) => string][] = [
    ['주소', settings => settings.slug],
    ['공개 범위', settings => (settings.visibility === 'private' ? '비공개' : '공개')],
    ['썸네일', settings => settings.thumbnailUrl],
    ['댓글', settings => (settings.allowComments ? '허용' : '막음')],
    ['웹사이트', settings => normalizeLink(settings.websiteUrl)],
    ['GitHub', settings => normalizeLink(settings.githubUrl)],
  ];

  return fields.flatMap(([label, read]) => changeOf(label, read(before), read(after)));
};

/**
 * 태그에서 더한 것과 뺀 것을 나눕니다.
 *
 * @param before 발행된 태그입니다.
 * @param after 발행하려는 태그입니다.
 * @returns 더한 태그와 뺀 태그입니다.
 */
const compareTags = (before: string[], after: string[]) => ({
  added: after.filter(tag => !before.includes(tag)),
  removed: before.filter(tag => !after.includes(tag)),
});

/**
 * 언어 하나의 제목, 설명, 본문을 비교합니다.
 *
 * @param locale 비교할 언어입니다.
 * @param before 발행된 내용입니다. 그 언어로 발행한 적이 없으면 비어 있습니다.
 * @param after 발행하려는 내용입니다.
 * @returns 바뀐 칸과 본문 줄 비교입니다.
 */
const compareLocale = (
  locale: Locale,
  before: TranslationField | undefined,
  after: TranslationField | undefined,
): PublishLocaleDiff => {
  const fields = [
    ...changeOf('제목', before?.title ?? '', after?.title ?? ''),
    ...changeOf('설명', before?.description ?? '', after?.description ?? ''),
    ...changeOf(
      '다운로드 버튼 문구',
      before?.download_button_label ?? '',
      after?.download_button_label ?? '',
    ),
  ];
  const beforeBody = normalizeNewlines(before?.content ?? '');
  const afterBody = normalizeNewlines(after?.content ?? '');

  return {
    body: beforeBody === afterBody ? null : compareBody(beforeBody, afterBody),
    fields,
    locale,
  };
};

/**
 * 본문을 줄 단위로 비교하고, 바뀐 줄에서 먼 같은 줄은 개수만 남깁니다.
 *
 * @param before 발행된 본문입니다.
 * @param after 발행하려는 본문입니다.
 * @returns 화면에 그릴 줄 목록입니다.
 */
const compareBody = (before: string, after: string): PublishBodyLine[] => {
  const parts = diffLines(before, after, { maxEditLength: MAX_BODY_EDIT_LENGTH }) ?? [
    { added: false, removed: true, value: before },
    { added: true, removed: false, value: after },
  ];
  const lines = parts
    .filter(part => part.value !== '')
    .flatMap(part => {
      const kind = part.added ? 'added' : part.removed ? 'removed' : 'same';

      return splitLines(part.value).map(text => ({ kind, text }) as const);
    });
  const isNearChange = lines.map((_, index) =>
    lines
      .slice(Math.max(0, index - CONTEXT_LINES), index + CONTEXT_LINES + 1)
      .some(line => line.kind !== 'same'),
  );
  const result: PublishBodyLine[] = [];

  lines.forEach((line, index) => {
    if (line.kind !== 'same' || isNearChange[index]) {
      result.push(line);
      return;
    }

    const last = result.at(-1);

    if (last?.kind === 'skipped') last.count += 1;
    else result.push({ count: 1, kind: 'skipped' });
  });

  return result;
};

/**
 * 값이 다르면 전후를 담은 한 칸을, 같으면 빈 배열을 돌려줍니다.
 *
 * @param label 화면에 보일 칸 이름입니다.
 * @param before 전 값입니다.
 * @param after 후 값입니다.
 * @returns 0개 또는 1개의 변경입니다.
 */
const changeOf = (label: string, before: string, after: string): PublishFieldChange[] =>
  before.trim() === after.trim()
    ? []
    : [{ after: after.trim() || EMPTY_VALUE, before: before.trim() || EMPTY_VALUE, label }];

/**
 * 윈도우 줄바꿈을 맞춰, 줄바꿈 문자만 다른 줄이 바뀐 줄로 보이지 않게 합니다.
 *
 * @param text 본문입니다.
 * @returns `\n`만 쓰는 본문입니다.
 */
const normalizeNewlines = (text: string) => text.replace(/\r\n?/g, '\n');

/**
 * diff 조각을 줄로 나눕니다. 조각 끝의 줄바꿈이 빈 줄을 하나 더 만들지 않게 뗍니다.
 *
 * @param value diff 조각의 글입니다.
 * @returns 줄 목록입니다.
 */
const splitLines = (value: string) => value.replace(/\n$/, '').split('\n');

/**
 * 링크를 저장할 때와 같은 방식으로 맞춰, 끝의 `/`처럼 저장하면 사라질 차이를 바뀐 것으로 보지 않게 합니다.
 *
 * @param url 입력한 링크입니다.
 * @returns 맞춘 링크입니다. 링크로 읽을 수 없으면 입력을 그대로 돌려줍니다.
 */
const normalizeLink = (url: string) => normalizeHttpUrl(url) ?? url;

/**
 * 예약 시각을 시각 값으로 비교합니다. 표시 글로 비교하면 서머타임이 끝나는 날처럼 다른 시각이 같은 현지 시각으로 보일 때 변경을 놓칩니다.
 *
 * @param before 발행된 설정입니다.
 * @param after 발행하려는 설정입니다.
 * @returns 0개 또는 1개의 변경입니다.
 */
const compareScheduleTime = (
  before: PublishSettings,
  after: PublishSettings,
): PublishFieldChange[] =>
  toScheduleKey(before.publishAt) === toScheduleKey(after.publishAt)
    ? []
    : [
        {
          after: formatSchedule(after.publishAt),
          before: formatSchedule(before.publishAt),
          label: '예약 시각',
        },
      ];

/**
 * 예약 시각을 비교용 값으로 바꿉니다. 같은 시각을 다른 표기로 적어도 같은 값이 나옵니다.
 *
 * @param publishAt 예약 시각입니다. 없으면 바로 발행입니다.
 * @returns 밀리초 시각, 읽을 수 없으면 원문, 바로 발행이면 null입니다.
 */
const toScheduleKey = (publishAt: string | null) => {
  if (!publishAt) return null;

  const time = new Date(publishAt).getTime();

  return Number.isNaN(time) ? publishAt : time;
};

/**
 * 예약 시각을 보여 줄 글로 바꿉니다.
 *
 * @param publishAt 예약 시각입니다. 없으면 바로 발행입니다.
 * @returns 이 기기 시간대로 적은 시각, 또는 "바로 발행"입니다.
 */
const formatSchedule = (publishAt: string | null) => {
  if (!publishAt) return IMMEDIATE_LABEL;

  const date = new Date(publishAt);

  return Number.isNaN(date.getTime())
    ? publishAt
    : date.toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
};
