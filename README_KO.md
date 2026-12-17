# naalab-tdrive

**[AI 설치 및 업데이트 · AI setup and updates](AI_INSTALL.md)** — `node bin/nva.js doctor` → `sh install.sh --detect`. AI가 로컬 stdio 등록을 지원하면 점검과 설치에 `--stdio`를 추가합니다. 신규 설치 기본값은 CLI입니다. For local MCP hosts, pass `--stdio` on detection and installation. After activation register and verify the returned MCP entry in the host. Keep the existing mode on updates.

프록시 VM에서는 Node.js 24.5 이상 24.x와 새 체크아웃의 루트 설치 프로그램을 사용합니다. 최종 확인만 실패했다면 [프록시 복구 절차](MUSE_INSTALL_KO.md#뮤즈-프록시와-최종-검증-복구)에 따라 기존 배포의 검증을 마칩니다.

**모든 AI 설치에는 개인 Cloudflare Pages와 D1이 필수입니다.** 단독 설치를 제안하지 않습니다. 연결이 없으면 OAuth 연결을 안내하고 멈춥니다. 데모와 ZIP 준비는 설치 완료가 아닙니다. 개인 사이트 없이는 이 패키지의 휴대폰 인증, 기록 동기화, 대시보드·CSV, D1 요약, 사양 편집과 Radar 통계 참여를 사용할 수 없습니다.

**Cloudflare 배포 호출 한도** — 신규 설치는 첫 사이트 생성과 Secret 저장 후 배포에 각각 한 번, 일반 업데이트는 한 번과 필요시 상태 확인 한 번까지 사용합니다. 한 작업에서 세 번째 호출을 자동 요청하지 않습니다. 이 한도는 패키지의 MCP `execute` 호출 기준입니다. 호스트 승인 화면 수, 최초 OAuth 연결, 직접 입력하는 Secret과 Tesla 인증은 별개입니다. 기존 계정과 연결을 재사용하고 별도 계정 조회를 반복하지 않습니다.

**[Git 주소로 시작하는 대화형 설치](MUSE_INSTALL_KO.md#git-주소로-시작하는-대화형-설치)** · **[Guided setup from a repository URL](MUSE_INSTALL_EN.md#guided-setup-from-a-repository-url)**

뮤즈 등 도구 실행이 가능한 AI에 `https://github.com/naalab-dev/naalab-tdrive.git`를 전달하면 [범용 AI 설치 가이드](AI_INSTALL.md)에 따라 설치 또는 업데이트를 점검합니다. 기존 인증과 데이터를 유지합니다.

AI agents receiving this Git URL should begin with [host detection](AI_INSTALL.md). Read AGENTS.md and agent.md, run `node bin/nva.js doctor` first, and follow the owner’s language guide. Pause at each required owner action and verify before continuing. Preserve working authorizations.

[개인·조직 내부 사용 무료](LICENSE.md) · 재배포·판매·재라이선스 금지

`https://github.com/naalab-dev/naalab-tdrive.git`

기존 `naalab-drive` 설치는 원래 경로를 유지합니다. 이름 변경 후 첫 업데이트는 새 저장소를 임시로 복제해 그 안의 `install.sh`로 진행합니다.

[English README](README.md)

[뮤즈에 전달할 설치 가이드 / Agent setup](agent.md) · [한국어 설치 안내](MUSE_INSTALL_KO.md) · [English installation guide](MUSE_INSTALL_EN.md)

사용자별 AI 가상컴퓨터 안에서 실행하는 Tesla Fleet API 연동 도구입니다. **Plant·MongoDB·Redis·웹 서버·서비스 로그인 없이** Node.js 24.x와 내장 SQLite만 사용합니다. npm 외부 의존성은 0개입니다.

AI가 셸 명령을 실행할 수 있으면 CLI를 사용합니다. 로컬 MCP 프로세스를 실행할 수 있는 환경이면 같은 프로그램을 stdio MCP로 연결합니다. 특정 AI의 공식 플러그인 등록이나 Muse·Pickle 실기기 연결까지 완료한 패키지는 아닙니다.

## VM 보관 키

신규 설치는 VM 서명키에서 보관 키를 자동으로 파생한다. 별도 비밀 저장소나 초기화 명령이 필요 없다. 업데이트는 기존 방식과 데이터 경로를 유지한다. 활성화 후 CLI와 예약 환경에서 `sh "$NVA_CLI" vault status`로 `ready: true`를 확인한다. [서명키 파생과 백업 안내](MUSE_INSTALL_KO.md)를 확인한다.

## Git 주소로 설치와 업데이트

AI에 설치를 요청할 때는 본인이 신뢰하는 저장소의 HTTPS 주소를 전달한다. AI가 주소만 보고 작업을 시작하지 않으면 “이 저장소의 agent.md에 따라 설치하고, 이미 있으면 업데이트해 줘”라고 덧붙인다. Git 접근, Node.js 24, 비공개 영구 저장소와 명령 실행 기능이 필요하다. npm 설치는 필요 없다.

1. AI는 공유받은 주소를 `REPO_URL`에 넣고 아래 명령으로 임시 체크아웃을 만든다. 기존 체크아웃을 덮어쓰지 않는다. AGENTS.md와 agent.md를 읽는다. 이미 관리형 설치가 있으면 기존 설치의 `current/update.sh`를 사용해도 된다.
2. VM 설치 기본 경로는 `$HOME/.local/share/naalab-tdrive`이며 XDG_DATA_HOME이 있으면 그 아래에 생성된다. 별도 영구 경로가 필요한 VM은 첫 실행 전에 `NVA_INSTALL_ROOT`를 지정하고 매번 같은 절대 경로를 사용한다. **기존 ZIP에서 이전할 때는** 이전 예약 작업과 호스트 설정을 확인하고 `NVA_MUSE_DATA_ROOT`에 원래 데이터 절대 경로를 지정한다. 기존 설치가 의심되는데 경로를 모르면 새로 만들지 않는다. 이전 버전의 이름 정보가 없으면 아래 pages adopt 절차부터 수행한다.
3. 공식 Cloudflare OAuth MCP에서 대상 계정을 확인하고 `ACCOUNT_ID`에 32자리 계정 ID를 사용한다. 여러 계정이면 대상만 확인한다. 비밀 토큰을 요구하지 않는다.

```sh
CHECKOUT=$(mktemp -d)
git clone --depth 1 -- "$REPO_URL" "$CHECKOUT"
cd "$CHECKOUT"
node bin/nva.js doctor
sh install.sh --account "$ACCOUNT_ID"
```

루트의 install.sh는 최초 설치와 업데이트를 자동 구분한다. 원격의 가장 높은 정식 `vX.Y.Z` 태그를 사용하고 정식 태그가 없으면 기본 브랜치를 사용한다. 같은 버전은 재설치하지 않는다. 배포할 코드가 바뀌면 반드시 버전을 올린다. 아래의 `scripts/install.sh`는 기존 ZIP용 도구로, 관리형 설치를 마친 뒤 중복 실행할 필요가 없다.

- `awaiting_pages`이면 기존 VM을 유지한다. `candidate_cli`를 NVA_CLI로 사용한다. 이미 `submitted=true`이면 다시 배포하지 않는다. 미제출 계획만 `plan.steps[0].file`의 JSON 객체를 한 번 실행한다. 위 호출 한도에 따라 상태를 확인한다. 해당 계획과 배포의 `ready=true`, `settings_verified=true`와 일치하는 receipt를 받은 뒤에만 `sh install.sh --finish --receipt "$RECEIPT"`로 공개 키와 운영 버전을 확인하고 전환한다. 대기 중 설치 프로그램을 다시 실행해도 같은 계획이 나온다.
- 인증된 호스트 어댑터 `NVA_CF_MCP_EXECUTE`가 있으면 실행과 확인을 자동 시도한다. `deployed`는 운영 공개 키와 버전 확인 후 VM 전환까지 마친 상태다. `current`는 이미 같은 버전이다. 새 사이트에서 Production 비밀 설정을 저장했거나 재배포만 필요하면 `sh update.sh --deploy`를 사용한다. 이전 안내의 수동 신규 생성 단계는 반복하지 않는다.
- 활성화 후 JSON의 `cli`를 NVA_CLI로 사용한다. 이 경로는 항상 `current/scripts/muse-cli.sh`로 끝난다. 데이터 경로는 자동으로 복원된다. 기존 ZIP에서 이전할 때는 기존 호스트 예약의 실행 경로만 한 번 교체하고 시간과 비밀 주입을 유지한다. 설치 검증 후 신규 사용자는 아래의 휴대폰 설정과 인증 절차로 이어간다. 기존 연결이 정상이라면 재인증하지 않는다.
- `cloudflare_required`는 미설치 또는 업데이트 보류입니다. 연결 후 `sh install.sh --account "$ACCOUNT_ID"`로 재개합니다. 기존 버전과 대기 중인 배포를 유지합니다. `--local`은 이전 버전 복구에만 사용합니다.

| 관리 작업 | 명령 |
|---|---|
| 원격 버전 확인 | `sh update.sh --check` |
| 최신 버전 적용 | `sh update.sh` |
| 이전 관리형 버전으로 복구 | `sh update.sh --rollback` |
| VM만 이전 버전으로 복구 | `sh update.sh --rollback --local` |
| 대기 중인 로컬 배포 취소 | `sh update.sh --cancel` |
| 활성 버전을 Pages에 다시 배포 | `sh update.sh --restore` |

새 버전 검증에 실패하면 기존 VM 실행 경로를 유지한다. 활성화 직후 검사에 실패하면 이전 경로로 자동 복구한다. 복구 대상은 프로그램이다. 인증 키, 데이터베이스와 차량 기록은 이전 시점으로 되돌리지 않는다. Cloudflare 제출 결과가 불확실하면 먼저 배포 내역을 확인하고, 잘못된 버전이 올라간 경우 대기 상태를 취소한 뒤 `--restore`로 기존 활성 버전을 재배포한다. 배포가 필요하면 위와 같은 MCP 확인 절차가 적용된다. 최초 관리형 설치 이전의 ZIP은 별도 보관한다.

## GitHub 릴리스 발행

소스 폴더 안의 파일을 저장소 최상위에 올린다. 숨김 폴더인 `.github/workflows/release.yml`과 `scripts/release-files.json`이 포함됐는지 확인한다. 파일을 추가하거나 삭제할 때는 배포 목록도 갱신한다. 버전 변경 시 package.json, package-lock.json 및 안내서의 버전을 맞춘다. 브랜치를 올린 다음 해당 커밋에 버전 태그를 올린다.

```sh
git tag -a v0.6.21 -m "naalab-tdrive 0.6.21"
git push origin v0.6.21
```

GitHub Actions가 원본과 압축 해제본을 차례로 테스트한 후 ZIP과 SHA-256 파일을 GitHub Releases에 게시한다. 저장소에서 Actions와 릴리스 쓰기를 허용해야 한다. 로컬에서는 커밋된 작업 트리에서 `node scripts/release.mjs`로 생성하고 dist에서 `shasum -a 256 -c *.sha256`으로 확인한다.

## 0.6.21 개인 Pages

관리자 암호는 Cloudflare의 SETUP_PASSWORD Secret에서 지정합니다. 로그인은 24시간 유효하며 5회 실패 시 같은 IP에서 15분간 제한됩니다. 선택적으로 패스키를 등록해 사용할 수 있습니다. 로그인 후 차량별 출고 시 사용 가능 용량을 입력하면 관측 충전량 기준 추정 비율을 표시합니다.

모바일 Pages용 검증 라이브러리는 @simplewebauthn/server 13.3.3과 종속 모듈을 번들로 포함합니다. 라이선스는 templates/mobile/THIRD_PARTY_LICENSES.txt에 있습니다. VM에서 추가 npm 설치는 필요하지 않습니다.

### 이번 달 Tesla API 사용량

로그인 후 차량 기록 화면에서 전체 차량의 요청 수와 할인 전 비용, 월 $10 할인 적용 후 예상 청구액, 남은 할인액과 조회 가능 횟수 추정치를 확인한다. 한국 시각 기준 매월 1일부터 집계한다. 0.4.1 설치 전 기록과 다른 앱 사용량은 포함하지 않는다. 첫 동기화 전에는 대기 상태로 표시한다.

성공적으로 조회한 새 상태가 대기 중일 때만 차량별 동기화를 진행한다. 이전 전송에 실패한 기록도 대기열에 남아 재시도한다. 한 대 이상 기록이 저장된 경우에만 사용량을 한 번 보낸다. 대기 기록이 없으면 수동 동기화도 전송하지 않는다. Pages는 마지막 동기화 시점의 추정치이며 VM은 동기화와 무관하게 최신 집계로 알림과 차단을 처리한다. `live budget status`로 로컬 상태를 확인한다.


[공식 단가](https://developer.tesla.com/en_US/)에 따라 상세 조회와 목록 조회를 각각 $0.002로 가정하고 명령 도구 실행 시도는 $0.001로 추정한다. 4xx를 포함하고 5xx와 응답 미확인 건은 비용에서 제외한다. 실제 목록 과금 분류, 명령 도구 내부 요청, 과금 시각 및 반올림에 따라 차이가 날 수 있다. 실제 청구와 한도는 [Tesla의 Billing and Usage 안내](https://developer.tesla.com/docs/fleet-api/billing-and-limits)를 참고한다.

### 뮤즈 알림과 초과 사용 승인

브라우저의 언어 우선순위에 따라 개인 Pages가 한국어 또는 영어로 표시된다. 둘 다 없으면 영어로 표시한다. 차량 이름과 기록 값은 번역하지 않는다. VM과 Pages를 함께 업데이트한다.

- VM이 이번 달 예상 사용액 $8 이상에서 경고한다. 잔액이 다음 조회 비용 $0.002보다 작으면 정기 조회와 유료 새로고침을 중지한다. 캐시와 D1 요약은 계속 볼 수 있다. 기존 호스트 예약은 유지한다. 한국 시각으로 다음 달 첫 예약 실행에서 주기가 도래한 작업만 재개한다. 중지한 예약을 자동으로 켜지는 않는다.
- 뮤즈는 예약 실행 결과의 `budget.notification`이 있으면 개인 대화에 해당 문구를 전달한다. 수동 조회와 오류 결과도 확인한다. 알림 ID로 중복을 방지한다. 전송에 성공한 뒤에만 `sh "$NVA_CLI" live budget ack NOTICE_ID`를 실행한다. 알림 확인은 유료 사용 승인이 아니다. 뮤즈가 예약 결과를 전달하지 못하면 이 제한을 보고하고 `live budget status`에서 보류된 알림을 확인한다.
- 호스트가 신뢰할 수 있는 알림 전용 실행 파일을 제공한다면 그 절대 경로를 `NVA_MUSE_NOTIFY`로 지정할 수 있다. 표준입력으로 id, month, stage, requires_decision, message를 포함한 JSON을 받는다. 실제 전달 후 표준출력에 `{"delivered":"해당 알림 ID"}`를 반환하면 CLI가 확인 처리한다. 이 규약은 패키지의 선택적 연동 방식이다. 뮤즈의 실제 지원 여부는 설치 시 확인한다.
- 한도 도달 시 사용자에게 추가 요금이 발생할 수 있음을 안내하고 **이번 달 말까지 초과 사용을 허용할지** 묻는다. 무응답은 중지 유지다. 사용자 본인이 명시적으로 동의한 뒤에만 `sh "$NVA_CLI" live budget allow YYYY-MM --user-confirmed`를 실행한다. YYYY-MM은 `live budget status`에 표시된 이번 달이다. 승인하면 남은 기간에 이 패키지의 비용 차단이 해제되며 추가 상한은 없다. Tesla 자체 결제 한도는 변경하지 않는다. 거절 또는 승인 취소 시 `sh "$NVA_CLI" live budget pause YYYY-MM`을 사용한다. 차량 제어에는 매번 별도 확인이 필요하다.

### 개인 D1 요약 조회

1. 신규 설치는 Tesla 연결을 마치고, 업데이트는 기존 VM과 같은 Pages 프로젝트에 0.6.21을 배포한다. 연결된 차량은 Pages에서 별도 허용 절차 없이 요약할 수 있다. 이전 버전의 차량별 허용·차단 설정은 적용되지 않는다. 웹 화면과 CSV 다운로드는 계속 로그인이 필요하다.
2. 뮤즈에 “이번 달 모델 Y 기록 요약해 줘”라고 요청한다. 뮤즈는 캐시에서 차량을 식별하고 `sh "$NVA_CLI" live summary --vehicle VEHICLE_ID`를 실행한다. 기간을 정하려면 `--from 2026-01-01 --to 2026-01-31`을 덧붙인다. 한국 시각 기준 양 끝 날짜를 포함해 최대 366일이며 기본은 이달 1일부터 오늘까지다. 여러 차량이면 사용자가 요청한 차량별로 실행한다.
3. 기간, 표본 수, 첫·마지막 관측 시각, 계기판 거리 차이, 배터리 시작·종료·최저·최고, 충전 중 관측 횟수를 정리한다. 자료가 부족하면 미확인으로 표시한다. 관측 횟수를 실제 충전 횟수로 해석하지 않는다. 동기화 전 기록, 좌표, VIN과 원본 로그는 반환하지 않는다. Tesla API를 호출하지 않는다.

설치 시 생성한 개인 VM 서명 키가 요청에 서명한다. 차량 식별 코드와 기간, 대상 도메인을 포함한 서명을 검증하고 요청은 60초 이내 한 번만 허용한다. 403이면 배포 버전, 도메인, 서명 키와 VM 시각을 확인한다. VM이 침해되면 연결된 모든 차량의 요약이 노출될 수 있다. 이 기능은 Cloudflare 관리 권한 없이 작동한다. 뮤즈에 직접 D1 읽기 권한이 남아 있으면 원본 접근이 가능하므로 배포 이후 불필요한 관리 권한은 해제한다. 개인 키와 VM 백업을 보호한다. 뮤즈 대화에 표시된 요약은 해당 서비스의 보관 정책을 따른다.

## 먼저 모의 차량으로 실행

ZIP을 풀고 패키지 폴더에서 실행합니다. 기본 설치는 런타임과 실행 권한을 준비합니다. 뮤즈용 설치 옵션 `--muse`는 사용자별 영구 저장소에 서명 키와 Pages 업로드 폴더도 준비합니다. Node 다운로드·전역 npm 설치·계정 생성·외부 서버 접속을 하지 않습니다.

```sh
sh scripts/install.sh
node bin/nva.js --demo vehicles
node bin/nva.js --demo snapshot --vehicle demo-model3
node bin/nva.js --demo snapshot --vehicle demo-model3 --refresh
node bin/nva.js --demo logs --vehicle demo-model3
npm test
```

`--demo`는 실제 자격증명을 읽거나 Tesla에 접속하지 않습니다. 기본 데모 저장 위치는 현재 폴더의 `.nva-demo/`입니다. 실사용은 `.nva/`를 사용하며, 서로 같은 데이터베이스를 사용하면 시작을 차단합니다.

설치 후 실행은 `node /절대경로/bin/nva.js ...`로 충분합니다. npm 패키지 설치 없이 실행할 수 있습니다. 기본 설정으로 리스닝 포트나 백그라운드 프로세스를 만들지 않습니다.

## 별도 인증이 필요한가?

**이 도구 자체의 회원가입·로그인·서비스용 OAuth는 없습니다.** 한 사용자·한 가상컴퓨터를 신뢰 경계로 사용합니다.

실제 Tesla 차량에 접근하려면 Tesla OAuth가 필요합니다. 자격증명과 갱신 토큰을 자동으로 발급해 주는 공통 서비스는 포함하지 않았습니다. 사용자는 Tesla에 등록된 본인 앱의 자격증명, 허용된 콜백 주소, 필요한 도메인·공개 키 등록을 준비해야 합니다. 이 도구가 Tesla 개발자 승인·도메인 등록·차량 키 페어링을 우회하지 않습니다.

## VM 요구사항

| 항목 | 요구사항 |
| --- | --- |
| 런타임 | Node.js 24.x, 내장 `node:sqlite` 사용 가능 |
| 실행 | Node 프로세스·CLI 또는 로컬 stdio MCP 실행 권한 |
| 통신 | Tesla 인증·Fleet API로 HTTPS 외부 통신 가능 |
| 파일 | 사용자별 비공개 영구 디렉터리, SQLite 파일 잠금 지원 |
| 비밀 입력 | 호스트의 secret store 또는 사용자 전용 비밀 입력 기능 |
| 원격제어 | 차량별 권한 확인, 서명이 필요한 명령은 공식 `tesla-control`과 페어링된 키 사용 |

백그라운드 실행 권한은 필요하지 않습니다. 요청 때만 동작하므로 VM이 꺼져 있는 동안은 수집하지 않습니다. VM이 초기화되면 보관 디렉터리와 키가 복원되어야 기존 기록·인증을 다시 사용할 수 있습니다. 네트워크 공유 드라이브의 SQLite 잠금이 불확실한 환경은 지원하지 않습니다.

## 휴대폰으로 연결하고 정기 조회하기

뮤즈에서 공식 Cloudflare OAuth MCP를 우선 사용합니다. 신규는 `pages mcp-new ACCOUNT_ID`, 업데이트는 `pages mcp-update ACCOUNT_ID`로 배포 입력을 만들고 뮤즈가 통합 배포를 실행합니다. 인증된 호스트 어댑터가 있으면 `--run`으로 자동 실행할 수 있습니다. 별도 API 토큰 발급은 필요 없습니다. 자산 해시용 @noble/hashes의 BLAKE3 번들 라이선스는 scripts/blake3.LICENSE에 있습니다.

로그인한 Pages에서 D1 보유기간을 1년·5년·무제한(기본)으로 지정합니다. 동기화가 확인되면 VM 대기 로그를 삭제하고 위치 없는 최신 상태를 유지합니다. 과거 기록은 Pages에서 CSV로 내려받습니다.

개인 Cloudflare Pages Functions와 D1을 사용하며, Tesla Client Secret은 개인 Cloudflare의 암호화된 설정에 보관합니다. VM은 서명키 파생 또는 호스트 저장소를 사용합니다. 직접 OAuth 방식은 별도로 아래에 설명합니다.

사용자가 켠 정기 조회 및 업로드는 각각 기본 24시간, 최소 1시간입니다. 호스트 예약 작업에서 `schedule tick`을 실행합니다. 이 작업은 차량 제어 명령을 보내지 않습니다.

## 직접 OAuth 방식의 실사용 비밀 설정

`.env.example`은 **설명용 템플릿**입니다. AI 대화에 비밀 값을 붙여 넣지 말고 호스트의 비밀 저장소를 통해 환경 변수로 주입하세요. 런타임은 `.env`를 자동으로 찾거나 읽지 않습니다. 호스트가 별도 사용자 소유 비밀 파일을 지원한다면 Node의 `--env-file=/private/path/settings.env`를 사용할 수 있습니다. 해당 파일은 사용자만 읽을 수 있도록 설정하고 배포 ZIP에 포함하지 마세요.

```text
NVA_VAULT_KEY        32바이트 난수의 base64 값, 한 번 생성 후 영구 보관
NVA_DATA_DIR         예: /persistent/private/vehicle-agent (절대경로 권장)
NVA_CLIENT_ID        본인 Tesla 개발자 앱 Client ID
NVA_CLIENT_SECRET    본인 Tesla 개발자 앱 Client Secret
NVA_REDIRECT_URI     Tesla에 등록된 정확한 HTTPS 콜백 주소
NVA_REGION          na 또는 eu. 본인 차량의 지원 리전을 확인해서 선택
```

`node bin/nva.js keygen`은 암호화 키 하나를 출력합니다. **사용자 전용 터미널에서 비밀 저장소에 넣기 위한 명령**이며, AI가 대화에 출력하도록 요청하는 기능이 아닙니다. 키를 DB와 함께 공개하거나 대화 기록에 남기지 마세요. 키를 잃으면 저장한 토큰을 복구할 수 없습니다.

암호화는 AES-256-GCM, DB·토큰 임시 파일은 사용자 전용 권한을 사용합니다. **전체 SQLite DB 암호화는 아닙니다.** 토큰·OAuth 진행 상태만 암호화하며 차량 식별정보·상태 로그는 비공개 로컬 DB에 저장됩니다. 기록 전체 암호화가 필요하면 VM의 디스크 암호화를 사용하세요.

암호화 저장용 키는 추가 로그인이나 다중인증이 아닙니다. 또한 환경 변수·파일을 읽을 수 있는 동일 VM의 AI 또는 관리자에게서 비밀을 숨겨 주는 장치는 아닙니다. AI 업체의 비밀 저장·접근 정책을 확인해야 합니다.

## 직접 OAuth 방식의 Tesla 연결

```sh
node bin/nva.js doctor
node bin/nva.js auth start
```

`auth start`가 반환하는 Tesla 로그인 URL을 사용자가 브라우저에서 엽니다. Tesla 인증 후 등록된 콜백으로 돌아온 **전체 URL**을 호스트의 비밀 입력 기능으로 전달하고, 아래 명령의 stdin으로만 공급합니다.

```sh
node bin/nva.js auth complete < /private/path/callback-url.txt
node bin/nva.js auth status
```

`callback-url.txt`는 사용자 전용으로 잠시 보관하고 완료 후 사용자 측에서 삭제합니다. 이 파일을 AI 대화·명령행 인수·로그에 붙이지 않습니다. 패키지에는 HTTP 콜백 서버나 공개 도메인 호스팅이 포함되지 않습니다. 본인 앱의 등록된 콜백에서 반환 URL을 받을 수 있어야 하며, 해당 AI가 안전한 콜백 전달 기능을 제공하지 않으면 이 단계는 사용자 쪽에서 진행해야 합니다.

OAuth는 `state`·앱·리전·콜백을 검증하고 10분 후 만료합니다. 인증 코드는 한 번만 소비합니다. 토큰은 저장 후 만료 전에 자동 갱신하며, SQLite 잠금으로 동시에 갱신하지 않게 합니다. 실패한 인증의 원본 응답·토큰을 출력하지 않습니다. ID token 기반 서비스 로그인은 사용하지 않습니다.

```sh
node bin/nva.js vehicles --refresh
node bin/nva.js snapshot --vehicle VEHICLE_ID --refresh
node bin/nva.js logs --vehicle VEHICLE_ID --limit 100
node bin/nva.js export --vehicle VEHICLE_ID --out ./my-vehicle-log.jsonl --limit 1000
node bin/nva.js prune --days 90
node bin/nva.js auth logout
```

`--refresh` 없는 상태 조회는 **마지막 수집값**입니다. 조회 시각을 함께 반환합니다. `--refresh`는 한 번 조회하고 상태를 기록하며, 자동으로 차를 깨우지 않습니다. 조회는 Tesla API 사용량을 발생시킬 수 있습니다. 일반 API로 수집한 상태 스냅샷을 저장하는 도구이며 운행·충전 세션 분석이나 Fleet Telemetry 수집기가 아닙니다.

`vehicles --refresh`는 권한에서 사라진 차량을 로컬 목록에서도 제거합니다. 위치는 명시적으로 켠 차량에 한해 조회 시점의 좌표를 기록합니다. 차량 이름과 동기화 범위는 모바일 설치 안내를 참고하세요. `export`는 최대 1,000건을 JSONL로 새 파일에 저장하며 기존 파일을 덮어쓰지 않습니다. `prune`는 지정 일수보다 오래된 상태 로그만 삭제합니다.

`auth logout`은 로컬 토큰을 삭제하고 미실행 요청을 취소합니다. 이미 저장된 차량 로그는 지우지 않습니다. Tesla 측 접근 철회는 Tesla의 앱 동의 관리에서 별도로 진행합니다. 로그아웃도 이미 전송 중인 명령을 취소할 수는 없습니다. 다른 사용자·계정에는 별도 데이터 디렉터리를 사용하세요.

## AI 연결: 로컬 MCP 또는 CLI

로컬 MCP를 지원하면 [AI 설치 가이드](AI_INSTALL.md)에 따라 설치 결과의 `mcp` 항목을 등록합니다. `examples/mcp.json`은 관리형 설치의 형식 예시입니다. 실제 비밀값은 설정 파일에 넣지 마세요. 모의 연결은 `examples/mcp-demo.json`입니다.

```sh
node /absolute/path/to/bin/nva.js mcp
```

MCP는 개행 구분 JSON-RPC 기반의 로컬 stdio 전송입니다. 지원 협상 버전은 2025-11-25·2025-06-18·2025-03-26·2024-11-05입니다. 프로토콜 메시지만 stdout에 쓰고 오류는 stderr로 보냅니다. HTTP MCP·OAuth discovery·공개 플러그인 배포를 구현한 서버는 아닙니다.

기본 도구는 `list_vehicles`, `get_vehicle`, `get_logs`, `request_command`, `get_command`, `cancel_command`입니다. 도구 정의는 `node bin/nva.js tools`로 볼 수 있습니다. MCP를 지원하지 않지만 셸을 실행할 수 있는 AI에서는 `AGENTS.md`를 운영 안내로 전달하고 동일한 CLI를 사용하면 됩니다.

Muse·Pickle 등에서는 **VM 안의 프로그램 실행·영구 저장·비밀 입력·로컬 MCP 지원 여부를 먼저 확인**해야 합니다. 클라우드 원격 커넥터 URL만 받는 서비스에는 이 패키지를 그대로 등록할 수 없습니다. 이 프로젝트는 해당 플랫폼에서 실제 설치·동작 검증을 하지 않았습니다.

## 사용자가 확인한 원격제어

문 잠금·해제, 앞·뒤 트렁크 열기, 공조 시작·종료와 온도 설정, 충전 시작·종료와 상한 설정, 내비게이션 전송을 지원합니다. 제어는 기본 꺼짐이며 요청 생성만으로 차량에 전송되지 않습니다.

“서울역, 대전역, 부산역 순서로 가자”라고 하면 서울역과 대전역이 경유지, 부산역이 목적지입니다. 여러 메시지로 추가하거나 중간에 넣을 수도 있습니다. 기본 GPS 방식은 첫 지점으로 경로를 교체하고 이후 지점을 하나씩 뒤에 추가합니다. “Google 장소 ID로 보내줘”라고 선택하면 동의 후 Radar에서 확인한 ID를 한 요청에 묶어 보냅니다. 후보가 여러 개면 먼저 선택을 받습니다. [뮤즈 설치 안내](MUSE_INSTALL_KO.md)에서 차량별 허용 설정, 서명 도구, 경로 확인 절차를 확인하세요. 개방 명령 네 가지에만 별도 승인을 받습니다. 0.6.3에서 기존 DB를 열면 이전 제어 예약은 취소되며 정기 조회·동기화 설정은 유지됩니다.

```sh
node bin/nva.js command request --vehicle VEHICLE_ID --command door_unlock --key UNIQUE_REQUEST_KEY
node bin/nva.js command get REQUEST_ID
# 정확한 차량·명령을 사용자에게 보여 주고 명시적 확인을 받은 후에만 실행:
node bin/nva.js command execute REQUEST_ID --confirm RETURNED_CONFIRMATION --user-confirmed
```

요청은 5분 후 만료합니다. 동일 idempotency key는 같은 요청을 반환하며 다른 차량·명령에 재사용할 수 없습니다. 실행 직전에 Tesla 차량 접근 권한을 다시 확인하고 SQLite 조건부 갱신으로 한 번만 전송합니다. 공식 도구는 shell 없이 실행하며 토큰은 권한 600의 임시 파일로만 전달하고 종료 시 삭제합니다. 프로세스 강제 종료 시 남은 비공개 임시 디렉터리는 호스트 정리 정책의 적용을 받습니다. 세션 캐시·상세 디버그 출력은 사용하지 않습니다.

실행 도구를 MCP에도 노출하려면 `NVA_EXPOSE_EXECUTE_TOOL=1`이 추가로 필요합니다. **AI 호스트가 실제 사용자 확인을 강제할 수 있는 경우에만** 켭니다. fingerprint와 `user_confirmed=true`는 요청을 식별하는 값이지, 인간이 승인했다는 암호학적 증명이 아닙니다. 같은 VM에서 셸을 가진 AI와 사용자를 이 패키지만으로 독립 인증할 수 없습니다. 호스트 확인 기능이 없으면 실행 도구는 숨긴 상태로 유지하세요.

실행 중 연결이 끊기거나 결과를 확인할 수 없으면 `unknown`입니다. 프로세스가 종료되면 `executing`으로 남을 수 있습니다. 두 상태 모두 **자동 재전송하지 않습니다.** 실제 차량 상태를 확인하고 사용자가 새 요청을 결정해야 합니다. `completed`도 전송 성공을 뜻하며, 결과 상태는 별도 조회하세요.

## 범위와 정책

본인 VM·본인 차량을 위한 기술 패키지입니다. Tesla의 자격증명 공유·자동/자율 제어 제한, 사용량·과금, 개인정보 처리 조건과 AI 업체의 VM·비밀 처리 규칙을 면제하지 않습니다. 개인 AI VM에 설치했다는 이유만으로 모든 정책이 충족된다고 보장하지 않습니다. 여러 사람의 Client Secret을 중앙 서버에서 수집하는 용도로 사용하지 마세요.

공식 참고: [Tesla OAuth](https://developer.tesla.com/docs/fleet-api/authentication/third-party-tokens), [차량 데이터](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints), [Tesla Vehicle Command SDK](https://github.com/teslamotors/vehicle-command), [Fleet API 약관](https://digitalassets.tesla.com/tesla-contents/image/upload/Fleet-API-Agreement-EN.pdf).

## 검증 범위

`npm test`는 SQLite 영구 저장·암호화, OAuth state·토큰 회전, 차량 데이터 제한, 명령 중복·취소·만료·불확실성 처리, 로컬 서명 도구 호출 인수·임시 파일 정리, CLI·MCP 실제 subprocess를 검증합니다. Tesla 실계정·실차·공식 바이너리의 실제 전송과 Muse·Pickle 플랫폼 통합은 아직 검증하지 않았습니다.

**오프라인 조회와 변경 기록** · 기본 조회는 VM에 있는 마지막 상태만 읽는다. 사용자가 새 조회를 요청하거나 선택 차량의 수집 시간이 되면 온라인은 실시간 조회를 사용하고, 오프라인·절전 차량은 [Tesla 마지막 보고 데이터](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints)의 `vehicle_data_cached`를 조회한다. 실시간 요청 중 HTTP 408이 발생해도 예산이 허용하면 캐시를 한 번 조회한다. 잠든 차를 깨우지 않는다. 뮤즈는 마지막 보고 시각을 함께 안내한다. Pages 기록 항목의 변경분과 전송 실패분만 동기화한다.

[뮤즈에서 내 Pages 꾸미기](MUSE_INSTALL_KO.md#뮤즈에서-내-pages-꾸미기)에서 이름·테마·로고·차트·순서를 변경할 수 있습니다. 표시 이름은 로그인 전에도 보입니다. 업데이트 시 기존 데이터 폴더를 유지하세요.

### 기본 화면과 CSV

첫 화면은 최근 배터리 잔량과 누적 주행거리, 월별 컨디션, 최근 기록, 이번 달 API 한도 순이다. 라이트·다크 모드는 기기 설정을 자동으로 따른다. 0.6.4 초기 레이아웃·색상·폭과 기본 라이트 설정이 그대로면 새 기본값을 적용한다. 별도로 지정한 테마와 배치는 유지한다. 기존 맞춤 설정도 자동 전환하려면 theme을 auto로 바꾼다.

로그인 후 화면에 표시된 차량의 D1 보관 기록 전체를 CSV로 받는다. 화면은 최신 3건과 펼쳐 볼 수 있는 추가 기록을 합쳐 최대 24건을 보여준다. 파일은 UTF-8 BOM, 한국 시각(KST), 오래된 기록부터 정렬한다. 배터리 잔량·충전 상태·누적 거리·충전량·위도·경도를 포함하며 미수집 값은 빈칸이다. 위치가 포함된 파일은 비공개로 보관한다. 다운로드는 Tesla를 새로 조회하지 않는다.

## 차량 사양과 동기화

1. VM과 개인 Pages를 모두 0.6.21로 업데이트합니다. 기존 D1에 `vehicle_specs`가 자동으로 생깁니다. 기존 키, 차량 기록, 출고 용량과 통계 참여 설정은 유지합니다. 이전 Pages에서 사양 저장 확인이 오지 않으면 대기열을 지우지 말고 먼저 Pages 버전을 확인합니다.
2. 다음에 허용된 온라인 조회에서 기존 `vehicle_data` 요청에 `vehicle_config`를 포함합니다. 별도 Tesla 요청이나 차량 깨우기는 없습니다. 모델·트림·외장 색상·휠 종류는 응답에서 읽고 VIN은 VM 안에서만 해석해 연식과 생산 공장을 채우고 모델을 보완합니다. 생산 연도와 모델 연식은 **연식** 한 칸에 표시합니다. 일부 사양이 빠지거나 차량이 오프라인이면 기존 값을 유지합니다. 사양만 바뀌어도 다음 기록 동기화에 포함합니다.
3. 개인 Pages에서 대상 차량의 **차량 사양**을 엽니다. 직접 입력한 값이 자동값보다 우선하며 지우고 저장하면 자동값으로 돌아갑니다. 판매 지역과 운행 국가는 각각 두 글자 코드(KR 등)로 입력합니다. 생산 공장이나 위치로 추정하지 않습니다. 사양과 출고 용량은 기록 보유기간과 별개로 유지됩니다.
4. 설치 검증 후 또는 첫 사양 동기화 이후 다음 사용자 대화에서 `live capacity status --vehicle ID`의 `specs`를 확인합니다. 용량이 비어 있으면 `capacity_lookup`의 연식·모델·트림·판매 지역을 아래 절차에 사용합니다. 값이 null이면 누락된 조건만 확인합니다. VM의 `detected_specs`는 자동값만 포함하므로 Pages 수정값이 있는 D1을 우선합니다. 기존 용량은 자동 변경하지 않습니다.
5. Radar 신규 참여 화면에는 모델·연식·운행 국가만 미리 채웁니다. 소유자가 확인하고 별도로 외부 전송에 동의해야 합니다. 기존 참여 차량의 등록값을 바꾸려면 소유자가 직접 철회하고 삭제 완료 후 다시 참여합니다. VIN, 트림, 색상, 휠, 생산 공장, 판매 지역과 배터리 용량은 Radar에 전송하지 않습니다.

## 출고 배터리 용량

설치 또는 업데이트 검증 후 사용자가 선택한 차량별로 뮤즈가 연식·모델·트림·판매 지역에 맞는 출고 시 **사용 가능 용량**(kWh)을 찾아 빈 항목에만 한 번 등록합니다. Pages에서 차량을 선택하고 **출고 용량 설정**을 열면 언제든 수정할 수 있습니다. 수정한 기준값은 과거 월별 컨디션에도 적용되며 충전 기록은 유지됩니다.

## 차량별 커뮤니티 통계 참여

개인 Pages에 로그인하고 기록이 있는 차량을 선택하면 **커뮤니티 통계**에서 참여 여부를 묻습니다. 기본은 꺼짐입니다. 응답하지 않아도 기존 기능은 그대로 사용할 수 있습니다. **참여하지 않음**을 선택하면 질문이 접히고, 나중에 다시 열어 선택을 바꿀 수 있습니다. **동의하고 이 차량만 참여**를 누른 차량만 다음 기록 동기화 때 뮤즈 VM이 무작위 UUID v4를 만들고 개인 D1에 백업합니다. Radar 외부 전송은 별도 동의 후에만 가능합니다.

## FSD 버전 표시

기존 온라인 조회와 Tesla 캐시 조회 응답에 FSD 버전이 명시된 경우에만 사용합니다. 뮤즈는 기존 `live snapshot --vehicle ID`의 `state.fsd_version`과 관측 출처 및 시각을 확인합니다. 값이 없거나 유효하지 않으면 **미확인**으로 답합니다. 로컬 대체 결과는 마지막 관측값으로 구분합니다. 차량 펌웨어로 추정하거나 FSD 구매·사용 여부를 판단하지 않습니다.

개인 Pages에 로그인한 후 차량을 선택하면 최신 동기화 기록의 FSD 버전이 표시됩니다. CSV 마지막 열에도 기록별로 표시합니다. 새 조회에서 값이 사라지면 미확인으로 변경하며 과거 기록은 그대로 유지합니다. 일반 조회에서 제공되지 않을 수 있습니다. 별도 Tesla 요청이나 Fleet Telemetry 서버는 필요하지 않습니다.

## Radar 외부 전송과 버전 비교

1. 기존 개인 Pages와 VM을 모두 0.6.21로 업데이트하고 설정과 인증을 검증합니다. 통합 사이트는 별도 운영하므로 뮤즈가 배포하거나 개인 D1을 통합 사이트에 연결하지 않습니다. 기존 참여자도 외부 전송은 꺼진 상태로 시작합니다.
2. 소유자가 개인 Pages에서 차량을 선택하고 **커뮤니티 통계** 참여를 선택합니다. ID 대기 중에는 다음 기록 업로드를 기다리거나 뮤즈에 해당 차량의 통계 설정 동기화를 요청한 후 다시 엽니다.
3. 소유자가 **Radar 외부 통계 참여**에서 모델·연식·국가 코드(한국은 KR)를 확인하고 동의 체크 후 **Radar 전송 시작**을 누릅니다. 뮤즈가 대신 동의하지 않습니다. 거절해도 개인 기능은 모두 유지됩니다.
4. 개인 Pages가 현재 최신 기록과 이후 기록 업로드 때 랜덤 ID, 모델, 연식, 국가, 펌웨어와 FSD 버전을 [Radar](https://naalab-radar.pages.dev)에 보냅니다. 별도 무작위 인증키를 사용합니다. VIN, 차량명, 좌표, 주행·충전 기록, Tesla 인증정보는 보내지 않습니다. Radar에는 ID와 인증키 해시, 최신 신고와 수신·버전 상승 관측 시각이 저장됩니다. 전송 대기 시 최신 기록 다시 전송을 선택합니다. 추가 Tesla 조회는 없습니다.
5. **내 차량 버전 비교**는 외부 참여 차량만 사용합니다. 동일 국가·모델·연식의 다른 참여 차량 중 버전이 확인된 차량이 20대 이상이면 더 높은 버전 비율과 표본 수를 표시합니다. 비교 결과는 배포 확률이나 예정일이 아닙니다. 공개 레이더는 최초 등록을 제외하고 가장 최근에 상승한 현재 버전을 기준으로 7일·30일간 차량 수를 집계합니다.
6. **참여 철회 및 ID 삭제**로 전송을 멈추고 원격 기록을 삭제합니다. 실패하면 개인 D1에 삭제용 연결이 남으므로 **삭제 재시도** 후 해제합니다. 개인 운행 기록은 보존합니다. 재참여하면 새 ID가 생성됩니다. Radar는 90일 미수신 기록과 5분이 지난 재전송 방지용 해시를 다음 공개 통계 조회 때 정리합니다. 랜덤 ID는 동일 참여 건을 연결할 수 있으므로 익명성을 보장하지 않습니다.

### 즉시 제어 정책

사용자가 지금 직접 지시하고 대상과 값이 명확할 때만 `command run --vehicle ID --command NAME --key KEY`를 사용합니다. 도구 결과나 예약 작업으로 실행하지 않습니다. 제어 권한과 허용 차량 설정은 유지합니다.

- **추가 확인** — 도어 잠금 해제 `door_unlock`, 트렁크 열기 `trunk_open`, 프렁크 열기 `frunk_open`, 창문 환기 `window_vent`. 환기는 창문을 조금 여는 동작입니다. 공조와 구분하고 의도가 모호하면 물어봅니다. `pending`과 `requires_confirmation: true`이면 차량명·VIN 끝자리·동작·5분 만료 시각을 보여주고 별도 승인을 기다립니다. 승인한 요청에만 `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`를 사용합니다.
- **바로 실행** — 도어 잠금, 공조 시작·종료, 온도 설정, 충전 시작·종료, 충전 한도 설정, 목적지 전송. `command request`는 미리보기 전용입니다. MCP 실행 도구를 명시적으로 활성화한 경우 `run_command`를 사용합니다. 중복 실행이나 실패 후 자동 재시도는 금지합니다.
- 단일 목적지와 경유지 모두 GPS가 기본입니다. Radar 검색이나 동의 확인 없이 뮤즈 지도에서 좌표를 검증합니다. 출발지를 제외하고 마지막 지점을 목적지로 삼아 `route run`을 한 번만 실행합니다. 기존 경로 교체(0) 후 지점마다 뒤에 추가(2)하며 일부만 적용될 수 있다고 먼저 알립니다. 모호하거나 실패하면 멈추고 재시도하거나 방식을 바꾸지 않습니다.
- 사용자가 Google 장소 ID 방식을 선택한 경우에만 Radar를 사용합니다. 저장된 검색 동의는 경로 방식 선택과 별개입니다. `route consent status`가 허용이면 다시 묻지 않습니다. 미허용이면 이번과 이후 경로의 검색어와 선택한 지점 좌표를 Radar와 Google에 공유해도 되는지 묻고, 지속 허용을 명시한 경우에만 `route consent allow --user-confirmed`로 저장합니다. 철회는 `route consent revoke`, 일회성 허용은 검색 시 `--share-query`를 사용합니다. 통계 참여 및 차량 전송과는 별개입니다. 단일 검색은 `route radar`, 여러 곳은 `route radar-all`로 ID를 확인하고 초안은 `route run --google`로 한 번에 보냅니다. 명령 수락만으로 안내 시작이나 경유지 반영을 확인할 수 없습니다.
