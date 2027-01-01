import { useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { Look } from '@/entities/character/model/closet';
import type { Portrait } from '@/entities/scene/model/portrait';
import { sceneGlassPillClass } from '@/entities/scene/ui/scene-glass';
import { createLivePreview } from '@/features/customize-character/model/live-preview';
import { ClosetIcon } from '@/features/customize-character/ui/closet-icon';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

/** 선택한 파츠를 장면의 캐릭터에 입히고, 마지막 요청이 성공한 뒤에만 저장을 허용합니다. */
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
  const preview = useRef<ReturnType<typeof createLivePreview> | null>(null);
  const [request, retry] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'loadError'>('loading');
  useEffect(() => {
    const stage = createLivePreview(actorRef.current!, portrait);
    preview.current = stage;
    return () => {
      preview.current = null;
      stage.dispose();
    };
  }, [portrait]);
  useEffect(() => {
    const stage = preview.current!;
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
  }, [look, portrait, request, onReady, onPending]);
  useEffect(() => {
    preview.current?.focus(zoom);
  }, [portrait, zoom]);
  const angle = Math.PI / 6;
  return (
    <>
      <div
        ref={actorRef}
        aria-label={t('spin')}
        role="img"
        tabIndex={0}
        className={canvasClass}
        onPointerDown={event => {
          if (event.isPrimary) {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = event.clientX;
          }
        }}
        onPointerMove={event => {
          if (drag.current === null || !event.currentTarget.hasPointerCapture(event.pointerId))
            return;
          preview.current?.rotate(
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
            preview.current?.rotate(event.key === 'ArrowLeft' ? angle : -angle);
          }
        }}
      />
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
                retry(request + 1);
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
          onClick={() => preview.current?.wave()}
          disabled={status !== 'ready'}
        >
          <ClosetIcon name="wave" />
        </button>
      </div>
    </>
  );
};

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
