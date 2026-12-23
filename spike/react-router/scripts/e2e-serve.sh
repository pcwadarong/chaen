#!/bin/sh
# 브라우저 테스트(Playwright)가 띄우는 서버입니다.
# 로컬 D1에 테이블을 만들고, 로컬용 값(env.sh)으로 빌드해 4310 포트에서 엽니다.
# CI에서는 빈 로컬 D1에 테이블부터 만듭니다. 테스트는 데이터 없이도 보이는 화면만 확인합니다.
# 로컬에서는 이미 쓰던 DB를 그대로 씁니다. 예전에 손으로 만든 테이블이 있으면 마이그레이션이 겹쳐 실패합니다.
set -eu
cd "$(dirname "$0")/.."
. ./env.sh
# 브라우저 테스트용 연습 화면(/:locale/test/:fixture)을 빌드에 넣습니다. 배포 빌드에는 없습니다.
export CHAEN_E2E_FIXTURES=1
if [ -n "${CI:-}" ]; then
  npx wrangler d1 migrations apply chaen -c wrangler.d1.jsonc --local --persist-to .cloudflare/state
fi
pnpm build
exec pnpm preview
