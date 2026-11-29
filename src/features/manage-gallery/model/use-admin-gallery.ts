'use client';

import { useState } from 'react';

import type { GalleryState } from '@/entities/gallery/model/schema';
import type { ActionResult } from '@/shared/lib/action/action-result';

/** `key`는 지금 실행 중인 버튼을 찾아 진행 표시를 하는 데 씁니다. */
export type RunGalleryAction = (
  key: string,
  action: () => Promise<ActionResult<GalleryState>>,
  successMessage: string,
) => Promise<boolean>;

export type AdminGalleryPending = { key: string } | null;

const REQUEST_FAILED_MESSAGE = '요청하지 못했습니다. 잠시 후 다시 시도해주세요.';

/**
 * 관리자 변경을 한 번에 하나씩 실행합니다.
 * 설정은 한 파일로 저장되어, 동시에 저장하면 먼저 저장한 변경이 사라집니다.
 */
export const useAdminGallery = (initialState: GalleryState) => {
  const [state, setState] = useState(initialState);
  const [pending, setPending] = useState<AdminGalleryPending>(null);
  const [notice, setNotice] = useState('');

  const run: RunGalleryAction = async (key, action, successMessage) => {
    setPending({ key });
    setNotice('저장하는 중입니다.');

    try {
      const result = await action();
      if (result.data) setState(result.data);
      setNotice(result.ok ? successMessage : (result.errorMessage ?? REQUEST_FAILED_MESSAGE));

      return result.ok;
    } catch {
      setNotice(REQUEST_FAILED_MESSAGE);
      return false;
    } finally {
      setPending(null);
    }
  };

  return { notice, pending, run, setNotice, setPending, state };
};
