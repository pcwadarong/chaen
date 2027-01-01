import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HydratedRouter } from 'react-router/dom';

// 뒤로 가서 새 문서를 기다리는 동안 이전 페이지의 스크립트가 도착할 수 있습니다.
// 이때 이전 데이터로 새 주소를 그리면 라우터 오류 화면이 잠깐 나타납니다.
if (!('__chaenLeaving' in window)) {
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <HydratedRouter />
      </StrictMode>,
    );
  });
}
