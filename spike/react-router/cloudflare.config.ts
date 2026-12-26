import { defineConfig } from 'cf/config';

import * as entrypoint from './workers/app.ts' with { type: 'cf-worker' };

/**
 * PR 미리보기가 쓰는 저장소입니다. 모든 미리보기가 함께 쓰고, 운영 데이터와는 이어지지 않습니다.
 * id는 비밀값이 아닙니다. 계정에 로그인해야 쓸 수 있습니다.
 */
const PREVIEW = {
  bodyId: '00b985cf2e2046558b9869daedc0d01f',
  databaseId: 'e7421635-aa24-45cc-89a2-a622e0a0bd7b',
};

export default defineConfig(({ isPreview }) => ({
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
      ARTICLE_BODY: isPreview ? { type: 'kv', id: PREVIEW.bodyId } : { type: 'kv' },
      // 관리자 세션 서명과 OTP 비밀값 암호화에 씁니다. 바꾸면 모든 세션이 끊기고 등록한 OTP를 읽지 못합니다.
      BETTER_AUTH_SECRET: { type: 'secret' },
      // 로컬 상태 파일 이름이 id에서 나와서, 로컬은 `local-chaen`으로 고정하고 배포할 때만 원격 id를 넘깁니다.
      DB: isPreview
        ? { type: 'd1', id: PREVIEW.databaseId, name: 'chaen-preview' }
        : { type: 'd1', id: process.env.CHAEN_D1_ID?.trim() || 'local-chaen', name: 'chaen' },
      // 비공개 파일(이력서, 갤러리 작품)은 공개 주소가 붙지 않도록 버킷을 나눕니다.
      FILES_PRIVATE: { type: 'r2', name: isPreview ? 'chaen-preview-private' : 'chaen-private' },
      FILES_PUBLIC: { type: 'r2', name: isPreview ? 'chaen-preview-public' : 'chaen-public' },
      // 관리자 대시보드의 검색 유입 그래프가 쓰는 Search Console 서비스 계정입니다. 셋 중 하나라도 비면 그래프만 "설정 안 됨"으로 보입니다.
      // 미리보기에는 넣지 않습니다.
      GOOGLE_SEARCH_CONSOLE_CLIENT_EMAIL: isPreview ? undefined : { type: 'secret' },
      GOOGLE_SEARCH_CONSOLE_PRIVATE_KEY: isPreview ? undefined : { type: 'secret' },
      GOOGLE_SEARCH_CONSOLE_SITE_URL: isPreview ? undefined : { type: 'secret' },
      // 방문자 비밀번호 해시에 섞는 비밀 키입니다. 잃어버리면 모든 비밀번호를 확인할 수 없어 따로 보관합니다.
      PASSWORD_PEPPER: { type: 'secret' },
    },
    name: 'chaen',
    // PR 미리보기를 workers.dev 주소로 엽니다. 이 값을 켜면 운영에 올린 버전마다 붙는 주소도 함께 열립니다.
    // 관리자 로그인은 어느 쪽에서도 되지 않습니다(`src/shared/lib/auth/auth.ts`의 `ALLOWED_HOSTS`).
    previewUrls: true,
    workersDev: false,
  },
}));
