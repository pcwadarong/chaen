import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  formatReaderTarget,
  parseReaderTarget,
  READER_PARAM,
  type ReaderTarget,
} from '@/entities/scene/model/reader-target';
import { usePathname, useRouter } from '@/i18n/navigation';

/** 방에서 연 글이라는 표시입니다. 방문 기록에 남겨, 새로 고친 뒤에도 뒤에 방이 있는 줄 압니다. */
const OPENED_IN_SCENE = 'openedInScene';

/** 지금 화면이 방에서 연 글인지 방문 기록에서 확인합니다. */
const wasOpenedInScene = () =>
  typeof window !== 'undefined' &&
  (window.history.state as Record<string, unknown> | null)?.[OPENED_IN_SCENE] === true;

/**
 * 3D 위에서 읽는 것을 주소에 적어 둡니다. 그래서 휴대폰의 뒤로 가기로 창만 닫히고,
 * 새로 고쳐도 읽던 글이 열립니다.
 *
 * @param options.hasResume 이력서가 있는 방이면 참입니다. 없는 방에서는 이력서 주소를 무시합니다.
 * @returns 읽고 있는 것과 여는 함수, 한 단계 돌아가는 함수, 창을 닫는 함수입니다.
 */
export const useSceneReader = ({ hasResume = false }: { hasResume?: boolean } = {}) => {
  const query = useSearchParams();
  const search = query?.toString() ?? '';
  const pathname = usePathname();
  const router = useRouter();
  const value = query?.get(READER_PARAM) ?? null;
  const target = useMemo(() => {
    const parsed = parseReaderTarget(value);

    return parsed?.kind === 'resume' && !hasResume ? null : parsed;
  }, [hasResume, value]);
  const isOpen = target !== null;
  /**
   * 창이 닫힌 화면이 방문 기록의 앞쪽에 있는지입니다. 주소로 바로 들어온 사람에게는 없어서,
   * 뒤로 보내면 사이트를 떠나게 됩니다. 그때는 주소만 바꿉니다.
   */
  const hasScene = useRef(!isOpen || wasOpenedInScene());
  const [isClosing, setClosing] = useState(false);

  const go = useCallback(
    (next: string | null, isReplacing: boolean) => {
      const params = new URLSearchParams(search);
      if (next) params.set(READER_PARAM, next);
      else params.delete(READER_PARAM);
      const text = params.toString();
      const href = text ? `${pathname}?${text}` : pathname;
      router[isReplacing ? 'replace' : 'push'](href, { scroll: false });
    },
    [pathname, router, search],
  );

  // 글 속의 링크를 따라가면 기록이 여러 칸 쌓입니다. 창이 없는 화면이 나올 때까지 되돌아갑니다.
  const { back: goBack } = router;
  const latestBack = useRef(goBack);
  useEffect(() => {
    latestBack.current = goBack;
  });
  useEffect(() => {
    if (!isOpen) {
      hasScene.current = true;
      setClosing(false);
    } else if (isClosing) latestBack.current();
    else if (hasScene.current && !wasOpenedInScene())
      window.history.replaceState({ ...window.history.state, [OPENED_IN_SCENE]: true }, '');
  }, [isClosing, isOpen, value]);

  /** 창을 엽니다. 이미 열려 있으면 같은 창의 내용을 바꾸고, 뒤로 가면 앞의 글로 돌아갑니다. */
  const open = useCallback(
    (next: ReaderTarget) => {
      const text = formatReaderTarget(next);
      if (text !== value) go(text, !hasScene.current);
    },
    [go, value],
  );
  /** 몇 편을 이어 읽었더라도 한 번에 3D로 돌아갑니다. */
  const close = useCallback(() => {
    if (hasScene.current) setClosing(true);
    else go(null, true);
  }, [go]);
  /** 휴대폰의 뒤로 가기와 같습니다. 앞에 읽던 글이 있으면 그 글로, 없으면 3D로 돌아갑니다. */
  const back = useCallback(() => {
    if (hasScene.current) latestBack.current();
    else go(null, true);
  }, [go]);

  return { back, close, open, target: isClosing ? null : target };
};
