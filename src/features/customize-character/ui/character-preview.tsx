import { useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { ClosetScene } from '@/entities/character/lib/closet-scene';
import type { Look } from '@/entities/character/model/closet';
import type { Portrait } from '@/entities/scene/model/portrait';
import { sceneGlassPillClass } from '@/entities/scene/ui/scene-glass';
import { createLivePreview } from '@/features/customize-character/model/live-preview';
import { ClosetIcon } from '@/features/customize-character/ui/closet-icon';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

/** 캔버스를 교체해 WebGL 컨텍스트를 복구하고 같은 선택으로 다시 요청합니다. */
export const CharacterPreview = ({
  look,
  portrait,
  zoom,
  setZoom,
  onReady,
  onPending,
}: {
  look: Look;
  portrait: Portrait;
  zoom: boolean;
  setZoom: (zoom: boolean) => void;
  onReady: (look: Look | null) => void;
  onPending: (look: Look | null) => void;
}) => {
  const t = useTranslations('Closet');

  const actorRef = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const [stage, setStage] = useState<ClosetScene>();
  const [attempt, recreate] = useState(0);
  const [request, retry] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'loadError'>('loading');
  useEffect(() => {
    let stopped = false;
    let scene: ClosetScene | undefined;
    const surface = actorRef.current!;
    if (portrait.live) {
      const preview = createLivePreview(surface, portrait);
      setStage(preview);
      return preview.dispose;
    }
    const element = surface.querySelector('canvas')!;
    const failed = () => {
      if (!stopped) {
        scene?.dispose();
        scene = undefined;
        setStage(undefined);
        setStatus('loadError');
        onReady(null);
      }
    };
    element.addEventListener('webglcontextlost', failed);
    void import('@/entities/character/lib/closet-scene')
      .then(({ createClosetScene }) => {
        if (stopped) return;
        scene = createClosetScene(element, portrait);
        setStage(scene);
      })
      .catch(failed);
    return () => {
      stopped = true;
      element.removeEventListener('webglcontextlost', failed);
      scene?.dispose();
    };
  }, [attempt, onReady, portrait]);
  useEffect(() => {
    if (!stage) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setStatus('loading');
      onPending(look);
    }, 180);
    void stage
      .apply(look)
      .then(
        () => {
          if (active) {
            setStatus('ready');
            onReady(look);
          }
        },
        () => {
          if (active) {
            setStatus('loadError');
            onReady(null);
          }
        },
      )
      .finally(() => {
        clearTimeout(timer);
        if (active) onPending(null);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      onPending(null);
    };
  }, [look, stage, request, onReady, onPending]);
  useEffect(() => {
    stage?.focus(zoom);
  }, [stage, zoom]);
  const angle = Math.PI / 6;
  return (
    <>
      <div
        ref={actorRef}
        aria-label={t('spin')}
        role="img"
        tabIndex={0}
        className={cx(canvasClass, !portrait.live && actor)}
        onPointerDown={event => {
          if (event.isPrimary) {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = event.clientX;
          }
        }}
        onPointerMove={event => {
          if (drag.current === null || !event.currentTarget.hasPointerCapture(event.pointerId))
            return;
          stage?.rotate(
            ((drag.current - event.clientX) * Math.PI * 2) / event.currentTarget.clientWidth,
          );
          drag.current = event.clientX;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            stage?.rotate(event.key === 'ArrowLeft' ? angle : -angle);
          }
        }}
      >
        {!portrait.live && (
          <>
            {!zoom && status === 'ready' && <div className={shadow} />}
            <canvas aria-hidden="true" key={attempt} className={canvasClass} />
          </>
        )}
      </div>
      {status !== 'ready' && (
        <div
          role="status"
          className={status === 'loading' ? srOnlyClass : cx(sceneGlassPillClass, statusClass)}
        >
          {t(status)}
          {status === 'loadError' && (
            <button
              type="button"
              className={css({ textDecoration: 'underline', cursor: 'pointer' })}
              onClick={() => {
                setStatus('loading');
                // 파츠 요청만 실패했다면 기존 모델을 남긴 채 다시 입힙니다.
                if (stage) retry(request + 1);
                else recreate(attempt + 1);
              }}
            >
              {t('retry')}
            </button>
          )}
        </div>
      )}
      <div className={side}>
        <button
          className={cx(sceneGlassPillClass, round)}
          type="button"
          aria-label={t(zoom ? 'full' : 'zoom')}
          title={t(zoom ? 'full' : 'zoom')}
          onClick={() => setZoom(!zoom)}
        >
          <ClosetIcon name={zoom ? 'full' : 'zoom'} />
        </button>
        <button
          className={cx(sceneGlassPillClass, round)}
          type="button"
          aria-label={t('wave')}
          title={t('wave')}
          onClick={() => stage?.wave()}
          disabled={status !== 'ready'}
        >
          <ClosetIcon name="wave" />
        </button>
      </div>
    </>
  );
};

const actor = css({
  position: 'absolute',
  inset: '0',
  transformOrigin: '[50% 84%]',
  transform: '[var(--portrait-transform,scale(0))]',
});
const shadow = css({
  position: 'absolute',
  left: '[50%]',
  top: '[84%]',
  transform: '[translate(-50%,-50%)]',
  width: '[min(48%,30dvh)]',
  height: '[5%]',
  background: '[radial-gradient(ellipse,rgba(75,44,19,.52),transparent 70%)]',
});
const canvasClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  touchAction: 'none',
  cursor: 'grab',
  _active: { cursor: 'grabbing' },
  _focusVisible: { outlineOffset: '[-.25rem]' },
});
const statusClass = css({
  position: 'absolute',
  top: '[50%]',
  left: '[50%]',
  transform: '[translate(-50%,-50%)]',
  display: 'grid',
  gap: '2',
  textAlign: 'center',

  px: '5',
  py: '3',
  borderRadius: '[1.25rem]',
  fontSize: 'sm',
  fontWeight: 'semibold',
  width: '[max-content]',
  maxWidth: '[90%]',
});
const side = css({
  position: 'absolute',
  right: '[clamp(.75rem,2vw,2rem)]',
  top: '[clamp(.75rem,2vw,2rem)]',
  display: 'grid',
  gap: '2',
});
const round = css({
  display: 'grid',
  placeItems: 'center',
  width: '[clamp(2.5rem,5vw,3rem)]',
  aspectRatio: '[1]',

  borderRadius: 'full',
  _hover: { background: 'white' },
});
