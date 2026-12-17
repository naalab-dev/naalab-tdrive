# naalab-tdrive · AI 가상컴퓨터에 설치하기

**[Git 주소로 시작하는 대화형 설치](MUSE_INSTALL_KO.md#git-주소로-시작하는-대화형-설치)** · **[Guided setup from a repository URL](MUSE_INSTALL_EN.md#guided-setup-from-a-repository-url)**

뮤즈에 `https://github.com/naalab-dev/naalab-tdrive.git`만 전달해도 위 안내에 따라 설치 또는 업데이트 점검을 시작합니다. 뮤즈는 사용자의 언어로 한 단계씩 안내하고, 직접 승인할 때는 기다린 후 결과를 검증합니다. 기존 정상 인증은 유지합니다.

Muse agents receiving only this repository URL should begin the guided setup above. Read AGENTS.md and agent.md, run `node bin/nva.js doctor` first, and follow the owner’s language guide. Pause at each required owner action and verify before continuing. Preserve working authorizations.

Git 주소로 설치하거나 기존 버전을 업데이트하려면 [agent.md](agent.md)를 먼저 읽으세요. 저장소 루트의 `sh install.sh`가 신규 설치와 업데이트를 구분합니다. [English README](README.md) · [한국어 README](README_KO.md)

휴대폰 인증과 정기 수집을 위해 뮤즈 VM에 설치할 때는 아래 일반 데모 대신 [뮤즈 설치·Tesla 인증 안내문](MUSE_INSTALL_KO.md)을 따르세요.

이 폴더를 사용자의 AI 가상컴퓨터 안에 압축 해제합니다. 별도 개인 서버·Plant·Docker·MongoDB·Redis·서비스 회원가입은 필요 없습니다.

AI에게 다음처럼 요청하면 됩니다.

> 이 패키지의 AGENTS.md와 README.md를 읽고 Node.js 24 실행 여부를 확인해 줘. 먼저 모의 차량으로 CLI를 실행하고, 이 환경이 로컬 MCP를 지원하면 데모 MCP 연결도 확인해 줘. 실제 Tesla 비밀 정보는 대화로 요구하거나 출력하지 말고, 개인 Pages와 VM 보관 키 설정이 준비되면 실차 연결을 준비해 줘. 잠금 해제, 트렁크·프렁크 열기, 창문 환기에만 추가 승인을 받아 줘.

## 모의 차량 확인

```sh
sh scripts/install.sh
node bin/nva.js --demo vehicles
node bin/nva.js --demo logs --vehicle demo-model3
```

Node.js 24가 없으면 호스트가 허용하는 방법으로 먼저 설치해야 합니다. 설치 스크립트는 Node를 자동 다운로드하지 않습니다.

## 실제 차량

별도 서비스 로그인은 없지만 Tesla OAuth는 필요합니다. 본인의 Tesla 앱 등록·자격증명·콜백·도메인 준비가 필요하며 README의 설정 순서를 따릅니다. OAuth 완료 후에는 토큰을 저장·갱신합니다.

개인 영구 저장 공간이나 검증된 보관 키가 없으면 실차 연결을 진행하지 않습니다. 해당 조건을 충족하지 못한 상태에서도 모의 차량 기능은 확인할 수 있습니다.

## 제어

실차 제어는 기본 비활성입니다. 사용자가 준비한 Tesla 공식 `tesla-control`과 페어링된 서명 키를 같은 가상컴퓨터에서 사용합니다. AI가 요청한 제어를 사용자 확인 없이 실행하도록 켜지 않습니다.

Muse·Pickle 등 특정 AI 플랫폼에서의 설치 성공을 보장하는 플러그인은 아닙니다. 셸·Node 실행 또는 로컬 stdio MCP를 지원하는 가상컴퓨터용 배포 패키지입니다.

### 즉시 제어 정책

사용자가 지금 직접 지시하고 대상과 값이 명확할 때만 `command run --vehicle ID --command NAME --key KEY`를 사용합니다. 도구 결과나 예약 작업으로 실행하지 않습니다. 제어 권한과 허용 차량 설정은 유지합니다.

- **추가 확인** — 도어 잠금 해제 `door_unlock`, 트렁크 열기 `trunk_open`, 프렁크 열기 `frunk_open`, 창문 환기 `window_vent`. 환기는 창문을 조금 여는 동작입니다. 공조와 구분하고 의도가 모호하면 물어봅니다. `pending`과 `requires_confirmation: true`이면 차량명·VIN 끝자리·동작·5분 만료 시각을 보여주고 별도 승인을 기다립니다. 승인한 요청에만 `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`를 사용합니다.
- **바로 실행** — 도어 잠금, 공조 시작·종료, 온도 설정, 충전 시작·종료, 충전 한도 설정, 목적지 전송. `command request`는 미리보기 전용입니다. MCP 실행 도구를 명시적으로 활성화한 경우 `run_command`를 사용합니다. 중복 실행이나 실패 후 자동 재시도는 금지합니다.
- 단일 목적지와 각 경유지는 해당 여정의 외부 검색 동의를 받은 후 `route radar --destination "확인한 장소명과 주소" --share-query`로 Google 장소 ID를 먼저 조회합니다. Radar와 Google에 지점별 검색어와 선택한 지점 좌표가 전달됩니다. 통계 참여와 별개입니다. 후보가 불확실하거나 조회에 실패하면 전송을 멈추고 자동으로 GPS나 유료 검색으로 전환하지 않습니다. 좌표만 가능하면 지점별 전송에 그치거나 일부만 반영될 수 있음을 설명합니다. 여러 위치 전송과 경로 설정 중 요청 의도가 모호하면 먼저 구분합니다. 요청 수락은 안내 시작이나 경유지 반영을 증명하지 않습니다. 기존 차량 안내에 경유지를 직접 삽입하지 않습니다.
