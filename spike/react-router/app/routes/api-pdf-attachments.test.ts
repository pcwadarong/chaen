// @vitest-environment node

import { vi } from 'vitest';

import { storePdfAttachment } from '@/entities/pdf-file/api/pdf-attachment';
import { AdminAuthorizationError, requireAdmin } from '@/shared/lib/auth/require-admin';

import { createUploadRequest, routeArgs } from '../test/route-args';

import { action } from './api-pdf-attachments';

vi.mock('@/shared/lib/auth/require-admin', () => ({
  AdminAuthorizationError: class AdminAuthorizationError extends Error {},
  requireAdmin: vi.fn(),
}));
vi.mock('@/entities/pdf-file/api/pdf-attachment', () => ({ storePdfAttachment: vi.fn() }));

/** 파일 하나를 담아 올립니다. */
const upload = (contents: string) => {
  const body = new FormData();
  body.set('file', new File([contents], 'acme.pdf', { type: 'application/pdf' }));

  return action(routeArgs(createUploadRequest(body)));
};

describe('api/pdf/attachments route', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('관리자가 아니면, 저장하지 않고 403을 반환해야 한다', async () => {
    vi.mocked(requireAdmin).mockRejectedValue(new AdminAuthorizationError());

    expect((await upload('%PDF-1.7')).status).toBe(403);
    expect(storePdfAttachment).not.toHaveBeenCalled();
  });

  it('PDF라고 적혀 있어도 내용이 PDF가 아니면, 저장하지 않아야 한다', async () => {
    expect((await upload('<html>')).status).toBe(400);
    expect(storePdfAttachment).not.toHaveBeenCalled();
  });

  it('30MB를 넘는 PDF면, 저장하지 않아야 한다', async () => {
    expect((await upload('%PDF-'.padEnd(30 * 1024 * 1024 + 1))).status).toBe(400);
    expect(storePdfAttachment).not.toHaveBeenCalled();
  });

  it('PDF를 올리면, 코드에 적을 id를 돌려줘야 한다', async () => {
    vi.mocked(storePdfAttachment).mockResolvedValue('file-id');

    expect(await (await upload('%PDF-1.7')).json()).toEqual({ id: 'file-id' });
  });
});
