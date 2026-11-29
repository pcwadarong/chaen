'use client';

import { useState } from 'react';

import type { GalleryState } from '@/entities/gallery/model/schema';
import type { ActionResult } from '@/shared/lib/action/action-result';

export type RunGalleryAction = (
  action: () => Promise<ActionResult<GalleryState>>,
  successMessage: string,
) => Promise<boolean>;

const REQUEST_FAILED_MESSAGE = '요청하지 못했습니다. 잠시 후 다시 시도해주세요.';

/**
 * 관리자 변경을 한 번에 하나씩 실행합니다.
 * 설정은 한 파일로 저장되어, 동시에 저장하면 먼저 저장한 변경이 사라집니다.
 */
export const useAdminGallery = (initialState: GalleryState) => {
  const [state, setState] = useState(initialState);
  const [isPending, setIsPending] = useState(false);
  const [notice, setNotice] = useState('');

  const run: RunGalleryAction = async (action, successMessage) => {
    setIsPending(true);
    setNotice('');

    try {
      const result = await action();
      if (result.data) setState(result.data);
      setNotice(result.ok ? successMessage : (result.errorMessage ?? REQUEST_FAILED_MESSAGE));

      return result.ok;
    } catch {
      setNotice(REQUEST_FAILED_MESSAGE);
      return false;
    } finally {
      setIsPending(false);
    }
  };

  return { isPending, notice, run, setIsPending, setNotice, setState, state };
};
