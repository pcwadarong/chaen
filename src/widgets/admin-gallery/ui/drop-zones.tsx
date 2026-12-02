'use client';

import React, { type ReactNode, useEffect, useState } from 'react';
import { css, cva } from 'styled-system/css';

import type { UploadPlace } from '@/features/manage-gallery/model/use-work-upload';

export type DropZone = { label: string; place: UploadPlace };

type DropZonesProps = {
  children: ReactNode;
  onFiles: (files: File[], place: UploadPlace) => void;
  zones: readonly DropZone[];
};

/**
 * 브라우저 밖에서 끌어온 파일인지 확인합니다. 화면 안에서 작품을 끄는 동작과 구분합니다.
 */
const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

/**
 * 화면 어디로든 파일을 끌어오면 올릴 관을 고르는 자리를 펼칩니다.
 */
export const DropZones = ({ children, onFiles, zones }: DropZonesProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);

  useEffect(() => {
    /**
     * 파일을 끌고 들어오면 자리를 펼치고, 빈 곳에 놓아도 브라우저가 파일을 열지 않게 합니다.
     */
    const handleDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;

      event.preventDefault();
      setIsOpen(true);
    };

    /**
     * 창 밖으로 나가면 접습니다.
     */
    const handleDragLeave = (event: DragEvent) => {
      if (!event.relatedTarget) setIsOpen(false);
    };

    /**
     * 자리 밖에 놓으면 아무것도 올리지 않습니다.
     */
    const handleDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;

      event.preventDefault();
      setIsOpen(false);
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  return (
    <>
      {children}
      {isOpen && zones.length > 0 ? (
        <div className={overlayClass}>
          {zones.map(({ label, place }) => (
            <div
              className={zoneClass({ isActive: label === activeLabel })}
              data-drop-hall={place.hallId}
              key={label}
              onDragEnter={() => setActiveLabel(label)}
              onDrop={event => {
                setActiveLabel(null);
                onFiles([...event.dataTransfer.files], place);
              }}
            >
              {label}에 올리기
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
};

const overlayClass = css({
  position: 'fixed',
  inset: '0',
  zIndex: '[1100]',
  display: 'flex',
  gap: '4',
  p: '8',
  background: '[color-mix(in srgb, var(--colors-surface) 82%, transparent)]',
  backdropFilter: '[blur(6px)]',
});

const zoneClass = cva({
  base: {
    flex: '1',
    display: 'grid',
    placeItems: 'center',
    borderRadius: '3xl',
    border: '[2px dashed var(--colors-border-strong)]',
    fontSize: 'xl',
    fontWeight: 'semibold',
  },
  variants: {
    isActive: {
      false: {},
      true: { borderColor: 'primary', color: 'primary', background: 'primarySubtle' },
    },
  },
});
