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

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <ClientRouter />
    </StrictMode>,
  );
});
