import type { ShouldRevalidateFunctionArgs } from 'react-router';

import { READER_PARAM } from '@/entities/scene/model/reader-target';

/** 3D 위의 창을 여닫아 `read`만 바뀌면 그대로 둡니다. 다시 받으면 목록이 새로 만들어지고 창이 늦게 열립니다. */
export const keepWhileReading = ({
  currentUrl,
  defaultShouldRevalidate,
  formMethod,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  /** 읽는 글을 뺀 주소입니다. */
  const withoutReading = (url: URL) => {
    const params = new URLSearchParams(url.search);
    params.delete(READER_PARAM);

    return `${url.pathname}?${params}`;
  };
  const isReadingOnly =
    !formMethod &&
    currentUrl.search !== nextUrl.search &&
    withoutReading(currentUrl) === withoutReading(nextUrl);

  return isReadingOnly ? false : defaultShouldRevalidate;
};

/** 관리자 화면의 탭처럼, 이미 받은 데이터로 바꿀 수 있어 검색어만 바뀌면 다시 받지 않습니다. */
export const keepOnSearchChange = ({
  currentUrl,
  defaultShouldRevalidate,
  formMethod,
  nextUrl,
}: ShouldRevalidateFunctionArgs) =>
  !formMethod && currentUrl.pathname === nextUrl.pathname && currentUrl.search !== nextUrl.search
    ? false
    : defaultShouldRevalidate;
