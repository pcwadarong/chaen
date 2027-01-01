'use client';
import React, {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { css, cx } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import type { ArticleListPage } from '@/entities/article/model/types';
import type { ProjectListItem } from '@/entities/project/model/types';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { useSceneExit } from '@/entities/scene/lib/use-scene-exit';
import { useSceneReader } from '@/entities/scene/lib/use-scene-reader';
import { useWalkHint } from '@/entities/scene/lib/use-walk-hint';
import { SceneBar } from '@/entities/scene/ui/scene-bar';
import { SceneEntry } from '@/entities/scene/ui/scene-entry';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneAction, SceneFoot } from '@/entities/scene/ui/scene-foot';
import { sceneGlassPillClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { SceneSettings } from '@/entities/scene/ui/scene-settings';
import { sceneTabItemClass, sceneTabRowClass } from '@/entities/scene/ui/scene-tab-class';
import { WalkHint } from '@/entities/scene/ui/walk-hint';
import type { RoomActions } from '@/entities/walker/model/playcanvas/room-controls';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { RoomButtons } from '@/entities/walker/ui/room-buttons';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { useBrowseProjects } from '@/features/browse-projects/model/use-browse-projects';
import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { useSceneCloset } from '@/features/customize-character/ui/use-scene-closet';
import { Link } from '@/i18n/navigation';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { isPlainClick } from '@/shared/lib/dom/is-plain-click';
import { isInModal, isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { clientOnly } from '@/shared/lib/react/client-only';
import { SceneReading } from '@/widgets/detail-page/ui/scene-reading';
import type { Station } from '@/widgets/project-lab/model/lab-walk';
import type { NotebookPage } from '@/widgets/project-lab/model/notebook-page';
import type { LabTarget } from '@/widgets/project-lab/model/playcanvas/lab-pick';
import { LabNotebook } from '@/widgets/project-lab/ui/lab-notebook';
import { LabTelescope } from '@/widgets/project-lab/ui/lab-telescope';

const LabCanvas = clientOnly(() =>
  import('@/widgets/project-lab/ui/lab-canvas').then(m => m.LabCanvas),
);
type Props = {
  initialCursor: string | null;
  initialItems: ProjectListItem[];
  sample?: ArticleListPage;
  fallback: ReactNode;
  /** 글 화면으로 돌아갈 주소입니다. 기록에서 왔으면 기록입니다. */
  readingHref?: string;
};
const PER_TRAY = 8;
const STATIONS = ['scope', 'desk', 'notes'] as const satisfies readonly Station[];

/** 그래픽 장치가 없거나 장면을 준비하지 못하면 포트폴리오와 프로젝트 목록으로 이어집니다. */
export const ProjectLab = ({ fallback, ...props }: Props) => {
  const webgl = useSceneWebglAvailability();
  if (webgl === false) return fallback;
  return (
    <SceneErrorBoundary fallback={fallback}>
      <main
        data-app-immersive=""
        data-hide-app-frame-footer="true"
        data-page-scroll-mode="independent"
        className={roomClass}
      >
        {webgl ? <LabWorld {...props} /> : <SceneEntry room={null} />}
      </main>
    </SceneErrorBoundary>
  );
};

/** 조작 대상과 읽기를 끝낸 프로젝트를 분리해, 디스켓이 움직이는 동안 이전 링크가 열리지 않게 합니다. */
const LabWorld = (initial: Omit<Props, 'fallback'>) => {
  const locale = useLocale(),
    t = useTranslations('Lab'),
    scene = useTranslations('Scene'),
    project = useTranslations('Project');
  const reader = useSceneReader();
  const { open: read } = reader;
  const [isLeaving, leave] = useSceneExit('/');
  const { items, loadMore, hasMore, isLoadingMore, errorMessage } = useBrowseProjects({
    initialItems: initial.initialItems,
    initialCursor: initial.initialCursor,
    locale,
  });
  const [input] = useState(createWalkInput);
  const [controls, onReady] = useState<RoomActions>();
  const ready = controls !== undefined;
  const [atDesk, setDesk] = useState(false);
  const [overlay, setOverlay] = useState<'scope' | 'notes' | null>(null);
  const [page, onPage] = useState<NotebookPage | null>(null);
  const [near, setNear] = useState<Station | null>(null);
  const closet = useSceneCloset(false, true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isSettingsOpen = settingsOpen || !!closet.portrait;
  const [isHintShown, dismissHint] = useWalkHint(ready);
  const [offset, setOffset] = useState(0);
  const [selected, select] = useState(-1);
  const [loadedId, setLoadedId] = useState<string>();
  const [aim, setAim] = useState({ yaw: 0, pitch: 0 });
  // 관측 중에는 실내 렌더링을 멈추고, 돌아올 때만 마지막 각도를 경통에 반영합니다.
  const pendingAim = useRef(aim);
  const onAim = useCallback((yaw: number, pitch: number) => {
    pendingAim.current = { yaw, pitch };
  }, []);
  /** 책상에서 돌아올 때 초점이 갈 버튼입니다. 걷지 않고 연 사람에게도 있도록 숨은 목록의 것을 씁니다. */
  const computerButton = useRef<HTMLButtonElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const chooser = useRef<HTMLSelectElement>(null);
  const monitor = useRef<HTMLAnchorElement>(null);
  const wasAtDesk = useRef(false);
  useEffect(() => {
    if (wasAtDesk.current === atDesk) return;
    wasAtDesk.current = atDesk;
    (atDesk ? tray.current : computerButton.current)?.focus({ preventScroll: true });
  }, [atDesk]);
  const disks = useMemo(() => items.slice(offset, offset + PER_TRAY), [items, offset]);
  const reduced = usePrefersReducedMotion();
  const bleed = useSceneBleed();
  const current = disks[selected]?.id === loadedId ? disks[selected] : null;
  const slug = current ? resolvePublicContentPathSegment(current) : null;
  const paused = overlay !== null || reader.target !== null;
  const next = offset + PER_TRAY < items.length;
  // 목록의 페이지가 8의 배수로 끝나지 않으면 빈 칸을 채운 뒤 묶음을 넘깁니다.
  const moreRequested = useRef(false);
  useEffect(() => {
    if (atDesk && disks.length < PER_TRAY && hasMore && !isLoadingMore && !errorMessage)
      void loadMore();
  }, [atDesk, disks.length, hasMore, isLoadingMore, errorMessage, loadMore]);
  /** 물건 앞까지 걸어 보면 걷는 법을 더 안내하지 않습니다. */
  const handleNearby = useCallback(
    (station: Station | null) => {
      setNear(station);
      if (station) dismissHint();
    },
    [dismissHint],
  );
  const openSettings = useCallback(
    (isOpen: boolean) => {
      input.release();
      setSettingsOpen(isOpen);
    },
    [input],
  );
  const close = useCallback(() => {
    setAim(pendingAim.current);
    setOverlay(null);
    onPage(null);
  }, []);
  const switchTray = useCallback((index: number) => {
    moreRequested.current = false;
    select(-1);
    setOffset(index);
  }, []);
  useEffect(() => {
    if (!moreRequested.current || isLoadingMore) return;
    moreRequested.current = false;
    if (next) switchTray(offset + PER_TRAY);
  }, [isLoadingMore, next, offset, switchTray, errorMessage]);
  /** 빈 곳, 화살표와 Escape는 모두 모니터에서 꽂이로, 꽂이에서 방으로 한 단계만 돌아갑니다. */
  const back = useCallback(() => {
    moreRequested.current = false;
    input.release();
    if (selected >= 0) {
      select(-1);
      tray.current?.focus({ preventScroll: true });
    } else setDesk(false);
  }, [input, selected]);
  const pick = useCallback(
    (target: LabTarget) => {
      if (paused) return;
      if (typeof target === 'number') {
        if (disks[target]) select(prev => (prev === target ? -1 : target));
      } else if (target === 'eject') select(-1);
      else if (target === 'open') {
        if (slug) {
          monitor.current?.focus({ preventScroll: true });
          read({ kind: 'project', slug });
        } else if (selected < 0 && disks.length) {
          if (disks.length === 1) select(0);
          else {
            const menu = chooser.current;
            menu?.focus({ preventScroll: true });
            try {
              menu?.showPicker?.();
            } catch {
              // 포함된 페이지에서 브라우저가 선택 창을 막아도 목록의 키보드 초점은 유지합니다.
            }
          }
        }
      } else {
        input.release();
        if (target === 'desk') setDesk(true);
        else setOverlay(target);
      }
    },
    [disks, input, paused, read, selected, slug],
  );
  // 그린 뒤에 들으면, 느린 기기에서는 버튼이 보여도 잠깐 키를 놓칩니다.
  useLayoutEffect(() => {
    if (!ready || paused || isSettingsOpen) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLSelectElement ||
        e.repeat ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        isTypingTarget(e.target) ||
        isInModal(e.target)
      )
        return;
      if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('button,a')) return;
      if (atDesk) {
        if (e.key === 'Escape') back();
        else if (/^[1-8]$/.test(e.key)) pick(Number(e.key) - 1);
        else if (e.key === 'Enter' && slug) pick('open');
      } else if (near && (e.code === 'KeyE' || e.key === 'Enter')) pick(near);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [atDesk, back, isSettingsOpen, near, paused, pick, ready, slug]);
  return (
    <>
      <LabCanvas
        portrait={closet.portrait}
        {...{ input, atDesk, bleed, reduced, disks, selected, aim, onReady }}
        openLabel={t('openDisk')}
        page={page}
        {...{ isSettingsOpen }}
        paused={paused || isLeaving}
        reading={overlay === 'notes'}
        onNearby={handleNearby}
        onPick={pick}
        onLeave={back}
        onExit={leave}
        onLoaded={setLoadedId}
      />
      {closet.editor}
      {isLeaving ? <SceneLoadingShell isSubtle /> : <SceneEntry ready={ready} room="lab" />}
      {!isLeaving && !closet.portrait && (
        <div className={overlayClass} inert={paused}>
          <SceneBar
            back={
              atDesk ? { label: selected >= 0 ? t('eject') : t('name'), onBack: back } : undefined
            }
            exit={{ href: '/', label: scene('leaveToVillage') }}
            readingHref={initial.readingHref ?? '/project'}
            settings={
              <SceneSettings
                canJump={false}
                onOpenChange={openSettings}
                onCustomize={() => {
                  openSettings(false);
                  closet.open();
                }}
              >
                <ScenePreferences isCompact />
              </SceneSettings>
            }
          />

          {!ready ? null : atDesk ? (
            <div
              role="group"
              aria-label={t('desk')}
              ref={tray}
              tabIndex={-1}
              className={trayClass}
              inert={isSettingsOpen}
            >
              <RoomButtons actions={controls} deskOnly />
              <div aria-live="polite" className={row}>
                {slug && current ? (
                  <Link
                    aria-haspopup="dialog"
                    aria-label={`${current.title} ${project('viewProject')}`}
                    ref={monitor}
                    className={sceneTabItemClass}
                    onKeyDown={event => {
                      if (event.code === 'Space') {
                        event.preventDefault();
                        pick('open');
                      }
                    }}
                    href={`/project/${slug}`}
                    onClick={event => {
                      if (!isPlainClick(event)) return;
                      event.preventDefault();
                      pick('open');
                    }}
                    prefetch={false}
                  >
                    {project('viewProject')}
                  </Link>
                ) : selected >= 0 ? (
                  <span className={cx(sceneGlassThemeClass, sceneGlassPillClass, notice)}>
                    {t('reading')}
                  </span>
                ) : (
                  !disks.length && (
                    <span className={cx(sceneGlassThemeClass, sceneGlassPillClass, notice)}>
                      {project('emptyProjects')}
                    </span>
                  )
                )}
              </div>
              {selected < 0 && disks.length > 0 && (
                <div className={cx(sceneGlassThemeClass, sceneGlassPillClass, tools)}>
                  {offset > 0 && (
                    <button
                      type="button"
                      aria-label={t('prev')}
                      className={toolButton}
                      onClick={() => switchTray(offset - PER_TRAY)}
                    >
                      ‹
                    </button>
                  )}
                  <label className={choose}>
                    {t('choose')} ⌄
                    <select
                      ref={chooser}
                      aria-label={t('choose')}
                      className={selector}
                      value=""
                      onChange={e => {
                        const value = e.currentTarget.value;
                        if (value) select(Number(value));
                      }}
                    >
                      <option disabled value="">
                        {t('choose')}
                      </option>
                      {disks.map((disk, i) => (
                        <option key={disk.id} value={i}>
                          {disk.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(next || hasMore) && (
                    <button
                      type="button"
                      aria-label={!next && errorMessage ? t('notesRetry') : t('next')}
                      disabled={isLoadingMore}
                      className={toolButton}
                      onClick={() => {
                        if (next) switchTray(offset + PER_TRAY);
                        else {
                          moreRequested.current = disks.length === PER_TRAY;
                          void loadMore();
                        }
                      }}
                    >
                      {isLoadingMore ? '…' : !next && errorMessage ? '↻' : '›'}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* 걷지 않아도 쓸 수 있게, Tab으로 고르는 같은 버튼을 둡니다. 초점이 오면 화면에도 보입니다. */}
              <div
                aria-label={t('name')}
                className={sceneTabRowClass}
                role="group"
                inert={isSettingsOpen}
              >
                <RoomButtons actions={controls} />
                {STATIONS.filter(id => id !== near).map(id => (
                  <button
                    className={sceneTabItemClass}
                    key={id}
                    onClick={() => pick(id)}
                    ref={id === 'desk' ? computerButton : undefined}
                    type="button"
                  >
                    {t(`${id}View`)}
                  </button>
                ))}
              </div>
              <SceneFoot>
                {near ? (
                  <SceneAction
                    key={near}
                    onAct={() => pick(near)}
                    ref={near === 'desk' ? computerButton : undefined}
                  >
                    {t(`${near}View`)}
                  </SceneAction>
                ) : isHintShown ? (
                  <WalkHint />
                ) : null}
              </SceneFoot>
            </>
          )}
        </div>
      )}
      {ready && !paused && !isLeaving && !isSettingsOpen && !atDesk && (
        <WalkStick onMove={input.setStick} />
      )}
      {overlay === 'scope' && <LabTelescope initialAim={aim} onAim={onAim} onClose={close} />}
      {overlay === 'notes' && (
        <LabNotebook
          sample={initial.sample}
          onPage={onPage}
          onClose={close}
          onRead={article => read({ kind: 'articles', slug: article })}
        />
      )}
      <SceneReading reader={reader} />
    </>
  );
};
const roomClass = css({
  position: 'relative',
  flex: 'none',
  width: 'full',
  height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
  overflow: 'hidden',
  background: '[#211910]',
  userSelect: 'none',
});
const overlayClass = css({
  position: 'absolute',
  inset: '0',
  pointerEvents: 'none',
  '&[inert]': { visibility: 'hidden' },
});
const tools = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  maxWidth: 'full',
  p: '1',
  fontSize: 'sm',
  fontWeight: 'medium',
  pointerEvents: 'auto',
});
const toolStyle = {
  minHeight: '10',
  minWidth: '10',
  px: '2',
  borderRadius: 'full',
  cursor: 'pointer',
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]' },
  '@media (hover: hover)': { _hover: { backgroundColor: 'surfaceMuted' } },
} as const;
const toolButton = css(toolStyle, {
  _disabled: { opacity: '.55' },
  '&[hidden]': { display: 'none' },
});
const choose = css(toolStyle, {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  _focusWithin: { outline: '[2px solid var(--colors-focus-ring)]' },
});
const selector = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  cursor: 'pointer',
  opacity: 0,
  fontSize: 'md',
});
const notice = css({ px: '5', py: '2.5', fontWeight: 'medium' });
const row = css({
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '1',
  flexWrap: 'wrap',
});
const trayClass = css({
  position: 'absolute',
  insetInline: '2',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.25rem, env(safe-area-inset-bottom)))]',
  display: 'flex',
  gap: '2',
  alignItems: 'center',
  justifyContent: 'center',
  width: '[fit-content]',
  maxWidth: '[calc(100% - 1rem)]',
  mx: 'auto',
  borderRadius: 'xl',
  // 책상에 앉을 때 초점만 잠시 받는 자리라 테두리를 그리지 않습니다. 안의 버튼에는 있습니다.
  _focusVisible: { outline: 'none' },
  flexDirection: 'column',
});
