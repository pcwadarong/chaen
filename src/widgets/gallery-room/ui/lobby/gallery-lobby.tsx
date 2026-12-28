'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { css } from 'styled-system/css';

import {
  buildGalleryHallPath,
  buildGalleryReturnHref,
  findGalleryHallBySlug,
  type GalleryHallId,
} from '@/entities/gallery/model/halls';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { TicketForm } from '@/features/gallery-ticket/ui/ticket-form';
import { Link, useRouter } from '@/i18n/navigation';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { useIsTouchDevice } from '@/shared/lib/dom/use-is-touch-device';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { Modal } from '@/shared/ui/modal/modal';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import {
  listLobbyTargets,
  type LobbyDoorAccess,
  type LobbyTarget,
} from '@/widgets/gallery-room/model/lobby';
import type { LobbyNearby } from '@/widgets/gallery-room/model/lobby-walk';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';
import { NearbyPrompt } from '@/widgets/gallery-room/ui/nearby-prompt';
import { WalkNotice, WalkOverlay } from '@/widgets/gallery-room/ui/walk-overlay';

const LobbyCanvas = dynamic(
  () => import('@/widgets/gallery-room/ui/lobby/lobby-canvas').then(module => module.LobbyCanvas),
  { ssr: false },
);

/** 로비에 문이 있는 관과, 방문자에게 그 문이 어떤지입니다. */
export type GalleryLobbyHall = { access: LobbyDoorAccess; hallId: GalleryHallId; name: string };

/**
 * 지금 화면의 주소에 들어가는 관을 적습니다. 브라우저의 뒤로 가기로 돌아와도 그 관의 문 앞에 섭니다.
 */
const markDoor = (hallId: GalleryHallId) => {
  const url = new URL(window.location.href);
  url.searchParams.set('from', buildGalleryReturnHref(hallId).query.from);
  window.history.replaceState(window.history.state, '', url);
};

/**
 * 코드로 갈 곳이 관 하나면 그 관을 적습니다. 관을 여럿 여는 코드는 로비로 돌아와, 적을 문이 없습니다.
 */
const markTicketDoor = (path: string) => {
  const hallId = findGalleryHallBySlug(path.split('/').at(-1) ?? '');
  if (hallId) markDoor(hallId);
};

/**
 * 갤러리 로비입니다. 캐릭터로 걸어 문 앞에 서거나, 문을 바로 누릅니다. 열린 문은 그 관으로 가고, 잠긴 문과 매표소는 입장 코드 창을 엽니다.
 * 3D를 그릴 수 없으면 같은 문을 링크로, 매표소를 폼으로 보여줍니다.
 */
export const GalleryLobby = ({ halls }: { halls: readonly GalleryLobbyHall[] }) => {
  const t = useTranslations('Gallery');
  const router = useRouter();
  const isWebglAvailable = useSceneWebglAvailability();
  const isTouchDevice = useIsTouchDevice();
  const reducedMotion = usePrefersReducedMotion();
  const bleed = useSceneBleed();
  const [input] = useState(createWalkInput);
  /** 캐릭터가 앞에 서 있는 것입니다. */
  const [nearby, setNearby] = useState<LobbyNearby>(null);
  /** 문 앞까지 한 번 걸어 보면 걷는 법을 더 안내하지 않습니다. */
  const [hasWalked, setHasWalked] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [isTicketOpen, setIsTicketOpen] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isBroken, setIsBroken] = useState(false);
  const [enteringHallId, setEnteringHallId] = useState<GalleryHallId | null>(null);
  const hallById = useMemo(() => new Map(halls.map(hall => [hall.hallId, hall])), [halls]);
  const accessOf = useCallback(
    (hallId: GalleryHallId) => hallById.get(hallId)?.access ?? 'closed',
    [hallById],
  );
  const nameOf = useCallback(
    (hallId: GalleryHallId) => hallById.get(hallId)?.name ?? '',
    [hallById],
  );
  const targets = useMemo(() => listLobbyTargets(LOBBY_SPEC.doors, accessOf), [accessOf]);
  const openHalls = halls.filter(({ access }) => access === 'open');

  /**
   * 관으로 갑니다. 다음 화면이 오기 전까지 불러오는 화면을 바로 보여줍니다.
   */
  const enterHall = useCallback(
    (hallId: GalleryHallId) => {
      setEnteringHallId(hallId);
      markDoor(hallId);
      router.push(buildGalleryHallPath(hallId));
    },
    [router],
  );

  /**
   * 고른 것을 씁니다. 열린 문은 그 관으로, 잠긴 문과 매표소는 입장 코드 창을 엽니다.
   */
  const activate = useCallback(
    (index: number) => {
      const target: LobbyTarget | undefined = targets[index];
      if (!target) return;

      if (target.kind === 'door' && target.access === 'open') enterHall(target.door.hallId);
      else setIsTicketOpen(true);
    },
    [enterHall, targets],
  );

  /** 3D 장면이 처음 그려지면 불러오는 화면을 걷습니다. */
  const handleReady = useCallback(() => setIsReady(true), []);
  /** 앞에 있는 것이 바뀌면 안내를 바꿉니다. */
  const handleNearby = useCallback((next: LobbyNearby) => {
    setNearby(next);
    if (next) setHasWalked(true);
  }, []);
  const hasScene = isWebglAvailable !== false && !isBroken;
  const isPaused = isTicketOpen || enteringHallId !== null;
  const nearbyIndex = targets.findIndex(target =>
    target.kind === 'booth' ? nearby === 'booth' : nearby === target.door.hallId,
  );

  /**
   * 캐릭터 앞에 있는 것을 씁니다. 관리자가 닫은 문은 할 수 있는 것이 없습니다.
   */
  const handleUseNearby = useCallback(() => {
    if (nearby === 'exit') router.push('/');
    else activate(nearbyIndex);
  }, [activate, nearby, nearbyIndex, router]);

  // 그린 뒤에 들으면, 느린 기기에서는 버튼이 보여도 잠깐 키를 놓칩니다.
  useLayoutEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!hasScene || isPaused || isTypingTarget(event.target)) return;

      // 링크와 버튼에 초점이 있을 때의 Enter는 그것의 것입니다.
      const isOnControl = event.target instanceof Element && event.target.closest('a, button');
      // 한글 자판에서도 되도록 E는 글자가 아닌 자리로 찾습니다.
      const isAction = event.code === 'KeyE' || (event.key === 'Enter' && !isOnControl);
      if (!isAction || event.repeat) return;
      // Tab으로 고른 문이 있으면 안내도 그 문의 것입니다.
      if (focusedIndex >= 0) activate(focusedIndex);
      else handleUseNearby();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activate, focusedIndex, handleUseNearby, hasScene, isPaused]);

  const focused = targets[focusedIndex];
  /** Tab으로 고른 문의 안내입니다. 걸어서 선 문보다 먼저입니다. */
  const enterNotice =
    focused?.kind === 'door' ? t('lobbyEnter', { name: nameOf(focused.door.hallId) }) : '';
  const isHintShown = !enterNotice && !nearby && !hasWalked;

  /** 앞에 있는 것으로 할 수 있는 일입니다. */
  const renderNearby = () => {
    if (!nearby) return null;
    if (nearby === 'exit')
      return <NearbyPrompt action={t('leaveToVillage')} onView={handleUseNearby} />;
    if (nearby === 'booth')
      return (
        <NearbyPrompt action={t('enterCode')} onView={handleUseNearby} title={t('boothSign')} />
      );

    const access = accessOf(nearby);
    const name = nameOf(nearby);
    if (access === 'closed') return <WalkNotice>{t('hallClosed', { name })}</WalkNotice>;

    return (
      <NearbyPrompt
        action={t(access === 'open' ? 'enterHall' : 'enterCode')}
        onView={handleUseNearby}
        title={name}
      />
    );
  };

  const ticket = (
    <Modal
      ariaLabel={t('ticketLabel')}
      closeAriaLabel={t('closeTicket')}
      isOpen={isTicketOpen}
      onClose={() => setIsTicketOpen(false)}
    >
      <TicketForm onEnter={markTicketDoor} />
    </Modal>
  );

  const fallback = (
    <div className={fallbackClass}>
      {openHalls.length > 0 ? (
        <nav aria-label={t('openHalls')} className={fallbackLinksClass}>
          {openHalls.map(({ hallId, name }) => (
            <Link
              className={pillClass}
              href={buildGalleryHallPath(hallId)}
              key={hallId}
              prefetch={false}
            >
              {name}
            </Link>
          ))}
        </nav>
      ) : null}
      <TicketForm className={fallbackTicketClass} />
    </div>
  );

  return (
    <section aria-label={t('lobbyTitle')} className={lobbyClass} data-app-immersive="">
      {isWebglAvailable === false ? (
        fallback
      ) : (
        // 3D를 그리다 실패하면 불러오는 화면과 3D 안내 글도 함께 걷습니다.
        <SceneErrorBoundary fallback={fallback} onError={() => setIsBroken(true)}>
          {isWebglAvailable ? (
            <LobbyCanvas
              accessOf={accessOf}
              bleed={bleed}
              focusedIndex={focusedIndex}
              input={input}
              isPaused={isPaused}
              nameOf={nameOf}
              onActivate={activate}
              onNearby={handleNearby}
              onReady={handleReady}
              reducedMotion={reducedMotion}
              spec={LOBBY_SPEC}
              targets={targets}
            />
          ) : null}
          {isReady ? null : <SceneLoadingShell className={loadingClass} />}
          {/* 문은 3D로만 보여, Tab으로도 갈 수 있게 같은 링크를 둡니다. 초점이 오면 3D의 그 문에 테두리가 생깁니다. */}
          {openHalls.length > 0 ? (
            <nav aria-label={t('openHalls')} className={srOnlyClass}>
              {openHalls.map(({ hallId, name }) => (
                <Link
                  href={buildGalleryHallPath(hallId)}
                  key={hallId}
                  onBlur={() => setFocusedIndex(-1)}
                  onClick={() => markDoor(hallId)}
                  onFocus={() =>
                    setFocusedIndex(
                      targets.findIndex(
                        target => target.kind === 'door' && target.door.hallId === hallId,
                      ),
                    )
                  }
                  prefetch={false}
                >
                  {name}
                </Link>
              ))}
            </nav>
          ) : null}
          <p aria-live="polite" className={srOnlyClass}>
            {enterNotice || (isHintShown && t(isTouchDevice ? 'lobbyHintTouch' : 'lobbyHint'))}
          </p>
          {/* 입장 코드 창이 열려도 버튼은 둡니다. 없애면 창을 닫을 때 초점이 돌아올 곳이 없습니다. */}
          {isReady && !enteringHallId ? (
            <WalkOverlay
              hint={isHintShown ? { keys: t('lobbyHint'), touch: t('lobbyHintTouch') } : null}
              onStick={isPaused ? undefined : input.setStick}
            >
              {enterNotice ? <WalkNotice isHidden>{enterNotice}</WalkNotice> : renderNearby()}
            </WalkOverlay>
          ) : null}
        </SceneErrorBoundary>
      )}
      {enteringHallId ? (
        <SceneLoadingShell className={loadingClass} srLabel={t('lobbyEntering')} />
      ) : null}
      <header className={headerClass}>
        <h1 className={titleClass}>{t('lobbyTitle')}</h1>
        <div className={headerActionsClass}>
          <button className={pillClass} onClick={() => setIsTicketOpen(true)} type="button">
            {t('ticketLabel')}
          </button>
          <Link
            className={pillClass}
            href={{ pathname: '/gallery', query: { reading: '1' } }}
            prefetch={false}
          >
            {t('showReading')}
          </Link>
        </div>
      </header>
      {ticket}
    </section>
  );
};

const lobbyClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  // 손가락이 페이지를 밀어 장면이 가운데에서 벗어나지 않게 합니다.
  touchAction: 'none',
  background: '[#14151a]',
});

const loadingClass = css({ position: 'absolute', inset: '0', pointerEvents: 'none' });

const headerClass = css({
  position: 'absolute',
  top: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem) + var(--spacing-2))]',
  // 로비는 화면 끝까지 채우고, 위에 얹은 글자와 버튼만 노치를 비킵니다.
  left: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  right: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  pointerEvents: 'none',
});

const headerActionsClass = css({ display: 'flex', gap: '2' });

const titleClass = css({
  px: '4',
  py: '2',
  borderRadius: 'full',
  background: 'surface',
  fontSize: 'md',
  fontWeight: 'semibold',
  lineHeight: 'tight',
});

const pillClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '11',
  px: '4',
  borderRadius: 'full',
  background: 'surface',
  fontSize: 'sm',
  cursor: 'pointer',
  pointerEvents: 'auto',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
});

const fallbackClass = css({
  position: 'absolute',
  inset: '0',
  display: 'grid',
  placeContent: 'center',
  justifyItems: 'center',
  gap: '4',
  px: '4',
});

const fallbackLinksClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: '2',
});

const fallbackTicketClass = css({ background: 'surface' });
