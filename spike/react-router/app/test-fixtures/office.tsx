'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useState } from 'react';

import { Office } from '@/widgets/office';

/** 실제 경력과 회사 코드를 배포하지 않고 긴 문서와 프린터를 살펴봅니다. */
const OfficeFixture = () => {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Office
        fallback={<p>3D unavailable</p>}
        resume={
          <>
            <h1>이력서</h1>
            {Array.from({ length: 20 }, (_, i) => (
              <section key={i}>
                <h2>작업 기록 {i + 1}</h2>
                <p>공개 프로젝트와 서비스에서 맡은 일을 정리합니다.</p>
              </section>
            ))}
          </>
        }
      />
    </QueryClientProvider>
  );
};
export default OfficeFixture;
