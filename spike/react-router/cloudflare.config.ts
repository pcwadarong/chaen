import * as entrypoint from './workers/app.ts' with { type: 'cf-worker' };

// 시험용입니다. 배포하지 않으므로 공개 주소를 모두 끕니다.
export default {
  worker: {
    compatibilityDate: '2026-10-26',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    // 발행된 글의 본문 HTML을 둡니다.
    env: { ARTICLE_BODY: { type: 'kv' } },
    name: 'chaen-spike-react-router',
    previewUrls: false,
    workersDev: false,
  },
};
