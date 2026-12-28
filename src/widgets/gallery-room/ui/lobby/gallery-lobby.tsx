'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { css } from 'styled-system/css';

import { buildGalleryHallPath, type GalleryHallId } from '@/entities/gallery/model/halls';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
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
  resolveNextLobbyIndex,
} from '@/widgets/gallery-room/model/lobby';
import { LOBBY_SPEC } from '@/widgets/gallery-room/model/rooms/lobby-spec';

const LobbyCanvas = dynamic(
  () => import('@/widgets/gallery-room/ui/lobby/lobby-canvas').then(module => module.LobbyCanvas),
  { ssr: false },
);

/** 로비에 문이 있는 관과, 방문자에게 그 문이 어떤지입니다. */
export type GalleryLobbyHall = { access: LobbyDoorAccess; hallId: GalleryHallId; name: string };

/**
 * 갤러리 로비입니다. 2층 뒷벽의 아치 문을 누르면 그 관으로 가고, 들어갈 수 없는 문과 매표소는 입장 코드 창을 엽니다.
 * 3D를 그릴 수 없으면 같은 문을 링크로, 매표소를 폼으로 보여줍니다.
 */
export const GalleryLobby = ({ halls }: { halls: readonly GalleryLobbyHall[] }) => {
  const t = useTranslations('Gallery');
  const router = useRouter();
  const isWebglAvailable = useSceneWebglAvailability();
  const isTouchDevice = useIsTouchDevice();
  const reducedMotion = usePrefersReducedMotion();
  const bleed = useSceneBleed();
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
      router.push(buildGalleryHallPath(hallId));
    },
    [router],
  );

  /**
   * 고른 것을 씁니다. 열린 문은 그 관으로, 닫힌 문과 매표소는 입장 코드 창을 엽니다.
   */
  const activate = useCallback(
    (index: number) => {
      const target: LobbyTarget | undefined = targets[index];
      if (!target) return;

      setFocusedIndex(index);
      if (target.kind === 'door' && target.access === 'open') enterHall(target.door.hallId);
      else setIsTicketOpen(true);
    },
    [enterHall, targets],
  );

  /** 3D 장면이 처음 그려지면 불러오는 화면을 걷습니다. */
  const handleReady = useCallback(() => setIsReady(true), []);
  const hasScene = isWebglAvailable !== false && !isBroken;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!hasScene || isTicketOpen || isTypingTarget(event.target)) return;
      // 링크와 버튼에 초점이 있으면 Enter가 그것을 씁니다. 방향키로 다른 문을 고르면 안내와 열리는 곳이 어긋납니다.
      if (event.target instanceof Element && event.target.closest('a, button')) return;

      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        setFocusedIndex(index =>
          resolveNextLobbyIndex(index, event.key === 'ArrowRight' ? 1 : -1, targets.length),
        );
      }
      if (event.key === 'Escape') setFocusedIndex(-1);
      if (event.key === 'Enter' && !event.repeat && focusedIndex >= 0) activate(focusedIndex);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activate, focusedIndex, hasScene, isTicketOpen, targets.length]);

  const focused = targets[focusedIndex];
  const status = !focused
    ? t(isTouchDevice ? 'lobbyHintTouch' : 'lobbyHint')
    : focused.kind === 'booth'
      ? t('lobbyBooth', { name: t('boothSign') })
      : t(focused.access === 'open' ? 'lobbyEnter' : 'lobbyLocked', {
          name: nameOf(focused.door.hallId),
        });

  const ticket = (
    <Modal
      ariaLabel={t('ticketLabel')}
      closeAriaLabel={t('closeTicket')}
      isOpen={isTicketOpen}
      onClose={() => setIsTicketOpen(false)}
    >
      <TicketForm />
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
              nameOf={nameOf}
              onActivate={activate}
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
          <p aria-live="polite" className={captionClass}>
            {status}
          </p>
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

/* 글자는 홀의 어둠 속에 놓습니다. 상자를 띄우면 문을 가립니다. */
const captionClass = css({
  position: 'absolute',
  insetInline: '0',
  bottom: '0',
  px: '6',
  pt: '16',
  pb: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  background: '[linear-gradient(to top, rgb(16 17 21 / 0.8), transparent)]',
  color: '[rgb(255 255 255 / 0.82)]',
  fontSize: 'sm',
  textAlign: 'center',
  wordBreak: 'keep-all',
  pointerEvents: 'none',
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
