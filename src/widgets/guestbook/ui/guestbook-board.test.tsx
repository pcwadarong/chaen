import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { GuestbookBoard } from '@/widgets/guestbook/ui/guestbook-board';

const hookState = {
  applyServerThread: vi.fn(),
  applyServerThreadEntry: vi.fn(),
  errorMessage: null as string | null,
  hasMore: false,
  isInitialLoading: false,
  isLoadingMore: false,
  items: [],
  loadMore: vi.fn(),
  prependLocalThread: vi.fn(),
  removeThreadById: vi.fn(),
  retryInitialLoad: vi.fn(),
  updateThreadById: vi.fn(),
};

const authState = {
  isAdmin: false,
};

const guestbookFeedProps = vi.fn();
const noteFormProps = vi.fn();
const useBrowseGuestbookSpy = vi.fn();
useBrowseGuestbookSpy.mockReturnValue(hookState);

vi.mock('next-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/shared/providers', () => ({
  useAuth: () => authState,
}));

vi.mock('@/features/guestbook-entry/model/use-browse-guestbook', () => ({
  useBrowseGuestbook: (input: unknown) => useBrowseGuestbookSpy(input),
}));

vi.mock('@/features/guestbook-entry/api/submit-guestbook-entry', () => ({
  submitGuestbookEntry: vi.fn(),
}));

vi.mock('@/features/guestbook-entry/model/guestbook-entry-action-state', () => ({
  initialSubmitGuestbookEntryState: {
    data: null,
    errorMessage: null,
    ok: false,
  },
}));

vi.mock('@/widgets/guestbook/ui/guestbook-feed', () => ({
  GuestbookFeed: (props: unknown) => {
    guestbookFeedProps(props);
    return <div data-testid="guestbook-feed" />;
  },
}));

vi.mock('@/features/guestbook-entry/ui/guestbook-note-form', () => ({
  GuestbookNoteForm: (props: unknown) => {
    noteFormProps(props);
    const [value, setValue] = React.useState('');

    return (
      <div data-testid="guestbook-note-form">
        <input
          aria-label="guestbook-note-input"
          onChange={event => setValue(event.target.value)}
          value={value}
        />
      </div>
    );
  },
}));

vi.mock('@/shared/ui/modal/modal', () => ({
  Modal: () => null,
}));

vi.mock('@/shared/ui/toast/toast', () => ({
  ToastViewport: () => null,
}));

describe('GuestbookBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.isAdmin = false;
    useBrowseGuestbookSpy.mockReturnValue(hookState);
  });

  it.each([
    ['마을의 창이라면, 말풍선 없는 목록을', 'village', true],
    ['방명록 페이지라면, 말풍선 목록을', 'page', false],
  ] as const)('%s 같은 쪽지 폼과 함께 보여줘야 한다', (_, variant, isPlain) => {
    render(<GuestbookBoard variant={variant} />);

    expect(guestbookFeedProps).toHaveBeenCalledWith(expect.objectContaining({ isPlain }));
    expect(screen.getByTestId('guestbook-note-form')).toBeTruthy();
  });

  it('작성 폼에 Server Action과 submission 상태를 연결한다', async () => {
    render(<GuestbookBoard />);

    await waitFor(() => {
      expect(screen.getByTestId('guestbook-note-form')).toBeTruthy();
    });

    expect(noteFormProps).toHaveBeenCalledWith(
      expect.objectContaining({
        formAction: expect.any(Function),
        hiddenFields: {
          locale: 'ko',
          parentId: null,
        },
        submissionResult: {
          data: null,
          errorMessage: null,
          ok: false,
        },
      }),
    );
    expect(useBrowseGuestbookSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        initialCursor: null,
        initialItems: [],
        locale: 'ko',
      }),
    );
  });

  it('방문자라면, 답신 버튼 없이 이름과 비밀번호를 적는 쪽지를 보여줘야 한다', () => {
    render(<GuestbookBoard />);

    expect(guestbookFeedProps).toHaveBeenCalledWith(
      expect.objectContaining({
        canReply: false,
        onRevealSecretSuccess: expect.any(Function),
      }),
    );
    expect(noteFormProps).toHaveBeenCalledWith(
      expect.objectContaining({
        hiddenFields: {
          locale: 'ko',
          parentId: null,
        },
        isAdmin: false,
        replyTargetContent: null,
      }),
    );
  });

  it('관리자라면, 답신할 수 있고 본문만 적는 쪽지를 보여줘야 한다', () => {
    authState.isAdmin = true;

    render(<GuestbookBoard />);

    expect(guestbookFeedProps).toHaveBeenCalledWith(
      expect.objectContaining({
        canReply: true,
      }),
    );
    expect(noteFormProps).toHaveBeenCalledWith(
      expect.objectContaining({
        hiddenFields: {
          locale: 'ko',
          parentId: null,
        },
        isAdmin: true,
      }),
    );
  });

  it('작성 폼 입력 중에는 feed를 다시 그리지 않는다', async () => {
    render(<GuestbookBoard />);

    await waitFor(() => {
      expect(screen.getByLabelText('guestbook-note-input')).toBeTruthy();
    });

    expect(guestbookFeedProps).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('guestbook-note-input'), {
      target: { value: 'hello guestbook' },
    });

    expect(guestbookFeedProps).toHaveBeenCalledTimes(1);
  });
});
