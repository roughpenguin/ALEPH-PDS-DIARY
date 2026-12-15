# 하루결 · 개인 다이어리 (T07)

- T06 결과물 https://harugyeol-pds-diary.awareostrich65.chatgpt.site/
- T06 제출 커밋 https://github.com/roughpenguin/ALEPH-PDS-DIARY/commit/d5229462621f4b616f367f274c01dbf288c379be
- T07 전용 DB 사용. T06의 익명 다이어리와 분리하며 T06 원본을 자동 복제하지 않습니다.

## 사용법

1. 회원가입 후 로그인합니다. 이메일·실명 대신 별칭을 쓰고 다른 곳에서 사용하지 않는 비밀번호를 정하세요. 비밀번호 찾기는 지원하지 않습니다.
2. T06 내보내기로 받은 JSON을 빈 계정에서 ‘T06 기록 가져오기’로 한 번 불러옵니다. 계획, 수정 이력, 할 일, 완료, 실행, 회고의 연결을 확인합니다. 예전 공개본은 계속 공개 상태이므로 개인 내용은 새 앱에서만 기록하세요.
3. 작업 전에 3개를 확정하고 아래 할 일의 완료를 표시합니다. 하루를 마칠 때만 마감하세요. 마감 뒤 수정할 수 없습니다. 마감하지 않고 서울 자정이 지나면 그날은 결측 처리합니다. 2일차를 마친 뒤 3일차를 시작하기 전에 규칙을 한 번 바꿉니다.
4. 매일 ‘ALEPH 기록용 원본 행’을 참고해 별도 과정 기록을 남기세요. 앱이 ALEPH에 자동 제출하지 않습니다. 전체 내보내기에는 개인 기록이 포함되므로 공개 저장소에 올리지 마세요.

## 구현

기존 화면과 집계 로직을 재사용합니다. 로그인 전 GET /api/diary 는 401을 반환합니다. app/Access.tsx는 가입·로그인·설정·관찰, app/page.tsx는 개인 다이어리와 내보내기를 담당합니다. app/api/diary/security.ts는 bcryptjs 3.0.3, 임의 세션, 만료, 변경 및 폐기를 담당합니다. route.ts는 요청마다 세션의 계정으로 범위를 제한합니다. commands.ts는 계정별 문서 안에서만 ID를 찾아 검증합니다. 읽기 전용 내보내기와 변경 요청을 분리합니다. 계정 문서 변경은 버전과 세션 유효성을 재검사합니다.

T06 테이블은 이력 보존용입니다. 추가 마이그레이션은 accounts, sessions, limits를 생성합니다. T07의 현재 계정 자료는 accounts.diary에 저장됩니다. 비밀번호 검증값과 세션은 내보내기에 포함되지 않습니다. 계획 규칙 변경은 이전 두 행 ID와 서버 시각 및 이유를 포함합니다.

## 개발 및 검증

Node.js 24 이상과 npm이 필요합니다. GitHub 웹 업로드본은 일부 텍스트가 CRLF이며 .sh 실행 속성이 없습니다. 관리형 Linux용 셸 도구는 LF 복원과 실행 권한이 필요합니다. 일반 환경에서는 아래 Node 경로를 사용합니다.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_wooden_leper_queen.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_equal_hex.sql
npm run dev
```

빈 로컬 DB에서만 마이그레이션을 한 번 적용하세요. 별도 터미널에서 node tests/diary.mjs 를 실행하면 로컬 서버의 두 임시 계정만 사용해 권한을 검사합니다. node tests/observation.mjs 는 실제 기록과 분리된 메모리 단위 테스트입니다. T06 내보내기 파일 경로를 인수로 주면 이관 결과를 비교합니다.

## 한계

기기 분실 시 열린 세션은 로그아웃, 비밀번호 변경 또는 12시간 만료까지 노출될 수 있습니다. 요청 제한은 네트워크 단위라 공유 환경에서 정상 사용자가 일시적으로 제한될 수 있습니다. 자료는 계정당 약 900KB까지입니다. 삭제는 해당 DB의 활성 계정과 다이어리·세션에 적용됩니다. 이전 공개본이나 직접 내려받은 사본은 영향을 받지 않습니다.
