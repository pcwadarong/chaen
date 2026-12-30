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
import { type ActionResult, createActionFailure } from '@/shared/lib/action/action-result';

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
const PHOTOS_FAILED_MESSAGE = '사진 목록을 불러오지 못해 저장하지 않았어요. 다시 시도해주세요';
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
  /** 가장 나중에 보낸 사진 목록 요청입니다. 목록을 받았으면 true입니다. */
  const photoRefreshRef = useRef<Promise<boolean>>(Promise.resolve(initialPhotos !== null));
  const noticeCountRef = useRef(0);

  const setNotice: SetGalleryNotice = useCallback((message, tone = 'success') => {
    noticeCountRef.current += 1;
    setNoticeState(message ? { id: noticeCountRef.current, message, tone } : null);
  }, []);

  /**
   * 저장소의 사진 목록을 다시 읽어 화면에 반영합니다.
   * 요청이 겹치면 나중에 보낸 것만 반영합니다. 늦게 도착한 옛 목록이 새 사진을 지우지 않게 합니다.
   */
  const refreshPhotos = useCallback(() => {
    const load = async (): Promise<boolean> => {
      const result = await loadPhotos().catch(() => null);
      if (photoRefreshRef.current !== request) return photoRefreshRef.current;
      if (!result?.data) return false;

      photoFilesRef.current = result.data;
      setPhotoFiles(result.data);
      setArePhotosLoaded(true);

      return true;
    };
    const request = load();
    photoRefreshRef.current = request;

    return request;
  }, []);

  /**
   * 사진 목록을 통째로 보내는 저장에 최신 목록을 건넵니다.
   * 목록을 못 받았으면 한 번 더 받아 보고, 그래도 없으면 저장하지 않습니다. 모르는 사진이 자리에서 빠집니다.
   *
   * @param save 최신 사진 목록으로 저장하는 함수입니다.
   */
  const saveWithPhotos = useCallback(
    async (
      save: (photoFiles: PhotoFileItem[]) => Promise<ActionResult<GalleryState>>,
    ): Promise<ActionResult<GalleryState>> => {
      const isFresh = (await photoRefreshRef.current) || (await refreshPhotos());

      return isFresh ? save(photoFilesRef.current) : createActionFailure(PHOTOS_FAILED_MESSAGE);
    },
    [refreshPhotos],
  );

  useEffect(
    () =>
      subscribeGalleryState((nextState, isFromOtherTab) => {
        stateRef.current = nextState;
        setState(nextState);
        // 다른 탭에서 올린 사진을 모르면, 이 탭이 자리를 저장할 때 그 사진이 빠집니다.
        if (isFromOtherTab) void refreshPhotos();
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

  return {
    arePhotosLoaded,
    notice,
    pendingKeys,
    photoFiles,
    refreshPhotos,
    run,
    saveWithPhotos,
    setNotice,
    state,
  };
};

export type AdminGallery = ReturnType<typeof useAdminGallery>;
