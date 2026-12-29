import React, { type ImgHTMLAttributes, type RefObject } from 'react';

type WorkImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  ref?: RefObject<HTMLImageElement | null> | ((image: HTMLImageElement | null) => void);
};

/**
 * 작품 이미지입니다. 요청마다 권한을 확인하는 이미지라 이미지 최적화 서버를 거치지 않습니다.
 */
export const WorkImage = ({ alt, ...props }: WorkImageProps) => <img {...props} alt={alt} />;
