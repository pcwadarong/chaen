import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { CommentComposeForm } from '@/shared/ui/comment-compose';

const createProps = () => ({
  authorBlogUrlLabel: '블로그 홈페이지',
  authorBlogUrlInvalidMessage: '홈페이지 주소는 http:// 또는 https://로 시작해야 합니다.',
  authorBlogUrlPlaceholder: '홈페이지 (선택)',
  allowSecretToggle: true,
  authorMode: 'manual' as const,
  authorNamePlaceholder: '닉네임 1자 이상',
  authorNameLabel: '이름',
  characterCountLabel: '본문 글자 수',
  contentLabel: '방명록 내용',
  contentShortcutHint: 'Ctrl 또는 Command와 Enter를 함께 누르면 전송됩니다.',
  isReplyMode: false,
  onReplyTargetReset: vi.fn(),
  onSubmit: vi.fn(),
  passwordPlaceholder: '비밀번호 4자 이상',
  passwordLabel: '비밀번호',
  presetAuthorName: '',
  replyPreviewLabel: '답신 대상 내용',
  replyTargetContent: null,
  replyTargetResetLabel: '답신 취소',
  secretLabel: '비밀글',
  submitLabel: '전송',
  textareaAutoResize: true,
  textareaRows: 1,
  textPlaceholder: '내용을 입력하세요.',
});

describe('CommentComposeForm', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('입력 필드와 본문에 명시적인 접근성 라벨을 제공한다', () => {
    render(<CommentComposeForm {...createProps()} />);

    expect(screen.getByLabelText('이름')).toBeTruthy();
    expect(screen.getByLabelText('비밀번호')).toBeTruthy();
    expect(screen.getByLabelText('블로그 홈페이지')).toBeTruthy();
    expect(screen.getByLabelText('방명록 내용')).toBeTruthy();
  });

  it('본문 textarea가 글자 수와 키보드 안내를 보조 설명으로 연결한다', () => {
    render(<CommentComposeForm {...createProps()} />);

    const textarea = screen.getByLabelText('방명록 내용');
    const describedBy = textarea.getAttribute('aria-describedby');

    expect(describedBy).toBeTruthy();
    expect(
      screen.getAllByText('Ctrl 또는 Command와 Enter를 함께 누르면 전송됩니다.').length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('status').textContent).toContain('0/3000');
  });

  it('Enter 단독 입력으로는 제출하지 않고 Ctrl+Enter로 제출한다', async () => {
    const onSubmit = vi.fn();

    render(<CommentComposeForm {...createProps()} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('이름'), { target: { value: 'chaen' } });
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: '1234' } });
    fireEvent.change(screen.getByLabelText('방명록 내용'), { target: { value: '안녕하세요' } });

    fireEvent.keyDown(screen.getByLabelText('방명록 내용'), { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.keyDown(screen.getByLabelText('방명록 내용'), { ctrlKey: true, key: 'Enter' });

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });

  it('위험한 블로그 URL은 클라이언트에서 제출 전에 막고 검증 메시지를 노출한다', async () => {
    const onSubmit = vi.fn();

    render(<CommentComposeForm {...createProps()} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('이름'), { target: { value: 'chaen' } });
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: '1234' } });
    fireEvent.change(screen.getByLabelText('블로그 홈페이지'), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.change(screen.getByLabelText('방명록 내용'), { target: { value: '안녕하세요' } });
    fireEvent.click(screen.getByRole('button', { name: '전송' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(
        '홈페이지 주소는 http:// 또는 https://로 시작해야 합니다.',
      );
    });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('블로그 홈페이지'), {
      target: { value: 'https://example.com' },
    });

    await waitFor(() => {
      expect(
        screen.queryByText('홈페이지 주소는 http:// 또는 https://로 시작해야 합니다.'),
      ).toBeNull();
    });
  });

  it('임베디드 레이아웃에서 textarea 행 수와 autoResize 옵션을 제어할 수 있다', () => {
    render(
      <CommentComposeForm
        {...createProps()}
        layout="embedded"
        textareaAutoResize={false}
        textareaRows={4}
      />,
    );

    const textarea = screen.getByLabelText('방명록 내용') as HTMLTextAreaElement;

    expect(textarea.rows).toBe(4);

    fireEvent.change(textarea, {
      target: {
        value: '줄바꿈이 있는\n댓글 초안입니다.',
      },
    });

    expect(textarea.style.height).toBe('');
  });

  it('preset 작성자 모드에서는 프로필 입력 없이 preset 작성자 이름으로 제출한다', async () => {
    const onSubmit = vi.fn();

    render(
      <CommentComposeForm
        {...createProps()}
        allowSecretToggle={false}
        authorMode="preset"
        onSubmit={onSubmit}
        presetAuthorName="admin"
      />,
    );

    fireEvent.change(screen.getByLabelText('방명록 내용'), { target: { value: '운영자 답글' } });
    fireEvent.click(screen.getByRole('button', { name: '전송' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        authorBlogUrl: '',
        authorName: 'admin',
        content: '운영자 답글',
        isSecret: false,
        password: '',
      });
    });
  });

  describe('하단 고정 레이아웃의 접힘 표식', () => {
    // 실제 접힘은 CSS(`:focus-within`)가 결정하므로 jsdom에서는 CSS가 읽는 표식 계약만 확인합니다.
    // 포커스·Tab 순서·펼침 동작은 tests/browser/comment-compose-collapse.spec.ts가 실제 브라우저에서 확인합니다.
    const getComposeForm = () => document.querySelector('form');

    it('하단 고정 폼이 프로필을 직접 입력받을 때만 접힐 수 있다고 표시한다', () => {
      render(<CommentComposeForm {...createProps()} />);

      expect(getComposeForm()?.dataset.composeCollapsible).toBe('true');
    });

    it('임베디드 레이아웃은 본문 흐름 안에 있어 화면을 가리지 않으므로 접힐 수 없다고 표시한다', () => {
      render(<CommentComposeForm {...createProps()} layout="embedded" />);

      expect(getComposeForm()?.dataset.composeCollapsible).toBe('false');
    });

    it('preset 작성자 폼은 접을 프로필 입력이 없으므로 접힐 수 없다고 표시한다', () => {
      render(
        <CommentComposeForm
          {...createProps()}
          allowSecretToggle={false}
          authorMode="preset"
          presetAuthorName="admin"
        />,
      );

      expect(getComposeForm()?.dataset.composeCollapsible).toBe('false');
    });

    it('본문이 채워지면 빈 폼 표식을 해제해 포커스가 나가도 펼친 상태가 유지되게 한다', () => {
      render(<CommentComposeForm {...createProps()} />);

      expect(getComposeForm()?.dataset.composeEmpty).toBe('true');

      fireEvent.change(screen.getByLabelText('방명록 내용'), { target: { value: '안녕하세요' } });

      expect(getComposeForm()?.dataset.composeEmpty).toBe('false');
    });

    it('답신 미리보기가 떠 있으면 접는 순간 답신 대상이 사라지므로 고정 표식을 켠다', () => {
      render(
        <CommentComposeForm {...createProps()} isReplyMode replyTargetContent="이전 댓글 내용" />,
      );

      expect(getComposeForm()?.dataset.composePinned).toBe('true');
    });

    it('홈페이지 URL 검증 에러가 떠 있으면 에러 문구가 숨지 않도록 고정 표식을 켠다', async () => {
      render(<CommentComposeForm {...createProps()} />);

      expect(getComposeForm()?.dataset.composePinned).toBe('false');

      fireEvent.change(screen.getByLabelText('이름'), { target: { value: 'chaen' } });
      fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: '1234' } });
      fireEvent.change(screen.getByLabelText('방명록 내용'), { target: { value: '안녕하세요' } });
      fireEvent.change(screen.getByLabelText('블로그 홈페이지'), {
        target: { value: 'javascript:alert(1)' },
      });
      fireEvent.click(screen.getByRole('button', { name: '전송' }));

      await waitFor(() => {
        expect(getComposeForm()?.dataset.composePinned).toBe('true');
      });
    });
  });

  it('답글 미리보기 reset 버튼이 콜백을 호출한다', () => {
    const onReplyTargetReset = vi.fn();

    render(
      <CommentComposeForm
        {...createProps()}
        isReplyMode
        onReplyTargetReset={onReplyTargetReset}
        replyTargetContent="이전 댓글 내용"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '답신 취소' }));

    expect(onReplyTargetReset).toHaveBeenCalledTimes(1);
  });
});
