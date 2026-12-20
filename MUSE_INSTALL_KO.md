# naalab-tdrive · 뮤즈 및 다른 AI VM 설치 안내 · 0.6.22

**[AI 설치 및 업데이트 · AI setup and updates](AI_INSTALL.md)** — `node bin/nva.js doctor` → `sh install.sh --detect`. AI가 로컬 stdio 등록을 지원하면 점검과 설치에 `--stdio`를 추가합니다. 신규 설치 기본값은 CLI입니다. For local MCP hosts, pass `--stdio` on detection and installation. After activation register and verify the returned MCP entry in the host. Keep the existing mode on updates.

**모든 AI 설치에는 개인 Cloudflare Pages와 D1이 필수입니다.** 단독 설치를 제안하지 않습니다. 연결이 없으면 OAuth 연결을 안내하고 멈춥니다. 데모와 ZIP 준비는 설치 완료가 아닙니다. 개인 사이트 없이는 이 패키지의 휴대폰 인증, 기록 동기화, 대시보드·CSV, D1 요약, 사양 편집과 Radar 통계 참여를 사용할 수 없습니다.

**Cloudflare 배포 호출 한도** — 신규 설치는 첫 사이트 생성과 Secret 저장 후 배포에 각각 한 번, 일반 업데이트는 한 번과 필요시 상태 확인 한 번까지 사용합니다. 한 작업에서 세 번째 호출을 자동 요청하지 않습니다. 이 한도는 패키지의 MCP `execute` 호출 기준입니다. 호스트 승인 화면 수, 최초 OAuth 연결, 직접 입력하는 Secret과 Tesla 인증은 별개입니다. 기존 계정과 연결을 재사용하고 별도 계정 조회를 반복하지 않습니다.

[개인·조직 내부 사용 무료](LICENSE.md) · 재배포·판매·재라이선스 금지

`https://github.com/naalab-dev/naalab-tdrive.git`

기존 `naalab-drive` 설치는 원래 경로를 유지합니다. 이름 변경 후 첫 업데이트는 새 저장소를 임시로 복제해 그 안의 `install.sh`로 진행합니다.

[뮤즈 설치 가이드](agent.md) · [English](MUSE_INSTALL_EN.md)

## Git 주소로 시작하는 대화형 설치

AI는 이 저장소 주소만 전달받아도 아래 순서로 안내합니다. 사용자의 언어로 **지금 할 일 하나, 열어야 할 주소, 완료 후 보낼 짧은 답변**만 보여 주세요. 사용자가 직접 조작해야 하는 단계에서 멈추고, 답변 후 실제 상태를 확인한 뒤 이어갑니다. 무응답은 승인이 아닙니다. 중단 후에는 기존 설치와 마지막으로 확인된 단계부터 재개합니다.

### 1. 설치 유형과 Cloudflare 권한

[agent.md](agent.md)의 사전 점검을 수행합니다. 기존 VM·ZIP·이전 이름의 설치와 진행 중인 배포를 먼저 찾습니다. 신규라면 개인 Pages와 D1 생성 및 외부 서비스 사용에 따른 비용 가능성을 설명합니다. 주소만 받았을 때는 사용자에게 계획을 알리고 개인 계정 변경 전에 설치 의사를 확인합니다. 이미 요청한 작업은 다시 묻지 않습니다.

> 개인 Cloudflare에 차량 기록 사이트를 만들겠습니다. 뮤즈에서 Cloudflare 연결을 열고 본인 계정의 Pages 편집과 D1 편집을 승인해 주세요. 마치면 ‘연결 완료’라고 답해 주세요.

공식 OAuth MCP 연결이 이미 있으면 재승인 없이 계정과 권한을 확인합니다. 업데이트는 Pages 편집과 D1 조회로 시작합니다. 연결이 없다면 뮤즈가 실제 제공하는 연결 화면으로 안내합니다. 직접 등록이 가능한 경우 서버 주소는 `https://mcp.cloudflare.com/mcp`입니다. 연결 기능이나 배포 도구가 없으면 부족한 기능을 밝히고 중단합니다. API 토큰을 요구하지 않습니다. 계정이 여러 개면 대상만 선택받습니다.

### 2. 개인 사이트 준비

[agent.md](agent.md)의 루트 설치 명령과 결과 처리 표를 따릅니다. 설치 프로그램이 만든 MCP 계획을 사용하고 새 리소스를 중복 생성하지 않습니다. 설정 대조, 운영 배포, 공개 키와 버전을 확인합니다. 기존 설치에서 정상인 단계는 건너뜁니다. 로그인 화면이나 보관 키 확인에 실패하면 원인을 먼저 안내합니다. 최초 Secret 입력 전 설정 대기 화면은 정상입니다.

### 3. Tesla 개발자 앱

> [Tesla 개발자 사이트](https://developer.tesla.com/)에서 본인 계정으로 로그인한 뒤 앱을 생성해 주세요. 아래 값을 그대로 입력하고 신청하세요. 심사 중이면 ‘승인 대기’, 승인되면 ‘앱 승인 완료’라고만 알려 주세요.

이 메시지에 실제 배포 결과에서 확인한 다음 값을 복사하기 쉽게 붙입니다. 예시 도메인이나 변수명만 보내지 않습니다.

- Allowed Origin은 개인 운영 주소 `https://도메인`, Redirect URI는 같은 주소 뒤에 `/callback`을 붙인 값입니다. 인증 후 브라우저 주소를 요청하지 않습니다.
- OAuth는 **Authorization Code and Machine-to-Machine**, 기본 권한은 **Vehicle Information** (`vehicle_device_data`)입니다. 제어나 위치 권한은 별도 요청이 있을 때만 설명합니다.
- 한국은 `na`입니다. 다른 국가는 공식 지역표에서 확인합니다. Tesla에서 결제 설정과 월 한도를 확인하도록 안내합니다. 승인 대기 중에는 사이트를 다시 만들지 않습니다.

### 4. 비밀값 직접 저장

> [Cloudflare 대시보드](https://dash.cloudflare.com/)에서 아래 프로젝트의 Settings → Variables and Secrets → Production을 여세요. Tesla 앱의 Client ID를 `NVA_CLIENT_ID`, Client Secret을 `NVA_CLIENT_SECRET`, 새 관리자 비밀번호 20자 이상을 `SETUP_PASSWORD`로 각각 Secret에 저장하세요. 값이나 화면 캡처는 보내지 말고 ‘저장 완료’라고만 답해 주세요.

실제 프로젝트명과 운영 도메인을 함께 표시합니다. 기존 설정은 누락된 항목만 안내합니다. 이름·유형만 검사하고 같은 사이트에 검증된 업데이트 절차로 재배포합니다. 운영 로그인 화면과 VM의 `vault status`가 준비되기 전에 인증 링크를 만들지 않습니다.

### 5. 휴대폰에서 차량 연결

기존 연결은 `sh "$NVA_CLI" live auth status`로 확인합니다. 연결 정보 유무만 나타내므로 실제 차량 접근과 구분합니다. 정상 연결이면 다시 인증하지 않습니다. 신규 연결은 아래 휴대폰 인증 절차의 `mobile-start`를 한 번 실행하고 반환된 `setup_url`만 개인 대화에 전달합니다.

> 아래 개인 링크를 10분 안에 휴대폰에서 열어 관리자 비밀번호를 입력하세요. Tesla 로그인 화면에서 본인 차량과 요청 권한을 확인하고 승인해 주세요. 완료 화면이 뜨면 5분 안에 ‘인증 완료’라고 답해 주세요. 인증 주소와 비밀번호는 보내지 마세요.

앱과 지역이 처음 등록되는 경우에만 파트너 최초 등록 버튼을 안내합니다. 기존 등록은 키 확인 후 로그인합니다. 403만으로 재등록하지 않습니다. ‘인증 완료’와 ‘인증 결과 받아 줘’를 같은 요청으로 처리해 `mobile-receive`를 한 번 실행하고 `auth status`를 확인합니다. 수령 결과가 불확실하면 상태부터 확인합니다. 만료 시 미연결을 확인한 뒤 새 링크를 발급합니다.

### 6. 완료와 선택 설정

버전, 실제 대시보드 링크, 인증과 배포 검증 결과, 미완료 항목을 알려 주세요. 차량 목록을 처음 가져오면 Tesla 요청이 발생하므로 아직 조회 요청이 없으면 먼저 의사를 묻습니다. 선택 시 차량 이름과 VIN 끝자리만 보여 줍니다. 정기 조회·동기화는 둘 다 기본 하루 한 번, 최소 1시간이며 사용자가 선택한 차량에만 설정합니다. 위치 기록과 Radar 외부 전송은 기본 꺼짐입니다. Radar 동의는 소유자만 개인 Pages에서 진행합니다. 기존 설정과 예약을 유지하고 제어 명령은 실행하지 않습니다.

### 뮤즈 프록시와 최종 검증 복구

- 프록시를 쓰는 VM은 Node.js 24.5 이상 24.x를 사용한다. 업데이트는 새 체크아웃의 루트 설치 프로그램에서 실행한다. 이전 `current/update.sh`로 시작하면 구버전이 프록시 설정을 지울 수 있다.
- Pages 공개 키, 버전, 로그인 화면 검사는 호스트의 `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`와 소문자 설정을 인식한다. 호스트가 제공한 `NODE_EXTRA_CA_CERTS`와 `NODE_USE_SYSTEM_CA`도 유지한다. 설정값과 인증정보를 출력하거나 채팅에 요청하지 않는다. TLS 검증을 끄지 않는다.
- 0.6.15 등에서 최종 검사만 실패해 대기 중이면 **기존 설치 루트와 데이터 경로를 유지**한다. 같은 저장소의 새 체크아웃(0.6.16 이상)에서 `node bin/nva.js doctor` 후 아래 명령을 실행한다. 기존 계획과 배포 ID가 일치하고 `ready=true`, `settings_verified=true`인 MCP 결과의 receipt만 사용한다. 없으면 해당 배포 상태만 다시 확인한다. 임의로 조합하거나 취소·재배포하지 않는다.

```sh
sh install.sh --finish --receipt "$RECEIPT"
```

- 이 명령은 대기 중인 버전의 검증과 전환만 완료한다. 이미 검증된 배포에 대한 추가 MCP 호출은 없다. 구버전을 복구한 뒤 최신 기능이 필요하면 새 체크아웃에서 별도로 업데이트한다. ZIP 수동 작업은 새 런처와 배포된 버전이 같은 경우에만 `pages check-update`를 실행한다.
- `pages_tls_failed`는 인증서 신뢰 설정, `pages_proxy_failed`는 프록시 접근, `pages_network_failed`와 `pages_request_timeout`은 네트워크와 시간 제한을 확인한다. 이전 검증기는 `production_check_failed`만 반환할 수 있다. 실패하면 기존 활성 버전과 대기 상태를 유지한다.


## 배포 전후 자동 확인

기존 사이트는 최신 패키지 루트의 `install.sh` 또는 ZIP의 `pages mcp-update`로 업데이트한다. 기존 Pages 설정과 Secret을 수정하지 않는다. Tesla 요청은 리디렉션을 직접 차단하므로 호환성 날짜나 플래그를 바꾸지 않는다.

1. 업로드 전 Production의 도메인, 지역, D1 연결과 세 Secret의 이름·타입을 검사한다. 기존 앱에서 `NVA_CLIENT_ID`, `NVA_CLIENT_SECRET`, `SETUP_PASSWORD`는 모두 Secret이어야 한다. 한국은 [Tesla 공식 지역표](https://developer.tesla.com/docs/fleet-api/getting-started/regions-countries)에 따라 `NVA_REGION=na`를 사용한다. 신규 최초 배포는 Secret을 나중에 입력할 수 있다.
2. 배포 요청 직전 운영 브랜치, 호환성 날짜와 플래그, 일반 변수, Secret 이름·타입, D1 등 바인딩을 다시 대조한다. 값이 바뀌었으면 제출하지 않는다. 배포 메시지에 방식, 계획 ID, 설정의 SHA-256 해시만 기록한다. Secret 값은 해시에 포함하지 않는다.
3. 통합 실행의 상태 확인 결과에서 운영 배포 ID, 설정 해시, 업데이트 배포 환경변수 목록을 대조한 후에만 `ready: true`, `settings_verified: true`, `receipt`가 반환된다. 직접 만들거나 이전 결과를 재사용하지 않는다.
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

## 기존 설치를 업데이트할 때 뮤즈에 보낼 문구

> Cloudflare 배포 호출은 두 번 이내로 제한하고 중복 제출하지 마. 기존 보관 키 방식을 유지해 줘. 구버전 설정 대기 상태만 안내문 5번 조건을 확인해 처리해 줘. 키 값은 표시하지 말고 vault status 결과만 확인해 줘. 80% 알림과 한도 도달 시 유료 사용 확인을 개인 뮤즈 대화에 연결하고, 새 조회 기록만 동기화해 줘. 첨부한 naalab-tdrive 0.6.22 ZIP으로 기존 설치를 업데이트해 줘. AGENTS.md와 MUSE_INSTALL_KO.md를 읽고 먼저 node bin/nva.js doctor를 실행해 줘. 기존 VM 데이터 경로와 키, Cloudflare 프로젝트·도메인·D1·비밀 설정, Tesla 연결 및 예약을 유지해 줘. pages names로 기존 이름을 확인해 줘. 저장된 이름이 없으면 기존 Cloudflare 프로젝트의 실제 이름과 프로덕션 DB 바인딩의 D1 이름, 운영 호스트를 확인하고 pages adopt로 저장해 줘. 공식 Cloudflare OAuth MCP를 우선 사용해 pages mcp-update로 기존 DB 연결 확인과 운영 배포, 상태 확인까지 처리해 줘. 별도 API 토큰 요청이나 리소스 재생성은 하지 마. 새 Worker 배포 후 기존 예약 차량의 다음 동기화에서 D1 저장이 확인된 VM 로그만 정리해 줘. 보유기간 설정은 유지해 줘. 로그인 화면과 브라우저 제목에 naalab-tdrive가 표시되는지, 공개 키가 기존 VM 키와 일치하는지 확인해 줘. 연결이 정상이라면 재인증과 신규 등록은 건너뛰어 줘.

## 처음 설치할 때 뮤즈에 보낼 문구

> Cloudflare 배포는 첫 생성과 Secret 입력 후 각 한 번씩만 실행해 줘. 신규 설치 기본값인 VM 서명키 자동 파생을 사용해 줘. 키 값은 표시하지 말고 vault status 결과만 확인해 줘. 80% 알림과 한도 도달 시 유료 사용 확인을 개인 뮤즈 대화에 연결하고, 새 조회 기록만 동기화해 줘. 첨부한 naalab-tdrive 0.6.22 ZIP을 내 개인 VM에 설치해 줘. AGENTS.md와 MUSE_INSTALL_KO.md를 읽고 doctor부터 실행해 줘. 공식 Cloudflare OAuth MCP와 pages mcp-new를 사용해 별도 API 토큰 없이 개인 Pages와 D1을 무작위 이름으로 생성하고 DB 바인딩, 배포, 운영 상태와 공개 키 확인까지 해 줘. D1 기록 보유기간은 기본 무제한으로 두고 동기화가 확인된 VM 로그만 정리해 줘. 내가 직접 할 권한 승인과 비밀 설정만 안내해 줘. 패스키는 선택 사항으로 두고 로그인 전 차량 정보와 CSV가 보호되는지 확인해 줘. 내 VM에서 인증 링크를 만들고 내가 “인증 결과 받아 줘”라고 하면 결과를 수령해 줘. 비밀값과 콜백 주소는 채팅으로 요청하지 마. 차량이 여러 대면 이름과 VIN 끝 6자리를 보여 주고 내가 고른 차량만 정기 조회·동기화해 줘. 두 주기는 기본 하루 한 번으로 하고 위치 기록은 내가 직접 켠 차량만 허용해 줘. 차량 제어는 매번 실행 전에 명시적 승인을 받아 줘.

## 1. 기존 설치 확인

뮤즈는 ZIP을 프로그램 전용 폴더에 풀고 그 위치에서 먼저 실행한다. Node.js 24.x와 내장 SQLite가 필요하다.

```sh
node bin/nva.js doctor
```

사용자 한 명의 전용 영구 폴더를 선택한다. 아래 경로를 실제 물리적 절대 경로로 바꾼다. 업데이트 시 이전 NVA_MUSE_DATA_ROOT와 보관 키를 그대로 사용한다. 이전 설치에서 차량 키를 이미 등록했다면 기존 vehicle-signing.pem이 있는 경로인지 먼저 확인한다. 키가 사라졌다면 새 키를 만들어 기존 사이트에 덮어쓰기 전에 복구부터 진행한다.

```sh
NVA_CLI="/absolute/path/to/naalab-tdrive/scripts/muse-cli.sh"
export NVA_MUSE_DATA_ROOT="/absolute/persistent/private/vehicle-data"
sh scripts/install.sh
sh "$NVA_CLI" demo vehicles
sh "$NVA_CLI" demo logs --vehicle demo-model3
```

### Cloudflare MCP 연결 및 이름 확인

뮤즈에서 [공식 Cloudflare API MCP](https://github.com/cloudflare/mcp#static-asset-uploads) 서버 `https://mcp.cloudflare.com/mcp`에 OAuth로 연결한다. 대상 계정의 Pages 편집과 D1 편집을 승인한다. 업데이트는 Pages 편집과 D1 조회가 필요하다. 저장된 계정 또는 연결 화면에서 대상 계정을 확인하고 여러 계정이면 사용자가 고른 계정의 32자리 ID를 사용한다. 단순 문서 검색 서버로는 배포할 수 없다. 별도 Cloudflare API 토큰을 발급하거나 VM에 저장하지 않는다.

- **신규**는 빈 전용 경로에서 시작한다. 무작위 이름 `nd-<16자리 ID>`, `nd-db-<같은 ID>`를 한 번 만들고 `cloudflare.json`에 저장한다. 재시도할 때 같은 계정과 경로를 사용한다.
- **업데이트**는 `sh "$NVA_CLI" pages names`로 기존 이름을 확인한다. 구버전에 이름이 없을 때만 현재 운영 중인 프로젝트와 Production의 DB 바인딩에 연결된 실제 D1 이름, 운영 호스트를 확인한 후 `sh "$NVA_CLI" pages adopt "$PROJECT" "$D1_NAME" "$DOMAIN"`을 한 번 실행한다. 식별이 어렵거나 기존 키가 없으면 중단한다. `mcp-new`로 대체하지 않는다.


## 2. 개인 Cloudflare 프로젝트와 Tesla 앱

### 뮤즈가 수행할 배포

아래에서 설치 유형에 맞는 **한 줄만** 실행한다. ACCOUNT_ID는 선택한 계정 ID다. 명령은 우선 VM에서 배포 입력을 만든다. 실제 Cloudflare 작업은 이어서 뮤즈가 MCP를 호출할 때 진행된다.

```sh
sh "$NVA_CLI" pages mcp-new "$ACCOUNT_ID"
sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID"
```

1. `steps[0].file`의 JSON 객체 전체를 공식 Cloudflare MCP `execute`에 한 번 전달한다. 파일 경로나 채팅 복사로 대체하지 않는다. 신규는 Pages와 D1 생성 및 DB 연결, 기존은 리소스 대조부터 시작한다. 같은 실행에서 사전 검사, 자산 업로드, 설정 재대조, 운영 배포와 사후 검증을 수행한다. 상태 확인은 최대 7회, 1.5초 간격이며 실행 시작 20초 또는 확인 시작 12초 이후에는 새 확인을 시작하지 않는다. 타이머가 없으면 첫 확인만 수행한다.
2. `submitted=true`이면 배포 ID와 계획 ID를 보존한다. 성공하면 추가 호출하지 않는다. 일반 업데이트에서만 `maxCalls=2`이고 아직 진행 중이면 8초 기다린 후 아래 `mcp-status`가 출력한 JSON으로 같은 배포를 한 번만 확인한다. `--run`이 이미 실행한 단계를 반복하지 않는다. 실패나 취소, 응답 유실 시 재제출하지 않고 대시보드에서 상태를 확인한다.
3. 한도 소진 후 미완료라면 배포 ID, 계획 ID와 보류 사유를 알리고 멈춘다. 사용자가 나중에 재개를 요청하면 같은 ID로 상태만 확인한다. `receipt`가 정확히 `PLAN_ID.DEPLOYMENT_ID`와 일치하고 두 검증 플래그가 참일 때만 완료한다. DOMAIN은 cloudflare.domain이다. 공개 키와 버전, 업데이트 시 로그인 화면을 확인한다.


```sh
# 대기 중인 일반 업데이트 또는 명시적 재개 시에만
sh "$NVA_CLI" pages mcp-status "$ACCOUNT_ID" "$DEPLOYMENT_ID" "$PLAN_ID"
# 최초 배포는 check-release, 기존 사이트 업데이트는 check-update
sh "$NVA_CLI" pages check-update "$DOMAIN"
```

DOMAIN은 `cloudflare.domain` 호스트명이다. `published_key_matches: true`를 확인한다. 실제 도메인이나 바인딩이 다르면 중단한다. 배포 입력과 VM 데이터 폴더는 Git에 넣지 않는다.

**선택적 자동 실행** — 뮤즈가 인증된 Cloudflare MCP의 execute를 호출하는 전용 실행 파일을 제공하는 경우에만 그 절대 경로를 `NVA_CF_MCP_EXECUTE`로 지정하고 위 신규 또는 업데이트 명령 끝에 `--run`을 붙인다. 이 인터페이스는 표준입력으로 인수 JSON 하나를 받고 표준출력으로 결과 JSON 하나를 반환해야 한다. 프로그램이 maxCalls 범위에서 배포와 검증을 수행한다. 이 변수는 패키지의 선택적 연동 규약이다. 뮤즈에 해당 기능이 있는지는 검증되지 않았다.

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

신규 Secret 저장 후 관리형은 `sh update.sh --deploy`, ZIP은 `sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID" --one-call`로 남은 한 번을 사용한다. 상태와 공개 키를 검증한다. 이후 `https://<DOMAIN>/dashboard`에 로그인 화면이 표시되는지 확인한다. 인증 전에는 차량 정보나 CSV를 열람할 수 없어야 한다.

### 로그인 및 기기 관리

1. 기존 0.2.x 사용자는 같은 VM 데이터 폴더, D1, 도메인, 기존 비밀 설정을 사용해 위의 `pages mcp-update`와 MCP 배포를 다시 진행한다. 초기 설치와 업데이트 모두 배포 후 개인 사이트의 루트 주소 또는 `/dashboard`에 접속한다. 비밀번호는 휴대폰에서 직접 입력한다. 로그인 세션은 최대 24시간이며 로그아웃하면 즉시 종료된다. VM의 서명 업로드와 Tesla 연결은 독립적으로 유지된다.
2. **비밀번호만 사용**하려면 등록을 생략한다. **패스키 사용**을 원하면 로그인 후 **로그인 설정 · 패스키 → 관리자 비밀번호 확인 → 이 기기에 패스키 등록**을 선택하고 휴대폰의 생체인증 또는 기기 잠금으로 승인한다. 다음 로그인부터 비밀번호와 패스키 중에서 선택한다. 패스키 미지원 브라우저는 비밀번호로 로그인한다.
3. 개인 사이트마다 패스키 한 개를 등록할 수 있다. **로그인 설정 → 패스키 해제**에서 비밀번호를 확인한 후 새 패스키를 등록할 수 있다. 해제하면 기존 패스키 세션도 종료된다. Cloudflare에서 `NVA_PASSKEYS=off` 후 재배포하면 사용을 일시 중지한다. 등록 해제는 설정 화면에서 수행한다.
4. 동일 접속 IP에서 연속 인증 실패 5회 시 15분간 제한한다. 로그인과 Tesla 연결 화면의 관리자 암호 확인에 공통 적용한다. 비밀번호를 변경하려면 Cloudflare의 `SETUP_PASSWORD`를 수정하고 재배포한다. 기존 세션과 패스키는 새 암호에서 사용할 수 없으므로 다시 로그인하고 필요하면 패스키를 등록한다.
5. 시크릿 창에서 로그인 화면이 표시되는지 확인한다. 직접 로그인 후 차량 변경·CSV 다운로드·로그아웃을 확인한다. 비밀번호와 브라우저 쿠키는 뮤즈에 전달하지 않는다. 이전 버전에서 연결과 예약이 정상이라면 3절의 재인증은 생략한다.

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

### Tesla 액세스 토큰 만료

VM은 요청 전 만료까지 60초 이하이면 토큰을 갱신합니다. 차량 목록, 실시간·캐시 상태, 제어 전 권한 조회가 HTTP 401을 반환하면 사용 한도 안에서 새 토큰으로 해당 조회를 한 번만 다시 실행합니다. AI가 별도로 반복하지 마세요. 갱신이 거절되거나 다시 401이 발생해 `login_required`가 표시되면 기존 개인 Pages에서 소유자 인증을 안내합니다. 403은 권한을 확인합니다. GPS는 지점마다 토큰을 확인하고 이미 전송한 차량 명령은 재실행하지 않습니다.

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

**실제 예약** — 뮤즈가 공식 지원하는 VM 예약 기능에 동일한 절대 경로와 기존 보관 키 방식을 사용해 `sh "$NVA_CLI" live schedule tick` 하나를 등록한다. 변수는 예약 실행 환경에도 지정한다. 두 주기가 24시간이면 하루 한 번으로 충분하다. 변경하면 두 주기의 최대공약수 간격 또는 더 세밀한 분 단위 타이머로 조정한다. tick은 기한이 된 작업만 수행한다. 일찍 호출해도 Tesla와 Pages에는 주기 전 요청을 보내지 않는다. VM이 중단되면 재개 후 한 번만 처리한다. 호스트가 예약 실행이나 비밀 주입을 지원하지 않으면 설정 저장과 실제 자동 실행을 구분해 보고한다. 차량 제어를 위해 별도 타이머를 등록하지 않는다.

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

1. 신규 설치는 Tesla 연결을 마치고, 업데이트는 기존 VM과 같은 Pages 프로젝트에 0.6.22을 배포한다. 연결된 차량은 Pages에서 별도 허용 절차 없이 요약할 수 있다. 이전 버전의 차량별 허용·차단 설정은 적용되지 않는다. 웹 화면과 CSV 다운로드는 계속 로그인이 필요하다.
2. 뮤즈에 “이번 달 모델 Y 기록 요약해 줘”라고 요청한다. 뮤즈는 캐시에서 차량을 식별하고 `sh "$NVA_CLI" live summary --vehicle VEHICLE_ID`를 실행한다. 기간을 정하려면 `--from 2026-01-01 --to 2026-01-31`을 덧붙인다. 한국 시각 기준 양 끝 날짜를 포함해 최대 366일이며 기본은 이달 1일부터 오늘까지다. 여러 차량이면 사용자가 요청한 차량별로 실행한다.
3. 기간, 표본 수, 첫·마지막 관측 시각, 계기판 거리 차이, 배터리 시작·종료·최저·최고, 충전 중 관측 횟수를 정리한다. 자료가 부족하면 미확인으로 표시한다. 관측 횟수를 실제 충전 횟수로 해석하지 않는다. 동기화 전 기록, 좌표, VIN과 원본 로그는 반환하지 않는다. Tesla API를 호출하지 않는다.

설치 시 생성한 개인 VM 서명 키가 요청에 서명한다. 차량 식별 코드와 기간, 대상 도메인을 포함한 서명을 검증하고 요청은 60초 이내 한 번만 허용한다. 403이면 배포 버전, 도메인, 서명 키와 VM 시각을 확인한다. VM이 침해되면 연결된 모든 차량의 요약이 노출될 수 있다. 이 기능은 Cloudflare 관리 권한 없이 작동한다. 뮤즈에 직접 D1 읽기 권한이 남아 있으면 원본 접근이 가능하므로 배포 이후 불필요한 관리 권한은 해제한다. 개인 키와 VM 백업을 보호한다. 뮤즈 대화에 표시된 요약은 해당 서비스의 보관 정책을 따른다.

## 5. 기록과 제어

**기록 보유기간**은 개인 Pages 로그인 후 차량 기록 → 기록 보유기간에서 **1년 · 5년 · 무제한** 중 선택한다. 기본값은 무제한이며 모든 차량에 적용된다. 확인란을 선택하고 저장하면 한국 시각 기준 만료된 D1 기록을 즉시 정리한다. 이후에는 동기화 또는 로그인 후 기록 조회 때 정리한다. 별도의 타이머는 없다. 기간을 늘려도 이미 삭제된 기록은 복구되지 않는다. 무제한은 기간에 따른 삭제가 없다는 뜻이며 D1 용량 및 요금 한도는 적용된다.

**기록 저장소는 개인 Cloudflare D1**이다. Pages는 화면과 서명 검증을 담당한다. VM은 전송 대기 로그만 보관하고 D1 처리 결과가 해당 전송분과 일치하면 그 로그를 삭제한다. 기간이 이미 지난 미전송분은 D1에 저장하지 않고 만료 건수로 확인한 뒤 정리한다. 응답이 없거나 다르면 VM에 남겨 재시도한다. 최신 상태 조회용으로 좌표를 제외한 마지막 상태 하나와 설정·인증 정보는 유지한다. VM의 logs와 export는 대기 중인 기록만 보여 준다. 전체 보관 이력은 Pages의 CSV 다운로드를 사용한다. 기존 D1 기록은 첫 조회나 동기화 때 이전된다.

휴대폰에서 개인 Pages 주소로 접속해 비밀번호 또는 등록한 패스키로 로그인한다. 여러 대면 차량 이름을 선택하고 **기록 보기**를 누른다. 표시된 차량의 전체 보관 이력은 **CSV 다운로드 · 전체 기록**으로 받는다. 이름이 같거나 비어 있으면 뮤즈의 `pages_code`로 구별한다. 변경된 이름은 다음 동기화에 반영한다. 0.2.0에서 올린 차량 식별 정보 없는 데이터는 ‘기존 기록 · 차량 미지정’으로 보존한다. 업그레이드 시 기존 데이터 경로에서 `pages mcp-update`로 기존 Pages 프로젝트에 먼저 재배포한 후 각 차량을 동기화한다.

- “모델 Y를 기본으로 선택해 줘”는 `live select --vehicle ID`로 실행한다. 기본 차량은 조회·로그·내보내기·수동 동기화에 사용한다. 예약 대상 변경과 제어는 별도로 차량을 명시한다.
- “두 대 모두 수집해 줘”는 `live schedule set --vehicles ID1,ID2`로 전체 예약 대상을 지정한다. 개인 주기를 함께 사용하며 온라인 차량만 별도로 조회한다. 한 대만 선택할 때는 `--vehicle ID`를 사용한다. 차량별 기록을 D1에 누적하고 월별 컨디션 차트와 함께 조회 표에 최근 24건을 표시한다.
- “모델 Y만 위치 기록 켜 줘”는 선택한 차량에 `live location on --vehicle ID`를 실행한다. Tesla 앱에서 Vehicle Location 권한을 활성화한 뒤 모바일 인증을 다시 진행하고, 차량 목록을 갱신해 기존 예약 대상을 다시 설정한다. 이전에 켠 다른 차량을 제외하려면 각각 `live location off --vehicle ID`를 실행한다. 실제 좌표는 Tesla에서 허용하고 응답에 제공할 때만 수집한다. 위치 기록은 조회 시점의 관측값이며 차량에 위치 공유 표시가 나타날 수 있다.
- 위치를 끄면 새 좌표 수집을 멈춘다. 다음 동기화 성공 시 해당 차량의 기존 D1 좌표도 지운다. 대기 기록이 없으면 다음 변경 기록의 동기화까지 기존 좌표가 남는다. 개인 D1에는 표시 이름과 가명 코드, 시각, 잔량, 충전 상태·충전량, 누적 거리 및 허용한 차량의 좌표가 저장된다. D1 관리자도 이 정보를 볼 수 있다. 로그아웃 후에도 유지되며 삭제 시에는 예약 중지 후 D1의 samples, old_months, car_names, vehicle_specs, car_specs와 이전 history, car_history 레코드의 범위를 확인한다.
### 차량 사양과 동기화

1. VM과 개인 Pages를 모두 0.6.22로 업데이트합니다. 기존 D1에 `vehicle_specs`가 자동으로 생깁니다. 기존 키, 차량 기록, 출고 용량과 통계 참여 설정은 유지합니다. 이전 Pages에서 사양 저장 확인이 오지 않으면 대기열을 지우지 말고 먼저 Pages 버전을 확인합니다.
2. 다음에 허용된 온라인 조회에서 기존 `vehicle_data` 요청에 `vehicle_config`를 포함합니다. 별도 Tesla 요청이나 차량 깨우기는 없습니다. 모델·트림·외장 색상·휠 종류는 응답에서 읽고 VIN은 VM 안에서만 해석해 연식과 생산 공장을 채우고 모델을 보완합니다. 생산 연도와 모델 연식은 **연식** 한 칸에 표시합니다. 일부 사양이 빠지거나 차량이 오프라인이면 기존 값을 유지합니다. 사양만 바뀌어도 다음 기록 동기화에 포함합니다.
3. 개인 Pages에서 대상 차량의 **차량 사양**을 엽니다. 직접 입력한 값이 자동값보다 우선하며 지우고 저장하면 자동값으로 돌아갑니다. 판매 지역과 운행 국가는 각각 두 글자 코드(KR 등)로 입력합니다. 생산 공장이나 위치로 추정하지 않습니다. 사양과 출고 용량은 기록 보유기간과 별개로 유지됩니다.
4. 설치 검증 후 또는 첫 사양 동기화 이후 다음 사용자 대화에서 `live capacity status --vehicle ID`의 `specs`를 확인합니다. 용량이 비어 있으면 `capacity_lookup`의 연식·모델·트림·판매 지역을 아래 절차에 사용합니다. 값이 null이면 누락된 조건만 확인합니다. VM의 `detected_specs`는 자동값만 포함하므로 Pages 수정값이 있는 D1을 우선합니다. 기존 용량은 자동 변경하지 않습니다.
5. Radar 신규 참여 화면에는 모델·연식·운행 국가만 미리 채웁니다. 소유자가 확인하고 별도로 외부 전송에 동의해야 합니다. 기존 참여 차량의 등록값을 바꾸려면 소유자가 직접 철회하고 삭제 완료 후 다시 참여합니다. VIN, 트림, 색상, 휠, 생산 공장, 판매 지역과 배터리 용량은 Radar에 전송하지 않습니다.

### 차량별 출고 배터리 용량 등록

설치 또는 업데이트 검증 후 사용자가 선택한 차량별로 뮤즈가 연식·모델·트림·판매 지역에 맞는 출고 시 **사용 가능 용량**(kWh)을 찾아 빈 항목에만 한 번 등록합니다. Pages에서 차량을 선택하고 **출고 용량 설정**을 열면 언제든 수정할 수 있습니다. 수정한 기준값은 과거 월별 컨디션에도 적용되며 충전 기록은 유지됩니다.

1. 캐시에서 선택한 차량 ID로 `sh "$NVA_CLI" live capacity status --vehicle "$ID"`를 실행합니다. 오류가 나거나 `original_usable_kwh`가 이미 있으면 해당 차량은 건너뜁니다. D1에 직접 접근하지 않습니다.
2. 값이 비어 있을 때만 사용자가 확인한 차량 사양으로 신뢰할 수 있는 공개 자료를 검색합니다. 검색에는 연식·모델·트림·판매 지역만 사용하고 VIN, 차량 ID, 별명, 위치는 보내지 않습니다. 별명으로 트림을 추측하거나 총용량을 대입하지 않습니다. 배터리 종류가 여러 개이거나 근거가 부족하면 비워 두고 필요한 정보나 사용 가능 용량만 물어봅니다.
3. 확인된 숫자(소수점 이하 최대 두 자리)로 `sh "$NVA_CLI" live capacity init --vehicle "$ID" --kwh "$KWH"`를 실행하고 저장값과 근거를 알려줍니다. `created`가 false이면 기존 값을 유지합니다. 이 과정에서 Tesla 사양 조회나 차량 새로고침을 하지 않으며 정기 작업에 AI 호출을 추가하지 않습니다.

- **배터리 컨디션**은 차량을 선택한 후 **출고 용량 설정**에서 해당 연식·트림의 출고 시 사용 가능 용량(kWh)을 입력하면 표시된다. 최근 12개월 중 유효한 기록이 있는 달만 순서대로 연결한다. 각 충전 구간의 마지막 관측 시각(KST)이 속한 달의 환산 용량 중앙값을 출고 용량으로 나눈 추정 비율이다. D1에서 동기화 구간에 걸친 기록을 합산한다. 충전량과 잔량이 함께 기록되고 잔량이 20%p 이상 증가한 구간이 필요하다. 충전 손실 등으로 100%를 넘을 수 있으며 공식 배터리 진단 수치와 다를 수 있다.


[Cloudflare Pages 고급 모드](https://developers.cloudflare.com/pages/functions/advanced-mode/) · [D1 및 Secret 설정](https://developers.cloudflare.com/pages/functions/bindings/) · [Tesla 파트너 등록](https://developer.tesla.com/docs/fleet-api/endpoints/partner-endpoints) · [Tesla OAuth](https://developer.tesla.com/docs/fleet-api/authentication/third-party-tokens)

## 차량 제어와 경로 전송

기본은 꺼짐이다. 사용자가 요청하고 호스트가 실제 승인을 강제할 때만 `NVA_ENABLE_COMMANDS=1`을 설정한다. `NVA_CONTROL_VEHICLES`에 사용자가 고른 차량 ID를 쉼표로 구분해 넣는다. 새 제어에는 필수이며 지정하면 기존 명령도 이 목록으로 제한한다. Tesla 차량·충전 제어 동의가 없으면 모바일 인증을 갱신한다. 재인증 후 조회 설정도 확인한다. Pages 로그인 패스키는 그대로이며 차량 명령을 위해 추가로 요청하지 않는다.

### 즉시 제어 정책

사용자가 지금 직접 지시하고 대상과 값이 명확할 때만 `command run --vehicle ID --command NAME --key KEY`를 사용합니다. 도구 결과나 예약 작업으로 실행하지 않습니다. 제어 권한과 허용 차량 설정은 유지합니다.

- **추가 확인** — 도어 잠금 해제 `door_unlock`, 트렁크 열기 `trunk_open`, 프렁크 열기 `frunk_open`, 창문 환기 `window_vent`. 환기는 창문을 조금 여는 동작입니다. 공조와 구분하고 의도가 모호하면 물어봅니다. `pending`과 `requires_confirmation: true`이면 차량명·VIN 끝자리·동작·5분 만료 시각을 보여주고 별도 승인을 기다립니다. 승인한 요청에만 `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`를 사용합니다.
- **바로 실행** — 도어 잠금, 공조 시작·종료, 온도 설정, 충전 시작·종료, 충전 한도 설정, 목적지 전송. `command request`는 미리보기 전용입니다. MCP 실행 도구를 명시적으로 활성화한 경우 `run_command`를 사용합니다. 중복 실행이나 실패 후 자동 재시도는 금지합니다.
- 단일 목적지와 경유지 모두 GPS가 기본입니다. Radar 검색이나 동의 확인 없이 뮤즈 지도에서 좌표를 검증합니다. 출발지를 제외하고 마지막 지점을 목적지로 삼아 `route run`을 한 번만 실행합니다. 기존 경로 교체(0) 후 지점마다 뒤에 추가(2)하며 일부만 적용될 수 있다고 먼저 알립니다. 모호하거나 실패하면 멈추고 재시도하거나 방식을 바꾸지 않습니다.
- 사용자가 Google 장소 ID 방식을 선택한 경우에만 Radar를 사용합니다. 저장된 검색 동의는 경로 방식 선택과 별개입니다. `route consent status`가 허용이면 다시 묻지 않습니다. 미허용이면 이번과 이후 경로의 검색어와 선택한 지점 좌표를 Radar와 Google에 공유해도 되는지 묻고, 지속 허용을 명시한 경우에만 `route consent allow --user-confirmed`로 저장합니다. 철회는 `route consent revoke`, 일회성 허용은 검색 시 `--share-query`를 사용합니다. 통계 참여 및 차량 전송과는 별개입니다. 단일 검색은 `route radar`, 여러 곳은 `route radar-all`로 ID를 확인하고 초안은 `route run --google`로 한 번에 보냅니다. 명령 수락만으로 안내 시작이나 경유지 반영을 확인할 수 없습니다.

아래 명령은 모두 `sh "$NVA_CLI" live` 뒤에 붙인다. ID와 KEY 등은 실제 식별자로 바꾼다. 같은 요청에는 같은 KEY를 유지한다. 셸 문자열에 사용자 입력을 붙이지 말고 인수로 전달한다.

- `command capability --vehicle ID`로 차량별 [서명 요구 사항](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints#fleet-status)을 확인한다. 연식으로 추정하지 않는다. 서명이 필요하면 해당 앱의 가상키를 페어링하고 공식 [tesla-control](https://github.com/teslamotors/vehicle-command)과 기존 vehicle-signing.pem의 절대 경로를 각각 `NVA_CONTROL_BIN`, `NVA_COMMAND_KEY_FILE`에 지정한다. 키 권한은 600이다. 미확인·페어링 오류 시 우회하지 않는다. 서명이 불필요한 차량과 내비 전송은 Fleet API를 사용한다.
- `command run --vehicle ID --command NAME --key KEY`로 요청한다. 문 잠금·해제는 door_lock, door_unlock이며 앞·뒤 트렁크 열기는 frunk_open, trunk_open이다. 공조 시작·종료는 auto_conditioning_start, auto_conditioning_stop이고 충전은 charge_start, charge_stop이다. set_temps는 `--value 22.5`처럼 양쪽 온도를 15~28°C 사이 0.5°C 단위로 지정한다. 공조 시작은 별도다. set_charge_limit는 `--value 80`처럼 50~100% 정수로 지정한다.
- 네 가지 개방 요청에만 차량 이름·VIN 끝 6자리, 동작, 5분 승인 만료 시각을 보여준다. 명시적으로 확인받은 뒤에만 `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`를 실행한다. 승인 전 변경 시 `command cancel REQUEST_ID` 후 새 KEY로 다시 요청한다. 이전 버전의 보류 요청도 다시 승인받는다. `command history --vehicle ID`로 확인한다. unknown, executing, completed는 재전송하지 않는다. 차량을 자동으로 깨우지 않는다.

### 말한 순서대로 경유지 넣기

“서울역” → “대전역도” → “마지막은 부산역”이면 **서울역 → 대전역 → 부산역**으로 보여준다. 앞의 두 곳이 경유지다. 출발지로 명시한 곳은 경유지에 넣지 않는다. “중간에 천안아산역도”처럼 위치가 불분명하면 어느 구간인지 묻는다. “부산역 가는 길에 대전역 들러”는 대전역을 부산역 앞에 넣는다. 순서를 최적화하거나 지점별로 CLI를 실행하지 않는다.

**기본 GPS 전송**

“B로 가자”, “A를 거쳐 B까지 보내줘”처럼 방식을 지정하지 않으면 Radar 검색 없이 뮤즈 지도에서 검증한 WGS84 십진수 좌표를 사용한다. 현재 차량 위치를 조회하거나 첫 지점에 넣지 않는다. 지점이 불분명하면 먼저 물어본다. 아래 예시는 빈 초안에서 시작한다. 기존 초안은 먼저 확인하고 이어서 편집할 때는 `route resolve --vehicle ID --index N --lat=LAT --lon=LON`으로 각 지점을 확정한다. 장소 ID와 좌표를 섞지 않는다.

```sh
sh "$NVA_CLI" live route show --vehicle "$ID"
sh "$NVA_CLI" live route add --vehicle "$ID" --destination "$VIA" --lat="$VIA_LAT" --lon="$VIA_LON"
sh "$NVA_CLI" live route add --vehicle "$ID" --destination "$END" --lat="$END_LAT" --lon="$END_LON"
sh "$NVA_CLI" live route show --vehicle "$ID"
```

차량, 지점별 이름·주소·좌표, 순서, 만료 시각을 보여준다. 기존 안내가 교체되며 지점 수만큼 차량 명령이 발생하고 일부만 적용될 수 있다고 알린다. 사용자의 현재 전송 지시가 있을 때만 `sh "$NVA_CLI" live route run --vehicle "$ID" --key "$KEY"`를 한 번 실행한다. MCP는 전체 좌표를 하나의 `run_command`의 `stops` 배열에 넣는다. 뮤즈가 지점마다 따로 실행하면 경로가 계속 교체된다.

패키지가 `navigation_gps_request`를 순서대로 보낸다. 첫 지점은 `order: 0`(교체), 이후는 모두 `order: 2`(뒤에 추가)다. 한 곳도 0이다. `accepted_stops`는 API가 수락한 건수다. `unknown`이면 `stopped_at`(1부터 시작)과 수락 건수를 알리고 차량 화면을 확인하도록 안내한다. 자동 재시도, 나머지 전송, 방식 전환은 금지한다. 실차 경유지 반영은 미검증이다.

한 곳만 보낼 때는 `command run --vehicle ID --command navigate --destination "확인한 장소와 주소" --lat=LAT --lon=LON --key KEY`를 사용할 수 있다. 기존 `--gps` 옵션도 유지한다. 좌표를 확인할 수 없으면 지도 핀을 요청하고 멈춘다.

**선택 사항 — Google 장소 ID 전송**

사용자가 “Google 장소 ID로 A를 거쳐 B까지 보내줘”처럼 방식을 선택한 경우에만 아래 절차를 따른다. 기존 ID 초안도 `route run` 또는 `route request`에 `--google`을 붙인다. GPS 실패 시 자동으로 사용하지 않는다.

1. 뮤즈에서 지점 이름과 상세 주소를 확인한다. 장소가 모호하면 지점명이나 지도 핀을 먼저 묻는다. 먼저 `sh "$NVA_CLI" live route consent status`를 실행한다. `allowed: true`면 다시 묻지 않고 검색한다. 기본은 미허용이다. 최초 검색 전에 “이번과 이후 경로에서 검색어와 선택한 지점 좌표를 Radar와 Google에 보내도 될까요? 이 VM의 모든 차량에 적용되고 언제든 철회할 수 있어요.”라고 묻는다. 지속 허용 답변을 받은 경우에만 `sh "$NVA_CLI" live route consent allow --user-confirmed`로 저장한다. 기존 일회성 동의는 자동 전환하지 않는다. 같은 VM 데이터 경로에서는 업데이트 후에도 유지한다. 철회 요청 시 즉시 `sh "$NVA_CLI" live route consent revoke`를 실행한다. 이번 검색만 허용하면 저장 없이 해당 검색에만 `--share-query`를 붙인다. 거절하거나 상태 확인에 실패하면 검색하지 않는다. 차량 위치나 차량 식별자, 개인 메모는 넣지 않는다. 개인 Google 키나 통계 가입은 필요 없다.
2. 두 곳 이상이면 전송 전에 경로 전체를 만든다. 아래 예시에서 서울역과 대전역이 경유지, 부산역이 목적지다. 확인한 지점과 주소로 바꾼다. 기존 초안이 있으면 이어서 편집한다. 사용자가 새 경로를 원하는지 확인한 경우에만 `route clear`로 초기화한다.

```sh
sh "$NVA_CLI" live route show --vehicle "$ID"
# Empty draft only
sh "$NVA_CLI" live route plan --vehicle "$ID" --destination "서울역" --destination "대전역" --destination "부산역"
# With saved search consent
sh "$NVA_CLI" live route radar-all --vehicle "$ID"
```

3. 여러 메시지로 말하면 `route add`로 모으고 경로가 완성될 때까지 전송을 보류한다. 이미 목적지가 있으면 그 앞에 `--index N`으로 삽입한다. 검색은 미확정 지점마다 한 번씩 진행한다. 동의한 지점 좌표는 검색 범위를 좁히는 용도로만 쓴다. `ready: true`와 `review_route`를 확인한다. Radar는 이름과 주소를 돌려주지 않으므로 ID 하나만으로 장소 일치를 단정하지 않는다. `ambiguous`·`no_match`면 표시된 번호의 지점과 상세 주소를 묻는다. 동의 범위 내에서 `route radar --destination "장소명 상세주소"`로 확인하고 아래 `route resolve`로 반영한다. 오류나 한도 초과 시 초안을 유지하고 멈춘다.
4. `route show`로 차량, 모든 경유지와 마지막 목적지, 순서, 주소와 만료 시각을 대조해 보여준다. 모든 ID가 확정되고 사용자가 지금 전송하라고 지시했을 때만 동일 요청에 고정된 키로 아래 명령을 한 번 실행한다. 지점마다 `command run`을 호출하지 않는다. 실행이 허용된 MCP에서도 하나의 `run_command`에 순서대로 전체 `stops`를 넣는다.

```sh
sh "$NVA_CLI" live route run --vehicle "$ID" --google --key "$KEY"
```

차량에는 `navigation_waypoints_request` 한 건만 보낸다. 수락은 안내 시작을 보장하지 않는다. 실패나 시간 초과 시 자동 재시도·개별 전송·다른 방식 전환을 하지 않는다. 한 곳은 `route radar`로 검색하고 `review_candidate`를 검토한다.

**Google 장소 ID 전송 명령**

1. 단일 목적지도 위 Radar 절차를 거친다. 검색 후 `command run --vehicle ID --command navigate --destination "확인된 지점명과 주소" --place-id PLACE_ID --key KEY`로 만든다. 여러 메시지로 이어지면 장소마다 `route add --vehicle ID --destination "서울역"`을 실행한다. 기본은 끝에 추가하고 `--index 2`는 두 번째에 삽입한다. `route show --vehicle ID`, `route remove --vehicle ID --index 2`, `route clear --vehicle ID`로 확인·삭제·초기화한다. 새 경로와 이어 말하기를 구분한다. 실사용 초안은 차량별로 VM에 암호화하며 마지막 편집 후 30분까지 유효하다. 패키지 상한은 20곳이다.
2. [Tesla 장소 ID 전송](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-commands#navigation-waypoints-request)을 사용한다. 단일 목적지도 Google Maps 장소 ID를 확인한다. 사용자가 별도 검색 방식을 지정한 경우에만 승인된 지도 커넥터로 확인하거나 비공개로 설정된 `NVA_GOOGLE_PLACES_KEY`가 있으면 `route search --destination "서울역"`을 사용한다. [Google Places 검색](https://developers.google.com/maps/documentation/places/web-service/text-search)은 검색어가 Google로 전송되고 비용이 발생할 수 있으므로 사전 동의를 받는다. no_match면 상세 주소를 묻고 choose_candidate면 지점명과 주소를 번호로 보여주고 사용자가 선택할 때까지 요청을 만들지 않는다. review_candidate도 입력과 어긋나면 먼저 확인한다. 일치하면 전송 시 주소를 함께 표시한다. 단일 refId 전송은 실차 미검증이며 실패해도 텍스트로 재전송하지 않는다. ID를 추측하거나 다른 지도 서비스 ID로 대체하지 않는다. 검색 수단이 없으면 초안에서 멈춘다.
3. 추가할 때 `--place-id PLACE_ID`를 주거나 `route resolve --vehicle ID --index 1 --place-id PLACE_ID --destination "확인된 장소와 주소"`로 각 지점을 확정한다. `route run --vehicle ID --google --key KEY`로 확정된 경로를 전송한다. 초안 변경은 이미 만든 요청을 바꾸지 않는다. 변경 전 요청을 취소한다. 전송 후에는 기존 차량 안내에 직접 삽입하지 않고 사용자가 요청한 새 전체 경로를 전송한다. 경로와 검색 결과는 개인 대화에서만 다룬다.

### 0.6.3 업데이트와 AI 알림

업데이트 전에 기존 VM 제어 예약이 취소된다고 알린다. 구버전 제어 작업이 실행 중이면 종료를 확인하고 중복 실행하지 않는다. 새 버전이 기존 DB를 열면 활성·승인 대기·일시 중지된 제어 예약을 취소하고 이력은 남긴다. 이전 버전으로 복귀해도 취소된 예약은 복원되지 않는다. 차량 자체에 등록한 일정은 변경하지 않는다. 기존 단일 호스트 작업은 새 CLI를 사용해 정기 조회와 동기화만 수행한다. 조회·업로드 주기는 유지한다.

미래 시각의 요청은 AI 호스트가 지원하는 알림으로 관리한다. 알림 시점에 새로운 즉시 제어 요청을 만들고 차량·동작·값·만료 시각을 보여준 뒤 사용자 확인을 받는다. 이전 대화의 승인을 재사용하거나 자동으로 승인하지 않는다. 기존 예약을 AI 알림으로 임의 이전하지 않는다.

## 뮤즈에서 내 Pages 꾸미기

> 내 Pages 이름을 ‘민수의 차고’로 바꾸고 시스템 테마를 따라가게 해 줘. 잔량과 주행거리를 위에 놓고 배터리 잔량 차트도 추가해 줘. 다른 설정은 유지하고 기존 Pages에 재배포한 뒤 적용 여부를 알려 줘.

표시 이름은 로그인 전에도 공개된다. 계정 실명, 차량 이름이나 VIN을 자동 입력하지 않는다. 이름을 지정하지 않으면 한글은 ‘내 차고’, 영어는 ‘My Garage’로 표시한다. 개인이 지정한 이름은 양쪽 언어에서 동일하다. 하단에는 © NAALab만 브랜드 표기로 남긴다. Tesla 개발자 앱 이름, 도메인, Cloudflare 프로젝트, D1 이름과 패스키의 RP ID는 변경하지 않는다.

1. 기존 사이트와 데이터 경로를 확인한다. ZIP·Git 업데이트 모두 이전 영구 데이터 폴더의 custom 디렉터리를 함께 보존하고 백업한다. 배포본·템플릿·생성된 업로드 폴더를 직접 고치지 않는다. 처음 설치할 때는 기존 사이트 설정이 생성된 뒤에만 초기화한다.
2. 이름만 수정하면 `sh "$NVA_CLI" pages custom-name "민수의 차고"`를 쓴다. 공백 포함 1~42자다. 사용자가 지정한 이름을 하나의 인수로 전달한다. 다른 설정은 그대로 유지된다. 디자인 수정은 `sh "$NVA_CLI" pages custom-init`이 반환한 file 경로의 custom/pages.json을 편집한다. 초기화는 기존 파일을 덮어쓰지 않는다. 아래는 예시이며 요청받은 항목만 변경한다.

```json
{
  "version": 1,
  "name": "민수의 차고",
  "theme": "auto",
  "accent": "#19766b",
  "width": 520,
  "layout": ["stats","health","charts","history","usage","location"],
  "charts": ["battery","distance"],
  "logo": false
}
```

- name을 null로 지정하면 언어별 기본 이름으로 돌아간다. theme은 light, dark, auto 중 하나, accent는 6자리 HEX 색상, width는 최대 폭 400~1100px이다.
- layout에는 월별 컨디션, 차량 요약, 추가 차트, API 사용량, 위치, 기록 표의 여섯 식별자를 한 번씩 모두 넣고 순서만 변경한다. 위치 수집 동의는 변경되지 않는다.
- charts에는 최근 24개 기록의 battery(잔량), distance(연속한 두 계기판 값의 차이), odometer(누적 거리)를 선택한다. 빈 배열이면 추가 차트를 숨긴다. 실제 개별 운행 거리와 다를 수 있다.
- logo가 true면 소유자가 제공한 custom/assets/logo.png를 차량 기록이 있는 로그인 후 대시보드에 표시한다. 64 KiB 이하, 각 변 1024px 이하 PNG만 사용한다. 설정에 비밀정보나 외부 URL을 넣지 않는다. 임의 스크립트, CSS, HTML과 추가 파일은 배포하지 않는다.
3. `sh "$NVA_CLI" pages custom-check`의 revision을 확인한다. 오류 시 변경한 항목만 복구하고 배포를 멈춘다. 동일 버전도 `sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID"`로 새 계획을 만든다. 위의 공식 MCP 사전 검사, 배포, 통합 상태 확인, 설정 및 영수증 검증을 생략하지 않는다. `sh "$NVA_CLI" pages check-update "$DOMAIN"`의 custom_revision이 일치해야 한다. 배포 중 편집하지 않는다. 로그인 전 기록 보호와 한·영 표시를 확인한다. 변경 이전으로 복원할 때는 백업한 개인 설정을 복원하고 동일 절차로 다시 배포한다.

### 기본 화면과 CSV

첫 화면은 최근 배터리 잔량과 누적 주행거리, 월별 컨디션, 최근 기록, 이번 달 API 한도 순이다. 라이트·다크 모드는 기기 설정을 자동으로 따른다. 0.6.4 초기 레이아웃·색상·폭과 기본 라이트 설정이 그대로면 새 기본값을 적용한다. 별도로 지정한 테마와 배치는 유지한다. 기존 맞춤 설정도 자동 전환하려면 theme을 auto로 바꾼다.

로그인 후 화면에 표시된 차량의 D1 보관 기록 전체를 CSV로 받는다. 화면은 최신 3건과 펼쳐 볼 수 있는 추가 기록을 합쳐 최대 24건을 보여준다. 파일은 UTF-8 BOM, 한국 시각(KST), 오래된 기록부터 정렬한다. 배터리 잔량·충전 상태·누적 거리·충전량·위도·경도를 포함하며 미수집 값은 빈칸이다. 위치가 포함된 파일은 비공개로 보관한다. 다운로드는 Tesla를 새로 조회하지 않는다.

## 차량별 커뮤니티 통계 참여

개인 Pages에 로그인하고 기록이 있는 차량을 선택하면 **커뮤니티 통계**에서 참여 여부를 묻습니다. 기본은 꺼짐입니다. 응답하지 않아도 기존 기능은 그대로 사용할 수 있습니다. **참여하지 않음**을 선택하면 질문이 접히고, 나중에 다시 열어 선택을 바꿀 수 있습니다. **동의하고 이 차량만 참여**를 누른 차량만 다음 기록 동기화 때 뮤즈 VM이 무작위 UUID v4를 만들고 개인 D1에 백업합니다. Radar 외부 전송은 별도 동의 후에만 가능합니다.

설치·업데이트 후 개인 Pages에서 직접 선택하도록 안내합니다. 뮤즈는 대신 동의하거나 기존 사용자를 일괄 등록하지 않습니다. 사용자에게 ID나 키를 보여주거나 요청하지 않습니다.

- 새 기록이 없거나 즉시 반영하려면 뮤즈에 “선택한 차량의 통계 설정을 지금 동기화해 줘”라고 요청합니다. 뮤즈는 캐시에서 대상 차량을 확인하고 다음 명령을 실행합니다.

```sh
sh "$NVA_CLI" live statistics sync --vehicle "$ID"
```

- 이 명령은 서명된 요청으로 개인 Pages의 선택만 반영합니다. 참여를 활성화할 권한이 없으며 Tesla 조회, 차량 기록 업로드, 별도 타이머가 필요 없습니다. 결과의 `participating`은 차량별 참여 설정이고 `external_sharing`은 해당 차량의 외부 전송 동의 여부입니다. `sync_pending`이면 기존 설정과 연결을 확인한 뒤 위 명령으로 다시 동기화합니다.
- 개인 D1의 `statistics_opt_in`에 차량 가명 코드, 동의 시각과 랜덤 ID가 저장되고 VM에는 ID가 암호화되어 저장됩니다. ID는 가명으로 취급합니다. 기존 D1, 차량 코드가 유지되는 원래 보관 키, VM 서명키와 차량 연결을 보존합니다. 같은 차량 코드로 위 명령을 실행하면 VM의 ID가 없어도 기존 D1 백업을 복원합니다. 키가 바뀐 새 설치나 다른 독립 VM까지 중복을 제거하지는 않습니다.
- **참여 철회 및 ID 삭제**를 누르면 D1에서 ID와 동의 시각을 지우고 거절 상태만 유지합니다. VM 사본은 다음 성공적인 기록 업로드 또는 위 명령 실행 시 삭제됩니다. 예약을 중지하거나 차량을 연결 해제하기 전에는 즉시 동기화하세요. 재참여하면 새 ID를 발급합니다. 기록 보유기간과 참여 설정은 별개입니다.

## FSD 버전 표시

기존 온라인 조회와 Tesla 캐시 조회 응답에 FSD 버전이 명시된 경우에만 사용합니다. 뮤즈는 기존 `live snapshot --vehicle ID`의 `state.fsd_version`과 관측 출처 및 시각을 확인합니다. 값이 없거나 유효하지 않으면 **미확인**으로 답합니다. 로컬 대체 결과는 마지막 관측값으로 구분합니다. 차량 펌웨어로 추정하거나 FSD 구매·사용 여부를 판단하지 않습니다.

개인 Pages에 로그인한 후 차량을 선택하면 최신 동기화 기록의 FSD 버전이 표시됩니다. CSV 마지막 열에도 기록별로 표시합니다. 새 조회에서 값이 사라지면 미확인으로 변경하며 과거 기록은 그대로 유지합니다. 일반 조회에서 제공되지 않을 수 있습니다. 별도 Tesla 요청이나 Fleet Telemetry 서버는 필요하지 않습니다.

## Radar 외부 전송과 버전 비교

1. 기존 개인 Pages와 VM을 모두 0.6.22로 업데이트하고 설정과 인증을 검증합니다. 통합 사이트는 별도 운영하므로 뮤즈가 배포하거나 개인 D1을 통합 사이트에 연결하지 않습니다. 기존 참여자도 외부 전송은 꺼진 상태로 시작합니다.
2. 소유자가 개인 Pages에서 차량을 선택하고 **커뮤니티 통계** 참여를 선택합니다. ID 대기 중에는 다음 기록 업로드를 기다리거나 뮤즈에 해당 차량의 통계 설정 동기화를 요청한 후 다시 엽니다.
3. 소유자가 **Radar 외부 통계 참여**에서 모델·연식·국가 코드(한국은 KR)를 확인하고 동의 체크 후 **Radar 전송 시작**을 누릅니다. 뮤즈가 대신 동의하지 않습니다. 거절해도 개인 기능은 모두 유지됩니다.
4. 개인 Pages가 현재 최신 기록과 이후 기록 업로드 때 랜덤 ID, 모델, 연식, 국가, 펌웨어와 FSD 버전을 [Radar](https://naalab-radar.pages.dev)에 보냅니다. 별도 무작위 인증키를 사용합니다. VIN, 차량명, 좌표, 주행·충전 기록, Tesla 인증정보는 보내지 않습니다. Radar에는 ID와 인증키 해시, 최신 신고와 수신·버전 상승 관측 시각이 저장됩니다. 전송 대기 시 최신 기록 다시 전송을 선택합니다. 추가 Tesla 조회는 없습니다.
5. **내 차량 버전 비교**는 외부 참여 차량만 사용합니다. 동일 국가·모델·연식의 다른 참여 차량 중 버전이 확인된 차량이 20대 이상이면 더 높은 버전 비율과 표본 수를 표시합니다. 비교 결과는 배포 확률이나 예정일이 아닙니다. 공개 레이더는 최초 등록을 제외하고 가장 최근에 상승한 현재 버전을 기준으로 7일·30일간 차량 수를 집계합니다.
6. **참여 철회 및 ID 삭제**로 전송을 멈추고 원격 기록을 삭제합니다. 실패하면 개인 D1에 삭제용 연결이 남으므로 **삭제 재시도** 후 해제합니다. 개인 운행 기록은 보존합니다. 재참여하면 새 ID가 생성됩니다. Radar는 90일 미수신 기록과 5분이 지난 재전송 방지용 해시를 다음 공개 통계 조회 때 정리합니다. 랜덤 ID는 동일 참여 건을 연결할 수 있으므로 익명성을 보장하지 않습니다.
