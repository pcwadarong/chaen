import * as entrypoint from './workers/app.ts' with { type: 'cf-worker' };

// 시험용입니다. 배포하지 않으므로 공개 주소를 모두 끕니다.
export default {
  worker: {
    compatibilityDate: '2026-10-26',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    // 본문 HTML을 KV에 둡니다. 관리자 쓰기(Supabase)에는 아직 관리 키가 필요합니다.
    env: {
      ARTICLE_BODY: { type: 'kv' },
      // Supabase에서 옮겨 올 DB입니다. 지금은 이 컴퓨터에서만 씁니다.
      // 관리자 세션 서명과 OTP 비밀값 암호화에 씁니다. 바꾸면 모든 세션이 끊기고 등록한 OTP를 읽지 못합니다.
      BETTER_AUTH_SECRET: { type: 'secret' },
      DB: { type: 'd1', id: 'local-chaen', name: 'chaen' },
      // 비공개 파일(이력서, 갤러리 작품)은 공개 주소가 붙지 않도록 버킷을 나눕니다.
      FILES_PRIVATE: { type: 'r2', name: 'chaen-private' },
      FILES_PUBLIC: { type: 'r2', name: 'chaen-public' },
      // 방문자 비밀번호 해시에 섞는 비밀 키입니다. 잃어버리면 모든 비밀번호를 확인할 수 없어 따로 보관합니다.
      PASSWORD_PEPPER: { type: 'secret' },
      SUPABASE_SERVICE_ROLE_KEY: { type: 'secret' },
    },
    name: 'chaen-spike-react-router',
    previewUrls: false,
    workersDev: false,
  },
};
