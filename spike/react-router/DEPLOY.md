# 배포 전 체크리스트

Cloudflare에 처음 배포하기 전에 위에서부터 차례로 확인합니다. 항목이 늘면 여기에 더합니다.

## 1. `PASSWORD_PEPPER` 비밀 키 (#161)

방문자 비밀번호(방명록, 댓글)를 해시하기 전에 섞는 서버 전용 키입니다.

```
방문자 비밀번호 "1234"
        │
        ▼
HMAC(PASSWORD_PEPPER, "1234")   ← 키를 모르면 이 단계를 재현할 수 없음
        │
        ▼
scrypt(..., salt, N=2^12)
        │
        ▼
D1에 저장: v2:p1:{salt}:{결과}
```

DB만 새면 공격자는 비밀번호를 대입해 볼 수 없습니다. 키가 없어서 첫 단계부터 막힙니다.

### 왜 두 곳에 두나

Worker 비밀값은 **저장한 뒤 다시 볼 수 없습니다.** 대시보드와 CLI 모두 덮어쓰기만 됩니다.

```
              ┌────────────────────────────┐
  만든 키 ──▶ │ ① Worker 비밀값             │  Worker만 읽음. 사람은 다시 못 봄
              └────────────────────────────┘
              ┌────────────────────────────┐
         └──▶ │ ② 비밀번호 관리자            │  사람이 꺼내 볼 수 있는 유일한 사본
              └────────────────────────────┘
```

> **키를 잃으면 `v2`로 저장된 비밀번호를 하나도 확인할 수 없습니다.** 에러 없이 "비밀번호가 틀렸다"로만 보여서, 수정·삭제·비밀글 열기가 원인을 모른 채 모두 막힙니다.

### 순서

- [ ] **① 키 만들기**

  ```bash
  openssl rand -base64 32
  ```

- [ ] **② 비밀번호 관리자에 먼저 저장.** Worker에 넣기 전에 해야 사람 손에 사본이 없는 순간이 생기지 않습니다.

  | 항목 | 값                                                                                    |
  | ---- | ------------------------------------------------------------------------------------- |
  | 이름 | `chaen PASSWORD_PEPPER (p1)`                                                          |
  | 값   | ①의 출력                                                                              |
  | 메모 | 방명록·댓글 비밀번호 해시 키. 잃으면 모든 비밀번호 확인 불가. 바꾸려면 코드 수정 필요 |

- [ ] **③ Worker 비밀값에 넣기.** 둘 중 하나.
  - 대시보드: Workers & Pages → Worker → Settings → Variables and Secrets → Add → Type **Secret**, Name `PASSWORD_PEPPER`
  - CLI: `npx wrangler secret put PASSWORD_PEPPER --name <Worker 이름>`. 값은 입력창으로 받아서 셸 기록에 남지 않습니다. `cloudflare.config.ts`를 wrangler가 못 읽을 수 있어 `--name`을 직접 줍니다.

- [ ] **④ `PASSWORD_PEPPER_ID`는 비워 둡니다.** 비어 있으면 `p1`을 씁니다. 키를 바꿀 때만 씁니다.

- [ ] **⑤ 배포 후 확인.** 방명록에 테스트 비밀글을 쓰고 그 비밀번호로 열어 봅니다. 열리면 키가 들어간 것입니다.

> 키 없이 배포하면 비밀번호를 쓰는 기능이 모두 에러로 멈춥니다. 옛 해시 확인도 새 방식으로 바꾸는 단계에서 키를 읽다가 멈춥니다. 조용히 약한 해시로 저장되지 않도록 일부러 그렇게 했습니다.

### 하지 말 것

| 하지 말 것                                    | 이유                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| 레포, `.env`, `env.sh`에 넣기                 | 레포가 공개입니다. `env.sh`의 값은 로컬용 가짜 값이고 진짜 키와 달라야 합니다 |
| 채팅, PR, 이슈에 붙여넣기                     | 기록이 남습니다                                                               |
| DB 백업(`~/chaen-backup` 등)과 같은 곳에 두기 | DB와 키가 함께 새면 키를 쓰는 의미가 없습니다                                 |
| 쓰고 있는 키를 그냥 덮어쓰기                  | 아래 "키를 바꿀 때"                                                           |

### 키를 바꿀 때

새었다고 의심될 때만 바꿉니다. 그냥 덮어쓰면 기존 `v2:p1` 해시가 전부 확인 불가가 됩니다. 지금 코드는 키 이름이 다른 해시를 통과시키지 않습니다.

1. 새 키를 만들어 비밀번호 관리자에 `p2`로 저장
2. 코드 수정: 옛 키도 읽도록 `PASSWORD_PEPPER_OLD`를 추가(아직 없음)
3. Worker에 `PASSWORD_PEPPER`=새 키, `PASSWORD_PEPPER_ID`=`p2`, `PASSWORD_PEPPER_OLD`=옛 키
4. 방문자가 비밀번호를 확인할 때마다 `p1` 해시가 `p2`로 바뀜
5. 충분히 지나면 `PASSWORD_PEPPER_OLD` 제거

## 2. 실제 서버에서 CPU 시간 재기 (#161)

- [ ] 댓글·방명록 쓰기 요청의 CPU 시간이 무료 한도(10ms) 안인지. 로컬 측정은 해시 4~6ms였고 실제 서버와 다를 수 있습니다
- [ ] Supabase 시절 해시(약 20ms)를 확인하는 요청이 무료 플랜에서 통과하는지. 실패하면 유료 플랜($5)을 검토합니다

## 3. 파일을 R2로 옮기기 (3단계)

공개 파일(article, project, photo)은 `chaen-public`, 비공개 파일(이력서, 갤러리 작품)은 `chaen-private`에 둡니다. 비공개 버킷에는 공개 주소를 붙이지 않습니다.

- [ ] R2 버킷 두 개 만들기: `npx wrangler r2 bucket create chaen-public`, `npx wrangler r2 bucket create chaen-private`
- [ ] `chaen-public`에만 사용자 지정 도메인 `files.chaen.work` 연결 (대시보드 R2 → 버킷 → Settings → Custom Domains). `chaen-private`의 공개 주소(r2.dev 포함)는 꺼진 채로 둡니다
- [ ] 백업 폴더를 그대로 올리기: `node scripts/upload-files-to-r2.mjs <백업 폴더> --remote`
  - 메인 사진은 올린 시각 순으로 보여서, 백업 폴더의 `photo-order.txt` 순서대로 하나씩 올립니다. 이 파일이 없으면 이름 순이 됩니다
- [ ] DB를 만들 때 주소 바꾸기: `node scripts/supabase-to-d1.mjs <schema.sql> <data.sql> <출력.sql> --files-base=https://files.chaen.work --files-dir=<백업 폴더>`. 백업에 없는 파일을 가리키면 멈춥니다
- [ ] `NEXT_PUBLIC_FILES_BASE_URL`은 비워 두거나 `https://files.chaen.work`로 둡니다. 시험용 `http://127.0.0.1:4310/files`가 들어가면 모든 이미지가 깨집니다
- [ ] 배포 후 확인: 홈 사진 순서가 지금 사이트와 같은지, 이력서 PDF가 내려받아지는지, `https://files.chaen.work/resume/...`이 404인지

## 4. 관리자 로그인 (4a)

관리자는 비밀번호와 OTP 앱 코드를 모두 맞혀야 들어갑니다. OTP 앱을 등록하기 전 계정은 관리자 화면을 열 수 없습니다.

### `BETTER_AUTH_SECRET`

세션 서명과, DB에 저장하는 OTP 비밀값의 암호화에 씁니다. `PASSWORD_PEPPER`와 같은 방식으로 두 곳에 둡니다.

| 잃거나 바꾸면    | 결과                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 모든 로그인 세션 | 끊깁니다. 다시 로그인하면 됩니다                                                                                                           |
| 등록한 OTP 앱    | 읽지 못해 로그인할 수 없습니다. DB에서 `auth_two_factors` 행을 지우고 `auth_users.two_factor_enabled`를 0으로 바꾼 뒤 다시 등록해야 합니다 |

- [ ] `openssl rand -base64 32`로 만든 값을 **비밀번호 관리자에 먼저** `chaen BETTER_AUTH_SECRET`으로 저장
- [ ] Worker 비밀값에 넣기: `npx wrangler secret put BETTER_AUTH_SECRET --name <Worker 이름>`

### 계정 만들기

- [ ] 원격 D1에 표 만들기: `npx wrangler d1 migrations apply chaen --remote -c wrangler.d1.jsonc`
- [ ] `node scripts/create-admin.mjs --email=<이메일> --remote`. 비밀번호(12자 이상)와 `PASSWORD_PEPPER`를 터미널에서 직접 입력합니다. 비밀번호는 비밀번호 관리자에 저장해 둡니다
- [ ] `https://chaen.work/admin/login`에서 로그인하면 OTP 앱 등록 화면이 나옵니다. 비밀값을 OTP 앱에 넣고, **예비 코드 10개를 비밀번호 관리자에 저장**한 뒤 첫 코드를 입력합니다
- [ ] 로그아웃 후 다시 로그인해 OTP 코드를 묻는지 확인

> 로그인을 받는 주소는 `chaen.work`와 시험용 `127.0.0.1:4310`뿐입니다(`src/shared/lib/auth/auth.ts`의 `ALLOWED_HOSTS`). `www.chaen.work` 같은 다른 주소로 열면 로그인이 거절되니, 그런 주소는 `chaen.work`로 넘기거나 목록에 더합니다.

## 5. 공개 화면 캐시 (글을 고치면 바로 보이는지)

공개 화면 HTML은 한 시간 캐시하고, 관리자가 글·프로젝트를 고치면 D1의 `public_cache_version` 번호가 올라 모든 데이터센터의 캐시가 한 번에 바뀝니다. 이 표가 없으면 캐시를 아예 쓰지 않습니다(느려지지만 옛 화면은 나오지 않습니다).

- [ ] 4번의 `migrations apply`가 `0003_public_cache_version.sql`까지 적용했는지 확인: `npx wrangler d1 execute chaen --remote -c wrangler.d1.jsonc --command "SELECT version FROM public_cache_version"`
- [ ] 로그아웃한 창에서 글 목록을 두 번 열어 응답 헤더 `X-Spike-Cache`가 `HIT`인지 확인
- [ ] 관리자로 글 공개 여부를 바꾼 뒤, 로그아웃한 창에서 같은 목록이 `MISS`로 바로 바뀐 내용을 보여 주는지 확인
- [ ] 한국 밖 지역에서 캐시가 맞을 때 응답 시간을 재기(번호를 읽으러 D1까지 다녀오는 시간이 더해집니다)

## 6. 갤러리 (4c-2)

공개 사진은 Cloudflare 이미지 변환(`/cdn-cgi/image/...`)으로 줄여 보냅니다. Next의 `/_next/image`를 대신합니다. 무료로 한 달 5,000개의 서로 다른 변환을 쓰고, 넘으면 요금이 붙지 않고 변환이 실패합니다. 실패하면 `onerror=redirect`로 원본을 받습니다.

- [ ] 대시보드 **Images > Transformations**에서 `chaen.work` 영역의 Transformations를 켜기. 끄면 사진관이 원본(긴 변 2400px)을 받습니다
- [ ] 사진은 `files.chaen.work`에 있어 같은 영역이라 Sources 허용 목록은 필요 없는지, 사진관에서 사진 하나의 주소가 `200`과 작은 용량으로 오는지 확인
- [ ] 초대 링크(`/ko/gallery/invite/{코드}`)로 들어가 입장권 쿠키가 생기고 그 관의 작품 이미지가 보이는지 확인. 쿠키는 `Secure`라 https에서만 심깁니다
- [ ] 관리자 갤러리에서 사진 한 장을 "코드로만 보기"로 옮긴 뒤, `files.chaen.work`의 원래 주소가 404인지 확인
