'use client';

import React from 'react';
import { css } from 'styled-system/css';

import { CommentComposeForm } from '@/shared/ui/comment-compose/comment-compose-form';

/**
 * 하단 고정 작성 폼의 접힘/펼침 계약을 실제 브라우저에서 검증하기 위한 fixture입니다.
 * 접힘은 CSS `:focus-within`이 결정하므로 jsdom이 아니라 여기서 포커스 흐름을 확인합니다.
 */
export const CommentComposeE2eFixture = () => {
  const [submitCount, setSubmitCount] = React.useState(0);

  return (
    <main className={pageClass}>
      <h1>CommentCompose Fixture</h1>
      <button type="button">바깥 버튼</button>
      <output data-testid="comment-compose-submit-count">submitCount:{submitCount}</output>
      <CommentComposeForm
        authorBlogUrlInvalidMessage="홈페이지 주소는 http:// 또는 https://로 시작해야 합니다."
        authorBlogUrlLabel="홈페이지"
        authorBlogUrlPlaceholder="홈페이지 (선택)"
        authorNameLabel="닉네임"
        authorNamePlaceholder="닉네임 1자 이상"
        characterCountLabel="본문 글자 수"
        contentLabel="방명록 내용"
        contentShortcutHint="Ctrl/Command + Enter로 전송됩니다."
        isReplyMode={false}
        onSubmit={() => setSubmitCount(count => count + 1)}
        passwordLabel="비밀번호"
        passwordPlaceholder="비밀번호 4자 이상"
        replyPreviewLabel="답신 대상 미리보기"
        replyTargetContent={null}
        secretLabel="비밀글"
        submitLabel="전송"
        textPlaceholder="배려와 책임을 담아 작성해주세요."
      />
    </main>
  );
};

const pageClass = css({
  minHeight: '[100dvh]',
  p: '6',
  display: 'grid',
  alignContent: 'start',
  gap: '4',
});
