import type { ImgHTMLAttributes } from 'react';

type NextImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
};

const fillStyle = { height: '100%', inset: 0, position: 'absolute', width: '100%' } as const;

/** 목록 썸네일은 지금도 `unoptimized`라 원본 주소를 그대로 씁니다. */
const Image = ({ fill, priority, style, unoptimized: _unoptimized, ...props }: NextImageProps) => (
  <img
    decoding="async"
    loading={priority ? 'eager' : 'lazy'}
    {...props}
    style={fill ? { ...fillStyle, ...style } : style}
  />
);

export default Image;
