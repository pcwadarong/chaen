#!/bin/sh
# PR 미리보기를 올립니다. Workers Builds가 main이 아닌 브랜치에 push할 때마다 실행합니다.
# 저장소는 cloudflare.config.ts의 미리보기 전용 DB와 버킷을 씁니다. 운영 데이터는 읽지도 쓰지도 않습니다.
set -eu

cd "$(dirname "$0")/.."
# 화면 스타일은 설치할 때만 새로 만들어집니다. 이유는 deploy.sh와 같습니다.
pnpm --dir ../.. run panda:codegen
# 새 마이그레이션이 있는 PR도 열리게 미리보기 DB의 표를 맞춥니다. 모든 미리보기가 이 DB 하나를 씁니다.
PREVIEW_D1_ID=$(sed -n "s/.*databaseId: '\(.*\)'.*/\1/p" cloudflare.config.ts)
CHAEN_D1_ID=$PREVIEW_D1_ID node scripts/wrangler-d1.mjs migrations apply chaen
# 입장 코드와 데이터 없이 볼 수 있게 연습 화면(/:locale/test/:fixture)을 넣습니다. 운영 배포에는 없습니다.
exec env \
  -u PASSWORD_PEPPER \
  -u BETTER_AUTH_SECRET \
  CHAEN_E2E_FIXTURES=1 \
  NEXT_PUBLIC_SITE_URL=https://chaen.work \
  NEXT_PUBLIC_FILES_BASE_URL=https://files.chaen.work \
  npx cf previews deploy "$@"
