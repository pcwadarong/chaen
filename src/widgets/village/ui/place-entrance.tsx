'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { useTranslations } from 'use-intl';

import { SceneAction, SceneNotice } from '@/entities/scene/ui/scene-foot';
import { useRouter } from '@/i18n/navigation';
import { isInModal, isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import type { BenchAction } from '@/widgets/village/model/village-bench';
import { PLACE_ENTRIES } from '@/widgets/village/model/village-entrance';
import type { VillagePlaceId } from '@/widgets/village/model/village-map';

type PlaceEntranceProps = {
  /** 창이 열린 동안에는 E 키를 듣지 않습니다. */
  isPaused?: boolean;
  /** 마을 안에서 방명록을 열 수 있을 때만 넘깁니다. */
  onOpenGuestbook?: () => void;
  /** 건물의 문 앞에서는 장소를, 벤치 앞에서는 자세에 맞는 행동을 받습니다. */
  placeId: VillagePlaceId | BenchAction;
};

/**
 * 문 앞에 서면 나타나는 버튼입니다. 누르거나 E 키로 들어갑니다. 아직 열지 않은 곳은 안내만 합니다.
 */
export const PlaceEntrance = ({ isPaused, onOpenGuestbook, placeId }: PlaceEntranceProps) => {
  const t = useTranslations('Village');
  const router = useRouter();
  const actionRef = useRef<HTMLButtonElement>(null);
  const bench = typeof placeId === 'object' ? placeId : null;
  const entry = typeof placeId === 'string' ? PLACE_ENTRIES[placeId] : null;

  // 그린 뒤에 들으면, 느린 기기에서는 버튼이 보여도 잠깐 키를 놓칩니다.
  useLayoutEffect(() => {
    if ((!entry && !bench) || isPaused) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      // 한글 자판에서도 되도록 글자가 아닌 자리로 찾습니다.
      if (event.code !== 'KeyE' || isTypingTarget(event.target)) return;
      if (isInModal(event.target)) return;
      if (actionRef.current) actionRef.current.click();
      else if (entry) router.push(entry.href);
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bench, entry, isPaused, router]);

  if (bench)
    return (
      <SceneAction onAct={bench.act} ref={actionRef}>
        {t(bench.label)}
      </SceneAction>
    );
  if (!entry) return <SceneNotice>{t('locked')}</SceneNotice>;
  if (entry.id === 'guest' && onOpenGuestbook)
    return (
      <SceneAction onAct={onOpenGuestbook} opensDialog ref={actionRef}>
        {t('links.guest')}
      </SceneAction>
    );

  return <SceneAction href={entry.href}>{t(`links.${entry.id}`)}</SceneAction>;
};
