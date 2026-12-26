'use client';

import React, { useEffect, useState } from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { ROOM_SPECS } from '@/widgets/gallery-room/model/rooms/room-specs';
import { LitGalleryRoom } from '@/widgets/gallery-room/ui/lit-room/lit-gallery-room';

type Exhibit = {
  hall: keyof typeof ROOM_SPECS;
  items: GalleryRoomItem[];
};

const ASPECTS = [1, 0.75, 1.4, 0.8, 1.6];
/** 빈 액자도 비교하도록 마지막 자리는 비웁니다. */
const EMPTY_SLOT_COUNT = 1;

/**
 * 위아래와 좌우가 뒤집히면 바로 보이는 견본 그림을 그립니다.
 */
const drawSample = (index: number, aspect: number) => {
  const canvas = document.createElement('canvas');
  canvas.height = 1200;
  canvas.width = Math.round(canvas.height * aspect);
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, `hsl(${index * 47} 70% 72%)`);
    gradient.addColorStop(1, `hsl(${index * 47 + 60} 60% 38%)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'white';
    context.font = '600 420px sans-serif';
    context.textAlign = 'center';
    context.fillText(String(index + 1), canvas.width / 2, canvas.height * 0.6);
    context.fillRect(60, 60, 160, 40);
  }

  return canvas.toDataURL('image/png');
};

/**
 * 주소로 고른 방에 견본 작품을 거는 화면입니다. DB와 이미지 서버를 쓰지 않습니다.
 */
export const GalleryRoomE2eFixture = () => {
  const [exhibit, setExhibit] = useState<Exhibit | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const requested = query.get('hall') ?? '';
    const hall = Object.hasOwn(ROOM_SPECS, requested)
      ? (requested as Exhibit['hall'])
      : 'commission';
    const { slots } = ROOM_SPECS[hall];

    setExhibit({
      hall,
      items: slots.slice(0, slots.length - EMPTY_SLOT_COUNT).map((slot, index) => {
        const aspect = ASPECTS[index % ASPECTS.length];
        const src = drawSample(index, aspect);

        return {
          aspect,
          description: '',
          fullSrc: src,
          id: String(index),
          period: '',
          slotId: slot.id,
          thumbSrc: src,
          title: `견본 ${index + 1}`,
          wallSrc: src,
        };
      }),
    });
  }, []);

  if (!exhibit) return null;

  return (
    <main className={pageClass} data-hide-app-frame-footer="true">
      <LitGalleryRoom items={exhibit.items} name={exhibit.hall} spec={ROOM_SPECS[exhibit.hall]} />
    </main>
  );
};

/* 실제 관 페이지(`gallery-hall-page.tsx`)와 같은 높이입니다. */
const pageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
});
