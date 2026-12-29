import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';

import type { GuestbookEntry, GuestbookThreadItem } from '@/entities/guestbook/model/types';
import { getGuestbookThreadsPage } from '@/features/guestbook-entry/api/get-guestbook-threads-page';
import { submitGuestbookEntry } from '@/features/guestbook-entry/api/submit-guestbook-entry';
import { GuestbookCorkBoard } from '@/widgets/guestbook/ui/cork/guestbook-cork-board';

const auth = vi.hoisted(() => ({ isAdmin: false }));
vi.mock('@/shared/providers', () => ({ useAuth: () => auth }));
vi.mock('use-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: () => (key: string, values?: { name: string }) =>
    values ? `${key} ${values.name}` : key,
}));
vi.mock('@/i18n/navigation', () => ({ Link: 'a' }));
vi.mock('@/features/guestbook-entry/api/get-guestbook-threads-page', () => ({
  getGuestbookThreadsPage: vi.fn(),
}));
vi.mock('@/features/guestbook-entry/api/submit-guestbook-entry', () => ({
  submitGuestbookEntry: vi.fn(),
}));
vi.mock('@/features/guestbook-entry/api/verify-guestbook-secret', () => ({
  verifyGuestbookSecretAction: vi.fn(),
}));
vi.mock('@/features/guestbook-entry/api/update-guestbook-entry', () => ({
  updateGuestbookEntryAction: vi.fn(),
}));
vi.mock('@/features/guestbook-entry/api/delete-guestbook-entry', () => ({
  deleteGuestbookEntryAction: vi.fn(),
}));

const createEntry = (number: number, entry: Partial<GuestbookEntry> = {}): GuestbookEntry => ({
  author_blog_url: null,
  author_name: `손님${number}`,
  content: `안부 ${number}`,
  created_at: new Date(Date.UTC(2026, 6, 28, 0, -number)).toISOString(),
  deleted_at: null,
  id: `note-${number}`,
  is_admin_author: false,
  is_content_masked: false,
  is_secret: false,
  parent_id: null,
  updated_at: '2026-07-28T00:00:00.000Z',
  ...entry,
});

const createThreads = (from: number, count: number): GuestbookThreadItem[] =>
  Array.from({ length: count }, (_, index) => ({ ...createEntry(from + index), replies: [] }));

const serve = (items: GuestbookThreadItem[], nextCursor: string | null = null) =>
  vi.mocked(getGuestbookThreadsPage).mockResolvedValueOnce({
    data: { items, nextCursor },
    errorCode: null,
    errorMessage: null,
    ok: true,
  });

/** 휴대폰인지 정하고 게시판을 엽니다. */
const openBoard = async (isPhone = false) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    addEventListener: vi.fn(),
    matches: isPhone && query.includes('767px'),
    removeEventListener: vi.fn(),
  }));
  render(<GuestbookCorkBoard />);
  await screen.findByRole('list');
};

const readNotes = () => screen.getAllByRole('listitem').map(note => note.textContent);

describe('GuestbookCorkBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.isAdmin = false;
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['넓은 화면이라면, 여덟 장씩', false, 8, '1 / 2'],
    ['휴대폰이라면, 네 장씩', true, 4, '1 / 3'],
  ])('%s 꽂고 넘기면 다음 쪽지를 보여줘야 한다', async (_, isPhone, perPage, pages) => {
    serve(createThreads(0, 10));
    await openBoard(isPhone);

    expect(readNotes()).toHaveLength(perPage);
    expect(screen.getByText(pages)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'nextNotes' }));
    expect(readNotes()[0]).toContain(`안부 ${perPage}`);
  });

  it('아직 안 받은 쪽지가 있다면, 넘길 때 받아서 이어 보여줘야 한다', async () => {
    serve(createThreads(0, 8), '8');
    await openBoard();
    serve(createThreads(8, 3));
    fireEvent.click(screen.getByRole('button', { name: 'nextNotes' }));

    await waitFor(() => expect(readNotes()).toHaveLength(3));
    expect(screen.getByText('2 / 2')).toBeTruthy();
  });

  it('비밀 쪽지라면, 내용 대신 비밀이라고 적고 크게 열면 확인하는 버튼을 보여줘야 한다', async () => {
    serve([
      { ...createEntry(0, { content: '', is_content_masked: true, is_secret: true }), replies: [] },
    ]);
    await openBoard();
    const note = within(screen.getByRole('listitem')).getByRole('button');
    expect(note.textContent).toContain('secretNote');

    fireEvent.click(note);
    const opened = screen.getByRole('dialog', { name: 'openedNote 손님0' });
    expect(within(opened).getByRole('button', { name: 'secretReveal' })).toBeTruthy();
  });

  it('답글이 달린 쪽지라면, 누르기 전에도 답글이 함께 보여야 한다', async () => {
    serve([
      {
        ...createEntry(0),
        replies: [createEntry(1, { content: '또 놀러 와요', is_admin_author: true })],
      },
    ]);
    await openBoard();

    expect(readNotes()[0]).toContain('또 놀러 와요');
  });

  it('E를 누르면 빈 쪽지가 열리고, 쓰다가 돌아가도 쓰던 글이 남아야 한다', async () => {
    serve(createThreads(0, 1));
    await openBoard();
    fireEvent.keyDown(window, { code: 'KeyE' });
    const paper = screen.getByRole('dialog', { name: 'writeNote' });
    expect(paper.dataset.open).toBe('true');
    const content = within(paper).getByLabelText('composeContentLabel');
    await waitFor(() => expect(document.activeElement).toBe(content));
    fireEvent.change(content, { target: { value: '쓰던 글' } });

    fireEvent.keyDown(content, { key: 'Escape' });
    expect(paper.dataset.open).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'writeNote' }));
    expect(paper.dataset.open).toBe('true');
    expect((content as HTMLTextAreaElement).value).toBe('쓰던 글');
  });

  it('쪽지를 남기면, 쓰던 종이가 닫히고 첫 자리에 새 쪽지가 꽂혀야 한다', async () => {
    serve(createThreads(1, 10));
    vi.mocked(submitGuestbookEntry).mockResolvedValue({
      data: { entry: createEntry(0, { content: '새 쪽지' }) },
      errorCode: null,
      errorMessage: null,
      ok: true,
    });
    await openBoard();
    fireEvent.click(screen.getByRole('button', { name: 'nextNotes' }));
    fireEvent.click(screen.getByRole('button', { name: 'writeNote' }));
    const paper = screen.getByRole('dialog', { name: 'writeNote' });
    for (const [label, value] of [
      ['composeContentLabel', '새 쪽지'],
      ['composeAuthorNameLabel', '손님0'],
      ['composePasswordLabel', '1234'],
    ])
      fireEvent.change(within(paper).getByLabelText(label), { target: { value } });
    await act(async () => {
      fireEvent.click(within(paper).getByRole('button', { name: 'submit' }));
    });

    await waitFor(() => expect(paper.dataset.open).toBe('false'));
    expect(readNotes()[0]).toContain('새 쪽지');
  });

  it('관리자가 답신을 고르면, 읽던 쪽지 대신 답할 글이 적힌 종이가 열려야 한다', async () => {
    auth.isAdmin = true;
    serve(createThreads(0, 1));
    await openBoard();
    fireEvent.click(within(screen.getByRole('listitem')).getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: 'actionMenuLabel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'reply' }));

    expect(screen.queryByRole('dialog', { name: /openedNote/ })).toBeNull();
    const paper = screen.getByRole('dialog', { name: 'writeNote' });
    expect(paper.dataset.open).toBe('true');
    expect(paper.textContent).toContain('안부 0');
  });

  it('불러오지 못했다면, 다시 받아 쪽지를 꽂을 수 있어야 한다', async () => {
    vi.mocked(getGuestbookThreadsPage).mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('matchMedia', () => ({
      addEventListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
    }));
    render(<GuestbookCorkBoard />);
    const retry = await screen.findByRole('button', { name: 'retry' });
    serve(createThreads(0, 1));
    fireEvent.click(retry);

    expect(await screen.findByRole('listitem')).toBeTruthy();
  });
});
