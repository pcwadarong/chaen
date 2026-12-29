import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { createQueryClientWrapper } from '@/shared/lib/test/render-with-query-client';
import type { OfficeStation } from '@/widgets/office/model/office';
import { createPrinterSound } from '@/widgets/office/model/printer-sound';
import { OfficePanels } from '@/widgets/office/ui/office-panels';

vi.mock('next-intl', () => ({
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => key,
}));

/** 매번 독립된 캐시와 3D 장면이 참조하는 종이 링크로 패널을 엽니다. */
const openPanel = (station: OfficeStation, reelsUrl?: string) => {
  const paperRef = React.createRef<HTMLAnchorElement>();
  const onPrintState = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <OfficePanels
      station={station}
      onClose={onClose}
      onPrintState={onPrintState}
      paperRef={paperRef}
      reelsUrl={reelsUrl}
      resume={<h1>전체 경력</h1>}
    />,
    { wrapper: createQueryClientWrapper() },
  );
  return { ...view, onClose, onPrintState, paperRef };
};

/** 번역 키에 대응하는 실제 버튼을 누릅니다. */
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('공개 이력서는 별도 문서 요청 없이 본문 전체를 보여 주고 Escape로 닫을 수 있어야 한다', () => {
  const read = vi.fn();
  vi.stubGlobal('fetch', read);
  const { onClose } = openPanel('resume');
  expect(
    screen.getByRole('dialog', { name: 'resume' }).contains(screen.getByText('전체 경력')),
  ).toBe(true);
  expect(read).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});

it('게임 기록 계정이 없으면 준비 중 안내만 보여 주고 연결된 경우에만 새 탭 링크를 제공해야 한다', () => {
  const panel = openPanel('game');
  expect(screen.getByRole('status').textContent).toContain('gamePending');
  expect(screen.queryByRole('link')).toBeNull();
  panel.unmount();
  openPanel('game', 'https://www.instagram.com/chaen/');
  const link = screen.getByRole('link', { name: 'openReels' });
  expect(link.getAttribute('href')).toBe('https://www.instagram.com/chaen/');
  expect(link.getAttribute('target')).toBe('_blank');
});

it.each([
  ['resume', 'resume-page'],
  ['portfolio', 'project-page'],
])('프린터에서 %s 선택 후에만 언어를 조회하고 재선택은 캐시를 써야 한다', async (kind, source) => {
  const read = vi.fn().mockResolvedValueOnce(
    Response.json([
      { assetKey: kind + '-ko', locale: 'ko', href: '/ko.pdf' },
      { assetKey: kind + '-en', locale: 'en', href: null },
    ]),
  );
  vi.stubGlobal('fetch', read);
  const { onPrintState, paperRef } = openPanel('printer');
  expect(read).not.toHaveBeenCalled();
  click(kind);
  await screen.findByRole('button', { name: '한국어' });
  expect(read.mock.calls[0][0]).toBe('/api/pdf/options/' + kind + '?source=' + source);
  expect(screen.queryByRole('button', { name: 'English' })).toBeNull();
  click('return');
  click(kind);
  expect(read).toHaveBeenCalledOnce();
  vi.useFakeTimers();
  click('한국어');
  expect(onPrintState).toHaveBeenLastCalledWith('printing');
  expect(paperRef.current).toBeNull();
  act(() => vi.advanceTimersByTime(1500));
  expect(onPrintState).toHaveBeenLastCalledWith('ready');
  expect(paperRef.current).toBe(screen.getByRole('link', { name: 'downloadPdf' }));
  expect(paperRef.current?.getAttribute('href')).toBe('/ko.pdf');
  click('return');
  expect(onPrintState).toHaveBeenLastCalledWith('idle');
  expect(paperRef.current).toBeNull();
});

it('회사 코드 오류는 출력 없이 안내하고 재시도 성공 때만 만든 임시 URL을 닫을 때 해제해야 한다', async () => {
  const createObjectURL = vi.fn(() => 'blob:print');
  const revokeObjectURL = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    },
  );
  const read = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(
      new Response('%PDF-', { headers: { 'Content-Type': 'application/pdf' } }),
    );
  vi.stubGlobal('fetch', read);
  const { onPrintState, paperRef, unmount } = openPanel('printer');
  click('companyCode');
  const field = screen.getByLabelText('companyCode');
  fireEvent.change(field, { target: { value: 'wrong' } });
  click('print');
  expect((await screen.findByRole('alert')).textContent).toBe('invalidCode');
  expect(onPrintState).toHaveBeenLastCalledWith('error');
  expect(paperRef.current).toBeNull();
  expect(createObjectURL).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: 'valid' } });
  click('print');
  await waitFor(() => expect(onPrintState).toHaveBeenLastCalledWith('printing'));
  expect(read).toHaveBeenLastCalledWith(
    '/api/office/document',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ code: 'valid' }),
      cache: 'no-store',
    }),
  );
  await screen.findByRole('link', { name: 'openPdf' }, { timeout: 2500 });
  expect(paperRef.current?.href).toBe('blob:print');
  unmount();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:print');
});

it('프린터에 공개 문서가 없을 때와 서버가 응답하지 않을 때를 구분해야 한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(new Response(null, { status: 503 })),
  );
  const { paperRef } = openPanel('printer');
  click('resume');
  await screen.findByText('missing');
  click('return');
  click('companyCode');
  fireEvent.change(screen.getByLabelText('companyCode'), { target: { value: 'private-code' } });
  click('print');
  expect((await screen.findByRole('alert')).textContent).toBe('unavailable');
  expect(paperRef.current).toBeNull();
});

it('회사 코드 확인 중에 처음으로 돌아가면 진행 중인 요청을 취소하고 인쇄 대기로 복귀해야 한다', async () => {
  const read = vi.fn().mockImplementation(
    (_url, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal.reason));
      }),
  );
  vi.stubGlobal('fetch', read);
  const { onPrintState } = openPanel('printer');
  click('companyCode');
  fireEvent.change(screen.getByLabelText('companyCode'), { target: { value: 'private-code' } });
  click('print');
  await screen.findByText('checking');
  click('return');
  expect(read.mock.calls[0][1].signal.aborted).toBe(true);
  expect(onPrintState).toHaveBeenLastCalledWith('idle');
  expect(screen.getByText('choose')).toBeTruthy();
});

it.each(['game', 'printer', 'resume'] as const)(
  '%s 창은 모달임을 알리고 장면을 덮는 동안 Escape를 단독으로 처리해야 한다',
  station => {
    const { onClose } = openPanel(station);
    expect(screen.getByRole('dialog', { name: station }).getAttribute('aria-modal')).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  },
);

it('프린터 소리를 끄면 장치를 열지 않고 다시 켜면 다음 프린터 클릭 때 열어야 한다', () => {
  const create = vi.fn();
  const close = vi.fn(async () => {});
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        create();
      }
      close = close;
    },
  );
  const sound = createPrinterSound();
  expect(sound.isOn()).toBe(true);
  sound.setOn(false);
  sound.enable();
  expect(create).not.toHaveBeenCalled();
  sound.setOn(true);
  expect(create).not.toHaveBeenCalled();
  sound.enable();
  expect(create).toHaveBeenCalledOnce();
  sound.setOn(false);
  expect(close).toHaveBeenCalledOnce();
});
