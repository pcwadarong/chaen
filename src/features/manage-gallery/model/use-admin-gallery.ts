'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { SavedGalleryState } from '@/entities/gallery/model/schema';
import { GALLERY_STALE_CODE } from '@/entities/gallery/model/stale-error';
import type { PhotoFileItem } from '@/entities/hero-photo/model/types';
import { loadGalleryState, loadPhotos } from '@/features/manage-gallery/api/manage-gallery-actions';
import {
  enqueueGallerySave,
  publishGalleryState,
  subscribeGalleryState,
} from '@/features/manage-gallery/model/gallery-save-queue';
import { type ActionResult, createActionFailure } from '@/shared/lib/action/action-result';

/** 저장 직전의 최신 상태를 받아, 앞선 저장이 바꾼 내용을 되돌리지 않게 합니다. */
export type GalleryAction = (state: SavedGalleryState) => Promise<ActionResult<SavedGalleryState>>;

/** 성공 문구가 없으면 조용히 저장합니다. */
export type RunGalleryAction = (
  key: string,
  action: GalleryAction,
  successMessage?: string,
) => Promise<boolean>;

export type GalleryNotice = {
  action?: { label: string; onSelect: () => void };
  description?: string;
  id: string;
  message: string;
  tone: 'error' | 'info' | 'success';
};

export type SetGalleryNotice = (
  message: string,
  tone?: GalleryNotice['tone'],
  extra?: Pick<GalleryNotice, 'action' | 'description'>,
) => void;

const REQUEST_FAILED_MESSAGE = '저장하지 못했어요. 잠시 후 다시 시도해주세요';
const PHOTOS_FAILED_MESSAGE = '사진 목록을 불러오지 못해 저장하지 않았어요. 다시 시도해주세요';
const STALE_MESSAGE = '다른 화면에서 바뀐 내용이 있어요';
const STALE_DESCRIPTION =
  '방금 바꾼 것은 저장하지 않았어요. 최신 내용을 불러온 뒤 다시 바꿔주세요.';
const LOAD_FAILED_MESSAGE = '최신 내용을 불러오지 못했어요';
const PHOTOS_LOAD_FAILED_MESSAGE = '사진 목록을 불러오지 못했어요';
/** 최신 내용을 불러오는 동안 `pendingKeys`에 담기는 이름입니다. */
export const LOAD_LATEST_KEY = 'latest';
const SUCCESS_NOTICE_MS = 2600;

/**
 * 화면이 들고 있을 설정을 정합니다.
 *
 * 번호가 하나보다 많이 커졌으면 그사이 다른 화면도 저장한 것입니다. 설정은 최신이어도 사진 목록과
 * 관리자가 보고 정한 것은 옛것이라, 예전 번호를 남겨 다음에 목록을 저장할 때 서버가 막게 합니다.
 */
const adoptState = (current: SavedGalleryState, saved: SavedGalleryState): SavedGalleryState =>
  saved.revision <= current.revision + 1 ? saved : { ...saved, revision: current.revision };

/**
 * 관리자 변경을 요청한 순서대로 하나씩 저장합니다.
 * 다른 화면이 먼저 저장해 서버가 막으면, 최신 내용을 불러올지 묻습니다.
 */
export const useAdminGallery = (
  initialState: SavedGalleryState,
  initialPhotos: PhotoFileItem[] | null,
) => {
  const [state, setState] = useState(initialState);
  const [photoFiles, setPhotoFiles] = useState(initialPhotos ?? []);
  const [arePhotosLoaded, setArePhotosLoaded] = useState(initialPhotos !== null);
  const [pendingKeys, setPendingKeys] = useState<readonly string[]>([]);
  const [notice, setNoticeState] = useState<GalleryNotice | null>(null);
  /** 최신 내용을 불러온 횟수입니다. 열어 둔 창이 불러온 때를 알아챕니다. */
  const [loadCount, setLoadCount] = useState(0);
  const stateRef = useRef(initialState);
  /** 방금 올린 사진까지 담긴 목록입니다. 화면이 다시 그려지기 전에 이어서 저장할 때 씁니다. */
  const photoFilesRef = useRef(initialPhotos ?? []);
  /** 가장 나중에 보낸 사진 목록 요청입니다. 목록을 받았으면 true입니다. */
  const photoRefreshRef = useRef<Promise<boolean>>(Promise.resolve(initialPhotos !== null));
  const noticeCountRef = useRef(0);

  const setNotice: SetGalleryNotice = useCallback((message, tone = 'success', extra = {}) => {
    noticeCountRef.current += 1;
    setNoticeState(
      message ? { ...extra, id: String(noticeCountRef.current), message, tone } : null,
    );
  }, []);

  const addPendingKey = useCallback(
    (key: string) => setPendingKeys(previous => [...previous, key]),
    [],
  );

  /**
   * 같은 이름의 저장이 여러 개면 하나만 끝난 것으로 봅니다.
   */
  const removePendingKey = useCallback(
    (key: string) =>
      setPendingKeys(previous => {
        const index = previous.indexOf(key);

        return previous.filter((_, candidateIndex) => candidateIndex !== index);
      }),
    [],
  );

  /**
   * 화면의 설정을 바꾸고, 저장에서 바로 읽을 수 있게 최신 값을 들고 있습니다.
   */
  const commit = useCallback((next: SavedGalleryState) => {
    stateRef.current = next;
    setState(next);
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
      save: (photoFiles: PhotoFileItem[]) => Promise<ActionResult<SavedGalleryState>>,
    ): Promise<ActionResult<SavedGalleryState>> => {
      const isFresh = (await photoRefreshRef.current) || (await refreshPhotos());

      return isFresh ? save(photoFilesRef.current) : createActionFailure(PHOTOS_FAILED_MESSAGE);
    },
    [refreshPhotos],
  );

  /**
   * 설정과 사진 목록만 최신으로 바꿉니다. 페이지를 새로고침하지 않아 쓰던 글이 남습니다.
   */
  const loadLatest = useCallback(() => {
    setNotice('');
    addPendingKey(LOAD_LATEST_KEY);

    return enqueueGallerySave(async () => {
      const [result, arePhotosFresh] = await Promise.all([
        loadGalleryState().catch(() => null),
        refreshPhotos(),
      ]);
      if (result?.data) {
        commit(result.data);
        setLoadCount(count => count + 1);
      }
      if (result?.data && arePhotosFresh) setNotice('최신 내용을 불러왔어요');
      else {
        setNotice(result?.data ? PHOTOS_LOAD_FAILED_MESSAGE : LOAD_FAILED_MESSAGE, 'error', {
          action: { label: '다시 불러오기', onSelect: () => void loadLatest() },
        });
      }
      removePendingKey(LOAD_LATEST_KEY);
    });
  }, [addPendingKey, commit, refreshPhotos, removePendingKey, setNotice]);

  useEffect(
    () => subscribeGalleryState(saved => commit(adoptState(stateRef.current, saved))),
    [commit],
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
            stateRef.current = adoptState(stateRef.current, result.data);
            publishGalleryState(result.data);
          }
          if (result.errorCode === GALLERY_STALE_CODE) {
            setNotice(STALE_MESSAGE, 'info', {
              action: { label: '최신 내용 불러오기', onSelect: () => void loadLatest() },
              description: STALE_DESCRIPTION,
            });
          } else if (!result.ok) setNotice(result.errorMessage ?? REQUEST_FAILED_MESSAGE, 'error');
          else if (successMessage) setNotice(successMessage);

          return result.ok;
        } catch {
          setNotice(REQUEST_FAILED_MESSAGE, 'error');
          return false;
        } finally {
          removePendingKey(key);
        }
      };

      addPendingKey(key);

      return enqueueGallerySave(execute);
    },
    [addPendingKey, loadLatest, removePendingKey, setNotice],
  );

  return {
    arePhotosLoaded,
    loadCount,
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
