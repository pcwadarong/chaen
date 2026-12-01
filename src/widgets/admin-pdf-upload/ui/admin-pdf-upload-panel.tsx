'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useRef, useState } from 'react';
import { css, cva } from 'styled-system/css';

import { uploadPdfFileByAssetKey } from '@/entities/pdf-file/api/upload-pdf-file-by-asset-key';
import type { PdfFileAssetKey } from '@/entities/pdf-file/model/types';
import { pdf } from '@/shared/lib/query/query-keys';
import { ActionButton } from '@/shared/ui/action-button/action-button';
import { IconButton, iconButtonClass } from '@/shared/ui/icon-button/icon-button';
import { EyeIcon, FileIcon, UploadIcon } from '@/shared/ui/icons/app-icons';
import type { AdminPdfUploadItem } from '@/widgets/admin-pdf-upload/model/admin-pdf-upload.types';

type AdminPdfAvailabilityItem = {
  assetKey: PdfFileAssetKey;
  isPdfReady: boolean;
};

type AdminPdfUploadPanelProps = {
  initialItems: AdminPdfUploadItem[];
};

type UploadFeedback = {
  message: string;
  tone: 'error' | 'success';
};

/**
 * 업로드 성공 직후 사용자에게 보여줄 상태 메시지를 만듭니다.
 */
const createUploadSuccessMessage = (title: string) => `${title} 파일을 최신 PDF로 교체했습니다.`;

/**
 * 업로드 실패 시 사용자에게 보여줄 기본 오류 메시지를 만듭니다.
 */
const createUploadErrorMessage = (title: string) =>
  `${title} 파일 업로드에 실패했습니다. 잠시 후 다시 시도해주세요.`;

/**
 * 대시보드에서 PDF 자산 4종을 개별 업로드/다운로드 확인할 수 있는 관리자 패널입니다.
 */
export const AdminPdfUploadPanel = ({ initialItems }: AdminPdfUploadPanelProps) => {
  const queryClient = useQueryClient();
  const inputRefs = useRef<Partial<Record<PdfFileAssetKey, HTMLInputElement | null>>>({});
  const [items, setItems] = useState(initialItems);
  const [feedbackByAssetKey, setFeedbackByAssetKey] = useState<
    Partial<Record<PdfFileAssetKey, UploadFeedback>>
  >({});
  const [uploadingByAssetKey, setUploadingByAssetKey] = useState<
    Partial<Record<PdfFileAssetKey, boolean>>
  >({});

  const { data: availabilityItems, isLoading: isCheckingAvailability } = useQuery({
    queryFn: async ({ signal }): Promise<AdminPdfAvailabilityItem[]> => {
      const response = await fetch('/api/pdf/admin/availability', {
        method: 'GET',
        signal,
      });

      if (!response.ok) {
        throw new Error(`Failed to load admin PDF availability: ${response.status}`);
      }

      const data = (await response.json()) as { items: AdminPdfAvailabilityItem[] };

      return data.items;
    },
    queryKey: pdf.adminAvailability,
  });

  useEffect(() => {
    if (!availabilityItems) return;

    const readinessByAssetKey = new Map(
      availabilityItems.map(item => [item.assetKey, item.isPdfReady] as const),
    );

    setItems(previous =>
      previous.map(item => ({
        ...item,
        // 업로드 직후 true로 바뀐 상태는 늦게 도착한 초기 조회가 false로 덮지 않도록 유지합니다.
        isPdfReady: item.isPdfReady || (readinessByAssetKey.get(item.assetKey) ?? false),
      })),
    );
  }, [availabilityItems]);

  /**
   * 파일 선택 버튼에서 숨겨진 input 클릭을 위임합니다.
   */
  const handleUploadButtonClick = (assetKey: PdfFileAssetKey) => {
    inputRefs.current[assetKey]?.click();
  };

  /**
   * 선택된 PDF 파일을 업로드하고 카드 상태를 최신 결과로 갱신합니다.
   */
  const handleFileChange =
    (item: AdminPdfUploadItem): React.ChangeEventHandler<HTMLInputElement> =>
    async event => {
      const input = event.target;
      const file = input.files?.[0];

      if (!file) {
        return;
      }

      setUploadingByAssetKey(previous => ({
        ...previous,
        [item.assetKey]: true,
      }));
      setFeedbackByAssetKey(previous => ({
        ...previous,
        [item.assetKey]: undefined,
      }));

      try {
        const uploadedSettings = await uploadPdfFileByAssetKey({
          assetKey: item.assetKey,
          file,
        });

        setItems(previous =>
          previous.map(previousItem =>
            previousItem.assetKey === uploadedSettings.assetKey
              ? {
                  ...previousItem,
                  ...uploadedSettings,
                }
              : previousItem,
          ),
        );
        setFeedbackByAssetKey(previous => ({
          ...previous,
          [item.assetKey]: {
            message: createUploadSuccessMessage(item.title),
            tone: 'success',
          },
        }));
        // 업로드 성공 후 어드민 가용성과 공개 다운로드 옵션 캐시를 무효화합니다.
        void queryClient.invalidateQueries({ queryKey: pdf.adminAvailability });
        void queryClient.invalidateQueries({ queryKey: [...pdf.all, 'options'] });
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : createUploadErrorMessage(item.title);

        setFeedbackByAssetKey(previous => ({
          ...previous,
          [item.assetKey]: {
            message,
            tone: 'error',
          },
        }));
      } finally {
        setUploadingByAssetKey(previous => ({
          ...previous,
          [item.assetKey]: false,
        }));
        input.value = '';
      }
    };

  return (
    <section aria-labelledby="admin-pdf-upload-title" className={sectionClass}>
      <h2 className={sectionTitleClass} id="admin-pdf-upload-title">
        PDF 파일 관리
      </h2>
      <div className={rowListClass}>
        {items.map(item => {
          const isUploading = uploadingByAssetKey[item.assetKey] === true;
          const feedback = feedbackByAssetKey[item.assetKey];

          return (
            <AdminPdfUploadRow
              feedback={feedback}
              isCheckingAvailability={isCheckingAvailability}
              isUploading={isUploading}
              item={item}
              key={item.assetKey}
              onUploadButtonClick={handleUploadButtonClick}
            >
              <input
                accept="application/pdf"
                aria-label={`${item.title} 파일 선택`}
                className={hiddenInputClass}
                disabled={isUploading}
                onChange={handleFileChange(item)}
                ref={element => {
                  inputRefs.current[item.assetKey] = element;
                }}
                type="file"
              />
            </AdminPdfUploadRow>
          );
        })}
      </div>
    </section>
  );
};

type AdminPdfUploadRowProps = {
  children: React.ReactNode;
  feedback?: UploadFeedback;
  isCheckingAvailability: boolean;
  isUploading: boolean;
  item: AdminPdfUploadItem;
  onUploadButtonClick: (assetKey: PdfFileAssetKey) => void;
};

/**
 * 하나의 PDF 자산 업로드/다운로드 확인 행입니다.
 */
const AdminPdfUploadRow = ({
  children,
  feedback,
  isCheckingAvailability,
  isUploading,
  item,
  onUploadButtonClick,
}: AdminPdfUploadRowProps) => {
  const isDownloadReady = !isCheckingAvailability && item.isPdfReady;

  return (
    <article className={rowClass}>
      <div className={rowMainClass}>
        <FileIcon aria-hidden className={fileIconClass} color="current" size={20} />
        <h3 className={rowTitleClass}>{item.title}</h3>
        <p className={fileNameClass}>{item.downloadFileName}</p>
        <div className={actionRowClass}>
          {isDownloadReady ? (
            <a
              aria-label={`${item.title} 다운로드 확인 (새 창에서 열림)`}
              className={iconButtonClass({ size: 'md', tone: 'ghost' })}
              href={item.downloadPath}
              rel="noopener noreferrer"
              target="_blank"
            >
              <EyeIcon aria-hidden color="current" />
            </a>
          ) : (
            <IconButton disabled label={`${item.title} 다운로드 확인`}>
              <EyeIcon aria-hidden color="current" />
            </IconButton>
          )}
          <ActionButton
            aria-label={`${item.title} ${isUploading ? '업로드 중' : '업로드'}`}
            disabled={isUploading}
            icon={<UploadIcon aria-hidden color="current" />}
            onClick={() => onUploadButtonClick(item.assetKey)}
          >
            {isUploading ? '업로드 중' : '업로드'}
          </ActionButton>
        </div>
      </div>

      {children}

      {feedback ? (
        <p
          aria-live={feedback.tone === 'success' ? 'polite' : 'assertive'}
          className={feedbackTextClass({ tone: feedback.tone })}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      ) : null}
    </article>
  );
};

const sectionClass = css({
  display: 'grid',
  gap: '3',
});

const sectionTitleClass = css({
  m: '0',
  fontSize: 'md',
  fontWeight: 'semibold',
  lineHeight: 'tight',
});

const rowListClass = css({
  display: 'grid',
  borderRadius: '2xl',
  border: '[1px solid var(--colors-surface-strong)]',
});

const rowClass = css({
  position: 'relative',
  display: 'grid',
  gap: '2',
  pl: '5',
  pr: '3',
  py: '3',
  '& + &': { borderTop: '[1px solid var(--colors-surface-muted)]' },
  _mobileLargeDown: { pl: '4', pr: '2' },
});

const rowMainClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4',
  _mobileLargeDown: { gap: '3' },
});

const fileIconClass = css({
  '& [stroke]': { color: 'muted', strokeWidth: '[1.75]' },
});

const rowTitleClass = css({
  flex: '1',
  m: '0',
  minWidth: '0',
  fontSize: 'sm',
  fontWeight: 'medium',
  lineClamp: '1',
});

const fileNameClass = css({
  m: '0',
  fontSize: 'sm',
  color: 'muted',
  _tabletDown: { display: 'none' },
});

const actionRowClass = css({
  flex: 'none',
  display: 'flex',
  alignItems: 'center',
  gap: '1',
  ml: 'auto',
});

const hiddenInputClass = css({
  position: 'absolute',
  width: '[1px]',
  height: '[1px]',
  p: '0',
  m: '[-1px]',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  borderWidth: '0',
});

/**
 * 업로드 피드백 tone에 맞춰 텍스트 스타일 클래스를 반환합니다.
 *
 * @param tone - 피드백 종류입니다. `success`면 성공, `error`면 오류 스타일을 적용합니다.
 * @returns Panda CSS 클래스 이름입니다.
 */
const feedbackTextClass = cva({
  base: {
    m: '0',
    fontSize: 'sm',
    lineHeight: 'relaxed',
  },
  variants: {
    tone: {
      error: {
        color: 'error',
      },
      success: {
        color: { base: 'green.700', _dark: 'success' },
      },
    },
  },
});
