'use client';

import React, { useEffect, useState } from 'react';
import { css } from 'styled-system/css';

import { GalleryLobby, type GalleryLobbyHall } from '@/widgets/gallery-room/ui/lobby/gallery-lobby';

/** 열린 문, 줄을 친 문, 닫힌 문을 하나씩 보입니다. */
const MIXED: GalleryLobbyHall[] = [
  { access: 'open', hallId: 'illustration', name: 'Illustration' },
  { access: 'locked', hallId: 'commission', name: 'Commercial' },
  { access: 'closed', hallId: 'photo', name: 'Photography' },
];

/** 로비를 DB 없이 띄웁니다. `?doors=open`이면 문을 모두 엽니다. */
export const GalleryLobbyE2eFixture = () => {
  const [halls, setHalls] = useState<GalleryLobbyHall[] | null>(null);

  useEffect(() => {
    const isAllOpen = new URLSearchParams(window.location.search).get('doors') === 'open';
    setHalls(isAllOpen ? MIXED.map(hall => ({ ...hall, access: 'open' })) : MIXED);
  }, []);

  if (!halls) return null;

  return (
    <main className={pageClass} data-hide-app-frame-footer="true">
      <GalleryLobby halls={halls} />
    </main>
  );
};

/* 실제 로비 페이지(`gallery-lobby-page.tsx`)와 같은 높이입니다. */
const pageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
});
