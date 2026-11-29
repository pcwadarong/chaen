/* @vitest-environment node */

import { runUploadBatch, type UploadJob } from '@/widgets/admin-gallery/model/run-upload-batch';

const createJobs = (count: number): UploadJob[] =>
  Array.from({ length: count }, (_, index) => ({
    file: new File([], `${index}.png`),
    key: String(index),
    uploaded: null,
  }));

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const createDependencies = () => {
  const statuses: Record<string, string> = {};
  const counts = { maxPreparing: 0, maxUploading: 0, preparing: 0, uploading: 0 };

  return {
    counts,
    dependencies: {
      addArtworks: vi.fn().mockResolvedValue(true),
      onStatus: (key: string, status: string) => {
        statuses[key] = status;
      },
      onUploaded: vi.fn(),
      prepare: vi.fn(async () => {
        counts.maxPreparing = Math.max(counts.maxPreparing, ++counts.preparing);
        await wait(1);
        counts.preparing -= 1;

        return { full: new Blob(), height: 1, wall: new Blob(), width: 1 };
      }),
      requestTargets: vi.fn(async (count: number) =>
        Array.from({ length: count }, (_, index) => ({
          full: { path: '', token: '' },
          id: `id-${index}`,
          wall: { path: '', token: '' },
        })),
      ),
      upload: vi.fn(async (target: { id: string }) => {
        counts.maxUploading = Math.max(counts.maxUploading, ++counts.uploading);
        await wait(target.id === 'id-0' ? 40 : 15);
        counts.uploading -= 1;
      }),
    },
    statuses,
  };
};

describe('runUploadBatch', () => {
  it('여러 장을 올리면, 디코딩은 한 장씩 하고 전송은 세 장까지만 겹쳐야 한다', async () => {
    const { counts, dependencies } = createDependencies();
    await runUploadBatch(createJobs(8), dependencies);

    expect(counts.maxPreparing).toBe(1);
    expect(counts.maxUploading).toBe(3);
  });

  it('먼저 고른 그림이 늦게 올라가도, 고른 순서대로 한 번에 추가해야 한다', async () => {
    const { dependencies } = createDependencies();
    await runUploadBatch(createJobs(4), dependencies);

    expect(dependencies.requestTargets).toHaveBeenCalledTimes(1);
    expect(dependencies.addArtworks).toHaveBeenCalledTimes(1);
    expect(dependencies.addArtworks.mock.calls[0][0].map(({ id }: { id: string }) => id)).toEqual([
      'id-0',
      'id-1',
      'id-2',
      'id-3',
    ]);
  });

  it('변환이나 전송이 한 장 실패하면, 그 장만 실패하고 나머지는 추가해야 한다', async () => {
    const { dependencies, statuses } = createDependencies();
    dependencies.prepare.mockRejectedValueOnce(new Error('decode'));
    dependencies.upload.mockRejectedValueOnce(new Error('network'));
    await runUploadBatch(createJobs(4), dependencies);

    expect(statuses).toEqual({ '0': 'failed', '1': 'failed', '2': 'done', '3': 'done' });
  });

  it('목록 추가가 실패한 뒤 다시 시도하면, 파일은 다시 올리지 않아야 한다', async () => {
    const { dependencies, statuses } = createDependencies();
    await runUploadBatch(
      createJobs(1).map(job => ({ ...job, uploaded: { height: 1, id: 'saved', width: 1 } })),
      dependencies,
    );

    expect(dependencies.upload).not.toHaveBeenCalled();
    expect(dependencies.requestTargets).not.toHaveBeenCalled();
    expect(dependencies.addArtworks).toHaveBeenCalledWith([{ height: 1, id: 'saved', width: 1 }]);
    expect(statuses['0']).toBe('done');
  });

  it('모두 실패하면, 목록에 추가를 요청하지 않아야 한다', async () => {
    const { dependencies } = createDependencies();
    dependencies.upload.mockRejectedValue(new Error('network'));
    await runUploadBatch(createJobs(2), dependencies);

    expect(dependencies.addArtworks).not.toHaveBeenCalled();
  });
});
