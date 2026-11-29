import React, { type ImgHTMLAttributes, type RefObject } from 'react';

type WorkImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  ref?: RefObject<HTMLImageElement | null> | ((image: HTMLImageElement | null) => void);
};

/**
 * 작품 이미지입니다. 요청마다 권한을 확인하는 이미지라 공용 캐시에 남는 `next/image`를 쓰지 않습니다.
 */
export const WorkImage = ({ alt, ...props }: WorkImageProps) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img {...props} alt={alt} />
);
