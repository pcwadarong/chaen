'use client';

import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { sceneGlassPillClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
import { wheelFactor } from '@/entities/walker/model/camera-input';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import {
  CONSTELLATIONS,
  dragSky,
  LENS_SIZE,
  locateSky,
  SKY_HOME,
  SKY_ZOOM,
  type SkyAim,
  zoomSky,
} from '@/widgets/project-lab/model/sky';
import {
  Constellation,
  Meteors,
  SkyPaints,
  StarField,
} from '@/widgets/project-lab/ui/lab-night-sky';
import { LabViewer } from '@/widgets/project-lab/ui/lab-viewer';

type TelescopeProps = {
  initialAim?: Pick<SkyAim, 'yaw' | 'pitch'>;
  onAim: (yaw: number, pitch: number) => void;
  onClose: () => void;
};
type Point = { x: number; y: number };

/** 부호를 포함한 관측각을 표시합니다. 작은 음수는 0도로 합칩니다. */
const angle = (degrees: number) => {
  const rounded = Math.round(degrees);
  return rounded > 0 ? `+${rounded}` : String(rounded);
};

/** 렌즈를 끌거나 두 손가락을 벌려 별지도를 둘러봅니다. 돔과 경통에는 배율을 뺀 각도만 전달합니다. */
export const LabTelescope = ({ initialAim, onAim, onClose }: TelescopeProps) => {
  const t = useTranslations('Lab');
  const lens = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Point>());
  const [view, setView] = useState(() => ({ ...SKY_HOME, ...initialAim }));
  const { yaw, pitch, zoom } = view;
  const at = locateSky(view);

  useEffect(() => {
    onAim(yaw, pitch);
  }, [yaw, pitch, onAim]);

  useEffect(() => {
    const frame = lens.current;
    if (!frame) return;
    /** 트랙패드로 관측할 때 브라우저 화면 전체가 확대되지 않게 합니다. */
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = wheelFactor(event, frame.clientHeight);
      setView(current => zoomSky(current, factor));
    };
    frame.addEventListener('wheel', wheel, { passive: false });
    return () => frame.removeEventListener('wheel', wheel);
  }, []);

  /** 둘러보던 중심을 유지하고 배율만 조절합니다. */
  const magnify = (factor: number) => setView(current => zoomSky(current, factor));

  /** 손가락 두 개가 모두 닿았을 때만 간격을 잽니다. */
  const gap = () => {
    const [a, b] = fingers.current.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  /** 포인터가 렌즈 바깥으로 나가도 마지막 움직임까지 받습니다. */
  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };

  /** 한 손가락은 이동하고 두 손가락은 배율만 바꿉니다. */
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const { clientX: x, clientY: y, pointerId } = event;
    const previous = fingers.current.get(pointerId);
    if (!previous) return;
    const distance = gap();
    fingers.current.set(pointerId, { x, y });
    if (fingers.current.size === 2 && distance > 0 && gap() > 0) magnify(gap() / distance);
    else if (fingers.current.size === 1) {
      const diameter = event.currentTarget.clientWidth;
      setView(current => dragSky(current, x - previous.x, y - previous.y, diameter));
    }
  };

  /** 취소와 캡처 해제까지 포함해 손을 놓은 자리를 비웁니다. */
  const release = (event: React.PointerEvent) => fingers.current.delete(event.pointerId);

  /** 방향키로 하늘을 훑고 Home으로 원점에 돌아옵니다. */
  const keys = (event: React.KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case 'Home':
        setView(SKY_HOME);
        break;
      case '+':
      case '=':
        magnify(1.3);
        break;
      case '-':
        magnify(1 / 1.3);
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowDown':
      case 'ArrowUp': {
        const dx = event.key === 'ArrowLeft' ? 36 : event.key === 'ArrowRight' ? -36 : 0;
        const dy = event.key === 'ArrowDown' ? -36 : event.key === 'ArrowUp' ? 36 : 0;
        setView(current => dragSky(current, dx, dy, LENS_SIZE));
        break;
      }
      default:
        return;
    }
    event.stopPropagation();
    event.preventDefault();
  };

  return (
    <LabViewer title={t('scopeTitle')} className={skyClass} onClose={onClose} onKeyDown={keys}>
      <div
        ref={lens}
        className={lensClass}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <svg
          viewBox="-172 -172 344 344"
          width="100%"
          height="100%"
          role="img"
          aria-label={t(closest(view))}
        >
          <SkyPaints />
          <g transform={`translate(${at.x} ${at.y}) scale(${zoom})`}>
            <StarField />
            {CONSTELLATIONS.map(group => {
              const [x, y] = group.caption;
              const visible =
                Math.hypot(Math.abs(x * zoom + at.x) + 48, Math.abs(y * zoom + at.y) + 8) < 166;
              return (
                <Constellation
                  key={group.name}
                  group={group}
                  zoom={zoom}
                  label={visible ? t(group.name) : null}
                />
              );
            })}
          </g>
          <Meteors />
        </svg>
      </div>
      <output className={srOnlyClass}>
        {t('scopeReadout', { yaw: angle(yaw), pitch: angle(pitch), zoom: zoom.toFixed(1) })}
      </output>
      <p className={srOnlyClass}>{t('scopeHint')}</p>
      <div className={cx(sceneGlassThemeClass, sceneGlassPillClass, controlsClass)}>
        <button
          type="button"
          aria-label={t('scopeZoomOut')}
          aria-disabled={zoom <= SKY_ZOOM.min}
          onClick={() => zoom > SKY_ZOOM.min && magnify(1 / 1.3)}
        >
          −
        </button>
        <button type="button" onClick={() => setView(SKY_HOME)}>
          {t('scopeReset')}
        </button>
        <button
          type="button"
          aria-label={t('scopeZoomIn')}
          aria-disabled={zoom >= SKY_ZOOM.max}
          onClick={() => zoom < SKY_ZOOM.max && magnify(1.3)}
        >
          +
        </button>
      </div>
    </LabViewer>
  );
};

/** 보조기기에는 시야 중심에 가장 가까운 별자리를 알려줍니다. */
const closest = (view: SkyAim) => {
  const { x, y } = locateSky(view);
  /** 각 별자리의 중심에서 렌즈 중앙까지 거리입니다. */
  const distance = (group: (typeof CONSTELLATIONS)[number]) =>
    Math.hypot(x + group.caption[0] * view.zoom, y + (group.caption[1] - 85) * view.zoom);
  return CONSTELLATIONS.reduce((best, group) => (distance(group) < distance(best) ? group : best))
    .name;
};

const skyClass = css({
  background: '[radial-gradient(ellipse at 50% 45%, #101529, #070914 55%, #020308)]',
  color: 'white',
  gap: '3',
  userSelect: 'none',
});
/* 바깥이 어두울수록 렌즈 안의 별이 밝아 보입니다. 테두리는 얇은 놋쇠 한 줄만 둡니다. */
const lensClass = css({
  position: 'relative',
  width: '[min(90vw, calc(100dvh - 11rem), 44rem)]',
  aspectRatio: '[1]',
  flexShrink: 0,
  touchAction: 'none',
  cursor: 'grab',
  _active: { cursor: 'grabbing' },
  borderRadius: 'full',
  background: '[#050816]',
  boxShadow:
    '[0 0 0 0.12rem #c79a5b, 0 0 0 0.5rem #14121a, 0 0 0 0.56rem rgb(199 154 91 / 0.35), 0 0 5rem 0.5rem rgb(82 92 190 / 0.22)]',
  '& svg': { display: 'block', borderRadius: 'full', overflow: 'hidden' },
  // 렌즈 가장자리로 갈수록 어두워집니다.
  _after: {
    content: '""',
    position: 'absolute',
    inset: '0',
    borderRadius: 'full',
    background: '[radial-gradient(closest-side, transparent 72%, rgb(2 3 10 / 0.85))]',
    pointerEvents: 'none',
  },
});
const controlsClass = css({
  display: 'flex',
  alignItems: 'center',
  mt: '4',
  p: '1',
  '& button': {
    cursor: 'pointer',
    minWidth: '11',
    height: '11',
    px: '3',
    fontWeight: 'semibold',
    borderRadius: 'full',
    '@media (hover: hover)': { _hover: { backgroundColor: 'surfaceMuted' } },
    '&[aria-disabled="true"]': { opacity: '0.45', cursor: 'default' },
    _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]' },
  },
});
