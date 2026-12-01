const formatter = new Intl.DateTimeFormat('sv-SE', {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: '2-digit',
  timeZone: 'Asia/Seoul',
  year: 'numeric',
});

/**
 * 시각을 한국 시간 `YYYY-MM-DD HH:MM`으로 바꿉니다.
 * 서버와 브라우저의 시간대가 달라도 같은 글자가 나와, 화면을 이어받을 때 어긋나지 않습니다.
 */
export const formatKoreanDateTime = (value: string): string => {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? value : formatter.format(date);
};
