/* @vitest-environment jsdom */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React, { type ComponentProps } from 'react';

import { GuestbookNoteForm } from '@/features/guestbook-entry/ui/guestbook-note-form';
import { koMessages } from '@/i18n/testing/ko-messages';

const PROFILE_KEY = 'guestbook_profile_v1';

const wrap = (props: Partial<ComponentProps<typeof GuestbookNoteForm>> = {}) => (
  <NextIntlClientProvider locale="ko" messages={koMessages}>
    <GuestbookNoteForm formAction={vi.fn()} {...props} />
  </NextIntlClientProvider>
);
const getForm = () => document.querySelector('form')!;
const getContent = () => screen.getByLabelText<HTMLTextAreaElement>('방명록 내용');
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openUrl = () => fireEvent.click(screen.getByRole('button', { name: '홈페이지 남기기' }));

describe('GuestbookNoteForm', () => {
  beforeEach(() => window.localStorage.clear());

  // 실제 접힘은 CSS의 `:focus-within`이 정해, 여기서는 CSS가 읽는 표식만 봅니다.
  // 초점과 높이는 `tests/browser/guestbook-note.spec.ts`가 봅니다.
  it('본문을 적으면, 초점이 나가도 접히지 않게 빈 쪽지 표식을 내려야 한다', () => {
    render(wrap());
    expect(getForm().dataset).toMatchObject({ noteEmpty: 'true', notePinned: 'false' });

    type('방명록 내용', '안녕하세요');
    expect(getForm().dataset.noteEmpty).toBe('false');
  });

  it('답할 글을 고르면, 쪽지를 펼친 채 본문에 커서를 두고 취소할 수 있어야 한다', () => {
    const reset = vi.fn();
    render(wrap({ isAdmin: true, onReplyTargetReset: reset, replyTargetContent: '반가워요' }));

    expect(getForm().dataset.notePinned).toBe('true');
    expect(document.activeElement).toBe(getContent());
    fireEvent.click(screen.getByRole('button', { name: koMessages.Guest.replyTargetResetLabel }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('관리자라면, 닉네임과 비밀번호, 홈페이지, 비밀글 없이 본문만 적어야 한다', () => {
    render(wrap({ isAdmin: true }));

    expect(screen.queryByLabelText('닉네임')).toBeNull();
    expect(screen.queryByLabelText('비밀번호')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: '홈페이지 남기기' })).toBeNull();
  });

  it('홈페이지 버튼을 누르면 주소 줄에 커서가 가고, 지우면 줄이 닫히고 버튼으로 돌아와야 한다', async () => {
    render(wrap());
    expect(screen.queryByLabelText('홈페이지 주소')).toBeNull();
    openUrl();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText('홈페이지 주소')),
    );
    type('홈페이지 주소', 'https://example.com');
    fireEvent.click(screen.getByRole('button', { name: '홈페이지 지우기' }));

    expect(screen.queryByLabelText('홈페이지 주소')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '홈페이지 남기기' }));
  });

  it('지난번에 적은 닉네임과 주소가 있으면, 주소 줄을 연 채로 채워 둬야 한다', () => {
    window.localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ authorBlogUrl: 'https://example.com', authorName: '채원' }),
    );
    render(wrap());

    expect(screen.getByLabelText<HTMLInputElement>('닉네임').value).toBe('채원');
    expect(screen.getByLabelText<HTMLInputElement>('홈페이지 주소').value).toBe(
      'https://example.com',
    );
  });

  it('http가 아닌 주소라면, 보내지 않고 주소 줄에서 까닭을 알려야 한다', () => {
    const action = vi.fn();
    render(wrap({ formAction: action }));
    openUrl();
    type('홈페이지 주소', 'javascript:alert(1)');
    fireEvent.submit(getForm());

    expect(action).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(
      koMessages.Guest.composeAuthorBlogUrlInvalid,
    );
    expect(getForm().dataset.notePinned).toBe('true');
    type('홈페이지 주소', 'https://example.com');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('쪽지를 보내면, 적은 값과 숨은 값이 함께 가고 닉네임을 기억해야 한다', async () => {
    const action = vi.fn();
    render(wrap({ formAction: action, hiddenFields: { locale: 'ko', parentId: null } }));
    type('방명록 내용', '안녕하세요');
    type('닉네임', '채원');
    type('비밀번호', '1234');
    fireEvent.click(screen.getByRole('checkbox', { name: '비밀글로 남기기' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: koMessages.Guest.submit }));
    });

    const sent = Object.fromEntries(action.mock.calls[0][0] as FormData);
    expect(sent).toEqual({
      authorName: '채원',
      content: '안녕하세요',
      isSecret: 'on',
      locale: 'ko',
      password: '1234',
    });
    expect(JSON.parse(window.localStorage.getItem(PROFILE_KEY)!)).toEqual({
      authorBlogUrl: '',
      authorName: '채원',
    });
  });

  it('Enter만 누르면 줄을 바꾸고, Ctrl이나 Command와 함께 누르면 보내야 한다', () => {
    render(wrap());
    const submit = vi.spyOn(getForm(), 'requestSubmit').mockImplementation(() => {});
    fireEvent.keyDown(getContent(), { key: 'Enter' });
    expect(submit).not.toHaveBeenCalled();

    fireEvent.keyDown(getContent(), { ctrlKey: true, key: 'Enter' });
    fireEvent.keyDown(getContent(), { key: 'Enter', metaKey: true });
    expect(submit).toHaveBeenCalledTimes(2);
  });

  it('보낸 뒤에는 본문과 비밀번호를 비우고, 실패하면 적은 것을 남긴 채 까닭을 알려야 한다', () => {
    const { rerender } = render(wrap());
    type('방명록 내용', '안녕하세요');
    type('비밀번호', '1234');
    rerender(wrap({ submissionResult: { data: null, errorMessage: '잠시 뒤에 다시', ok: false } }));
    expect(getContent().value).toBe('안녕하세요');
    expect(screen.getByRole('alert').textContent).toBe('잠시 뒤에 다시');

    rerender(wrap({ submissionResult: { data: null, errorMessage: null, ok: true } }));
    expect(getContent().value).toBe('');
    expect(screen.getByLabelText<HTMLInputElement>('비밀번호').value).toBe('');
  });

  it('글자 수는, 한도에 가까워졌을 때만 보여야 한다', () => {
    render(wrap());
    type('방명록 내용', '가'.repeat(2699));
    expect(screen.getByText('2699/3000').hidden).toBe(true);
    type('방명록 내용', '가'.repeat(2700));
    expect(screen.getByText('2700/3000').hidden).toBe(false);
  });
});
