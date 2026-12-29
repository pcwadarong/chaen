'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { wheelFactor } from '@/entities/walker/model/camera-input';
import {
  CONSTELLATIONS,
  dragSky,
  getStarBands,
  LENS_SIZE,
  locateSky,
  SKY_HOME,
  SKY_ZOOM,
  type SkyAim,
  zoomSky,
} from '@/widgets/project-lab/model/sky';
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

/** 배경은 렌즈 바깥 그룹의 이동과 확대를 그대로 따릅니다. */
const StarFieldBase = () => (
  <>
    {getStarBands().map(({ color, path, size }) => (
      <path
        key={color}
        d={path}
        stroke={color}
        strokeWidth={size}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    ))}
  </>
);
const StarField = React.memo(StarFieldBase);

/** 드래그 중에는 별자리 이름이 렌즈 가장자리를 지날 때만 해당 별자리를 다시 그립니다. */
const ConstellationBase = ({
  group,
  zoom,
  label,
}: {
  group: (typeof CONSTELLATIONS)[number];
  zoom: number;
  label: string | null;
}) => {
  const {
    stars,
    route,
    caption: [x, y],
  } = group;
  return (
    <g>
      <polyline
        fill="none"
        stroke="#ffe2a8"
        strokeOpacity=".64"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
        points={route.map(i => stars[i]?.join(',')).join(' ')}
      />
      {stars.map(([sx, sy], index) => (
        <g key={sx} transform={`translate(${sx} ${sy}) scale(${1 / zoom})`}>
          <circle r={index === 0 ? 9 : 7} fill="#ffdf9d" opacity=".18" />
          <circle r={index === 0 ? 3.6 : 2.8} fill="#fff0c2" />
          {index === 0 && (
            <path d="M-12 0L0 -.9L12 0L0 .9Z M0 -12L.9 0L0 12L-.9 0Z" fill="#fff3d2" />
          )}
        </g>
      ))}
      {label && (
        <text
          transform={`translate(${x} ${y}) scale(${1 / zoom})`}
          fill="#ffedc4"
          fontSize="12"
          fontWeight="600"
          textAnchor="middle"
        >
          {label}
        </text>
      )}
    </g>
  );
};
const Constellation = React.memo(ConstellationBase);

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
      <p className={captionClass}>{t('scopeTitle')}</p>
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
        </svg>
      </div>
      <output className={readoutClass}>
        {t('scopeReadout', { yaw: angle(yaw), pitch: angle(pitch), zoom: zoom.toFixed(1) })}
      </output>
      <div className={controlsClass}>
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
      <p className={hintClass}>{t('scopeHint')}</p>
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
  background: '[radial-gradient(ellipse at 50% 41%, #324d60, #101e2a 65%, #080f1b)]',
  color: '[#ffe8b7]',
  gap: '[clamp(0.6rem,2dvh,1.4rem)]',
  userSelect: 'none',
});
const captionClass = css({
  fontSize: '[1rem]',
  letterSpacing: '[0.1em]',
  fontWeight: 'bold',
  mb: '[1rem]',
});
const readoutClass = css({
  fontVariantNumeric: 'tabular-nums',
  fontSize: '[clamp(0.85rem,3.5vw,1rem)]',
  mt: '[1rem]',
  fontWeight: 'bold',
});
const hintClass = css({
  color: '[#b3c5d3]',
  fontSize: '[0.875rem]',
  textAlign: 'center',
  '@media (max-height: 33rem)': { display: 'none' },
});
const lensClass = css({
  position: 'relative',
  width: '[min(83vw,56dvh,calc(100dvh - 13rem),38rem)]',
  aspectRatio: '[1]',
  flexShrink: 0,
  touchAction: 'none',
  cursor: 'grab',
  _active: { cursor: 'grabbing' },
  borderRadius: 'full',
  background: '[radial-gradient(ellipse at 40% 61%, #455784, #292f61 56%, #0a1035 80%)]',
  boxShadow:
    '[inset 0 0 44px 7px #030923, 0 0 0 0.18rem #34251e, 0 0 0 0.38rem #a3713c, 0 0 0 0.5rem #ffe2a2, 0 0 0 0.85rem #cc984e, 0 0 0 0.98rem #603c26, 0 0.7rem 2.5rem 1rem #070f1b99]',
  '& svg': { display: 'block', borderRadius: 'full', overflow: 'hidden' },
  _after: {
    content: '""',
    position: 'absolute',
    inset: '[-0.85rem]',
    borderRadius: 'full',
    background: '[repeating-conic-gradient(#73512a 0deg 0.55deg, transparent 0.55deg 5deg)]',
    maskImage: '[radial-gradient(closest-side,transparent 97%,black 97%)]',
    pointerEvents: 'none',
  },
});
const controlsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '[0.9rem]',
  '& button': {
    cursor: 'pointer',
    minWidth: '[2.8rem]',
    height: '[2.8rem]',
    fontSize: '[1.25rem]',
    fontWeight: 'bold',
    color: '[inherit]',
    borderRadius: 'full',
    border: '[1px solid #d8ab6e]',
    background: '[#172734]',
    _hover: { background: '[#324455]' },
    _disabled: { opacity: 0.45, cursor: 'default' },
  },
  '& button:nth-child(2)': { fontSize: '[0.93rem]', px: '[1.3rem]' },
});
