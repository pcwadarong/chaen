'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';
import { ProjectLab } from '@/widgets/project-lab';

/** 공개 목록을 바꾸지 않고 여덟 칸, 다음 묶음, 노트 넘김을 확인하는 연구실입니다. */
const LabFixture = () => {
  // 같은 탭에서 목록 보기로 나가도 가상 디스켓이 공개 프로젝트 캐시에 남지 않게 합니다.
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <ProjectLab
        initialCursor={null}
        initialItems={[
          'Snowfight',
          'Photo Diary',
          'Village',
          'Studio',
          'Moonlight',
          'Orchard',
          'Stargazer',
          'Letters',
          'Overlook',
        ].map((title, index) => ({
          title,
          id: String(index),
          slug: index === 1 ? 'photo' : title.toLowerCase(),
          description: null,
          period_end: null,
          period_start: null,
          thumbnail_url: null,
        }))}
        sample={{
          items: [
            {
              id: '1',
              slug: 'morning',
              title: '아침의 관측소',
              description: '나뭇잎 사이로 흘러가는 구름을 그렸다.',
              thumbnail_url: WINDOW_VIEWS.morning,
              publish_at: '2026-06-04',
            },
            {
              id: '2',
              slug: 'sunset',
              title: '해 질 무렵',
              description: '서쪽 능선에 분홍빛이 남았다.',
              thumbnail_url: WINDOW_VIEWS.sunset,
              publish_at: '2026-06-03',
            },
            {
              id: '3',
              slug: 'moon',
              title: '달이 뜨는 밤',
              description: '구름 뒤로 숨은 달이 다시 보였다.',
              thumbnail_url: WINDOW_VIEWS.evening,
              publish_at: '2026-06-02',
            },
          ],
          nextCursor: null,
          totalCount: 3,
        }}
        fallback={<p>3D unavailable</p>}
      />
    </QueryClientProvider>
  );
};
export default LabFixture;
