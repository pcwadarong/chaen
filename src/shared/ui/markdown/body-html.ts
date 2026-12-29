import { createContext } from 'react';

/**
 * 서버가 만들어 둔 본문 HTML입니다. 배포 빌드에서 `MarkdownRenderer` 자리에 들어갑니다.
 * `id`가 바뀌면 본문을 새로 붙입니다.
 */
export const BodyHtmlContext = createContext<{ html: string; id: string } | null>(null);
