import { createContext } from 'react-router';

/**
 * 완성된 HTML을 한 시간 저장해도 되는 화면만 `headers`로 내보냅니다.
 * 저장이 기본이면, 방문자마다 다른 화면을 새로 만들 때 표시를 잊는 순간 남의 화면이 보입니다.
 */
export const publicHtmlHeaders = () => ({ 'Cache-Control': 'public, s-maxage=3600' });

/** 화면 하나를 만드는 동안 빠진 내용이 있었는지 적습니다. 빠진 화면은 저장하지 않습니다. */
export const pageStateContext = createContext<{ isComplete: boolean }>();
