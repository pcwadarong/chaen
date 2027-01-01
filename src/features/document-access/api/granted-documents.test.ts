/* @vitest-environment node */

import { getGalleryVisitor } from '@/entities/gallery/api/get-gallery-visitor';
import { createEmptyGalleryState } from '@/entities/gallery/lib/create-empty-gallery-state';
import type { GalleryVisitor } from '@/entities/gallery/lib/gallery-access';
import type { TicketDocuments } from '@/entities/gallery/model/schema';
import { removePdfAttachments, storePdfAttachment } from '@/entities/pdf-file/api/pdf-attachment';
import { getPdfFileAssetStorageConfig } from '@/entities/pdf-file/model/config';
import { getDownloadableDocuments } from '@/features/document-access/api/get-downloadable-documents';
import {
  readGrantedDefaultDocument,
  readGrantedDocument,
} from '@/features/document-access/api/read-granted-document';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

vi.mock('@/entities/gallery/api/get-gallery-visitor', () => ({ getGalleryVisitor: vi.fn() }));

const DEFAULTS: TicketDocuments = { portfolio: null, resume: null };
const MISSING = { id: '99999999-9999-4999-8999-999999999999', name: 'gone.pdf' };

/** 연 코드의 문서 설정을 나중에 연 순서로 받아 방문자를 만듭니다. */
const visitAs = (documents: (TicketDocuments | null)[], patch: Partial<GalleryVisitor> = {}) =>
  vi.mocked(getGalleryVisitor).mockResolvedValue({
    heldTickets: documents.map((item, index) => ({
      code: 'ABCDE-FGHJK',
      documents: item,
      enabled: true,
      expiresOn: null,
      expiresTime: null,
      grants: [],
      id: `11111111-1111-4111-8111-11111111111${index}`,
      label: '테스트',
      passSecret: 'secret',
    })),
    isAdmin: false,
    state: createEmptyGalleryState(),
    ...patch,
  });

const attach = async (body: string) => ({
  id: await storePdfAttachment(new File([body], 'acme.pdf', { type: 'application/pdf' })),
  name: 'acme.pdf',
});
const keyOf = (assetKey: Parameters<typeof getPdfFileAssetStorageConfig>[0]) =>
  `resume/${getPdfFileAssetStorageConfig(assetKey).filePath}`;

describe('이력서와 포트폴리오 받기', () => {
  beforeEach(() => {
    setTestFilesBuckets({
      private: {
        [keyOf('resume-ko')]: 'default resume',
        [keyOf('resume-en')]: 'default resume en',
        [keyOf('portfolio-ko')]: 'default portfolio',
      },
    });
  });
  afterEach(clearTestFilesBuckets);

  it.each([
    ['코드가 없으면', () => visitAs([])],
    ['작품만 보는 코드면', () => visitAs([null])],
    ['설정을 읽지 못했으면', () => visitAs([DEFAULTS], { state: null })],
  ])('%s, 목록도 비고 파일 주소를 직접 열어도 받지 못해야 한다', async (_name, visit) => {
    visit();

    expect(await getDownloadableDocuments('resume-page')).toEqual([]);
    expect(await readGrantedDocument('resume')).toBeNull();
    expect(await readGrantedDefaultDocument('resume-ko')).toBeNull();
  });

  it('파일을 붙이지 않은 코드면, 저장소에 있는 기본 파일만 언어별로 받아야 한다', async () => {
    visitAs([DEFAULTS]);
    const documents = await getDownloadableDocuments(null);

    expect(documents.map(({ files, kind }) => [kind, files.map(({ locale }) => locale)])).toEqual([
      ['resume', ['ko', 'en']],
      ['portfolio', ['ko']],
    ]);
    expect(await (await readGrantedDefaultDocument('portfolio-ko'))?.text()).toBe(
      'default portfolio',
    );
  });

  it('이력서만 붙인 코드면, 이력서는 그 파일로 받고 포트폴리오는 기본 파일로 받아야 한다', async () => {
    visitAs([{ ...DEFAULTS, resume: await attach('acme resume') }]);
    const [resume, portfolio] = await getDownloadableDocuments('resume-page');

    expect(resume.files).toEqual([
      { fileName: 'ParkChaewon-Resume.pdf', href: '/api/pdf/resume', locale: null },
    ]);
    expect(portfolio.files[0].locale).toBe('ko');
    const response = await readGrantedDocument('resume');
    expect(await response?.text()).toBe('acme resume');
    expect(response?.headers.get('Content-Disposition')).not.toContain('acme');
    expect(response?.headers.get('Cache-Control')).toContain('no-store');
  });

  it('다른 파일을 받기로 한 사람은, 기본 파일 주소를 알아도 받지 못해야 한다', async () => {
    visitAs([{ ...DEFAULTS, resume: await attach('acme resume') }]);

    expect(await readGrantedDefaultDocument('resume-ko')).toBeNull();
    expect(await readGrantedDefaultDocument('portfolio-ko')).not.toBeNull();
  });

  it('붙인 파일이 사라졌으면, 기본 파일로 바꿔 주지 않아야 한다', async () => {
    visitAs([{ ...DEFAULTS, resume: MISSING }]);

    expect((await getDownloadableDocuments(null)).map(({ kind }) => kind)).toEqual(['portfolio']);
    expect(await readGrantedDocument('resume')).toBeNull();
  });

  it('지운 첨부 파일은, 더 이상 받지 못해야 한다', async () => {
    const resume = await attach('acme resume');
    visitAs([{ ...DEFAULTS, resume }]);
    await removePdfAttachments([resume.id]);

    expect(await readGrantedDocument('resume')).toBeNull();
  });

  it('코드를 여러 개 열었으면, 문서를 주는 코드 중 마지막에 연 것을 따라야 한다', async () => {
    visitAs([
      null,
      { ...DEFAULTS, resume: await attach('second') },
      { ...DEFAULTS, resume: await attach('first') },
    ]);

    expect(await (await readGrantedDocument('resume'))?.text()).toBe('second');
  });

  it('관리자는 코드 없이 기본 파일을 받고, 코드를 열면 그 사람에게 보일 파일을 미리 봐야 한다', async () => {
    visitAs([], { isAdmin: true });
    expect(await (await readGrantedDocument('resume'))?.text()).toBe('default resume en');

    visitAs([{ ...DEFAULTS, resume: await attach('acme resume') }], { isAdmin: true });
    expect(await (await readGrantedDocument('resume'))?.text()).toBe('acme resume');
    expect(await readGrantedDefaultDocument('resume-ko')).not.toBeNull();
  });
});
