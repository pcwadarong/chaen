import { startTransition, StrictMode, use } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HydratedRouter } from 'react-router/dom';

// 이동이 시작된 문서에서는 렌더를 재개하지 않고, 브라우저가 교체할 때까지 서버 화면을 유지합니다.
const waitForDocumentReplacement = new Promise<never>(() => undefined);

/** 작업을 예약한 뒤에도 뒤로 갈 수 있어 라우터가 처음 그려질 때 주소 이동 여부를 확인합니다. */
const ClientRouter = () => {
  if ('__chaenLeaving' in window) return use(waitForDocumentReplacement);
  return <HydratedRouter />;
};

const start = () =>
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <ClientRouter />
      </StrictMode>,
    );
  });

// 마을은 첫 화면의 스타일만 먼저 그립니다. 전체 스타일이 오기 전에 화면을 이어받으면, 그 뒤에 나타나는
// 설정 창이나 버튼이 맨 모양으로 보입니다. 못 받으면 새로고침(`asset-recovery.ts`)에 맡기고 시작합니다.
const lateStyles = document.querySelector('link[data-late]');
if (lateStyles) {
  lateStyles.addEventListener('load', start, { once: true });
  lateStyles.addEventListener('error', start, { once: true });
} else start();
