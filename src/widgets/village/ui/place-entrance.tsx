'use client';

import React, { type RefObject, useLayoutEffect, useRef } from 'react';
import { useTranslations } from 'use-intl';

import { SceneAction, SceneNotice } from '@/entities/scene/ui/scene-foot';
import { useRouter } from '@/i18n/navigation';
import { isPlainClick } from '@/shared/lib/dom/is-plain-click';
import { isInModal, isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import type { BenchAction } from '@/widgets/village/model/village-bench';
import { PLACE_ENTRIES } from '@/widgets/village/model/village-entrance';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';

/** 갤러리에서 새로고침한 뒤 뒤로 가도 돌아올 문을 찾도록 현재 마을의 방문 기록에만 표시합니다. */
const markGalleryDoor = () => {
  const url = new URL(window.location.href);
  url.searchParams.set('at', 'gallery');
  window.history.replaceState(window.history.state, '', url);
};

type PlaceEntranceProps = {
  /** 창이 열린 동안에는 E 키를 듣지 않습니다. */
  isPaused?: boolean;
  /** 마을 안에서 방명록을 열 수 있을 때만 넘깁니다. */
  onOpenGuestbook?: () => void;
  /** 문 앞에서는 장소를, 벤치와 안내판 앞에서는 그 자리에서 할 행동을 받습니다. */
  placeId:
    | VillagePlaceId
    | BenchAction
    | { label: 'guide.read'; act: () => void; ref: RefObject<HTMLButtonElement | null> };
};

/**
 * 문 앞에 서면 나타나는 버튼입니다. 누르거나 E 키로 들어갑니다. 아직 열지 않은 곳은 안내만 합니다.
 */
export const PlaceEntrance = ({ isPaused, onOpenGuestbook, placeId }: PlaceEntranceProps) => {
  const t = useTranslations('Village');
  const router = useRouter();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const action = typeof placeId === 'object' ? placeId : null;
  const actionRef = action?.label === 'guide.read' ? action.ref : buttonRef;
  const entry = typeof placeId === 'string' ? PLACE_ENTRIES[placeId] : null;

  // 그린 뒤에 들으면, 느린 기기에서는 버튼이 보여도 잠깐 키를 놓칩니다.
  useLayoutEffect(() => {
    if ((!entry && !action) || isPaused) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      // 한글 자판에서도 되도록 글자가 아닌 자리로 찾습니다.
      if (event.code !== 'KeyE' || isTypingTarget(event.target)) return;
      if (isInModal(event.target)) return;
      if (actionRef.current) actionRef.current.click();
      else if (entry) {
        if (entry.id === 'gallery') markGalleryDoor();
        if (entry.id === 'guest') router.push(entry.href);
        else router.push(entry.href, { viewTransition: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [action, actionRef, entry, isPaused, router]);

  if (action)
    return (
      <SceneAction onAct={action.act} opensDialog={action.label === 'guide.read'} ref={actionRef}>
        {t(action.label)}
      </SceneAction>
    );
  if (!entry) return <SceneNotice>{t('locked')}</SceneNotice>;
  if (entry.id === 'guest' && onOpenGuestbook)
    return (
      <SceneAction onAct={onOpenGuestbook} opensDialog ref={actionRef}>
        {t('links.guest')}
      </SceneAction>
    );

  return (
    <SceneAction
      href={entry.href}
      viewTransition={entry.id !== 'guest'}
      onClick={event => {
        if (entry.id === 'gallery' && isPlainClick(event)) markGalleryDoor();
      }}
    >
      {t(`links.${entry.id}`)}
    </SceneAction>
  );
};
