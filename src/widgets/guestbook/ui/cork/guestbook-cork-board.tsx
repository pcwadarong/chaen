'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import { sampleHandwriting } from '@/entities/guestbook/lib/load-handwriting';
import { type Handwriting, pickHandwriting } from '@/entities/guestbook/lib/pick-handwriting';
import { CorkBoard, CorkMessage } from '@/entities/guestbook/ui/cork-board';
import { HandwritingContext } from '@/entities/guestbook/ui/note-paper';
import { SceneAction } from '@/entities/scene/ui/scene-foot';
import { ScenePager } from '@/entities/scene/ui/scene-pager';
import { GuestbookNoteForm } from '@/features/guestbook-entry/ui/guestbook-note-form';
import { formatYearMonthDay } from '@/shared/lib/date/format-year-month-day';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { ToastViewport } from '@/shared/ui/toast/toast';
import { useGuestbookBoard } from '@/widgets/guestbook/model/use-guestbook-board';
import { useHandwriting } from '@/widgets/guestbook/model/use-handwriting';
import { useNotesPerPage } from '@/widgets/guestbook/model/use-notes-per-page';
import { NoteLayer } from '@/widgets/guestbook/ui/cork/note-layer';
import { PinnedNote } from '@/widgets/guestbook/ui/cork/pinned-note';
import { GuestbookActionModal } from '@/widgets/guestbook/ui/guestbook-action-modal';
import { GuestbookThreadCard } from '@/widgets/guestbook/ui/thread/guestbook-thread-card';

/** 여덟 장씩 세 번 넘길 만큼입니다. 서버는 한 번에 30개까지 줍니다. */
const FETCH_LIMIT = 24;
const COMPOSE_PAPER = 'compose';

const dateText = (isoDate: string) => formatYearMonthDay(isoDate) ?? '-';

/** 마을 게시판의 방명록입니다. 글을 쪽지로 꽂아 두고, 누른 쪽지나 새로 쓸 쪽지를 앞에 듭니다. */
export const GuestbookCorkBoard = () => {
  const t = useTranslations('Guest');
  const locale = useLocale();
  const board = useGuestbookBoard({ limit: FETCH_LIMIT });
  const { actionModal, composeState, errorMessage, hasMore, isAdmin, isLoadingMore, items } = board;
  const { isInitialLoading, loadMore, replyTarget, setReplyTarget } = board;
  const texts = useMemo(
    () =>
      isInitialLoading
        ? null
        : [
            sampleHandwriting(locale),
            t('deletedPlaceholder'),
            t('secretNote'),
            ...items.flatMap(({ author_name, content, replies }) => [
              author_name,
              content,
              ...replies.map(reply => reply.content),
            ]),
          ],
    [isInitialLoading, items, locale, t],
  );
  const handwriting = useHandwriting(texts);
  const isWaiting = isInitialLoading || (items.length > 0 && handwriting === 'waiting');
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [isWriting, setIsWriting] = useState(false);
  const [isWritingByHand, setIsWritingByHand] = useState(false);
  // 쪽이 아니라 글의 순서를 기억해, 화면을 돌려도 보던 쪽지가 남습니다.
  const [first, setFirst] = useState(0);
  const perPage = useNotesPerPage();
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const writeRef = useRef<HTMLButtonElement>(null);

  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  // 다음 장을 불러오는 동안에는 보던 장에 머물고, 다 오면 넘어갑니다.
  const page = Math.min(Math.floor(first / perPage), pageCount - 1);
  const notes = items.slice(page * perPage, (page + 1) * perPage);
  const opened = items.find(item => item.id === openedId) ?? null;
  const isBoardInFront = !opened && !isWriting && !board.isActionModalOpen;
  const isShort = notes.length < perPage;

  useEffect(() => {
    if (!composeState.ok) return;
    setIsWriting(false);
    setFirst(0);
  }, [composeState]);

  // 지운 글이 빠져 한 장을 다 못 채우면 이어서 받아 채웁니다.
  useEffect(() => {
    if (isShort && hasMore && !isLoadingMore && !errorMessage) void loadMore();
  }, [errorMessage, hasMore, isLoadingMore, isShort, loadMore]);

  const turn = (direction: 1 | -1) => {
    const next = (page + direction) * perPage;
    setFirst(next);
    if (next + perPage > items.length && hasMore) void loadMore();
  };
  const canGoNext = !isLoadingMore && (page + 1 < pageCount || hasMore);

  // 그린 뒤에 들으면, 느린 기기에서는 버튼이 보여도 잠깐 키를 놓칩니다.
  useLayoutEffect(() => {
    if (!isBoardInFront) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (event.code !== 'KeyE' || isTypingTarget(event.target)) return;
      event.preventDefault();
      writeRef.current?.click();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBoardInFront]);

  /** 글씨체가 오기 전에 쓰기 시작했으면, 쓰는 도중에 바뀌지 않게 닫을 때까지 기본 글꼴로 둡니다. */
  const openWriting = () => {
    setIsWritingByHand(handwriting === 'hand');
    setIsWriting(true);
  };
  const closeWriting = () => {
    setIsWriting(false);
    setReplyTarget(null);
  };

  return (
    <HandwritingContext value={handwriting === 'hand'}>
      <CorkBoard>
        {isWaiting ? (
          <CorkMessage role="status">{t('loading')}</CorkMessage>
        ) : items.length > 0 ? (
          <ul className={notesClass}>
            {notes.map(entry => (
              <li className={slotClass} key={entry.id}>
                <PinnedNote entry={entry} onOpen={setOpenedId} />
              </li>
            ))}
          </ul>
        ) : errorMessage ? (
          <CorkMessage role="alert">
            {t('loadError')}{' '}
            <button
              className={retryClass}
              onClick={() => void board.retryInitialLoad()}
              type="button"
            >
              {t('retry')}
            </button>
          </CorkMessage>
        ) : (
          <CorkMessage>{t('emptyItems')}</CorkMessage>
        )}
      </CorkBoard>
      <div className={footClass}>
        {!isWaiting && (pageCount > 1 || hasMore) ? (
          <ScenePager
            canGoNext={canGoNext}
            canGoPrevious={page > 0}
            nextLabel={t('nextNotes')}
            onTurn={turn}
            page={page + 1}
            pageCount={hasMore ? null : pageCount}
            previousLabel={t('previousNotes')}
          />
        ) : null}
        <SceneAction onAct={openWriting} opensDialog ref={writeRef}>
          {t('writeNote')}
        </SceneAction>
      </div>

      {opened ? (
        <NoteLayer
          label={t('openedNote', { name: opened.author_name })}
          onClose={() => setOpenedId(null)}
          paperId={opened.id}
        >
          <GuestbookThreadCard
            actionDeleteLabel={t('delete')}
            actionEditLabel={t('edit')}
            actionMenuLabel={t('actionMenuLabel')}
            actionMenuPanelLabel={t('actionMenuPanelLabel')}
            actionReplyLabel={t('reply')}
            canReply={isAdmin}
            dateText={dateText}
            deletedPlaceholder={t('deletedPlaceholder')}
            entry={opened}
            isPlain
            onDelete={actionModal.openDeleteModal}
            onDeleteReply={actionModal.openDeleteReplyModal}
            onEdit={actionModal.openEditModal}
            onEditReply={actionModal.openEditReplyModal}
            onReply={entry => {
              setOpenedId(null);
              setReplyTarget(entry);
              openWriting();
            }}
            onRevealSecretSuccess={board.applyServerThreadEntry}
            reportLabel={t('report')}
            revealLabel={t('secretReveal')}
            revealSecretPasswordLabel={t('passwordInput')}
            revealSecretSubmitLabel={t('confirm')}
            revealSecretTitle={t('secretRevealTitle')}
            secretPlaceholder={t('secretNote')}
          />
        </NoteLayer>
      ) : null}
      <NoteLayer
        initialFocusRef={contentRef}
        isOpen={isWriting}
        label={t('writeNote')}
        onClose={closeWriting}
        paperId={COMPOSE_PAPER}
      >
        <GuestbookNoteForm
          className={formClass}
          contentRef={contentRef}
          pickContentClass={content =>
            isWritingByHand ? pickComposeClass(content, locale) : undefined
          }
          formAction={board.composeAction}
          hiddenFields={board.composeHiddenFields}
          isAdmin={isAdmin}
          isExpanded
          isSubmitting={board.isComposePending}
          onReplyTargetReset={board.handleReplyTargetReset}
          replyTargetContent={isAdmin ? (replyTarget?.content ?? null) : null}
          submissionResult={composeState}
        />
      </NoteLayer>

      <GuestbookActionModal isOpen={board.isActionModalOpen} modal={actionModal} />
      <ToastViewport
        closeLabel={t('close')}
        items={board.toasts}
        onClose={board.handleToastClose}
      />
    </HandwritingContext>
  );
};

/* 줄은 게시판 높이를 나눠 갖고, 낮은 화면에서 모자라면 게시판 안에서 스크롤합니다. */
const notesClass = css({
  display: 'grid',
  gridTemplateColumns: {
    base: '[repeat(2, minmax(0, 1fr))]',
    md: '[repeat(4, minmax(0, 1fr))]',
  },
  gridAutoRows: '[minmax(min-content, 1fr)]',
  gap: { base: '5', md: '7' },
  px: { base: '4', md: '8' },
  pt: { base: '7', md: '9' },
  pb: { base: '5', md: '7' },
  listStyle: 'none',
  '@media (max-height: 479px)': {
    gridTemplateColumns: '[repeat(4, minmax(0, 1fr))]',
    gap: '4',
    pt: '6',
    pb: '3',
  },
});

const slotClass = css({ display: 'grid', minWidth: '0', maxHeight: '72' });

const footClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '3',
  flexShrink: '0',
  pointerEvents: 'none',
});

const retryClass = css({
  textDecoration: 'underline',
  cursor: 'pointer',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
});

/* 종이가 이미 자리를 잡아 주므로 폼의 상자는 없앱니다. */
const formClass = css({
  '&&': { p: '0', borderRadius: '[0]', backgroundColor: 'transparent', boxShadow: '[none]' },
  '&&:focus-within': { boxShadow: '[none]' },
  // 초점선이 글자에 붙지 않게 안쪽을 비웁니다.
  '&& textarea': { minHeight: '32', mx: '-2', px: '2', width: '[calc(100% + var(--spacing-4))]' },
});

/* 폼이 정한 글자 크기를 덮으려고 `&&&`를 씁니다. 글꼴의 `!important`는 `handwritingClass`와 같은 까닭입니다. */
const composeHandClass: Record<Handwriting, string> = {
  fr: css({
    '&&&': { fontFamily: '[Chaen Hand FR, var(--fonts-sans) !important]', fontSize: 'xl' },
  }),
  ja: css({
    '&&&': { fontFamily: '[Chaen Hand JA, var(--fonts-sans-ja) !important]', fontSize: 'xl' },
  }),
  ko: css({
    '&&&': {
      fontFamily: '[Chaen Hand KO, var(--fonts-sans) !important]',
      fontSize: 'xl',
      letterSpacing: '[-0.04em]',
    },
  }),
};

/** 보고 있는 언어의 손글씨로 받다가, 그 글씨체에 없는 글자를 쓰면 다 적을 수 있는 글씨체로 바꿉니다. */
const pickComposeClass = (content: string, locale: string) => {
  const script = pickHandwriting(content, locale === 'ja' || locale === 'fr' ? locale : 'ko');

  return script ? composeHandClass[script] : undefined;
};
