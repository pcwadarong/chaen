// @vitest-environment node

import { createHash } from 'node:crypto';

import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

import { routeArgs } from '../test/route-args';

import { action } from './api-office-document';

vi.mock('server-only', () => ({}));

const code = 'Example_For_Tests-0012';
const digest = createHash('sha256').update(code).digest('hex');
const index = JSON.stringify({ [digest]: 'internal.pdf' });
const pdf = { body: '%PDF-1.7', contentType: 'application/pdf' };
const path = 'https://chaen.dev/api/office/document';

/** 사무실에서 코드 확인 버튼을 누른 것과 같은 요청을 만듭니다. */
const submit = (value: unknown = code) =>
  action(
    routeArgs(
      new Request(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: value }),
      }),
    ),
  );

describe('POST /api/office/document', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it('등록된 회사 코드라면 비공개 버킷의 PDF 본문만 반환하고 저장 경로와 코드가 응답에 남지 않아야 한다', async () => {
    setTestFilesBuckets({
      private: { 'office/documents.json': index, 'office/internal.pdf': pdf },
      public: { 'office/internal.pdf': 'public' },
    });

    const response = await submit(' ' + code + ' ');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('location')).toBeNull();
    expect(JSON.stringify([...response.headers])).not.toMatch(
      /internal|Example_For_Tests|office\//,
    );
    expect(await response.text()).toBe(pdf.body);
  });

  it.each([code.toLowerCase(), digest, '../internal.pdf', '', 123, { code }])(
    '틀리거나 잘못된 형식의 코드 %j에는 파일을 읽지 않고 403만 반환해야 한다',
    async value => {
      const { filesPrivate } = setTestFilesBuckets({
        private: { 'office/documents.json': index, 'office/internal.pdf': pdf },
      });
      const read = vi.spyOn(filesPrivate.bucket, 'get');

      const response = await submit(value);

      expect(response.status).toBe(403);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(await response.text()).toBe('');
      expect(read).not.toHaveBeenCalledWith('office/internal.pdf');
    },
  );

  it.each([
    { body: '{', type: 'application/json' },
    { body: JSON.stringify({ code }), type: 'text/plain' },
    { body: JSON.stringify({ code, data: 'a'.repeat(512) }), type: 'application/json' },
    { body: JSON.stringify({ code }), type: 'application/json', origin: 'https://elsewhere.test' },
  ])(
    '허용하지 않는 출처, 본문 또는 크기라면 비공개 버킷에 접근하기 전에 거절해야 한다',
    async ({ body, type, origin }) => {
      const { filesPrivate } = setTestFilesBuckets();
      const read = vi.spyOn(filesPrivate.bucket, 'get');

      const response = await action(
        routeArgs(
          new Request(path, {
            method: 'POST',
            headers: { 'Content-Type': type, Origin: origin ?? new URL(path).origin },
            body,
          }),
        ),
      );

      expect(response.status).toBe(403);
      expect(read).not.toHaveBeenCalled();
    },
  );

  it.each(['{}', 'bad json', JSON.stringify({ [digest]: '../resume.pdf' }), index])(
    '설정 오류나 파일 누락 시 공개 버킷으로 대체하지 않고 503을 반환해야 한다',
    async manifest => {
      const { filesPublic } = setTestFilesBuckets({
        private: { 'office/documents.json': manifest },
        public: { 'office/internal.pdf': pdf },
      });
      const read = vi.spyOn(filesPublic.bucket, 'get');

      const response = await submit();

      expect(response.status).toBe(503);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(await response.text()).toBe('');
      expect(read).not.toHaveBeenCalled();
    },
  );

  it('목록에서 코드를 삭제하면 다음 요청부터 같은 코드로 PDF를 다시 받을 수 없어야 한다', async () => {
    const { filesPrivate } = setTestFilesBuckets({
      private: { 'office/documents.json': index, 'office/internal.pdf': pdf },
    });
    expect((await submit()).status).toBe(200);
    await filesPrivate.bucket.delete('office/documents.json');
    expect((await submit()).status).toBe(503);
  });

  it('파일의 유형이 PDF와 다르면 비공개 본문을 반환하지 않아야 한다', async () => {
    setTestFilesBuckets({
      private: { 'office/documents.json': index, 'office/internal.pdf': 'not a PDF' },
    });
    const response = await submit();

    expect(response.status).toBe(503);
    expect(await response.text()).toBe('');
  });
});
