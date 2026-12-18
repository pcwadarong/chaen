import * as entrypoint from './workers/app.ts' with { type: 'cf-worker' };

// 시험용입니다. 배포하지 않으므로 공개 주소를 모두 끕니다.
export default {
  worker: {
    compatibilityDate: '2026-10-26',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    // 본문 HTML을 KV에 둡니다. PDF 주소 만들기(Supabase Storage)에는 아직 관리 키가 필요합니다.
    env: {
      ARTICLE_BODY: { type: 'kv' },
      // Supabase에서 옮겨 올 DB입니다. 지금은 이 컴퓨터에서만 씁니다.
      DB: { type: 'd1', id: 'local-chaen', name: 'chaen' },
      // 방문자 비밀번호 해시에 섞는 비밀 키입니다. 잃어버리면 모든 비밀번호를 확인할 수 없어 따로 보관합니다.
      PASSWORD_PEPPER: { type: 'secret' },
      SUPABASE_SERVICE_ROLE_KEY: { type: 'secret' },
    },
    name: 'chaen-spike-react-router',
    previewUrls: false,
    workersDev: false,
  },
};
