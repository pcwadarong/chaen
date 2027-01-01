'use client';

import React, {
  type ComponentProps,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigation, useSearchParams } from 'react-router';
import { css } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import { closetModel, closetModels, openLook } from '@/entities/character/model/closet';
import { loadHandwriting, sampleHandwriting } from '@/entities/guestbook/lib/load-handwriting';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { resolveDayTime } from '@/entities/scene/model/day-time';
import { INTERIOR_WOOD } from '@/entities/scene/model/interior-maps';
import { SceneBar } from '@/entities/scene/ui/scene-bar';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneFoot } from '@/entities/scene/ui/scene-foot';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { SceneSettings } from '@/entities/scene/ui/scene-settings';
import { sceneTabItemClass, sceneTabRowClass } from '@/entities/scene/ui/scene-tab-class';
import { DETAIL_URL } from '@/entities/walker/model/playcanvas/surface';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { useSceneCloset } from '@/features/customize-character/ui/use-scene-closet';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { startFetch } from '@/shared/lib/assets/early-fetch';
import { modelTransferUrl } from '@/shared/lib/assets/model-transfer';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { clientOnly } from '@/shared/lib/react/client-only';
import { prepareVillageShapes } from '@/widgets/village/model/playcanvas/load-village-shapes';
import {
  isLeavingVillage,
  isVillageStop,
  lastVisit,
  type VillageArrival,
} from '@/widgets/village/model/village-arrival';
import type { BenchAction } from '@/widgets/village/model/village-bench';
import { findVillageReadingHref, PLACE_PAGES } from '@/widgets/village/model/village-entrance';
import { EXTERIORS, firstExterior } from '@/widgets/village/model/village-exteriors';
import { VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';
import { VILLAGE_MOODS } from '@/widgets/village/model/village-mood';
import { resolveVillageSeason } from '@/widgets/village/model/village-season';
import { villageSound } from '@/widgets/village/model/village-sound';
import { PlaceEntrance } from '@/widgets/village/ui/place-entrance';
import { VillageDirectory } from '@/widgets/village/ui/village-directory';
import { VillageGuestbookDialog } from '@/widgets/village/ui/village-guestbook-dialog';
import { VillageCover } from '@/widgets/village/ui/village-picture';

const VillageCanvas = clientOnly(() => {
  // 글로 보는 홈과 WebGL 미지원 기기에서는 받지 않습니다. 엔진을 받는 동안 재질과 착장도 준비합니다.
  startFetch(DETAIL_URL);
  startFetch(INTERIOR_WOOD.path);
  // 착장은 마을이 보인 뒤에 와도 되므로 엔진과 건물에 회선을 양보합니다.
  for (const id of closetModels(openLook()))
    startFetch(modelTransferUrl(closetModel(id).url), 'low');
  return import('@/widgets/village/ui/village-canvas').then(module => module.VillageCanvas);
});

/**
 * 브라우저 막대 뒤까지 그리는 마을입니다. 스크롤을 가운데에 붙들기 때문에 3D를 그리는 동안에만 둡니다.
 * 목록이 대신 보일 때도 붙들면 아래쪽 링크까지 내려갈 수 없습니다.
 */
const BleedingCanvas = ({
  override,
  seasonOverride,
  ...props
}: Omit<ComponentProps<typeof VillageCanvas>, 'bleed' | 'time' | 'season' | 'takeShapes'> & {
  override: string | null;
  seasonOverride: string | null;
}) => {
  const [{ time, season }] = useState(() => {
    const now = new Date();
    return {
      time: resolveDayTime(now.getHours(), override),
      season: resolveVillageSeason(now.getMonth() + 1, seasonOverride),
    };
  });
  const [primary] = useState(() => firstExterior(props.arrival?.stop, lastVisit?.entrance));
  const pending = useRef<ReturnType<typeof prepareVillageShapes> | undefined>(undefined);
  // 캐시에서 바로 뜨는 캔버스의 첫 effect보다 먼저 워커를 시작합니다.
  useLayoutEffect(() => {
    const controller = new AbortController();
    startFetch(modelTransferUrl(EXTERIORS[primary]));
    pending.current = prepareVillageShapes(
      { glow: VILLAGE_MOODS[time].glow, season },
      controller.signal,
    );
    return () => controller.abort();
  }, [time, primary, season]);
  // 정점 배열을 장면에 넘긴 뒤에는 컴포넌트가 참조를 붙들지 않습니다.
  const takeShapes = useCallback(() => {
    const shapes = pending.current;
    pending.current = undefined;
    return shapes;
  }, []);
  return (
    <VillageCanvas
      {...props}
      bleed={useSceneBleed()}
      time={time}
      season={season}
      takeShapes={takeShapes}
    />
  );
};

type VillagePanel = 'guestbook' | 'guideMenu' | 'settings';

type VillageWorldProps = {
  /** 주소에서 시간대와 계절을 골라도 되는지입니다. */
  canPickTime: boolean;
  /** 글 화면의 그림을 눌러 들어왔을 때, 그림이 시작하던 높이(px)입니다. 3D가 준비될 때까지 그 그림을 보입니다. */
  coverFrom?: number;
  /** 게시판 앞에서 열 방명록입니다. 없으면 방명록 페이지로 연결합니다. */
  guestbook?: React.ReactNode;
  initialCloset?: boolean;
};

/**
 * 캐릭터로 걸어 다니는 마을입니다. 문 앞에 서면 건물에 들어갈 수 있습니다.
 * 3D를 그릴 수 없으면 같은 곳으로 가는 목록을 보여줍니다.
 */
export const VillageWorld = ({
  canPickTime,
  coverFrom,
  guestbook,
  initialCloset,
}: VillageWorldProps) => {
  const t = useTranslations('Village');
  const locale = useLocale();
  const isWebglAvailable = useSceneWebglAvailability();
  const isReducedMotion = usePrefersReducedMotion();
  const [input] = useState(createWalkInput);
  const [panel, setPanel] = useState<VillagePanel | null>(null);
  const [guideFinished, setGuideFinished] = useState(false);
  const guideButton = useRef<HTMLButtonElement>(null);
  const [entrance, setEntrance] = useState<VillagePlaceId | BenchAction | 'guide' | null>(null);
  const [arrival, setArrival] = useState<VillageArrival | null>(null);
  const [lastPlace, setLastPlace] = useState<VillagePlaceId | null>(null);
  const closet = useSceneCloset(initialCloset, true);
  const isPaused = panel !== null || !!closet.portrait;
  const current = useLocation();
  const { location: next } = useNavigation();
  const isLeaving = next !== undefined && isLeavingVillage(current, next);
  const pathname = usePathname();
  const router = useRouter();
  const [search] = useSearchParams();
  const query = search.toString();
  const override = canPickTime ? search.get('time') : null;
  const seasonOverride = canPickTime ? search.get('season') : null;

  // 자리를 옮기면 주소에서 지웁니다. 남겨 두면 같은 메뉴를 다시 눌러도 주소가 그대로라 옮기지 못합니다.
  useEffect(() => {
    const params = new URLSearchParams(query);
    const stop = params.get('at');
    if (stop === null) return;
    if (isVillageStop(stop)) {
      setArrival({ stop });
      setLastPlace(null);
    }
    params.delete('at');
    router.replace(params.size > 0 ? `${pathname}?${params}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `router`는 그릴 때마다 새로 만들어집니다.
  }, [pathname, query]);

  /** 창을 열기 전 누르고 있던 방향과 아직 처리하지 않은 점프를 비웁니다. */
  const stopWalking = useCallback(() => {
    input.release();
    input.takeJump();
  }, [input]);
  /** 캔버스의 안내판을 직접 눌러도 닫은 뒤 같은 읽기 버튼으로 돌아옵니다. */
  const readGuide = useCallback(() => {
    stopWalking();
    guideButton.current?.focus({ preventScroll: true });
    setPanel('guideMenu');
  }, [stopWalking]);
  /** 지나온 건물도 기억해, 글 화면으로 바꿀 때 메뉴에서 고른 페이지가 아직 맞는지 봅니다. */
  const handleEntrance = useCallback<ComponentProps<typeof VillageCanvas>['onEntrance']>(
    next => {
      setEntrance(next);
      if (typeof next === 'string' && next !== 'guide') setLastPlace(next);
      // 손글씨체가 커서 방명록을 연 뒤에 받으면 늦습니다. 받지 못하면 게시판이 기본 글꼴로 엽니다.
      if (next === 'board') loadHandwriting([sampleHandwriting(locale)]).catch(() => undefined);
    },
    [locale],
  );
  /** 게시판 앞에서 방명록을 펼칩니다. */
  const openGuestbook = () => {
    stopWalking();
    setPanel('guestbook');
  };
  /** 안내판에서 연 메뉴를 닫을 때만 토끼를 출발시킵니다. */
  const handleSettings = useCallback(
    (isOpen: boolean) => {
      stopWalking();
      if (!isOpen && panel === 'guideMenu') setGuideFinished(true);
      setPanel(isOpen ? 'settings' : null);
    },
    [panel, stopWalking],
  );
  /** 방명록을 닫고 다시 걷습니다. */
  const closePanel = useCallback(() => setPanel(null), []);
  // 같은 시간대로 곧바로 돌아와도 새 캔버스가 첫 프레임을 그릴 때까지 기다립니다.
  const scene = useMemo(() => ({ override, seasonOverride }), [override, seasonOverride]);
  const [readyScene, setReadyScene] = useState<typeof scene>();
  const isReady = readyScene === scene;
  const handleReady = useCallback(() => setReadyScene(scene), [scene]);

  if (isWebglAvailable === false) return <VillageDirectory />;

  return (
    <SceneErrorBoundary fallback={<VillageDirectory hasFailed />}>
      <section aria-label={t('name')} className={worldClass} data-app-immersive="">
        {isWebglAvailable ? (
          <BleedingCanvas
            arrival={arrival}
            portrait={closet.portrait}
            key={JSON.stringify(scene)}
            seasonOverride={scene.seasonOverride}
            override={scene.override}
            input={input}
            isLeaving={isLeaving}
            isPaused={isPaused}
            isReducedMotion={isReducedMotion}
            onEntrance={handleEntrance}
            guideFinished={guideFinished}
            onReadGuide={readGuide}
            onReady={handleReady}
          />
        ) : null}
        {coverFrom === undefined ? null : <VillageCover from={coverFrom} isReady={isReady} />}
        {closet.portrait ? (
          closet.editor
        ) : (
          <>
            <SceneBar
              readingHref={findVillageReadingHref(
                search.get('from'),
                typeof entrance === 'string' && entrance !== 'guide' ? entrance : null,
                lastPlace,
              )}
              settings={
                <SceneSettings
                  isMenuOpen={panel === 'guideMenu'}
                  onOpenChange={handleSettings}
                  sound={villageSound}
                  onCustomize={() => {
                    handleSettings(false);
                    closet.open();
                  }}
                >
                  <ScenePreferences isCompact />
                </SceneSettings>
              }
            />
            <nav aria-label={t('name')} className={sceneTabRowClass}>
              {VILLAGE_PLACES.flatMap(({ id: placeId }) =>
                PLACE_PAGES[placeId].map(({ href, id }) => (
                  <Link className={sceneTabItemClass} href={href} key={id} prefetch={false}>
                    {t(`links.${id}`)}
                  </Link>
                )),
              )}
            </nav>
            <SceneFoot isCovered={panel === 'guestbook' || panel === 'guideMenu'}>
              {isReady && entrance ? (
                <PlaceEntrance
                  isPaused={isPaused}
                  key={typeof entrance === 'string' ? entrance : 'bench'}
                  onOpenGuestbook={guestbook ? openGuestbook : undefined}
                  placeId={
                    entrance === 'guide'
                      ? { label: 'guide.read', act: readGuide, ref: guideButton }
                      : entrance
                  }
                />
              ) : null}
            </SceneFoot>
            {isReady ? (
              !isPaused && (
                <>
                  <WalkStick onMove={input.setStick} />
                  <button
                    className={jumpClass}
                    // 손가락이 닿자마자 뜁니다. 키보드와 스크린리더의 누르기는 `detail`이 0입니다.
                    onClick={event => {
                      if (event.detail === 0) input.requestJump();
                    }}
                    onPointerDown={input.requestJump}
                    type="button"
                  >
                    {t('jump')}
                  </button>
                </>
              )
            ) : (
              <>
                <img alt="" className={firstPaintClass} src={BLANK_IMAGE} />
                <SceneLoadingShell className={loadingClass} />
              </>
            )}
          </>
        )}
      </section>
      {panel === 'guestbook' && (
        <VillageGuestbookDialog onClose={closePanel}>{guestbook}</VillageGuestbookDialog>
      )}
    </SceneErrorBoundary>
  );
};

const worldClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  // 손가락이 페이지를 밀거나 글자를 고르지 않게 합니다.
  touchAction: 'none',
  userSelect: 'none',
  WebkitTouchCallout: 'none',
  background: '[#14151a]',
});

/**
 * Safari는 글이나 이미지가 거의 없는 화면을 아직 빈 화면으로 보고, 막지 않게 둔 스타일시트까지 기다렸다 그립니다.
 * 보이지 않는 이미지 하나면 바로 그립니다. 한 변이 32px보다 커야 내용으로 칩니다.
 */
const BLANK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'/%3E";
const firstPaintClass = css({
  position: 'absolute',
  width: '12',
  height: '12',
  pointerEvents: 'none',
});

const loadingClass = css({ position: 'absolute', inset: '0', pointerEvents: 'none' });

/* 터치로 쓰는 기기에서만 보입니다. 키보드에서는 스페이스로 뜁니다. */
const jumpClass = css({
  position: 'absolute',
  right: '[calc(env(safe-area-inset-right) + var(--spacing-7))]',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  display: 'none',
  width: '20',
  height: '20',
  borderRadius: 'full',
  borderWidth: '1.5px',
  borderStyle: 'solid',
  borderColor: '[rgb(255 255 255 / 0.7)]',
  backgroundColor: '[rgb(255 255 255 / 0.3)]',
  textShadow: '[0 1px 4px rgb(0 0 0 / 0.5)]',
  color: 'white',
  fontSize: 'sm',
  fontWeight: 'semibold',
  touchAction: 'none',
  transition: '[scale 120ms ease-out]',
  _active: { scale: '[0.94]' },
  _motionReduce: { transition: '[none]' },
  '@media (any-pointer: coarse)': { display: 'block' },
});
