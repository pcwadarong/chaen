'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { ROOM_WEBP, WINDOW_VIEWS } from '@/entities/scene/model/interior-maps';
import { ProjectLab } from '@/widgets/project-lab';

// 노트의 썸네일은 일반 Image로 읽으므로 창밖 배경을 굽기 전의 WebP를 씁니다.
const morning = ROOM_WEBP[WINDOW_VIEWS.morning] ?? null;
const sunset = ROOM_WEBP[WINDOW_VIEWS.sunset] ?? null;
const evening = ROOM_WEBP[WINDOW_VIEWS.evening] ?? null;

/** 두 펼침면을 채우는 글입니다. 여러 줄 제목과 썸네일이 없는 글을 함께 넣어 둡니다. */
const NOTES = (
  [
    ['morning', '아침의 관측소', morning],
    ['sunset', '해 질 무렵', sunset],
    ['moon', '달이 뜨는 밤', evening],
    ['walk', '3D 방을 걸어 다니는 포트폴리오를 만들며 조이스틱과 카메라를 맞춘 기록', morning],
    ['heat', '휴대폰에서 뜨거워지지 않는 3D 화면', null],
    ['button', '버튼을 하나만 남기기까지', sunset],
    ['editor', '글쓰기 에디터를 패키지로 떼어내기', null],
    ['color', '다크 모드 색을 다시 고른 이유', evening],
    ['stars', '망원경에 별자리를 그려 넣기', evening],
    ['guestbook', '방명록을 쪽지처럼 바꾼 날', null],
  ] as const
).map(([slug, title, thumbnail_url], index) => ({
  id: String(index + 1),
  slug,
  title,
  description: null,
  thumbnail_url,
  publish_at: `2026-06-${String(14 - index).padStart(2, '0')}`,
}));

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
          thumbnail_url: title === 'Studio' ? '/thumbnail.png' : null,
        }))}
        sample={{
          items: NOTES,
          nextCursor: null,
          totalCount: NOTES.length,
        }}
        fallback={<p>3D unavailable</p>}
      />
    </QueryClientProvider>
  );
};
export default LabFixture;
