import * as entrypoint from './workers/app.ts' with { type: 'cf-worker' };

// chaen.work로만 열리게 workers.dev 주소와 미리보기 주소는 끕니다.
export default {
  worker: {
    // 정적 파일은 이름 그대로 응답합니다. 기본값은 `/x.html`을 `/x`로 307 이동시켜
    // 네이버 소유 확인 파일(public/naver….html)이 제 주소에서 200을 내지 못합니다.
    assets: { htmlHandling: 'none' },
    compatibilityDate: '2026-10-26',
    compatibilityFlags: ['nodejs_compat'],
    domains: ['chaen.work'],
    entrypoint,
    env: {
      // 본문 HTML을 KV에 둡니다.
      ARTICLE_BODY: { type: 'kv' },
      // 관리자 세션 서명과 OTP 비밀값 암호화에 씁니다. 바꾸면 모든 세션이 끊기고 등록한 OTP를 읽지 못합니다.
      BETTER_AUTH_SECRET: { type: 'secret' },
      // 로컬 상태 파일 이름이 id에서 나와서, 로컬은 `local-chaen`으로 고정하고 배포할 때만 원격 id를 넘깁니다.
      DB: { type: 'd1', id: process.env.CHAEN_D1_ID?.trim() || 'local-chaen', name: 'chaen' },
      // 비공개 파일(이력서, 갤러리 작품)은 공개 주소가 붙지 않도록 버킷을 나눕니다.
      FILES_PRIVATE: { type: 'r2', name: 'chaen-private' },
      FILES_PUBLIC: { type: 'r2', name: 'chaen-public' },
      // 관리자 대시보드의 검색 유입 그래프가 쓰는 Search Console 서비스 계정입니다. 셋 중 하나라도 비면 그래프만 "설정 안 됨"으로 보입니다.
      GOOGLE_SEARCH_CONSOLE_CLIENT_EMAIL: { type: 'secret' },
      GOOGLE_SEARCH_CONSOLE_PRIVATE_KEY: { type: 'secret' },
      GOOGLE_SEARCH_CONSOLE_SITE_URL: { type: 'secret' },
      // 방문자 비밀번호 해시에 섞는 비밀 키입니다. 잃어버리면 모든 비밀번호를 확인할 수 없어 따로 보관합니다.
      PASSWORD_PEPPER: { type: 'secret' },
    },
    name: 'chaen',
    previewUrls: false,
    workersDev: false,
  },
};
