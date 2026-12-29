import React from 'react';
import { css } from 'styled-system/css';

import { type CONSTELLATIONS, getGlints, getStarBands } from '@/widgets/project-lab/model/sky';

/** 성운의 자리와 색입니다. 은하수처럼 왼쪽 아래에서 오른쪽 위로 이어집니다. */
const NEBULAE = [
  { cx: -430, cy: 190, fill: 'violet', rx: 330, ry: 150 },
  { cx: -190, cy: 70, fill: 'teal', rx: 300, ry: 130 },
  { cx: 40, cy: 30, fill: 'violet', rx: 290, ry: 150 },
  { cx: 120, cy: -70, fill: 'rose', rx: 230, ry: 110 },
  { cx: 330, cy: -90, fill: 'teal', rx: 300, ry: 140 },
  { cx: 520, cy: -200, fill: 'violet', rx: 300, ry: 150 },
] as const;
const PAINTS = {
  amber: '#ffb27a',
  blue: '#8fb8ff',
  rose: '#d85f9f',
  teal: '#2f9fb8',
  violet: '#6c55d8',
  white: '#e4ecff',
} as const;
/** 별똥별이 지나는 자리입니다. 시작 시각이 서로 달라 한꺼번에 떨어지지 않습니다. */
const METEORS = [
  { delay: 1.2, every: 9, length: 92, x: 20, y: -150 },
  { delay: 5.1, every: 13, length: 64, x: 120, y: -110 },
  { delay: 8.4, every: 17, length: 116, x: -40, y: -165 },
  { delay: 9, every: 17, length: 54, x: 10, y: -140 },
] as const;

/** 빛 번짐에 쓰는 색입니다. 흐림 필터는 끌 때마다 다시 계산되어, 그라데이션으로 대신합니다. */
export const SkyPaints = React.memo(() => (
  <defs>
    {Object.entries(PAINTS).map(([name, color]) => (
      <radialGradient id={`sky-${name}`} key={name}>
        <stop offset="0" stopColor={color} />
        <stop offset="0.35" stopColor={color} stopOpacity="0.4" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
    ))}
    <linearGradient id="sky-meteor">
      <stop offset="0" stopColor="#bcd3ff" stopOpacity="0" />
      <stop offset="1" stopColor="#ffffff" />
    </linearGradient>
  </defs>
));
SkyPaints.displayName = 'SkyPaints';

/** 성운과 배경 별입니다. 렌즈 바깥 그룹의 이동과 확대를 그대로 따릅니다. */
export const StarField = React.memo(() => (
  <>
    {NEBULAE.map(({ cx, cy, fill, rx, ry }) => (
      <ellipse
        cx={cx}
        cy={cy}
        fill={`url(#sky-${fill})`}
        key={cx}
        opacity="0.38"
        rx={rx}
        ry={ry}
        transform={`rotate(-24 ${cx} ${cy})`}
      />
    ))}
    {getStarBands().map(({ color, path, size }) => (
      <path
        d={path}
        key={color}
        stroke={color}
        strokeLinecap="round"
        strokeWidth={size}
        vectorEffect="non-scaling-stroke"
      />
    ))}
    {getGlints().map(({ delay, hue, period, size, x, y }) => (
      <g key={`${x} ${y}`} transform={`translate(${x} ${y}) scale(${size})`}>
        <g
          className={twinkleClass}
          style={{ animationDelay: `${delay}s`, animationDuration: `${period}s` }}
        >
          <circle fill={`url(#sky-${hue})`} r="7" />
          <path d={SPARKLE} fill="#ffffff" />
        </g>
      </g>
    ))}
  </>
));
StarField.displayName = 'StarField';

type ConstellationProps = {
  group: (typeof CONSTELLATIONS)[number];
  label: string | null;
  zoom: number;
};

/** 드래그 중에는 별자리 이름이 렌즈 가장자리를 지날 때만 해당 별자리를 다시 그립니다. */
export const Constellation = React.memo(({ group, label, zoom }: ConstellationProps) => {
  const {
    caption: [x, y],
    hues,
    route,
    stars,
  } = group;

  return (
    <g>
      <polyline
        fill="none"
        points={route.map(i => stars[i]?.join(',')).join(' ')}
        stroke="#b9ccff"
        strokeOpacity="0.42"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      {stars.map(([sx, sy], index) => (
        <g key={sx} transform={`translate(${sx} ${sy}) scale(${(index % 3 ? 0.85 : 1.15) / zoom})`}>
          <circle fill={`url(#sky-${hues[index]})`} r="17" />
          <g
            className={twinkleClass}
            style={{
              animationDelay: `${index * -0.9}s`,
              animationDuration: `${3.4 + index * 0.5}s`,
            }}
          >
            <path d={SPARKLE} fill="#ffffff" transform="scale(1.9)" />
          </g>
          <circle fill="#ffffff" r="2.1" />
        </g>
      ))}
      {label ? (
        <text
          fill="#dbe5ff"
          fontSize="11"
          fontWeight="500"
          letterSpacing="0.6"
          textAnchor="middle"
          transform={`translate(${x} ${y}) scale(${1 / zoom})`}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
});
Constellation.displayName = 'Constellation';

/** 렌즈를 스쳐 가는 별똥별입니다. 하늘을 돌려도 늘 렌즈 안을 지납니다. 동작 줄이기에서는 그리지 않습니다. */
export const Meteors = React.memo(() => (
  <g aria-hidden="true">
    {METEORS.map(({ delay, every, length, x, y }) => (
      <g key={delay} transform={`translate(${x} ${y}) rotate(142)`}>
        <g
          className={meteorClass}
          style={{ animationDelay: `${delay}s`, animationDuration: `${every}s` }}
        >
          <path d={`M0 0L${length} -0.9L${length} 0.9Z`} fill="url(#sky-meteor)" />
          <circle cx={length} fill="url(#sky-white)" r="5" />
        </g>
      </g>
    ))}
  </g>
));
Meteors.displayName = 'Meteors';

/** 가운데가 잘록한 네 갈래 빛입니다. */
const SPARKLE = 'M0 -6Q0.35 -0.35 6 0Q0.35 0.35 0 6Q-0.35 0.35 -6 0Q-0.35 -0.35 0 -6Z';

const twinkleClass = css({
  animation: '[sky-twinkle 4s ease-in-out infinite]',
  _motionReduce: { animation: '[none]' },
});
const meteorClass = css({
  opacity: '0',
  animation: '[sky-meteor 12s linear infinite]',
  _motionReduce: { display: 'none' },
});
