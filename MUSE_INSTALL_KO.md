# NAALab Drive · 뮤즈 VM 설치 안내 · 0.6.2

[뮤즈 설치 가이드](agent.md) · [English](MUSE_INSTALL_EN.md)

## 배포 전후 자동 확인

기존 사이트는 최신 패키지 루트의 `install.sh` 또는 ZIP의 `pages mcp-update`로 업데이트한다. 기존 Pages 설정과 Secret을 수정하지 않는다. Tesla 요청은 리디렉션을 직접 차단하므로 호환성 날짜나 플래그를 바꾸지 않는다.

1. 업로드 전 Production의 도메인, 지역, D1 연결과 세 Secret의 이름·타입을 검사한다. 기존 앱에서 `NVA_CLIENT_ID`, `NVA_CLIENT_SECRET`, `SETUP_PASSWORD`는 모두 Secret이어야 한다. 한국은 [Tesla 공식 지역표](https://developer.tesla.com/docs/fleet-api/getting-started/regions-countries)에 따라 `NVA_REGION=na`를 사용한다. 신규 최초 배포는 Secret을 나중에 입력할 수 있다.
2. 배포 요청 직전 운영 브랜치, 호환성 날짜와 플래그, 일반 변수, Secret 이름·타입, D1 등 바인딩을 다시 대조한다. 값이 바뀌었으면 제출하지 않는다. 배포 메시지에 방식, 계획 ID, 설정의 SHA-256 해시만 기록한다. Secret 값은 해시에 포함하지 않는다.
3. `mcp-status`의 JSON을 MCP execute에 전달한다. 운영 배포 ID와 설정 해시가 일치하고 업데이트 배포의 환경변수 목록까지 확인돼야 `ready: true`, `settings_verified: true`와 `receipt`가 반환된다. 진행 중에는 같은 ID로 상태만 재확인한다. 수동 관리형 설치에서는 결과의 receipt를 그대로 RECEIPT에 넣는다. 이 값은 작업을 연결하는 식별자다. 직접 만들거나 이전 결과를 재사용하지 않는다. 자동 어댑터는 이 절차를 내부에서 수행한다.
4. 업데이트는 CLI에서 공개 키·버전과 비로그인 상태의 로그인 폼을 확인한다. 503은 Secret 외에 D1 연결이나 지역 오류일 수도 있다. 누락·변경·검증 불가 시 VM 전환을 멈춘다. 이미 게시된 Pages는 자동으로 되돌아가지 않는다. 배포 ID와 오류 단계만 보고하고, 운영 대시보드에서 변경 내역을 확인한다. 전체 설정 PATCH, 빈 값으로 Secret 덮어쓰기, 중복 배포, mcp-new로 재시도를 하지 않는다. 실제 누락된 값만 소유자가 Production에 복구한 후 다시 검증한다.
5. Cloudflare가 숨긴 Secret 값의 동일성·유효성은 확인할 수 없다. 로그인 화면만으로 Tesla 권한도 확인되지 않는다. 공개 키 조회 403이면 재등록하지 말고 기존 Tesla 앱의 Allowed Origin, 실제 Pages 호스트, 복원한 앱 자격증명 조합을 확인한다. 계속 실패하면 발생 시각과 txid로 Tesla에 문의한다. 토큰과 콜백 주소는 공유하지 않는다.

### 기존 Tesla 파트너 등록 확인

0.5.6부터 Pages와 CLI가 파트너 토큰 요청에 `scope=openid vehicle_device_data`를 명시한다. 기존 소유자 OAuth 권한은 유지된다. 이미 파트너 등록을 마친 앱은 재등록하지 않는다. 소유자 연결이 아직 끝나지 않은 경우 배포 검증 후 새 링크에서 **등록 키 확인 후 Tesla 로그인**을 선택한다. 다시 403이면 요청을 중단하고 시각, 단계, txid만 기록한다. scope 누락이 원인이었다고 단정하거나 추가 권한을 자동 요청하지 않는다.

## VM 보관 키 설정

신규 설치는 VM 서명키에서 보관 키를 자동으로 파생한다. 별도 비밀 저장소나 초기화 명령이 필요 없다. 업데이트는 기존 방식과 데이터 경로를 유지한다. 활성화 후 CLI와 예약 환경에서 `sh "$NVA_CLI" vault status`로 `ready: true`를 확인한다.

1. Git은 루트 `install.sh`가, ZIP은 `pages mcp-new`, `pages mobile` 또는 `sh scripts/install.sh --muse`가 새 전용 폴더에 서명키를 만든 직후 보관 키를 설정한다. demo 폴더만 있어도 신규로 처리한다. 별도로 호스트 키나 어댑터를 명시한 경우 해당 설정이 우선한다. ZIP은 아래 1~2절을 먼저 진행한다.
2. 휴대폰 인증 전에 `vault status`를 확인한다. 신규 기본값은 `backend: vm-signing-v1`이다. doctor의 vault_key는 환경변수만 확인하므로 false여도 정상이다. 기존 설치는 호스트 저장소, 주입, VM 파생 중 원래 방식을 계속 사용한다.
3. CLI는 Pages 서명키 mobile-signing.pem의 P-256 개인키와 설치별 식별자로 HKDF-SHA-256을 사용해 32바이트 NVA_VAULT_KEY를 메모리에서 파생한다. 차량 명령용 키는 사용하지 않는다. 예약 작업은 같은 CLI와 데이터 경로를 사용한다. 키를 주입하거나 초기화를 반복하지 않는다. 기존 호스트 저장소는 계속 사용한다. 기존 호스트 방식에서 저장소 연결을 뒤늦게 완료한 최초 설정만 `vault init`을 사용한다.
4. 기존 보관 키, 주입 대기, live 폴더가 있으면 파생 방식으로 전환하지 않는다. 키가 없거나 다르면 원본을 복구한다. 검증 오류를 해결하려고 파일을 삭제하거나 키를 교체하지 않는다. 실패하면 데모에서 중단한다.
5. **구버전 설정 대기 중인 경우** 0.5.1의 pending 상태는 업데이트만으로 바뀌지 않는다. 원래 보관 키, 호스트 주입 대기, live 폴더가 모두 없고 저장소가 미지원인 경우에만 활성화 후 `sh "$NVA_CLI" vault init --vm-signing`을 한 번 실행하고 상태를 다시 확인한다. 설치 식별자는 유지된다.

**백업과 보안** — 개인 데이터 폴더는 700, 서명키는 600으로 보호한다. `mobile-signing.pem`, `vault-state.json`, live DB를 포함한 원래 데이터 폴더를 암호화해 백업한다. 서명키 또는 설치 식별자를 잃으면 토큰을 복원할 수 없다. 인증 DB만으로는 토큰을 복호화할 수 없다. VM이나 백업에서 이 세 파일을 함께 읽는 공격자는 보관 키를 다시 만들어 토큰을 복호화할 수 있다. 같은 VM 권한을 신뢰할 수 없다면 독립된 호스트 저장소를 사용한다. 키와 백업을 채팅, Git, Pages에 올리지 않는다.

### 선택 사항 · 호스트 저장소

- 호스트가 기존 값을 환경변수로 비공개 주입하면 해당 값을 우선 사용한다. 키를 채팅, 명령행 인수, 일반 파일, 로그, Git 또는 Pages에 넣지 않는다.
- 호스트가 저장·조회 기능을 제공하면 신뢰하는 실행 파일의 절대 경로를 `NVA_MUSE_SECRET_STORE`에 지정한다. 패키지가 실행 파일에 순서대로 동작(get 또는 create), 이름(NVA_VAULT_KEY), 설치별 식별자를 전달한다. get은 성공 시 **파일 디스크립터 3**에 표준 Base64 44바이트만 쓴다. 없는 경우에만 종료 코드 3을 반환한다. create는 **표준입력**에서 44바이트를 받아 새 항목만 영구 저장한다. 성공은 0, 이미 있으면 변경 없이 5, 그 외 실패는 4다. 생성 후 다시 읽어 확인한다.
- 호스트가 저장 후 다음 실행부터 환경변수로 주입한다면 `NVA_MUSE_SECRET_CREATE`에 같은 create 전용 실행 파일 경로를 지정한다. `awaiting_host_injection`이면 호스트가 다음 프로세스에 같은 값을 주입하도록 연결한 뒤 상태를 재확인한다. 별도 난수를 다시 만들지 않는다.
- Linux VM에서 위 설정이 없을 경우 사용자 세션 D-Bus, 잠금 해제된 영구 [Secret Service](https://secretstorage.readthedocs.io/en/latest/collection.html) 기본 컬렉션과 시스템 Python의 SecretStorage가 있으면 해당 저장소를 사용한다. 패키지가 키링을 생성하거나 잠금을 해제하지 않는다.


## Git 주소로 설치와 업데이트

뮤즈에서 설치를 요청할 때는 본인이 신뢰하는 저장소의 HTTPS 주소를 전달한다. 뮤즈가 주소만 보고 작업을 시작하지 않으면 “이 저장소의 agent.md에 따라 설치하고, 이미 있으면 업데이트해 줘”라고 덧붙인다. Git 접근, Node.js 24, 비공개 영구 저장소와 명령 실행 기능이 필요하다. npm 설치는 필요 없다.

1. 뮤즈는 공유받은 주소를 `REPO_URL`에 넣고 아래 명령으로 임시 체크아웃을 만든다. 기존 체크아웃을 덮어쓰지 않는다. AGENTS.md와 agent.md를 읽는다. 이미 관리형 설치가 있으면 기존 설치의 `current/update.sh`를 사용해도 된다.
2. VM 설치 기본 경로는 `$HOME/.local/share/naalab-drive`이며 XDG_DATA_HOME이 있으면 그 아래에 생성된다. 별도 영구 경로가 필요한 VM은 첫 실행 전에 `NVA_INSTALL_ROOT`를 지정하고 매번 같은 절대 경로를 사용한다. **기존 ZIP에서 이전할 때는** 이전 예약 작업과 호스트 설정을 확인하고 `NVA_MUSE_DATA_ROOT`에 원래 데이터 절대 경로를 지정한다. 기존 설치가 의심되는데 경로를 모르면 새로 만들지 않는다. 이전 버전의 이름 정보가 없으면 아래 pages adopt 절차부터 수행한다.
3. 공식 Cloudflare OAuth MCP에서 대상 계정을 확인하고 `ACCOUNT_ID`에 32자리 계정 ID를 사용한다. 여러 계정이면 대상만 확인한다. 비밀 토큰을 요구하지 않는다.

```sh
CHECKOUT=$(mktemp -d)
git clone --depth 1 -- "$REPO_URL" "$CHECKOUT"
cd "$CHECKOUT"
node bin/nva.js doctor
sh install.sh --account "$ACCOUNT_ID"
```

루트의 install.sh는 최초 설치와 업데이트를 자동 구분한다. 원격의 가장 높은 정식 `vX.Y.Z` 태그를 사용하고 정식 태그가 없으면 기본 브랜치를 사용한다. 같은 버전은 재설치하지 않는다. 배포할 코드가 바뀌면 반드시 버전을 올린다. 아래의 `scripts/install.sh`는 기존 ZIP용 도구로, 관리형 설치를 마친 뒤 중복 실행할 필요가 없다.

- `awaiting_pages`이면 **기존 활성 버전은 유지 중**이다. `plan.steps`의 두 JSON 객체를 순서대로 공식 MCP execute에 전달한다. 첫 응답 verified=true를 확인한 후 두 번째를 보낸다. `candidate_cli`를 NVA_CLI로 사용해 2절의 mcp-status를 확인하고 ready=true와 settings_verified=true를 확인하고 결과의 receipt를 RECEIPT에 넣은 뒤 `sh install.sh --finish --receipt "$RECEIPT"`로 공개 키와 배포 버전을 확인한다. `--finish`가 실패하면 전파 상태부터 확인한다. 동일 명령 재실행은 대기 계획을 다시 보여주며 이미 제출한 배포를 중복 전송하지 않는다.
- 인증된 호스트 어댑터 `NVA_CF_MCP_EXECUTE`가 있으면 실행과 확인을 자동 시도한다. `deployed`는 운영 공개 키와 버전 확인 후 VM 전환까지 마친 상태다. `current`는 이미 같은 버전이다. 새 사이트에서 Production 비밀 설정을 저장했거나 재배포만 필요하면 `sh update.sh --deploy`를 사용한다. 이전 안내의 수동 신규 생성 단계는 반복하지 않는다.
- 활성화 후 JSON의 `cli`를 NVA_CLI로 사용한다. 이 경로는 항상 `current/scripts/muse-cli.sh`로 끝난다. 데이터 경로는 자동으로 복원된다. 기존 ZIP에서 이전할 때는 기존 호스트 예약의 실행 경로만 한 번 교체하고 시간과 비밀 주입을 유지한다. 설치 검증 후 신규 사용자는 아래의 휴대폰 설정과 인증 절차로 이어간다. 기존 연결이 정상이라면 재인증하지 않는다.
- `sh install.sh --local`은 VM만 설치한다. 계정 정보가 없으면 로컬 설치 후 `pages: not_deployed`로 알려준다. 이후 `sh install.sh --deploy --account "$ACCOUNT_ID"`로 연결한다. OAuth 승인, Tesla 앱 등록과 비밀 입력은 소유자가 직접 한다.

| 관리 작업 | 명령 |
|---|---|
| 원격 버전 확인 | `sh update.sh --check` |
| 최신 버전 적용 | `sh update.sh` |
| 이전 관리형 버전으로 복구 | `sh update.sh --rollback` |
| VM만 이전 버전으로 복구 | `sh update.sh --rollback --local` |
| 대기 중인 로컬 배포 취소 | `sh update.sh --cancel` |
| 활성 버전을 Pages에 다시 배포 | `sh update.sh --restore` |

새 버전 검증에 실패하면 기존 VM 실행 경로를 유지한다. 활성화 직후 검사에 실패하면 이전 경로로 자동 복구한다. 복구 대상은 프로그램이다. 인증 키, 데이터베이스와 차량 기록은 이전 시점으로 되돌리지 않는다. Cloudflare 제출 결과가 불확실하면 먼저 배포 내역을 확인하고, 잘못된 버전이 올라간 경우 대기 상태를 취소한 뒤 `--restore`로 기존 활성 버전을 재배포한다. 배포가 필요하면 위와 같은 MCP 확인 절차가 적용된다. 최초 관리형 설치 이전의 ZIP은 별도 보관한다.

## 기존 설치를 업데이트할 때 뮤즈에 보낼 문구

> 기존 보관 키 방식을 유지해 줘. 구버전 설정 대기 상태만 안내문 5번 조건을 확인해 처리해 줘. 키 값은 표시하지 말고 vault status 결과만 확인해 줘. 80% 알림과 한도 도달 시 유료 사용 확인을 개인 뮤즈 대화에 연결하고, 새 조회 기록만 동기화해 줘. 첨부한 NAALab Drive 0.6.2 ZIP으로 기존 설치를 업데이트해 줘. AGENTS.md와 MUSE_INSTALL_KO.md를 읽고 먼저 node bin/nva.js doctor를 실행해 줘. 기존 VM 데이터 경로와 키, Cloudflare 프로젝트·도메인·D1·비밀 설정, Tesla 연결 및 예약을 유지해 줘. pages names로 기존 이름을 확인해 줘. 저장된 이름이 없으면 기존 Cloudflare 프로젝트의 실제 이름과 프로덕션 DB 바인딩의 D1 이름, 운영 호스트를 확인하고 pages adopt로 저장해 줘. 공식 Cloudflare OAuth MCP를 우선 사용해 pages mcp-update로 기존 DB 연결 확인과 운영 배포, 상태 확인까지 처리해 줘. 별도 API 토큰 요청이나 리소스 재생성은 하지 마. 새 Worker 배포 후 기존 예약 차량의 다음 동기화에서 D1 저장이 확인된 VM 로그만 정리해 줘. 보유기간 설정은 유지해 줘. 로그인 화면과 브라우저 제목에 NAALab Drive가 표시되는지, 공개 키가 기존 VM 키와 일치하는지 확인해 줘. 연결이 정상이라면 재인증과 신규 등록은 건너뛰어 줘.

## 처음 설치할 때 뮤즈에 보낼 문구

> 신규 설치 기본값인 VM 서명키 자동 파생을 사용해 줘. 키 값은 표시하지 말고 vault status 결과만 확인해 줘. 80% 알림과 한도 도달 시 유료 사용 확인을 개인 뮤즈 대화에 연결하고, 새 조회 기록만 동기화해 줘. 첨부한 NAALab Drive 0.6.2 ZIP을 내 개인 VM에 설치해 줘. AGENTS.md와 MUSE_INSTALL_KO.md를 읽고 doctor부터 실행해 줘. 공식 Cloudflare OAuth MCP와 pages mcp-new를 사용해 별도 API 토큰 없이 개인 Pages와 D1을 무작위 이름으로 생성하고 DB 바인딩, 배포, 운영 상태와 공개 키 확인까지 해 줘. D1 기록 보유기간은 기본 무제한으로 두고 동기화가 확인된 VM 로그만 정리해 줘. 내가 직접 할 권한 승인과 비밀 설정만 안내해 줘. 패스키는 선택 사항으로 두고 로그인 전 차량 정보와 JSON이 보호되는지 확인해 줘. 내 VM에서 인증 링크를 만들고 내가 “인증 결과 받아 줘”라고 하면 결과를 수령해 줘. 비밀값과 콜백 주소는 채팅으로 요청하지 마. 차량이 여러 대면 이름과 VIN 끝 6자리를 보여 주고 내가 고른 차량만 정기 조회·동기화해 줘. 두 주기는 기본 하루 한 번으로 하고 위치 기록은 내가 직접 켠 차량만 허용해 줘. 즉시 제어는 매번, 공조·충전 예약은 등록 시 명시적 승인을 받아 줘.

## 1. 기존 설치 확인

뮤즈는 ZIP을 프로그램 전용 폴더에 풀고 그 위치에서 먼저 실행한다. Node.js 24.x와 내장 SQLite가 필요하다.

```sh
node bin/nva.js doctor
```

사용자 한 명의 전용 영구 폴더를 선택한다. 아래 경로를 실제 물리적 절대 경로로 바꾼다. 업데이트 시 이전 NVA_MUSE_DATA_ROOT와 보관 키를 그대로 사용한다. 이전 설치에서 차량 키를 이미 등록했다면 기존 vehicle-signing.pem이 있는 경로인지 먼저 확인한다. 키가 사라졌다면 새 키를 만들어 기존 사이트에 덮어쓰기 전에 복구부터 진행한다.

```sh
NVA_CLI="/absolute/path/to/naalab-vehicle-agent/scripts/muse-cli.sh"
export NVA_MUSE_DATA_ROOT="/absolute/persistent/private/vehicle-data"
sh scripts/install.sh
sh "$NVA_CLI" demo vehicles
sh "$NVA_CLI" demo logs --vehicle demo-model3
```

### Cloudflare MCP 연결 및 이름 확인

뮤즈에서 [공식 Cloudflare API MCP](https://github.com/cloudflare/mcp#static-asset-uploads) 서버 `https://mcp.cloudflare.com/mcp`에 OAuth로 연결한다. 대상 계정의 Pages 편집과 D1 편집을 승인한다. 업데이트는 Pages 편집과 D1 조회가 필요하다. `whoami`와 계정 조회로 실제 계정을 확인하고 여러 계정이면 사용자가 고른 계정의 32자리 ID를 사용한다. 단순 문서 검색 서버로는 배포할 수 없다. 별도 Cloudflare API 토큰을 발급하거나 VM에 저장하지 않는다.

- **신규**는 빈 전용 경로에서 시작한다. 무작위 이름 `nd-<16자리 ID>`, `nd-db-<같은 ID>`를 한 번 만들고 `cloudflare.json`에 저장한다. 재시도할 때 같은 계정과 경로를 사용한다.
- **업데이트**는 `sh "$NVA_CLI" pages names`로 기존 이름을 확인한다. 구버전에 이름이 없을 때만 현재 운영 중인 프로젝트와 Production의 DB 바인딩에 연결된 실제 D1 이름, 운영 호스트를 확인한 후 `sh "$NVA_CLI" pages adopt "$PROJECT" "$D1_NAME" "$DOMAIN"`을 한 번 실행한다. 식별이 어렵거나 기존 키가 없으면 중단한다. `mcp-new`로 대체하지 않는다.


## 2. 개인 Cloudflare 프로젝트와 Tesla 앱

### 뮤즈가 수행할 배포

아래에서 설치 유형에 맞는 **한 줄만** 실행한다. ACCOUNT_ID는 선택한 계정 ID다. 명령은 우선 VM에서 배포 입력을 만든다. 실제 Cloudflare 작업은 이어서 뮤즈가 MCP를 호출할 때 진행된다.

```sh
sh "$NVA_CLI" pages mcp-new "$ACCOUNT_ID"
sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID"
```

1. 뮤즈는 `steps`의 첫 번째 JSON 파일을 객체로 읽어 연결된 Cloudflare MCP의 `execute` 인수로 그대로 전달한다. 파일 경로 문자열이나 채팅 복사로 대체하지 않는다. 신규는 없는 Pages Direct Upload 프로젝트와 D1을 생성하고 Production에 `DB`를 연결한다. 업데이트는 도메인과 바인딩을 대조하고 기존 리소스·비밀 설정을 유지한다. `verified: true`일 때만 계속한다.
2. 두 번째 파일을 같은 방식으로 `execute`에 전달한다. 서버 안에서 일회성 업로드 자격증명을 받아 정적 파일, 헤더, Worker 번들을 운영 브랜치에 배포한다. 응답으로 받은 배포 ID로 아래 명령을 실행하고 출력 JSON을 다시 `execute`에 전달한다. `ready: true`를 확인한다. 진행 중이면 상태만 다시 조회한다. 응답이 끊기면 대시보드에서 배포 상태부터 확인한다.

```sh
sh "$NVA_CLI" pages mcp-status "$ACCOUNT_ID" "$DEPLOYMENT_ID"
# 최초 배포는 check-release, 기존 사이트 업데이트는 check-update
sh "$NVA_CLI" pages check-update "$DOMAIN"
```

DOMAIN은 `cloudflare.domain` 호스트명이다. `published_key_matches: true`를 확인한다. 실제 도메인이나 바인딩이 다르면 중단한다. 배포 입력과 VM 데이터 폴더는 Git에 넣지 않는다.

**선택적 자동 실행** — 뮤즈가 인증된 Cloudflare MCP의 execute를 호출하는 전용 실행 파일을 제공하는 경우에만 그 절대 경로를 `NVA_CF_MCP_EXECUTE`로 지정하고 위 신규 또는 업데이트 명령 끝에 `--run`을 붙인다. 이 인터페이스는 표준입력으로 인수 JSON 하나를 받고 표준출력으로 결과 JSON 하나를 반환해야 한다. 프로그램이 두 단계와 상태 확인을 순서대로 호출한다. 이 변수는 패키지의 선택적 연동 규약이다. 뮤즈에 해당 기능이 있는지는 검증되지 않았다.

MCP를 실행할 수 없다면 실패한 단계를 알리고 중단한다. 별도 API 토큰을 요구하거나 검증을 생략한 직접 배포로 전환하지 않는다.

### 휴대폰에서 최초 설정

신규 설치에서 비밀 설정 전에는 사이트에 설정 필요 화면이 나올 수 있다. 기존 설치는 설정이 정상이라면 이 단계를 건너뛴다. 개인 Tesla 앱의 Allowed Origin과 Redirect URI에 `cloudflare.origin`과 `cloudflare.redirect_uri`를 사용한다. Authorization Code 및 Machine-to-Machine, 차량 정보 조회 권한을 설정하고 지역과 결제 한도를 확인한다. 휴대폰에서 **Cloudflare → 해당 프로젝트 → Settings → Variables and Secrets → Production**으로 이동해 다음 값을 직접 저장한다.

|이름|종류|값|
|---|---|---|
|NVA_DOMAIN|변수|cloudflare.domain 값만 입력|
|NVA_REGION|변수|한국은 na, 유럽은 eu|
|NVA_CLIENT_ID|Secret|개인 Tesla 앱의 Client ID|
|NVA_CLIENT_SECRET|Secret|같은 앱의 Client Secret|
|SETUP_PASSWORD|Secret|비밀번호 관리자로 생성한 별도 난수 암호 20자 이상. 휴대폰 연결 화면과 기록 열람에 사용|
|NVA_PASSKEYS|변수 · 선택|생략하면 사용자가 등록 여부를 선택한다. off로 지정하면 비밀번호만 사용할 수 있다.|

설정을 저장한 후 같은 계정으로 `pages mcp-update`를 실행하고 위 두 단계와 상태·공개 키 확인을 반복한다. 이후 `https://<DOMAIN>/dashboard`에 로그인 화면이 표시되는지 확인한다. 인증 전에는 차량 정보나 JSON을 열람할 수 없어야 한다.

### 로그인 및 기기 관리

1. 기존 0.2.x 사용자는 같은 VM 데이터 폴더, D1, 도메인, 기존 비밀 설정을 사용해 위의 `pages mcp-update`와 MCP 배포를 다시 진행한다. 초기 설치와 업데이트 모두 배포 후 개인 사이트의 루트 주소 또는 `/dashboard`에 접속한다. 비밀번호는 휴대폰에서 직접 입력한다. 로그인 세션은 최대 24시간이며 로그아웃하면 즉시 종료된다. VM의 서명 업로드와 Tesla 연결은 독립적으로 유지된다.
2. **비밀번호만 사용**하려면 등록을 생략한다. **패스키 사용**을 원하면 로그인 후 **로그인 설정 · 패스키 → 관리자 비밀번호 확인 → 이 기기에 패스키 등록**을 선택하고 휴대폰의 생체인증 또는 기기 잠금으로 승인한다. 다음 로그인부터 비밀번호와 패스키 중에서 선택한다. 패스키 미지원 브라우저는 비밀번호로 로그인한다.
3. 개인 사이트마다 패스키 한 개를 등록할 수 있다. **로그인 설정 → 패스키 해제**에서 비밀번호를 확인한 후 새 패스키를 등록할 수 있다. 해제하면 기존 패스키 세션도 종료된다. Cloudflare에서 `NVA_PASSKEYS=off` 후 재배포하면 사용을 일시 중지한다. 등록 해제는 설정 화면에서 수행한다.
4. 동일 접속 IP에서 연속 인증 실패 5회 시 15분간 제한한다. 로그인과 Tesla 연결 화면의 관리자 암호 확인에 공통 적용한다. 비밀번호를 변경하려면 Cloudflare의 `SETUP_PASSWORD`를 수정하고 재배포한다. 기존 세션과 패스키는 새 암호에서 사용할 수 없으므로 다시 로그인하고 필요하면 패스키를 등록한다.
5. 시크릿 창에서 로그인 화면이 표시되는지 확인한다. 직접 로그인 후 차량 변경·JSON 다운로드·로그아웃을 확인한다. 비밀번호와 브라우저 쿠키는 뮤즈에 전달하지 않는다. 이전 버전에서 연결과 예약이 정상이라면 3절의 재인증은 생략한다.

## 3. 휴대폰에서 승인하고 VM에서 수령하기

위 VM 보관 키 설정을 완료하고 `ready: true`를 확인한 뒤 진행한다.

```sh
sh "$NVA_CLI" live auth mobile-start "$DOMAIN"
```

뮤즈가 반환한 개인 링크를 10분 이내에 같은 휴대폰 브라우저에서 연다. 새 링크를 발급하면 VM은 가장 최근 요청만 수령한다. 사이트 주소, 지역, 요청 권한을 확인하고 관리자 비밀번호를 다시 입력한다. Tesla 계정 비밀번호는 Tesla 로그인 화면에만 입력한다.

- 보통 **등록 키 확인 후 Tesla 로그인**을 선택한다. 앞선 403은 미등록의 확정 증거가 아니다. 실패 화면의 단계, HTTP 상태, 표시되는 txid로 원인을 확인한다.
- 최초 등록 요청을 보내지 않은 앱과 지역이라면 **처음 파트너 등록을 하시나요?**를 열고 등록을 선택한다. 등록 POST 후 같은 파트너 토큰으로 키를 대조한다. 등록 성공 후 조회만 실패했다면 새 링크에서 조회만 실행한다.
- Tesla 로그인과 권한 승인을 마치면 5분 안에 뮤즈에 **인증 결과 받아 줘**라고 한다. 콜백 주소를 공유하지 않는다.

```sh
sh "$NVA_CLI" live auth mobile-receive
sh "$NVA_CLI" live auth status
```

VM이 외부 HTTPS 요청으로 한 번 수령한다. 수령 시 D1에서 암호문을 삭제한다. 미수령 암호문은 5분 뒤 조회가 차단되고 다음 연결 요청 때 정리된다. 수령 중 연결이 끊겨 결과를 잃었으면 상태를 먼저 확인하고 새 링크로 다시 승인한다. VM 외부 접속용 포트는 필요 없다. 연동 후 Tesla 조회와 토큰 갱신은 VM이 직접 수행한다. 재연결 또는 로그아웃 시 기존 예약을 해제하며 개인 주기 설정은 유지한다.

## 4. 뮤즈에서 조회 및 업로드 주기 변경

기본값은 **조회 24시간, 업로드 24시간**이다. 두 설정은 독립적으로 60~43,200분 범위의 정수로 저장된다. 60분 미만이면 기존 설정을 유지한다. 뮤즈는 사용자 문장을 다음 CLI로 변환한다.

|사용자 요청|뮤즈에서 실행할 명령|
|---|---|
|기본 조회를 2시간마다로 바꿔 줘| `sh "$NVA_CLI" live schedule defaults --read-minutes 120` |
|업로드만 6시간마다로 바꿔 줘| `sh "$NVA_CLI" live schedule defaults --sync-minutes 360` |
|둘 다 하루 한 번으로 돌려 줘| `sh "$NVA_CLI" live schedule defaults --read-minutes 1440 --sync-minutes 1440` |
|현재 주기와 마지막 결과 보여 줘| `sh "$NVA_CLI" live schedule status` |
|정기 조회와 업로드를 멈춰 줘| `sh "$NVA_CLI" live schedule stop` |

변경한 기본값은 진행 중인 예약에도 반영되며, 생략한 주기는 보존한다. 설정 변경만으로 중지된 예약을 켜지 않는다. 최초 연결 후 차량 이름과 VIN 끝 6자리로 사용자가 지정한 차량을 확인한다.

```sh
sh "$NVA_CLI" live vehicles --refresh
sh "$NVA_CLI" live select --vehicle VEHICLE_ID
sh "$NVA_CLI" live schedule set --vehicle VEHICLE_ID
sh "$NVA_CLI" live schedule tick
sh "$NVA_CLI" live schedule status
```

**실제 예약** — 뮤즈가 공식 지원하는 VM 예약 기능에 동일한 절대 경로와 기존 보관 키 방식을 사용해 `sh "$NVA_CLI" live schedule tick` 하나를 등록한다. 변수는 예약 실행 환경에도 지정한다. 두 주기가 24시간이면 하루 한 번으로 충분하다. 변경하면 두 주기의 최대공약수 간격 또는 더 세밀한 분 단위 타이머로 조정한다. tick은 기한이 된 작업만 수행한다. 일찍 호출해도 Tesla와 Pages에는 주기 전 요청을 보내지 않는다. VM이 중단되면 재개 후 한 번만 처리한다. 호스트가 예약 실행이나 비밀 주입을 지원하지 않으면 설정 저장과 실제 자동 실행을 구분해 보고한다. 조회 중지 후에도 제어 예약이 남아 있으면 호스트 작업을 유지한다.

**오프라인 조회와 변경 기록** · 기본 조회는 VM에 있는 마지막 상태만 읽는다. 사용자가 새 조회를 요청하거나 선택 차량의 수집 시간이 되면 온라인은 실시간 조회를 사용하고, 오프라인·절전 차량은 [Tesla 마지막 보고 데이터](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints)의 `vehicle_data_cached`를 조회한다. 실시간 요청 중 HTTP 408이 발생해도 예산이 허용하면 캐시를 한 번 조회한다. 잠든 차를 깨우지 않는다.

`tesla_cached`는 수 시간 전 보고일 수 있다. 뮤즈는 `field_times`에서 해당 항목의 시각을 확인해 함께 안내한다. 누락된 항목은 VM의 마지막 값을 유지하며 오래된 항목은 최신 값에 덮어쓰지 않는다. 캐시가 없거나 지원되지 않는 경우(404·412)에는 `last_collected_snapshot`을 반환한다. VM에도 기록이 없으면 미확인으로 표시한다. 인증·권한 오류는 그대로 보고한다. 캐시 호출도 사용량에 반영하며 상세 조회와 같은 단가로 추정한다.

온라인·오프라인 모두 최초 기록 이후 배터리 잔량, 충전 상태·충전량, 누적 거리(표시 km), 허용한 위치나 차량명·위치 설정 등 Pages 기록 항목이 달라질 때만 대기열에 추가한다. 시각만 바뀌면 업로드하지 않는다. 오프라인 캐시에는 위치가 없으므로 이전 좌표를 복사하지 않는다. 일반 상태의 변경만으로는 Pages 이력에 추가하지 않는다. 기존 전송 실패분은 새 변화가 없어도 동기화 주기에 재시도한다.

미전송 기록을 오래된 순으로 최대 500건씩 나눠 전송한다. 실패한 업로드는 다음 업로드 주기에 다시 시도한다. 저장된 상태 조회는 `live snapshot --vehicle VEHICLE_ID`, 명시적 최신 조회는 여기에 `--refresh`를 추가한다. 사용자가 즉시 동기화를 요청하면 `live sync --vehicle VEHICLE_ID`를 쓴다. 이 수동 명령은 예약 주기와 별개다.

### 이번 달 Tesla API 사용량

로그인 후 차량 기록 화면에서 전체 차량의 요청 수와 할인 전 비용, 월 $10 할인 적용 후 예상 청구액, 남은 할인액과 조회 가능 횟수 추정치를 확인한다. 한국 시각 기준 매월 1일부터 집계한다. 0.4.1 설치 전 기록과 다른 앱 사용량은 포함하지 않는다. 첫 동기화 전에는 대기 상태로 표시한다.

성공적으로 조회한 변경 기록이 대기 중일 때만 차량별 동기화를 진행한다. 이전 전송에 실패한 기록도 대기열에 남아 재시도한다. 한 대 이상 기록이 저장된 경우에만 사용량을 한 번 보낸다. 대기 기록이 없으면 수동 동기화도 전송하지 않는다. Pages는 마지막 동기화 시점의 추정치이며 VM은 동기화와 무관하게 최신 집계로 알림과 차단을 처리한다. `live budget status`로 로컬 상태를 확인한다.


[공식 단가](https://developer.tesla.com/en_US/)에 따라 상세 조회와 목록 조회를 각각 $0.002로 가정하고 명령 도구 실행 시도는 $0.001로 추정한다. 4xx를 포함하고 5xx와 응답 미확인 건은 비용에서 제외한다. 실제 목록 과금 분류, 명령 도구 내부 요청, 과금 시각 및 반올림에 따라 차이가 날 수 있다. 실제 청구와 한도는 [Tesla의 Billing and Usage 안내](https://developer.tesla.com/docs/fleet-api/billing-and-limits)를 참고한다.

### 뮤즈 알림과 초과 사용 승인

브라우저의 언어 우선순위에 따라 개인 Pages가 한국어 또는 영어로 표시된다. 둘 다 없으면 영어로 표시한다. 차량 이름과 기록 값은 번역하지 않는다. VM과 Pages를 함께 업데이트한다.

- VM이 이번 달 예상 사용액 $8 이상에서 경고한다. 잔액이 다음 조회 비용 $0.002보다 작으면 정기 조회와 유료 새로고침을 중지한다. 캐시와 D1 요약은 계속 볼 수 있다. 기존 호스트 예약은 유지한다. 한국 시각으로 다음 달 첫 예약 실행에서 주기가 도래한 작업만 재개한다. 중지한 예약을 자동으로 켜지는 않는다.
- 뮤즈는 예약 실행 결과의 `budget.notification`이 있으면 개인 대화에 해당 문구를 전달한다. 수동 조회와 오류 결과도 확인한다. 알림 ID로 중복을 방지한다. 전송에 성공한 뒤에만 `sh "$NVA_CLI" live budget ack NOTICE_ID`를 실행한다. 알림 확인은 유료 사용 승인이 아니다. 뮤즈가 예약 결과를 전달하지 못하면 이 제한을 보고하고 `live budget status`에서 보류된 알림을 확인한다.
- 호스트가 신뢰할 수 있는 알림 전용 실행 파일을 제공한다면 그 절대 경로를 `NVA_MUSE_NOTIFY`로 지정할 수 있다. 표준입력으로 id, month, stage, requires_decision, message를 포함한 JSON을 받는다. 실제 전달 후 표준출력에 `{"delivered":"해당 알림 ID"}`를 반환하면 CLI가 확인 처리한다. 이 규약은 패키지의 선택적 연동 방식이다. 뮤즈의 실제 지원 여부는 설치 시 확인한다.
- 한도 도달 시 사용자에게 추가 요금이 발생할 수 있음을 안내하고 **이번 달 말까지 초과 사용을 허용할지** 묻는다. 무응답은 중지 유지다. 사용자 본인이 명시적으로 동의한 뒤에만 `sh "$NVA_CLI" live budget allow YYYY-MM --user-confirmed`를 실행한다. YYYY-MM은 `live budget status`에 표시된 이번 달이다. 승인하면 남은 기간에 이 패키지의 비용 차단이 해제되며 추가 상한은 없다. Tesla 자체 결제 한도는 변경하지 않는다. 거절 또는 승인 취소 시 `sh "$NVA_CLI" live budget pause YYYY-MM`을 사용한다. 차량 제어에는 매번 별도 확인이 필요하다.

### 개인 D1 요약 조회

1. 신규 설치는 Tesla 연결을 마치고, 업데이트는 기존 VM과 같은 Pages 프로젝트에 0.6.2을 배포한다. 연결된 차량은 Pages에서 별도 허용 절차 없이 요약할 수 있다. 이전 버전의 차량별 허용·차단 설정은 적용되지 않는다. 웹 화면과 JSON 다운로드는 계속 로그인이 필요하다.
2. 뮤즈에 “이번 달 모델 Y 기록 요약해 줘”라고 요청한다. 뮤즈는 캐시에서 차량을 식별하고 `sh "$NVA_CLI" live summary --vehicle VEHICLE_ID`를 실행한다. 기간을 정하려면 `--from 2026-01-01 --to 2026-01-31`을 덧붙인다. 한국 시각 기준 양 끝 날짜를 포함해 최대 366일이며 기본은 이달 1일부터 오늘까지다. 여러 차량이면 사용자가 요청한 차량별로 실행한다.
3. 기간, 표본 수, 첫·마지막 관측 시각, 계기판 거리 차이, 배터리 시작·종료·최저·최고, 충전 중 관측 횟수를 정리한다. 자료가 부족하면 미확인으로 표시한다. 관측 횟수를 실제 충전 횟수로 해석하지 않는다. 동기화 전 기록, 좌표, VIN과 원본 로그는 반환하지 않는다. Tesla API를 호출하지 않는다.

설치 시 생성한 개인 VM 서명 키가 요청에 서명한다. 차량 식별 코드와 기간, 대상 도메인을 포함한 서명을 검증하고 요청은 60초 이내 한 번만 허용한다. 403이면 배포 버전, 도메인, 서명 키와 VM 시각을 확인한다. VM이 침해되면 연결된 모든 차량의 요약이 노출될 수 있다. 이 기능은 Cloudflare 관리 권한 없이 작동한다. 뮤즈에 직접 D1 읽기 권한이 남아 있으면 원본 접근이 가능하므로 배포 이후 불필요한 관리 권한은 해제한다. 개인 키와 VM 백업을 보호한다. 뮤즈 대화에 표시된 요약은 해당 서비스의 보관 정책을 따른다.

## 5. 기록과 제어

**기록 보유기간**은 개인 Pages 로그인 후 차량 기록 → 기록 보유기간에서 **1년 · 5년 · 무제한** 중 선택한다. 기본값은 무제한이며 모든 차량에 적용된다. 확인란을 선택하고 저장하면 한국 시각 기준 만료된 D1 기록을 즉시 정리한다. 이후에는 동기화 또는 로그인 후 기록 조회 때 정리한다. 별도의 타이머는 없다. 기간을 늘려도 이미 삭제된 기록은 복구되지 않는다. 무제한은 기간에 따른 삭제가 없다는 뜻이며 D1 용량 및 요금 한도는 적용된다.

**기록 저장소는 개인 Cloudflare D1**이다. Pages는 화면과 서명 검증을 담당한다. VM은 전송 대기 로그만 보관하고 D1 처리 결과가 해당 전송분과 일치하면 그 로그를 삭제한다. 기간이 이미 지난 미전송분은 D1에 저장하지 않고 만료 건수로 확인한 뒤 정리한다. 응답이 없거나 다르면 VM에 남겨 재시도한다. 최신 상태 조회용으로 좌표를 제외한 마지막 상태 하나와 설정·인증 정보는 유지한다. VM의 logs와 export는 대기 중인 기록만 보여 준다. 전체 보관 이력은 Pages의 JSON 저장을 사용한다. 기존 D1 기록은 첫 조회나 동기화 때 이전된다.

휴대폰에서 개인 Pages 주소로 접속해 비밀번호 또는 등록한 패스키로 로그인한다. 동기화된 차량의 Tesla 표시 이름을 선택한 뒤 **기록 보기** 또는 **JSON 저장**을 누른다. 이름이 같거나 비어 있으면 뮤즈의 `pages_code`로 구별한다. 변경된 이름은 다음 동기화에 반영한다. 0.2.0에서 올린 차량 식별 정보 없는 데이터는 ‘기존 기록 · 차량 미지정’으로 보존한다. 업그레이드 시 기존 데이터 경로에서 `pages mcp-update`로 기존 Pages 프로젝트에 먼저 재배포한 후 각 차량을 동기화한다.

- “모델 Y를 기본으로 선택해 줘”는 `live select --vehicle ID`로 실행한다. 기본 차량은 조회·로그·내보내기·수동 동기화에 사용한다. 예약 대상 변경과 제어는 별도로 차량을 명시한다.
- “두 대 모두 수집해 줘”는 `live schedule set --vehicles ID1,ID2`로 전체 예약 대상을 지정한다. 개인 주기를 함께 사용하며 온라인 차량만 별도로 조회한다. 한 대만 선택할 때는 `--vehicle ID`를 사용한다. 차량별 기록을 D1에 누적하고 월별 컨디션 차트와 함께 조회 표에 최근 24건을 표시한다.
- “모델 Y만 위치 기록 켜 줘”는 선택한 차량에 `live location on --vehicle ID`를 실행한다. Tesla 앱에서 Vehicle Location 권한을 활성화한 뒤 모바일 인증을 다시 진행하고, 차량 목록을 갱신해 기존 예약 대상을 다시 설정한다. 이전에 켠 다른 차량을 제외하려면 각각 `live location off --vehicle ID`를 실행한다. 실제 좌표는 Tesla에서 허용하고 응답에 제공할 때만 수집한다. 위치 기록은 조회 시점의 관측값이며 차량에 위치 공유 표시가 나타날 수 있다.
- 위치를 끄면 새 좌표 수집을 멈춘다. 다음 동기화 성공 시 해당 차량의 기존 D1 좌표도 지운다. 대기 기록이 없으면 다음 변경 기록의 동기화까지 기존 좌표가 남는다. 개인 D1에는 표시 이름과 가명 코드, 시각, 잔량, 충전 상태·충전량, 누적 거리 및 허용한 차량의 좌표가 저장된다. D1 관리자도 이 정보를 볼 수 있다. 로그아웃 후에도 유지되며 삭제 시에는 예약 중지 후 D1의 samples, old_months, car_names, car_specs와 이전 history, car_history 레코드의 범위를 확인한다.
- **배터리 컨디션**은 차량을 선택한 후 **출고 용량 설정**에서 해당 연식·트림의 출고 시 사용 가능 용량(kWh)을 입력하면 표시된다. 최근 12개월 중 유효한 기록이 있는 달만 순서대로 연결한다. 각 충전 구간의 마지막 관측 시각(KST)이 속한 달의 환산 용량 중앙값을 출고 용량으로 나눈 추정 비율이다. D1에서 동기화 구간에 걸친 기록을 합산한다. 충전량과 잔량이 함께 기록되고 잔량이 20%p 이상 증가한 구간이 필요하다. 충전 손실 등으로 100%를 넘을 수 있으며 공식 배터리 진단 수치와 다를 수 있다.


[Cloudflare Pages 고급 모드](https://developers.cloudflare.com/pages/functions/advanced-mode/) · [D1 및 Secret 설정](https://developers.cloudflare.com/pages/functions/bindings/) · [Tesla 파트너 등록](https://developer.tesla.com/docs/fleet-api/endpoints/partner-endpoints) · [Tesla OAuth](https://developer.tesla.com/docs/fleet-api/authentication/third-party-tokens)

## 차량 제어와 경로 전송

기본은 꺼짐이다. 사용자가 요청하고 호스트가 실제 승인을 강제할 때만 `NVA_ENABLE_COMMANDS=1`을 설정한다. `NVA_CONTROL_VEHICLES`에 사용자가 고른 차량 ID를 쉼표로 구분해 넣는다. 새 제어에는 필수이며 지정하면 기존 명령도 이 목록으로 제한한다. Tesla 차량·충전 제어 동의가 없으면 모바일 인증을 갱신한다. 재인증·로그아웃은 제어 예약을 취소하므로 먼저 알리고 재인증 후 조회 설정도 확인한다. Pages 로그인 패스키는 그대로이며 차량 명령을 위해 추가로 요청하지 않는다.

아래 명령은 모두 `sh "$NVA_CLI" live` 뒤에 붙인다. ID와 KEY 등은 실제 식별자로 바꾼다. 같은 요청에는 같은 KEY를 유지한다. 셸 문자열에 사용자 입력을 붙이지 말고 인수로 전달한다.

- `command capability --vehicle ID`로 차량별 [서명 요구 사항](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints#fleet-status)을 확인한다. 연식으로 추정하지 않는다. 서명이 필요하면 해당 앱의 가상키를 페어링하고 공식 [tesla-control](https://github.com/teslamotors/vehicle-command)과 기존 vehicle-signing.pem의 절대 경로를 각각 `NVA_CONTROL_BIN`, `NVA_COMMAND_KEY_FILE`에 지정한다. 키 권한은 600이다. 미확인·페어링 오류 시 우회하지 않는다. 서명이 불필요한 차량과 내비 전송은 Fleet API를 사용한다.
- `command request --vehicle ID --command NAME --key KEY`로 요청한다. 문 잠금·해제는 door_lock, door_unlock이며 앞·뒤 트렁크 열기는 frunk_open, trunk_open이다. 공조 시작·종료는 auto_conditioning_start, auto_conditioning_stop이고 충전은 charge_start, charge_stop이다. set_temps는 `--value 22.5`처럼 양쪽 온도를 15~28°C 사이 0.5°C 단위로 지정한다. 공조 시작은 별도다. set_charge_limit는 `--value 80`처럼 50~100% 정수로 지정한다.
- 차량 이름·VIN 끝 6자리, 동작·값 또는 전체 경로, 5분 승인 만료 시각을 보여준다. 명시적으로 확인받은 뒤에만 `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`를 실행한다. 승인 전 변경 시 `command cancel REQUEST_ID` 후 새 KEY로 다시 요청한다. 이전 버전의 보류 요청도 다시 승인받는다. `command history --vehicle ID`로 확인한다. unknown, executing, completed는 재전송하지 않는다. 차량을 자동으로 깨우지 않는다.

### 말한 순서대로 경유지 넣기

“서울역” → “대전역도” → “마지막은 부산역”이면 **서울역 → 대전역 → 부산역**으로 보여준다. 앞의 두 곳이 경유지다. 출발지로 명시한 곳은 경유지에 넣지 않는다. “중간에 천안아산역도”처럼 위치가 불분명하면 어느 구간인지 묻는다. “부산역 가는 길에 대전역 들러”는 대전역을 부산역 앞에 넣는다. 순서를 최적화하거나 한 곳씩 전송하지 않는다.

**기본은 뮤즈 좌표 검색이다.** 사용자가 허용한 뮤즈 지도 검색에서 각 지점의 위도·경도(WGS84 십진수)를 확인한다. 별도 Google 키나 route search는 필요 없다. 이름·주소·출입구가 모호하면 먼저 후보를 확인받고 좌표를 추측하지 않는다. 주소가 없으면 위치명과 좌표로 사용자가 확인할 수 있어야 한다.

- 한 곳은 `command request --vehicle ID --command navigate --destination "확인한 장소명과 주소" --lat LAT --lon LON --key KEY`를 쓴다. LAT와 LON을 실제 검색 숫자로 바꾼다. 음수는 `--lon=-122.4` 형식으로 쓴다.
- 여러 곳은 순서대로 `route add --vehicle ID --destination "장소명" --lat LAT --lon LON`을 쓴다. 기존 초안은 `route resolve --vehicle ID --index 1 --lat LAT --lon LON`으로 확정한다. `route show --vehicle ID`로 순서를 확인하고 `route request --vehicle ID --key KEY`로 고정한다. 좌표와 장소 ID를 한 경로에 섞지 않는다.
- 차량·순서·장소명·주소(있는 경우)·좌표·만료 시각을 보여주고 전체 경로를 한 번 승인받는다. [Tesla GPS 전송](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-commands#navigation-gps-request)은 지점 수만큼 명령을 사용하며 일부만 반영될 수 있음을 승인 전에 고지한다. 실패·시간 초과 시 차량에서 확인하고 자동 재시도나 방식 전환을 하지 않는다. 실차 동작은 미검증이다.

**선택 사항 — Google Maps 장소 ID 방식**

1. 단일 목적지도 먼저 아래 검색 절차를 거친다. 검색 후 `command request --vehicle ID --command navigate --destination "확인된 지점명과 주소" --place-id PLACE_ID --key KEY`로 만든다. 여러 메시지로 이어지면 장소마다 `route add --vehicle ID --destination "서울역"`을 실행한다. 기본은 끝에 추가하고 `--index 2`는 두 번째에 삽입한다. `route show --vehicle ID`, `route remove --vehicle ID --index 2`, `route clear --vehicle ID`로 확인·삭제·초기화한다. 새 경로와 이어 말하기를 구분한다. 실사용 초안은 차량별로 VM에 암호화하며 마지막 편집 후 30분까지 유효하다. 패키지 상한은 20곳이다.
2. [Tesla 장소 ID 전송](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-commands#navigation-waypoints-request)을 사용한다. 단일 목적지도 Google Maps 장소 ID를 확인한다. 사용자가 허용한 지도 커넥터로 확인하거나 비공개로 설정된 `NVA_GOOGLE_PLACES_KEY`가 있으면 `route search --destination "서울역"`을 사용한다. [Google Places 검색](https://developers.google.com/maps/documentation/places/web-service/text-search)은 검색어가 Google로 전송되고 비용이 발생할 수 있으므로 사전 동의를 받는다. no_match면 상세 주소를 묻고 choose_candidate면 지점명과 주소를 번호로 보여주고 사용자가 선택할 때까지 요청을 만들지 않는다. review_candidate도 입력과 어긋나면 먼저 확인한다. 일치하면 최종 승인 화면에 주소를 함께 표시한다. 단일 refId 전송은 실차 미검증이며 실패해도 텍스트로 재전송하지 않는다. ID를 추측하거나 다른 지도 서비스 ID로 대체하지 않는다. 검색 수단이 없으면 초안에서 멈춘다.
3. 추가할 때 `--place-id PLACE_ID`를 주거나 `route resolve --vehicle ID --index 1 --place-id PLACE_ID --destination "확인된 장소와 주소"`로 각 지점을 확정한다. `route request --vehicle ID --key KEY`로 전체 경로를 고정하고 위의 즉시 승인 절차를 따른다. 초안 변경은 이미 만든 요청을 바꾸지 않는다. 변경 전 요청을 취소한다. 전송 후에는 기존 차량 안내에 직접 삽입하지 않고 새 전체 경로를 다시 확인받는다. 경로와 검색 결과는 개인 대화에서만 다룬다.

### 공조·충전만 예약

- `reservation request --vehicle ID --command auto_conditioning_start --time 07:30 --days 1,2,3,4,5 --key KEY`는 평일 반복이다. 한국 시각, 월요일 1~일요일 7이다. 한 번만 실행하려면 시간과 요일 대신 `--at 2027-01-15T07:30`처럼 미래 시각을 쓴다. 위 공조·충전 6개 명령만 가능하다. 설정 명령에는 같은 값 범위를 적용한다.
- 차량·동작·값·한국 시각·반복 요일과 취소 전까지 반복됨을 알리고 5분 내 최초 승인 후에만 `reservation approve PLAN_ID --confirm FINGERPRINT --user-confirmed`를 실행한다. 실행 때 다시 묻지 않는다. `reservation list`로 확인하고 `reservation cancel PLAN_ID`로 취소한다. 변경은 취소 후 새로 승인받는다.
- 기존 단일 `schedule tick` 작업을 1분 간격으로 조정한다. 예약 환경에도 같은 설정이 필요하다. 조회·동기화 주기는 별도로 유지한다. `schedule stop`은 조회·동기화만 중지한다. 호스트가 지원하지 않으면 자동 실행 불가를 알린다. 5분 이상 늦은 회차는 건너뛴다. 실행 중 중단되거나 결과가 불확실하면 paused 상태에서 실제 차량을 확인하고 재등록 여부를 묻는다. 제어 예약과 즉시 제어 모두 실제 차량·뮤즈에서 별도 검증이 필요하다.
