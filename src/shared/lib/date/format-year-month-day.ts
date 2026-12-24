const formatter = new Intl.DateTimeFormat('sv-SE', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'Asia/Seoul',
  year: 'numeric',
});

/**
 * 시각을 한국 날짜 `YYYY-MM-DD`로 변환합니다.
 * DB는 UTC로 저장하고 서버(Workers)도 UTC라, 시간대를 고정하지 않으면 서버와 브라우저의 날짜가 하루 어긋납니다.
 */
export const formatYearMonthDay = (value: Date | string | null | undefined): string | null => {
  if (!value) return null;

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : formatter.format(date);
};
