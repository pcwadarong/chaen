'use client';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import React, { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { ArticleListPage } from '@/entities/article/model/types';
import type { ProjectListItem } from '@/entities/project/model/types';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { useBrowseProjects } from '@/features/browse-projects/model/use-browse-projects';
import { Link, useRouter } from '@/i18n/navigation';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import type { Station } from '@/widgets/project-lab/model/lab-walk';
import type { NotebookPage } from '@/widgets/project-lab/model/notebook-page';
import type { LabTarget } from '@/widgets/project-lab/model/playcanvas/lab-pick';
import { LabNotebook } from '@/widgets/project-lab/ui/lab-notebook';
import { LabTelescope } from '@/widgets/project-lab/ui/lab-telescope';

const LabCanvas = dynamic(
  () => import('@/widgets/project-lab/ui/lab-canvas').then(m => m.LabCanvas),
  { ssr: false },
);
type Props = {
  initialCursor: string | null;
  initialItems: ProjectListItem[];
  sample?: ArticleListPage;
  fallback: ReactNode;
};
const PER_TRAY = 8;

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
        {webgl ? <LabWorld {...props} /> : <SceneLoadingShell />}
      </main>
    </SceneErrorBoundary>
  );
};

/** 조작 대상과 읽기를 끝낸 프로젝트를 분리해, 디스켓이 움직이는 동안 이전 링크가 열리지 않게 합니다. */
const LabWorld = (initial: Omit<Props, 'fallback'>) => {
  const locale = useLocale(),
    t = useTranslations('Lab'),
    project = useTranslations('Project');
  const router = useRouter();
  const { items, loadMore, hasMore, isLoadingMore, errorMessage } = useBrowseProjects({
    initialItems: initial.initialItems,
    initialCursor: initial.initialCursor,
    locale,
  });
  const [input] = useState(createWalkInput);
  const [ready, setReady] = useState(false);
  const [atDesk, setDesk] = useState(false);
  const [overlay, setOverlay] = useState<'scope' | 'notes' | null>(null);
  const [page, onPage] = useState<NotebookPage | null>(null);
  const [near, setNear] = useState<Station | null>(null);
  const [offset, setOffset] = useState(0);
  const [selected, select] = useState(-1);
  const [loaded, setLoaded] = useState(-1);
  const [aim, setAim] = useState({ yaw: 0, pitch: 0 });
  // 관측 중에는 실내 렌더링을 멈추고, 돌아올 때만 마지막 각도를 경통에 반영합니다.
  const pendingAim = useRef(aim);
  const onAim = useCallback((yaw: number, pitch: number) => {
    pendingAim.current = { yaw, pitch };
  }, []);
  const computerButton = useRef<HTMLButtonElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const wasAtDesk = useRef(false);
  useEffect(() => {
    if (wasAtDesk.current === atDesk) return;
    wasAtDesk.current = atDesk;
    (atDesk ? tray.current : computerButton.current)?.focus({ preventScroll: true });
  }, [atDesk]);
  const disks = useMemo(() => items.slice(offset, offset + PER_TRAY), [items, offset]);
  const reduced = usePrefersReducedMotion();
  const bleed = useSceneBleed();
  const current = selected === loaded ? disks[loaded] : null;
  const path = current ? '/project/' + resolvePublicContentPathSegment(current) : null;
  const paused = overlay !== null;
  const next = offset + PER_TRAY < items.length;
  // 목록의 페이지가 8의 배수로 끝나지 않으면 빈 칸을 채운 뒤 묶음을 넘깁니다.
  const moreRequested = useRef(false);
  useEffect(() => {
    if (atDesk && disks.length < PER_TRAY && hasMore && !isLoadingMore && !errorMessage)
      void loadMore();
  }, [atDesk, disks.length, hasMore, isLoadingMore, errorMessage, loadMore]);
  const onReady = useCallback(() => setReady(true), []);
  const close = useCallback(() => {
    setAim(pendingAim.current);
    setOverlay(null);
    onPage(null);
  }, []);
  const switchTray = useCallback((index: number) => {
    moreRequested.current = false;
    select(-1);
    setLoaded(-1);
    setOffset(index);
  }, []);
  useEffect(() => {
    if (!moreRequested.current || isLoadingMore) return;
    moreRequested.current = false;
    if (next) switchTray(offset + PER_TRAY);
  }, [isLoadingMore, next, offset, switchTray, errorMessage]);
  const back = useCallback(() => {
    moreRequested.current = false;
    input.release();
    setDesk(false);
    select(-1);
    setLoaded(-1);
  }, [input]);
  const pick = useCallback(
    (target: LabTarget) => {
      if (paused) return;
      if (typeof target === 'number') {
        if (disks[target]) select(prev => (prev === target ? -1 : target));
      } else if (target === 'eject') select(-1);
      else if (target === 'open') {
        if (path) router.push(path);
      } else {
        input.release();
        if (target === 'desk') setDesk(true);
        else setOverlay(target);
      }
    },
    [disks, input, path, paused, router],
  );
  useEffect(() => {
    if (!ready || paused) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLSelectElement ||
        e.repeat ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        isTypingTarget(e.target)
      )
        return;
      if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('button,a')) return;
      if (atDesk) {
        if (e.key === 'Escape') {
          if (selected >= 0) select(-1);
          else back();
        } else if (/^[1-8]$/.test(e.key)) pick(Number(e.key) - 1);
        else if (e.key === 'Enter' && path) pick('open');
      } else if (near && (e.code === 'KeyE' || e.key === 'Enter')) pick(near);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [atDesk, back, near, path, paused, pick, ready, selected]);
  const names = { desk: t('desk'), scope: t('scopeTitle'), notes: t('notesTitle') };
  return (
    <>
      <LabCanvas
        {...{ input, atDesk, paused, bleed, reduced, disks, selected, aim, onReady }}
        page={page}
        reading={overlay === 'notes'}
        onNearby={setNear}
        onPick={pick}
        onLoaded={setLoaded}
      />
      <div className={shadeClass} aria-hidden />
      {!ready && <SceneLoadingShell className={css({ position: 'absolute', inset: '0' })} />}
      {ready && (
        <div className={overlayClass} inert={paused}>
          <nav aria-label={t('name')} className={topClass}>
            {atDesk ? (
              <button type="button" aria-label={t('back')} className={btn} onClick={back}>
                ← {t('back')}
              </button>
            ) : (
              <Link className={btn} href="/" prefetch={false}>
                ← {t('village')}
              </Link>
            )}
            <Link className={btn} href="/project" prefetch={false}>
              {t('list')}
            </Link>
          </nav>

          {atDesk ? (
            <div
              role="group"
              aria-label={names.desk}
              ref={tray}
              tabIndex={-1}
              className={trayClass}
            >
              <div aria-live="polite" className={row}>
                {path && current ? (
                  <Link className={openClass} href={path} prefetch={false}>
                    {current.title} ↗
                  </Link>
                ) : selected >= 0 ? (
                  <span className={notice}>{t('reading')}</span>
                ) : (
                  !disks.length && <span className={notice}>{project('emptyProjects')}</span>
                )}
              </div>
              <div className={tools}>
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
                {!!disks.length && (
                  <label className={choose}>
                    {t('choose')} ⌄
                    <select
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
                )}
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
                <button
                  type="button"
                  className={toolButton}
                  aria-label={t('eject')}
                  hidden={selected < 0}
                  onClick={() => pick('eject')}
                >
                  ⏏
                </button>
                <button type="button" className={toolButton} onClick={() => pick('notes')}>
                  {names.notes}
                </button>
              </div>
            </div>
          ) : (
            <div role="group" className={stationClass} aria-label={t('name')}>
              {(['scope', 'desk', 'notes'] as const).map(id => (
                <button
                  type="button"
                  ref={id === 'desk' ? computerButton : undefined}
                  aria-label={names[id]}
                  key={id}
                  className={btn}
                  data-near={near === id}
                  onClick={() => pick(id)}
                >
                  {near === id && <kbd>E </kbd>}
                  {names[id]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {ready && !paused && !atDesk && <WalkStick onMove={input.setStick} />}
      {overlay === 'scope' && <LabTelescope initialAim={aim} onAim={onAim} onClose={close} />}
      {overlay === 'notes' && (
        <LabNotebook sample={initial.sample} onPage={onPage} onClose={close} />
      )}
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
  insetInline: '0',
  insetBlock: '[var(--scene-bleed, 0px)]',
  pointerEvents: 'none',
  '&[inert]': { visibility: 'hidden' },
});
const shadeClass = css({
  position: 'absolute',
  inset: '0',
  background:
    '[linear-gradient(180deg,rgba(20,12,8,.55),transparent 22%,transparent 76%,rgba(20,12,8,.38))]',
  pointerEvents: 'none',
});
const topClass = css({
  position: 'absolute',
  top: '[calc(var(--global-nav-height,5.5rem) + .5rem)]',
  insetInline: '4',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
});
const control = {
  borderRadius: 'full',
  backgroundColor: '[rgb(33 24 20 / .78)]',
  color: 'white',
  fontSize: 'sm',
  py: '2',
  px: '3',
  minHeight: '10',
  display: 'inline-flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '1',
  pointerEvents: 'auto',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _hover: { backgroundColor: '[#403023]' },
} as const;
const btn = css(control, {
  minWidth: '10',
  _disabled: { opacity: '.55' },
  '&[data-near=true]': { backgroundColor: '[#ffe5b1]', color: '[#402c1e]' },
});
const openClass = css(control, {
  backgroundColor: '[#ffe5b1]',
  color: '[#402c1e]',
  maxWidth: 'full',
  overflow: 'hidden',
  _hover: { backgroundColor: '[#ffda8b]' },
});
const tools = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexWrap: 'wrap',
  maxWidth: 'full',
  backgroundColor: '[rgb(32 22 16 / .86)]',
  borderRadius: '2xl',
  p: '1',
  color: 'white',
  fontSize: 'sm',
  pointerEvents: 'auto',
});
const toolStyle = {
  minHeight: '10',
  minWidth: '10',
  px: '2',
  borderRadius: 'xl',
  cursor: 'pointer',
  _focusVisible: { outline: '[2px solid white]' },
  _hover: { backgroundColor: '[rgb(255 255 255 / .13)]' },
} as const;
const toolButton = css(toolStyle, {
  _disabled: { opacity: '.55' },
  '&[hidden]': { display: 'none' },
});
const choose = css(toolStyle, {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  _focusWithin: { outline: '[2px solid white]' },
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
const notice = css(control, { pointerEvents: 'none' });
const row = css({
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '1',
  flexWrap: 'wrap',
});
const bottom = {
  position: 'absolute',
  insetInline: '2',
  bottom: '[max(1.25rem,env(safe-area-inset-bottom))]',
  display: 'flex',
  gap: '2',
  alignItems: 'center',
  justifyContent: 'center',
} as const;
const stationClass = css(bottom, {
  '@media (any-pointer:coarse) and (orientation:portrait)': {
    bottom: '[max(8.75rem,env(safe-area-inset-bottom))]',
  },
});
const trayClass = css(bottom, {
  width: '[fit-content]',
  maxWidth: '[calc(100% - 1rem)]',
  mx: 'auto',
  borderRadius: 'xl',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[4px]' },
  flexDirection: 'column',
});
