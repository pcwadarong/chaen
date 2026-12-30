'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { GalleryState } from '@/entities/gallery/model/schema';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { loadPhotos } from '@/features/manage-gallery/api/manage-gallery-actions';
import {
  enqueueGallerySave,
  publishGalleryState,
  subscribeGalleryState,
} from '@/features/manage-gallery/model/gallery-save-queue';
import type { ActionResult } from '@/shared/lib/action/action-result';

/** 저장 직전의 최신 상태를 받아, 앞선 저장이 바꾼 내용을 되돌리지 않게 합니다. */
export type GalleryAction = (state: GalleryState) => Promise<ActionResult<GalleryState>>;

/** 성공 문구가 없으면 조용히 저장합니다. */
export type RunGalleryAction = (
  key: string,
  action: GalleryAction,
  successMessage?: string,
) => Promise<boolean>;

export type GalleryNotice = { id: number; message: string; tone: 'error' | 'success' };

export type SetGalleryNotice = (message: string, tone?: GalleryNotice['tone']) => void;

const REQUEST_FAILED_MESSAGE = '저장하지 못했어요. 잠시 후 다시 시도해주세요';
const SUCCESS_NOTICE_MS = 2600;

/**
 * 관리자 변경을 요청한 순서대로 하나씩 저장합니다.
 * 설정은 한 파일로 저장되어, 동시에 저장하면 먼저 저장한 변경이 사라집니다.
 */
export const useAdminGallery = (
  initialState: GalleryState,
  initialPhotos: PhotoFileItem[] | null,
) => {
  const [state, setState] = useState(initialState);
  const [photoFiles, setPhotoFiles] = useState(initialPhotos ?? []);
  const [arePhotosLoaded, setArePhotosLoaded] = useState(initialPhotos !== null);
  const [pendingKeys, setPendingKeys] = useState<readonly string[]>([]);
  const [notice, setNoticeState] = useState<GalleryNotice | null>(null);
  const stateRef = useRef(initialState);
  /** 방금 올린 사진까지 담긴 목록입니다. 화면이 다시 그려지기 전에 이어서 저장할 때 씁니다. */
  const photoFilesRef = useRef(initialPhotos ?? []);
  /** 다른 탭의 저장을 따라 사진 목록을 다시 받는 중이면, 다 받은 뒤에 저장합니다. */
  const photoRefreshRef = useRef<Promise<unknown>>(Promise.resolve());
  const noticeCountRef = useRef(0);

  const setNotice: SetGalleryNotice = useCallback((message, tone = 'success') => {
    noticeCountRef.current += 1;
    setNoticeState(message ? { id: noticeCountRef.current, message, tone } : null);
  }, []);

  /**
   * 저장소의 사진 목록을 다시 읽어 화면에 반영합니다.
   */
  const refreshPhotos = useCallback(async () => {
    const result = await loadPhotos().catch(() => null);
    if (!result?.data) return false;

    photoFilesRef.current = result.data;
    setPhotoFiles(result.data);
    setArePhotosLoaded(true);

    return true;
  }, []);

  useEffect(
    () =>
      subscribeGalleryState((nextState, isFromOtherTab) => {
        stateRef.current = nextState;
        setState(nextState);
        // 다른 탭에서 올린 사진을 모르면, 이 탭이 자리를 저장할 때 그 사진이 빠집니다.
        if (isFromOtherTab) photoRefreshRef.current = refreshPhotos();
      }),
    [refreshPhotos],
  );

  // 실패는 읽고 조치해야 하므로 남겨두고, 성공 알림만 저절로 사라집니다.
  useEffect(() => {
    if (notice?.tone !== 'success') return;

    const timeoutId = window.setTimeout(() => setNoticeState(null), SUCCESS_NOTICE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  const run: RunGalleryAction = useCallback(
    (key, action, successMessage) => {
      const execute = async () => {
        try {
          await photoRefreshRef.current;
          const result = await action(stateRef.current);

          if (result.data) {
            // 화면을 떠난 뒤에도 남은 저장이 이어지므로, 구독과 별개로 최신 값을 남깁니다.
            stateRef.current = result.data;
            publishGalleryState(result.data);
          }
          if (!result.ok) setNotice(result.errorMessage ?? REQUEST_FAILED_MESSAGE, 'error');
          else if (successMessage) setNotice(successMessage);

          return result.ok;
        } catch {
          setNotice(REQUEST_FAILED_MESSAGE, 'error');
          return false;
        } finally {
          setPendingKeys(previous => {
            const index = previous.indexOf(key);

            return previous.filter((_, candidateIndex) => candidateIndex !== index);
          });
        }
      };

      setPendingKeys(previous => [...previous, key]);

      return enqueueGallerySave(execute);
    },
    [setNotice],
  );

  const getPhotoFiles = useCallback(() => photoFilesRef.current, []);

  return {
    arePhotosLoaded,
    getPhotoFiles,
    notice,
    pendingKeys,
    photoFiles,
    refreshPhotos,
    run,
    setNotice,
    state,
  };
};

export type AdminGallery = ReturnType<typeof useAdminGallery>;
