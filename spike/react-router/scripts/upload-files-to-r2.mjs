/**
 * Supabase Storage 백업 폴더의 파일을 R2 두 버킷에 올립니다.
 *
 * | 백업 폴더 | R2 버킷 | 키 |
 * | --- | --- | --- |
 * | article, project, photo | chaen-public | `{폴더}/{경로}` |
 * | resume/attachments, images, thumbnails, videos | chaen-public | `resume/{경로}` |
 * | resume의 나머지(pdf 등) | chaen-private | `resume/{경로}` |
 * | gallery-private | chaen-private | `gallery/{경로}` |
 *
 * 메인 사진은 올린 시각 순으로 보여 주므로, 백업 폴더의 photo-order.txt(한 줄에 파일 이름 하나)
 * 순서대로 하나씩 올립니다. 목록에 없는 사진은 이름 순으로 뒤에 붙습니다.
 *
 * 사용: node scripts/upload-files-to-r2.mjs <백업 폴더> [--remote]
 * 기본은 이 컴퓨터의 시험 앱(.cloudflare/state)에 올립니다.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const [storageDir] = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const isRemote = process.argv.includes('--remote');
if (!storageDir) {
  console.error('사용: node scripts/upload-files-to-r2.mjs <백업 폴더> [--remote]');
  process.exit(1);
}

const CONTENT_TYPES = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
};
const TARGETS = {
  article: { bucket: 'chaen-public', prefix: 'article' },
  'gallery-private': { bucket: 'chaen-private', prefix: 'gallery' },
  photo: { bucket: 'chaen-public', prefix: 'photo' },
  project: { bucket: 'chaen-public', prefix: 'project' },
  resume: { bucket: 'chaen-private', prefix: 'resume' },
};

/** 폴더 안의 파일 경로를 모두 모읍니다. Supabase가 빈 폴더 표시로 만든 파일은 뺍니다. */
const listFiles = dir =>
  readdirSync(dir).flatMap(name => {
    if (name === '.emptyFolderPlaceholder') return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });

/** 갤러리 작품 파일은 확장자가 없어(full, wall, thumb) 파일 앞부분으로 형식을 정합니다. */
const contentTypeOf = path => {
  const type = CONTENT_TYPES[extname(path).toLowerCase()];
  if (type) return type;
  const head = readFileSync(path).subarray(0, 12);
  if (head[0] === 0xff && head[1] === 0xd8) return 'image/jpeg';
  if (head.toString('hex', 0, 4) === '89504e47') return 'image/png';
  if (head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WEBP')
    return 'image/webp';
  throw new Error(`형식을 정하지 못했습니다: ${path}`);
};

/** 사진을 photo-order.txt 순서로 줄 세웁니다. */
const orderPhotos = files => {
  const orderPath = join(storageDir, 'photo-order.txt');
  const order = existsSync(orderPath)
    ? readFileSync(orderPath, 'utf8').split('\n').filter(Boolean)
    : [];
  const rank = name => {
    const index = order.indexOf(name);
    return index < 0 ? order.length : index;
  };
  return [...files].sort(
    (a, b) =>
      rank(relative(join(storageDir, 'photo'), a)) - rank(relative(join(storageDir, 'photo'), b)) ||
      a.localeCompare(b),
  );
};

// 이력서 본문에 넣는 파일은 공개 버킷, PDF는 비공개 버킷에 둡니다.
// src/shared/lib/storage/r2-files.ts의 RESUME_PUBLIC_DIRECTORIES와 같아야 합니다.
const RESUME_PUBLIC_DIRECTORIES = ['attachments', 'images', 'thumbnails', 'videos'];

/** 이력서 파일은 첫 폴더 이름으로 버킷을 정합니다. */
const bucketOf = (folder, bucket, relativePath) =>
  folder === 'resume' && RESUME_PUBLIC_DIRECTORIES.includes(relativePath.split('/')[0])
    ? 'chaen-public'
    : bucket;

const uploads = Object.entries(TARGETS).flatMap(([folder, { bucket, prefix }]) => {
  const dir = join(storageDir, folder);
  if (!existsSync(dir)) return [];
  const files = listFiles(dir).sort();
  return (folder === 'photo' ? orderPhotos(files) : files).map(path => ({
    bucket: bucketOf(folder, bucket, relative(dir, path)),
    key: `${prefix}/${relative(dir, path)}`,
    path,
  }));
});

for (const { bucket, key, path } of uploads) {
  execFileSync(
    'npx',
    [
      'wrangler',
      'r2',
      'object',
      'put',
      `${bucket}/${key}`,
      '--file',
      path,
      '--content-type',
      contentTypeOf(path),
      ...(isRemote
        ? ['--remote']
        : ['--local', '-c', 'wrangler.d1.jsonc', '--persist-to', '.cloudflare/state']),
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
  console.log(`${bucket}/${key}`);
}

console.log(`${uploads.length}개를 올렸습니다.`);
